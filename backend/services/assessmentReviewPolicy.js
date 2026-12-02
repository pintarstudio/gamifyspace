export function assessmentReviewPolicy(activityType, postTestEndAt, now = Date.now()) {
    const isAssessment = ["pre_test", "post_test"].includes(activityType);
    const end = postTestEndAt ? new Date(postTestEndAt).getTime() : NaN;
    return {
        assessment_review_available: !isAssessment || (Number.isFinite(end) && now > end),
        assessment_review_unlock_at: Number.isFinite(end) ? new Date(end).toISOString() : null,
    };
}

export function assessmentSummary(result = {}) {
    if (!result) return null;
    return Object.fromEntries(["question_count", "answered_count", "score_total", "timed_out"]
        .filter((key) => Object.hasOwn(result, key)).map((key) => [key, result[key]]));
}

export function protectAssessmentSession(session, postTestEndAt, now = Date.now()) {
    const policy = assessmentReviewPolicy(session.activity_type, postTestEndAt, now);
    if (policy.assessment_review_available) return {...session, ...policy};
    return {
        ...session, ...policy,
        current_question: session.status === "in_progress" ? session.current_question : null,
        current_answer: null,
        questions: [], answers: [], correct_count: null,
        result: assessmentSummary(session.result), feedback: null,
    };
}
