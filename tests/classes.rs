use app::academics::timetable::{Slot, Timetable};
use app::models::{
    AcademicPeriod, ClassMeeting, ClassSection, ClassStatus, Course, CurriculumStatus, Delivery, Lecturer,
    PeriodStatus, Room, RoomKind, StudyProgram, Term, User,
};
use laravel::model::{create, row, update};
use laravel::testing::{TestResponse, prelude::*};
use serde_json::Value;

mod support;
use support::{account, course, curriculum, lecturer, period, place, program, scoped_account};

struct Setup {
    program: StudyProgram,
    operator: User,
    period: AcademicPeriod,
    courses: [Course; 2],
    lecturers: [Lecturer; 2],
    rooms: [Room; 2],
}

async fn setup() -> laravel::Result<Setup> {
    let program = program("511").await?;
    let courses = [course(&program, "IF101", 3).await?, course(&program, "IF102", 3).await?];
    let mut plan = curriculum(&program, 2024).await?;
    place(&plan, &courses[0], 1).await?;
    place(&plan, &courses[1], 1).await?;
    update!(plan {
        status: CurriculumStatus::Berlaku
    })
    .await?;

    Ok(Setup {
        operator: scoped_account("operator_prodi", None, Some(program.id)).await?,
        period: period(2026, Term::Ganjil, PeriodStatus::Persiapan).await?,
        lecturers: [
            lecturer(&program, "Dosen Satu", None).await?,
            lecturer(&program, "Dosen Dua", None).await?,
        ],
        rooms: [room("R.1", 40).await?, room("R.2", 30).await?],
        courses,
        program,
    })
}

async fn room(code: &str, capacity: i32) -> laravel::Result<Room> {
    create!(Room {
        code,
        kind: RoomKind::Kelas,
        capacity
    })
    .await
}

fn meeting(day: i32, starts_at: i32, room: Option<&Room>) -> Value {
    json!({ "day": day, "starts_at": starts_at, "ends_at": starts_at + 150, "room_id": room.map(|room| room.id) })
}

fn plan(capacity: i32, lecturers: &[&Lecturer], meetings: &[Value]) -> Value {
    json!({
        "capacity": capacity,
        "lecturers": lecturers.iter().map(|lecturer| lecturer.id).collect::<Vec<_>>(),
        "meetings": meetings,
    })
}

impl Setup {
    async fn open(&self, app: &Application, course: usize, plan: Value) -> TestResponse {
        app.post("/kelas")
            .acting_as(&self.operator)
            .json(json!({
                "academic_period_id": self.period.id,
                "study_program_id": self.program.id,
                "course_id": self.courses[course].id,
                "plan": plan,
            }))
            .await
    }

    async fn publish(&self, app: &Application, classes: &[i64]) -> TestResponse {
        app.post("/kelas/terbit")
            .acting_as(&self.operator)
            .json(json!({ "academic_period_id": self.period.id, "classes": classes }))
            .await
    }
}

async fn newest() -> laravel::Result<ClassSection> {
    ClassSection::query()
        .order_by(ClassSection::id.desc())
        .first_or_fail()
        .await
}

