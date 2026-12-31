use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let statuses = ["aktif", "cuti", "nonaktif", "lulus", "mengundurkan_diri", "dikeluarkan", "putus_studi", "mutasi", "wafat"];

    tx.schema()
        .create("students", |table| {
            table.id();
            table.foreign_id("user_id").nullable().unique().constrained().restrict_on_delete();
            table.foreign_id("study_program_id").constrained().restrict_on_delete();
            table.string("nim").length(30).unique();
            table.string("name");
            table.integer("entry_year");
            table.enumeration("status", statuses).default("aktif");
            table.timestamps();

            table.index(["study_program_id", "status"]);
        })
        .await?;

    tx.schema()
        .create("student_status_histories", |table| {
            table.id();
            table.foreign_id("student_id").constrained().restrict_on_delete();
            table.enumeration("from_status", statuses).nullable();
            table.enumeration("to_status", statuses);
            table.date("effective_on");
            table.string("reason").length(500);
            table.foreign_id("changed_by").nullable().references("users").restrict_on_delete();
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("lecturers", |table| {
            table.id();
            table.foreign_id("user_id").nullable().unique().constrained().restrict_on_delete();
            table.foreign_id("study_program_id").constrained().restrict_on_delete();
            table.string("nuptk").length(16).nullable().unique();
            table.string("name");
            table.enumeration("employment", ["tetap", "tidak_tetap"]);
            table.boolean("active").default(true);
            table.timestamps();
        })
        .await?;

    tx.query("alter table lecturers add constraint lecturers_nuptk_16_digits check (nuptk ~ '^[0-9]{16}$')")
        .statement()
        .await?;

    tx.schema()
        .create("academic_advisors", |table| {
            table.id();
            table.foreign_id("student_id").constrained().restrict_on_delete();
            table.foreign_id("lecturer_id").constrained().restrict_on_delete();
            table.date("starts_on");
            table.date("ends_on").nullable();
            table.timestamps();
        })
        .await?;

    tx.query("create unique index academic_advisors_one_current on academic_advisors (student_id) where ends_on is null")
        .statement()
        .await?;

    tx.query("alter table academic_advisors add constraint academic_advisors_period check (ends_on is null or ends_on >= starts_on)")
        .statement()
        .await?;

    Ok(())
}
