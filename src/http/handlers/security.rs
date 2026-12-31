use laravel::auth::{Auth, TwoFactor};
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::json;

use crate::audit::Entry;
use crate::models::User;
use crate::{access, config};

pub async fn show(user: Authenticated<User>, two_factor: TwoFactor<User>) -> laravel::Result<Page> {
    let setup = match two_factor.pending()? {
        Some(setup) => Some(json!({ "qrCode": setup.qr_code_svg()?, "key": setup.secret() })),
        None => None,
    };
    let recovery_codes = user.two_factor.as_ref().map(|credentials| credentials.recovery_codes());
    let required = config::two_factor_required() && access::of(user.id).await?.needs_two_factor();

    Ok(inertia::render(
        "Settings/Security",
        props! {
            setup => setup,
            recoveryCodes => recovery_codes,
            required => required,
        },
    ))
}

pub async fn enable(two_factor: TwoFactor<User>) -> laravel::Result<Redirect> {
    two_factor.enable().await?;

    Ok(redirect!(show))
}

#[laravel::input]
#[validate(authenticated)]
pub struct ConfirmTwoFactor {
    #[validate(required)]
    code: Password,
}

pub async fn confirm(two_factor: TwoFactor<User>, form: Valid<ConfirmTwoFactor>) -> laravel::Result<Redirect> {
    two_factor.confirm(&form.code).await?;
    inertia::flash("toast", "Verifikasi dua langkah aktif. Simpan kode cadangannya.")?;

    Ok(redirect!(show))
}

pub async fn regenerate_codes(user: Authenticated<User>, two_factor: TwoFactor<User>) -> laravel::Result<Redirect> {
    two_factor.regenerate_recovery_codes().await?;
    Entry::new(&user, "akun.kode_cadangan_baru", "pengguna", user.id, &user.name)
        .record()
        .await?;
    inertia::flash("toast", "Kode cadangan baru dibuat. Kode lama tidak berlaku lagi.")?;

    Ok(redirect!(show))
}

pub async fn disable(user: Authenticated<User>, two_factor: TwoFactor<User>) -> laravel::Result<Redirect> {
    let required = config::two_factor_required() && access::of(user.id).await?.needs_two_factor();
    laravel::abort_if(required, 403)?;

    two_factor.disable().await?;
    Entry::new(&user, "akun.dua_langkah_mati", "pengguna", user.id, &user.name)
        .record()
        .await?;
    inertia::flash("toast", "Verifikasi dua langkah dimatikan.")?;

    Ok(redirect!(show))
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdatePassword {
    #[validate(required, min_length(12), confirmed)]
    password: Password,
}

pub async fn update_password(auth: Auth<User>, form: Valid<UpdatePassword>) -> laravel::Result<Redirect> {
    auth.update_password(&form.password).await?;
    inertia::flash("toast", "Kata sandi baru tersimpan. Perangkat lain sudah dikeluarkan.")?;

    Ok(redirect!(show))
}
