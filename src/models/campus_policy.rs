use laravel::model::model;
use laravel::time::Timestamp;

use crate::academics::CampusRules;

/// Setiap perubahan kebijakan menjadi versi baru. Versi lama tidak pernah diubah.
#[model]
pub struct CampusPolicy {
    pub id: i64,
    pub version: i32,
    pub rules: CampusRules,
    pub reason: String,
    pub created_by: Option<u64>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl CampusPolicy {
    pub async fn current() -> laravel::Result<CampusPolicy> {
        CampusPolicy::query()
            .order_by(CampusPolicy::version.desc())
            .first_or_fail()
            .await
    }
}
