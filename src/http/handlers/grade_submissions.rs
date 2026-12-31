use laravel::db;
use laravel::inertia;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use super::grade_sheets::{lock, open_sheet, reviews, title, totals};
use crate::academics::grading::teaching_position;
use crate::audit::Entry;
use crate::models::{AcademicPeriod, ClassSection, Institution, SheetStatus, User};

/// Dosen koordinator mengirim nilai ke program studi. Setelah itu nilainya tidak bisa diubah dosen.
pub async fn store(user: Authenticated<User>, class_section: ClassSection) -> laravel::Result<Redirect> {
    let position = teaching_position(user.id, class_section.id).await?;
    laravel::abort_unless(position.is_some(), 404)?;
    laravel::abort_unless(position == Some(1), 403)?;

    db::transaction(async |_| {
        let mut sheet = open_sheet(&class_section).await?;
        let period = AcademicPeriod::find_or_fail(class_section.academic_period_id).await?;

        if !(period.grading_starts_on..=period.grading_ends_on).contains(&Institution::today().await?) {
            invalid!(sheet => "Nilai hanya bisa dikirim selama masa pengisian nilai.");
        }

        let totals = totals(class_section.id).await?;
        let missing = totals.iter().filter(|(_, total)| total.is_none()).count();

        if totals.is_empty() {
            invalid!(sheet => "Kelas ini belum punya peserta.");
        }
        if missing > 0 {
            invalid!(sheet => format!("Nilai {missing} mahasiswa belum lengkap. Isi 0 bila memang tidak mengumpulkan."));
        }

        update!(sheet { status: SheetStatus::Dikirim, submitted_at: laravel::now(), note: None }).await?;

        Entry::new(&user, "nilai.kirim", "nilai", class_section.id, title(&class_section).await?)
            .change(json!({ "status": SheetStatus::Terbuka }), json!({ "status": SheetStatus::Dikirim }))
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Nilai dikirim ke program studi.")?;

    Ok(Redirect::back())
}

#[laravel::input]
#[validate(authenticated)]
pub struct Return {
    #[validate(required, min_length(10), max_length(500), label = "alasan")]
    note: String,
}

/// Program studi mengembalikan nilai ke dosen untuk diperbaiki.
pub async fn destroy(
    user: Authenticated<User>,
    class_section: ClassSection,
    form: Valid<Return>,
) -> laravel::Result<Redirect> {
    laravel::abort_unless(reviews(&user, &class_section).await?, 404)?;

    db::transaction(async |_| {
        let mut sheet = lock(&class_section).await?;

        if sheet.status != SheetStatus::Dikirim {
            invalid!(note => "Nilai ini tidak sedang menunggu pemeriksaan.");
        }

        update!(sheet {
            status: SheetStatus::Terbuka,
            note: &form.note
        })
        .await?;

        Entry::new(
            &user,
            "nilai.kembalikan",
            "nilai",
            class_section.id,
            title(&class_section).await?,
        )
        .change(
            json!({ "status": SheetStatus::Dikirim }),
            json!({ "status": SheetStatus::Terbuka }),
        )
        .because(&form.note)
        .record()
        .await
    })
    .await?;

    inertia::flash("toast", "Nilai dikembalikan ke dosen.")?;

    Ok(redirect!(super::grade_sheets::review))
}
