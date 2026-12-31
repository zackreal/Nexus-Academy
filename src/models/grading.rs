use laravel::db;
use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use super::{AcademicPeriod, ClassSection, Course, Student};

#[model]
pub struct AssessmentComponent {
    pub id: i64,
    pub class_section_id: i64,
    pub name: String,
    /// Persen. Jumlah satu kelas selalu 100.
    pub weight: i32,
    pub position: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct AssessmentScore {
    pub id: i64,
    pub assessment_component_id: i64,
    pub class_enrollment_id: i64,
    /// Dalam perseratus: 8750 berarti 87,50.
    pub score: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum SheetStatus {
    Terbuka,
    /// Menunggu pemeriksaan program studi.
    Dikirim,
    Terkunci,
}

/// Lembar nilai satu kelas. Kelas yang belum punya baris dianggap `Terbuka`.
#[model]
pub struct GradeSheet {
    pub id: i64,
    pub class_section_id: i64,
    pub status: SheetStatus,
    pub note: Option<String>,
    pub submitted_at: Option<Timestamp>,
    pub locked_at: Option<Timestamp>,
    pub campus_policy_id: Option<i64>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

/// Nilai resmi. Hanya ada setelah lembar nilai dikunci, atau dari riwayat yang dipindahkan.
#[model]
pub struct FinalGrade {
    pub id: i64,
    pub student_id: i64,
    pub course_id: i64,
    pub academic_period_id: i64,
    pub class_section_id: Option<i64>,
    pub credits: i32,
    pub score: Option<i32>,
    pub letter: String,
    /// Bobot dalam perseratus: 350 berarti 3,50.
    pub points: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub student: BelongsTo<Student>,
    #[belongs_to]
    pub course: BelongsTo<Course>,
    #[belongs_to]
    pub academic_period: BelongsTo<AcademicPeriod>,
    #[belongs_to]
    pub class_section: BelongsTo<Option<ClassSection>>,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum CorrectionStatus {
    Menunggu,
    Disetujui,
    Ditolak,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct GradeValue {
    pub score: Option<i32>,
    pub letter: String,
    pub points: i32,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct ComponentScore {
    pub component_id: i64,
    pub name: String,
    pub score: i32,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, db::Json)]
pub struct GradeChange {
    pub before: GradeValue,
    pub after: GradeValue,
    pub scores: Vec<ComponentScore>,
}

#[model]
pub struct GradeCorrection {
    pub id: i64,
    pub final_grade_id: i64,
    pub status: CorrectionStatus,
    pub change: GradeChange,
    pub reason: String,
    pub requested_by: u64,
    pub decided_by: Option<u64>,
    pub decision_note: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub final_grade: BelongsTo<FinalGrade>,
}