#[laravel::test]
async fn rooms_and_lecturers_are_never_booked_twice(app: Application) -> laravel::Result<()> {
    let setup = setup().await?;
    let [first, second] = &setup.lecturers;
    let [large, small] = &setup.rooms;

    setup
        .open(&app, 0, plan(30, &[first], &[meeting(1, 480, Some(large))]))
        .await
        .assert_redirect();

    // Ruang sama di jam yang beririsan, lalu dosen sama di ruang lain...
    setup
        .open(&app, 1, plan(30, &[second], &[meeting(1, 600, Some(large))]))
        .await
        .assert_invalid(&["plan.meetings"]);
    setup
        .open(&app, 1, plan(30, &[second, first], &[meeting(1, 600, Some(small))]))
        .await
        .assert_invalid(&["plan.meetings"]);
    // Dua pertemuan kelas yang sama tidak boleh bertumpuk...
    setup
        .open(
            &app,
            1,
            plan(30, &[second], &[meeting(2, 480, None), meeting(2, 540, None)]),
        )
        .await
        .assert_invalid(&["plan.meetings"]);
    assert_eq!(ClassSection::query().count().await?, 1);

    // Tepat setelah kelas pertama selesai masih boleh, dan kelas kedua dari mata kuliah sama mendapat huruf B...
    setup
        .open(&app, 0, plan(30, &[first], &[meeting(1, 630, Some(large))]))
        .await
        .assert_redirect();
    assert_eq!(newest().await?.section, "B");

    // Database tetap menolak ruang ganda walaupun pemeriksaan aplikasi terlewati...
    let class = newest().await?;
    let forced = ClassMeeting::insert([row!(ClassMeeting {
        class_section_id: class.id,
        academic_period_id: setup.period.id,
        room_id: large.id,
        day: 1,
        starts_at: 500,
        ends_at: 560,
    })])
    .await;
    assert!(forced.is_err());

    Ok(())
}

#[laravel::test]
async fn capacity_hours_and_course_choice_are_checked(app: Application) -> laravel::Result<()> {
    let setup = setup().await?;
    let [first, _] = &setup.lecturers;
    let small = &setup.rooms[1];

    setup
        .open(&app, 0, plan(31, &[first], &[meeting(1, 480, Some(small))]))
        .await
        .assert_invalid(&["plan.capacity"]);
    setup
        .open(&app, 0, plan(30, &[first], &[meeting(1, 300, Some(small))]))
        .await
        .assert_invalid(&["plan.meetings"]);
    setup
        .open(&app, 0, plan(30, &[first], &[meeting(7, 480, Some(small))]))
        .await
        .assert_invalid(&["plan.meetings.0.day"]);

    let outside = course(&setup.program, "IF999", 3).await?;
    app.post("/kelas")
        .acting_as(&setup.operator)
        .json(json!({
            "academic_period_id": setup.period.id,
            "study_program_id": setup.program.id,
            "course_id": outside.id,
            "plan": plan(30, &[], &[]),
        }))
        .await
        .assert_invalid(&["course_id"]);

    let mut thesis = setup.courses[1].clone();
    update!(thesis {
        delivery: Delivery::Bimbingan
    })
    .await?;
    setup
        .open(&app, 1, plan(30, &[first], &[meeting(1, 480, None)]))
        .await
        .assert_invalid(&["plan.meetings"]);
    setup.open(&app, 1, plan(30, &[first], &[])).await.assert_redirect();
    setup.publish(&app, &[newest().await?.id]).await.assert_redirect();

    Ok(())
}

#[laravel::test]
async fn only_complete_classes_are_published(app: Application) -> laravel::Result<()> {
    let setup = setup().await?;
    let [first, second] = &setup.lecturers;
    let room = &setup.rooms[0];

    setup
        .open(&app, 0, plan(30, &[first], &[meeting(1, 480, Some(room))]))
        .await
        .assert_redirect();
    let ready = newest().await?;
    setup
        .open(&app, 1, plan(30, &[second], &[meeting(2, 480, None)]))
        .await
        .assert_redirect();
    let incomplete = newest().await?;

    // Satu kelas belum lengkap membatalkan semuanya...
    setup
        .publish(&app, &[ready.id, incomplete.id])
        .await
        .assert_invalid(&["classes"]);
    app.assert_database_missing("class_sections", json!({ "status": "terbit" }))
        .await;

    setup.publish(&app, &[ready.id]).await.assert_redirect();
    app.assert_database_has("audit_logs", json!({ "action": "kelas.terbitkan" }))
        .await;

    // Kelas yang sudah terbit tidak boleh kehilangan ruang atau dihapus sebelum ditarik...
    let path = format!("/kelas/{}", ready.id);
    app.put(&path)
        .acting_as(&setup.operator)
        .json(json!({ "plan": plan(30, &[first], &[meeting(1, 480, None)]) }))
        .await
        .assert_invalid(&["plan.meetings"]);
    assert!(
        ClassMeeting::query()
            .filter(ClassMeeting::class_section_id.eq(ready.id) & ClassMeeting::room_id.eq(room.id))
            .exists()
            .await?
    );
    app.delete(&path)
        .acting_as(&setup.operator)
        .await
        .assert_invalid(&["class"]);
    app.delete(format!("{path}/terbit"))
        .acting_as(&setup.operator)
        .await
        .assert_redirect();
    app.delete(&path).acting_as(&setup.operator).await.assert_redirect();
    app.assert_model_missing(&ready).await;

    Ok(())
}

