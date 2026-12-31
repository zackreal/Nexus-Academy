use laravel::auth::{Authenticate, RedirectIfAuthenticated, RequirePassword};
use laravel::http::middleware::Throttle;
use laravel::prelude::*;
use laravel::time::ToSpan;

use crate::http::handlers::{
    academic_periods, academic_policy, audit_logs, class_offerings, class_publications, class_sections, courses,
    curricula, curriculum_courses, curriculum_publications, dashboard, institution, password_confirmation,
    period_transitions, rooms, schedule_checks, schedules, security, sessions, students, teaching_schedule,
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
            route.get("/periode", academic_periods::index);
            route.post("/periode", academic_periods::store);
            route.put("/periode/{academic_period}", academic_periods::update);
            route.post("/periode/{academic_period}/tahap", period_transitions::store);
            route.get("/ruang", rooms::index);
            route.post("/ruang", rooms::store);
            route.put("/ruang/{room}", rooms::update);
            route.get("/mata-kuliah", courses::index);
            route.post("/mata-kuliah", courses::store);
            route.put("/mata-kuliah/{course}", courses::update);
            route.get("/kurikulum", curricula::index);
            route.post("/kurikulum", curricula::store);
            route.get("/kurikulum/{curriculum}", curricula::show);
            route.put("/kurikulum/{curriculum}", curricula::update);
            route.delete("/kurikulum/{curriculum}", curricula::destroy);
            route.post("/kurikulum/{curriculum}/terbit", curriculum_publications::store);
            route.post("/kurikulum/{curriculum}/mata-kuliah", curriculum_courses::store);
            route.put(
                "/kurikulum/{curriculum}/mata-kuliah/{curriculum_course}",
                curriculum_courses::update,
            );
            route.delete(
                "/kurikulum/{curriculum}/mata-kuliah/{curriculum_course}",
                curriculum_courses::destroy,
            );
            route.get("/kelas", class_sections::index);
            route.post("/kelas", class_sections::store);
            route.post("/kelas/terbit", class_publications::store);
            route.post("/kelas/periksa", schedule_checks::store);
            route.put("/kelas/{class_section}", class_sections::update);
            route.delete("/kelas/{class_section}", class_sections::destroy);
            route.delete("/kelas/{class_section}/terbit", class_publications::destroy);
            route.get("/jadwal", schedules::index);
            route.get("/jadwal-mengajar", teaching_schedule::show);
            route.get("/penawaran-kelas", class_offerings::index);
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
