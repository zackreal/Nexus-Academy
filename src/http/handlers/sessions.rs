use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Inertia, Page, props};
use laravel::prelude::*;
use laravel::validation::invalid;

use super::dashboard;
use crate::models::User;

#[laravel::auth::page(login)]
pub async fn create() -> Page {
    inertia::render("Auth/Login", props! {})
}

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
}

pub async fn store(auth: Auth<User>, form: Valid<Login>) -> laravel::Result<Redirect> {
    let deactivated = User::query()
        .filter(User::email.eq(&form.email) & User::deactivated_at.is_not_null())
        .exists()
        .await?;

    // Status akun hanya disebut kepada orang yang tahu kata sandinya...
    if deactivated && auth.validate(&form.email, &form.password).await?.is_some() {
        invalid!(email => "Akun ini dinonaktifkan. Hubungi administrator.");
    }

    auth.attempt(&form.email, &form.password).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}

pub async fn destroy(auth: Auth<User>, inertia: Inertia) -> laravel::Result<Redirect> {
    auth.logout().await?;
    inertia.clear_history();

    Ok(redirect!(create))
}
