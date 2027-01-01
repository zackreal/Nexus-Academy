use std::collections::{HashMap, HashSet};

use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, row, update};
use laravel::prelude::*;
use laravel::time::civil::Date;
use laravel::validation::invalid;
use serde::Serialize;
use serde_json::json;

use super::grade_sheets::title;
use crate::academics::attendance::{self, Course as Progress, Standing, Summary, Tally};
use crate::academics::grading::{self, participants, teaching_position};
use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{
    AcademicPeriod, AttendanceCorrection, AttendanceRecord, AttendanceStatus, CampusPolicy, ClassLecturer,
    ClassSection, ClassSession, ClassStatus, Course, Delivery, Institution, Lecturer, SheetStatus, Student,
    StudyProgram, User,
};

#[laravel::query]
#[derive(Serialize)]
pub struct Filters {
    periode: Option<i64>,
    prodi: Option<i64>,
}

/// Kelas yang diampu dosen yang sedang masuk, beserta pertemuan yang sudah dicatat.
pub async fn index(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    laravel::abort_unless(access::of(user.id).await?.personas().contains(&"dosen"), 403)?;

    let lecturer = Lecturer::of_user(user.id).await?.map_or(0, |lecturer| lecturer.id);
    let taught = ClassLecturer::query()
        .filter(ClassLecturer::lecturer_id.eq(lecturer))
        .pluck(ClassLecturer::class_section_id)
        .await?;

    list(filters, None, Some(taught)).await
}

/// Rekap kelas di program studi yang boleh dilihat pengguna.
pub async fn report(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    let access = access::of(user.id).await?;
    access.authorize(Permission::ViewClasses)?;

    list(filters, Some(access.program_ids(Permission::ViewClasses).await?), None).await
}

async fn list(filters: Filters, programs: Option<Vec<i64>>, taught: Option<Vec<i64>>) -> laravel::Result<Page> {
    let rules = CampusPolicy::current().await?.rules;
    let today = Institution::today().await?;
    let periods = AcademicPeriod::newest_first().await?;
    let running = AcademicPeriod::running().await?.map(|period| period.id);
    let period = AcademicPeriod::pick(&periods, filters.periode.or(running)).cloned();
    let reporting = programs.is_some();
    let mut query = ClassSection::loaded().filter(
        ClassSection::academic_period_id.eq(period.as_ref().map_or(0, |period| period.id))
            & ClassSection::status.eq(ClassStatus::Terbit)
            & ClassSection::course_id.is_in(
                Course::query()
                    .filter(Course::delivery.eq(Delivery::Kuliah))
                    .select_column(Course::id),
            ),
    );

    if let Some(programs) = &programs {
        query = query.filter(ClassSection::study_program_id.is_in(programs.clone()));
    }
    if let Some(taught) = taught {
        query = query.filter(ClassSection::id.is_in(taught));
    }
    if let Some(program) = filters.prodi {
        query = query.filter(ClassSection::study_program_id.eq(program));
    }

    let classes = query
        .order_by(ClassSection::course_id)
        .order_by(ClassSection::section)
        .get()
        .await?;
    let ids: Vec<i64> = classes.iter().map(|class| class.id).collect();
    let held = attendance::held(ids.clone()).await?;
    let mut by_class: HashMap<i64, Vec<Tally>> = HashMap::new();

    for ((class, _), tally) in attendance::tallies(ids, None).await? {
        by_class.entry(class).or_default().push(tally);
    }

    let mut rows = Vec::new();
    if let Some(period) = &period {
        for class in &classes {
            let (count, last) = held.get(&class.id).copied().unzip();
            let progress = Progress::new(&rules, period, count.unwrap_or(0), today);
            let tallies = by_class.remove(&class.id).unwrap_or_default();
            let short = tallies
                .iter()
                .filter(|tally| progress.summary(&rules, **tally).standing == Standing::Kurang)
                .count();

            rows.push(json!({
                "id": class.id,
                "section": class,
                "students": tallies.len(),
                "held": progress.held,
                "last": last,
                "short": short,
            }));
        }
    }

    Ok(inertia::render(
        "Attendance/Index",
        props! {
            rows => rows,
            reporting => reporting,
            meetings => rules.meetings,
            minAttendance => rules.min_attendance,
            programs => match programs {
                Some(ids) => StudyProgram::query().filter(StudyProgram::id.is_in(ids)).order_by(StudyProgram::code).get().await?,
                None => Vec::new(),
            },
            filters => filters,
            periods => periods,
            period => period,
        },
    ))
}

