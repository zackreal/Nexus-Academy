use laravel::db::seeder;
use laravel::model::{create, row};
use laravel::time::civil::date;

use super::demo_names::{FIRST, LAST};
use crate::models::{
    AcademicAdvisor, Employment, Faculty, Institution, Lecturer, Role, RoleAssignment, Student, StudentStatus,
    StudentStatusHistory, StudyProgram, User,
};

pub const DEMO_PASSWORD: &str = "contoh-nexus-2027";

const FACULTIES: [(&str, &str); 4] = [
    ("FT", "Fakultas Teknik"),
    ("FEB", "Fakultas Ekonomi dan Bisnis"),
    ("FIK", "Fakultas Ilmu Kesehatan"),
    ("FISIP", "Fakultas Ilmu Sosial"),
];

const PROGRAMS: [(&str, &str, &str, i32); 9] = [
    ("511", "Informatika", "FT", 180),
    ("512", "Sistem Informasi", "FT", 132),
    ("513", "Teknik Elektro", "FT", 96),
    ("521", "Manajemen", "FEB", 148),
    ("522", "Akuntansi", "FEB", 120),
    ("531", "Keperawatan", "FIK", 92),
    ("532", "Gizi", "FIK", 64),
    ("541", "Ilmu Komunikasi", "FISIP", 116),
    ("542", "Administrasi Publik", "FISIP", 72),
];

const LECTURERS: [&str; 12] = [
    "Dr. Maya Kusumawardani, M.Kom.",
    "Dr. Bambang Suryono, M.T.",
    "Indah Permatasari, M.Kom.",
    "Fajar Nugraha, M.Cs.",
    "Nurul Hidayah, M.Kom.",
    "Yosef Tanoto, M.Sc.",
    "Prof. Dr. Retno Wulandari",
    "Andreas Simanjuntak, M.T.",
    "Dewi Anggraini, M.Si.",
    "Rizal Firmansyah, M.Kom.",
    "Ketut Ariawan, M.T.",
    "Siti Rahmawati, M.Hum.",
];

/// Hanya sebagian dosen contoh yang menjadi Dosen PA.
const ADVISORS: usize = 6;

/// Orang dan akun fiktif untuk mencoba setiap peran. Menolak berjalan di luar lingkungan lokal dan pengujian.
#[seeder(without_events)]
pub async fn demo() -> laravel::Result<()> {
    super::reference().await?;

    let env = &laravel::config().app.env;
    laravel::abort_unless(env.is_local() || env.as_str() == "testing", 403)?;

    let institution = Institution::current().await?;

    for (code, name) in FACULTIES {
        create!(Faculty {
            institution_id: institution.id,
            code,
            name
        })
        .await?;
    }
    let faculties = Faculty::all().await?;

    for (code, name, faculty, _) in PROGRAMS {
        let faculty = faculties
            .iter()
            .find(|row| row.code == faculty)
            .expect("fakultas contoh");
        create!(StudyProgram {
            faculty_id: faculty.id,
            code,
            name,
            degree: "S1"
        })
        .await?;
    }
    let programs = StudyProgram::query().order_by(StudyProgram::code).get().await?;

    for (program, (code, _, _, count)) in programs.iter().zip(PROGRAMS) {
        let rows = (0..count).map(|index| {
            let entry_year = 2023 + index * 4 / count;
            let number = index - (entry_year - 2023) * count / 4 + 1;
            let seed = (index * 7919 + code.parse::<i32>().unwrap_or(0) * 104_729) as usize;
            let status = match seed % 29 {
                0 => StudentStatus::Cuti,
                1 => StudentStatus::Nonaktif,
                _ => StudentStatus::Aktif,
            };

            row!(Student {
                study_program_id: program.id,
                nim: format!("{}{code}{number:04}", entry_year - 2000),
                name: format!("{} {}", FIRST[seed % FIRST.len()], LAST[(seed / 7) % LAST.len()]),
                entry_year,
                status,
            })
        });

        Student::insert(rows).await?;
    }

    let students = Student::all().await?;
    StudentStatusHistory::insert(students.iter().map(|student| {
        row!(StudentStatusHistory {
            student_id: student.id,
            to_status: student.status,
            effective_on: date(2026, 9, 1),
            reason: "Status awal data contoh.",
        })
    }))
    .await?;

    let informatics = &programs[0];

    for (index, name) in LECTURERS.iter().enumerate() {
        create!(Lecturer {
            study_program_id: informatics.id,
            nuptk: (index != 3).then(|| format!("99412057001{:05}", index * 1377 + 101)),
            name: *name,
            employment: if index == 5 {
                Employment::TidakTetap
            } else {
                Employment::Tetap
            },
        })
        .await?;
    }
    let lecturers = Lecturer::query().order_by(Lecturer::id).get().await?;

    AcademicAdvisor::insert(
        students
            .iter()
            .filter(|student| student.study_program_id == informatics.id)
            .enumerate()
            .map(|(index, student)| {
                row!(AcademicAdvisor {
                    student_id: student.id,
                    lecturer_id: lecturers[(index + 4) % ADVISORS].id,
                    starts_on: date(2026, 9, 1),
                })
            }),
    )
    .await?;

    super::demo_academics::seed(informatics, &lecturers).await?;

    account("Sinta Maharani", "superadmin", "super_admin", None, None).await?;
    account("Hendra Wirawan", "akademik", "admin_akademik", None, None).await?;
    account(
        "Lilis Suryani",
        "fakultas",
        "admin_fakultas",
        Some(informatics.faculty_id),
        None,
    )
    .await?;
    account("Agus Prabowo", "prodi", "operator_prodi", None, Some(informatics.id)).await?;
    account("Prof. Dr. Retno Wulandari", "pimpinan", "pimpinan", None, None).await?;

    let lecturer = account(LECTURERS[0], "dosen", "dosen", None, None).await?;
    laravel::model::update!(Lecturer::query().filter(Lecturer::id.eq(lecturers[0].id)) { user_id: lecturer.id })
        .await?;

    let student = account("Raka Adiputra", "mahasiswa", "mahasiswa", None, None).await?;
    laravel::model::update!(Student::query().filter(Student::nim.eq("245110042")) {
        user_id: student.id,
        name: "Raka Adiputra",
        status: StudentStatus::Aktif,
    })
    .await?;

    super::demo_studies::seed(informatics, &lecturer).await
}

async fn account(
    name: &str,
    mailbox: &str,
    role: &str,
    faculty_id: Option<i64>,
    program_id: Option<i64>,
) -> laravel::Result<User> {
    let user = create!(User {
        name,
        email: format!("{mailbox}@kampus.example"),
        email_verified_at: laravel::now(),
        password: DEMO_PASSWORD,
    })
    .await?;
    let role = Role::query().filter(Role::code.eq(role)).first_or_fail().await?;

    create!(RoleAssignment {
        user_id: user.id,
        role_id: role.id,
        faculty_id,
        study_program_id: program_id
    })
    .await?;

    Ok(user)
}
