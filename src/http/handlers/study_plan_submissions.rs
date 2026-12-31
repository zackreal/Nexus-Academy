use laravel::db;
use laravel::inertia;
use laravel::model::{row, update};
use laravel::prelude::*;
use laravel::validation::invalid;

use super::study_plans::{
    chosen_ids, ensure_current, ensure_paid, ensure_valid, find, held, open_plan, planner, release, remember,
};
use crate::academics::grading::ensure_unsubmitted;
use crate::models::{
    AcademicAdvisor, AcademicPeriod, ClassEnrollment, ClassSection, EnrollmentStatus, PlanAction, PlanStatus,
    StudyPlan, User,
};

#[laravel::input]
#[validate(authenticated)]
pub struct Submission {
    revision: i32,
}

/// Mengajukan KRS sekaligus memesan kursinya. Kalau satu kelas saja penuh, tidak ada yang dipesan.
pub async fn store(
    user: Authenticated<User>,
    academic_period: AcademicPeriod,
    form: Valid<Submission>,
) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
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
        ensure_valid(&planner, &offered, &ids)?;
        ensure_paid(&student, &period).await?;
        if AcademicAdvisor::current(student.id).await?.is_none() {
            invalid!(plan => "Program studi belum menetapkan Dosen PA Anda. Hubungi operator program studi.");
        }

        let kept: Vec<i64> = held(plan.id).await?.iter().map(|row| row.class_section_id).collect();
        let changed = ids
            .iter()
            .chain(&kept)
            .filter(|id| !(ids.contains(id) && kept.contains(id)))
            .copied()
            .collect();
        ensure_unsubmitted(changed).await?;
        reserve(&plan, ids.iter().filter(|id| !kept.contains(id)).copied().collect()).await?;

        update!(plan { status: PlanStatus::Diajukan, submitted_at: laravel::now(), revision += 1 }).await?;
        remember(&user, &plan, PlanAction::Ajukan, None).await
    })
    .await?;

    inertia::flash("toast", "KRS diajukan ke Dosen PA. Kursi Anda sudah dipesan.")?;

    Ok(Redirect::to(format!("/krs?periode={}", academic_period.id)))
}

/// Kelas dikunci menurut urutan id, supaya dua mahasiswa yang berebut kursi terakhir diproses bergantian.
async fn reserve(plan: &StudyPlan, ids: Vec<i64>) -> laravel::Result<()> {
    if ids.is_empty() {
        return Ok(());
    }

    let classes = ClassSection::query()
        .filter(ClassSection::id.is_in(ids.clone()))
        .with(ClassSection::course)
        .order_by(ClassSection::id)
        .lock_for_no_key_update()
        .get()
        .await?;
    let seats = ClassEnrollment::seats(ids).await?;
    let full: Vec<String> = classes
        .iter()
        .filter(|class| seats.get(&class.id).copied().unwrap_or(0) >= i64::from(class.capacity))
        .map(|class| format!("{} kelas {}", class.course.name, class.section))
        .collect();

    if !full.is_empty() {
        invalid!(plan => format!("Kursi sudah penuh: {}. Pilih kelas lain, lalu ajukan lagi.", full.join(", ")));
    }

    ClassEnrollment::insert(classes.iter().map(|class| {
        row!(ClassEnrollment {
            study_plan_id: plan.id,
            student_id: plan.student_id,
            class_section_id: class.id,
            status: EnrollmentStatus::Dipesan,
        })
    }))
    .await?;

    Ok(())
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
