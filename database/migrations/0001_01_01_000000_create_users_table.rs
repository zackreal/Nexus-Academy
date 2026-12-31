use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("users", |table| {
            table.id();
            table.string("name");
            table.string("email").unique();
            table.timestamp("email_verified_at").nullable();
            table.string("password");
            table.text("two_factor").nullable();
            table.timestamp("deactivated_at").nullable();
            table.timestamp("last_login_at").nullable();
            table.remember_token();
            table.timestamps();
        })
        .await
}
