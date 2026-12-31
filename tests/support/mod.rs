#![allow(dead_code)]

use app::models::{
    AcademicAdvisor, AcademicPeriod, ClassMeeting, ClassSection, ClassStatus, Course, CourseKind, Curriculum,
    CurriculumCourse, CurriculumStatus, Delivery, Employment, Faculty, FeeClearance, FeeKind, FinalGrade, Institution,
    Lecturer, PeriodStatus, Role, RoleAssignment, Student, StudentStatus, StudyProgram, Term, User,
};
use laravel::auth::TwoFactorCredentials;
use laravel::model::create;
use laravel::time::civil::date;

/// Akun dengan satu peran tingkat universitas atau pribadi, sudah memakai verifikasi dua langkah bila bukan mahasiswa.
pub async fn account(role: &str) -> laravel::Result<User> {
    scoped_account(role, None, None).await
}

pub async fn scoped_account(role: &str, faculty_id: Option<i64>, program_id: Option<i64>) -> laravel::Result<User> {
    let user = if role == "mahasiswa" {
        User::factory().create().await?
    } else {
        create!(User::factory() { two_factor: &TwoFactorCredentials::generate()? }).await?
    };

    grant(&user, role, faculty_id, program_id).await?;

    Ok(user)
}

pub async fn grant(
    user: &User,
    role: &str,
    faculty_id: Option<i64>,
    program_id: Option<i64>,
) -> laravel::Result<RoleAssignment> {
    let role = role_id(role).await?;

    create!(RoleAssignment {
        user_id: user.id,
        role_id: role,
        faculty_id,
        study_program_id: program_id
    })
    .await
}

pub async fn role_id(code: &str) -> laravel::Result<i64> {
    Ok(Role::query().filter(Role::code.eq(code)).first_or_fail().await?.id)
}

/// Fakultas dan program studi S1 dengan kode yang diminta.
pub async fn program(code: &str) -> laravel::Result<StudyProgram> {
    let faculty = create!(Faculty {
        institution_id: Institution::current().await?.id,
        code: format!("F{code}"),
        name: code
    })
    .await?;

    create!(StudyProgram {
        faculty_id: faculty.id,
        code,
        name: code,
        degree: "S1"
    })
    .await
}

pub async fn course(program: &StudyProgram, code: &str, credits: i32) -> laravel::Result<Course> {
    create!(Course {
        study_program_id: program.id,
        code,
        name: code,
        credits,
        delivery: Delivery::Kuliah
    })
    .await
}

pub async fn curriculum(program: &StudyProgram, start_year: i32) -> laravel::Result<Curriculum> {
    create!(Curriculum {
        study_program_id: program.id,
        name: format!("Kurikulum {start_year}"),
        start_year,
        elective_credits: 0,
        status: CurriculumStatus::Draf
    })
    .await
}

pub async fn place(curriculum: &Curriculum, course: &Course, semester: i32) -> laravel::Result<CurriculumCourse> {
    create!(CurriculumCourse {
        curriculum_id: curriculum.id,
        course_id: course.id,
        semester,
        kind: CourseKind::WajibProdi
    })
    .await
}

pub async fn lecturer(program: &StudyProgram, name: &str, user: Option<&User>) -> laravel::Result<Lecturer> {
    create!(Lecturer {
        study_program_id: program.id,
        user_id: user.map(|user| user.id),
        name,
        employment: Employment::Tetap
    })
    .await
}

pub async fn period(start_year: i32, term: Term, status: PeriodStatus) -> laravel::Result<AcademicPeriod> {
    let year = start_year as i16;

    create!(AcademicPeriod {
        start_year,
        term,
        status,
        study_plan_starts_on: date(year, 8, 24),
        study_plan_ends_on: date(year, 9, 4),
        classes_start_on: date(year, 9, 7),
        classes_end_on: date(year, 12, 30),
        grading_starts_on: date(year, 12, 20),
        grading_ends_on: date(year + 1, 1, 10),
    })
    .await
}

pub async fn student(program: &StudyProgram, nim: &str, entry_year: i32) -> laravel::Result<(User, Student)> {
    let user = account("mahasiswa").await?;
    let student = create!(Student {
        user_id: user.id,
        study_program_id: program.id,
        nim,
        name: format!("Mahasiswa {nim}"),
        entry_year,
        status: StudentStatus::Aktif
    })
    .await?;

    Ok((user, student))
}

pub async fn advise(lecturer: &Lecturer, student: &Student) -> laravel::Result<AcademicAdvisor> {
    create!(AcademicAdvisor {
        lecturer_id: lecturer.id,
        student_id: student.id,
        starts_on: date(2024, 9, 1)
    })
    .await
}

/// Kelas terbit tanpa ruang, cukup untuk menguji KRS dan nilai.
pub async fn class(
    period: &AcademicPeriod,
    course: &Course,
    section: &str,
    capacity: i32,
    slot: (i32, i32),
) -> laravel::Result<ClassSection> {
    let class = create!(ClassSection {
        academic_period_id: period.id,
        study_program_id: course.study_program_id.expect("mata kuliah prodi"),
        course_id: course.id,
        section,
        capacity,
        status: ClassStatus::Terbit
    })
    .await?;
    let (day, starts_at) = slot;

    create!(ClassMeeting {
        class_section_id: class.id,
        academic_period_id: period.id,
        day,
        starts_at,
        ends_at: starts_at + 150
    })
    .await?;

    Ok(class)
}

pub async fn pass(student: &Student, course: &Course, period: &AcademicPeriod, points: i32) -> laravel::Result<()> {
    create!(FinalGrade {
        student_id: student.id,
        course_id: course.id,
        academic_period_id: period.id,
        credits: course.credits,
        letter: match points {
            400 => "A",
            300 => "B",
            200 => "C",
            100 => "D",
            _ => "E",
        },
        points
    })
    .await?;

    Ok(())
}

pub async fn clear_fee(student: &Student, period: &AcademicPeriod) -> laravel::Result<()> {
    create!(FeeClearance {
        student_id: student.id,
        academic_period_id: period.id,
        kind: FeeKind::Lunas
    })
    .await?;

    Ok(())
}
