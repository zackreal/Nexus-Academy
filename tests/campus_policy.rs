use app::academics::CampusRules;
use app::models::{AuditLog, CampusPolicy, Institution, Ownership};
use laravel::db;
use laravel::testing::prelude::*;

mod support;
use support::account;

fn submission(rules: &CampusRules, base_version: i32) -> serde_json::Value {
    json!({ "rules": rules, "base_version": base_version, "reason": "Keputusan rapat senat akademik" })
}

#[laravel::test]
async fn saving_creates_a_new_version_and_keeps_the_old_one(app: Application) -> laravel::Result<()> {
    let user = account("admin_akademik").await?;
    let mut rules = CampusRules::example();
    rules.min_attendance = 80;

    app.post("/kebijakan")
        .acting_as(&user)
        .json(submission(&rules, 1))
        .await
        .assert_redirect_to("/kebijakan");

    let current = CampusPolicy::current().await?;
    assert_eq!((current.version, current.rules.min_attendance), (2, 80));
    assert_eq!(CampusPolicy::query().count().await?, 2);
    app.assert_database_has("audit_logs", json!({ "action": "kebijakan.ubah", "actor_id": user.id }))
        .await;

    Ok(())
}

#[laravel::test]
async fn rules_beyond_the_national_limit_are_refused(app: Application) -> laravel::Result<()> {
    let user = account("admin_akademik").await?;
    let mut rules = CampusRules::example();
    rules.credit_tiers[0].credits = 25;

    app.post("/kebijakan")
        .acting_as(&user)
        .json(submission(&rules, 1))
        .await
        .assert_invalid(&["credit_tiers"]);
    assert_eq!(CampusPolicy::current().await?.version, 1);

    Ok(())
}

#[laravel::test]
async fn a_stale_form_does_not_overwrite_someone_elses_change(app: Application) -> laravel::Result<()> {
    let user = account("admin_akademik").await?;
    let mut rules = CampusRules::example();
    rules.meetings = 14;
    app.post("/kebijakan")
        .acting_as(&user)
        .json(submission(&rules, 1))
        .await
        .assert_redirect();

    rules.meetings = 15;
    app.post("/kebijakan")
        .acting_as(&user)
        .json(submission(&rules, 1))
        .await
        .assert_invalid(&["base_version"]);
    assert_eq!(CampusPolicy::current().await?.rules.meetings, 14);

    Ok(())
}

#[laravel::test]
async fn readers_cannot_change_the_policy(app: Application) -> laravel::Result<()> {
    let user = account("pimpinan").await?;
    let mut rules = CampusRules::example();
    rules.meetings = 14;

    app.get("/kebijakan")
        .acting_as(&user)
        .await
        .assert_inertia()
        .equals("canManage", false);
    app.post("/kebijakan")
        .acting_as(&user)
        .json(submission(&rules, 1))
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn the_institution_can_become_public_or_private(app: Application) -> laravel::Result<()> {
    let user = account("super_admin").await?;
    assert_eq!(Institution::current().await?.ownership, None);

    app.put("/institusi")
        .acting_as(&user)
        .json(json!({ "name": "Kampus Contoh", "ownership": "swasta", "fee_term": "SPP", "timezone": "WITA" }))
        .await
        .assert_redirect_to("/institusi");

    let institution = Institution::current().await?;
    assert_eq!(
        (institution.ownership, institution.fee_term.as_str()),
        (Some(Ownership::Swasta), "SPP")
    );
    app.assert_database_has("audit_logs", json!({ "action": "institusi.ubah" }))
        .await;

    Ok(())
}

#[laravel::test]
async fn audit_history_cannot_be_rewritten(_app: Application) -> laravel::Result<()> {
    let user = account("super_admin").await?;
    app::audit::Entry::new(&user, "akun.masuk", "pengguna", user.id, &user.name)
        .record()
        .await?;

    for statement in [
        "update audit_logs set actor_name = 'x'",
        "delete from audit_logs",
        "delete from campus_policies",
    ] {
        let attempt = db::transaction(async |tx| {
            tx.query(statement).statement().await?;
            Ok(())
        })
        .await;
        assert!(attempt.is_err(), "{statement}");
    }
    assert_eq!(AuditLog::query().count().await?, 1);

    Ok(())
}
