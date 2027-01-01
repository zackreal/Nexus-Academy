use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::time::civil::Date;

use serde::Serialize;

use super::advisees::advised_by;
use super::student_attendance::at_risk;
use crate::academics::attendance;
use crate::access::{self, Permission};
use crate::models::{
    AcademicPeriod, CampusPolicy, ClassEnrollment, ClassLecturer, ClassSection, CorrectionStatus, EnrollmentStatus,
    GradeCorrection, GradeSheet, Institution, Lecturer, PeriodStatus, PlanStatus, SheetStatus, Student, StudentStatus,
    StudyPlan, User,
};

#[laravel::auth::page(home)]
pub async fn show(user: Authenticated<User>) -> laravel::Result<Page> {
    let access = access::of(user.id).await?;
    let visible = access::visible_students(&user).await?;
    let students = Student::query().filter(visible.clone()).count().await?;
    let active = Student::query()
        .filter(visible & Student::status.eq(StudentStatus::Aktif))
        .count()
        .await?;
    let own = Student::query()
        .filter(Student::user_id.eq(user.id))
        .with(Student::study_program)
        .first()
        .await?;

    let tasks = tasks(&user, own.as_ref()).await?;

    Ok(inertia::render(
        "Dashboard",
        props! {
            roles => access.roles,
            students => students,
            activeStudents => active,
            tasks => tasks,
            own => own,
            ownershipSet => Institution::current().await?.ownership.is_some(),
        },
    ))
}

#[derive(Serialize)]
struct Task {
    title: String,
    note: String,
    href: &'static str,
    action: &'static str,
}

/// Pekerjaan KRS, presensi, dan nilai yang sedang menunggu pengguna ini.
async fn tasks(user: &User, own: Option<&Student>) -> laravel::Result<Vec<Task>> {
    let access = access::of(user.id).await?;
    let today = Institution::today().await?;
    let periods = AcademicPeriod::newest_first().await?;
    let mut tasks = Vec::new();

    let open = periods.iter().find(|period| period.plans_open(today));
    if let (Some(student), Some(period)) = (own.filter(|own| own.status == StudentStatus::Aktif), open) {
        let plan = StudyPlan::query()
            .filter(StudyPlan::student_id.eq(student.id) & StudyPlan::academic_period_id.eq(period.id))
            .first()
            .await?;
        let (title, action) = match plan.map(|plan| plan.status) {
            None => ("KRS Anda belum diisi", "Isi KRS"),
            Some(PlanStatus::Draf) => ("KRS Anda masih draf", "Lanjutkan KRS"),
            Some(PlanStatus::Dikembalikan) => ("Dosen PA mengembalikan KRS Anda", "Perbaiki KRS"),
            Some(PlanStatus::Diajukan) => ("KRS Anda menunggu Dosen PA", "Lihat KRS"),
            Some(PlanStatus::Disetujui) => ("KRS Anda sudah disetujui", "Lihat KRS"),
        };

        tasks.push(Task {
            title: title.into(),
            note: format!(
                "{}, ditutup {}.",
                period.name(),
                period.study_plan_ends_on.strftime("%d-%m-%Y")
            ),
            href: "/krs",
            action,
        });
    }

    if let Some(student) = own {
        let (near, short) = at_risk(student).await?;

        if near + short > 0 {
            tasks.push(Task {
                title: match (near, short) {
                    (_, 0) => format!("Kehadiran Anda di {near} mata kuliah hampir di batas minimal"),
                    _ => format!("Kehadiran Anda di {short} mata kuliah di bawah batas minimal"),
                },
                note: "Bila ada catatan yang keliru, hubungi dosen pengampunya.".into(),
                href: "/kehadiran",
                action: "Lihat kehadiran",
            });
        }
    }

    if let Some(lecturer) = Lecturer::of_user(user.id).await? {
        let advised = Student::query()
            .filter(advised_by(user).await?)
            .select_column(Student::id);
        let waiting = StudyPlan::query()
            .filter(StudyPlan::student_id.is_in(advised) & StudyPlan::status.eq(PlanStatus::Diajukan))
            .count()
            .await?;
        if waiting > 0 {
            tasks.push(Task {
                title: format!("{waiting} KRS menunggu persetujuan Anda"),
                note: "Kursi mahasiswa sudah dipesan sampai Anda memutuskan.".into(),
                href: "/bimbingan",
                action: "Periksa KRS",
            });
        }

        if let Some(task) = attendance_task(&lecturer, today).await? {
            tasks.push(task);
        }

        let grading = periods.iter().find(|period| {
            period.status == PeriodStatus::Berjalan
                && period.grading_starts_on <= today
                && today <= period.grading_ends_on
        });
        if let Some(period) = grading {
            let coordinated = ClassLecturer::query()
                .filter(ClassLecturer::position.eq(1) & ClassLecturer::lecturer_id.eq(lecturer.id))
                .select_column(ClassLecturer::class_section_id);
            let attended = ClassEnrollment::query().select_column(ClassEnrollment::class_section_id);
            let sent = GradeSheet::query()
                .filter(GradeSheet::status.ne(SheetStatus::Terbuka))
                .select_column(GradeSheet::class_section_id);
            let unsent = ClassSection::query()
                .filter(
                    ClassSection::academic_period_id.eq(period.id)
                        & ClassSection::id.is_in(coordinated)
                        & ClassSection::id.is_in(attended)
                        & ClassSection::id.is_not_in(sent),
                )
                .count()
                .await?;
            if unsent > 0 {
                tasks.push(Task {
                    title: format!("Nilai {unsent} kelas belum dikirim"),
                    note: format!("Batas pengiriman {}.", period.grading_ends_on.strftime("%d-%m-%Y")),
                    href: "/nilai",
                    action: "Isi nilai",
                });
            }
        }
    }

    let reviewed = access.program_ids(Permission::LockGrades).await?;
    if !reviewed.is_empty() {
        let classes = ClassSection::query()
            .filter(ClassSection::study_program_id.is_in(reviewed))
            .select_column(ClassSection::id);
        let waiting = GradeSheet::query()
            .filter(GradeSheet::status.eq(SheetStatus::Dikirim) & GradeSheet::class_section_id.is_in(classes))
            .count()
            .await?;
        if waiting > 0 {
            tasks.push(Task {
                title: format!("Nilai {waiting} kelas menunggu pemeriksaan"),
                note: "Mahasiswa melihat nilainya setelah dikunci.".into(),
                href: "/pemeriksaan-nilai?status=dikirim",
                action: "Periksa nilai",
            });
        }
    }

    if access.authorize_university(Permission::DecideCorrections).is_ok() {
        let waiting = GradeCorrection::query()
            .filter(GradeCorrection::status.eq(CorrectionStatus::Menunggu))
            .count()
            .await?;
        if waiting > 0 {
            tasks.push(Task {
                title: format!("{waiting} koreksi nilai menunggu keputusan"),
                note: "Nilai resmi berubah hanya setelah Anda setujui.".into(),
                href: "/koreksi-nilai",
                action: "Putuskan koreksi",
            });
        }
    }

    Ok(tasks)
}

