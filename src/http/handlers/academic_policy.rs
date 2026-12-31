use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use crate::academics::{CampusRules, national};
use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{CampusPolicy, Institution, User};

pub async fn edit(user: Authenticated<User>) -> laravel::Result<Page> {
    let access = access::of(user.id).await?;
    access.authorize(Permission::ViewPolicy)?;

    let versions = CampusPolicy::query()
        .order_by(CampusPolicy::version.desc())
        .limit(10)
        .get()
        .await?;

    Ok(inertia::render(
        "Policy/Edit",
        props! {
            national => national::rules(),
            policy => CampusPolicy::current().await?,
            versions => versions,
            feeTerm => Institution::current().await?.fee_term,
            canManage => access.authorize_university(Permission::ManagePolicy).is_ok(),
        },
    ))
}

#[laravel::input]
#[validate(authenticated)]
pub struct NewPolicy {
    base_version: i32,
    rules: CampusRules,
    #[validate(required, min_length(10), max_length(500), label = "alasan perubahan")]
    reason: String,
}

pub async fn store(user: Authenticated<User>, form: Valid<NewPolicy>) -> laravel::Result<Redirect> {
    access::of(user.id)
        .await?
        .authorize_university(Permission::ManagePolicy)?;

    if let Some((field, message)) = form.rules.violations().into_iter().next() {
        match field {
            "min_attendance" => invalid!(min_attendance => message),
            "meetings" => invalid!(meetings => message),
            "grade_scale" => invalid!(grade_scale => message),
            "passing_points" => invalid!(passing_points => message),
            "max_leave_semesters" => invalid!(max_leave_semesters => message),
            _ => invalid!(credit_tiers => message),
        }
    }

    db::transaction(async |_| {
        // Baris institusi menjadi kunci, supaya dua perubahan bersamaan diproses bergantian...
        Institution::query().order_by(Institution::id).lock_for_update().first_or_fail().await?;
        let current = CampusPolicy::current().await?;

        if current.version != form.base_version {
            invalid!(base_version => "Kebijakan sudah diubah orang lain. Muat ulang halaman, lalu ulangi perubahan Anda.");
        }
        if current.rules == form.rules {
            invalid!(base_version => "Belum ada aturan yang berubah.");
        }

        let next = create!(CampusPolicy {
            version: current.version + 1,
            rules: &form.rules,
            reason: &form.reason,
            created_by: user.id,
        })
        .await?;

        Entry::new(&user, "kebijakan.ubah", "kebijakan", next.id, format!("Kebijakan kampus versi {}", next.version))
            .change(json!(current.rules), json!(next.rules))
            .because(&form.reason)
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Kebijakan baru tersimpan dan berlaku.")?;

    Ok(redirect!(edit))
}
