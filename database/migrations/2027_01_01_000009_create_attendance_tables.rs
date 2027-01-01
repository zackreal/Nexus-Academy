use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("class_sessions", |table| {
            table.id();
            table.foreign_id("class_section_id").constrained().restrict_on_delete();
            table.integer("number");
            table.date("held_on");
            table.string("topic").length(200);
            table.foreign_id("recorded_by").references("users").restrict_on_delete();
            table.timestamps();

            table.unique(["class_section_id", "number"]);
        })
        .await?;

    // Mengacu ke mahasiswa, bukan ke kepesertaan kelas, supaya catatannya tetap ada bila KRS berubah...
    tx.schema()
        .create("attendance_records", |table| {
            table.id();
            table.foreign_id("class_session_id").constrained().cascade_on_delete();
            table.foreign_id("student_id").constrained().restrict_on_delete();
            table.enumeration("status", ["hadir", "izin", "sakit", "alpa"]);
            table.timestamps();

            table.unique(["class_session_id", "student_id"]);
            table.index(["student_id"]);
        })
        .await?;

    tx.schema()
        .create("attendance_corrections", |table| {
            table.id();
            table.foreign_id("class_section_id").constrained().restrict_on_delete();
            // Nomor, bukan id, karena pertemuannya sendiri bisa dihapus...
            table.integer("session_number");
            table.foreign_id("student_id").constrained().restrict_on_delete();
            table.enumeration("before", ["hadir", "izin", "sakit", "alpa"]).nullable();
            table.enumeration("after", ["hadir", "izin", "sakit", "alpa"]);
            table.string("reason").length(500);
            table.foreign_id("corrected_by").references("users").restrict_on_delete();
            table.timestamps();

            table.index(["class_section_id"]);
        })
        .await?;

    for statement in [
        "alter table class_sessions add constraint class_sessions_number check (number between 1 and 32)",
        "create trigger attendance_corrections_append_only before update or delete or truncate on attendance_corrections \
         for each statement execute function reject_history_change()",
    ] {
        tx.query(statement).statement().await?;
    }

    Ok(())
}
