use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum Permission {
    #[serde(rename = "pengguna.lihat")]
    ViewUsers,
    #[serde(rename = "pengguna.kelola")]
    ManageUsers,
    #[serde(rename = "institusi.kelola")]
    ManageInstitution,
    #[serde(rename = "kebijakan.lihat")]
    ViewPolicy,
    #[serde(rename = "kebijakan.kelola")]
    ManagePolicy,
    #[serde(rename = "mahasiswa.lihat")]
    ViewStudents,
    #[serde(rename = "periode.kelola")]
    ManagePeriods,
    #[serde(rename = "kurikulum.lihat")]
    ViewCurriculum,
    #[serde(rename = "kurikulum.kelola")]
    ManageCurriculum,
    #[serde(rename = "kelas.lihat")]
    ViewClasses,
    #[serde(rename = "kelas.kelola")]
    ManageClasses,
    #[serde(rename = "ruang.kelola")]
    ManageRooms,
    #[serde(rename = "krs.pantau")]
    ViewPlans,
    #[serde(rename = "biaya.kelola")]
    ManageFees,
    #[serde(rename = "nilai.kunci")]
    LockGrades,
    #[serde(rename = "nilai.koreksi")]
    DecideCorrections,
    #[serde(rename = "audit.lihat")]
    ViewAudit,
}

impl Permission {
    pub const ALL: [Permission; 17] = [
        Permission::ViewUsers,
        Permission::ManageUsers,
        Permission::ManageInstitution,
        Permission::ViewPolicy,
        Permission::ManagePolicy,
        Permission::ViewStudents,
        Permission::ManagePeriods,
        Permission::ViewCurriculum,
        Permission::ManageCurriculum,
        Permission::ViewClasses,
        Permission::ManageClasses,
        Permission::ManageRooms,
        Permission::ViewPlans,
        Permission::ManageFees,
        Permission::LockGrades,
        Permission::DecideCorrections,
        Permission::ViewAudit,
    ];

    pub fn code(self) -> &'static str {
        match self {
            Permission::ViewUsers => "pengguna.lihat",
            Permission::ManageUsers => "pengguna.kelola",
            Permission::ManageInstitution => "institusi.kelola",
            Permission::ViewPolicy => "kebijakan.lihat",
            Permission::ManagePolicy => "kebijakan.kelola",
            Permission::ViewStudents => "mahasiswa.lihat",
            Permission::ManagePeriods => "periode.kelola",
            Permission::ViewCurriculum => "kurikulum.lihat",
            Permission::ManageCurriculum => "kurikulum.kelola",
            Permission::ViewClasses => "kelas.lihat",
            Permission::ManageClasses => "kelas.kelola",
            Permission::ManageRooms => "ruang.kelola",
            Permission::ViewPlans => "krs.pantau",
            Permission::ManageFees => "biaya.kelola",
            Permission::LockGrades => "nilai.kunci",
            Permission::DecideCorrections => "nilai.koreksi",
            Permission::ViewAudit => "audit.lihat",
        }
    }

    pub fn from_code(code: &str) -> Option<Permission> {
        Permission::ALL.into_iter().find(|permission| permission.code() == code)
    }
}