/// Presensi kelas hari ini selama kuliah berlangsung, atau pertemuan yang masih kurang setelah kuliah berakhir.
async fn attendance_task(lecturer: &Lecturer, today: Date) -> laravel::Result<Option<Task>> {
    let Some(period) = AcademicPeriod::running().await? else {
        return Ok(None);
    };
    let taught = ClassLecturer::query()
        .filter(ClassLecturer::lecturer_id.eq(lecturer.id))
        .select_column(ClassLecturer::class_section_id);
    let attended = ClassEnrollment::query()
        .filter(ClassEnrollment::status.eq(EnrollmentStatus::Terdaftar))
        .select_column(ClassEnrollment::class_section_id);
    let sent = GradeSheet::query()
        .filter(GradeSheet::status.ne(SheetStatus::Terbuka))
        .select_column(GradeSheet::class_section_id);
    let classes = ClassSection::loaded()
        .filter(
            ClassSection::academic_period_id.eq(period.id)
                & ClassSection::id.is_in(taught)
                & ClassSection::id.is_in(attended)
                & ClassSection::id.is_not_in(sent),
        )
        .get()
        .await?;
    let meetings = CampusPolicy::current().await?.rules.meetings as i32;
    let held = attendance::held(classes.iter().map(|class| class.id).collect()).await?;
    let over = today > period.classes_end_on;
    let waiting = classes
        .iter()
        .filter(|class| attendance::blocked(class, &period, SheetStatus::Terbuka, today).is_none())
        .filter(|class| {
            let (count, last) = held.get(&class.id).copied().unzip();
            let due = over || attendance::next_date(class, &period, last).is_some_and(|date| date <= today);

            count.unwrap_or(0) < meetings && due
        })
        .count();

    Ok((waiting > 0).then(|| Task {
        title: format!("Presensi {waiting} kelas belum lengkap"),
        note: if over {
            format!("Kuliah sudah berakhir, tetapi belum {meetings} pertemuan. Lengkapi sebelum mengirim nilai.")
        } else {
            "Ada pertemuan terjadwal yang belum dicatat.".into()
        },
        href: "/presensi",
        action: "Catat presensi",
    }))
}
