use app::academics::CampusRules;
use app::academics::attendance::{Course as Progress, Standing, Tally};
use app::models::{
    AcademicPeriod, AttendanceCorrection, AttendanceRecord, AttendanceStatus, AuditLog, ClassEnrollment, ClassLecturer,
    ClassSection, ClassSession, EnrollmentStatus, GradeSheet, PeriodStatus, PlanStatus, SheetStatus, Student,
    StudyPlan, StudyProgram, Term, User,
};
use laravel::model::create;
use laravel::testing::{TestResponse, prelude::*};
use laravel::time::civil::date;

mod support;
use support::{account, class, course, lecturer, period, program, scoped_account, student};

struct Setup {
    program: StudyProgram,
    period: AcademicPeriod,
    class: ClassSection,
    coordinator: User,
    member: User,
    students: Vec<(User, Student)>,
}

/// Kelas hari Senin dengan dua dosen dan dua mahasiswa. Hari ini Selasa, 22 September 2026, minggu kuliah ketiga.
async fn setup(app: &Application) -> laravel::Result<Setup> {
    app.travel_to(date(2026, 9, 22).at(3, 0, 0, 0).in_tz("UTC")?);

    let program = program("511").await?;
    let period = period(2026, Term::Ganjil, PeriodStatus::Berjalan).await?;
    let course = course(&program, "MK1", 3).await?;
    let class = class(&period, &course, "A", 10, (1, 480)).await?;
    let coordinator = account("dosen").await?;
    let member = account("dosen").await?;

    for (user, position) in [(&coordinator, 1), (&member, 2)] {
        create!(ClassLecturer {
            class_section_id: class.id,
            lecturer_id: lecturer(&program, "Dosen", Some(user)).await?.id,
            position
        })
        .await?;
    }

    let mut setup = Setup {
        program,
        period,
        class,
        coordinator,
        member,
        students: Vec::new(),
    };
    for nim in ["265110001", "265110002"] {
        setup.join(nim).await?;
    }

    Ok(setup)
}

impl Setup {
    async fn join(&mut self, nim: &str) -> laravel::Result<()> {
        let (user, student) = student(&self.program, nim, 2026).await?;
        let plan = create!(StudyPlan {
            student_id: student.id,
            academic_period_id: self.period.id,
            status: PlanStatus::Disetujui
        })
        .await?;
        create!(ClassEnrollment {
            study_plan_id: plan.id,
            student_id: student.id,
            class_section_id: self.class.id,
            status: EnrollmentStatus::Terdaftar
        })
        .await?;
        self.students.push((user, student));

        Ok(())
    }

    fn url(&self) -> String {
        format!("/presensi/{}", self.class.id)
    }

    async fn record(
        &self,
        app: &Application,
        user: &User,
        number: i32,
        held_on: &str,
        statuses: &[&str],
    ) -> TestResponse {
        let records: Vec<_> = self
            .students
            .iter()
            .zip(statuses)
            .map(|((_, student), status)| json!({ "student_id": student.id, "status": status }))
            .collect();

        app.post(self.url())
            .acting_as(user)
            .json(json!({ "number": number, "held_on": held_on, "topic": "Pengantar", "records": records }))
            .await
    }

    async fn correct(
        &self,
        app: &Application,
        session: &ClassSession,
        held_on: &str,
        change: (usize, Option<&str>, &str),
        reason: &str,
    ) -> TestResponse {
        let (student, before, status) = change;

        app.put(format!("{}/{}", self.url(), session.id))
            .acting_as(&self.member)
            .json(json!({
                "held_on": held_on,
                "topic": "Pengantar",
                "reason": reason,
                "records": [{ "student_id": self.students[student].1.id, "before": before, "status": status }],
            }))
            .await
    }

    async fn session(&self, number: i32) -> laravel::Result<ClassSession> {
        ClassSession::query()
            .filter(ClassSession::class_section_id.eq(self.class.id) & ClassSession::number.eq(number))
            .first_or_fail()
            .await
    }
}

fn tally(hadir: i32, izin: i32, sakit: i32, alpa: i32) -> Tally {
    Tally {
        hadir,
        izin,
        sakit,
        alpa,
    }
}

