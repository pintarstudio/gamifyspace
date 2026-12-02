import {test, after} from "node:test";
import assert from "node:assert/strict";
import {pool} from "../db/index.js";
import {startIndividualSession} from "./individualActivityController.js";
import {startTableSession, joinTableSession, beginTableSessionWork} from "./tableActivityController.js";
import {startQuizLobby, joinQuizSession, beginQuiz} from "./quizActivityController.js";

const originalQuery = pool.query;
const originalConnect = pool.connect;
after(() => { pool.query = originalQuery; pool.connect = originalConnect; });

const topic = {topic_id: 4, topic_name: "Active topic", is_active: true, show_topic: true};
const user = {user_id: 2, course_id: 3, course_group_id: 9};
const members = [{user_id: 2, is_active: true}, {user_id: 5, is_active: true}];

function mockDatabase({completed = [], session = null, participantRows = members} = {}) {
    const calls = [];
    const query = async (sql, params) => {
        calls.push([sql, params]);
        if (sql.includes("FROM sessions s")) return {rows: [user]};
        if (sql.includes("information_schema.columns")) return {rows: ["topic_id", "topic_name", "course_id", "deleted_at"].map((column_name) => ({column_name}))};
        if (sql.includes("FROM courses")) return {rows: [{course_id: 3}]};
        if (sql.includes("FROM topics")) return {rows: [topic]};
        if (sql.includes("SELECT DISTINCT user_id")) return {rows: completed.map((user_id) => ({user_id}))};
        if (/FROM (table_group_sessions|quiz_sessions)/.test(sql)) return {rows: session ? [session] : []};
        if (/FROM (table_group_members|quiz_members)/.test(sql)) return {rows: participantRows};
        if (/UPDATE (table_group_sessions|quiz_sessions)/.test(sql)) return {rows: session ? [session] : []};
        return {rows: [], rowCount: 0};
    };
    pool.query = query;
    pool.connect = async () => ({query, release() {}});
    return calls;
}

async function invoke(handler, body = {}) {
    const res = {code: 200, status(code) {this.code = code; return this;}, json(data) {this.data = data; return this;}};
    await handler({body: {topic_id: 4, activity_type: "exercise", question_kind: "multiple_choice", ...body},
        params: {sessionId: 7}, session: {session_id: "test"}, app: {get() {return null;}}}, res);
    return res;
}

for (const [label, handler, body] of [
    ["individual MC", startIndividualSession, {}],
    ["individual case", startIndividualSession, {question_kind: "case_study"}],
    ["group case", startTableSession, {}],
    ["quiz", startQuizLobby, {}],
]) {
    test(`${label}: new sessions require the student's pre-test before selecting questions`, async () => {
        const calls = mockDatabase();
        const res = await invoke(handler, body);
        assert.equal(res.code, 403, JSON.stringify(res.data));
        assert.equal(res.data.reason, "PRE_TEST_REQUIRED");
        assert.equal(calls.some(([sql]) => /INSERT INTO (individual_activity_sessions|table_group_sessions|quiz_sessions)/.test(sql)), false);
    });
    test(`${label}: completed pre-test passes the gate (empty test bank still prevents creation)`, async () => {
        mockDatabase({completed: [2]});
        const res = await invoke(handler, body);
        assert.equal(res.code, 409, JSON.stringify(res.data));
        assert.notEqual(res.data.reason, "PRE_TEST_REQUIRED");
    });
}

const tableSession = {session_id: 7, course_id: 3, course_group_id: 9, topic_id: 4, is_active: true, created_by: 2};
const quizSession = {quiz_session_id: 7, course_id: 3, course_group_id: 9, topic_id: 4, status: "lobby", created_by: 2, question_ids: [1, 2, 3, 4, 5], current_question_index: 0};

for (const [label, join, begin, session] of [
    ["group case", joinTableSession, beginTableSessionWork, tableSession],
    ["quiz", joinQuizSession, beginQuiz, quizSession],
]) {
    test(`${label}: new participant cannot join using only the host's pre-test`, async () => {
        mockDatabase({completed: [5], session, participantRows: [{user_id: 5, is_active: true}]});
        const res = await invoke(join);
        assert.equal(res.code, 403, JSON.stringify(res.data));
        assert.equal(res.data.reason, "PRE_TEST_REQUIRED");
    });
    test(`${label}: starting checks every participant, not just the host`, async () => {
        mockDatabase({completed: [2], session});
        const res = await invoke(begin);
        assert.equal(res.code, 403, JSON.stringify(res.data));
        assert.equal(res.data.reason, "PRE_TEST_REQUIRED");
    });
    test(`${label}: existing participants can resume running sessions without a new prerequisite`, async () => {
        const running = {...session, status: "in_progress", work_started_at: new Date(), question_started_at: new Date(Date.now() + 30000)};
        const calls = mockDatabase({session: running});
        const res = await invoke(join);
        assert.equal(res.code, 200, JSON.stringify(res.data));
        assert.equal(calls.some(([sql]) => sql.includes("SELECT DISTINCT user_id")), false);
    });
}
