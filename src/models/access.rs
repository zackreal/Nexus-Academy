use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use super::User;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum RoleScope {
    Universitas,
    Fakultas,
    Prodi,
    Pribadi,
}

#[model]
pub struct Role {
    pub id: i64,
    pub code: String,
    pub name: String,
    pub description: String,
    pub scope: RoleScope,
    pub requires_two_factor: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct RolePermission {
    pub id: i64,
    pub role_id: i64,
    pub permission: String,
}

#[model]
pub struct RoleAssignment {
    pub id: i64,
    pub user_id: u64,
    pub role_id: i64,
    pub faculty_id: Option<i64>,
    pub study_program_id: Option<i64>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
    #[belongs_to]
    pub role: BelongsTo<Role>,
}
