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
    #[serde(rename = "audit.lihat")]
    ViewAudit,
}

impl Permission {
    pub const ALL: [Permission; 7] = [
        Permission::ViewUsers,
        Permission::ManageUsers,
        Permission::ManageInstitution,
        Permission::ViewPolicy,
        Permission::ManagePolicy,
        Permission::ViewStudents,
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
            Permission::ViewAudit => "audit.lihat",
        }
    }

    pub fn from_code(code: &str) -> Option<Permission> {
        Permission::ALL.into_iter().find(|permission| permission.code() == code)
    }
}