#[test]
fn allowance_follows_the_campus_policy() {
    let mut rules = CampusRules::example();
    let whole = Progress { held: 16, planned: 16 };
    let running = Progress { held: 8, planned: 16 };

    // 75% dari 16 pertemuan berarti boleh tidak hadir empat kali...
    let exact = whole.summary(&rules, tally(12, 1, 1, 2));
    assert_eq!(
        (exact.percent, exact.remaining, exact.standing),
        (Some(75), 0, Standing::Aman)
    );
    let short = whole.summary(&rules, tally(11, 2, 1, 2));
    assert_eq!(
        (short.percent, short.remaining, short.standing),
        (Some(68), -1, Standing::Kurang)
    );

    // Di tengah semester yang dihitung sisa jatahnya, bukan persentase sementaranya...
    assert_eq!(running.summary(&rules, tally(5, 0, 0, 3)).standing, Standing::Mendekati);
    assert_eq!(running.summary(&rules, tally(6, 0, 0, 2)).standing, Standing::Aman);
    assert_eq!(running.summary(&rules, tally(3, 0, 0, 5)).standing, Standing::Kurang);
    assert_eq!(running.summary(&rules, Tally::default()).percent, None);

    // Masuk kelas setelah empat pertemuan: dihitung dari 12 pertemuan, jatahnya tiga kali...
    assert_eq!(running.summary(&rules, tally(4, 0, 0, 0)).remaining, 3);

    rules.excused_counts = true;
    let excused = whole.summary(&rules, tally(11, 2, 1, 2));
    assert_eq!((excused.percent, excused.remaining), (Some(87), 2));
}

#[laravel::test]
async fn lecturers_record_each_meeting_once(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let both = ["hadir", "izin"];

    setup
        .record(&app, &setup.coordinator, 1, "2026-09-07", &both)
        .await
        .assert_redirect();
    setup
        .record(&app, &setup.member, 1, "2026-09-07", &both)
        .await
        .assert_invalid(&["session"]);
    setup
        .record(&app, &setup.member, 3, "2026-09-21", &both)
        .await
        .assert_invalid(&["session"]);

    // Tanggalnya berurutan, di masa kuliah, dan tidak di masa depan...
    setup
        .record(&app, &setup.member, 2, "2026-09-28", &both)
        .await
        .assert_invalid(&["held_on"]);
    setup
        .record(&app, &setup.member, 2, "2026-09-01", &both)
        .await
        .assert_invalid(&["held_on"]);
    setup
        .record(&app, &setup.member, 2, "2026-09-14", &["hadir"])
        .await
        .assert_invalid(&["records"]);
    setup
        .record(&app, &setup.member, 2, "2026-09-14", &["hadir", "bolos"])
        .await
        .assert_unprocessable();
    setup
        .record(&app, &setup.member, 2, "2026-09-14", &both)
        .await
        .assert_redirect();
    setup
        .record(&app, &setup.member, 3, "2026-09-08", &both)
        .await
        .assert_invalid(&["held_on"]);

    assert_eq!(ClassSession::query().count().await?, 2);
    assert_eq!(AttendanceRecord::query().count().await?, 4);
    assert_eq!(
        AuditLog::query()
            .filter(AuditLog::action.eq("presensi.catat"))
            .count()
            .await?,
        2
    );

    Ok(())
}

#[laravel::test]
async fn attendance_stays_within_reach(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let stranger = account("dosen").await?;
    lecturer(&setup.program, "Dosen lain", Some(&stranger)).await?;
    let operator = scoped_account("operator_prodi", None, Some(setup.program.id)).await?;
    let elsewhere = program("521").await?;
    let other_operator = scoped_account("operator_prodi", None, Some(elsewhere.id)).await?;
    let pupil = &setup.students[1].0;

    setup
        .record(&app, &setup.coordinator, 1, "2026-09-07", &["hadir", "sakit"])
        .await
        .assert_redirect();
    let session = setup.session(1).await?;

    // Prodi membaca rekapnya, tetapi hanya pengampu yang mencatat...
    app.get(setup.url()).acting_as(&operator).await.assert_ok();
    app.get("/rekap-presensi")
        .acting_as(&operator)
        .await
        .assert_ok()
        .assert_see("MK1");
    setup
        .record(&app, &operator, 2, "2026-09-14", &["hadir", "hadir"])
        .await
        .assert_not_found();
    setup
        .record(&app, &stranger, 2, "2026-09-14", &["hadir", "hadir"])
        .await
        .assert_not_found();
    setup
        .record(&app, pupil, 2, "2026-09-14", &["hadir", "hadir"])
        .await
        .assert_not_found();
    app.delete(format!("{}/{}", setup.url(), session.id))
        .acting_as(&operator)
        .json(json!({ "reason": "Alasan yang cukup panjang" }))
        .await
        .assert_not_found();
    for user in [&stranger, &other_operator, pupil] {
        app.get(setup.url()).acting_as(user).await.assert_not_found();
    }
    app.get("/rekap-presensi")
        .acting_as(&other_operator)
        .await
        .assert_ok()
        .assert_dont_see("MK1");
    app.get("/rekap-presensi").acting_as(pupil).await.assert_forbidden();
    app.get("/presensi").acting_as(pupil).await.assert_forbidden();

    // Mahasiswa hanya melihat kehadirannya sendiri...
    app.get("/kehadiran")
        .acting_as(pupil)
        .await
        .assert_ok()
        .assert_see("\"status\":\"sakit\"")
        .assert_dont_see("265110001");
    app.get("/kehadiran").acting_as(&operator).await.assert_forbidden();

    // Pertemuan kelas lain tidak bisa dibuka lewat kelas ini...
    let other = class(
        &setup.period,
        &course(&setup.program, "MK2", 3).await?,
        "A",
        10,
        (2, 480),
    )
    .await?;
    app.put(format!("/presensi/{}/{}", other.id, session.id))
        .acting_as(&setup.coordinator)
        .json(json!({ "held_on": "2026-09-07", "topic": "Pengantar", "reason": "Alasan yang cukup panjang", "records": [] }))
        .await
        .assert_not_found();

    Ok(())
}

