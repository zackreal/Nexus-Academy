mod permission;

use std::collections::HashMap;

use laravel::db::{Condition, raw};

pub use permission::Permission;

use crate::models::{
    AcademicAdvisor, Lecturer, Role, RoleAssignment, RolePermission, RoleScope, Student, StudyProgram, User,
};

/// Seberapa luas sebuah izin berlaku.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Reach {
    University,
    Faculty(i64),
    Program(i64),
}

#[derive(Clone, Debug, Default)]
pub struct Access {
    pub roles: Vec<Role>,
    grants: Vec<(Permission, Reach)>,
}

/// Hak akses pengguna, dibaca dari database sekali per permintaan.
#[laravel::once]
pub async fn of(user_id: u64) -> laravel::Result<Access> {
    let assignments = RoleAssignment::query()
        .filter(RoleAssignment::user_id.eq(user_id))
        .get()
        .await?;
    let role_ids: Vec<i64> = assignments.iter().map(|assignment| assignment.role_id).collect();
    let roles = Role::query()
        .filter(Role::id.is_in(role_ids.clone()))
        .order_by(Role::id)
        .get()
        .await?;
    let mut permissions: HashMap<i64, Vec<Permission>> = HashMap::new();

    for row in RolePermission::query()
        .filter(RolePermission::role_id.is_in(role_ids))
        .get()
        .await?
    {
        if let Some(permission) = Permission::from_code(&row.permission) {
            permissions.entry(row.role_id).or_default().push(permission);
        }
    }

    let mut grants = Vec::new();

    for assignment in &assignments {
        let Some(role) = roles.iter().find(|role| role.id == assignment.role_id) else {
            continue;
        };
        let Some(reach) = reach(role.scope, assignment) else {
            continue;
        };

        for permission in permissions.get(&role.id).into_iter().flatten() {
            grants.push((*permission, reach));
        }
    }

    Ok(Access { roles, grants })
}

/// Penugasan yang tidak lengkap, misalnya admin fakultas tanpa fakultas, tidak memberi akses apa pun.
fn reach(scope: RoleScope, assignment: &RoleAssignment) -> Option<Reach> {
    match scope {
        RoleScope::Universitas => Some(Reach::University),
        RoleScope::Fakultas => assignment.faculty_id.map(Reach::Faculty),
        RoleScope::Prodi => assignment.study_program_id.map(Reach::Program),
        RoleScope::Pribadi => None,
    }
}

impl Access {
    pub fn allows(&self, permission: Permission) -> bool {
        self.grants.iter().any(|(granted, _)| *granted == permission)
    }

    pub fn authorize(&self, permission: Permission) -> laravel::Result<()> {
        laravel::abort_unless(self.allows(permission), 403)
    }

    /// Untuk halaman yang memuat data seluruh universitas, izin selingkup fakultas atau prodi tidak cukup.
    pub fn authorize_university(&self, permission: Permission) -> laravel::Result<()> {
        laravel::abort_unless(self.reaches(permission).any(|reach| reach == Reach::University), 403)
    }

    /// Program studi yang tercakup sebuah izin.
    pub async fn program_ids(&self, permission: Permission) -> laravel::Result<Vec<i64>> {
        let programs = StudyProgram::query().order_by(StudyProgram::code).get().await?;
        let reaches: Vec<Reach> = self.reaches(permission).collect();

        Ok(programs
            .iter()
            .filter(|program| {
                reaches.iter().any(|reach| match reach {
                    Reach::University => true,
                    Reach::Faculty(id) => *id == program.faculty_id,
                    Reach::Program(id) => *id == program.id,
                })
            })
            .map(|program| program.id)
            .collect())
    }

    /// Tanpa izin sama sekali dijawab 403, program studi di luar cakupan dijawab 404.
    pub async fn authorize_program(&self, permission: Permission, program_id: i64) -> laravel::Result<()> {
        self.authorize(permission)?;

        laravel::abort_unless(self.program_ids(permission).await?.contains(&program_id), 404)
    }

    pub fn permissions(&self) -> Vec<Permission> {
        Permission::ALL
            .into_iter()
            .filter(|permission| self.allows(*permission))
            .collect()
    }

    /// Peran pribadi menentukan halaman yang berisi data milik pengguna sendiri.
    pub fn personas(&self) -> Vec<&str> {
        self.roles
            .iter()
            .filter(|role| role.scope == RoleScope::Pribadi)
            .map(|role| role.code.as_str())
            .collect()
    }

    pub fn needs_two_factor(&self) -> bool {
        self.roles.iter().any(|role| role.requires_two_factor)
    }

    fn reaches(&self, permission: Permission) -> impl Iterator<Item = Reach> + '_ {
        self.grants
            .iter()
            .filter(move |(granted, _)| *granted == permission)
            .map(|(_, reach)| *reach)
    }
}

/// Mahasiswa yang boleh dilihat: menurut lingkup peran, bimbingan yang sedang berjalan, dan data diri sendiri.
pub async fn visible_students(user: &User) -> laravel::Result<Condition> {
    let access = of(user.id).await?;
    let mut visible = Student::user_id.eq(user.id);

    for reach in access.reaches(Permission::ViewStudents) {
        visible |= match reach {
            Reach::University => return Ok(raw!("true").into()),
            Reach::Faculty(id) => Student::study_program_id.is_in(
                StudyProgram::query()
                    .filter(StudyProgram::faculty_id.eq(id))
                    .select_column(StudyProgram::id),
            ),
            Reach::Program(id) => Student::study_program_id.eq(id),
        };
    }

    if let Some(lecturer) = Lecturer::first_where(Lecturer::user_id.eq(user.id)).await? {
        let advisees = AcademicAdvisor::query()
            .filter(AcademicAdvisor::lecturer_id.eq(lecturer.id) & AcademicAdvisor::ends_on.is_null())
            .select_column(AcademicAdvisor::student_id);

        visible |= Student::id.is_in(advisees);
    }

    Ok(visible)
}
