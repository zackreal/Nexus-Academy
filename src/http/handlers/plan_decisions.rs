use laravel::db;
use laravel::inertia;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use super::advisees::advised_by;
use super::study_plans::{chosen_ids, ensure_current, held, release, remember};
use crate::academics::grading::ensure_unsubmitted;
use crate::audit::Entry;
use crate::models::{
    AcademicPeriod, ClassEnrollment, EnrollmentStatus, PeriodStatus, PlanAction, PlanStatus, Student, StudentStatus,
    StudyPlan, User,
};

#[laravel::input]
#[validate(authenticated)]
pub struct Decision {
    revision: i32,
    approve: bool,
    #[validate(max_length(500), label = "alasan")]
    note: Option<String>,
}

/// Keputusan Dosen PA. Menyetujui menjadikan pesanan kursi sebagai peserta tetap, mengembalikan melepasnya.
pub async fn store(
    user: Authenticated<User>,
    study_plan: StudyPlan,
    form: Valid<Decision>,
) -> laravel::Result<Redirect> {
    let note = form.note.as_deref().map(str::trim).filter(|note| !note.is_empty());

    if !form.approve && note.is_none_or(|note| note.chars().count() < 10) {
        invalid!(note => "Tulis alasan minimal 10 karakter supaya mahasiswa tahu apa yang harus diperbaiki.");
    }

    let name = db::transaction(async |_| {
        let period = AcademicPeriod::query()
            .filter(AcademicPeriod::id.eq(study_plan.academic_period_id))
            .shared_lock()
            .first_or_fail()
            .await?;
        let student = Student::query()
            .filter(advised_by(&user).await? & Student::id.eq(study_plan.student_id))
            .lock_for_no_key_update()
            .first_or_fail()
            .await?;
        let mut plan = StudyPlan::find_or_fail(study_plan.id).await?;

        ensure_current(&plan, form.revision)?;
        if plan.status != PlanStatus::Diajukan {
            invalid!(plan => "KRS ini tidak sedang menunggu keputusan.");
        }
        if period.status == PeriodStatus::Selesai {
            invalid!(plan => "Periode ini sudah selesai.");
        }

        let action = if form.approve {
            if student.status != StudentStatus::Aktif {
                invalid!(plan => "Mahasiswa ini sedang tidak aktif, jadi KRS-nya tidak bisa disetujui.");
            }

            let chosen = chosen_ids(plan.id).await?;
            let changed = held(plan.id)
                .await?
                .iter()
                .filter(|row| row.status == EnrollmentStatus::Dipesan || !chosen.contains(&row.class_section_id))
                .map(|row| row.class_section_id)
                .collect();
            ensure_unsubmitted(changed).await?;

            ClassEnrollment::query()
                .filter(ClassEnrollment::study_plan_id.eq(plan.id) & !ClassEnrollment::class_section_id.is_in(chosen))
                .delete()
                .await?;
            update!(ClassEnrollment::query().filter(ClassEnrollment::study_plan_id.eq(plan.id)) {
                status: EnrollmentStatus::Terdaftar
            })
            .await?;
            update!(plan { status: PlanStatus::Disetujui, approved_at: laravel::now(), revision += 1 }).await?;

            PlanAction::Setujui
        } else {
            release(&plan).await?;
            update!(plan { status: PlanStatus::Dikembalikan, revision += 1 }).await?;

            PlanAction::Kembalikan
        };

        remember(&user, &plan, action, note).await?;

        let mut entry = Entry::new(
            &user,
            if form.approve { "krs.setujui" } else { "krs.kembalikan" },
            "krs",
            plan.id,
            format!("KRS {} {}, {}", student.nim, student.name, period.name()),
        )
        .change(
            json!({ "status": PlanStatus::Diajukan }),
            json!({ "status": plan.status }),
        );
        if let Some(note) = note {
            entry = entry.because(note);
        }
        entry.record().await?;

        Ok(student.name.clone())
    })
    .await?;

    inertia::flash(
        "toast",
        if form.approve {
            format!("KRS {name} disetujui.")
        } else {
            format!("KRS {name} dikembalikan.")
        },
    )?;

    Ok(Redirect::to(format!(
        "/bimbingan?periode={}",
        study_plan.academic_period_id
    )))
}