#[laravel::test]
async fn corrections_need_a_reason_and_leave_a_trace(app: Application) -> laravel::Result<()> {
    let mut setup = setup(&app).await?;
    let reason = "Surat sakit menyusul";

    setup
        .record(&app, &setup.coordinator, 1, "2026-09-07", &["hadir", "alpa"])
        .await
        .assert_redirect();
    let session = setup.session(1).await?;

    let change = (1, Some("alpa"), "sakit");
    setup
        .correct(&app, &session, "2026-09-07", change, "Salah")
        .await
        .assert_invalid(&["reason"]);
    setup
        .correct(&app, &session, "2026-09-07", change, reason)
        .await
        .assert_redirect();
    // Dosen lain yang masih melihat status lama harus memuat ulang...
    setup
        .correct(&app, &session, "2026-09-07", change, reason)
        .await
        .assert_invalid(&["records"]);
    setup
        .correct(&app, &session, "2026-09-07", (1, Some("sakit"), "sakit"), reason)
        .await
        .assert_invalid(&["records"]);

    let correction = AttendanceCorrection::query().first_or_fail().await?;
    assert_eq!(
        (
            correction.before,
            correction.after,
            correction.reason.as_str(),
            correction.corrected_by
        ),
        (
            Some(AttendanceStatus::Alpa),
            AttendanceStatus::Sakit,
            reason,
            setup.member.id
        )
    );

    // Peserta yang masuk belakangan bisa dicatat menyusul...
    setup.join("265110003").await?;
    setup
        .correct(&app, &session, "2026-09-07", (2, None, "hadir"), "Baru masuk kelas")
        .await
        .assert_redirect();
    assert_eq!(AttendanceRecord::query().count().await?, 3);

    // Hanya pertemuan terakhir yang bisa dihapus, dan isinya tetap ada di catatan audit...
    setup
        .record(&app, &setup.coordinator, 2, "2026-09-14", &["hadir", "hadir", "hadir"])
        .await
        .assert_redirect();
    let last = setup.session(2).await?;
    let remove = async |session: &ClassSession| {
        app.delete(format!("{}/{}", setup.url(), session.id))
            .acting_as(&setup.coordinator)
            .json(json!({ "reason": "Kuliah ternyata dibatalkan" }))
            .await
    };
    remove(&session).await.assert_invalid(&["reason"]);
    remove(&last).await.assert_redirect();
    assert_eq!(ClassSession::query().count().await?, 1);
    let log = AuditLog::query()
        .filter(AuditLog::action.eq("presensi.hapus"))
        .first_or_fail()
        .await?;
    assert_eq!(
        log.before.expect("isi sebelum dihapus")["kehadiran"]["265110002"],
        "hadir"
    );

    Ok(())
}

#[laravel::test]
async fn attendance_closes_with_the_grade_sheet(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let both = ["hadir", "alpa"];

    setup
        .record(&app, &setup.coordinator, 1, "2026-09-07", &both)
        .await
        .assert_redirect();
    app.get(format!("/nilai/{}", setup.class.id))
        .acting_as(&setup.coordinator)
        .await
        .assert_ok()
        .assert_see("\"remaining\":3");
    app.get("/beranda")
        .acting_as(&setup.coordinator)
        .await
        .assert_ok()
        .assert_see("Presensi 1 kelas belum lengkap");

    create!(GradeSheet {
        class_section_id: setup.class.id,
        status: SheetStatus::Dikirim
    })
    .await?;
    let session = setup.session(1).await?;
    setup
        .record(&app, &setup.coordinator, 2, "2026-09-14", &both)
        .await
        .assert_invalid(&["session"]);
    setup
        .correct(
            &app,
            &session,
            "2026-09-07",
            (1, Some("alpa"), "izin"),
            "Surat izin menyusul",
        )
        .await
        .assert_invalid(&["session"]);
    app.get(setup.url())
        .acting_as(&setup.coordinator)
        .await
        .assert_ok()
        .assert_see("ikut terkunci");

    Ok(())
}
