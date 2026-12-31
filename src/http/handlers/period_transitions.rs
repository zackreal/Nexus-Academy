use laravel::db;
use laravel::inertia;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use super::academic_periods::{self, authorize, lock};
use crate::audit::Entry;
use crate::models::{
    AcademicPeriod, ClassEnrollment, ClassSection, EnrollmentStatus, GradeSheet, Institution, PeriodStatus,
    SheetStatus, User,
};

/// Memajukan periode satu tahap: persiapan, berjalan, lalu selesai. Tahapnya tidak bisa mundur.
pub async fn store(user: Authenticated<User>, academic_period: AcademicPeriod) -> laravel::Result<Redirect> {
    authorize(&user).await?;

    let next = db::transaction(async |_| {
        // Kunci institusi mencegah dua periode dijalankan bersamaan...
        Institution::query()
            .order_by(Institution::id)
            .lock_for_update()
            .first_or_fail()
            .await?;
        let mut period = lock(academic_period.id).await?;
        let before = period.status;

        // Halaman yang sudah usang tidak boleh memajukan periode dua kali...
        if before != academic_period.status {
            invalid!(period => "Status periode baru saja berubah. Muat ulang halaman.");
        }

        let next = match before {
            PeriodStatus::Persiapan => PeriodStatus::Berjalan,
            PeriodStatus::Berjalan => PeriodStatus::Selesai,
            PeriodStatus::Selesai => invalid!(period => "Periode ini sudah selesai."),
        };

        if next == PeriodStatus::Berjalan
            && let Some(running) = AcademicPeriod::running().await?
        {
            invalid!(period => format!("{} masih berjalan. Selesaikan periode itu dulu.", running.name()));
        }

        if next == PeriodStatus::Selesai {
            ensure_graded(&period).await?;
        }

        update!(period { status: next }).await?;

        Entry::new(&user, "periode.ubah_status", "periode", period.id, period.name())
            .change(json!({ "status": before }), json!({ "status": next }))
            .record()
            .await?;

        Ok(next)
    })
    .await?;

    inertia::flash(
        "toast",
        if next == PeriodStatus::Berjalan {
            "Periode mulai berjalan."
        } else {
            "Periode ditutup. Kelasnya tidak bisa diubah lagi."
        },
    )?;

    Ok(redirect!(academic_periods::index))
}

/// Periode baru boleh ditutup setelah nilai semua kelas yang punya peserta dikunci.
async fn ensure_graded(period: &AcademicPeriod) -> laravel::Result<()> {
    let locked = GradeSheet::query()
        .filter(GradeSheet::status.eq(SheetStatus::Terkunci))
        .select_column(GradeSheet::class_section_id);
    let attended = ClassEnrollment::query()
        .filter(ClassEnrollment::status.eq(EnrollmentStatus::Terdaftar))
        .select_column(ClassEnrollment::class_section_id);
    let waiting = ClassSection::query()
        .filter(
            ClassSection::academic_period_id.eq(period.id)
                & ClassSection::id.is_in(attended)
                & !ClassSection::id.is_in(locked),
        )
        .count()
        .await?;

    if waiting > 0 {
        invalid!(period => format!("Nilai {waiting} kelas belum dikunci. Kunci semuanya sebelum menutup periode."));
    }

    Ok(())
}
