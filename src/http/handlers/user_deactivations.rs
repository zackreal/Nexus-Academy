use laravel::db;
use laravel::inertia;
use laravel::model::update;
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;

use super::user_roles::{SUPER_ADMIN, ensure_another_super_admin};
use super::users;
use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{Role, RoleAssignment, User};

#[laravel::input]
#[validate(authenticated)]
pub struct Deactivation {
    #[validate(required, min_length(10), max_length(500), label = "alasan")]
    reason: String,
}

pub async fn store(actor: Authenticated<User>, mut user: User, form: Valid<Deactivation>) -> laravel::Result<Redirect> {
    access::of(actor.id)
        .await?
        .authorize_university(Permission::ManageUsers)?;

    if actor.id == user.id {
        invalid!(account => "Anda tidak bisa menonaktifkan akun sendiri.");
    }

    db::transaction(async |_| {
        let role = Role::query()
            .filter(Role::code.eq(SUPER_ADMIN))
            .lock_for_update()
            .first_or_fail()
            .await?;
        let is_super_admin = RoleAssignment::query()
            .filter(RoleAssignment::role_id.eq(role.id) & RoleAssignment::user_id.eq(user.id))
            .exists()
            .await?;

        if is_super_admin {
            ensure_another_super_admin(&role, user.id).await?;
        }

        update!(user {
            deactivated_at: laravel::now()
        })
        .await?;

        Entry::new(&actor, "pengguna.nonaktifkan", "pengguna", user.id, &user.name)
            .because(&form.reason)
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Akun dinonaktifkan.")?;

    Ok(redirect!(users::show, &user))
}

pub async fn destroy(actor: Authenticated<User>, mut user: User) -> laravel::Result<Redirect> {
    access::of(actor.id)
        .await?
        .authorize_university(Permission::ManageUsers)?;

    db::transaction(async |_| {
        update!(user {
            deactivated_at: None::<Timestamp>
        })
        .await?;

        Entry::new(&actor, "pengguna.aktifkan", "pengguna", user.id, &user.name)
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Akun aktif kembali.")?;

    Ok(redirect!(users::show, &user))
}
