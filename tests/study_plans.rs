use app::models::{
    AcademicPeriod, ClassEnrollment, ClassSection, Course, CoursePrerequisite, CurriculumStatus, EnrollmentStatus,
    Lecturer, PeriodStatus, PlanStatus, Student, StudentStatus, StudyPlan, StudyPlanEvent, StudyProgram, Term, User,
};
use laravel::model::{create, update};
use laravel::testing::{TestResponse, prelude::*};
use laravel::time::civil::date;

mod support;
use support::{
    account, advise, class, clear_fee, course, curriculum, lecturer, pass, period, place, program, scoped_account,
    student,
};

struct Setup {
    program: StudyProgram,
    period: AcademicPeriod,
    earlier: AcademicPeriod,
    courses: Vec<Course>,
    classes: Vec<ClassSection>,
    advisor: Lecturer,
    advisor_user: User,
    user: User,
    student: Student,
}

/// Mahasiswa semester 3 yang sudah lulus MK1 dengan IPS 3,00. MK3 mensyaratkan MK1, MK4 mensyaratkan MK2.
async fn setup(app: &Application) -> laravel::Result<Setup> {
    app.travel_to(date(2026, 8, 25).at(3, 0, 0, 0).in_tz("UTC")?);

    let program = program("511").await?;
    let mut plan = curriculum(&program, 2024).await?;
    let mut courses = Vec::new();
    let mut rows = Vec::new();
    for (index, semester) in [1, 1, 2, 2, 3, 3].into_iter().enumerate() {
        let course = course(&program, &format!("MK{}", index + 1), 6).await?;
        rows.push(place(&plan, &course, semester).await?);
        courses.push(course);
    }
    for (needing, needed) in [(2, 0), (3, 1)] {
        create!(CoursePrerequisite {
            curriculum_id: plan.id,
            curriculum_course_id: rows[needing].id,
            prerequisite_id: rows[needed].id
        })
        .await?;
    }
    update!(plan {
        status: CurriculumStatus::Berlaku
    })
    .await?;

    let earlier = period(2025, Term::Ganjil, PeriodStatus::Selesai).await?;
    let period = period(2026, Term::Ganjil, PeriodStatus::Persiapan).await?;
    let advisor_user = account("dosen").await?;
    let advisor = lecturer(&program, "Dosen PA", Some(&advisor_user)).await?;
    let (user, student) = student(&program, "255110001", 2025).await?;
    advise(&advisor, &student).await?;
    pass(&student, &courses[0], &earlier, 300).await?;
    clear_fee(&student, &period).await?;

    let mut classes = Vec::new();
    for (index, course) in courses.iter().enumerate().skip(1) {
        classes.push(class(&period, course, "A", 1, (index as i32, 480)).await?);
    }

    Ok(Setup {
        program,
        period,
        earlier,
        courses,
        classes,
        advisor,
        advisor_user,
        user,
        student,
    })
}

impl Setup {
    async fn plan(&self, student: &Student) -> laravel::Result<StudyPlan> {
        StudyPlan::query()
            .filter(StudyPlan::student_id.eq(student.id) & StudyPlan::academic_period_id.eq(self.period.id))
            .first_or_fail()
            .await
    }

    async fn choose(&self, app: &Application, user: &User, revision: i32, classes: &[i64]) -> TestResponse {
        app.put(format!("/krs/{}", self.period.id))
            .acting_as(user)
            .json(json!({ "revision": revision, "classes": classes }))
            .await
    }

    async fn submit(&self, app: &Application, user: &User, revision: i32) -> TestResponse {
        app.post(format!("/krs/{}/pengajuan", self.period.id))
            .acting_as(user)
            .json(json!({ "revision": revision }))
            .await
    }

    async fn decide(&self, app: &Application, user: &User, approve: bool, note: &str) -> TestResponse {
        let plan = self.plan(&self.student).await.expect("KRS");

        app.post(format!("/bimbingan/{}/keputusan", plan.id))
            .acting_as(user)
            .json(json!({ "revision": plan.revision, "approve": approve, "note": note }))
            .await
    }

