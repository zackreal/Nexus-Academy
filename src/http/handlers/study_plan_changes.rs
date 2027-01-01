use std::collections::HashMap;

use laravel::db;
use laravel::inertia;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;

use super::study_plans::{fill, find, held, open_plan, release, remember};
use crate::models::{AcademicPeriod, PlanAction, PlanStatus, User};

/// Membuka KRS yang sudah disetujui untuk diubah. Versi yang disetujui tetap berlaku sampai penggantinya disetujui.
pub async fn store(user: Authenticated<User>, academic_period: AcademicPeriod) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
        let (student, period) = open_plan(&user, academic_period.id).await?;

        match find(&student, &period).await? {
            Some(mut plan) if plan.status == PlanStatus::Disetujui => {
                update!(plan { status: PlanStatus::Draf, revision += 1 }).await?;
                remember(&user, &plan, PlanAction::Ubah, None).await
            }
            _ => invalid!(plan => "Hanya KRS yang sudah disetujui yang perlu dibuka untuk perubahan."),
        }
    })
    .await?;

    Ok(Redirect::to(format!("/krs?periode={}", academic_period.id)))
}

pub async fn destroy(user: Authenticated<User>, academic_period: AcademicPeriod) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
        let (student, period) = open_plan(&user, academic_period.id).await?;

        match find(&student, &period).await? {
            Some(mut plan)
                if plan.approved_at.is_some() && matches!(plan.status, PlanStatus::Draf | PlanStatus::Dikembalikan) =>
            {
                // Kursi baru yang sempat didapat dilepas, sehingga yang tersisa hanya versi yang disetujui...
                release(&plan).await?;
                let approved: Vec<i64> = held(plan.id).await?.iter().map(|row| row.class_section_id).collect();
                fill(&plan, &approved, &HashMap::new()).await?;
                update!(plan { status: PlanStatus::Disetujui, revision += 1 }).await?;
                remember(&user, &plan, PlanAction::BatalUbah, None).await
            }
            _ => invalid!(plan => "Tidak ada perubahan yang bisa dibatalkan."),
        }
    })
    .await?;

    inertia::flash("toast", "Perubahan dibatalkan. KRS yang disetujui tetap berlaku.")?;

    Ok(Redirect::to(format!("/krs?periode={}", academic_period.id)))
}
