use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Serialize;

use crate::access::{self, Permission};
use crate::models::{AuditLog, User};

#[laravel::query]
#[derive(Serialize)]
pub struct Filters {
    #[validate(max_length(100))]
    cari: Option<String>,
    #[validate(one_of([
        "akun",
        "pengguna",
        "kebijakan",
        "institusi",
        "periode",
        "ruang",
        "matakuliah",
        "kurikulum",
        "kelas",
        "krs",
        "biaya",
        "nilai",
        "presensi"
    ]))]
    jenis: Option<String>,
}

pub async fn index(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    access::of(user.id).await?.authorize_university(Permission::ViewAudit)?;

    let mut query = AuditLog::query();

    if let Some(text) = &filters.cari {
        query = query.filter(AuditLog::actor_name.contains(text) | AuditLog::subject_name.contains(text));
    }
    if let Some(kind) = &filters.jenis {
        query = query.filter(AuditLog::action.starts_with(format!("{kind}.")));
    }

    let entries = query
        .order_by(AuditLog::id.desc())
        .paginate(25)
        .await?
        .appends(&filters);

    Ok(inertia::render(
        "Audit/Index",
        props! { entries => entries, filters => filters },
    ))
}
