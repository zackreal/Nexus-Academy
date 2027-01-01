use std::collections::HashMap;

use laravel::db::{self, col};
use laravel::time::civil::Date;
use serde::Serialize;

use super::CampusRules;
use crate::models::{
    AcademicPeriod, AttendanceStatus, ClassEnrollment, ClassSection, ClassSession, ClassStatus, Delivery,
    EnrollmentStatus, PeriodStatus, SheetStatus,
};

/// Jumlah pertemuan seorang mahasiswa di satu kelas menurut status kehadirannya.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize)]
pub struct Tally {
    pub hadir: i32,
    pub izin: i32,
    pub sakit: i32,
    pub alpa: i32,
}

impl Tally {
    pub fn add(&mut self, status: AttendanceStatus, count: i32) {
        *match status {
            AttendanceStatus::Hadir => &mut self.hadir,
            AttendanceStatus::Izin => &mut self.izin,
            AttendanceStatus::Sakit => &mut self.sakit,
            AttendanceStatus::Alpa => &mut self.alpa,
        } += count;
    }

    pub fn recorded(&self) -> i32 {
        self.hadir + self.izin + self.sakit + self.alpa
    }

    /// Kehadiran yang dihitung untuk syarat ujian menurut kebijakan kampus.
    fn counted(&self, rules: &CampusRules) -> i32 {
        if rules.excused_counts {
            self.hadir + self.izin + self.sakit
        } else {
            self.hadir
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Standing {
    Aman,
    /// Paling banyak satu kali lagi tidak hadir.
    Mendekati,
    Kurang,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct Summary {
    #[serde(flatten)]
    pub tally: Tally,
    pub recorded: i32,
    /// Persen hadir dari pertemuan yang tercatat, dibulatkan ke bawah. Kosong bila belum ada catatan.
    pub percent: Option<i32>,
    /// Sisa jatah tidak hadir sampai akhir semester. Negatif berarti batasnya sudah terlewati.
    pub remaining: i32,
    pub standing: Standing,
}

/// Pertemuan satu kelas: yang sudah dicatat, dan yang direncanakan sampai akhir semester.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct Course {
    pub held: i32,
    pub planned: i32,
}

impl Course {
    pub fn new(rules: &CampusRules, period: &AcademicPeriod, held: i32, today: Date) -> Self {
        let over = period.status == PeriodStatus::Selesai || today > period.classes_end_on;

        Self {
            held,
            planned: if over { held } else { held.max(rules.meetings as i32) },
        }
    }

    /// Mahasiswa yang masuk kelas belakangan hanya dinilai dari pertemuan sejak ia tercatat.
    pub fn summary(&self, rules: &CampusRules, tally: Tally) -> Summary {
        let recorded = tally.recorded();
        let counted = tally.counted(rules);
        let total = self.planned - (self.held - recorded);
        let allowed = total * (100 - rules.min_attendance as i32) / 100;
        let remaining = allowed - (recorded - counted);

        Summary {
            tally,
            recorded,
            percent: (recorded > 0).then(|| counted * 100 / recorded),
            remaining,
            standing: if remaining < 0 {
                Standing::Kurang
            } else if remaining <= 1 && self.planned > self.held && recorded > counted {
                Standing::Mendekati
            } else {
                Standing::Aman
            },
        }
    }
}

/// Alasan presensi kelas ini tidak bisa dicatat atau dikoreksi.
pub fn blocked(class: &ClassSection, period: &AcademicPeriod, sheet: SheetStatus, today: Date) -> Option<&'static str> {
    if class.status != ClassStatus::Terbit {
        Some("Kelas ini belum terbit.")
    } else if class.course.delivery == Delivery::Bimbingan {
        Some("Mata kuliah bimbingan tidak memakai presensi pertemuan.")
    } else if period.status == PeriodStatus::Selesai {
        Some("Periode ini sudah selesai, jadi presensinya tidak bisa diubah.")
    } else if period.status == PeriodStatus::Persiapan || today < period.classes_start_on {
        Some("Presensi bisa dicatat setelah perkuliahan dimulai.")
    } else if sheet != SheetStatus::Terbuka {
        Some("Nilai kelas ini sudah dikirim, jadi presensinya ikut terkunci.")
    } else {
        None
    }
}

/// Tanggal pertemuan berikutnya menurut jadwal mingguan. Jadwal kelasnya harus sudah dimuat.
pub fn next_date(class: &ClassSection, period: &AcademicPeriod, last: Option<Date>) -> Option<Date> {
    let mut date = match last {
        Some(last) => last.tomorrow().ok()?,
        None => period.classes_start_on,
    };

    for _ in 0..7 {
        let day = i32::from(date.weekday().to_monday_one_offset());

        if class.meetings.iter().any(|meeting| meeting.day == day) {
            return (date <= period.classes_end_on).then_some(date);
        }
        date = date.tomorrow().ok()?;
    }

    None
}

pub async fn sessions(class_id: i64) -> laravel::Result<Vec<ClassSession>> {
    ClassSession::query()
        .filter(ClassSession::class_section_id.eq(class_id))
        .order_by(ClassSession::number)
        .get()
        .await
}

/// Jumlah pertemuan yang sudah dicatat dan tanggal terakhirnya per kelas.
pub async fn held(classes: Vec<i64>) -> laravel::Result<HashMap<i64, (i32, Date)>> {
    let mut held: HashMap<i64, (i32, Date)> = HashMap::new();

    for session in ClassSession::query()
        .filter(ClassSession::class_section_id.is_in(classes))
        .order_by(ClassSession::number)
        .get()
        .await?
    {
        held.insert(session.class_section_id, (session.number, session.held_on));
    }

    Ok(held)
}

#[derive(db::FromRow)]
struct Counted {
    class_section_id: i64,
    student_id: i64,
    status: AttendanceStatus,
    sessions: i64,
}

/// Rekap setiap peserta sah di kelas yang diminta. Peserta tanpa catatan tetap ada di hasilnya.
pub async fn tallies(classes: Vec<i64>, student: Option<i64>) -> laravel::Result<HashMap<(i64, i64), Tally>> {
    let mut enrolled = ClassEnrollment::query().filter(
        ClassEnrollment::class_section_id.is_in(classes.clone())
            & ClassEnrollment::status.eq(EnrollmentStatus::Terdaftar),
    );
    let mut counted = db::table("attendance_records as r")
        .join("class_sessions as s", col("s.id").eq(col("r.class_session_id")))
        .filter(col("s.class_section_id").is_in(classes));

    if let Some(student) = student {
        enrolled = enrolled.filter(ClassEnrollment::student_id.eq(student));
        counted = counted.filter(col("r.student_id").eq(student));
    }

    let mut tallies: HashMap<(i64, i64), Tally> = enrolled
        .get()
        .await?
        .iter()
        .map(|row| ((row.class_section_id, row.student_id), Tally::default()))
        .collect();
    let rows: Vec<Counted> = counted
        .select((
            "s.class_section_id",
            "r.student_id",
            "r.status",
            col("*").count().alias("sessions"),
        ))
        .group_by(["s.class_section_id", "r.student_id", "r.status"])
        .get()
        .await?;

    for row in rows {
        if let Some(tally) = tallies.get_mut(&(row.class_section_id, row.student_id)) {
            tally.add(row.status, row.sessions as i32);
        }
    }

    Ok(tallies)
}
