use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::time::{Timestamp, civil::Date};
use serde::{Deserialize, Serialize};

use super::StudyProgram;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum StudentStatus {
    Aktif,
    Cuti,
    Nonaktif,
    Lulus,
    MengundurkanDiri,
    Dikeluarkan,
    PutusStudi,
    Mutasi,
    Wafat,
}

#[model]
pub struct Student {
    pub id: i64,
    pub user_id: Option<u64>,
    pub study_program_id: i64,
    pub nim: String,
    pub name: String,
    pub entry_year: i32,
    pub status: StudentStatus,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub study_program: BelongsTo<StudyProgram>,
}

#[model]
pub struct StudentStatusHistory {
    pub id: i64,
    pub student_id: i64,
    pub from_status: Option<StudentStatus>,
    pub to_status: StudentStatus,
    pub effective_on: Date,
    pub reason: String,
    pub changed_by: Option<u64>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Employment {
    Tetap,
    TidakTetap,
}

#[model]
pub struct Lecturer {
    pub id: i64,
    pub user_id: Option<u64>,
    pub study_program_id: i64,
    pub nuptk: Option<String>,
    pub name: String,
    pub employment: Employment,
    #[default]
    pub active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Lecturer {
    pub async fn of_user(user_id: u64) -> laravel::Result<Option<Lecturer>> {
        Lecturer::first_where(Lecturer::user_id.eq(user_id)).await
    }
}

#[model]
pub struct AcademicAdvisor {
    pub id: i64,
    pub student_id: i64,
    pub lecturer_id: i64,
    pub starts_on: Date,
    pub ends_on: Option<Date>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub lecturer: BelongsTo<Lecturer>,
}

impl AcademicAdvisor {
    pub async fn current(student_id: i64) -> laravel::Result<Option<AcademicAdvisor>> {
        AcademicAdvisor::query()
            .filter(AcademicAdvisor::student_id.eq(student_id) & AcademicAdvisor::ends_on.is_null())
            .with(AcademicAdvisor::lecturer)
            .first()
            .await
    }
}
