use laravel::db;
use laravel::inertia;
use laravel::model::{row, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde::Serialize;

use super::study_plans::{
    chosen_ids, ensure_current, ensure_paid, ensure_valid, find, held, items, open_plan, planner, release, remember,
};
use crate::academics::grading::ensure_unsubmitted;
use crate::academics::study_plan::Planner;
use crate::models::{
    AcademicAdvisor, AcademicPeriod, ClassEnrollment, ClassSection, EnrollmentStatus, PlanAction, PlanStatus,
    StudyPlan, User,
};

#[laravel::input]
#[validate(authenticated)]
pub struct Submission {
    revision: i32,
}

/// Hasil perebutan kursi untuk satu kelas pilihan.
#[derive(Serialize)]
struct Outcome {
    course: String,
    /// Kelas yang didapat, atau kelas pilihan bila penuh.
    section: String,
    /// Huruf kelas pilihan semula bila yang didapat adalah cadangannya.
    instead_of: Option<String>,
    secured: bool,
}

/// Mengambil kursi untuk setiap kelas pilihan. Kelas yang penuh tidak menggagalkan kelas lain: kursi yang
/// didapat tetap dipegang, dan KRS baru diajukan ke Dosen PA setelah semua kelasnya punya kursi.
pub async fn store(
    user: Authenticated<User>,
    academic_period: AcademicPeriod,
    form: Valid<Submission>,
) -> laravel::Result<Redirect> {
    let outcomes = db::transaction(async |_| {
        let (student, period) = open_plan(&user, academic_period.id).await?;
        let Some(mut plan) = find(&student, &period).await? else {
            invalid!(plan => "Pilih kelas lebih dulu.");
        };
        ensure_current(&plan, form.revision)?;

        if !matches!(plan.status, PlanStatus::Draf | PlanStatus::Dikembalikan) {
            invalid!(plan => "KRS ini sudah diajukan.");
        }

        let ids = chosen_ids(plan.id).await?;
        if ids.is_empty() {
            invalid!(plan => "Pilih minimal satu kelas.");
        }

        let planner = planner(&student, &period).await?;
        let offered = planner.offered().await?;
        let chosen = ensure_valid(&planner, &offered, &ids)?;
        ensure_paid(&student, &period).await?;
        if AcademicAdvisor::current(student.id).await?.is_none() {
            invalid!(plan => "Program studi belum menetapkan Dosen PA Anda. Hubungi operator program studi.");
        }

        let outcomes = secure(&plan, &planner, &offered, chosen).await?;

        if outcomes.iter().all(|outcome| outcome.secured) {
            update!(plan { status: PlanStatus::Diajukan, submitted_at: laravel::now(), revision += 1 }).await?;
            remember(&user, &plan, PlanAction::Ajukan, None).await?;
        } else {
            update!(plan { revision += 1 }).await?;
        }

        Ok(outcomes)
    })
    .await?;

    let missed = outcomes.iter().filter(|outcome| !outcome.secured).count();
    inertia::flash(
        "toast",
        if missed == 0 {
            "KRS diajukan ke Dosen PA. Kursi Anda sudah dipesan.".to_owned()
        } else {
            format!("{missed} kelas penuh. KRS belum diajukan, tetapi kursi yang didapat tetap Anda pegang.")
        },
    )?;
    inertia::flash("outcomes", outcomes)?;

    Ok(Redirect::to(format!("/krs?periode={}", academic_period.id)))
}

/// Memesan kursi yang belum dipegang. Semua kelas pilihan dan cadangan dikunci sekaligus menurut urutan id,
/// supaya mahasiswa yang berebut kursi terakhir diproses bergantian dan tidak saling menunggu.
async fn secure<'a>(
    plan: &StudyPlan,
    planner: &Planner,
    offered: &'a [ClassSection],
    mut chosen: Vec<&'a ClassSection>,
) -> laravel::Result<Vec<Outcome>> {
    let kept: Vec<i64> = held(plan.id).await?.iter().map(|row| row.class_section_id).collect();
    // Kelas yang dilepas lewat perubahan KRS juga tidak boleh sudah bernilai...
    let removed: Vec<i64> = kept
        .iter()
        .filter(|id| !chosen.iter().any(|class| class.id == **id))
        .copied()
        .collect();
    let mut items = items(plan.id).await?;
    items.retain(|item| !kept.contains(&item.class_section_id));
    let wanted: Vec<i64> = items
        .iter()
        .flat_map(|item| [Some(item.class_section_id), item.backup_class_section_id])
        .flatten()
        .collect();

    ClassSection::query()
        .filter(ClassSection::id.is_in(wanted.clone()))
        .order_by(ClassSection::id)
        .lock_for_no_key_update()
        .get()
        .await?;
    let seats = ClassEnrollment::seats(wanted).await?;
    let free = |class: &ClassSection| seats.get(&class.id).copied().unwrap_or(0) < i64::from(class.capacity);
    let mut outcomes = Vec::new();
    let mut secured = Vec::new();

    for mut item in items {
        let Some(index) = chosen.iter().position(|class| class.id == item.class_section_id) else {
            continue;
        };
        let first = chosen[index];
        let backup = offered
            .iter()
            .find(|class| Some(class.id) == item.backup_class_section_id);
        let taken = if free(first) {
            Some(first)
        } else {
            backup.filter(|class| {
                let mut next = chosen.clone();
                next[index] = class;

                free(class) && planner.violations(&next).is_empty()
            })
        };

        outcomes.push(Outcome {
            course: first.course.name.clone(),
            section: taken.unwrap_or(first).section.clone(),
            instead_of: taken
                .filter(|class| class.id != first.id)
                .map(|_| first.section.clone()),
            secured: taken.is_some(),
        });

        if let Some(class) = taken {
            if class.id != first.id {
                chosen[index] = class;
                update!(item {
                    class_section_id: class.id,
                    backup_class_section_id: None
                })
                .await?;
            }
            secured.push(class.id);
        }
    }

    if secured.is_empty() && !outcomes.is_empty() {
        let full: Vec<String> = outcomes
            .iter()
            .map(|outcome| format!("{} kelas {}", outcome.course, outcome.section))
            .collect();
        invalid!(plan => format!("Kursi sudah penuh: {}. Pilih kelas lain, lalu ajukan lagi.", full.join(", ")));
    }

    ensure_unsubmitted(secured.iter().copied().chain(removed).collect()).await?;
    ClassEnrollment::insert(secured.iter().map(|class| {
        row!(ClassEnrollment {
            study_plan_id: plan.id,
            student_id: plan.student_id,
            class_section_id: *class,
            status: EnrollmentStatus::Dipesan,
        })
    }))
    .await?;

    Ok(outcomes)
}

pub async fn destroy(user: Authenticated<User>, academic_period: AcademicPeriod) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
        let (student, period) = open_plan(&user, academic_period.id).await?;

        match find(&student, &period).await? {
            Some(mut plan) if plan.status == PlanStatus::Diajukan => {
                release(&plan).await?;
                update!(plan { status: PlanStatus::Draf, submitted_at: None, revision += 1 }).await?;
                remember(&user, &plan, PlanAction::Tarik, None).await
            }
            _ => invalid!(plan => "Tidak ada pengajuan yang bisa ditarik. Mungkin Dosen PA sudah memutuskannya."),
        }
    })
    .await?;

    inertia::flash("toast", "Pengajuan ditarik. KRS kembali menjadi draf.")?;

    Ok(Redirect::to(format!("/krs?periode={}", academic_period.id)))
}