#[derive(Serialize)]
struct Row {
    student_id: i64,
    nim: String,
    name: String,
    /// Menurut urutan pertemuan. Kosong bila belum menjadi peserta saat itu.
    marks: Vec<Option<AttendanceStatus>>,
    summary: Summary,
}

pub async fn show(user: Authenticated<User>, class_section: ClassSection) -> laravel::Result<Page> {
    let teaches = teaching_position(user.id, class_section.id).await?.is_some();
    let reports = access::of(user.id)
        .await?
        .program_ids(Permission::ViewClasses)
        .await?
        .contains(&class_section.study_program_id);
    laravel::abort_unless(teaches || reports, 404)?;

    let class = super::class_sections::reload(class_section.id).await?;
    laravel::abort_unless(
        class.status == ClassStatus::Terbit && class.course.delivery == Delivery::Kuliah,
        404,
    )?;

    let rules = CampusPolicy::current().await?.rules;
    let today = Institution::today().await?;
    let period = AcademicPeriod::find_or_fail(class.academic_period_id).await?;
    let sheet = sheet_status(class.id).await?;
    let sessions = attendance::sessions(class.id).await?;
    let marks = marks(&sessions).await?;
    let progress = Progress::new(&rules, &period, sessions.len() as i32, today);
    let rows: Vec<Row> = participants(class.id)
        .await?
        .iter()
        .map(|row| {
            let marks: Vec<Option<AttendanceStatus>> = sessions
                .iter()
                .map(|session| marks.get(&(session.id, row.student_id)).copied())
                .collect();
            let mut tally = Tally::default();
            marks.iter().flatten().for_each(|status| tally.add(*status, 1));

            Row {
                student_id: row.student_id,
                nim: row.student.nim.clone(),
                name: row.student.name.clone(),
                summary: progress.summary(&rules, tally),
                marks,
            }
        })
        .collect();
    let corrections = AttendanceCorrection::query()
        .filter(AttendanceCorrection::class_section_id.eq(class.id))
        .with(AttendanceCorrection::student)
        .order_by(AttendanceCorrection::id.desc())
        .get()
        .await?;
    let people: Vec<u64> = corrections
        .iter()
        .map(|row| row.corrected_by)
        .chain(sessions.iter().map(|session| session.recorded_by))
        .collect();
    let names: HashMap<u64, String> = User::query()
        .filter(User::id.is_in(people))
        .get()
        .await?
        .into_iter()
        .map(|user| (user.id, user.name))
        .collect();
    let blocked = attendance::blocked(&class, &period, sheet, today);
    let scheduled = attendance::next_date(&class, &period, sessions.last().map(|session| session.held_on));
    let latest = today.min(period.classes_end_on);

    Ok(inertia::render(
        "Attendance/Show",
        props! {
            next => (sessions.len() < rules.meetings as usize).then(|| json!({
                "number": sessions.len() + 1,
                "held_on": scheduled.map_or(latest, |date| date.min(latest)),
                "due": scheduled.is_some_and(|date| date <= today),
            })),
            earliest => period.classes_start_on,
            latest => latest,
            sessions => sessions,
            rows => rows,
            corrections => corrections,
            names => names,
            progress => progress,
            minAttendance => rules.min_attendance,
            excusedCounts => rules.excused_counts,
            canRecord => teaches && blocked.is_none(),
            blocked => blocked,
            teaches => teaches,
            section => class,
            period => period,
        },
    ))
}

