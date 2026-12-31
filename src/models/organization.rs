use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::time::{Timestamp, civil::Date};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Ownership {
    Negeri,
    Swasta,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "UPPERCASE")]
pub enum Timezone {
    Wib,
    Wita,
    Wit,
}

impl Timezone {
    fn iana(self) -> &'static str {
        match self {
            Timezone::Wib => "Asia/Jakarta",
            Timezone::Wita => "Asia/Makassar",
            Timezone::Wit => "Asia/Jayapura",
        }
    }
}

#[model]
pub struct Institution {
    pub id: i64,
    pub name: String,
    /// `None` berarti kampus belum menentukan negeri atau swasta.
    pub ownership: Option<Ownership>,
    pub fee_term: String,
    pub timezone: Timezone,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Institution {
    pub async fn current() -> laravel::Result<Institution> {
        Institution::query().order_by(Institution::id).first_or_fail().await
    }

    /// Tanggal hari ini menurut zona waktu kampus. Batas KRS dan nilai mengikuti tanggal ini.
    pub async fn today() -> laravel::Result<Date> {
        let timezone = Institution::current().await?.timezone;

        Ok(laravel::now().in_tz(timezone.iana())?.date())
    }
}

#[model]
pub struct Faculty {
    pub id: i64,
    pub institution_id: i64,
    pub code: String,
    pub name: String,
    #[default]
    pub active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct StudyProgram {
    pub id: i64,
    pub faculty_id: i64,
    pub code: String,
    pub name: String,
    pub degree: String,
    #[default]
    pub active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub faculty: BelongsTo<Faculty>,
}
