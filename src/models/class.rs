use laravel::db::Builder;
use laravel::model::{BelongsTo, HasMany, model};
use laravel::prelude::*;
use laravel::time::{Timestamp, civil::Date};
use serde::{Deserialize, Serialize};

use super::{Course, Delivery, Lecturer, StudyProgram};
use crate::academics::timetable::Slot;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Term {
    Ganjil,
    Genap,
    Antara,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum PeriodStatus {
    Persiapan,
    Berjalan,
    Selesai,
}

#[model]
pub struct AcademicPeriod {
    pub id: i64,
    pub start_year: i32,
    pub term: Term,
    pub status: PeriodStatus,
    pub study_plan_starts_on: Date,
    pub study_plan_ends_on: Date,
    pub classes_start_on: Date,
    pub classes_end_on: Date,
    pub grading_starts_on: Date,
    pub grading_ends_on: Date,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl AcademicPeriod {
    pub fn name(&self) -> String {
        let term = match self.term {
            Term::Ganjil => "Ganjil",
            Term::Genap => "Genap",
            Term::Antara => "Antara",
        };

        format!("{term} {}/{}", self.start_year, self.start_year + 1)
    }

    /// Semester ke berapa untuk angkatan tertentu, tanpa memperhitungkan cuti.
    pub fn semester_of(&self, entry_year: i32) -> i32 {
        let half = if self.term == Term::Ganjil { 1 } else { 2 };

        ((self.start_year - entry_year) * 2 + half).max(1)
    }

    pub fn plans_open(&self, today: Date) -> bool {
        self.status != PeriodStatus::Selesai && (self.study_plan_starts_on..=self.study_plan_ends_on).contains(&today)
    }

    pub async fn newest_first() -> laravel::Result<Vec<AcademicPeriod>> {
        AcademicPeriod::query()
            .order_by(AcademicPeriod::classes_start_on.desc())
            .get()
            .await
    }

    /// Periode yang diminta, atau periode terdekat yang sedang disiapkan, atau yang berjalan.
    /// `periods` diurutkan dari yang terbaru.
    pub fn pick(periods: &[AcademicPeriod], wanted: Option<i64>) -> Option<&AcademicPeriod> {
        periods
            .iter()
            .find(|period| Some(period.id) == wanted)
            .or_else(|| periods.iter().rfind(|period| period.status == PeriodStatus::Persiapan))
            .or_else(|| periods.iter().find(|period| period.status == PeriodStatus::Berjalan))
            .or(periods.first())
    }

    pub async fn running() -> laravel::Result<Option<AcademicPeriod>> {
        AcademicPeriod::first_where(AcademicPeriod::status.eq(PeriodStatus::Berjalan)).await
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum RoomKind {
    Kelas,
    Laboratorium,
}

#[model]
pub struct Room {
    pub id: i64,
    pub code: String,
    pub kind: RoomKind,
    pub capacity: i32,
    #[default]
    pub active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum ClassStatus {
    Draf,
    Terbit,
}

#[model]
pub struct ClassSection {
    pub id: i64,
    pub academic_period_id: i64,
    pub study_program_id: i64,
    pub course_id: i64,
    pub section: String,
    pub capacity: i32,
    pub status: ClassStatus,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub course: BelongsTo<Course>,
    #[belongs_to]
    pub study_program: BelongsTo<StudyProgram>,
    #[has_many]
    pub lecturers: HasMany<ClassLecturer>,
    #[has_many]
    pub meetings: HasMany<ClassMeeting>,
}

#[model]
pub struct ClassLecturer {
    pub id: i64,
    pub class_section_id: i64,
    pub lecturer_id: i64,
    pub position: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub lecturer: BelongsTo<Lecturer>,
}

#[model]
pub struct ClassMeeting {
    pub id: i64,
    pub class_section_id: i64,
    pub academic_period_id: i64,
    pub room_id: Option<i64>,
    /// 1 adalah Senin, 6 adalah Sabtu.
    pub day: i32,
    /// Menit sejak tengah malam.
    pub starts_at: i32,
    pub ends_at: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub room: BelongsTo<Option<Room>>,
}

impl ClassSection {
    /// Kode yang dikenal orang, misalnya `IF206-A`. Mata kuliahnya harus sudah dimuat.
    pub fn label(&self) -> String {
        format!("{}-{}", self.course.code, self.section)
    }

    /// Yang masih kurang sebelum kelas boleh diterbitkan. Semua relasinya harus sudah dimuat.
    pub fn gaps(&self) -> Vec<String> {
        let mut gaps = Vec::new();

        if self.lecturers.is_empty() {
            gaps.push("Belum ada dosen.".into());
        }
        for row in self.lecturers.iter().filter(|row| !row.lecturer.active) {
            gaps.push(format!("{} sudah tidak aktif.", row.lecturer.name));
        }
        if self.course.delivery == Delivery::Bimbingan {
            return gaps;
        }
        if self.meetings.is_empty() {
            gaps.push("Belum ada jadwal.".into());
        }
        for meeting in self.meetings.iter() {
            match &*meeting.room {
                None => gaps.push(format!("Belum ada ruang untuk {}.", meeting.slot().label())),
                Some(room) if !room.active => gaps.push(format!("Ruang {} sedang tidak dipakai.", room.code)),
                Some(room) if room.capacity < self.capacity => gaps.push(format!(
                    "Kapasitas kelas {} orang, ruang {} hanya memuat {}.",
                    self.capacity, room.code, room.capacity
                )),
                Some(_) => {}
            }
        }

        gaps
    }

    pub fn loaded() -> Builder<ClassSection> {
        ClassSection::query().with((
            ClassSection::course,
            ClassSection::study_program,
            ClassSection::lecturers
                .query(|rows| rows.order_by(ClassLecturer::position))
                .with(ClassLecturer::lecturer),
            ClassSection::meetings
                .query(|rows| rows.order_by(ClassMeeting::day).order_by(ClassMeeting::starts_at))
                .with(ClassMeeting::room),
        ))
    }
}

impl ClassMeeting {
    pub fn slot(&self) -> Slot {
        Slot {
            day: self.day,
            starts_at: self.starts_at,
            ends_at: self.ends_at,
            room_id: self.room_id,
        }
    }
}
