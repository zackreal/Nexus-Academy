use app::academics::CampusRules;
use app::academics::grading::final_score;
use app::academics::results::average;
use app::models::{
    AcademicPeriod, AuditLog, ClassEnrollment, ClassLecturer, ClassSection, EnrollmentStatus, FinalGrade,
    GradeCorrection, GradeSheet, PeriodStatus, PlanStatus, SheetStatus, Student, StudyPlan, StudyProgram, Term, User,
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
    operator: User,
    students: Vec<(User, Student, i64)>,
}

/// Kelas dengan dua dosen dan dua mahasiswa, di tengah masa pengisian nilai.
async fn setup(app: &Application) -> laravel::Result<Setup> {
    app.travel_to(date(2026, 12, 22).at(3, 0, 0, 0).in_tz("UTC")?);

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

    let mut students = Vec::new();
    for nim in ["265110001", "265110002"] {
        let (user, student) = student(&program, nim, 2026).await?;
        let plan = create!(StudyPlan {
            student_id: student.id,
            academic_period_id: period.id,
            status: PlanStatus::Disetujui
        })
        .await?;
        let enrollment = create!(ClassEnrollment {
            study_plan_id: plan.id,
            student_id: student.id,
            class_section_id: class.id,
            status: EnrollmentStatus::Terdaftar
        })
        .await?;
        students.push((user, student, enrollment.id));
    }

    Ok(Setup {
        operator: scoped_account("operator_prodi", None, Some(program.id)).await?,
        program,
        period,
        class,
        coordinator,
        member,
        students,
    })
}

impl Setup {
    fn url(&self, suffix: &str) -> String {
        format!("/nilai/{}{suffix}", self.class.id)
    }

    async fn fill(&self, app: &Application, user: &User, cells: &[(usize, usize, Option<i32>)]) -> TestResponse {
        let scores: Vec<_> = cells
            .iter()
            .map(|(student, component, score)| {
                json!({ "enrollment_id": self.students[*student].2, "component": component, "score": score })
            })
            .collect();

        app.put(self.url(""))
            .acting_as(user)
            .password_confirmed()
            .json(json!({ "scores": scores }))
            .await
    }

    async fn send(&self, app: &Application, user: &User) -> TestResponse {
        app.post(self.url("/pengiriman"))
            .acting_as(user)
            .password_confirmed()
            .await
    }

    async fn lock(&self, app: &Application, user: &User) -> TestResponse {
        app.post(self.url("/kunci")).acting_as(user).password_confirmed().await
    }

    async fn finish(&self, app: &Application) {
        let cells = [
            (0, 0, Some(8000)),
            (0, 1, Some(7000)),
            (0, 2, Some(9000)),
            (1, 0, Some(5000)),
            (1, 1, Some(5000)),
            (1, 2, Some(5000)),
        ];
        self.fill(app, &self.coordinator, &cells).await.assert_redirect();
        self.send(app, &self.coordinator).await.assert_redirect();
        self.lock(app, &self.operator).await.assert_redirect();
    }

    async fn grade(&self, student: usize) -> laravel::Result<FinalGrade> {
        FinalGrade::query()
            .filter(FinalGrade::student_id.eq(self.students[student].1.id))
            .first_or_fail()
            .await
    }
}

#[test]
fn totals_are_rounded_and_need_every_component() {
    assert_eq!(
        final_score(&[(30, Some(8000)), (30, Some(7000)), (40, Some(9000))]),
        Some(8100)
    );
    assert_eq!(final_score(&[(33, Some(6667)), (67, Some(6666))]), Some(6666));
    assert_eq!(final_score(&[(50, Some(8000)), (50, None)]), None);
    assert_eq!(final_score(&[]), None);

    // (4 x 4,00 + 3 x 3,50 + 2 x 0,00) / 9 = 2,944...
    assert_eq!(average([(4, 400), (3, 350), (2, 0)]), Some(294));
    assert_eq!(average([]), None);

    let rules = CampusRules::example();
    let letter = |score| rules.grade(score).letter.as_str();
    assert_eq!(
        [letter(10_000), letter(8000), letter(7999), letter(0)],
        ["A", "A", "AB", "E"]
    );
}

