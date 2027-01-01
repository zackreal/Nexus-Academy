use app::models::{
    AcademicAdvisor, Employment, Faculty, Institution, Lecturer, Student, StudentStatus, StudyProgram, User,
};
use laravel::model::{create, update};
use laravel::testing::prelude::*;
use laravel::time::civil::date;

mod support;
use support::{account, grant, role_id, scoped_account};

struct Campus {
    engineering: Faculty,
    informatics: StudyProgram,
    in_informatics: Student,
    in_electrical: Student,
    in_nursing: Student,
}

async fn campus() -> laravel::Result<Campus> {
    let institution_id = Institution::current().await?.id;
    let engineering = create!(Faculty {
        institution_id,
        code: "FT",
        name: "Teknik"
    })
    .await?;
    let health = create!(Faculty {
        institution_id,
        code: "FIK",
        name: "Kesehatan"
    })
    .await?;
    let informatics = program(&engineering, "511").await?;
    let electrical = program(&engineering, "513").await?;
    let nursing = program(&health, "531").await?;

    Ok(Campus {
        in_informatics: student(&informatics, "245110001").await?,
        in_electrical: student(&electrical, "245130001").await?,
        in_nursing: student(&nursing, "245310001").await?,
        engineering,
        informatics,
    })
}

async fn program(faculty: &Faculty, code: &str) -> laravel::Result<StudyProgram> {
    create!(StudyProgram {
        faculty_id: faculty.id,
        code,
        name: code,
        degree: "S1"
    })
    .await
}

async fn student(program: &StudyProgram, nim: &str) -> laravel::Result<Student> {
    create!(Student {
        study_program_id: program.id,
        nim,
        name: nim,
        entry_year: 2024,
        status: StudentStatus::Aktif
    })
    .await
}

async fn sees(app: &Application, user: &User, student: &Student) -> bool {
    app.get(format!("/mahasiswa/{}", student.id))
        .acting_as(user)
        .await
        .status()
        .as_u16()
        == 200
}

#[laravel::test]
async fn staff_only_see_students_in_their_own_unit(app: Application) -> laravel::Result<()> {
    let campus = campus().await?;
    let faculty = scoped_account("admin_fakultas", Some(campus.engineering.id), None).await?;
    let operator = scoped_account("operator_prodi", None, Some(campus.informatics.id)).await?;
    let academic = account("admin_akademik").await?;

    let cases = [
        (&faculty, [true, true, false]),
        (&operator, [true, false, false]),
        (&academic, [true, true, true]),
    ];

    for (user, expected) in cases {
        let seen = [
            sees(&app, user, &campus.in_informatics).await,
            sees(&app, user, &campus.in_electrical).await,
            sees(&app, user, &campus.in_nursing).await,
        ];
        assert_eq!(seen, expected);
        app.get("/mahasiswa")
            .acting_as(user)
            .await
            .assert_inertia()
            .has_count("students.data", expected.iter().filter(|seen| **seen).count());
    }

    Ok(())
}

#[laravel::test]
async fn an_assignment_without_its_unit_grants_nothing(app: Application) -> laravel::Result<()> {
    let campus = campus().await?;
    let broken = account("admin_fakultas").await?;

    assert!(!sees(&app, &broken, &campus.in_informatics).await);

    Ok(())
}

#[laravel::test]
async fn students_only_see_themselves(app: Application) -> laravel::Result<()> {
    let mut campus = campus().await?;
    let user = account("mahasiswa").await?;
    update!(campus.in_informatics { user_id: user.id }).await?;

    assert!(sees(&app, &user, &campus.in_informatics).await);
    assert!(!sees(&app, &user, &campus.in_electrical).await);

    Ok(())
}

#[laravel::test]
async fn advisors_lose_access_when_their_assignment_ends(app: Application) -> laravel::Result<()> {
    let campus = campus().await?;
    let user = account("dosen").await?;
    let lecturer = create!(Lecturer {
        user_id: user.id,
        study_program_id: campus.informatics.id,
        name: "Dosen",
        employment: Employment::Tetap,
    })
    .await?;
    let mut assignment = create!(AcademicAdvisor {
        student_id: campus.in_informatics.id,
        lecturer_id: lecturer.id,
        starts_on: date(2026, 9, 1),
    })
    .await?;

    assert!(sees(&app, &user, &campus.in_informatics).await);
    assert!(!sees(&app, &user, &campus.in_electrical).await);

    update!(assignment {
        ends_on: date(2026, 12, 1)
    })
    .await?;
    assert!(!sees(&app, &user, &campus.in_informatics).await);

    Ok(())
}

