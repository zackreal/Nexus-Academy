use laravel::db;
use laravel::inertia;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use super::curricula::{self, courses, lock_draft};
use crate::academics::curriculum;
use crate::audit::Entry;
use crate::models::{Curriculum, CurriculumStatus, StudyProgram, User};

pub async fn store(user: Authenticated<User>, curriculum: Curriculum) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
        let mut curriculum = lock_draft(&user, curriculum.id).await?;
        let program = StudyProgram::find_or_fail(curriculum.study_program_id).await?;
        let review = curriculum::review(&curriculum, &program.degree, &courses(curriculum.id).await?);

        if let Some(problem) = review.problems.first() {
            invalid!(curriculum => problem.clone());
        }

        update!(curriculum {
            status: CurriculumStatus::Berlaku
        })
        .await?;

        Entry::new(
            &user,
            "kurikulum.terbitkan",
            "kurikulum",
            curriculum.id,
            &curriculum.name,
        )
        .change(
            json!({ "status": CurriculumStatus::Draf }),
            json!({ "status": CurriculumStatus::Berlaku }),
        )
        .record()
        .await
    })
    .await?;

    inertia::flash(
        "toast",
        format!(
            "Kurikulum berlaku untuk angkatan {} dan seterusnya.",
            curriculum.start_year
        ),
    )?;

    Ok(redirect!(curricula::show, &curriculum))
}