#[laravel::test]
async fn grades_become_official_only_after_the_program_locks_them(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;

    // Anggota tim boleh mengisi, tetapi hanya koordinator yang mengirim, dan nilainya harus lengkap...
    setup
        .fill(&app, &setup.member, &[(0, 0, Some(8000))])
        .await
        .assert_redirect();
    setup
        .fill(&app, &setup.member, &[(0, 0, Some(10_001))])
        .await
        .assert_invalid(&["scores"]);
    setup.send(&app, &setup.member).await.assert_forbidden();
    setup.send(&app, &setup.coordinator).await.assert_invalid(&["sheet"]);
    setup.lock(&app, &setup.operator).await.assert_invalid(&["sheet"]);

    // Dosen lain dan prodi lain tidak bisa menyentuhnya...
    let stranger = account("dosen").await?;
    lecturer(&setup.program, "Dosen lain", Some(&stranger)).await?;
    setup
        .fill(&app, &stranger, &[(0, 0, Some(1000))])
        .await
        .assert_not_found();
    let elsewhere = program("521").await?;
    let other_operator = scoped_account("operator_prodi", None, Some(elsewhere.id)).await?;
    setup.lock(&app, &other_operator).await.assert_not_found();

    setup
        .fill(
            &app,
            &setup.coordinator,
            &[
                (0, 1, Some(7000)),
                (0, 2, Some(9000)),
                (1, 0, Some(5000)),
                (1, 1, Some(5000)),
                (1, 2, Some(5000)),
            ],
        )
        .await
        .assert_redirect();
    setup.send(&app, &setup.coordinator).await.assert_redirect();
    setup
        .fill(&app, &setup.coordinator, &[(0, 0, Some(9000))])
        .await
        .assert_invalid(&["sheet"]);
    assert_eq!(FinalGrade::query().count().await?, 0);
    app.get("/hasil-studi")
        .acting_as(&setup.students[0].0)
        .await
        .assert_ok()
        .assert_dont_see("\"letter\":\"A\"");

    setup.lock(&app, &setup.operator).await.assert_redirect();
    let grade = setup.grade(0).await?;
    assert_eq!(
        (grade.score, grade.letter.as_str(), grade.points),
        (Some(8100), "A", 400)
    );
    assert_eq!(setup.grade(1).await?.letter, "D");
    setup
        .fill(&app, &setup.coordinator, &[(0, 0, Some(9000))])
        .await
        .assert_invalid(&["sheet"]);

    Ok(())
}

#[laravel::test]
async fn returned_grades_can_be_fixed_and_sent_again(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let cells = [0, 1].map(|student| [0, 1, 2].map(|part| (student, part, Some(7500))));
    setup
        .fill(&app, &setup.coordinator, cells.as_flattened())
        .await
        .assert_redirect();
    setup.send(&app, &setup.coordinator).await.assert_redirect();

    app.delete(setup.url("/pengiriman"))
        .acting_as(&setup.operator)
        .password_confirmed()
        .json(json!({ "note": "UTS mahasiswa pertama belum benar." }))
        .await
        .assert_redirect();
    setup
        .fill(&app, &setup.coordinator, &[(0, 1, Some(6000))])
        .await
        .assert_redirect();

    // Pengiriman mengikuti masa pengisian nilai...
    app.travel_to(date(2027, 1, 11).at(3, 0, 0, 0).in_tz("UTC")?);
    setup.send(&app, &setup.coordinator).await.assert_invalid(&["sheet"]);
    app.travel_to(date(2027, 1, 10).at(3, 0, 0, 0).in_tz("UTC")?);
    setup.send(&app, &setup.coordinator).await.assert_redirect();
    let sheet = GradeSheet::query().first_or_fail().await?;
    assert_eq!((sheet.status, sheet.note), (SheetStatus::Dikirim, None));

    Ok(())
}

#[laravel::test]
async fn component_weights_always_total_one_hundred(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let compose = async |components: serde_json::Value| {
        app.put(setup.url("/komponen"))
            .acting_as(&setup.coordinator)
            .password_confirmed()
            .json(json!({ "components": components }))
            .await
    };

    compose(json!([{ "id": null, "name": "Proyek", "weight": 60 }, { "id": null, "name": "UAS", "weight": 30 }]))
        .await
        .assert_invalid(&["components"]);
    compose(json!([{ "id": null, "name": "Proyek", "weight": 60 }, { "id": null, "name": "UAS", "weight": 40 }]))
        .await
        .assert_redirect();

    setup
        .fill(&app, &setup.coordinator, &[(0, 0, Some(8000))])
        .await
        .assert_redirect();
    // Komponen yang sudah punya nilai tidak bisa dihapus begitu saja...
    compose(json!([{ "id": null, "name": "UAS", "weight": 100 }]))
        .await
        .assert_invalid(&["components"]);

    Ok(())
}