    /// Mahasiswa lain yang lebih dulu mendapat kursi di satu kelas.
    async fn rival(&self, app: &Application, class: i64) -> laravel::Result<(User, Student)> {
        let (user, student) = student(&self.program, "255110002", 2025).await?;
        advise(&self.advisor, &student).await?;
        clear_fee(&student, &self.period).await?;
        pass(&student, &self.courses[0], &self.earlier, 300).await?;
        self.choose(app, &user, 0, &[class]).await.assert_redirect();
        self.submit(app, &user, 1).await.assert_redirect();

        Ok((user, student))
    }

    async fn seats(&self) -> laravel::Result<Vec<(i64, EnrollmentStatus)>> {
        Ok(ClassEnrollment::query()
            .filter(ClassEnrollment::student_id.eq(self.student.id))
            .order_by(ClassEnrollment::class_section_id)
            .get()
            .await?
            .iter()
            .map(|row| (row.class_section_id, row.status))
            .collect())
    }
}

#[laravel::test]
async fn choices_follow_prerequisites_credits_and_time(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let [mk2, mk3, mk4, mk5, mk6] = [0, 1, 2, 3, 4].map(|index| setup.classes[index].id);
    let retake = class(&setup.period, &setup.courses[0], "A", 10, (6, 480)).await?;
    let overlapping = class(&setup.period, &setup.courses[5], "B", 10, (1, 540)).await?;

    // MK4 butuh MK2 yang belum lulus, dan MK1 sudah lulus...
    setup
        .choose(&app, &setup.user, 0, &[mk4])
        .await
        .assert_invalid(&["plan"]);
    setup
        .choose(&app, &setup.user, 0, &[retake.id])
        .await
        .assert_invalid(&["plan"]);
    setup
        .choose(&app, &setup.user, 0, &[mk2, overlapping.id])
        .await
        .assert_invalid(&["plan"]);
    setup
        .choose(&app, &setup.user, 0, &[mk6, overlapping.id])
        .await
        .assert_invalid(&["plan"]);
    assert_eq!(StudyPlan::query().count().await?, 0);

    // Dengan IPS 3,00 batasnya 24 SKS, jadi empat kelas 6 SKS masih boleh...
    setup
        .choose(&app, &setup.user, 0, &[mk2, mk3, mk5, mk6])
        .await
        .assert_redirect();
    // Setelah IPS turun menjadi 1,00, batasnya tinggal 15 SKS...
    update!(app::models::FinalGrade::query() { points: 100, letter: "D" }).await?;
    setup
        .choose(&app, &setup.user, 1, &[mk2, mk5, mk6])
        .await
        .assert_invalid(&["plan"]);

    Ok(())
}

#[laravel::test]
async fn a_plan_moves_from_draft_to_approved(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let [mk2, mk3, _, mk5, _] = [0, 1, 2, 3, 4].map(|index| setup.classes[index].id);

    setup.choose(&app, &setup.user, 0, &[mk2, mk3]).await.assert_redirect();
    assert!(setup.seats().await?.is_empty());

    // Perangkat kedua masih memegang versi lama...
    setup
        .choose(&app, &setup.user, 0, &[mk5])
        .await
        .assert_invalid(&["revision"]);
    setup.submit(&app, &setup.user, 0).await.assert_invalid(&["revision"]);

    setup.submit(&app, &setup.user, 1).await.assert_redirect();
    assert_eq!(
        setup.seats().await?,
        [(mk2, EnrollmentStatus::Dipesan), (mk3, EnrollmentStatus::Dipesan)]
    );
    setup
        .choose(&app, &setup.user, 2, &[mk5])
        .await
        .assert_invalid(&["plan"]);

    // Hanya Dosen PA mahasiswa ini yang boleh memutuskan...
    let other = account("dosen").await?;
    lecturer(&setup.program, "Dosen lain", Some(&other)).await?;
    setup.decide(&app, &other, true, "").await.assert_not_found();
    setup.decide(&app, &setup.user, true, "").await.assert_not_found();

    // Mengembalikan wajib beralasan dan melepas kursinya...
    setup
        .decide(&app, &setup.advisor_user, false, "kurang")
        .await
        .assert_invalid(&["note"]);
    setup
        .decide(&app, &setup.advisor_user, false, "Tambahkan satu mata kuliah wajib.")
        .await
        .assert_redirect();
    assert!(setup.seats().await?.is_empty());
    assert_eq!(setup.plan(&setup.student).await?.status, PlanStatus::Dikembalikan);

    setup.submit(&app, &setup.user, 3).await.assert_redirect();
    setup
        .decide(&app, &setup.advisor_user, true, "")
        .await
        .assert_redirect();
    assert_eq!(
        setup.seats().await?,
        [(mk2, EnrollmentStatus::Terdaftar), (mk3, EnrollmentStatus::Terdaftar)]
    );
    assert_eq!(StudyPlanEvent::query().count().await?, 4);

    Ok(())
}

