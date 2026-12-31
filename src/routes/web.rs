use laravel::auth::{Authenticate, RedirectIfAuthenticated, RequirePassword};
use laravel::http::middleware::Throttle;
use laravel::prelude::*;
use laravel::time::ToSpan;

use crate::http::handlers::{
    academic_policy, audit_logs, dashboard, institution, password_confirmation, security, sessions, students,
    two_factor_challenge, user_deactivations, user_roles, users,
};
use crate::http::middleware::{ensure_active, ensure_two_factor};

pub fn routes(route: &mut Router) {
    route.get("/", async || Redirect::to("/beranda"));

    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/masuk", sessions::create);
        route.post("/masuk", sessions::store);
        route.get("/verifikasi", two_factor_challenge::create);
        route.post("/verifikasi", two_factor_challenge::store);
    });

    route.middleware((Authenticate, ensure_active)).group(|route| {
        route.post("/keluar", sessions::destroy);
        route.get("/konfirmasi-sandi", password_confirmation::create);
        route
            .post("/konfirmasi-sandi", password_confirmation::store)
            .middleware(Throttle::per_minute(5));

        route.middleware(RequirePassword::within(30.minutes())).group(|route| {
            route.get("/keamanan", security::show);
            route.post("/keamanan/dua-langkah", security::enable);
            route.post("/keamanan/dua-langkah/konfirmasi", security::confirm);
            route.post("/keamanan/dua-langkah/kode-cadangan", security::regenerate_codes);
            route.delete("/keamanan/dua-langkah", security::disable);
            route.put("/keamanan/sandi", security::update_password);
        });

        route.middleware(ensure_two_factor).group(|route| {
            route.get("/beranda", dashboard::show);
            route.get("/mahasiswa", students::index);
            route.get("/mahasiswa/{student}", students::show);
            route.get("/kebijakan", academic_policy::edit);
            route.post("/kebijakan", academic_policy::store);
            route.get("/institusi", institution::edit);
            route.put("/institusi", institution::update);
            route.get("/audit", audit_logs::index);
            route.get("/pengguna", users::index);
            route.get("/pengguna/{user}", users::show);
            route.post("/pengguna/{user}/peran", user_roles::store);
            route.delete("/pengguna/{user}/peran/{role_assignment}", user_roles::destroy);
            route.post("/pengguna/{user}/nonaktif", user_deactivations::store);
            route.delete("/pengguna/{user}/nonaktif", user_deactivations::destroy);
        });
    });

    route.fallback(async || laravel::abort(404));
}
