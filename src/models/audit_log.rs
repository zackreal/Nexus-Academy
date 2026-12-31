use laravel::model::model;
use laravel::time::Timestamp;

#[model]
pub struct AuditLog {
    pub id: i64,
    pub actor_id: Option<u64>,
    pub actor_name: String,
    pub action: String,
    pub subject_type: String,
    pub subject_id: Option<String>,
    pub subject_name: String,
    pub before: Option<serde_json::Value>,
    pub after: Option<serde_json::Value>,
    pub reason: Option<String>,
    pub ip: Option<String>,
    pub created_at: Timestamp,
}
