use laravel::db;
use laravel::inertia;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use super::class_sections::{authorize, open_period, reload, title};
use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{ClassEnrollment, ClassSection, ClassSession, ClassStatus, User};

#[laravel::input]
#[validate(authenticated)]
pub struct Publication {
    academic_period_id: i64,
    #[validate(required, max_items(1000), distinct, label = "kelas")]
    classes: Vec<i64>,
}

/// Menerbitkan kelas yang dipilih. Kalau satu saja belum lengkap, tidak ada yang terbit.
pub async fn store(user: Authenticated<User>, form: Valid<Publication>) -> laravel::Result<Redirect> {
    let managed = access::of(user.id)
        .await?
        .program_ids(Permission::ManageClasses)
        .await?;

    db::transaction(async |_| {
        let period = open_period(form.academic_period_id).await?;
        let classes = ClassSection::loaded()
            .filter(
                ClassSection::id.is_in(form.classes.clone())
                    & ClassSection::academic_period_id.eq(period.id)
                    & ClassSection::study_program_id.is_in(managed),
            )
            .get()
            .await?;
        laravel::abort_unless(classes.len() == form.classes.len(), 404)?;

        for mut class in classes {
            if class.status == ClassStatus::Terbit {
                continue;
            }
            if let Some(gap) = class.gaps().first() {
                invalid!(classes => format!("{} belum bisa terbit. {gap}", class.label()));
            }

            update!(class {
                status: ClassStatus::Terbit
            })
            .await?;
            Entry::new(&user, "kelas.terbitkan", "kelas", class.id, title(&class, &period))
                .change(
                    json!({ "status": ClassStatus::Draf }),
                    json!({ "status": ClassStatus::Terbit }),
                )
                .record()
                .await?;
        }

        Ok(())
    })
    .await?;

    inertia::flash("toast", format!("{} kelas terbit.", form.classes.len()))?;

    Ok(Redirect::back())
}

pub async fn destroy(user: Authenticated<User>, class_section: ClassSection) -> laravel::Result<Redirect> {
    authorize(&user, &class_section).await?;

    db::transaction(async |_| {
        let period = open_period(class_section.academic_period_id).await?;
        let mut class = reload(class_section.id).await?;

        if class.status == ClassStatus::Draf {
            invalid!(class => "Kelas ini memang masih draf.");
        }
        if ClassEnrollment::query()
            .filter(ClassEnrollment::class_section_id.eq(class.id))
            .exists()
            .await?
        {
            invalid!(class => "Kelas ini sudah dipilih mahasiswa di KRS, jadi tidak bisa ditarik.");
        }
        if ClassSession::query()
            .filter(ClassSession::class_section_id.eq(class.id))
            .exists()
            .await?
        {
            invalid!(class => "Presensi kelas ini sudah dicatat, jadi tidak bisa ditarik.");
        }

        update!(class {
            status: ClassStatus::Draf
        })
        .await?;

        Entry::new(&user, "kelas.tarik", "kelas", class.id, title(&class, &period))
            .change(
                json!({ "status": ClassStatus::Terbit }),
                json!({ "status": ClassStatus::Draf }),
            )
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Kelas ditarik menjadi draf.")?;

    Ok(Redirect::back())
}
