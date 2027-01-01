use std::collections::HashMap;

use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::academics::CampusRules;
use crate::academics::attendance::{self, Course as Progress, Standing, Tally};
use crate::access;
use crate::models::{
    AcademicPeriod, AttendanceRecord, AttendanceStatus, CampusPolicy, ClassEnrollment, ClassSection, ClassSession,
    Delivery, EnrollmentStatus, Institution, Student, User,
};

#[laravel::query]
pub struct Filters {
    periode: Option<i64>,
}

/// Kehadiran mahasiswa yang sedang masuk, per mata kuliah.
pub async fn show(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    laravel::abort_unless(access::of(user.id).await?.personas().contains(&"mahasiswa"), 403)?;

    let rules = CampusPolicy::current().await?.rules;
    let student = Student::first_where(Student::user_id.eq(user.id)).await?;
    let classes = match &student {
        Some(student) => enrolled(student).await?,
        None => Vec::new(),
    };
    let periods: Vec<AcademicPeriod> = AcademicPeriod::newest_first()
        .await?
        .into_iter()
        .filter(|period| classes.iter().any(|class| class.academic_period_id == period.id))
        .collect();
    let running = AcademicPeriod::running().await?.map(|period| period.id);
    let period = AcademicPeriod::pick(&periods, filters.periode.or(running)).cloned();
    let courses = match (&student, &period) {
        (Some(student), Some(period)) => courses(student, &rules, period, &classes).await?,
        _ => Vec::new(),
    };

    Ok(inertia::render(
        "Attendance/Mine",
        props! {
            courses => courses,
            periods => periods,
            period => period,
            minAttendance => rules.min_attendance,
            excusedCounts => rules.excused_counts,
        },
    ))
}

/// Kelas tatap muka yang KRS-nya sudah disetujui.
async fn enrolled(student: &Student) -> laravel::Result<Vec<ClassSection>> {
    let ids = ClassEnrollment::query()
        .filter(ClassEnrollment::student_id.eq(student.id) & ClassEnrollment::status.eq(EnrollmentStatus::Terdaftar))
        .pluck(ClassEnrollment::class_section_id)
        .await?;

    Ok(ClassSection::loaded()
        .filter(ClassSection::id.is_in(ids))
        .order_by(ClassSection::id)
        .get()
        .await?
        .into_iter()
        .filter(|class| class.course.delivery == Delivery::Kuliah)
        .collect())
}

async fn courses(
    student: &Student,
    rules: &CampusRules,
    period: &AcademicPeriod,
    classes: &[ClassSection],
) -> laravel::Result<Vec<Value>> {
    let today = Institution::today().await?;
    let mut courses = Vec::new();

    for class in classes.iter().filter(|class| class.academic_period_id == period.id) {
        let sessions = attendance::sessions(class.id).await?;
        let marks: HashMap<i64, AttendanceStatus> = AttendanceRecord::query()
            .filter(
                AttendanceRecord::student_id.eq(student.id)
                    & AttendanceRecord::class_session_id
                        .is_in(sessions.iter().map(|session| session.id).collect::<Vec<_>>()),
            )
            .get()
            .await?
            .iter()
            .map(|record| (record.class_session_id, record.status))
            .collect();
        let mut tally = Tally::default();
        marks.values().for_each(|status| tally.add(*status, 1));
        let progress = Progress::new(rules, period, sessions.len() as i32, today);

        courses.push(json!({
            "section": class,
            "summary": progress.summary(rules, tally),
            "progress": progress,
            "sessions": sessions.iter().map(|session: &ClassSession| json!({
                "number": session.number,
                "held_on": session.held_on,
                "topic": session.topic,
                "status": marks.get(&session.id),
            })).collect::<Vec<_>>(),
        }));
    }

    Ok(courses)
}

/// Mata kuliah di periode berjalan yang kehadirannya mendekati atau melewati batas.
pub async fn at_risk(student: &Student) -> laravel::Result<(usize, usize)> {
    let Some(period) = AcademicPeriod::running().await? else {
        return Ok((0, 0));
    };
    let rules = CampusPolicy::current().await?.rules;
    let today = Institution::today().await?;
    let ids: Vec<i64> = enrolled(student)
        .await?
        .iter()
        .filter(|class| class.academic_period_id == period.id)
        .map(|class| class.id)
        .collect();
    let held = attendance::held(ids.clone()).await?;
    let standings: Vec<Standing> = attendance::tallies(ids, Some(student.id))
        .await?
        .iter()
        .map(|((class, _), tally)| {
            let held = held.get(class).map_or(0, |(count, _)| *count);

            Progress::new(&rules, &period, held, today)
                .summary(&rules, *tally)
                .standing
        })
        .collect();
    let count = |wanted| standings.iter().filter(|standing| **standing == wanted).count();

    Ok((count(Standing::Mendekati), count(Standing::Kurang)))
}
