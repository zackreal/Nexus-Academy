use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::invalid;

use super::security;
use crate::models::User;

#[laravel::auth::page(confirm_password)]
pub async fn create() -> Page {
    inertia::render("Auth/ConfirmPassword", props! {})
}

#[laravel::input]
#[validate(authenticated)]
pub struct ConfirmPassword {
    #[validate(required)]
    password: Password,
}

pub async fn store(auth: Auth<User>, form: Valid<ConfirmPassword>) -> laravel::Result<Redirect> {
    auth.confirm_password(&form.password).await?;

    Ok(Redirect::intended(security::show, ()))
}

/// Konfirmasi lewat dialog, tanpa meninggalkan halaman yang sedang dikerjakan.
pub async fn update(
    user: Authenticated<User>,
    auth: Auth<User>,
    form: Valid<ConfirmPassword>,
) -> laravel::Result<Redirect> {
    if rate_limit::attempt(&format!("konfirmasi-sandi:{}", user.id), Limit::per_minute(5))
        .await?
        .is_err()
    {
        invalid!(password => "Terlalu banyak percobaan. Tunggu satu menit, lalu coba lagi.");
    }

    auth.confirm_password(&form.password).await?;

    Ok(Redirect::back())
}
