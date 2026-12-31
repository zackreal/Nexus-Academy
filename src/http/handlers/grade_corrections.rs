use std::collections::HashMap;

use laravel::db::{self, raw};
use laravel::inertia::{self, Page, props};
use laravel::model::{create, row, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use super::grade_sheets::rules_for;
use crate::academics::grading::{self, MAX_SCORE, final_score, teaching_position};
use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{
    AssessmentScore, ClassEnrollment, ClassSection, ComponentScore, CorrectionStatus, FinalGrade, GradeChange,
    GradeCorrection, GradeValue, User,
};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    authorize(&user).await?;

    // Yang masih menunggu selalu di atas...
    let corrections = GradeCorrection::query()
        .with(GradeCorrection::final_grade.with((
            FinalGrade::student,
            FinalGrade::course,
            FinalGrade::academic_period,
            FinalGrade::class_section,
        )))
        .order_by(raw!("(decided_by is not null)"))
        .order_by(GradeCorrection::id.desc())
        .paginate(20)
        .await?;
    let people: Vec<u64> = corrections
        .items()
        .iter()
        .flat_map(|row| [Some(row.requested_by), row.decided_by])
        .flatten()
        .collect();
    let names: HashMap<u64, String> = User::query()
        .filter(User::id.is_in(people))
        .get()
        .await?
        .into_iter()
        .map(|user| (user.id, user.name))
        .collect();

    Ok(inertia::render(
        "Grades/Corrections",
        props! { corrections => corrections, names => names },
    ))
}

#[laravel::input]
#[validate(authenticated)]
pub struct Request {
    enrollment_id: i64,
    #[validate(required, max_items(10), label = "nilai")]
    scores: Vec<i32>,
    #[validate(required, min_length(10), max_length(500), label = "alasan")]
    reason: String,
}