#[laravel::test]
async fn each_role_only_opens_its_own_pages(app: Application) -> laravel::Result<()> {
    let cases = [
        (
            "super_admin",
            ["/pengguna", "/audit", "/institusi", "/kebijakan"],
            [200, 200, 200, 200],
        ),
        (
            "admin_akademik",
            ["/pengguna", "/audit", "/institusi", "/kebijakan"],
            [403, 403, 403, 200],
        ),
        (
            "pimpinan",
            ["/pengguna", "/audit", "/institusi", "/kebijakan"],
            [403, 403, 403, 200],
        ),
        (
            "dosen",
            ["/pengguna", "/audit", "/institusi", "/kebijakan"],
            [403, 403, 403, 403],
        ),
        (
            "mahasiswa",
            ["/pengguna", "/audit", "/institusi", "/kebijakan"],
            [403, 403, 403, 403],
        ),
    ];

    for (role, paths, expected) in cases {
        let user = account(role).await?;

        for (path, status) in paths.into_iter().zip(expected) {
            assert_eq!(
                app.get(path).acting_as(&user).await.status().as_u16(),
                status,
                "{role} membuka {path}"
            );
        }
    }

    Ok(())
}

#[laravel::test]
async fn nobody_can_promote_themselves(app: Application) -> laravel::Result<()> {
    let user = account("admin_akademik").await?;
    let role = role_id("super_admin").await?;

    app.post(format!("/pengguna/{}/peran", user.id))
        .acting_as(&user)
        .password_confirmed()
        .form([("role_id", role.to_string())])
        .await
        .assert_forbidden();
    app.assert_database_missing("role_assignments", json!({ "user_id": user.id, "role_id": role }))
        .await;

    Ok(())
}

#[laravel::test]
async fn granting_and_revoking_a_role_is_audited(app: Application) -> laravel::Result<()> {
    let campus = campus().await?;
    let admin = account("super_admin").await?;
    let user = User::factory().create().await?;
    let role = role_id("operator_prodi").await?;
    let path = format!("/pengguna/{}/peran", user.id);

    app.post(&path)
        .acting_as(&admin)
        .password_confirmed()
        .form([("role_id", role.to_string())])
        .await
        .assert_invalid(&["study_program_id"]);

    let form = [
        ("role_id", role.to_string()),
        ("study_program_id", campus.informatics.id.to_string()),
    ];
    app.post(&path)
        .acting_as(&admin)
        .password_confirmed()
        .form(form.clone())
        .await
        .assert_valid(&["role_id"]);
    app.post(&path)
        .acting_as(&admin)
        .password_confirmed()
        .form(form)
        .await
        .assert_invalid(&["role_id"]);
    app.assert_database_has(
        "audit_logs",
        json!({ "action": "pengguna.beri_peran", "actor_id": admin.id }),
    )
    .await;

    let assignment = app::models::RoleAssignment::query()
        .filter(app::models::RoleAssignment::user_id.eq(user.id))
        .first_or_fail()
        .await?;
    app.delete(format!("{path}/{}", assignment.id))
        .acting_as(&admin)
        .password_confirmed()
        .await
        .assert_redirect();
    app.assert_model_missing(&assignment).await;
    app.assert_database_has("audit_logs", json!({ "action": "pengguna.cabut_peran" }))
        .await;

    Ok(())
}

#[laravel::test]
async fn the_last_super_admin_is_protected(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let admin = {
        let mut admin = admin;
        update!(admin {
            two_factor: &laravel::auth::TwoFactorCredentials::generate()?
        })
        .await?;
        admin
    };
    let own = grant(&admin, "super_admin", None, None).await?;
    let path = format!("/pengguna/{}/peran/{}", admin.id, own.id);

    app.delete(&path)
        .acting_as(&admin)
        .password_confirmed()
        .await
        .assert_invalid(&["account"]);
    app.assert_model_exists(&own).await;

    app.post(format!("/pengguna/{}/nonaktif", admin.id))
        .acting_as(&admin)
        .password_confirmed()
        .form([("reason", "Mencoba menutup akun sendiri")])
        .await
        .assert_invalid(&["account"]);

    account("super_admin").await?;
    app.delete(&path)
        .acting_as(&admin)
        .password_confirmed()
        .await
        .assert_redirect();
    app.assert_model_missing(&own).await;

    Ok(())
}