async fn marks(sessions: &[ClassSession]) -> laravel::Result<HashMap<(i64, i64), AttendanceStatus>> {
    Ok(AttendanceRecord::query()
        .filter(AttendanceRecord::class_session_id.is_in(sessions.iter().map(|session| session.id).collect::<Vec<_>>()))
        .get()
        .await?
        .iter()
        .map(|record| ((record.class_session_id, record.student_id), record.status))
        .collect())
}

#[laravel::input]
pub struct Mark {
    student_id: i64,
    status: AttendanceStatus,
}

#[laravel::input]
#[validate(authenticated)]
pub struct NewSession {
    /// Nomor yang dilihat dosen, supaya dua dosen tidak mencatat pertemuan yang sama dua kali.
    number: i32,
    #[validate(label = "tanggal")]
    held_on: Date,
    #[validate(required, min_length(3), max_length(200), label = "materi")]
    topic: String,
    #[validate(required, max_items(1000), label = "kehadiran")]
    records: Vec<Mark>,
}

pub async fn store(
    user: Authenticated<User>,
    class_section: ClassSection,
    form: Valid<NewSession>,
) -> laravel::Result<Redirect> {
    laravel::abort_unless(teaching_position(user.id, class_section.id).await?.is_some(), 404)?;

    db::transaction(async |_| {
        let period = open(&class_section).await?;
        let sessions = attendance::sessions(class_section.id).await?;
        let meetings = CampusPolicy::current().await?.rules.meetings as i32;

        if form.number != sessions.len() as i32 + 1 {
            invalid!(session => "Pertemuan kelas ini baru saja dicatat atau dihapus orang lain. Isi terbarunya tampil di bawah.");
        }
        if form.number > meetings {
            invalid!(session => format!("Kebijakan kampus menetapkan {meetings} pertemuan, dan semuanya sudah dicatat."));
        }
        ensure_date(&period, &sessions, form.number, form.held_on).await?;

        let expected: HashSet<i64> = participants(class_section.id).await?.iter().map(|row| row.student_id).collect();
        let sent: HashSet<i64> = form.records.iter().map(|mark| mark.student_id).collect();
        if expected.is_empty() {
            invalid!(records => "Belum ada peserta di kelas ini.");
        }
        if sent != expected || sent.len() != form.records.len() {
            invalid!(records => "Daftar peserta kelas baru saja berubah. Muat ulang halaman, lalu tandai lagi.");
        }

        let session = create!(ClassSession {
            class_section_id: class_section.id,
            number: form.number,
            held_on: form.held_on,
            topic: &form.topic,
            recorded_by: user.id,
        })
        .await?;
        AttendanceRecord::insert(form.records.iter().map(|mark| {
            row!(AttendanceRecord {
                class_session_id: session.id,
                student_id: mark.student_id,
                status: mark.status
            })
        }))
        .await?;

        let mut tally = Tally::default();
        form.records.iter().for_each(|mark| tally.add(mark.status, 1));

        Entry::new(&user, "presensi.catat", "presensi", class_section.id, title(&class_section).await?)
            .change(json!(null), summary(&session, json!(tally)))
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", format!("Presensi pertemuan {} tersimpan.", form.number))?;

    Ok(Redirect::back())
}

#[laravel::input]
pub struct Change {
    student_id: i64,
    /// Status yang dilihat dosen sebelum mengubah.
    before: Option<AttendanceStatus>,
    status: AttendanceStatus,
}

#[laravel::input]
#[validate(authenticated)]
pub struct Correction {
    #[validate(label = "tanggal")]
    held_on: Date,
    #[validate(required, min_length(3), max_length(200), label = "materi")]
    topic: String,
    #[validate(max_items(1000), label = "kehadiran")]
    records: Vec<Change>,
    #[validate(required, min_length(10), max_length(500), label = "alasan koreksi")]
    reason: String,
}

pub async fn update(
    user: Authenticated<User>,
    class_section: ClassSection,
    class_session: ClassSession,
    form: Valid<Correction>,
) -> laravel::Result<Redirect> {
    authorize(&user, &class_section, &class_session).await?;

    db::transaction(async |_| {
        let period = open(&class_section).await?;
        let sessions = attendance::sessions(class_section.id).await?;
        let mut session = ClassSession::find_or_fail(class_session.id).await?;
        let current = marks(std::slice::from_ref(&session)).await?;
        let students: HashMap<i64, String> = participants(class_section.id)
            .await?
            .iter()
            .map(|row| (row.student_id, row.student.nim.clone()))
            .collect();
        let mut seen = HashSet::new();

        ensure_date(&period, &sessions, session.number, form.held_on).await?;
        for change in &form.records {
            if !students.contains_key(&change.student_id) || !seen.insert(change.student_id) {
                invalid!(records => "Daftar peserta kelas baru saja berubah. Muat ulang halaman, lalu ulangi koreksinya.");
            }
            if current.get(&(session.id, change.student_id)).copied() != change.before {
                invalid!(records => "Presensi ini baru saja dikoreksi orang lain. Isi terbarunya tampil di bawah, ulangi koreksi Anda bila masih perlu.");
            }
        }

        let changes: Vec<&Change> = form.records.iter().filter(|change| change.before != Some(change.status)).collect();
        if changes.is_empty() && session.held_on == form.held_on && session.topic == form.topic {
            invalid!(records => "Belum ada yang berubah.");
        }

        let statuses = |pick: fn(&Change) -> Option<AttendanceStatus>| {
            json!(changes.iter().map(|change| (students[&change.student_id].as_str(), pick(change))).collect::<HashMap<_, _>>())
        };
        let before = summary(&session, statuses(|change| change.before));

        update!(session {
            held_on: form.held_on,
            topic: &form.topic
        })
        .await?;
        if !changes.is_empty() {
            AttendanceRecord::upsert(
                changes.iter().map(|change| {
                    row!(AttendanceRecord {
                        class_session_id: session.id,
                        student_id: change.student_id,
                        status: change.status
                    })
                }),
                [AttendanceRecord::class_session_id, AttendanceRecord::student_id],
                [AttendanceRecord::status],
            )
            .await?;
            AttendanceCorrection::insert(changes.iter().map(|change| {
                row!(AttendanceCorrection {
                    class_section_id: class_section.id,
                    session_number: session.number,
                    student_id: change.student_id,
                    before: change.before,
                    after: change.status,
                    reason: &form.reason,
                    corrected_by: user.id,
                })
            }))
            .await?;
        }

        let after = summary(&session, statuses(|change| Some(change.status)));
        Entry::new(&user, "presensi.koreksi", "presensi", class_section.id, title(&class_section).await?)
            .change(before, after)
            .because(&form.reason)
            .record()
            .await
    })
    .await?;

    inertia::flash(
        "toast",
        format!("Koreksi pertemuan {} tersimpan.", class_session.number),
    )?;

    Ok(Redirect::back())
}

#[laravel::input]
#[validate(authenticated)]
pub struct Removal {
    #[validate(required, min_length(10), max_length(500), label = "alasan")]
    reason: String,
}

/// Hanya pertemuan terakhir yang bisa dihapus, supaya nomor pertemuan tidak pernah berlubang.
pub async fn destroy(
    user: Authenticated<User>,
    class_section: ClassSection,
    class_session: ClassSession,
    form: Valid<Removal>,
) -> laravel::Result<Redirect> {
    authorize(&user, &class_section, &class_session).await?;

    db::transaction(async |_| {
        open(&class_section).await?;
        let sessions = attendance::sessions(class_section.id).await?;

        if sessions.last().is_none_or(|last| last.id != class_session.id) {
            invalid!(reason => "Hanya pertemuan terakhir yang bisa dihapus.");
        }

        let statuses: HashMap<String, AttendanceStatus> = {
            let marks = marks(std::slice::from_ref(&class_session)).await?;
            let ids: Vec<i64> = marks.keys().map(|(_, student)| *student).collect();

            Student::query()
                .filter(Student::id.is_in(ids))
                .get()
                .await?
                .into_iter()
                .map(|student| (student.nim, marks[&(class_session.id, student.id)]))
                .collect()
        };
        let before = summary(&class_session, json!(statuses));
        ClassSession::find_or_fail(class_session.id).await?.delete().await?;

        Entry::new(
            &user,
            "presensi.hapus",
            "presensi",
            class_section.id,
            title(&class_section).await?,
        )
        .change(before, json!(null))
        .because(&form.reason)
        .record()
        .await
    })
    .await?;

    inertia::flash("toast", format!("Pertemuan {} dihapus.", class_session.number))?;

    Ok(Redirect::back())
}

async fn authorize(user: &User, class: &ClassSection, session: &ClassSession) -> laravel::Result<()> {
    let teaches = teaching_position(user.id, class.id).await?.is_some();

    laravel::abort_unless(teaches && session.class_section_id == class.id, 404)
}

/// Mengunci kelas dan memastikan presensinya masih boleh diubah.
async fn open(class: &ClassSection) -> laravel::Result<AcademicPeriod> {
    ClassSection::query()
        .filter(ClassSection::id.eq(class.id))
        .lock_for_no_key_update()
        .first_or_fail()
        .await?;

    let class = super::class_sections::reload(class.id).await?;
    let period = AcademicPeriod::find_or_fail(class.academic_period_id).await?;
    let sheet = sheet_status(class.id).await?;

    if let Some(reason) = attendance::blocked(&class, &period, sheet, Institution::today().await?) {
        invalid!(session => reason);
    }

    Ok(period)
}

async fn sheet_status(class_id: i64) -> laravel::Result<SheetStatus> {
    Ok(grading::sheet(class_id)
        .await?
        .map_or(SheetStatus::Terbuka, |sheet| sheet.status))
}

/// Tanggal pertemuan harus di masa kuliah, tidak di masa depan, dan berurutan dengan pertemuan di sekitarnya.
async fn ensure_date(
    period: &AcademicPeriod,
    sessions: &[ClassSession],
    number: i32,
    held_on: Date,
) -> laravel::Result<()> {
    if held_on > Institution::today().await? {
        invalid!(held_on => "Tanggalnya belum lewat. Presensi dicatat setelah pertemuan berlangsung.");
    }
    if !(period.classes_start_on..=period.classes_end_on).contains(&held_on) {
        invalid!(held_on => format!(
            "Masa kuliah {} sampai {}.",
            period.classes_start_on.strftime("%d-%m-%Y"),
            period.classes_end_on.strftime("%d-%m-%Y")
        ));
    }
    // Yang disebut pertemuan terdekat yang dilanggar...
    if let Some(earlier) = sessions
        .iter()
        .rfind(|session| session.number < number && session.held_on > held_on)
    {
        invalid!(held_on => format!("Pertemuan {} berlangsung {}. Tanggalnya tidak boleh lebih awal.", earlier.number, earlier.held_on.strftime("%d-%m-%Y")));
    }
    if let Some(later) = sessions
        .iter()
        .find(|session| session.number > number && session.held_on < held_on)
    {
        invalid!(held_on => format!("Pertemuan {} berlangsung {}. Tanggalnya tidak boleh lebih akhir.", later.number, later.held_on.strftime("%d-%m-%Y")));
    }

    Ok(())
}

fn summary(session: &ClassSession, statuses: serde_json::Value) -> serde_json::Value {
    json!({
        "pertemuan": session.number,
        "tanggal": session.held_on,
        "materi": session.topic,
        "kehadiran": statuses,
    })
}
