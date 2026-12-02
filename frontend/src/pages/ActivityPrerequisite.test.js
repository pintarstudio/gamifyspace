import React from "react";
import {render, screen, waitFor, fireEvent} from "@testing-library/react";
import {apiGet, apiPost} from "../api/apiClient";
import IndividualActivityPage from "./IndividualActivityPage";
import TableActivityPage from "./TableActivityPage";
import QuizActivityPage from "./QuizActivityPage";

jest.mock("react-router-dom", () => ({useSearchParams: () => [new URLSearchParams()]}), {virtual: true});
jest.mock("../api/apiClient", () => ({apiGet: jest.fn(), apiPost: jest.fn(), apiPatch: jest.fn()}));
jest.mock("../utils/socketClient", () => ({emit: jest.fn(), on: jest.fn(), off: jest.fn()}));

const message = "Selesaikan pre-test pada topik aktif terlebih dahulu untuk membuka aktivitas ini.";

beforeEach(() => { jest.clearAllMocks(); });

for (const noVirtual of [false, true]) {
    for (const [label, Page, button] of [
        ["individual", IndividualActivityPage, "Start Activity"],
        ["group", TableActivityPage, noVirtual ? "Jadi Host Group" : "Buat Group 101"],
        ["quiz", QuizActivityPage, "Host Quiz"],
    ]) {
        for (const completed of [false, true]) {
            test(`${label} ${noVirtual ? "without map" : "with map"}: ${completed ? "unlocked" : "locked"} by pre-test completion`, async () => {
                apiGet.mockImplementation(async (url) => url === "/session" ? {loggedIn: false} : {
                    course: {course_id: 3, course_name: "Course"},
                    topics: [{topic_id: 4, topic_name: "Topic", is_active: true,
                        activity_access: {is_open: completed, message: completed ? null : message}}],
                    active_session: null,
                });
                render(<Page noVirtual={noVirtual} activitySearchParams="group_id=101" />);
                const start = await screen.findByRole("button", {name: button});
                await waitFor(() => completed ? expect(start).toBeEnabled() : expect(start).toBeDisabled());
                if (!completed) {
                    expect(screen.getByRole("status")).toHaveTextContent(message);
                    fireEvent.click(start);
                    expect(apiPost).not.toHaveBeenCalled();
                    expect(screen.queryByRole("link", {name: /pre-test/i})).not.toBeInTheDocument();
                }
            });
        }
    }
}

test("pre-test itself remains accessible while exercises are locked", async () => {
    apiGet.mockImplementation(async (url) => url === "/session" ? {loggedIn: false} : {
        course: {course_name: "Course"}, topics: [{topic_id: 4, topic_name: "Topic", is_active: true,
            pre_test_start_at: "2020-01-01", pre_test_end_at: "2099-01-01", show_pre_test: true,
            pre_test_access: {is_open: true, start_at: "2020-01-01", end_at: "2099-01-01"}, activity_access: {is_open: false, message}}],
    });
    render(<IndividualActivityPage />);
    expect(await screen.findByRole("button", {name: "Start Activity"})).toBeDisabled();
    fireEvent.click(screen.getByRole("button", {name: /^Pre-test$/i}));
    expect(screen.getByRole("button", {name: "Start Activity"})).toBeEnabled();
});
