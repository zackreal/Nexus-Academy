use std::collections::HashMap;

use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, row, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use crate::academics::curriculum;
use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{
    Course, CoursePrerequisite, Curriculum, CurriculumCourse, CurriculumStatus, Student, StudyProgram, User,
};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Response> {
    let access = access::of(user.id).await?;

    // Mahasiswa langsung dibawa ke kurikulum angkatannya...
    if !access.allows(Permission::ViewCurriculum) {
        laravel::abort_unless(access.personas().contains(&"mahasiswa"), 403)?;

        if let Some(own) = own_curriculum(&user).await? {
            return Ok(redirect!(show, &own).into_response());
        }
    }

    let visible = access.program_ids(Permission::ViewCurriculum).await?;
    let managed = access.program_ids(Permission::ManageCurriculum).await?;

    Ok(inertia::render(
        "Curricula/Index",
        props! {
            curricula => Curriculum::query()
                .filter(Curriculum::study_program_id.is_in(visible.clone()))
                .with((Curriculum::study_program, Curriculum::courses.with(CurriculumCourse::course)))
                .order_by(Curriculum::start_year.desc())
                .get()
                .await?,
            programs => programs(visible).await?,
            managedPrograms => managed,
        },
    )
    .into_response())
}

pub async fn show(user: Authenticated<User>, curriculum: Curriculum) -> laravel::Result<Page> {
    let access = access::of(user.id).await?;
    let in_scope = access
        .program_ids(Permission::ViewCurriculum)
        .await?
        .contains(&curriculum.study_program_id);
    let is_own = own_curriculum(&user).await?.is_some_and(|own| own.id == curriculum.id);
    laravel::abort_unless(in_scope || is_own, 404)?;

    let can_manage = access
        .program_ids(Permission::ManageCurriculum)
        .await?
        .contains(&curriculum.study_program_id);
    let program = StudyProgram::find_or_fail(curriculum.study_program_id).await?;
    let courses = courses(curriculum.id).await?;
    let editable = can_manage && curriculum.status == CurriculumStatus::Draf;
    let options = if editable {
        Course::query()
            .filter(Course::study_program_id.eq(program.id) | Course::study_program_id.is_null())
            .order_by(Course::code)
            .get()
            .await?
    } else {
        Vec::new()
    };

    Ok(inertia::render(
        "Curricula/Show",
        props! {
            review => curriculum::review(&curriculum, &program.degree, &courses),
            semesters => curriculum::semesters(&program.degree),
            curriculum => curriculum,
            program => program,
            prerequisites => prerequisites(&courses).await?,
            courses => courses,
            courseOptions => options,
            canManage => can_manage,
        },
    ))
}

#[laravel::input]
#[validate(authenticated)]
pub struct NewCurriculum {
    #[validate(exists(StudyProgram::id), label = "program studi")]
    study_program_id: i64,
    #[validate(required, max_length(100), label = "nama")]
    name: String,
    #[validate(min_value(1950), max_value(2200), label = "tahun berlaku")]
    start_year: i32,
    /// Kurikulum lama yang isinya disalin.
    source_id: Option<i64>,
}

pub async fn store(user: Authenticated<User>, form: Valid<NewCurriculum>) -> laravel::Result<Redirect> {
    access::of(user.id)
        .await?
        .authorize_program(Permission::ManageCurriculum, form.study_program_id)
        .await?;

    let source = match form.source_id {
        Some(id) => {
            Curriculum::query()
                .filter(Curriculum::id.eq(id) & Curriculum::study_program_id.eq(form.study_program_id))
                .first()
                .await?
        }
        None => None,
    };

    if form.source_id.is_some() && source.is_none() {
        invalid!(source_id => "Kurikulum yang disalin harus dari program studi yang sama.");
    }

    let created = db::transaction(async |_| {
        let curriculum = match create!(Curriculum {
            study_program_id: form.study_program_id,
            name: &form.name,
            start_year: form.start_year,
            elective_credits: source.as_ref().map_or(0, |source| source.elective_credits),
            status: CurriculumStatus::Draf,
        })
        .await
        {
            Ok(curriculum) => curriculum,
            Err(error) if db::is_unique_violation(&error) => invalid!(start_year => TAKEN),
            Err(error) => return Err(error),
        };

        if let Some(source) = &source {
            copy(source, &curriculum).await?;
        }

        Entry::new(&user, "kurikulum.buat", "kurikulum", curriculum.id, &curriculum.name)
            .change(
                json!(null),
                json!({
                    "tahun_berlaku": curriculum.start_year,
                    "disalin_dari": source.as_ref().map(|source| source.name.as_str()),
                }),
            )
            .record()
            .await?;

        Ok(curriculum)
    })
    .await?;

    inertia::flash("toast", "Draf kurikulum dibuat.")?;

    Ok(redirect!(show, &created))
}

