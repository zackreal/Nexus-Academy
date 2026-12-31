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

        found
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
