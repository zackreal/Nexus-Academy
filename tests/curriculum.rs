use app::models::{Course, CoursePrerequisite, Curriculum, CurriculumCourse, CurriculumStatus, Student, StudentStatus};
use laravel::model::{create, update};
use laravel::testing::prelude::*;
use serde_json::Value;

mod support;
use support::{account, course, curriculum, place, program, scoped_account};

fn placement(semester: i32, prerequisites: &[i64]) -> Value {
    json!({ "placement": { "semester": semester, "kind": "wajib_prodi", "prerequisites": prerequisites } })
}

#[laravel::test]
async fn operators_only_manage_their_own_program(app: Application) -> laravel::Result<()> {
    let own = program("511").await?;
    let other = program("521").await?;
    let operator = scoped_account("operator_prodi", None, Some(own.id)).await?;
    let own_curriculum = curriculum(&own, 2024).await?;
    let foreign = curriculum(&other, 2024).await?;

    app.get("/kurikulum")
        .acting_as(&operator)
        .await
        .assert_inertia()
        .has_count("curricula", 1);
    app.get(format!("/kurikulum/{}", own_curriculum.id))
        .acting_as(&operator)
        .await
        .assert_ok();
    app.get(format!("/kurikulum/{}", foreign.id))
        .acting_as(&operator)
        .await
        .assert_not_found();
    app.delete(format!("/kurikulum/{}", foreign.id))
        .acting_as(&operator)
        .await
        .assert_not_found();
    app.assert_model_exists(&foreign).await;

    // Mata kuliah universitas hanya boleh dibuat di tingkat universitas...
    let shared =
        json!({ "study_program_id": null, "code": "UN101", "name": "Agama", "credits": 2, "delivery": "kuliah" });
    app.post("/mata-kuliah")
        .acting_as(&operator)
        .json(&shared)
        .await
        .assert_forbidden();
    app.post("/mata-kuliah")
        .acting_as(&account("admin_akademik").await?)
        .json(&shared)
        .await
        .assert_redirect();

    let viewer = account("pimpinan").await?;
    app.post(format!("/kurikulum/{}/terbit", own_curriculum.id))
        .acting_as(&viewer)
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn prerequisites_must_come_from_an_earlier_semester(app: Application) -> laravel::Result<()> {
    let program = program("511").await?;
    let operator = scoped_account("operator_prodi", None, Some(program.id)).await?;
    let plan = curriculum(&program, 2024).await?;
    let first = place(&plan, &course(&program, "IF101", 3).await?, 1).await?;
    let second = place(&plan, &course(&program, "IF102", 3).await?, 2).await?;
    let path = |row: &CurriculumCourse| format!("/kurikulum/{}/mata-kuliah/{}", plan.id, row.id);

    app.put(path(&second))
        .acting_as(&operator)
        .json(placement(2, &[first.id]))
        .await
        .assert_redirect();
    assert_eq!(CoursePrerequisite::query().count().await?, 1);

    // Memutar balik prasyarat, atau memindahkannya ke semester yang sama, sama-sama ditolak...
    for body in [placement(1, &[second.id]), placement(1, &[first.id]), placement(2, &[])] {
        app.put(path(&first))
            .acting_as(&operator)
            .json(&body)
            .await
            .assert_invalid(&["placement.prerequisites"]);
    }

    app.put(path(&first))
        .acting_as(&operator)
        .json(placement(9, &[]))
        .await
        .assert_invalid(&["placement.semester"]);
    app.delete(path(&first))
        .acting_as(&operator)
        .await
        .assert_invalid(&["curriculum"]);
    app.assert_model_exists(&first).await;

    Ok(())
}

#[laravel::test]
async fn a_published_curriculum_is_complete_and_frozen(app: Application) -> laravel::Result<()> {
    let program = program("511").await?;
    let operator = scoped_account("operator_prodi", None, Some(program.id)).await?;
    let plan = curriculum(&program, 2024).await?;
    let publish = format!("/kurikulum/{}/terbit", plan.id);
    let mut rows = Vec::new();

    for semester in 1..=8 {
        let subject = course(&program, &format!("IF{semester}"), 18).await?;
        app.post(&publish)
            .acting_as(&operator)
            .await
            .assert_invalid(&["curriculum"]);
        rows.push(place(&plan, &subject, semester).await?);
    }

    app.post(&publish).acting_as(&operator).await.assert_redirect();
    app.assert_database_has("curricula", json!({ "id": plan.id, "status": "berlaku" }))
        .await;
    app.assert_database_has("audit_logs", json!({ "action": "kurikulum.terbitkan" }))
        .await;

    app.put(format!("/kurikulum/{}/mata-kuliah/{}", plan.id, rows[0].id))
        .acting_as(&operator)
        .json(placement(2, &[]))
        .await
        .assert_invalid(&["curriculum"]);
    app.delete(format!("/kurikulum/{}", plan.id))
        .acting_as(&operator)
        .await
        .assert_invalid(&["curriculum"]);

    // SKS ikut terkunci, tetapi salah ketik nama masih bisa dibetulkan...
    let mut form = json!({ "code": "IF1", "name": "Dasar Pemrograman", "credits": 17, "delivery": "kuliah" });
    let path = format!("/mata-kuliah/{}", rows[0].course_id);
    app.put(&path)
        .acting_as(&operator)
        .json(&form)
        .await
        .assert_invalid(&["credits"]);
    form["credits"] = json!(18);
    app.put(&path).acting_as(&operator).json(&form).await.assert_redirect();
    assert_eq!(Course::find_or_fail(rows[0].course_id).await?.name, "Dasar Pemrograman");

    Ok(())
}

#[laravel::test]
async fn a_new_version_copies_courses_and_prerequisites(app: Application) -> laravel::Result<()> {
    let program = program("511").await?;
    let operator = scoped_account("operator_prodi", None, Some(program.id)).await?;
    let source = curriculum(&program, 2020).await?;
    let first = place(&source, &course(&program, "IF101", 3).await?, 1).await?;
    let second = place(&source, &course(&program, "IF102", 3).await?, 2).await?;
    create!(CoursePrerequisite {
        curriculum_id: source.id,
        curriculum_course_id: second.id,
        prerequisite_id: first.id
    })
    .await?;

    let mut form =
        json!({ "study_program_id": program.id, "name": "Kurikulum baru", "start_year": 2020, "source_id": source.id });
    app.post("/kurikulum")
        .acting_as(&operator)
        .json(&form)
        .await
        .assert_invalid(&["start_year"]);
    form["start_year"] = json!(2026);
    app.post("/kurikulum")
        .acting_as(&operator)
        .json(&form)
        .await
        .assert_redirect();

    let copy = Curriculum::first_where(Curriculum::start_year.eq(2026))
        .await?
        .expect("salinan");
    let links = CoursePrerequisite::query()
        .filter(CoursePrerequisite::curriculum_id.eq(copy.id))
        .get()
        .await?;
    assert_eq!(copy.status, CurriculumStatus::Draf);
    assert_eq!(links.len(), 1);
    assert_eq!(
        CurriculumCourse::find_or_fail(links[0].prerequisite_id)
            .await?
            .course_id,
        first.course_id
    );

    Ok(())
}

#[laravel::test]
async fn students_open_the_curriculum_of_their_entry_year(app: Application) -> laravel::Result<()> {
    let program = program("511").await?;
    let user = account("mahasiswa").await?;
    create!(Student {
        user_id: user.id,
        study_program_id: program.id,
        nim: "245110001",
        name: "Mahasiswa",
        entry_year: 2024,
        status: StudentStatus::Aktif
    })
    .await?;
    let mut plans = Vec::new();

    for year in [2020, 2023, 2025] {
        let mut plan = curriculum(&program, year).await?;
        update!(plan {
            status: CurriculumStatus::Berlaku
        })
        .await?;
        plans.push(plan);
    }

    app.get("/kurikulum")
        .acting_as(&user)
        .await
        .assert_redirect_to(format!("/kurikulum/{}", plans[1].id));
    app.get(format!("/kurikulum/{}", plans[1].id))
        .acting_as(&user)
        .await
        .assert_ok();
    app.get(format!("/kurikulum/{}", plans[2].id))
        .acting_as(&user)
        .await
        .assert_not_found();
    app.get("/kurikulum")
        .acting_as(&account("dosen").await?)
        .await
        .assert_forbidden();

    Ok(())
}
