import {test, after} from "node:test";
import assert from "node:assert/strict";
import {pool} from "../db/index.js";
import {getIndividualSession} from "./individualActivityController.js";
import {getVirtualSpaceActivityDetail} from "./virtualSpaceDashboardController.js";

const originalQuery = pool.query;
after(() => { pool.query = originalQuery; });

for (const type of ["pre_test", "post_test"]) {
    for (const open of [false, true]) {
        test(`${type} session and history endpoints ${open ? "restore default reviews after" : "hide per-item details before"} the topic deadline`, async () => {
            const postTestEnd = new Date(Date.now() + (open ? -60000 : 60000));
            const question = {question_id: 9, question_text: "Private question", choices: ["A", "B", "C", "D"], correct_answer_index: 2, explanation: "Private key"};
            const answer = {question_id: 9, user_id: 2, is_correct: true, score: 5, answer_index: 2, answer_text: "Private answer"};
            const session = {session_id: 7, user_id: 2, course_id: 3, topic_id: 4, activity_type: type,
                question_kind: "multiple_choice", status: "completed", question_ids: [9], current_question_index: 0,
                score_total: 75, correct_count: 15, completed_at: new Date(), post_test_end_at: postTestEnd,
                result_json: {score_total: 75, correct_count: 15, question_count: 20}, feedback_json: null};
            pool.query = async (sql, params) => {
                if (sql.includes("FROM sessions s")) return {rows: [{user_id: 2, course_id: 3, role_id: 1}]};
                if (sql.includes("SELECT post_test_end_at FROM topics")) {
                    assert.deepEqual(params, [4, 3]);
                    return {rows: [{post_test_end_at: postTestEnd}]};
                }
                if (sql.includes("FROM individual_activity_sessions")) return {rows: [session]};
                if (sql.includes("FROM individual_activity_answers")) return {rows: [answer]};
                if (sql.includes("FROM individual_questions")) return {rows: [question]};
                return {rows: [], rowCount: 0};
            };
            for (const [handler, sessionId, key] of [[getIndividualSession, "7", "session"], [getVirtualSpaceActivityDetail, "individual-7", "activity"]]) {
                const response = {code: 200, status(code) {this.code = code; return this;}, json(data) {this.data = data; return this;}};
                await handler({params: {sessionId}, session: {session_id: "test-session"}}, response);
                assert.equal(response.code, 200, JSON.stringify(response.data));
                const result = response.data[key];
                assert.equal(result.assessment_review_available, open);
                assert.equal((result.result || result.results).score_total, 75);
                assert.equal(result.questions.length, open ? 1 : 0);
                assert.equal(result.answers.length, open ? 1 : 0);
                if (open) {
                    assert.equal(result.answers[0].is_correct, true);
                    assert.equal(result.answers[0].answer_index, undefined);
                    assert.equal(result.questions[0].correct_answer_index, undefined);
                } else {
                    assert.ok(!JSON.stringify(result).includes("Private question"));
                    assert.equal((result.result || result.results).correct_count, undefined);
                }
            }
        });
    }
}
