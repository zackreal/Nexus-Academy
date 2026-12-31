use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("fee_clearances", |table| {
            table.id();
            table.foreign_id("student_id").constrained().restrict_on_delete();
            table.foreign_id("academic_period_id").constrained().restrict_on_delete();
            table.enumeration("kind", ["lunas", "keringanan"]);
            table.foreign_id("recorded_by").nullable().references("users").restrict_on_delete();
            table.timestamps();

            table.unique(["student_id", "academic_period_id"]);
        })
        .await?;

    tx.schema()
        .create("study_plans", |table| {
            table.id();
            table.foreign_id("student_id").constrained().restrict_on_delete();
            table.foreign_id("academic_period_id").constrained().restrict_on_delete();
            table.enumeration("status", ["draf", "diajukan", "dikembalikan", "disetujui"]).default("draf");
            // Naik setiap kali isinya berubah, supaya dua perangkat tidak saling menimpa...
            table.integer("revision").default(0);
            table.timestamp("submitted_at").nullable();
            table.timestamp("approved_at").nullable();
            table.timestamps();

            table.unique(["student_id", "academic_period_id"]);
            table.index(["academic_period_id", "status"]);
        })
        .await?;

    tx.schema()
        .create("study_plan_items", |table| {
            table.id();
            table.foreign_id("study_plan_id").constrained().cascade_on_delete();
            table.foreign_id("class_section_id").constrained().cascade_on_delete();
            table.timestamps();

            table.unique(["study_plan_id", "class_section_id"]);
        })
        .await?;

    tx.schema()
        .create("study_plan_events", |table| {
            table.id();
            table.foreign_id("study_plan_id").constrained().restrict_on_delete();
            table.foreign_id("actor_id").nullable().references("users").restrict_on_delete();
            table.string("actor_name");
            table.enumeration("action", ["ajukan", "tarik", "setujui", "kembalikan", "ubah", "batal_ubah"]);
            table.jsonb("classes");
            table.integer("credits");
            table.string("note").length(500).nullable();
            table.timestamps();

            table.index(["study_plan_id"]);
        })
        .await?;

    // Satu baris berarti satu kursi yang terpakai...
    tx.schema()
        .create("class_enrollments", |table| {
            table.id();
            table.foreign_id("study_plan_id").constrained().restrict_on_delete();
            table.foreign_id("student_id").constrained().restrict_on_delete();
            table.foreign_id("class_section_id").constrained().restrict_on_delete();
            table.enumeration("status", ["dipesan", "terdaftar"]);
            table.timestamps();

            table.unique(["class_section_id", "student_id"]);
            table.index(["student_id"]);
            table.index(["study_plan_id"]);
        })
        .await?;

    tx.query(
        "create trigger study_plan_events_append_only before update or delete or truncate on study_plan_events \
         for each statement execute function reject_history_change()",
    )
    .statement()
    .await?;

    Ok(())
}
