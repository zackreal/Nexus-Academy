use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("assessment_components", |table| {
            table.id();
            table.foreign_id("class_section_id").constrained().cascade_on_delete();
            table.string("name").length(40);
            table.integer("weight");
            table.integer("position");
            table.timestamps();

            table.index(["class_section_id"]);
        })
        .await?;

    // Nilai angka disimpan dalam perseratus: 8750 berarti 87,50...
    tx.schema()
        .create("assessment_scores", |table| {
            table.id();
            table.foreign_id("assessment_component_id").constrained().cascade_on_delete();
            table.foreign_id("class_enrollment_id").constrained().cascade_on_delete();
            table.integer("score");
            table.timestamps();

            table.unique(["assessment_component_id", "class_enrollment_id"]);
            table.index(["class_enrollment_id"]);
        })
        .await?;

    tx.schema()
        .create("grade_sheets", |table| {
            table.id();
            table.foreign_id("class_section_id").unique().constrained().restrict_on_delete();
            table.enumeration("status", ["terbuka", "dikirim", "terkunci"]).default("terbuka");
            // Alasan terakhir saat prodi mengembalikan nilai ke dosen...
            table.string("note").length(500).nullable();
            table.timestamp("submitted_at").nullable();
            table.timestamp("locked_at").nullable();
            // Kebijakan yang berlaku saat dikunci, supaya koreksi memakai skala yang sama...
            table.foreign_id("campus_policy_id").nullable().constrained().restrict_on_delete();
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("final_grades", |table| {
            table.id();
            table.foreign_id("student_id").constrained().restrict_on_delete();
            table.foreign_id("course_id").constrained().restrict_on_delete();
            table.foreign_id("academic_period_id").constrained().restrict_on_delete();
            // Kosong untuk riwayat yang dipindahkan dari sistem lama...
            table.foreign_id("class_section_id").nullable().constrained().restrict_on_delete();
            table.integer("credits");
            table.integer("score").nullable();
            table.string("letter").length(2);
            table.integer("points");
            table.timestamps();

            table.unique(["student_id", "course_id", "academic_period_id"]);
            table.index(["class_section_id"]);
        })
        .await?;

    tx.schema()
        .create("grade_corrections", |table| {
            table.id();
            table.foreign_id("final_grade_id").constrained().restrict_on_delete();
            table.enumeration("status", ["menunggu", "disetujui", "ditolak"]).default("menunggu");
            table.jsonb("change");
            table.string("reason").length(500);
            table.foreign_id("requested_by").references("users").restrict_on_delete();
            table.foreign_id("decided_by").nullable().references("users").restrict_on_delete();
            table.string("decision_note").length(500).nullable();
            table.timestamps();

            table.index(["status"]);
        })
        .await?;

    for statement in [
        "alter table assessment_components add constraint assessment_components_weight check (weight between 1 and 100)",
        "alter table assessment_scores add constraint assessment_scores_range check (score between 0 and 10000)",
        "alter table final_grades add constraint final_grades_values check ( \
         credits between 1 and 20 and points between 0 and 400 and (score is null or score between 0 and 10000))",
        "create unique index grade_corrections_one_waiting on grade_corrections (final_grade_id) where status = 'menunggu'",
    ] {
        tx.query(statement).statement().await?;
    }

    Ok(())
}
