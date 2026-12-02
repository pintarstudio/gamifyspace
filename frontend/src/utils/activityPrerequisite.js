export function activityLockMessage(topic) {
    if (!topic || topic.is_active === false || topic.show_topic === false) {
        return "Aktivitas baru hanya tersedia pada topik yang aktif.";
    }
    if (topic.activity_access?.is_open === true) return null;
    return topic.activity_access?.message
        || "Selesaikan pre-test pada topik aktif terlebih dahulu untuk membuka aktivitas ini.";
}
