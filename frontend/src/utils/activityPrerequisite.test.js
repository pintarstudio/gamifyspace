import {activityLockMessage} from "./activityPrerequisite";

test("active topic stays locked until the backend confirms pre-test completion", () => {
    expect(activityLockMessage({is_active: true})).toMatch(/Selesaikan pre-test/);
    expect(activityLockMessage({is_active: true, activity_access: {is_open: false, message: "Pre-test diperlukan"}})).toBe("Pre-test diperlukan");
    expect(activityLockMessage({is_active: true, activity_access: {is_open: true}})).toBeNull();
});

test("a hidden, inactive or missing topic cannot be unlocked by stale completion information", () => {
    for (const topic of [null, {is_active: false}, {show_topic: false}]) {
        expect(activityLockMessage(topic && {...topic, activity_access: {is_open: true}})).toMatch(/topik yang aktif/);
    }
});