#[laravel::test]
async fn classes_stay_inside_their_unit_and_close_with_the_period(app: Application) -> laravel::Result<()> {
    let mut setup = setup().await?;
    setup.open(&app, 0, plan(30, &[], &[])).await.assert_redirect();
    let class = newest().await?;
    let path = format!("/kelas/{}", class.id);
    let body = json!({ "plan": plan(25, &[], &[]) });

    let stranger = scoped_account("operator_prodi", None, Some(program("521").await?.id)).await?;
    app.put(&path).acting_as(&stranger).json(&body).await.assert_not_found();
    app.put(&path)
        .acting_as(&account("pimpinan").await?)
        .json(&body)
        .await
        .assert_forbidden();
    app.get("/kelas")
        .acting_as(&stranger)
        .await
        .assert_inertia()
        .has_count("classes.data", 0);

    update!(setup.period {
        status: PeriodStatus::Selesai
    })
    .await?;
    app.put(&path)
        .acting_as(&setup.operator)
        .json(&body)
        .await
        .assert_invalid(&["class"]);

    Ok(())
}

#[laravel::test]
async fn suggested_slots_are_free(app: Application) -> laravel::Result<()> {
    let setup = setup().await?;
    let [first, _] = &setup.lecturers;
    let room = &setup.rooms[0];
    setup
        .open(&app, 0, plan(30, &[first], &[meeting(1, 420, Some(room))]))
        .await
        .assert_redirect();

    let timetable = Timetable::load(setup.period.id, None).await?;
    let slots = timetable.free_slots(&[first.id], 150, 35, &setup.rooms, &[], 5);

    assert_eq!(
        slots[0],
        Slot {
            day: 1,
            starts_at: 570,
            ends_at: 720,
            room_id: Some(room.id)
        }
    );
    assert_eq!(slots.len(), 5);
    for slot in slots {
        assert!(timetable.conflicts(&[first.id], &[slot], &setup.rooms).is_empty());
    }

    app.post("/kelas/periksa")
        .acting_as(&setup.operator)
        .json(json!({
            "academic_period_id": setup.period.id,
            "capacity": 30,
            "minutes": 150,
            "lecturers": [first.id],
            "meetings": [meeting(1, 480, Some(room))],
        }))
        .await
        .assert_ok()
        .assert_json(json!({ "conflicts": [
            "Ruang R.1 dipakai IF101-A pada Senin 07.00 sampai 09.30.",
            "Dosen Satu mengajar IF101-A pada Senin 07.00 sampai 09.30.",
        ] }));

    Ok(())
}

