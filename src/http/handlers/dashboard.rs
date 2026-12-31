use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::access;
use crate::models::{Institution, Student, StudentStatus, User};

#[laravel::auth::page(home)]
pub async fn show(user: Authenticated<User>) -> laravel::Result<Page> {
    let access = access::of(user.id).await?;
    let visible = access::visible_students(&user).await?;
    let students = Student::query().filter(visible.clone()).count().await?;
    let active = Student::query()
        .filter(visible & Student::status.eq(StudentStatus::Aktif))
        .count()
        .await?;
    let own = Student::query()
        .filter(Student::user_id.eq(user.id))
        .with(Student::study_program)
        .first()
        .await?;

    Ok(inertia::render(
        "Dashboard",
        props! {
            roles => access.roles,
            students => students,
            activeStudents => active,
            own => own,
            ownershipSet => Institution::current().await?.ownership.is_some(),
        },
    ))
}
