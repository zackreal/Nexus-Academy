use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::update;
use laravel::prelude::*;
use serde_json::json;

use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{Institution, Ownership, Timezone, User};

pub async fn edit(user: Authenticated<User>) -> laravel::Result<Page> {
    access::of(user.id)
        .await?
        .authorize_university(Permission::ManageInstitution)?;

    Ok(inertia::render(
        "Institution/Edit",
        props! { institution => Institution::current().await? },
    ))
}

#[laravel::input(fills = Institution)]
#[validate(authenticated)]
pub struct InstitutionForm {
    #[validate(required, max_length(255), label = "nama kampus")]
    name: String,
    ownership: Option<Ownership>,
    #[validate(required, max_length(40), label = "istilah biaya kuliah")]
    fee_term: String,
    timezone: Timezone,
}

pub async fn update(user: Authenticated<User>, form: Valid<InstitutionForm>) -> laravel::Result<Redirect> {
    access::of(user.id)
        .await?
        .authorize_university(Permission::ManageInstitution)?;

    db::transaction(async |_| {
        let mut institution = Institution::query()
            .order_by(Institution::id)
            .lock_for_update()
            .first_or_fail()
            .await?;
        let before = summary(&institution);

        update!(institution { ..&*form }).await?;

        let after = summary(&institution);

        if before == after {
            return Ok(());
        }

        Entry::new(&user, "institusi.ubah", "institusi", institution.id, &institution.name)
            .change(before, after)
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Data institusi tersimpan.")?;

    Ok(redirect!(edit))
}

fn summary(institution: &Institution) -> serde_json::Value {
    json!({
        "nama": institution.name,
        "bentuk": institution.ownership,
        "istilah_biaya": institution.fee_term,
        "zona_waktu": institution.timezone,
    })
}
