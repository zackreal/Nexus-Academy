use std::collections::HashMap;

use laravel::db;
use laravel::model::{BelongsTo, HasMany, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use super::{AcademicPeriod, ClassSection, Student};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum FeeKind {
    Lunas,
    /// Cicilan, beasiswa, atau penundaan yang sudah disetujui kampus.
    Keringanan,
}

/// Tanda bahwa urusan biaya mahasiswa untuk satu periode sudah beres.
#[model]
pub struct FeeClearance {
    pub id: i64,
    pub student_id: i64,
    pub academic_period_id: i64,
    pub kind: FeeKind,
    pub recorded_by: Option<u64>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum PlanStatus {
    Draf,
    Diajukan,
    Dikembalikan,
    Disetujui,
}

/// KRS seorang mahasiswa untuk satu periode. `items` adalah pilihannya, `enrollments` adalah kursinya.
/// Selama perubahan KRS belum disetujui, kursi dari versi yang disetujui tetap dipegang.
#[model]
pub struct StudyPlan {
    pub id: i64,
    pub student_id: i64,
    pub academic_period_id: i64,
    pub status: PlanStatus,
    #[default]
    pub revision: i32,
    pub submitted_at: Option<Timestamp>,
    pub approved_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub student: BelongsTo<Student>,
    #[belongs_to]
    pub academic_period: BelongsTo<AcademicPeriod>,
    #[has_many]
    pub items: HasMany<StudyPlanItem>,
    #[has_many]
    pub enrollments: HasMany<ClassEnrollment>,
}

#[model]
pub struct StudyPlanItem {
    pub id: i64,
    pub study_plan_id: i64,
    pub class_section_id: i64,
    /// Kelas lain dari mata kuliah yang sama, dipakai bila kelas pilihan penuh saat diajukan.
    pub backup_class_section_id: Option<i64>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum PlanAction {
    Ajukan,
    Tarik,
    Setujui,
    Kembalikan,
    Ubah,
    BatalUbah,
}

/// Riwayat KRS. Tidak bisa diubah atau dihapus.
#[model]
pub struct StudyPlanEvent {
    pub id: i64,
    pub study_plan_id: i64,
    pub actor_id: Option<u64>,
    pub actor_name: String,
    pub action: PlanAction,
    pub classes: serde_json::Value,
    pub credits: i32,
    pub note: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum EnrollmentStatus {
    /// KRS sudah diajukan, menunggu Dosen PA.
    Dipesan,
    Terdaftar,
}

#[model]
pub struct ClassEnrollment {
    pub id: i64,
    pub study_plan_id: i64,
    pub student_id: i64,
    pub class_section_id: i64,
    pub status: EnrollmentStatus,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub student: BelongsTo<Student>,
    #[belongs_to]
    pub class_section: BelongsTo<ClassSection>,
}

#[derive(db::FromRow)]
struct Taken {
    class_section_id: i64,
    seats: i64,
}

impl ClassEnrollment {
    /// Kursi yang terpakai per kelas, termasuk yang baru dipesan. Kelas tanpa peserta tidak ada di hasilnya.
    pub async fn seats(classes: Vec<i64>) -> laravel::Result<HashMap<i64, i64>> {
        let rows: Vec<Taken> = db::table("class_enrollments")
            .select(("class_section_id", db::col("*").count().alias("seats")))
            .filter(db::col("class_section_id").is_in(classes))
            .group_by(["class_section_id"])
            .get()
            .await?;

        Ok(rows.into_iter().map(|row| (row.class_section_id, row.seats)).collect())
    }
}
