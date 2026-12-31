use laravel::auth::events::{
    LoggedIn, LoggedOut, LoginFailed, LoginThrottled, PasswordUpdated, TwoFactorEnabled, TwoFactorFailed,
};
use laravel::event::{Event, listener};
use laravel::model::update;

use crate::audit::Entry;
use crate::models::User;

#[listener]
pub async fn record_login(event: Event<LoggedIn<User>>) -> laravel::Result<()> {
    let mut user = event.user.clone();

    update!(user {
        last_login_at: laravel::now()
    })
    .await?;

    account_entry(&user, "akun.masuk").await
}

#[listener]
pub async fn record_logout(event: Event<LoggedOut<User>>) -> laravel::Result<()> {
    account_entry(&event.user, "akun.keluar").await
}

#[listener]
pub async fn record_password_change(event: Event<PasswordUpdated<User>>) -> laravel::Result<()> {
    account_entry(&event.user, "akun.sandi_diubah").await
}

#[listener]
pub async fn record_two_factor(event: Event<TwoFactorEnabled<User>>) -> laravel::Result<()> {
    account_entry(&event.user, "akun.dua_langkah_aktif").await
}

#[listener]
pub async fn record_two_factor_failure(event: Event<TwoFactorFailed<User>>) -> laravel::Result<()> {
    account_entry(&event.user, "akun.kode_salah").await
}

#[listener]
pub async fn record_failed_login(event: Event<LoginFailed<User>>) -> laravel::Result<()> {
    anonymous_entry("akun.masuk_gagal", &event.login).await
}

#[listener]
pub async fn record_throttled_login(event: Event<LoginThrottled>) -> laravel::Result<()> {
    anonymous_entry("akun.masuk_dibatasi", &event.login).await
}

async fn account_entry(user: &User, action: &str) -> laravel::Result<()> {
    Entry::new(user, action, "pengguna", user.id, &user.name).record().await
}

async fn anonymous_entry(action: &str, login: &str) -> laravel::Result<()> {
    let login: String = login.chars().take(200).collect();

    Entry {
        actor: None,
        action,
        subject: ("pengguna", String::new(), login),
        before: None,
        after: None,
        reason: None,
    }
    .record()
    .await
}
