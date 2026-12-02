import React from "react";

export const isAssessmentReviewLocked = (activity) => (
    ["pre_test", "post_test"].includes(activity?.individual_activity_type || activity?.activity_type)
    && activity.assessment_review_available !== true
);

const AssessmentReviewNotice = ({unlockAt, className = "activity-detail-section"}) => {
    const end = unlockAt ? new Date(unlockAt) : null;
    const validEnd = end && Number.isFinite(end.getTime());
    return (
        <section className={className} role="status">
            <h2>Ringkasan Hasil</h2>
            <p>{validEnd
                ? "Detail soal dan status jawaban tersedia setelah periode post-test topik ini berakhir."
                : "Detail hasil belum tersedia karena jadwal akhir post-test topik ini belum ditentukan."}</p>
            {validEnd && <p>Akhir post-test: {end.toLocaleString("id-ID", {dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta"})} WIB.</p>}
        </section>
    );
};

export default AssessmentReviewNotice;
