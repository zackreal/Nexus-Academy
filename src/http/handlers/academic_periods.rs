use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::civil::Date;
use laravel::validation::invalid;
use serde_json::json;

use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{AcademicPeriod, CampusPolicy, PeriodStatus, Term, User};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    let access = access::of(user.id).await?;
    access.authorize(Permission::ViewClasses)?;

    Ok(inertia::render(
        "Periods/Index",
        props! {
            periods => AcademicPeriod::newest_first().await?,
            meetings => CampusPolicy::current().await?.rules.meetings,
            canManage => access.authorize_university(Permission::ManagePeriods).is_ok(),
        },
    ))
}

#[laravel::input(fills = AcademicPeriod)]
#[validate(authenticated)]
pub struct PeriodForm {
    #[validate(min_value(2000), max_value(2100), label = "tahun mulai")]
    start_year: i32,
    term: Term,
    #[validate(label = "mulai KRS")]
    study_plan_starts_on: Date,
    #[validate(after_or_equal(study_plan_starts_on), label = "akhir KRS")]
    study_plan_ends_on: Date,
    #[validate(after(study_plan_starts_on), label = "mulai kuliah")]
    classes_start_on: Date,
    #[validate(after(classes_start_on), label = "akhir kuliah")]
    classes_end_on: Date,
    #[validate(after(classes_start_on), label = "mulai pengisian nilai")]
    grading_starts_on: Date,
    #[validate(after_or_equal(grading_starts_on), label = "akhir pengisian nilai")]
    grading_ends_on: Date,
}

impl PeriodForm {
    fn ensure_ordered(&self) -> laravel::Result<()> {
        if self.study_plan_ends_on >= self.classes_end_on {
            invalid!(study_plan_ends_on => "KRS harus ditutup sebelum kuliah berakhir.");
        }
        if self.grading_ends_on < self.classes_end_on {
            invalid!(grading_ends_on => "Pengisian nilai tidak boleh ditutup sebelum kuliah berakhir.");
        }

        Ok(())
    }
}

pub async fn store(user: Authenticated<User>, form: Valid<PeriodForm>) -> laravel::Result<Redirect> {
    authorize(&user).await?;
    form.ensure_ordered()?;

    db::transaction(async |_| {
        let period = match create!(AcademicPeriod {
            status: PeriodStatus::Persiapan,
            ..&*form
        })
        .await
        {
            Ok(period) => period,
            Err(error) if db::is_unique_violation(&error) => invalid!(term => TAKEN),
            Err(error) => return Err(error),
        };

        Entry::new(&user, "periode.buat", "periode", period.id, period.name())
            .change(json!(null), summary(&period))
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Periode dibuat. Kelasnya sudah bisa disiapkan.")?;

    Ok(redirect!(index))
}

pub async fn update(
    user: Authenticated<User>,
    academic_period: AcademicPeriod,
    form: Valid<PeriodForm>,
) -> laravel::Result<Redirect> {
    authorize(&user).await?;
    form.ensure_ordered()?;

    db::transaction(async |_| {
        let mut period = lock(academic_period.id).await?;

        if period.status == PeriodStatus::Selesai {
            invalid!(start_year => "Periode yang sudah selesai tidak bisa diubah.");
        }
        if period.status == PeriodStatus::Berjalan && (period.start_year, period.term) != (form.start_year, form.term) {
            invalid!(term => "Tahun dan semester tidak bisa diganti setelah periode berjalan.");
        }

        let before = summary(&period);

        match update!(period { ..&*form }).await {
            Ok(_) => {}
            Err(error) if db::is_unique_violation(&error) => invalid!(term => TAKEN),
            Err(error) => return Err(error),
        }

        let after = summary(&period);

        if before == after {
            return Ok(());
        }

        Entry::new(&user, "periode.ubah", "periode", period.id, period.name())
            .change(before, after)
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Periode tersimpan.")?;

    Ok(redirect!(index))
}

const TAKEN: &str = "Periode untuk tahun dan semester ini sudah ada.";

pub async fn authorize(user: &User) -> laravel::Result<()> {
    access::of(user.id)
        .await?
        .authorize_university(Permission::ManagePeriods)
}

/// Mengunci baris periode. Semua perubahan kelas dalam satu periode lewat kunci ini supaya diproses bergantian.
pub async fn lock(id: i64) -> laravel::Result<AcademicPeriod> {
    AcademicPeriod::query()
        .filter(AcademicPeriod::id.eq(id))
        .lock_for_update()
        .first_or_fail()
        .await
}

fn summary(period: &AcademicPeriod) -> serde_json::Value {
    json!({
        "periode": period.name(),
        "krs": [period.study_plan_starts_on, period.study_plan_ends_on],
        "kuliah": [period.classes_start_on, period.classes_end_on],
        "nilai": [period.grading_starts_on, period.grading_ends_on],
    })
}
