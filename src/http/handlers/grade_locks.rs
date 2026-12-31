use laravel::db;
use laravel::inertia;
use laravel::model::{row, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use super::grade_sheets::{lock, reviews, title, totals};
use crate::academics::grading::teaching_position;
use crate::audit::Entry;
use crate::models::{CampusPolicy, ClassSection, Course, FinalGrade, SheetStatus, User};

/// Mengunci nilai satu kelas. Saat inilah nilai menjadi resmi, terlihat mahasiswa, dan masuk IPK.
pub async fn store(user: Authenticated<User>, class_section: ClassSection) -> laravel::Result<Redirect> {
    laravel::abort_unless(reviews(&user, &class_section).await?, 404)?;

    if teaching_position(user.id, class_section.id).await?.is_some() {
        invalid!(sheet => "Nilai kelas yang Anda ampu harus dikunci orang lain.");
    }

    db::transaction(async |_| {
        let mut sheet = lock(&class_section).await?;

        if sheet.status != SheetStatus::Dikirim {
            invalid!(sheet => "Nilai ini tidak sedang menunggu pemeriksaan.");
        }

        let policy = CampusPolicy::current().await?;
        let course = Course::find_or_fail(class_section.course_id).await?;
        let mut grades = Vec::new();

        for (participant, total) in totals(class_section.id).await? {
            let Some(score) = total else {
                invalid!(sheet => format!("Nilai {} belum lengkap. Kembalikan ke dosen.", participant.student.name));
            };
            let step = policy.rules.grade(score);

            grades.push(row!(FinalGrade {
                student_id: participant.student_id,
                course_id: course.id,
                academic_period_id: class_section.academic_period_id,
                class_section_id: class_section.id,
                credits: course.credits,
                score,
                letter: &step.letter,
                points: step.points as i32,
            }));
        }

        let count = grades.len();
        FinalGrade::insert(grades).await?;
        update!(sheet {
            status: SheetStatus::Terkunci,
            locked_at: laravel::now(),
            campus_policy_id: policy.id,
        })
        .await?;

        Entry::new(
            &user,
            "nilai.kunci",
            "nilai",
            class_section.id,
            title(&class_section).await?,
        )
        .change(
            json!({ "status": SheetStatus::Dikirim }),
            json!({ "status": SheetStatus::Terkunci, "mahasiswa": count, "kebijakan": policy.version }),
        )
        .record()
        .await
    })
    .await?;

    inertia::flash("toast", "Nilai dikunci dan sudah bisa dilihat mahasiswa.")?;

    Ok(redirect!(super::grade_sheets::review))
}
