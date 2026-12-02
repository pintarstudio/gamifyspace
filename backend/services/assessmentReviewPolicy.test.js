import test from "node:test";
import assert from "node:assert/strict";
import {assessmentReviewPolicy, assessmentSummary, protectAssessmentSession} from "./assessmentReviewPolicy.js";

const end = "2026-12-02T10:00:00+07:00";
const timestamp = new Date(end).getTime();

for (const type of ["pre_test", "post_test"]) {
    test(`${type} stays locked before and exactly at the topic deadline, and unlocks after it`, () => {
        assert.equal(assessmentReviewPolicy(type, end, timestamp - 1).assessment_review_available, false);
        assert.equal(assessmentReviewPolicy(type, end, timestamp).assessment_review_available, false);
        assert.equal(assessmentReviewPolicy(type, end, timestamp + 1).assessment_review_available, true);
        assert.equal(assessmentReviewPolicy(type, end).assessment_review_unlock_at, "2026-12-02T03:00:00.000Z");
    });
    test(`${type} defaults to hidden when its deadline is missing or invalid`, () => {
        for (const value of [null, undefined, "", "invalid"]) {
            assert.equal(assessmentReviewPolicy(type, value, timestamp).assessment_review_available, false);
        }
    });
}

const session = {
    activity_type: "pre_test", status: "completed", score_total: 75, correct_count: 15,
    current_question: {question_text: "Last question"}, current_answer: {is_correct: true},
    questions: [{question_text: "Recorded question"}], answers: [{is_correct: true, score: 5}],
    result: {score_total: 75, correct_count: 15, question_count: 20, wrong_answer_feedback: [{question_id: 1}]},
    feedback: {answers: ["private detail"]},
};

test("completed assessment responses expose only summary data before the deadline", () => {
    const safe = protectAssessmentSession(session, end, timestamp - 1);
    assert.equal(safe.score_total, 75);
    assert.equal(safe.correct_count, null);
    assert.equal(safe.current_question, null);
    assert.equal(safe.current_answer, null);
    assert.deepEqual(safe.questions, []);
    assert.deepEqual(safe.answers, []);
    assert.equal(safe.feedback, null);
    assert.deepEqual(safe.result, {question_count: 20, score_total: 75});
    assert.equal(session.questions.length, 1);
});

test("ongoing assessments retain their current question but not previous-answer correctness", () => {
    const safe = protectAssessmentSession({...session, status: "in_progress"}, end, timestamp - 1);
    assert.deepEqual(safe.current_question, session.current_question);
    assert.equal(safe.current_answer, null);
    assert.deepEqual(safe.answers, []);
});

test("after the deadline the existing review data is preserved, without adding any new answer fields", () => {
    const safe = protectAssessmentSession(session, end, timestamp + 1);
    assert.deepEqual(safe.questions, session.questions);
    assert.deepEqual(safe.answers, session.answers);
    assert.deepEqual(safe.result, session.result);
});

test("individual exercises remain reviewable without any post-test deadline", () => {
    const safe = protectAssessmentSession({...session, activity_type: "exercise"}, null);
    assert.equal(safe.assessment_review_available, true);
    assert.deepEqual(safe.answers, session.answers);
    assert.equal(assessmentSummary(null), null);
});
