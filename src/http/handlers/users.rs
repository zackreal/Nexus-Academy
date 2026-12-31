use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::json;

use crate::access::{self, Permission};
use crate::models::{Faculty, Role, RoleAssignment, StudyProgram, User};

#[laravel::query]
#[derive(Serialize)]
pub struct Filters {
    #[validate(max_length(100))]
    cari: Option<String>,
}

pub async fn index(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    access::of(user.id).await?.authorize_university(Permission::ViewUsers)?;

    let mut query = User::query();

    if let Some(text) = &filters.cari {
        query = query.filter(User::name.contains(text) | User::email.contains(text));
    }

    let users = query
        .order_by(User::name)
        .order_by(User::id)
        .paginate(20)
        .await?
        .appends(&filters);
    let ids: Vec<u64> = users.items().iter().map(|user| user.id).collect();
    let assignments = RoleAssignment::query()
        .filter(RoleAssignment::user_id.is_in(ids))
        .with(RoleAssignment::role)
        .get()
        .await?;

    let users = users.map(|user| {
        let roles: Vec<&str> = assignments
            .iter()
            .filter(|row| row.user_id == user.id)
            .map(|row| row.role.name.as_str())
            .collect();

        json!({
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "roles": roles,
            "twoFactor": user.has_two_factor(),
            "deactivated": user.deactivated_at.is_some(),
            "lastLoginAt": user.last_login_at,
        })
    });

    Ok(inertia::render(
        "Users/Index",
        props! { users => users, filters => filters },
    ))
}

pub async fn show(viewer: Authenticated<User>, user: User) -> laravel::Result<Page> {
    let access = access::of(viewer.id).await?;
    access.authorize_university(Permission::ViewUsers)?;

    let assignments = RoleAssignment::query()
        .filter(RoleAssignment::user_id.eq(user.id))
        .with(RoleAssignment::role)
        .order_by(RoleAssignment::id)
        .get()
        .await?;

    Ok(inertia::render(
        "Users/Show",
        props! {
            account => json!({
                "id": user.id,
                "name": user.name,
                "email": user.email,
                "twoFactor": user.has_two_factor(),
                "deactivated": user.deactivated_at.is_some(),
                "lastLoginAt": user.last_login_at,
            }),
            assignments => assignments,
            roles => Role::query().order_by(Role::id).get().await?,
            faculties => Faculty::query().order_by(Faculty::name).get().await?,
            programs => StudyProgram::query().order_by(StudyProgram::code).get().await?,
            isSelf => viewer.id == user.id,
            canManage => access.authorize_university(Permission::ManageUsers).is_ok(),
        },
    ))
}
