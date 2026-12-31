use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("campus_policies", |table| {
            table.id();
            table.integer("version").unique();
            table.jsonb("rules");
            table.string("reason").length(500);
            table.foreign_id("created_by").nullable().references("users").restrict_on_delete();
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("audit_logs", |table| {
            table.id();
            table.foreign_id("actor_id").nullable().references("users").restrict_on_delete();
            table.string("actor_name");
            table.string("action").length(80);
            table.string("subject_type").length(60);
            table.string("subject_id").length(60).nullable();
            table.string("subject_name");
            table.jsonb("before").nullable();
            table.jsonb("after").nullable();
            table.string("reason").length(500).nullable();
            table.string("ip").length(45).nullable();
            table.timestamp("created_at").use_current();

            table.index(["created_at"]);
            table.index(["action"]);
            table.index(["subject_type", "subject_id"]);
        })
        .await?;

    tx.query(
        "create function reject_history_change() returns trigger language plpgsql as \
         $$ begin raise exception 'Riwayat di tabel % tidak boleh diubah atau dihapus', tg_table_name; end $$",
    )
    .statement()
    .await?;

    for statement in [
        "create trigger audit_logs_append_only before update or delete or truncate on audit_logs \
         for each statement execute function reject_history_change()",
        "create trigger campus_policies_append_only before update or delete or truncate on campus_policies \
         for each statement execute function reject_history_change()",
        "create trigger student_status_histories_append_only before update or delete or truncate on student_status_histories \
         for each statement execute function reject_history_change()",
    ] {
        tx.query(statement).statement().await?;
    }

    Ok(())
}