#[laravel::test]
async fn an_approved_plan_stays_valid_until_its_change_is_approved(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let [mk2, mk3, _, mk5, _] = [0, 1, 2, 3, 4].map(|index| setup.classes[index].id);
    let change = format!("/krs/{}/perubahan", setup.period.id);
    let revision = async || Ok::<i32, laravel::Error>(setup.plan(&setup.student).await?.revision);

    setup.choose(&app, &setup.user, 0, &[mk2, mk3]).await.assert_redirect();
    setup.submit(&app, &setup.user, 1).await.assert_redirect();
    setup
        .decide(&app, &setup.advisor_user, true, "")
        .await
        .assert_redirect();

    // Batal mengubah mengembalikan pilihan semula...
    app.post(&change).acting_as(&setup.user).await.assert_redirect();
    setup
        .choose(&app, &setup.user, revision().await?, &[mk5])
        .await
        .assert_redirect();
    app.delete(&change).acting_as(&setup.user).await.assert_redirect();
    assert_eq!(setup.plan(&setup.student).await?.status, PlanStatus::Disetujui);

    // MK2 diganti MK5: kursi MK2 baru lepas setelah perubahannya disetujui...
    app.post(&change).acting_as(&setup.user).await.assert_redirect();
    setup
        .choose(&app, &setup.user, revision().await?, &[mk3, mk5])
        .await
        .assert_redirect();
    setup
        .submit(&app, &setup.user, revision().await?)
        .await
        .assert_redirect();
    assert_eq!(
        setup.seats().await?,
        [
            (mk2, EnrollmentStatus::Terdaftar),
            (mk3, EnrollmentStatus::Terdaftar),
            (mk5, EnrollmentStatus::Dipesan)
        ]
    );
    setup
        .decide(&app, &setup.advisor_user, true, "")
        .await
        .assert_redirect();
    assert_eq!(
        setup.seats().await?,
        [(mk3, EnrollmentStatus::Terdaftar), (mk5, EnrollmentStatus::Terdaftar)]
    );

    Ok(())
}

#[laravel::test]
async fn the_last_seat_goes_to_one_student(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let class = setup.classes[0].id;
    let (rival_user, rival) = student(&setup.program, "255110002", 2025).await?;
    advise(&setup.advisor, &rival).await?;
    clear_fee(&rival, &setup.period).await?;
    pass(&rival, &setup.courses[0], &setup.earlier, 300).await?;

    for user in [&setup.user, &rival_user] {
        setup.choose(&app, user, 0, &[class]).await.assert_redirect();
    }
    setup.submit(&app, &setup.user, 1).await.assert_redirect();
    setup.submit(&app, &rival_user, 1).await.assert_invalid(&["plan"]);

    // Kursi yang dilepas bisa dipakai mahasiswa lain...
    app.delete(format!("/krs/{}/pengajuan", setup.period.id))
        .acting_as(&setup.user)
        .await
        .assert_redirect();
    setup.submit(&app, &rival_user, 1).await.assert_redirect();
    assert_eq!(ClassEnrollment::query().count().await?, 1);

    Ok(())
}

#[laravel::test]
async fn a_full_class_does_not_cost_the_other_seats(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let [mk2, mk3, ..] = [0, 1, 2, 3, 4].map(|index| setup.classes[index].id);
    let (rival_user, _) = setup.rival(&app, mk2).await?;

    setup.choose(&app, &setup.user, 0, &[mk2, mk3]).await.assert_redirect();
    setup.submit(&app, &setup.user, 1).await.assert_redirect();
    assert_eq!(setup.seats().await?, [(mk3, EnrollmentStatus::Dipesan)]);
    assert_eq!(setup.plan(&setup.student).await?.status, PlanStatus::Draf);

    // Mencoba lagi tanpa ada kursi baru tidak mengubah apa pun...
    setup.submit(&app, &setup.user, 2).await.assert_invalid(&["plan"]);
    assert_eq!(setup.seats().await?, [(mk3, EnrollmentStatus::Dipesan)]);

    // Begitu kursinya lepas, KRS lengkap dan langsung diajukan...
    app.delete(format!("/krs/{}/pengajuan", setup.period.id))
        .acting_as(&rival_user)
        .await
        .assert_redirect();
    setup.submit(&app, &setup.user, 2).await.assert_redirect();
    assert_eq!(setup.seats().await?.len(), 2);
    assert_eq!(setup.plan(&setup.student).await?.status, PlanStatus::Diajukan);

    Ok(())
}

