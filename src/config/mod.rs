mod cors;
mod database;
pub mod services;

use services::Security;

/// Verifikasi dua langkah hanya bisa dilewati di komputer pengembang (`APP_ENV=local`).
pub fn two_factor_required() -> bool {
    let config = laravel::config();

    !(config.app.env.is_local() && config.section::<Security>().skip_two_factor_locally)
}
