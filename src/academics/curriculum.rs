use std::collections::HashMap;

use super::national;
use crate::models::{CourseKind, CoursePrerequisite, Curriculum, CurriculumCourse};

/// Mata kuliah yang wajib dimuat kurikulum diploma dan sarjana: agama, Pancasila, kewarganegaraan, bahasa Indonesia
/// (UU 12/2012 pasal 35).
const NATIONAL_COURSES: usize = 4;

/// Jumlah semester kurikulum menurut jenjang.
pub fn semesters(degree: &str) -> i32 {
    match degree {
        "D3" => 6,
        "S2" => 4,
        "S3" => 6,
        _ => 8,
    }
}

#[derive(Debug, Default, PartialEq, serde::Serialize)]
pub struct Review {
    pub required_credits: i32,
    /// Harus dibereskan sebelum kurikulum diterbitkan.
    pub problems: Vec<String>,
    /// Perlu diperiksa, tetapi tidak menghalangi penerbitan.
    pub notes: Vec<String>,
}

/// `courses` harus sudah memuat mata kuliahnya.
pub fn review(curriculum: &Curriculum, degree: &str, courses: &[CurriculumCourse]) -> Review {
    let credits = |kind: fn(CourseKind) -> bool| -> i32 {
        courses
            .iter()
            .filter(|row| kind(row.kind))
            .map(|row| row.course.credits)
            .sum()
    };
    let required = credits(|kind| kind != CourseKind::Pilihan);
    let offered = credits(|kind| kind == CourseKind::Pilihan);
    let mut review = Review {
        required_credits: required,
        ..Review::default()
    };

    if courses.is_empty() {
        review.problems.push("Belum ada mata kuliah.".into());

        return review;
    }
    if offered < curriculum.elective_credits {
        review.problems.push(format!(
            "Mahasiswa wajib mengambil {} SKS pilihan, tetapi yang tersedia baru {offered} SKS.",
            curriculum.elective_credits
        ));
    }
    if matches!(degree, "S1" | "D4") {
        let total = required + curriculum.elective_credits;

        if total < national::BACHELOR_CREDITS as i32 {
            review.problems.push(format!(
                "Total beban baru {total} SKS. Program sarjana minimal {} SKS.",
                national::BACHELOR_CREDITS
            ));
        }
    }

    let mut load: HashMap<i32, i32> = HashMap::new();
    for row in courses.iter().filter(|row| row.kind != CourseKind::Pilihan) {
        *load.entry(row.semester).or_default() += row.course.credits;
    }
    let mut load: Vec<_> = load.into_iter().collect();
    load.sort_unstable();
    for (semester, credits) in load {
        let ceiling = national::credit_ceiling(semester as u32) as i32;

        if credits > ceiling {
            review.problems.push(format!(
                "Semester {semester} berisi {credits} SKS wajib, melewati batas nasional {ceiling} SKS."
            ));
        }
    }

    let national_courses = courses
        .iter()
        .filter(|row| row.kind == CourseKind::WajibNasional)
        .count();
    if !matches!(degree, "S2" | "S3") && national_courses < NATIONAL_COURSES {
        review.notes.push(format!(
            "Baru {national_courses} mata kuliah bertanda wajib nasional. Pastikan agama, Pancasila, kewarganegaraan, dan bahasa Indonesia sudah tercakup."
        ));
    }

    review
}

/// Prasyarat harus ditempuh di semester yang lebih awal, sehingga rantai prasyarat tidak pernah berputar.
/// Mengembalikan pesan bila penempatan `semester` melanggar aturan itu.
pub fn placement_problem(
    own_id: Option<i64>,
    semester: i32,
    prerequisites: &[i64],
    courses: &[CurriculumCourse],
    links: &[CoursePrerequisite],
) -> Option<String> {
    let find = |id: i64| courses.iter().find(|row| row.id == id);

    for id in prerequisites {
        let Some(row) = find(*id) else {
            return Some("Prasyarat harus berasal dari kurikulum yang sama.".into());
        };
        if Some(row.id) == own_id {
            return Some("Mata kuliah tidak bisa menjadi prasyarat dirinya sendiri.".into());
        }
        if row.semester >= semester {
            return Some(format!(
                "{} ada di semester {}. Prasyarat harus di semester yang lebih awal.",
                row.course.name, row.semester
            ));
        }
    }

    links
        .iter()
        .filter(|link| Some(link.prerequisite_id) == own_id)
        .filter_map(|link| find(link.curriculum_course_id))
        .find(|row| row.semester <= semester)
        .map(|row| {
            format!(
                "Mata kuliah ini prasyarat {} di semester {}, jadi harus ditempatkan sebelum semester itu.",
                row.course.name, row.semester
            )
        })
}
