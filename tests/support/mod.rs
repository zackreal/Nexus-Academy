#![allow(dead_code)]

use app::models::{Role, RoleAssignment, User};
use laravel::auth::TwoFactorCredentials;
use laravel::model::create;

/// Akun dengan satu peran tingkat universitas atau pribadi, sudah memakai verifikasi dua langkah bila bukan mahasiswa.
pub async fn account(role: &str) -> laravel::Result<User> {
    scoped_account(role, None, None).await
}

pub async fn scoped_account(role: &str, faculty_id: Option<i64>, program_id: Option<i64>) -> laravel::Result<User> {
    let user = if role == "mahasiswa" {
        User::factory().create().await?
    } else {
        create!(User::factory() { two_factor: &TwoFactorCredentials::generate()? }).await?
    };

    grant(&user, role, faculty_id, program_id).await?;

    Ok(user)
}

pub async fn grant(
    user: &User,
    role: &str,
    faculty_id: Option<i64>,
    program_id: Option<i64>,
) -> laravel::Result<RoleAssignment> {
    let role = role_id(role).await?;

    create!(RoleAssignment {
        user_id: user.id,
        role_id: role,
        faculty_id,
        study_program_id: program_id
    })
    .await
}

pub async fn role_id(code: &str) -> laravel::Result<i64> {
    Ok(Role::query().filter(Role::code.eq(code)).first_or_fail().await?.id)
}
