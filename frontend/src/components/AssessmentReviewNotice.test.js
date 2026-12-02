import React from "react";
import {render, screen} from "@testing-library/react";
import AssessmentReviewNotice, {isAssessmentReviewLocked} from "./AssessmentReviewNotice";

test("uses the server decision for both assessment types and both response shapes", () => {
    for (const type of ["pre_test", "post_test"]) {
        expect(isAssessmentReviewLocked({activity_type: type})).toBe(true);
        expect(isAssessmentReviewLocked({activity_type: "individual", individual_activity_type: type, assessment_review_available: false})).toBe(true);
        expect(isAssessmentReviewLocked({activity_type: type, assessment_review_available: true})).toBe(false);
    }
    expect(isAssessmentReviewLocked({activity_type: "exercise"})).toBe(false);
});

test("shows the deadline in WIB and a summary-only explanation", () => {
    render(<AssessmentReviewNotice unlockAt="2026-12-02T03:00:00.000Z" />);
    expect(screen.getByRole("heading", {name: "Ringkasan Hasil"})).toBeInTheDocument();
    expect(screen.getByText(/Detail soal dan status jawaban tersedia setelah/)).toBeInTheDocument();
    expect(screen.getByText(/WIB/).textContent).toMatch(/10[.:]00/);
});

test("keeps details locked with a clear message if no deadline is set", () => {
    render(<AssessmentReviewNotice />);
    expect(screen.getByText(/belum ditentukan/)).toBeInTheDocument();
});
