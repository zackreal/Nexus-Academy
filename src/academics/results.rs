use std::collections::HashMap;

use serde::Serialize;

use super::{CampusRules, RepeatRule};
use crate::models::{ClassEnrollment, ClassSection, EnrollmentStatus, FinalGrade, Term};

/// Rata-rata tertimbang SKS dalam perseratus, dibulatkan. Dipakai untuk IPS dan IPK.
pub fn average(grades: impl IntoIterator<Item = (i32, i32)>) -> Option<u32> {
    let (credits, quality) = grades.into_iter().fold((0, 0), |(credits, quality), (credit, points)| {
        (credits + credit, quality + credit * points)
    });

    (credits > 0).then(|| ((quality + credits / 2) / credits) as u32)
}

/// Semua nilai resmi seorang mahasiswa, dari periode paling lama.
pub struct Record {
    pub grades: Vec<FinalGrade>,
    /// Pasangan mata kuliah dan periode yang sedang ditempuh, tetapi nilainya belum resmi.
    pending: Vec<(i64, i64)>,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Summary {
    /// IPK, `None` bila belum ada nilai.
    pub gpa: Option<u32>,
    pub credits_taken: i32,
    pub credits_passed: i32,
    /// Jumlah bobot dikali SKS, dalam perseratus.
    pub quality: i32,
}

impl Record {
    pub async fn load(student_id: i64) -> laravel::Result<Record> {
        let mut grades = FinalGrade::query()
            .filter(FinalGrade::student_id.eq(student_id))
            .with((FinalGrade::course, FinalGrade::academic_period))
            .get()
            .await?;
        grades.sort_by(|a, b| {
            (a.academic_period.classes_start_on, &a.course.code)
                .cmp(&(b.academic_period.classes_start_on, &b.course.code))
        });

        let pending = ClassEnrollment::query()
            .filter(
                ClassEnrollment::student_id.eq(student_id) & ClassEnrollment::status.eq(EnrollmentStatus::Terdaftar),
            )
            .with(ClassEnrollment::class_section)
            .get()
            .await?
            .iter()
            .map(|row| (row.class_section.course_id, row.class_section.academic_period_id))
            .filter(|(course, period)| {
                !grades
                    .iter()
                    .any(|grade| grade.course_id == *course && grade.academic_period_id == *period)
            })
            .collect();

        Ok(Record { grades, pending })
    }

    /// Satu nilai per mata kuliah, menurut aturan mengulang kampus.
    pub fn effective(&self, rules: &CampusRules) -> HashMap<i64, &FinalGrade> {
        let mut chosen: HashMap<i64, &FinalGrade> = HashMap::new();

        for grade in &self.grades {
            let replaces = match (chosen.get(&grade.course_id), rules.repeat_rule) {
                (Some(current), RepeatRule::Terbaik) => grade.points > current.points,
                _ => true,
            };

            if replaces {
                chosen.insert(grade.course_id, grade);
            }
        }

        chosen
    }

    pub fn summary(&self, rules: &CampusRules) -> Summary {
        let grades: Vec<&FinalGrade> = self.effective(rules).into_values().collect();

        Summary {
            gpa: average(grades.iter().map(|grade| (grade.credits, grade.points))),
            credits_taken: grades.iter().map(|grade| grade.credits).sum(),
            credits_passed: grades
                .iter()
                .filter(|grade| grade.points >= rules.passing_points as i32)
                .map(|grade| grade.credits)
                .sum(),
            quality: grades.iter().map(|grade| grade.credits * grade.points).sum(),
        }
    }

    pub fn period_gpa(&self, period_id: i64) -> Option<u32> {
        average(
            self.grades
                .iter()
                .filter(|grade| grade.academic_period_id == period_id)
                .map(|grade| (grade.credits, grade.points)),
        )
    }

    /// Semester terakhir sebelum `before` yang semua nilainya sudah resmi. Semester antara tidak dihitung.
    pub fn last_complete(&self, before: laravel::time::civil::Date) -> Option<&FinalGrade> {
        self.grades.iter().rfind(|grade| {
            grade.academic_period.classes_start_on < before
                && grade.academic_period.term != Term::Antara
                && !self
                    .pending
                    .iter()
                    .any(|(_, period)| *period == grade.academic_period_id)
        })
    }

    pub fn is_pending(&self, course_id: i64) -> bool {
        self.pending.iter().any(|(course, _)| *course == course_id)
    }

    pub fn pending_classes<'a>(&self, classes: &'a [ClassSection]) -> Vec<&'a ClassSection> {
        classes
            .iter()
            .filter(|class| self.pending.contains(&(class.course_id, class.academic_period_id)))
            .collect()
    }
}
