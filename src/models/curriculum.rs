use laravel::db::Condition;
use laravel::model::{BelongsTo, HasMany, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use super::{Student, StudyProgram};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Delivery {
    Kuliah,
    /// Dibimbing perorangan, misalnya tugas akhir, sehingga tidak punya jadwal mingguan.
    Bimbingan,
}

#[model]
pub struct Course {
    pub id: i64,
    pub study_program_id: Option<i64>,
    pub code: String,
    pub name: String,
    pub credits: i32,
    pub delivery: Delivery,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub study_program: BelongsTo<Option<StudyProgram>>,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum CurriculumStatus {
    Draf,
    Berlaku,
}

#[model(table = "curricula")]
pub struct Curriculum {
    pub id: i64,
    pub study_program_id: i64,
    pub name: String,
    /// Berlaku untuk mahasiswa yang masuk mulai tahun ini, sampai ada kurikulum yang lebih baru.
    pub start_year: i32,
    pub elective_credits: i32,
    pub status: CurriculumStatus,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub study_program: BelongsTo<StudyProgram>,
    #[has_many]
    pub courses: HasMany<CurriculumCourse>,
}

impl Curriculum {
    pub async fn of_student(student: &Student) -> laravel::Result<Option<Curriculum>> {
        Curriculum::query()
            .filter(Curriculum::in_force(student.study_program_id) & Curriculum::start_year.le(student.entry_year))
            .order_by(Curriculum::start_year.desc())
            .first()
            .await
    }

    pub fn in_force(program_id: i64) -> Condition {
        Curriculum::study_program_id.eq(program_id) & Curriculum::status.eq(CurriculumStatus::Berlaku)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum CourseKind {
    WajibNasional,
    WajibProdi,
    Pilihan,
}

#[model]
pub struct CurriculumCourse {
    pub id: i64,
    pub curriculum_id: i64,
    pub course_id: i64,
    pub semester: i32,
    pub kind: CourseKind,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub course: BelongsTo<Course>,
}

#[model]
pub struct CoursePrerequisite {
    pub id: i64,
    pub curriculum_id: i64,
    pub curriculum_course_id: i64,
    pub prerequisite_id: i64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
