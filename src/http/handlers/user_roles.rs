use laravel::db;
use laravel::inertia;
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use super::users;
use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{Faculty, Role, RoleAssignment, RoleScope, StudyProgram, User};

pub const SUPER_ADMIN: &str = "super_admin";

#[laravel::input]
#[validate(authenticated)]
pub struct NewAssignment {
    #[validate(exists(Role::id), label = "peran")]
    role_id: i64,
    #[validate(exists(Faculty::id), label = "fakultas")]
    faculty_id: Option<i64>,
    #[validate(exists(StudyProgram::id), label = "program studi")]
    study_program_id: Option<i64>,
}

pub async fn store(actor: Authenticated<User>, user: User, form: Valid<NewAssignment>) -> laravel::Result<Redirect> {
    access::of(actor.id)
        .await?
        .authorize_university(Permission::ManageUsers)?;

    let role = Role::find_or_fail(form.role_id).await?;
    let (faculty_id, study_program_id) = match role.scope {
        RoleScope::Fakultas if form.faculty_id.is_none() => invalid!(faculty_id => "Pilih fakultas untuk peran ini."),
        RoleScope::Prodi if form.study_program_id.is_none() => {
            invalid!(study_program_id => "Pilih program studi untuk peran ini.")
        }
        RoleScope::Fakultas => (form.faculty_id, None),
        RoleScope::Prodi => (None, form.study_program_id),
        RoleScope::Universitas | RoleScope::Pribadi => (None, None),
    };

    let taken = RoleAssignment::query()
        .filter(RoleAssignment::user_id.eq(user.id) & RoleAssignment::role_id.eq(role.id))
        .get()
        .await?
        .into_iter()
        .any(|row| row.faculty_id == faculty_id && row.study_program_id == study_program_id);

    if taken {
        invalid!(role_id => "Pengguna ini sudah punya peran tersebut.");
    }

    db::transaction(async |_| {
        create!(RoleAssignment {
            user_id: user.id,
            role_id: role.id,
            faculty_id,
            study_program_id
        })
        .await?;

        Entry::new(&actor, "pengguna.beri_peran", "pengguna", user.id, &user.name)
            .change(
                json!(null),
                json!({ "peran": role.code, "fakultas_id": faculty_id, "prodi_id": study_program_id }),
            )
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", format!("Peran {} diberikan.", role.name))?;

    Ok(redirect!(users::show, &user))
}

pub async fn destroy(
    actor: Authenticated<User>,
    user: User,
    role_assignment: RoleAssignment,
) -> laravel::Result<Redirect> {
    access::of(actor.id)
        .await?
        .authorize_university(Permission::ManageUsers)?;
    laravel::abort_unless(role_assignment.user_id == user.id, 404)?;

    // Baris peran dikunci supaya dua admin tidak bisa saling mencabut pada saat yang sama...
    db::transaction(async |_| {
        let role = Role::query()
            .filter(Role::id.eq(role_assignment.role_id))
            .lock_for_update()
            .first_or_fail()
            .await?;

        if role.code == SUPER_ADMIN {
            ensure_another_super_admin(&role, user.id).await?;
        }

        role_assignment.clone().delete().await?;

        Entry::new(&actor, "pengguna.cabut_peran", "pengguna", user.id, &user.name)
            .change(
                json!({
                    "peran": role.code,
                    "fakultas_id": role_assignment.faculty_id,
                    "prodi_id": role_assignment.study_program_id,
                }),
                json!(null),
            )
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Peran dicabut.")?;

    Ok(redirect!(users::show, &user))
}

/// Sistem harus selalu punya satu Super Admin yang akunnya aktif.
pub async fn ensure_another_super_admin(role: &Role, except: u64) -> laravel::Result<()> {
    let others: Vec<u64> = RoleAssignment::query()
        .filter(RoleAssignment::role_id.eq(role.id) & RoleAssignment::user_id.ne(except))
        .pluck(RoleAssignment::user_id)
        .await?;

    if !User::query()
        .filter(User::id.is_in(others) & User::deactivated_at.is_null())
        .exists()
        .await?
    {
        invalid!(account => "Ini satu-satunya Super Admin yang aktif. Tunjuk Super Admin lain dulu.");
    }

    Ok(())
}
