use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("study_plan_items", |table| {
            table
                .foreign_id("backup_class_section_id")
                .nullable()
                .references("class_sections")
                .null_on_delete();
        })
        .await
}
