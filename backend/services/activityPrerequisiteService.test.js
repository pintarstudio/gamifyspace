import {test, after} from "node:test";
import assert from "node:assert/strict";
import {pool} from "../db/index.js";
import {participantActivityAccess, topicActivityAccess, topicsWithActivityAccess} from "./activityPrerequisiteService.js";

const originalQuery = pool.query;
after(() => { pool.query = originalQuery; });
const topic = {topic_id: 4, is_active: true, show_topic: true};

test("only a completed pre-test opens an active topic; schedule and score are not exemptions", () => {
    for (const settings of [
        {}, {show_pre_test: false}, {pre_test_end_at: "2020-01-01"},
        {pre_test_start_at: "2099-01-01"},
    ]) {
        assert.equal(topicActivityAccess({...topic, ...settings}, false).reason, "PRE_TEST_REQUIRED");
        assert.equal(topicActivityAccess({...topic, ...settings}, true).is_open, true);
    }
});

test("missing, inactive and hidden topics stay closed even with a completed pre-test", () => {
    for (const value of [null, {...topic, is_active: false}, {...topic, show_topic: false}]) {
        assert.equal(topicActivityAccess(value, true).reason, "ACTIVE_TOPIC_REQUIRED");
    }
});

test("participant checks are course/topic scoped and require saved pre-tests for every participant", async () => {
    let completedIds = [];
    pool.query = async (sql, params) => {
        if (sql.includes("FROM topics WHERE")) {
            assert.deepEqual(params, [4, 3]);
            assert.ok(sql.includes("course_id = $2 AND deleted_at IS NULL"));
            return {rows: [topic]};
        }
        if (sql.includes("SELECT DISTINCT user_id")) {
            assert.deepEqual(params, [3, 4, ["2", "5"]]);
            assert.ok(sql.includes("activity_type = 'pre_test' AND status = 'completed'"));
            return {rows: completedIds.map((user_id) => ({user_id}))};
        }
        return {rows: [], rowCount: 0};
    };
    for (const ids of [[], [2], [2, 5]]) {
        completedIds = ids;
        const access = await participantActivityAccess({courseId: 3, topicId: 4, userIds: [2, 5, 2]});
        assert.equal(access.is_open, ids.length === 2);
    }
});

test("a topic outside the course cannot be unlocked by assessment history", async () => {
    pool.query = async (sql) => {
        assert.ok(sql.includes("FROM topics WHERE"));
        return {rows: []};
    };
    assert.equal((await participantActivityAccess({courseId: 3, topicId: 99, userIds: [2]})).reason, "ACTIVE_TOPIC_REQUIRED");
});

test("context uses a single aggregate for all topics and distinguishes pre-test from post-test", async () => {
    let countQueries = 0;
    pool.query = async (sql, params) => {
        countQueries++;
        assert.deepEqual(params, [3, 2, [4, 6]]);
        return {rows: [
            {topic_id: 4, activity_type: "pre_test", completed_count: 1},
            {topic_id: 6, activity_type: "post_test", completed_count: 1},
        ]};
    };
    const topics = await topicsWithActivityAccess([topic, {...topic, topic_id: 6}], {course_id: 3, user_id: 2});
    assert.equal(countQueries, 1);
    assert.equal(topics[0].activity_access.is_open, true);
    assert.equal(topics[1].activity_access.reason, "PRE_TEST_REQUIRED");
});
