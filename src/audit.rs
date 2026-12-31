use laravel::context;
use laravel::model::create;
use serde_json::Value;

use crate::models::{AuditLog, User};

pub const IP_KEY: &str = "ip";

/// Satu catatan audit. Panggil di dalam transaksi yang sama dengan perubahannya.
pub struct Entry<'a> {
    pub actor: Option<&'a User>,
    pub action: &'a str,
    pub subject: (&'a str, String, String),
    pub before: Option<Value>,
    pub after: Option<Value>,
    pub reason: Option<&'a str>,
}

impl<'a> Entry<'a> {
    pub fn new(actor: &'a User, action: &'a str, kind: &'a str, id: impl ToString, name: impl Into<String>) -> Self {
        Self {
            actor: Some(actor),
            action,
            subject: (kind, id.to_string(), name.into()),
            before: None,
            after: None,
            reason: None,
        }
    }

    pub fn change(mut self, before: Value, after: Value) -> Self {
        self.before = Some(before);
        self.after = Some(after);
        self
    }

    pub fn because(mut self, reason: &'a str) -> Self {
        self.reason = Some(reason);
        self
    }

    pub async fn record(self) -> laravel::Result<()> {
        let (kind, id, name) = self.subject;

        create!(AuditLog {
            actor_id: self.actor.map(|actor| actor.id),
            actor_name: self.actor.map_or("Belum masuk", |actor| actor.name.as_str()),
            action: self.action,
            subject_type: kind,
            subject_id: id,
            subject_name: name,
            before: self.before,
            after: self.after,
            reason: self.reason.map(str::to_owned),
            ip: context::get_hidden::<String>(IP_KEY),
        })
        .await?;

        Ok(())
    }
}