async fn copy(source: &Curriculum, target: &Curriculum) -> laravel::Result<()> {
    let originals = courses(source.id).await?;

    if originals.is_empty() {
        return Ok(());
    }

    CurriculumCourse::insert(originals.iter().map(|original| {
        row!(CurriculumCourse {
            curriculum_id: target.id,
            course_id: original.course_id,
            semester: original.semester,
            kind: original.kind,
        })
    }))
    .await?;

    let copies: HashMap<i64, i64> = courses(target.id)
        .await?
        .iter()
        .map(|copy| (copy.course_id, copy.id))
        .collect();
    let renamed: HashMap<i64, i64> = originals
        .iter()
        .map(|original| (original.id, copies[&original.course_id]))
        .collect();
    let links = links(source.id).await?;

    if !links.is_empty() {
        CoursePrerequisite::insert(links.iter().map(|link| {
            row!(CoursePrerequisite {
                curriculum_id: target.id,
                curriculum_course_id: renamed[&link.curriculum_course_id],
                prerequisite_id: renamed[&link.prerequisite_id],
            })
        }))
        .await?;
    }

    Ok(())
}

#[laravel::input(fills = Curriculum)]
#[validate(authenticated)]
pub struct CurriculumForm {
    #[validate(required, max_length(100), label = "nama")]
    name: String,
    #[validate(min_value(1950), max_value(2200), label = "tahun berlaku")]
    start_year: i32,
    #[validate(min_value(0), max_value(144), label = "SKS pilihan")]
    elective_credits: i32,
}

pub async fn update(
    user: Authenticated<User>,
    curriculum: Curriculum,
    form: Valid<CurriculumForm>,
) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
        let mut curriculum = lock_draft(&user, curriculum.id).await?;
        let summary = |row: &Curriculum| {
            json!({ "nama": row.name, "tahun_berlaku": row.start_year, "sks_pilihan": row.elective_credits })
        };
        let before = summary(&curriculum);

        match update!(curriculum { ..&*form }).await {
            Ok(_) => {}
            Err(error) if db::is_unique_violation(&error) => invalid!(start_year => TAKEN),
            Err(error) => return Err(error),
        }

        Entry::new(&user, "kurikulum.ubah", "kurikulum", curriculum.id, &curriculum.name)
            .change(before, summary(&curriculum))
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Kurikulum tersimpan.")?;

    Ok(redirect!(show, &curriculum))
}

pub async fn destroy(user: Authenticated<User>, curriculum: Curriculum) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
        let curriculum = lock_draft(&user, curriculum.id).await?;
        let (id, name) = (curriculum.id, curriculum.name.clone());

        curriculum.delete().await?;

        Entry::new(&user, "kurikulum.hapus", "kurikulum", id, name)
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Draf kurikulum dihapus.")?;

    Ok(redirect!(index))
}

const TAKEN: &str = "Program studi ini sudah punya kurikulum untuk tahun tersebut.";

/// Mengunci kurikulum yang masih draf. Kurikulum yang sudah berlaku tidak pernah berubah.
pub async fn lock_draft(user: &User, id: i64) -> laravel::Result<Curriculum> {
    let curriculum = Curriculum::query()
        .filter(Curriculum::id.eq(id))
        .lock_for_update()
        .first_or_fail()
        .await?;

    access::of(user.id)
        .await?
        .authorize_program(Permission::ManageCurriculum, curriculum.study_program_id)
        .await?;

    if curriculum.status != CurriculumStatus::Draf {
        invalid!(curriculum => "Kurikulum yang sudah berlaku tidak bisa diubah. Buat versi baru dari kurikulum ini.");
    }

    Ok(curriculum)
}

pub async fn courses(curriculum_id: i64) -> laravel::Result<Vec<CurriculumCourse>> {
    let mut rows = CurriculumCourse::query()
        .filter(CurriculumCourse::curriculum_id.eq(curriculum_id))
        .with(CurriculumCourse::course)
        .get()
        .await?;
    rows.sort_by(|a, b| (a.semester, &a.course.code).cmp(&(b.semester, &b.course.code)));

    Ok(rows)
}

pub async fn links(curriculum_id: i64) -> laravel::Result<Vec<CoursePrerequisite>> {
    CoursePrerequisite::query()
        .filter(CoursePrerequisite::curriculum_id.eq(curriculum_id))
        .order_by(CoursePrerequisite::id)
        .get()
        .await
}

/// Prasyarat per mata kuliah kurikulum, keduanya memakai id baris kurikulum.
async fn prerequisites(courses: &[CurriculumCourse]) -> laravel::Result<HashMap<i64, Vec<i64>>> {
    let mut found: HashMap<i64, Vec<i64>> = HashMap::new();

    if let Some(first) = courses.first() {
        for link in links(first.curriculum_id).await? {
            found
                .entry(link.curriculum_course_id)
                .or_default()
                .push(link.prerequisite_id);
        }
    }

    Ok(found)
}

async fn own_curriculum(user: &User) -> laravel::Result<Option<Curriculum>> {
    match Student::first_where(Student::user_id.eq(user.id)).await? {
        Some(student) => Curriculum::of_student(&student).await,
        None => Ok(None),
    }
}

async fn programs(ids: Vec<i64>) -> laravel::Result<Vec<StudyProgram>> {
    StudyProgram::query()
        .filter(StudyProgram::id.is_in(ids))
        .order_by(StudyProgram::code)
        .get()
        .await
}
