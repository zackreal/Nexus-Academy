//! Batas nasional pendidikan tinggi: Permendiktisaintek 39/2025, diubah dengan 10/2026.
//! Nilai di sini tidak bisa diubah dari aplikasi. Perubahan peraturan berarti perubahan kode.

use serde::Serialize;

pub const FIRST_YEAR_CREDITS: u32 = 20;
pub const REGULAR_CREDITS: u32 = 24;
pub const SHORT_TERM_CREDITS: u32 = 9;
pub const HOURS_PER_CREDIT: u32 = 45;
pub const BACHELOR_CREDITS: u32 = 144;
/// IPK dan IPS disimpan dalam perseratus: 200 berarti 2,00.
pub const BACHELOR_MIN_GPA: u32 = 200;
pub const BACHELOR_MAX_SEMESTERS: u32 = 16;

/// Bobot nilai pokok dalam perseratus. Kampus boleh menambah nilai antara, misalnya AB.
pub const GRADE_POINTS: [(&str, u32); 5] = [("A", 400), ("B", 300), ("C", 200), ("D", 100), ("E", 0)];

pub fn credit_ceiling(semester: u32) -> u32 {
    if semester <= 2 {
        FIRST_YEAR_CREDITS
    } else {
        REGULAR_CREDITS
    }
}

pub fn may_graduate(credits: u32, gpa: u32, semesters: u32) -> bool {
    credits >= BACHELOR_CREDITS && gpa >= BACHELOR_MIN_GPA && semesters <= BACHELOR_MAX_SEMESTERS
}

#[derive(Serialize)]
pub struct NationalRule {
    pub title: &'static str,
    pub value: String,
}

pub fn rules() -> Vec<NationalRule> {
    let rule = |title, value| NationalRule { title, value };

    vec![
        rule("Semester 1 dan 2", format!("Maksimal {FIRST_YEAR_CREDITS} SKS")),
        rule("Mulai semester 3", format!("Maksimal {REGULAR_CREDITS} SKS")),
        rule("Semester antara", format!("Maksimal {SHORT_TERM_CREDITS} SKS")),
        rule("Bobot nilai pokok", "A 4, B 3, C 2, D 1, E 0".into()),
        rule("Beban 1 SKS", format!("{HOURS_PER_CREDIT} jam per semester")),
        rule(
            "Lulus program sarjana",
            format!("Minimal {BACHELOR_CREDITS} SKS dan IPK 2,00"),
        ),
        rule(
            "Masa studi sarjana",
            format!("Maksimal {BACHELOR_MAX_SEMESTERS} semester"),
        ),
    ]
}
