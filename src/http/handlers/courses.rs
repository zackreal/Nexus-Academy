use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde::Serialize;
use serde_json::json;

use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{
    ClassSection, Course, Curriculum, CurriculumCourse, CurriculumStatus, Delivery, StudyProgram, User,
};

#[laravel::query]
#[derive(Serialize)]
pub struct Filters {
    #[validate(max_length(100))]
    cari: Option<String>,
    prodi: Option<i64>,
}

pub async fn index(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    let access = access::of(user.id).await?;
    access.authorize(Permission::ViewCurriculum)?;

    let mut query = Course::query().with(Course::study_program);

    if let Some(text) = &filters.cari {
        query = query.filter(Course::name.contains(text) | Course::code.contains(text));
    }
    if let Some(program) = filters.prodi {
        query = query.filter(Course::study_program_id.eq(program));
    }

    let courses = query.order_by(Course::code).paginate(20).await?.appends(&filters);

    Ok(inertia::render(
        "Courses/Index",
        props! {
            courses => courses,
            filters => filters,
            programs => StudyProgram::query().order_by(StudyProgram::code).get().await?,
            managedPrograms => access.program_ids(Permission::ManageCurriculum).await?,
            managesUniversity => access.authorize_university(Permission::ManageCurriculum).is_ok(),
        },
    ))
}

#[laravel::input(fills = Course)]
#[validate(authenticated)]
pub struct NewCourse {
    #[validate(exists(StudyProgram::id), label = "program studi")]
    study_program_id: Option<i64>,
    #[validate(required, max_length(20), unique(Course::code), label = "kode")]
    code: String,
    #[validate(required, max_length(255), label = "nama")]
    name: String,
    #[validate(min_value(1), max_value(20), label = "SKS")]
    credits: i32,
    delivery: Delivery,
}

pub async fn store(user: Authenticated<User>, form: Valid<NewCourse>) -> laravel::Result<Redirect> {
    authorize(&user, form.study_program_id).await?;

    db::transaction(async |_| {
        let course = create!(Course { ..&*form }).await?;

        Entry::new(&user, "matakuliah.buat", "matakuliah", course.id, title(&course))
            .change(json!(null), summary(&course))
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Mata kuliah ditambahkan.")?;

    Ok(Redirect::back())
}

#[laravel::input(fills = Course)]
#[validate(authenticated)]
pub struct CourseForm {
    #[validate(
        required,
        max_length(20),
        unique(Course::code, ignore = route("course")),
        label = "kode"
    )]
    code: String,
    #[validate(required, max_length(255), label = "nama")]
    name: String,
    #[validate(min_value(1), max_value(20), label = "SKS")]
    credits: i32,
    delivery: Delivery,
}

pub async fn update(user: Authenticated<User>, course: Course, form: Valid<CourseForm>) -> laravel::Result<Redirect> {
    authorize(&user, course.study_program_id).await?;

    db::transaction(async |_| {
        let mut course = Course::query()
            .filter(Course::id.eq(course.id))
            .lock_for_update()
            .first_or_fail()
            .await?;
        let identity = |code: &str, credits, delivery| (code.to_owned(), credits, delivery == Delivery::Bimbingan);

        if identity(&course.code, course.credits, course.delivery) != identity(&form.code, form.credits, form.delivery)
            && in_use(course.id).await?
        {
            invalid!(credits => "Mata kuliah ini sudah dipakai kurikulum yang berlaku atau kelas, jadi kode, SKS, dan bentuknya dikunci. Buat mata kuliah baru untuk perubahan itu.");
        }

        let before = summary(&course);

        update!(course { ..&*form }).await?;

        Entry::new(&user, "matakuliah.ubah", "matakuliah", course.id, title(&course))
            .change(before, summary(&course))
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Mata kuliah tersimpan.")?;

    Ok(Redirect::back())
}

/// Mata kuliah tanpa program studi dimiliki universitas, sehingga hanya dikelola di tingkat universitas.
async fn authorize(user: &User, program_id: Option<i64>) -> laravel::Result<()> {
    let access = access::of(user.id).await?;

    match program_id {
        Some(id) => access.authorize_program(Permission::ManageCurriculum, id).await,
        None => access.authorize_university(Permission::ManageCurriculum),
    }
}

async fn in_use(course_id: i64) -> laravel::Result<bool> {
    let in_force = Curriculum::query()
        .filter(Curriculum::status.eq(CurriculumStatus::Berlaku))
        .select_column(Curriculum::id);

    Ok(CurriculumCourse::query()
        .filter(CurriculumCourse::course_id.eq(course_id) & CurriculumCourse::curriculum_id.is_in(in_force))
        .exists()
        .await?
        || ClassSection::query()
            .filter(ClassSection::course_id.eq(course_id))
            .exists()
            .await?)
}

fn title(course: &Course) -> String {
    format!("{} {}", course.code, course.name)
}

fn summary(course: &Course) -> serde_json::Value {
    json!({
        "kode": course.code,
        "nama": course.name,
        "sks": course.credits,
        "bentuk": course.delivery,
        "prodi_id": course.study_program_id,
    })
}
