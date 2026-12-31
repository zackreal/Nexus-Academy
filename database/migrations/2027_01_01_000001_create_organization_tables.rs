use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("institutions", |table| {
            table.id();
            table.string("name");
            table.enumeration("ownership", ["negeri", "swasta"]).nullable();
            table.string("fee_term").length(40);
            table.enumeration("timezone", ["WIB", "WITA", "WIT"]).default("WIB");
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("faculties", |table| {
            table.id();
            table.foreign_id("institution_id").constrained().restrict_on_delete();
            table.string("code").length(20).unique();
            table.string("name");
            table.boolean("active").default(true);
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("study_programs", |table| {
            table.id();
            table.foreign_id("faculty_id").constrained().restrict_on_delete();
            table.string("code").length(20).unique();
            table.string("name");
            table.enumeration("degree", ["D3", "D4", "S1", "S2", "S3"]);
            table.boolean("active").default(true);
            table.timestamps();
        })
        .await
}
