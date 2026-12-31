use app::models::User;
use laravel::auth::TwoFactorCredentials;
use laravel::model::{create, update};
use laravel::testing::prelude::*;

mod support;
use support::{account, grant};

#[laravel::test]
async fn guests_are_sent_to_the_login_page(app: Application) {
    for path in [
        "/beranda",
        "/mahasiswa",
        "/kebijakan",
        "/institusi",
        "/audit",
        "/pengguna",
        "/keamanan",
    ] {
        app.get(path).await.assert_redirect_to("/masuk");
    }
}

#[laravel::test]
async fn a_student_signs_in_and_the_login_is_audited(app: Application) -> laravel::Result<()> {
    let user = account("mahasiswa").await?;

    app.post("/masuk")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_redirect_to("/beranda")
        .assert_authenticated_as(&user);

    app.assert_database_has("audit_logs", json!({ "action": "akun.masuk", "actor_name": user.name }))
        .await;

    Ok(())
}

#[laravel::test]
async fn a_wrong_password_is_rejected_and_audited(app: Application) -> laravel::Result<()> {
    let user = account("mahasiswa").await?;

    app.post("/masuk")
        .form([("email", user.email.as_str()), ("password", "salah-sekali")])
        .await
        .assert_invalid(&["email"])
        .assert_guest();

    app.assert_database_has(
        "audit_logs",
        json!({ "action": "akun.masuk_gagal", "subject_name": user.email }),
    )
    .await;
    app.assert_database_missing("audit_logs", json!({ "subject_name": "salah-sekali" }))
        .await;

    Ok(())
}

#[laravel::test]
async fn a_deactivated_account_cannot_sign_in_or_continue(app: Application) -> laravel::Result<()> {
    let mut user = account("mahasiswa").await?;
    update!(user {
        deactivated_at: laravel::now()
    })
    .await?;

    app.post("/masuk")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_invalid(&["email"])
        .assert_guest();

    app.get("/beranda").acting_as(&user).await.assert_redirect_to("/masuk");

    Ok(())
}

#[laravel::test]
async fn staff_must_set_up_two_factor_before_working(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    grant(&user, "admin_akademik", None, None).await?;

    app.get("/beranda")
        .acting_as(&user)
        .await
        .assert_redirect_to("/keamanan");
    app.get("/kebijakan")
        .acting_as(&user)
        .await
        .assert_redirect_to("/keamanan");

    let student = account("mahasiswa").await?;
    app.get("/beranda").acting_as(&student).await.assert_ok();

    Ok(())
}

#[laravel::test]
async fn two_factor_setup_and_login_work_end_to_end(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    grant(&user, "dosen", None, None).await?;

    let setup = app
        .post("/keamanan/dua-langkah")
        .acting_as(&user)
        .password_confirmed()
        .await;
    app.post("/keamanan/dua-langkah/konfirmasi")
        .acting_as(&user)
        .password_confirmed()
        .with_cookies_from(&setup)
        .form([("code", setup.two_factor_code())])
        .await
        .assert_valid(&["code"]);
    assert!(User::find_or_fail(user.id).await?.has_two_factor());

    let credentials = TwoFactorCredentials::generate()?;
    let user = create!(User::factory() { password: "password", two_factor: &credentials }).await?;
    let response = app
        .post("/masuk")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await;
    response.assert_redirect_to("/verifikasi").assert_guest();

    app.post("/verifikasi")
        .with_cookies_from(&response)
        .form([("code", credentials.current_code())])
        .await
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn staff_cannot_turn_two_factor_off(app: Application) -> laravel::Result<()> {
    let staff = account("dosen").await?;
    app.delete("/keamanan/dua-langkah")
        .acting_as(&staff)
        .password_confirmed()
        .await
        .assert_forbidden();
    assert!(User::find_or_fail(staff.id).await?.has_two_factor());

    Ok(())
}

#[laravel::test]
async fn security_settings_ask_for_the_password_again(app: Application) -> laravel::Result<()> {
    let user = account("mahasiswa").await?;

    app.get("/keamanan")
        .acting_as(&user)
        .await
        .assert_redirect_to("/konfirmasi-sandi");

    Ok(())
}