#[laravel::test]
async fn seats_held_by_a_draft_are_released_with_the_class(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let [mk2, mk3, _, mk5, _] = [0, 1, 2, 3, 4].map(|index| setup.classes[index].id);
    setup.choose(&app, &setup.user, 0, &[mk3]).await.assert_redirect();
    setup.submit(&app, &setup.user, 1).await.assert_redirect();
    setup
        .decide(&app, &setup.advisor_user, true, "")
        .await
        .assert_redirect();
    setup.rival(&app, mk2).await?;

    let change = format!("/krs/{}/perubahan", setup.period.id);
    app.post(&change).acting_as(&setup.user).await.assert_redirect();
    setup
        .choose(&app, &setup.user, 4, &[mk2, mk3, mk5])
        .await
        .assert_redirect();
    setup.submit(&app, &setup.user, 5).await.assert_redirect();
    let partial = [(mk3, EnrollmentStatus::Terdaftar), (mk5, EnrollmentStatus::Dipesan)];
    assert_eq!(setup.seats().await?, partial);

    setup.choose(&app, &setup.user, 6, &[mk2, mk3]).await.assert_redirect();
    assert_eq!(setup.seats().await?, partial[..1]);

    // Membatalkan perubahan juga melepas kursi baru, dan menyisakan versi yang disetujui...
    setup
        .choose(&app, &setup.user, 7, &[mk2, mk3, mk5])
        .await
        .assert_redirect();
    setup.submit(&app, &setup.user, 8).await.assert_redirect();
    assert_eq!(setup.seats().await?, partial);
    app.delete(&change).acting_as(&setup.user).await.assert_redirect();
    assert_eq!(setup.seats().await?, partial[..1]);
    assert_eq!(setup.plan(&setup.student).await?.status, PlanStatus::Disetujui);

    Ok(())
}

#[laravel::test]
async fn a_backup_class_is_used_when_the_first_choice_is_full(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let [mk2, mk3, ..] = [0, 1, 2, 3, 4].map(|index| setup.classes[index].id);
    let backup = class(&setup.period, &setup.courses[1], "B", 1, (6, 480)).await?.id;
    // Kelas C bentrok dengan MK3, jadi tidak boleh dipakai walau kursinya ada...
    let clashing = class(&setup.period, &setup.courses[1], "C", 9, (2, 480)).await?.id;
    let save = async |revision: i32, backups: &[i64]| {
        app.put(format!("/krs/{}", setup.period.id))
            .acting_as(&setup.user)
            .json(json!({ "revision": revision, "classes": [mk2, mk3], "backups": backups }))
            .await
    };
    setup.rival(&app, mk2).await?;

    for wrong in [vec![mk3], vec![mk2], vec![backup, clashing], vec![setup.classes[3].id]] {
        save(0, &wrong).await.assert_invalid(&["plan"]);
    }

    save(0, &[clashing]).await.assert_redirect();
    setup.submit(&app, &setup.user, 1).await.assert_redirect();
    assert_eq!(setup.seats().await?, [(mk3, EnrollmentStatus::Dipesan)]);

    save(2, &[backup]).await.assert_redirect();
    setup.submit(&app, &setup.user, 3).await.assert_redirect();
    assert_eq!(
        setup.seats().await?,
        [(mk3, EnrollmentStatus::Dipesan), (backup, EnrollmentStatus::Dipesan)]
    );
    assert_eq!(setup.plan(&setup.student).await?.status, PlanStatus::Diajukan);

    Ok(())
}

