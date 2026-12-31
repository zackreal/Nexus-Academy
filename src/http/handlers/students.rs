use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Serialize;

use crate::access::{self, Permission};
use crate::models::{Student, StudentStatus, StudentStatusHistory, StudyProgram, User};

#[laravel::query]
#[derive(Serialize)]
pub struct Filters {
    #[validate(max_length(100))]
    cari: Option<String>,
    status: Option<StudentStatus>,
    prodi: Option<i64>,
}

pub async fn index(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    let mut query = Student::query()
        .filter(access::visible_students(&user).await?)
        .with(Student::study_program);

    if let Some(text) = &filters.cari {
        query = query.filter(Student::name.contains(text) | Student::nim.starts_with(text));
    }
    if let Some(status) = filters.status {
        query = query.filter(Student::status.eq(status));
    }
    if let Some(program) = filters.prodi {
        query = query.filter(Student::study_program_id.eq(program));
    }

    let students = query.order_by(Student::nim).paginate(20).await?.appends(&filters);

    Ok(inertia::render(
        "Students/Index",
        props! {
            students => students,
            filters => filters,
            programs => StudyProgram::query().order_by(StudyProgram::code).get().await?,
        },
    ))
}

/// Mahasiswa di luar kewenangan dijawab 404, supaya keberadaan datanya tidak bocor.
pub async fn show(user: Authenticated<User>, student: Student) -> laravel::Result<Page> {
    let student = Student::query()
        .filter(access::visible_students(&user).await? & Student::id.eq(student.id))
        .with(Student::study_program)
        .first_or_fail()
        .await?;
    let history = StudentStatusHistory::query()
        .filter(StudentStatusHistory::student_id.eq(student.id))
        .order_by(StudentStatusHistory::id.desc())
        .get()
        .await?;

    Ok(inertia::render(
        "Students/Show",
        props! {
            results => super::study_results::of_student(&student).await?,
            student => student,
            history => history,
            canList => access::of(user.id).await?.allows(Permission::ViewStudents),
        },
    ))
}
