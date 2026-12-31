use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use serde::Serialize;

use super::advisees::advised_by;
use crate::access::{self, Permission};
use crate::models::{
    AcademicPeriod, ClassEnrollment, ClassLecturer, ClassSection, CorrectionStatus, GradeCorrection, GradeSheet,
    Institution, Lecturer, PeriodStatus, PlanStatus, SheetStatus, Student, StudentStatus, StudyPlan, User,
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

/// Pekerjaan KRS dan nilai yang sedang menunggu pengguna ini.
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
