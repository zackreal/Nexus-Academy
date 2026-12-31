use app::models::Student;
use app::seeders;
use laravel::testing::prelude::*;

#[laravel::test]
async fn demo_accounts_can_reach_their_home_page(app: Application) -> laravel::Result<()> {
    app.seed(seeders::demo).await;

    assert_eq!(Student::query().count().await?, 1020);
    app.post("/masuk")
        .form([("email", "mahasiswa@kampus.example"), ("password", "contoh-nexus-2027")])
        .await
        .assert_redirect_to("/beranda");

    Ok(())
}
