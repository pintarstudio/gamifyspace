import {pool} from "../db/index.js";
import {
    ensureIndividualActivityTables,
    getCompletedIndividualAssessmentsForTopics,
} from "../models/individualActivityModel.js";

export function topicActivityAccess(topic, preTestCompleted = false) {
    if (!topic || topic.is_active !== true || topic.show_topic === false) {
        return {
            is_open: false,
            reason: "ACTIVE_TOPIC_REQUIRED",
            message: "Aktivitas baru hanya tersedia pada topik yang aktif.",
        };
    }
    if (!preTestCompleted) {
        return {
            is_open: false,
            reason: "PRE_TEST_REQUIRED",
            message: "Selesaikan pre-test pada topik aktif terlebih dahulu untuk membuka aktivitas ini.",
        };
    }
    return {is_open: true, reason: null, message: null};
}

export async function topicsWithActivityAccess(topics, user) {
    await ensureIndividualActivityTables();
    const completions = await getCompletedIndividualAssessmentsForTopics({
        courseId: user.course_id,
        userId: user.user_id,
        topics,
    });
    return topics.map((topic) => ({
        ...topic,
        activity_access: topicActivityAccess(topic, completions.get(Number(topic.topic_id))?.pre_test_completed === true),
    }));
}

export async function participantActivityAccess({courseId, topicId, userIds}) {
    const result = await pool.query(
        `SELECT topic_id, COALESCE(is_active, TRUE) AS is_active,
                COALESCE(show_topic, TRUE) AS show_topic
         FROM topics WHERE topic_id = $1 AND course_id = $2 AND deleted_at IS NULL`,
        [topicId, courseId]
    );
    const topic = result.rows[0];
    const topicAccess = topicActivityAccess(topic, true);
    if (!topicAccess.is_open) return topicAccess;

    await ensureIndividualActivityTables();
    const ids = [...new Set(userIds.map(String))];
    const completed = await pool.query(
        `SELECT DISTINCT user_id
         FROM individual_activity_sessions
         WHERE course_id = $1 AND topic_id = $2
           AND user_id = ANY($3::int[])
           AND activity_type = 'pre_test' AND status = 'completed'`,
        [courseId, topicId, ids]
    );
    const completedIds = new Set(completed.rows.map((row) => String(row.user_id)));
    const access = topicActivityAccess(topic, ids.length > 0 && ids.every((id) => completedIds.has(id)));
    if (!access.is_open && ids.length > 1) {
        return {...access, message: "Semua peserta harus menyelesaikan pre-test pada topik aktif sebelum aktivitas dimulai."};
    }
    return access;
}
