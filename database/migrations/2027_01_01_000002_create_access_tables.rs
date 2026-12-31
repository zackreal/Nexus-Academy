use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("roles", |table| {
            table.id();
            table.string("code").length(40).unique();
            table.string("name");
            table.string("description");
            table.enumeration("scope", ["universitas", "fakultas", "prodi", "pribadi"]);
            table.boolean("requires_two_factor").default(true);
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("role_permissions", |table| {
            table.id();
            table.foreign_id("role_id").constrained().cascade_on_delete();
            table.string("permission").length(60);

            table.unique(["role_id", "permission"]);
        })
        .await?;

    tx.schema()
        .create("role_assignments", |table| {
            table.id();
            table.foreign_id("user_id").constrained().restrict_on_delete();
            table.foreign_id("role_id").constrained().restrict_on_delete();
            table.foreign_id("faculty_id").nullable().constrained().restrict_on_delete();
            table.foreign_id("study_program_id").nullable().constrained().restrict_on_delete();
            table.timestamps();
        })
        .await?;

    tx.query(
        "create unique index role_assignments_unique on role_assignments \
         (user_id, role_id, faculty_id, study_program_id) nulls not distinct",
    )
    .statement()
    .await?;

    tx.query(
        "alter table role_assignments add constraint role_assignments_one_scope \
         check (faculty_id is null or study_program_id is null)",
    )
    .statement()
    .await?;

    Ok(())
}