#[laravel::test]
async fn plan_changes_are_limited_per_account(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let mk2 = setup.classes[0].id;

    for revision in 0..30 {
        setup
            .choose(&app, &setup.user, revision, &[mk2])
            .await
            .assert_redirect();
    }
    setup.choose(&app, &setup.user, 30, &[]).await.assert_invalid(&["plan"]);
    assert_eq!(setup.plan(&setup.student).await?.revision, 30);

    // Mahasiswa lain di jaringan yang sama tidak ikut tertahan...
    setup.rival(&app, setup.classes[1].id).await?;

    Ok(())
}

#[laravel::test]
async fn submission_needs_an_open_window_paid_fee_and_active_status(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let class = setup.classes[0].id;
    setup.choose(&app, &setup.user, 0, &[class]).await.assert_redirect();

    let akademik = account("admin_akademik").await?;
    app.delete(format!("/pembayaran/{}/{}", setup.period.id, setup.student.id))
        .acting_as(&akademik)
        .await
        .assert_redirect();
    setup.submit(&app, &setup.user, 1).await.assert_invalid(&["plan"]);
    app.post("/pembayaran")
        .acting_as(&akademik)
        .json(json!({ "academic_period_id": setup.period.id, "kind": "keringanan", "nims": ["999"] }))
        .await
        .assert_invalid(&["nims"]);
    app.post("/pembayaran")
        .acting_as(&akademik)
        .json(json!({ "academic_period_id": setup.period.id, "kind": "keringanan", "nims": [setup.student.nim] }))
        .await
        .assert_redirect();

    let mut student = Student::find_or_fail(setup.student.id).await?;
    update!(student {
        status: StudentStatus::Cuti
    })
    .await?;
    setup.submit(&app, &setup.user, 1).await.assert_invalid(&["plan"]);
    update!(student {
        status: StudentStatus::Aktif
    })
    .await?;

    // Batasnya mengikuti tanggal di kampus: 4 September 17.30 UTC sudah 5 September di WIB...
    let withdraw = format!("/krs/{}/pengajuan", setup.period.id);
    app.travel_to(date(2026, 9, 4).at(16, 30, 0, 0).in_tz("UTC")?);
    setup.submit(&app, &setup.user, 1).await.assert_redirect();
    app.delete(&withdraw).acting_as(&setup.user).await.assert_redirect();
    app.travel_to(date(2026, 9, 4).at(17, 30, 0, 0).in_tz("UTC")?);
    setup.submit(&app, &setup.user, 3).await.assert_invalid(&["plan"]);

    Ok(())
}

#[laravel::test]
async fn classes_with_participants_are_protected(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let [mk2, mk3, ..] = [0, 1, 2, 3, 4].map(|index| setup.classes[index].id);
    let operator = scoped_account("operator_prodi", None, Some(setup.program.id)).await?;
    setup.choose(&app, &setup.user, 0, &[mk2, mk3]).await.assert_redirect();
    setup.submit(&app, &setup.user, 1).await.assert_redirect();

    app.delete(format!("/kelas/{mk2}/terbit"))
        .acting_as(&operator)
        .await
        .assert_invalid(&["class"]);
    // MK3 dipindah ke jam MK2, padahal ada mahasiswa yang mengambil keduanya...
    app.put(format!("/kelas/{mk3}"))
        .acting_as(&operator)
        .json(json!({ "plan": {
            "capacity": 10,
            "lecturers": [],
            "meetings": [{ "day": 1, "starts_at": 540, "ends_at": 690, "room_id": null }]
        } }))
        .await
        .assert_invalid(&["plan.meetings"]);

    Ok(())
}

#[laravel::test]
async fn monitoring_and_fees_stay_with_their_roles(app: Application) -> laravel::Result<()> {
    let setup = setup(&app).await?;
    let elsewhere = program("521").await?;
    let operator = scoped_account("operator_prodi", None, Some(elsewhere.id)).await?;

    app.get("/pemantauan-krs")
        .acting_as(&operator)
        .await
        .assert_ok()
        .assert_dont_see(&setup.student.nim);
    app.get("/pembayaran").acting_as(&operator).await.assert_forbidden();
    app.get("/krs").acting_as(&operator).await.assert_forbidden();
    app.get("/krs").acting_as(&setup.user).await.assert_ok();
    app.get("/bimbingan")
        .acting_as(&setup.advisor_user)
        .await
        .assert_ok()
        .assert_see(&setup.student.nim);
    app.get("/pemantauan-krs")
        .acting_as(&setup.user)
        .await
        .assert_forbidden();

    Ok(())
}
