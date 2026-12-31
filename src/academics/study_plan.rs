use std::collections::HashMap;

use serde::Serialize;

use super::results::Record;
use super::{CampusRules, credit_limit, national};
use crate::models::{
    AcademicPeriod, CampusPolicy, ClassSection, ClassStatus, CoursePrerequisite, Curriculum, CurriculumCourse, Student,
    Term,
};

#[derive(Debug, Serialize)]
pub struct CreditLimit {
    pub credits: u32,
    pub semester: i32,
    /// IPS yang menjadi dasarnya, kosong bila batasnya berasal dari aturan nasional.
    pub gpa: Option<u32>,
    pub period: Option<String>,
}

/// Semua yang dibutuhkan untuk memeriksa pilihan kelas seorang mahasiswa.
pub struct Planner {
    pub rules: CampusRules,
    pub record: Record,
    pub limit: CreditLimit,
    pub courses: Vec<CurriculumCourse>,
    program_id: i64,
    period_id: i64,
    prerequisites: HashMap<i64, Vec<i64>>,
}

impl Planner {
    /// `None` bila angkatan mahasiswa belum punya kurikulum yang berlaku.
    pub async fn load(student: &Student, period: &AcademicPeriod) -> laravel::Result<Option<Planner>> {
        let Some(curriculum) = Curriculum::of_student(student).await? else {
            return Ok(None);
        };
        let courses = CurriculumCourse::query()
            .filter(CurriculumCourse::curriculum_id.eq(curriculum.id))
            .with(CurriculumCourse::course)
            .get()
            .await?;
        let course_of: HashMap<i64, i64> = courses.iter().map(|row| (row.id, row.course_id)).collect();
        let mut prerequisites: HashMap<i64, Vec<i64>> = HashMap::new();

        for row in CoursePrerequisite::query()
            .filter(CoursePrerequisite::curriculum_id.eq(curriculum.id))
            .get()
            .await?
        {
            prerequisites
                .entry(course_of[&row.curriculum_course_id])
                .or_default()
                .push(course_of[&row.prerequisite_id]);
        }

        let rules = CampusPolicy::current().await?.rules;
        let record = Record::load(student.id).await?;

        Ok(Some(Planner {
            limit: limit(&rules, &record, student, period),
            program_id: curriculum.study_program_id,
            period_id: period.id,
            rules,
            record,
            courses,
            prerequisites,
        }))
    }

    /// Kelas terbit yang ada di kurikulum mahasiswa.
    pub async fn offered(&self) -> laravel::Result<Vec<ClassSection>> {
        let courses: Vec<i64> = self.courses.iter().map(|row| row.course_id).collect();

        ClassSection::loaded()
            .filter(
                ClassSection::academic_period_id.eq(self.period_id)
                    & ClassSection::study_program_id.eq(self.program_id)
                    & ClassSection::status.eq(ClassStatus::Terbit)
                    & ClassSection::course_id.is_in(courses),
            )
            .order_by(ClassSection::course_id)
            .order_by(ClassSection::section)
            .get()
            .await
    }

    /// Alasan sebuah mata kuliah tidak bisa diambil, apa pun pilihan lainnya.
    pub fn obstacle(&self, course_id: i64) -> Option<String> {
        let passing = self.rules.passing_points as i32;
        let grades = self.record.effective(&self.rules);

        if let Some(grade) = grades.get(&course_id)
            && grade.points >= passing
            && !self.rules.retake_passed
        {
            return Some(format!("Sudah lulus dengan nilai {}.", grade.letter));
        }

        let missing: Vec<String> = self
            .prerequisites
            .get(&course_id)
            .into_iter()
            .flatten()
            .filter(|id| grades.get(id).is_none_or(|grade| grade.points < passing))
            .map(|id| {
                let name = self
                    .courses
                    .iter()
                    .find(|row| row.course_id == *id)
                    .map_or("", |row| row.course.name.as_str());

                match grades.get(id) {
                    _ if self.record.is_pending(*id) => format!("{name} (nilainya belum keluar)"),
                    Some(grade) => format!("{name} (nilai {})", grade.letter),
                    None => name.to_owned(),
                }
            })
            .collect();

        (!missing.is_empty()).then(|| format!("Prasyarat belum lulus: {}.", missing.join(", ")))
    }

    /// Semua pelanggaran untuk satu susunan kelas, tidak termasuk kursi dan biaya.
    pub fn violations(&self, chosen: &[&ClassSection]) -> Vec<String> {
        let mut found = Vec::new();

        for (index, class) in chosen.iter().enumerate() {
            if let Some(obstacle) = self.obstacle(class.course_id) {
                found.push(format!("{}: {obstacle}", class.course.name));
            }
            for other in &chosen[..index] {
                if other.course_id == class.course_id {
                    found.push(format!("{} dipilih dua kali.", class.course.name));
                } else if let Some(slot) = clash(class, other) {
                    found.push(format!(
                        "{} bentrok dengan {} pada {slot}.",
                        class.course.name, other.course.name
                    ));
                }
            }
        }

        let credits = credits(chosen);

        if credits > self.limit.credits as i32 {
            found.push(format!(
                "Total {credits} SKS melewati batas {} SKS.",
                self.limit.credits
            ));
        }

        found
    }
}

pub fn credits(classes: &[&ClassSection]) -> i32 {
    classes.iter().map(|class| class.course.credits).sum()
}

/// Waktu pertemuan pertama yang bertumpuk antara dua kelas.
pub fn clash(class: &ClassSection, other: &ClassSection) -> Option<String> {
    class.meetings.iter().find_map(|meeting| {
        other
            .meetings
            .iter()
            .find(|taken| meeting.slot().overlaps(&taken.slot()))
            .map(|taken| taken.slot().label())
    })
}

fn limit(rules: &CampusRules, record: &Record, student: &Student, period: &AcademicPeriod) -> CreditLimit {
    let semester = period.semester_of(student.entry_year);

    if period.term == Term::Antara {
        return CreditLimit {
            credits: national::SHORT_TERM_CREDITS,
            semester,
            gpa: None,
            period: None,
        };
    }

    let last = record
        .last_complete(period.classes_start_on)
        .filter(|_| semester > 2)
        .map(|grade| {
            (
                record.period_gpa(grade.academic_period_id),
                grade.academic_period.name(),
            )
        });
    let gpa = last.as_ref().and_then(|(gpa, _)| *gpa);

    CreditLimit {
        credits: credit_limit(rules, semester as u32, gpa),
        semester,
        gpa,
        period: last.map(|(_, name)| name),
    }
}