#[laravel::test]
async fn the_nearest_period_in_preparation_is_shown_first(_app: Application) -> laravel::Result<()> {
    for (year, status) in [
        (2024, PeriodStatus::Selesai),
        (2025, PeriodStatus::Berjalan),
        (2026, PeriodStatus::Persiapan),
        (2027, PeriodStatus::Persiapan),
    ] {
        period(year, Term::Ganjil, status).await?;
    }
    let periods = AcademicPeriod::newest_first().await?;
    let year =
        |periods: &[AcademicPeriod], wanted| AcademicPeriod::pick(periods, wanted).map(|period| period.start_year);

    assert_eq!(year(&periods, None), Some(2026));
    assert_eq!(year(&periods[2..], None), Some(2025));
    assert_eq!(year(&periods[3..], None), Some(2024));
    assert_eq!(year(&periods, Some(periods[0].id)), Some(2027));

    Ok(())
}

#[laravel::test]
async fn one_period_runs_at_a_time(app: Application) -> laravel::Result<()> {
    let admin = account("admin_akademik").await?;
    let old = period(2025, Term::Genap, PeriodStatus::Berjalan).await?;
    let next = period(2026, Term::Ganjil, PeriodStatus::Persiapan).await?;
    let advance = |period: &AcademicPeriod| format!("/periode/{}/tahap", period.id);

    app.post(advance(&next))
        .acting_as(&admin)
        .await
        .assert_invalid(&["period"]);
    app.post(advance(&old)).acting_as(&admin).await.assert_redirect();
    app.post(advance(&next)).acting_as(&admin).await.assert_redirect();
    app.post(advance(&old))
        .acting_as(&admin)
        .await
        .assert_invalid(&["period"]);
    app.assert_database_has("academic_periods", json!({ "id": next.id, "status": "berjalan" }))
        .await;

    let mut form = json!({
        "start_year": 2026, "term": "genap",
        "study_plan_starts_on": "2027-01-25", "study_plan_ends_on": "2027-02-12",
        "classes_start_on": "2027-02-08", "classes_end_on": "2027-06-18",
        "grading_starts_on": "2027-06-07", "grading_ends_on": "2027-06-10",
    });
    app.post("/periode")
        .acting_as(&admin)
        .json(&form)
        .await
        .assert_invalid(&["grading_ends_on"]);
    form["grading_ends_on"] = json!("2027-07-02");
    app.post("/periode")
        .acting_as(&admin)
        .json(&form)
        .await
        .assert_redirect();
    app.post("/periode")
        .acting_as(&admin)
        .json(&form)
        .await
        .assert_invalid(&["term"]);
    app.post("/periode")
        .acting_as(&scoped_account("operator_prodi", None, Some(program("511").await?.id)).await?)
        .json(&form)
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn lecturers_and_students_only_see_published_classes(app: Application) -> laravel::Result<()> {
    let setup = setup().await?;
    let user = account("dosen").await?;
    let teacher = lecturer(&setup.program, "Dosen Tiga", Some(&user)).await?;
    let student = account("mahasiswa").await?;
    create!(app::models::Student {
        user_id: student.id,
        study_program_id: setup.program.id,
        nim: "265110001",
        name: "Mahasiswa",
        entry_year: 2026,
        status: app::models::StudentStatus::Aktif
    })
    .await?;
    setup
        .open(
            &app,
            0,
            plan(30, &[&teacher], &[meeting(1, 480, Some(&setup.rooms[0]))]),
        )
        .await
        .assert_redirect();

    let count = async |user: &User, path: &str, expected: usize| {
        app.get(path)
            .acting_as(user)
            .await
            .assert_inertia()
            .has_count("classes", expected);
    };
    count(&user, "/jadwal-mengajar", 0).await;
    count(&student, "/penawaran-kelas", 0).await;

    let mut class = newest().await?;
    update!(class {
        status: ClassStatus::Terbit
    })
    .await?;
    count(&user, "/jadwal-mengajar", 1).await;
    count(&student, "/penawaran-kelas", 1).await;

    app.get("/jadwal").acting_as(&student).await.assert_forbidden();
    app.get("/jadwal-mengajar").acting_as(&student).await.assert_forbidden();
    count(&setup.operator, "/jadwal?tampil=semester&semester=1", 1).await;

    Ok(())
}
