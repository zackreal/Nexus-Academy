use std::time::SystemTime;

use laravel::auth::Auth;
use laravel::http::{Next, middleware};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::invalid;

use crate::models::User;

/// Kunci sesi yang diisi `Auth::confirm_password`.
const CONFIRMED_AT: &str = "auth.password_confirmed_at";

/// Cukup untuk mahasiswa yang memilih kelas dengan cepat, tetapi menahan skrip yang berebut kursi.
/// Dihitung per akun karena satu kampus bisa memakai satu alamat IP.
#[middleware]
pub async fn limit_plan_changes(auth: Auth<User>, request: Request, next: Next) -> laravel::Result<Response> {
    if let Some(user) = auth.user().await?
        && let Err(limited) = rate_limit::attempt(&format!("krs:{}", user.id), Limit::per_minute(30)).await?
    {
        let seconds = limited.retry_after().as_secs().max(1);
        invalid!(plan => format!("Terlalu banyak permintaan. Coba lagi dalam {seconds} detik. KRS Anda tidak berubah."));
    }

    Ok(next.run(request).await)
}

/// Meminta kata sandi lagi bila konfirmasi terakhir lebih dari satu jam. Berbeda dari `RequirePassword`, halaman
/// yang terbuka tidak ditinggalkan: antarmuka menampilkan dialog, lalu mengulang permintaannya.
#[middleware]
pub async fn confirm_identity(request: Request, next: Next) -> laravel::Result<Response> {
    let recent = request
        .session()?
        .get::<SystemTime>(CONFIRMED_AT)
        .and_then(|at| at.duration_since(SystemTime::UNIX_EPOCH).ok())
        .is_some_and(|at| laravel::now().timestamp().as_second() - (at.as_secs() as i64) < 60 * 60);

    if !recent {
        invalid!(confirmation => "Masukkan kata sandi Anda untuk melanjutkan. Perubahan ini belum disimpan.");
    }

    Ok(next.run(request).await)
}
