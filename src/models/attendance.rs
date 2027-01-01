use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::time::{Timestamp, civil::Date};
use serde::{Deserialize, Serialize};

use super::Student;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum AttendanceStatus {
    Hadir,
    Izin,
    Sakit,
    Alpa,
}

/// Satu pertemuan kuliah yang sudah berlangsung dan dicatat presensinya.
#[model]
pub struct ClassSession {
    pub id: i64,
    pub class_section_id: i64,
    pub number: i32,
    pub held_on: Date,
    pub topic: String,
    pub recorded_by: u64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct AttendanceRecord {
    pub id: i64,
    pub class_session_id: i64,
    pub student_id: i64,
    pub status: AttendanceStatus,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

/// Riwayat koreksi presensi. Tidak bisa diubah atau dihapus.
#[model]
pub struct AttendanceCorrection {
    pub id: i64,
    pub class_section_id: i64,
    pub session_number: i32,
    pub student_id: i64,
    /// Kosong bila mahasiswa belum tercatat di pertemuan itu, misalnya karena baru masuk kelas.
    pub before: Option<AttendanceStatus>,
    pub after: AttendanceStatus,
    pub reason: String,
    pub corrected_by: u64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub student: BelongsTo<Student>,
}