#[laravel::test]
async fn locked_grades_change_only_through_an_approved_correction(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    setup.finish(&app).await;
    let akademik = account("admin_akademik").await?;
    let propose = async |scores: [i32; 3]| {
        app.post(setup.url("/koreksi"))
            .acting_as(&setup.coordinator)
            .password_confirmed()
            .json(json!({
                "enrollment_id": setup.students[1].2,
                "scores": scores,
                "reason": "Nilai UAS salah salin."
            }))
            .await
    };
    let decide = async |user: &User, approve: bool, note: &str| {
        let correction = GradeCorrection::query()
            .order_by(GradeCorrection::id.desc())
            .first_or_fail()
            .await
            .expect("koreksi");

        app.put(format!("/koreksi-nilai/{}", correction.id))
            .acting_as(user)
            .password_confirmed()
            .json(json!({ "approve": approve, "note": note }))
            .await
    };

    propose([5000, 5000, 5000]).await.assert_invalid(&["scores"]);
    propose([5000, 5000, 9000]).await.assert_redirect();
    app.get("/koreksi-nilai").acting_as(&akademik).await.assert_ok();
    propose([5000, 5000, 8000]).await.assert_invalid(&["reason"]);
    assert_eq!(setup.grade(1).await?.letter, "D");

    decide(&setup.operator, true, "").await.assert_forbidden();
    decide(&akademik, false, "").await.assert_invalid(&["note"]);
    decide(&akademik, false, "Lembar jawaban belum dilampirkan.")
        .await
        .assert_redirect();
    assert_eq!(setup.grade(1).await?.letter, "D");

    propose([5000, 5000, 9000]).await.assert_redirect();
    decide(&akademik, true, "").await.assert_redirect();
    decide(&akademik, true, "").await.assert_invalid(&["note"]);
    let grade = setup.grade(1).await?;
    assert_eq!((grade.score, grade.letter.as_str()), (Some(6600), "BC"));

    Ok(())
}

#[laravel::test]
async fn a_period_closes_after_every_grade_is_locked(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let akademik = account("admin_akademik").await?;
    let close = async || {
        app.post(format!("/periode/{}/tahap", setup.period.id))
            .acting_as(&akademik)
            .await
    };

    close().await.assert_invalid(&["period"]);
    setup.finish(&app).await;
    close().await.assert_redirect();

    Ok(())
}

#[laravel::test]
async fn grade_pages_stay_with_their_roles(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let akademik = account("admin_akademik").await?;
    let (student_user, student, _) = &setup.students[0];

    for (path, user) in [
        ("/nilai".to_owned(), &setup.coordinator),
        (setup.url(""), &setup.member),
        ("/pemeriksaan-nilai".to_owned(), &setup.operator),
        (setup.url(""), &setup.operator),
        ("/koreksi-nilai".to_owned(), &akademik),
        ("/hasil-studi".to_owned(), student_user),
        (format!("/mahasiswa/{}", student.id), &setup.operator),
    ] {
        app.get(path).acting_as(user).await.assert_ok();
    }
    for path in ["/nilai", "/pemeriksaan-nilai", "/koreksi-nilai"] {
        app.get(path).acting_as(student_user).await.assert_forbidden();
    }
    app.get(setup.url("")).acting_as(student_user).await.assert_not_found();

    Ok(())
}

#[laravel::test]
async fn grade_changes_are_audited_and_need_a_fresh_password(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let fill = json!({ "scores": [{ "enrollment_id": setup.students[0].2, "component": 0, "score": 8000 }] });

    // Sesi yang tertinggal di komputer bersama tidak cukup untuk mengubah nilai...
    app.put(setup.url(""))
        .acting_as(&setup.coordinator)
        .json(fill.clone())
        .await
        .assert_invalid(&["confirmation"]);
    assert_eq!(app::models::AssessmentScore::query().count().await?, 0);
    app.put("/konfirmasi-sandi")
        .acting_as(&setup.coordinator)
        .json(json!({ "password": "sandi yang salah" }))
        .await
        .assert_invalid(&["password"]);
    app.put("/konfirmasi-sandi")
        .acting_as(&setup.coordinator)
        .json(json!({ "password": "password" }))
        .await
        .assert_redirect();

    for score in [8000, 8000, 9050] {
        setup
            .fill(&app, &setup.coordinator, &[(0, 0, Some(score))])
            .await
            .assert_redirect();
    }

    // Menyimpan nilai yang sama tidak menambah catatan...
    let entries = AuditLog::query()
        .filter(AuditLog::action.eq("nilai.isi"))
        .order_by(AuditLog::id)
        .get()
        .await?;
    assert_eq!(entries.len(), 2);
    assert_eq!(
        (entries[1].before.clone(), entries[1].after.clone()),
        (
            Some(json!([{ "nim": "265110001", "komponen": "Tugas", "nilai": 80.0 }])),
            Some(json!([{ "nim": "265110001", "komponen": "Tugas", "nilai": 90.5 }]))
        )
    );

    Ok(())
}

#[laravel::test]
async fn grades_close_with_the_grading_window(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    app.travel_to(setup.period.grading_ends_on.tomorrow()?.at(3, 0, 0, 0).in_tz("UTC")?);

    setup
        .fill(&app, &setup.coordinator, &[(0, 0, Some(8000))])
        .await
        .assert_invalid(&["sheet"]);

    Ok(())
}
