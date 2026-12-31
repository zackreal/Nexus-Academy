use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::academics::results::Record;
use crate::access;
use crate::models::{AcademicPeriod, CampusPolicy, ClassEnrollment, ClassSection, EnrollmentStatus, Student, User};

/// KHS dan transkrip sementara mahasiswa yang sedang masuk.
pub async fn show(user: Authenticated<User>) -> laravel::Result<Page> {
    laravel::abort_unless(access::of(user.id).await?.personas().contains(&"mahasiswa"), 403)?;

    let results = match Student::first_where(Student::user_id.eq(user.id)).await? {
        Some(student) => Some(of_student(&student).await?),
        None => None,
    };

    Ok(inertia::render("Results/Show", props! { results => results }))
}

/// Hasil studi per periode. Hanya memuat nilai yang sudah dikunci; kelas lain tampil tanpa nilai.
pub async fn of_student(student: &Student) -> laravel::Result<Value> {
    let rules = CampusPolicy::current().await?.rules;
    let record = Record::load(student.id).await?;
    let effective = record.effective(&rules);
    let enrolled = ClassEnrollment::query()
        .filter(ClassEnrollment::student_id.eq(student.id) & ClassEnrollment::status.eq(EnrollmentStatus::Terdaftar))
        .pluck(ClassEnrollment::class_section_id)
        .await?;
    let classes = ClassSection::query()
        .filter(ClassSection::id.is_in(enrolled))
        .with(ClassSection::course)
        .order_by(ClassSection::id)
        .get()
        .await?;
    let waiting = record.pending_classes(&classes);
    let mut periods: Vec<Value> = Vec::new();

    for period in AcademicPeriod::newest_first().await? {
        let grades: Vec<Value> = record
            .grades
            .iter()
            .filter(|grade| grade.academic_period_id == period.id)
            .map(|grade| {
                json!({
                    "id": grade.id,
                    "course": *grade.course,
                    "credits": grade.credits,
                    "score": grade.score,
                    "letter": grade.letter,
                    "points": grade.points,
                    "counted": effective.get(&grade.course_id).is_some_and(|chosen| chosen.id == grade.id),
                })
            })
            .collect();
        let pending: Vec<Value> = waiting
            .iter()
            .filter(|class| class.academic_period_id == period.id)
            .map(|class| json!(*class.course))
            .collect();

        if !grades.is_empty() || !pending.is_empty() {
            periods.push(json!({
                "semester": period.semester_of(student.entry_year),
                "gpa": record.period_gpa(period.id),
                "grades": grades,
                "pending": pending,
                "period": period,
            }));
        }
    }

    Ok(json!({
        "summary": record.summary(&rules),
        "required_credits": crate::academics::national::BACHELOR_CREDITS,
        "repeat_rule": rules.repeat_rule,
        "periods": periods,
    }))
}
