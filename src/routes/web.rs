use laravel::auth::{Authenticate, RedirectIfAuthenticated, RequirePassword};
use laravel::http::middleware::Throttle;
use laravel::prelude::*;
use laravel::time::ToSpan;

use crate::http::handlers::{
    academic_periods, academic_policy, advisees, assessment_components, audit_logs, class_attendance, class_offerings,
    class_publications, class_sections, courses, curricula, curriculum_courses, curriculum_publications, dashboard,
    fee_clearances, grade_corrections, grade_locks, grade_sheets, grade_submissions, institution,
    password_confirmation, period_transitions, plan_decisions, plan_monitoring, rooms, schedule_checks, schedules,
    security, sessions, student_attendance, students, study_plan_changes, study_plan_submissions, study_plans,
    study_results, teaching_schedule, two_factor_challenge, user_deactivations, user_roles, users,
};
use crate::http::middleware::{confirm_identity, ensure_active, ensure_two_factor, limit_plan_changes};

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
        route.put("/konfirmasi-sandi", password_confirmation::update);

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
            route.get("/krs", study_plans::show);
            route.middleware(limit_plan_changes).group(|route| {
                route.put("/krs/{academic_period}", study_plans::update);
                route.post("/krs/{academic_period}/pengajuan", study_plan_submissions::store);
                route.delete("/krs/{academic_period}/pengajuan", study_plan_submissions::destroy);
                route.post("/krs/{academic_period}/perubahan", study_plan_changes::store);
                route.delete("/krs/{academic_period}/perubahan", study_plan_changes::destroy);
            });
            route.get("/bimbingan", advisees::index);
            route.get("/bimbingan/{study_plan}", advisees::show);
            route.post("/bimbingan/{study_plan}/keputusan", plan_decisions::store);
            route.get("/pemantauan-krs", plan_monitoring::index);
            route.get("/pembayaran", fee_clearances::index);
            route.post("/pembayaran", fee_clearances::store);
            route.delete("/pembayaran/{academic_period}/{student}", fee_clearances::destroy);
            route.get("/presensi", class_attendance::index);
            route.get("/rekap-presensi", class_attendance::report);
            route.get("/presensi/{class_section}", class_attendance::show);
            route.post("/presensi/{class_section}", class_attendance::store);
            route.put("/presensi/{class_section}/{class_session}", class_attendance::update);
            route.delete("/presensi/{class_section}/{class_session}", class_attendance::destroy);
            route.get("/kehadiran", student_attendance::show);
            route.get("/nilai", grade_sheets::index);
            route.get("/pemeriksaan-nilai", grade_sheets::review);
            route.get("/nilai/{class_section}", grade_sheets::show);
            route.get("/koreksi-nilai", grade_corrections::index);
            route.get("/hasil-studi", study_results::show);
            route.get("/institusi", institution::edit);
            route.put("/institusi", institution::update);
            route.get("/audit", audit_logs::index);
            route.get("/pengguna", users::index);
            route.get("/pengguna/{user}", users::show);

            // Aksi berisiko: kata sandi diminta lagi bila belum dikonfirmasi dalam satu jam terakhir...
            route.middleware(confirm_identity).group(|route| {
                route.put("/nilai/{class_section}", grade_sheets::update);
                route.put("/nilai/{class_section}/komponen", assessment_components::update);
                route.post("/nilai/{class_section}/pengiriman", grade_submissions::store);
                route.delete("/nilai/{class_section}/pengiriman", grade_submissions::destroy);
                route.post("/nilai/{class_section}/kunci", grade_locks::store);
                route.post("/nilai/{class_section}/koreksi", grade_corrections::store);
                route.put("/koreksi-nilai/{grade_correction}", grade_corrections::update);
                route.post("/pengguna/{user}/peran", user_roles::store);
                route.delete("/pengguna/{user}/peran/{role_assignment}", user_roles::destroy);
                route.post("/pengguna/{user}/nonaktif", user_deactivations::store);
                route.delete("/pengguna/{user}/nonaktif", user_deactivations::destroy);
            });
        });
    });

    route.fallback(async || laravel::abort(404));
}
