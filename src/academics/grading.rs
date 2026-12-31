use laravel::validation::invalid;

use crate::models::{
    AssessmentComponent, ClassEnrollment, ClassLecturer, EnrollmentStatus, GradeSheet, Lecturer, SheetStatus,
};

pub const MAX_SCORE: i32 = 10_000;

/// Susunan awal yang bisa diganti dosen sebelum nilai dikirim.
pub const DEFAULT_COMPONENTS: [(&str, i32); 3] = [("Tugas", 30), ("UTS", 30), ("UAS", 40)];

/// Nilai akhir dari pasangan bobot persen dan nilai, dibulatkan ke perseratus terdekat.
/// `None` bila masih ada komponen yang kosong.
pub fn final_score(parts: &[(i32, Option<i32>)]) -> Option<i32> {
    let mut total = 0;

    for (weight, score) in parts {
        total += weight * (*score)?;
    }

    (!parts.is_empty()).then_some((total + 50) / 100)
}

pub async fn components(class_id: i64) -> laravel::Result<Vec<AssessmentComponent>> {
    AssessmentComponent::query()
        .filter(AssessmentComponent::class_section_id.eq(class_id))
        .order_by(AssessmentComponent::position)
        .get()
        .await
}

/// Peserta yang KRS-nya sudah disetujui, urut NIM.
pub async fn participants(class_id: i64) -> laravel::Result<Vec<ClassEnrollment>> {
    let mut rows = ClassEnrollment::query()
        .filter(
            ClassEnrollment::class_section_id.eq(class_id) & ClassEnrollment::status.eq(EnrollmentStatus::Terdaftar),
        )
        .with(ClassEnrollment::student)
        .get()
        .await?;
    rows.sort_by(|a, b| a.student.nim.cmp(&b.student.nim));

    Ok(rows)
}

pub async fn sheet(class_id: i64) -> laravel::Result<Option<GradeSheet>> {
    GradeSheet::first_where(GradeSheet::class_section_id.eq(class_id)).await
}

/// Peserta kelas tidak boleh berubah lagi setelah nilainya dikirim.
pub async fn ensure_unsubmitted(classes: Vec<i64>) -> laravel::Result<()> {
    if GradeSheet::query()
        .filter(GradeSheet::class_section_id.is_in(classes) & GradeSheet::status.ne(SheetStatus::Terbuka))
        .exists()
        .await?
    {
        invalid!(plan => "Nilai salah satu kelas sudah dikirim, jadi pesertanya tidak bisa diubah lagi.");
    }

    Ok(())
}

/// Urutan dosen di kelas ini: 1 untuk koordinator. `None` bila bukan pengampunya.
pub async fn teaching_position(user_id: u64, class_id: i64) -> laravel::Result<Option<i32>> {
    let Some(lecturer) = Lecturer::of_user(user_id).await? else {
        return Ok(None);
    };

    Ok(ClassLecturer::first_where(
        ClassLecturer::class_section_id.eq(class_id) & ClassLecturer::lecturer_id.eq(lecturer.id),
    )
    .await?
    .map(|row| row.position))
}
