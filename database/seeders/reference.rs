use laravel::db::seeder;
use laravel::model::{create, row};

use crate::academics::CampusRules;
use crate::access::Permission::{self, *};
use crate::models::{CampusPolicy, Institution, Role, RolePermission, RoleScope, Timezone};

type RoleRow = (
    &'static str,
    &'static str,
    &'static str,
    RoleScope,
    bool,
    &'static [Permission],
);

const ROLES: [RoleRow; 7] = [
    (
        "super_admin",
        "Super Admin",
        "Mengelola akun, peran, dan data institusi.",
        RoleScope::Universitas,
        true,
        &[ViewUsers, ManageUsers, ManageInstitution, ViewPolicy, ViewAudit],
    ),
    (
        "admin_akademik",
        "Admin Akademik",
        "Mengelola kebijakan dan kegiatan akademik universitas.",
        RoleScope::Universitas,
        true,
        &[
            ViewPolicy,
            ManagePolicy,
            ViewStudents,
            ManagePeriods,
            ViewCurriculum,
            ManageCurriculum,
            ViewClasses,
            ManageClasses,
            ManageRooms,
            ViewPlans,
            ManageFees,
            LockGrades,
            DecideCorrections,
        ],
    ),
    (
        "admin_fakultas",
        "Admin Fakultas",
        "Mengelola kegiatan akademik di satu fakultas.",
        RoleScope::Fakultas,
        true,
        &[
            ViewPolicy,
            ViewStudents,
            ViewCurriculum,
            ViewClasses,
            ViewPlans,
            LockGrades,
        ],
    ),
    (
        "operator_prodi",
        "Operator Prodi",
        "Mengelola administrasi akademik di satu program studi.",
        RoleScope::Prodi,
        true,
        &[
            ViewPolicy,
            ViewStudents,
            ViewCurriculum,
            ManageCurriculum,
            ViewClasses,
            ManageClasses,
            ViewPlans,
            LockGrades,
        ],
    ),
    (
        "pimpinan",
        "Pimpinan",
        "Melihat laporan dan data akademik universitas.",
        RoleScope::Universitas,
        true,
        &[ViewPolicy, ViewStudents, ViewCurriculum, ViewClasses, ViewPlans],
    ),
    (
        "dosen",
        "Dosen",
        "Mengajar, menilai, dan membimbing mahasiswa.",
        RoleScope::Pribadi,
        true,
        &[],
    ),
    (
        "mahasiswa",
        "Mahasiswa",
        "Mengakses data akademik diri sendiri.",
        RoleScope::Pribadi,
        false,
        &[],
    ),
];

/// Peran, izin, institusi, dan kebijakan awal. Aman dijalankan berulang: data yang sudah ada tidak ditimpa.
#[seeder(without_events)]
pub async fn reference() -> laravel::Result<()> {
    for (code, name, description, scope, requires_two_factor, permissions) in ROLES {
        let role = Role::first_or_create(
            Role::code.eq(code),
            create!(Role {
                name,
                description,
                scope,
                requires_two_factor,
                ..
            }),
        )
        .await?;

        if !permissions.is_empty() {
            let rows = permissions.iter().map(|permission| {
                row!(RolePermission {
                    role_id: role.id,
                    permission: permission.code()
                })
            });

            RolePermission::upsert(
                rows,
                (RolePermission::role_id, RolePermission::permission),
                [RolePermission::permission],
            )
            .await?;
        }
    }

    if !Institution::query().exists().await? {
        create!(Institution {
            name: "Kampus Contoh",
            fee_term: "UKT",
            timezone: Timezone::Wib
        })
        .await?;
    }

    if !CampusPolicy::query().exists().await? {
        create!(CampusPolicy {
            version: 1,
            rules: CampusRules::example(),
            reason: "Angka contoh awal, belum ditetapkan kampus.",
        })
        .await?;
    }

    Ok(())
}
