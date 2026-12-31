use laravel::db;
use laravel::inertia;
use laravel::model::{create, row, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use super::curricula::{self, courses, links, lock_draft};
use crate::academics::curriculum::{placement_problem, semesters};
use crate::audit::Entry;
use crate::models::{Course, CourseKind, CoursePrerequisite, Curriculum, CurriculumCourse, StudyProgram, User};

#[laravel::input]
pub struct Placement {
    #[validate(min_value(1), max_value(14), label = "semester")]
    semester: i32,
    kind: CourseKind,
    #[serde(default)]
    #[validate(max_items(10), distinct, label = "prasyarat")]
    prerequisites: Vec<i64>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct NewCurriculumCourse {
    #[validate(exists(Course::id), label = "mata kuliah")]
    course_id: i64,
    placement: Placement,
}

pub async fn store(
    user: Authenticated<User>,
    curriculum: Curriculum,
    form: Valid<NewCurriculumCourse>,
) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
        let curriculum = lock_draft(&user, curriculum.id).await?;
        let course = Course::find_or_fail(form.course_id).await?;

        if course
            .study_program_id
            .is_some_and(|id| id != curriculum.study_program_id)
        {
            invalid!(course_id => "Pilih mata kuliah program studi ini atau mata kuliah universitas.");
        }

        ensure_fits(&curriculum, None, &form.placement).await?;

        let row = match create!(CurriculumCourse {
            curriculum_id: curriculum.id,
            course_id: course.id,
            semester: form.placement.semester,
            kind: form.placement.kind,
        })
        .await
        {
            Ok(row) => row,
            Err(error) if db::is_unique_violation(&error) => {
                invalid!(course_id => "Mata kuliah ini sudah ada di kurikulum.")
            }
            Err(error) => return Err(error),
        };

        replace_prerequisites(&row, &form.placement.prerequisites).await?;

        Entry::new(
            &user,
            "kurikulum.tambah_matakuliah",
            "kurikulum",
            curriculum.id,
            &curriculum.name,
        )
        .change(json!(null), summary(&course, &form.placement))
        .record()
        .await
    })
    .await?;

    inertia::flash("toast", "Mata kuliah masuk ke kurikulum.")?;

    Ok(redirect!(curricula::show, &curriculum))
}

#[laravel::input]
#[validate(authenticated)]
pub struct CurriculumCourseForm {
    placement: Placement,
}

pub async fn update(
    user: Authenticated<User>,
    curriculum: Curriculum,
    mut curriculum_course: CurriculumCourse,
    form: Valid<CurriculumCourseForm>,
) -> laravel::Result<Redirect> {
    laravel::abort_unless(curriculum_course.curriculum_id == curriculum.id, 404)?;

    db::transaction(async |_| {
        let curriculum = lock_draft(&user, curriculum.id).await?;
        let course = Course::find_or_fail(curriculum_course.course_id).await?;
        ensure_fits(&curriculum, Some(curriculum_course.id), &form.placement).await?;

        let before = Placement {
            semester: curriculum_course.semester,
            kind: curriculum_course.kind,
            prerequisites: links(curriculum.id)
                .await?
                .iter()
                .filter(|link| link.curriculum_course_id == curriculum_course.id)
                .map(|link| link.prerequisite_id)
                .collect(),
        };

        update!(curriculum_course {
            semester: form.placement.semester,
            kind: form.placement.kind,
        })
        .await?;
        replace_prerequisites(&curriculum_course, &form.placement.prerequisites).await?;

        Entry::new(
            &user,
            "kurikulum.ubah_matakuliah",
            "kurikulum",
            curriculum.id,
            &curriculum.name,
        )
        .change(summary(&course, &before), summary(&course, &form.placement))
        .record()
        .await
    })
    .await?;

    inertia::flash("toast", "Penempatan mata kuliah tersimpan.")?;

    Ok(redirect!(curricula::show, &curriculum))
}

pub async fn destroy(
    user: Authenticated<User>,
    curriculum: Curriculum,
    curriculum_course: CurriculumCourse,
) -> laravel::Result<Redirect> {
    laravel::abort_unless(curriculum_course.curriculum_id == curriculum.id, 404)?;

    db::transaction(async |_| {
        let curriculum = lock_draft(&user, curriculum.id).await?;
        let rows = courses(curriculum.id).await?;
        let dependent = links(curriculum.id)
            .await?
            .iter()
            .filter(|link| link.prerequisite_id == curriculum_course.id)
            .find_map(|link| rows.iter().find(|row| row.id == link.curriculum_course_id))
            .map(|row| row.course.name.clone());

        if let Some(name) = dependent {
            invalid!(curriculum => format!("Mata kuliah ini masih menjadi prasyarat {name}."));
        }

        let course = Course::find_or_fail(curriculum_course.course_id).await?;
        curriculum_course.clone().delete().await?;

        Entry::new(
            &user,
            "kurikulum.lepas_matakuliah",
            "kurikulum",
            curriculum.id,
            &curriculum.name,
        )
        .change(json!({ "mata_kuliah": course.name }), json!(null))
        .record()
        .await
    })
    .await?;

    inertia::flash("toast", "Mata kuliah dilepas dari kurikulum.")?;

    Ok(redirect!(curricula::show, &curriculum))
}

async fn ensure_fits(curriculum: &Curriculum, own_id: Option<i64>, placement: &Placement) -> laravel::Result<()> {
    let program = StudyProgram::find_or_fail(curriculum.study_program_id).await?;
    let last = semesters(&program.degree);

    if placement.semester > last {
        invalid!("placement.semester" => format!("Kurikulum {} paling banyak {last} semester.", program.degree));
    }

    if let Some(problem) = placement_problem(
        own_id,
        placement.semester,
        &placement.prerequisites,
        &courses(curriculum.id).await?,
        &links(curriculum.id).await?,
    ) {
        invalid!("placement.prerequisites" => problem);
    }

    Ok(())
}

async fn replace_prerequisites(row: &CurriculumCourse, prerequisites: &[i64]) -> laravel::Result<()> {
    CoursePrerequisite::query()
        .filter(CoursePrerequisite::curriculum_course_id.eq(row.id))
        .delete()
        .await?;

    if !prerequisites.is_empty() {
        CoursePrerequisite::insert(prerequisites.iter().map(|id| {
            row!(CoursePrerequisite {
                curriculum_id: row.curriculum_id,
                curriculum_course_id: row.id,
                prerequisite_id: *id,
            })
        }))
        .await?;
    }

    Ok(())
}

fn summary(course: &Course, placement: &Placement) -> serde_json::Value {
    json!({
        "mata_kuliah": course.name,
        "semester": placement.semester,
        "jenis": placement.kind,
        "jumlah_prasyarat": placement.prerequisites.len(),
    })
}