/// Dosen mengusulkan nilai komponen yang benar. Nilai resmi belum berubah sampai diputuskan Biro Akademik.
pub async fn store(
    user: Authenticated<User>,
    class_section: ClassSection,
    form: Valid<Request>,
) -> laravel::Result<Redirect> {
    laravel::abort_unless(teaching_position(user.id, class_section.id).await?.is_some(), 404)?;

    if form.scores.iter().any(|score| !(0..=MAX_SCORE).contains(score)) {
        invalid!(scores => "Nilai harus 0 sampai 100.");
    }

    db::transaction(async |_| {
        let enrollment = ClassEnrollment::query()
            .filter(ClassEnrollment::id.eq(form.enrollment_id) & ClassEnrollment::class_section_id.eq(class_section.id))
            .first_or_fail()
            .await?;
        let grade = FinalGrade::query()
            .filter(
                FinalGrade::class_section_id.eq(class_section.id) & FinalGrade::student_id.eq(enrollment.student_id),
            )
            .with((FinalGrade::student, FinalGrade::course))
            .lock_for_update()
            .first()
            .await?;
        let Some(grade) = grade else {
            invalid!(reason => "Nilai ini belum dikunci, jadi belum perlu koreksi.");
        };

        if GradeCorrection::query()
            .filter(
                GradeCorrection::final_grade_id.eq(grade.id) & GradeCorrection::status.eq(CorrectionStatus::Menunggu),
            )
            .exists()
            .await?
        {
            invalid!(reason => "Koreksi untuk nilai ini masih menunggu keputusan.");
        }

        let components = grading::components(class_section.id).await?;
        if components.len() != form.scores.len() {
            invalid!(scores => "Isi nilai untuk semua komponen.");
        }

        let parts: Vec<(i32, Option<i32>)> = components
            .iter()
            .zip(&form.scores)
            .map(|(part, score)| (part.weight, Some(*score)))
            .collect();
        let sheet = grading::sheet(class_section.id).await?;
        let rules = rules_for(sheet.as_ref()).await?;
        let score = final_score(&parts).unwrap_or_default();
        let step = rules.grade(score);
        let change = GradeChange {
            before: value(&grade),
            after: GradeValue {
                score: Some(score),
                letter: step.letter.clone(),
                points: step.points as i32,
            },
            scores: components
                .iter()
                .zip(&form.scores)
                .map(|(part, score)| ComponentScore {
                    component_id: part.id,
                    name: part.name.clone(),
                    score: *score,
                })
                .collect(),
        };

        if change.before == change.after {
            invalid!(scores => "Nilai akhirnya sama dengan yang sekarang.");
        }

        let correction = create!(GradeCorrection {
            final_grade_id: grade.id,
            status: CorrectionStatus::Menunggu,
            change: change.clone(),
            reason: &form.reason,
            requested_by: user.id,
        })
        .await?;

        Entry::new(&user, "nilai.ajukan_koreksi", "nilai", correction.id, subject(&grade))
            .change(json!(change.before), json!(change.after))
            .because(&form.reason)
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Koreksi diajukan ke Biro Akademik.")?;

    Ok(Redirect::back())
}

#[laravel::input]
#[validate(authenticated)]
pub struct Decision {
    approve: bool,
    #[validate(max_length(500), label = "alasan")]
    note: Option<String>,
}

pub async fn update(
    user: Authenticated<User>,
    grade_correction: GradeCorrection,
    form: Valid<Decision>,
) -> laravel::Result<Redirect> {
    authorize(&user).await?;

    let note = form.note.as_deref().map(str::trim).filter(|note| !note.is_empty());
    if !form.approve && note.is_none_or(|note| note.chars().count() < 10) {
        invalid!(note => "Tulis alasan penolakan minimal 10 karakter.");
    }

    db::transaction(async |_| {
        let mut correction = GradeCorrection::query()
            .filter(GradeCorrection::id.eq(grade_correction.id))
            .lock_for_update()
            .first_or_fail()
            .await?;

        if correction.status != CorrectionStatus::Menunggu {
            invalid!(note => "Koreksi ini sudah diputuskan.");
        }
        if correction.requested_by == user.id {
            invalid!(note => "Koreksi yang Anda ajukan harus diputuskan orang lain.");
        }

        let mut grade = FinalGrade::query()
            .filter(FinalGrade::id.eq(correction.final_grade_id))
            .with((FinalGrade::student, FinalGrade::course))
            .lock_for_update()
            .first_or_fail()
            .await?;
        let subject = subject(&grade);
        let change = correction.change.clone();

        if form.approve {
            let enrollment = ClassEnrollment::query()
                .filter(
                    ClassEnrollment::class_section_id.eq(grade.class_section_id.unwrap_or_default())
                        & ClassEnrollment::student_id.eq(grade.student_id),
                )
                .first_or_fail()
                .await?;

            AssessmentScore::upsert(
                change.scores.iter().map(|part| {
                    row!(AssessmentScore {
                        assessment_component_id: part.component_id,
                        class_enrollment_id: enrollment.id,
                        score: part.score
                    })
                }),
                [
                    AssessmentScore::assessment_component_id,
                    AssessmentScore::class_enrollment_id,
                ],
                [AssessmentScore::score],
            )
            .await?;
            update!(grade {
                score: change.after.score,
                letter: &change.after.letter,
                points: change.after.points,
            })
            .await?;
        }

        update!(correction {
            status: if form.approve {
                CorrectionStatus::Disetujui
            } else {
                CorrectionStatus::Ditolak
            },
            decided_by: user.id,
            decision_note: note.map(str::to_owned),
        })
        .await?;

        let entry = if form.approve {
            Entry::new(&user, "nilai.setujui_koreksi", "nilai", correction.id, subject)
                .change(json!(change.before), json!(change.after))
        } else {
            Entry::new(&user, "nilai.tolak_koreksi", "nilai", correction.id, subject)
        };

        entry.because(note.unwrap_or(&correction.reason)).record().await
    })
    .await?;

    inertia::flash(
        "toast",
        if form.approve {
            "Koreksi disetujui. IPS dan IPK mahasiswa sudah ikut berubah."
        } else {
            "Koreksi ditolak."
        },
    )?;

    Ok(redirect!(index))
}

async fn authorize(user: &User) -> laravel::Result<()> {
    access::of(user.id)
        .await?
        .authorize_university(Permission::DecideCorrections)
}

fn value(grade: &FinalGrade) -> GradeValue {
    GradeValue {
        score: grade.score,
        letter: grade.letter.clone(),
        points: grade.points,
    }
}

fn subject(grade: &FinalGrade) -> String {
    format!(
        "{} {}, {} {}",
        grade.student.nim, grade.student.name, grade.course.code, grade.course.name
    )
}
