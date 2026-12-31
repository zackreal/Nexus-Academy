use app::academics::{CampusRules, CreditTier, credit_limit, national};

#[test]
fn first_year_students_never_exceed_twenty_credits() {
    let rules = CampusRules::example();

    assert_eq!(credit_limit(&rules, 1, None), 20);
    assert_eq!(credit_limit(&rules, 2, Some(400)), 20);
}

#[test]
fn later_semesters_follow_the_campus_table() {
    let rules = CampusRules::example();

    for (gpa, credits) in [
        (400, 24),
        (300, 24),
        (299, 21),
        (250, 21),
        (249, 18),
        (200, 18),
        (199, 15),
        (0, 15),
    ] {
        assert_eq!(credit_limit(&rules, 3, Some(gpa)), credits, "IPS {gpa}");
    }
}

#[test]
fn a_policy_above_the_national_limit_is_rejected_and_still_capped() {
    let mut rules = CampusRules::example();
    rules.credit_tiers[0].credits = 26;

    assert_eq!(rules.violations()[0].0, "credit_tiers");
    assert_eq!(credit_limit(&rules, 5, Some(400)), 24);
}

#[test]
fn every_student_must_be_covered_by_the_table() {
    let mut rules = CampusRules::example();
    rules.credit_tiers = vec![CreditTier {
        min_gpa: 200,
        credits: 18,
    }];
    assert!(!rules.violations().is_empty());

    rules.credit_tiers.clear();
    assert!(!rules.violations().is_empty());
}

#[test]
fn lower_gpa_never_earns_more_credits() {
    let mut rules = CampusRules::example();
    rules.credit_tiers[2].credits = 22;

    assert!(!rules.violations().is_empty());
    assert!(CampusRules::example().violations().is_empty());
}

#[test]
fn graduation_needs_credits_gpa_and_time() {
    assert!(national::may_graduate(144, 200, 16));
    assert!(!national::may_graduate(143, 400, 8));
    assert!(!national::may_graduate(150, 199, 8));
    assert!(!national::may_graduate(150, 300, 17));
}
