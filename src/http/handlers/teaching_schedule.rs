use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::access;
use crate::models::{AcademicPeriod, ClassLecturer, ClassSection, ClassStatus, Lecturer, User};

#[laravel::query]
pub struct Filters {
    periode: Option<i64>,
}

/// Kelas yang diampu dosen yang sedang masuk. Draf belum ditampilkan karena masih bisa berubah.
pub async fn show(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    laravel::abort_unless(access::of(user.id).await?.personas().contains(&"dosen"), 403)?;

    let lecturer = Lecturer::first_where(Lecturer::user_id.eq(user.id)).await?;

    let taught = ClassLecturer::query()
        .filter(ClassLecturer::lecturer_id.eq(lecturer.map_or(0, |lecturer| lecturer.id)))
        .select_column(ClassLecturer::class_section_id);
    let periods = AcademicPeriod::newest_first().await?;
    let running = AcademicPeriod::running().await?.map(|period| period.id);
    let period = AcademicPeriod::pick(&periods, filters.periode.or(running)).map_or(0, |period| period.id);

    Ok(inertia::render(
        "Teaching/Show",
        props! {
            classes => ClassSection::loaded()
                .filter(
                    ClassSection::academic_period_id.eq(period)
                        & ClassSection::status.eq(ClassStatus::Terbit)
                        & ClassSection::id.is_in(taught),
                )
                .order_by(ClassSection::id)
                .get()
                .await?,
            periods => periods,
            periodId => period,
        },
    ))
}
