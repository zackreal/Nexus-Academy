use laravel::db;
use laravel::prelude::*;
use serde::{Deserialize, Serialize};

use super::national;

#[laravel::input]
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct CreditTier {
    /// Batas bawah IPS dalam perseratus: 300 berarti 3,00.
    pub min_gpa: u32,
    pub credits: u32,
}

#[laravel::input]
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct GradeStep {
    pub letter: String,
    /// Bobot dalam perseratus: 350 berarti 3,50.
    pub points: u32,
    /// Nilai angka paling rendah, 0 sampai 100.
    pub min_score: u32,
}

fn example_scale() -> Vec<GradeStep> {
    [
        ("A", 400, 80),
        ("AB", 350, 75),
        ("B", 300, 70),
        ("BC", 250, 65),
        ("C", 200, 55),
        ("D", 100, 40),
        ("E", 0, 0),
    ]
    .map(|(letter, points, min_score)| GradeStep {
        letter: letter.into(),
        points,
        min_score,
    })
    .into()
}

fn example_passing_points() -> u32 {
    200
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum RepeatRule {
    Terbaik,
    Terakhir,
}

/// Kebijakan yang boleh diatur kampus. Angka awal hanya contoh sampai kampus menetapkannya.
#[laravel::input]
#[derive(Clone, Debug, PartialEq, Serialize, db::Json)]
pub struct CampusRules {
    pub credit_tiers: Vec<CreditTier>,
    pub min_attendance: u32,
    pub meetings: u32,
    pub repeat_rule: RepeatRule,
    pub max_leave_semesters: u32,
    pub fee_required_for_plan: bool,
    // Versi kebijakan yang lebih lama belum menyimpan aturan di bawah ini...
    #[serde(default = "example_scale")]
    pub grade_scale: Vec<GradeStep>,
    /// Bobot terendah yang dianggap lulus, dipakai untuk prasyarat.
    #[serde(default = "example_passing_points")]
    pub passing_points: u32,
    /// Boleh mengambil lagi mata kuliah yang sudah lulus untuk memperbaiki nilai.
    #[serde(default)]
    pub retake_passed: bool,
    /// Izin dan sakit ikut dihitung sebagai hadir untuk syarat ujian.
    #[serde(default)]
    pub excused_counts: bool,
}

impl CampusRules {
    pub fn example() -> Self {
        let tier = |min_gpa, credits| CreditTier { min_gpa, credits };

        Self {
            credit_tiers: vec![tier(300, 24), tier(250, 21), tier(200, 18), tier(0, 15)],
            min_attendance: 75,
            meetings: 16,
            repeat_rule: RepeatRule::Terbaik,
            max_leave_semesters: 4,
            fee_required_for_plan: true,
            grade_scale: example_scale(),
            passing_points: example_passing_points(),
            retake_passed: false,
            excused_counts: false,
        }
    }

    /// Mengembalikan nama isian dan pesan untuk setiap aturan yang dilanggar.
    pub fn violations(&self) -> Vec<(&'static str, String)> {
        let mut found = Vec::new();
        let tiers = &self.credit_tiers;

        if tiers.is_empty() || tiers.last().is_some_and(|tier| tier.min_gpa != 0) {
            found.push((
                "credit_tiers",
                "Baris terakhir harus mulai dari IPS 0,00 supaya semua mahasiswa punya batas.".into(),
            ));
        } else if tiers.iter().any(|tier| tier.min_gpa > 400) {
            found.push(("credit_tiers", "IPS paling tinggi 4,00.".into()));
        } else if tiers
            .iter()
            .any(|tier| !(1..=national::REGULAR_CREDITS).contains(&tier.credits))
        {
            found.push((
                "credit_tiers",
                format!(
                    "Batas harus 1 sampai {} SKS, sesuai batas nasional.",
                    national::REGULAR_CREDITS
                ),
            ));
        } else if tiers
            .windows(2)
            .any(|pair| pair[1].min_gpa >= pair[0].min_gpa || pair[1].credits > pair[0].credits)
        {
            found.push((
                "credit_tiers",
                "Urutkan dari IPS tertinggi. IPS yang lebih rendah tidak boleh mendapat SKS lebih banyak.".into(),
            ));
        }
        if self.min_attendance > 100 {
            found.push(("min_attendance", "Isi antara 0 sampai 100 persen.".into()));
        }
        if !(1..=32).contains(&self.meetings) {
            found.push(("meetings", "Isi antara 1 sampai 32 pertemuan.".into()));
        }
        if self.max_leave_semesters >= national::BACHELOR_MAX_SEMESTERS {
            found.push((
                "max_leave_semesters",
                "Batas cuti harus lebih pendek dari masa studi maksimal.".into(),
            ));
        }

        if let Some(message) = self.scale_violation() {
            found.push(("grade_scale", message));
        } else if !self.grade_scale.iter().any(|step| step.points == self.passing_points) {
            found.push(("passing_points", "Pilih nilai lulus dari skala di atas.".into()));
        }

        found
    }

    fn scale_violation(&self) -> Option<String> {
        let scale = &self.grade_scale;

        for (letter, points) in national::GRADE_POINTS {
            if !scale.iter().any(|step| step.letter == letter && step.points == points) {
                return Some(format!(
                    "Nilai {letter} harus ada dengan bobot {}, sesuai aturan nasional.",
                    points / 100
                ));
            }
        }
        if scale
            .iter()
            .any(|step| !(1..=2).contains(&step.letter.chars().count()) || step.points > 400 || step.min_score > 100)
        {
            return Some(
                "Huruf paling banyak dua karakter, bobot paling tinggi 4, dan nilai angka paling tinggi 100.".into(),
            );
        }
        if scale
            .windows(2)
            .any(|pair| pair[1].points >= pair[0].points || pair[1].min_score >= pair[0].min_score)
        {
            return Some("Urutkan dari nilai tertinggi. Bobot dan nilai angkanya harus terus menurun.".into());
        }
        if scale.last().is_some_and(|step| step.min_score != 0) {
            return Some("Nilai terendah harus mulai dari 0 supaya semua nilai angka punya huruf.".into());
        }

        None
    }

    /// Huruf untuk nilai angka dalam perseratus.
    pub fn grade(&self, score: i32) -> &GradeStep {
        self.grade_scale
            .iter()
            .find(|step| score >= step.min_score as i32 * 100)
            .or(self.grade_scale.last())
            .expect("skala nilai tidak pernah kosong")
    }
}

/// Batas SKS seorang mahasiswa: kebijakan kampus, tetapi tidak pernah melewati batas nasional.
/// `previous_gpa` adalah IPS semester terakhir, `None` untuk mahasiswa baru.
pub fn credit_limit(rules: &CampusRules, semester: u32, previous_gpa: Option<u32>) -> u32 {
    let ceiling = national::credit_ceiling(semester);

    match previous_gpa {
        Some(gpa) if semester > 2 => rules
            .credit_tiers
            .iter()
            .find(|tier| gpa >= tier.min_gpa)
            .map_or(0, |tier| tier.credits)
            .min(ceiling),
        _ => ceiling,
    }
}
