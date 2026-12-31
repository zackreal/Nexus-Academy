use std::collections::HashMap;

use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use super::curricula::courses;
use crate::access;
use crate::models::{AcademicPeriod, ClassSection, ClassStatus, Curriculum, Student, Term, User};

#[laravel::query]
pub struct Filters {
    periode: Option<i64>,
}

/// Kelas terbit yang ada di kurikulum mahasiswa yang sedang masuk.
pub async fn index(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    laravel::abort_unless(access::of(user.id).await?.personas().contains(&"mahasiswa"), 403)?;

    let student = Student::first_where(Student::user_id.eq(user.id)).await?;

    let periods = AcademicPeriod::newest_first().await?;
    let period = AcademicPeriod::pick(&periods, filters.periode);
    let curriculum = match &student {
        Some(student) => Curriculum::of_student(student).await?,
        None => None,
    };
    let courses = match &curriculum {
        Some(curriculum) => courses(curriculum.id).await?,
        None => Vec::new(),
    };
    let semesters: HashMap<i64, i32> = courses.iter().map(|row| (row.course_id, row.semester)).collect();
    let classes = ClassSection::loaded()
        .filter(
            ClassSection::academic_period_id.eq(period.map_or(0, |period| period.id))
                & ClassSection::study_program_id
                    .eq(curriculum.as_ref().map_or(0, |curriculum| curriculum.study_program_id))
                & ClassSection::status.eq(ClassStatus::Terbit)
                & ClassSection::course_id.is_in(semesters.keys().copied().collect::<Vec<_>>()),
        )
        .order_by(ClassSection::course_id)
        .order_by(ClassSection::section)
        .get()
        .await?;

    Ok(inertia::render(
        "Offerings/Index",
        props! {
            classes => classes,
            semesters => semesters,
            periodId => period.map(|period| period.id),
            // Semester menurut angkatan, tanpa memperhitungkan cuti...
            suggestedSemester => period.zip(student.as_ref()).map(|(period, student)| {
                (period.start_year - student.entry_year) * 2 + if period.term == Term::Ganjil { 1 } else { 2 }
            }),
            hasCurriculum => curriculum.is_some(),
            periods => periods,
        },
    ))
}
