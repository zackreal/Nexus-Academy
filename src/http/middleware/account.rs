use laravel::auth::Auth;
use laravel::context;
use laravel::http::{Next, middleware};
use laravel::prelude::*;

use crate::models::User;
use crate::{access, audit, config};

/// Simpan alamat IP untuk catatan audit.
#[middleware]
pub async fn remember_ip(request: Request, next: Next) -> Response {
    context::add_hidden(audit::IP_KEY, request.ip().to_string());

    next.run(request).await
}

/// Akun yang dinonaktifkan langsung keluar pada permintaan berikutnya.
#[middleware]
pub async fn ensure_active(auth: Auth<User>, request: Request, next: Next) -> laravel::Result<Response> {
    if auth.user().await?.is_some_and(|user| user.deactivated_at.is_some()) {
        auth.logout().await?;

        return Ok(Redirect::to("/masuk")
            .with("status", "Akun Anda dinonaktifkan. Hubungi administrator.")
            .into_response());
    }

    Ok(next.run(request).await)
}

/// Peran selain mahasiswa wajib memakai verifikasi dua langkah.
#[middleware]
pub async fn ensure_two_factor(auth: Auth<User>, request: Request, next: Next) -> laravel::Result<Response> {
    if let Some(user) = auth.user().await?
        && config::two_factor_required()
        && !user.has_two_factor()
        && access::of(user.id).await?.needs_two_factor()
    {
        return Ok(Redirect::to("/keamanan").into_response());
    }

    Ok(next.run(request).await)
}
