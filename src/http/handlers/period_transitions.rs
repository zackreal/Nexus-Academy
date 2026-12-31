use laravel::db;
use laravel::inertia;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use super::academic_periods::{self, authorize, lock};
use crate::audit::Entry;
use crate::models::{AcademicPeriod, Institution, PeriodStatus, User};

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
