import React from "react";
import {render, screen} from "@testing-library/react";
import UserHUD from "./UserHUD";

const student = {name: "Student", role_id: 1, role_name: "Student", gamification_enabled: true};

test.each([
  ["Group C", false, "https://forms.gle/E8ca6RgwHvuLoqQX6", "https://forms.gle/TJ8ukaGqGBvR9SVK8"],
  ["Group B", true, "https://forms.gle/G1GrbUuC8RytFFa86", "https://forms.gle/52X3tAcyC2fe7yNj6"],
])("%s students see only their Q1/Q2 links regardless of virtualspace setting", (group, virtualSpace, q1, q2) => {
  const {container} = render(<UserHUD hideAvatar currentUser={{...student, course_group_name: group, virtual_space_enabled: virtualSpace}} onOpenHelp={() => {}} />);
  const links = screen.getAllByRole("link");
  expect(links).toHaveLength(2);
  expect(screen.getByRole("link", {name: `Buka kuesioner Q1 ${group}`})).toHaveAttribute("href", q1);
  expect(screen.getByRole("link", {name: `Buka kuesioner Q2 ${group}`})).toHaveAttribute("href", q2);
  links.forEach((link) => {
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
  expect(container.querySelector(".user-hud__help").nextElementSibling).toBe(links[0]);
  expect(links.map((link) => link.textContent)).toEqual(["Q1", "Q2"]);
  expect(screen.queryByRole("link", {name: "Open feedback form"})).not.toBeInTheDocument();
});

test.each(["Group A", "", "Other group"])("no questionnaire links are shown for group '%s'", (group) => {
  render(<UserHUD hideAvatar currentUser={{...student, course_group_name: group}} />);
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

test("instructors never receive student questionnaire links, even without a role name", () => {
  render(<UserHUD hideAvatar currentUser={{...student, role_id: 2, role_name: undefined, course_group_name: "Group C"}} />);
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
