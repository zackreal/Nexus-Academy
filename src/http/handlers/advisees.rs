use std::collections::HashMap;

use laravel::db::Condition;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::json;

use super::study_plans::{chosen_ids, events, held};
use crate::academics::results::Record;
use crate::academics::study_plan::{Planner, credits};
use crate::access;
use crate::models::{
    AcademicAdvisor, AcademicPeriod, CampusPolicy, ClassSection, Institution, Lecturer, Student, StudentStatus,
    StudyPlan, StudyPlanItem, User,
};

#[laravel::query]
pub struct Filters {
    periode: Option<i64>,
}

/// Mahasiswa bimbingan yang sedang berjalan beserta KRS-nya di satu periode.
pub async fn index(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    laravel::abort_unless(access::of(user.id).await?.personas().contains(&"dosen"), 403)?;

    let today = Institution::today().await?;
    let periods = AcademicPeriod::newest_first().await?;
    let running = AcademicPeriod::running().await?.map(|period| period.id);
    let open = periods
        .iter()
        .find(|period| period.plans_open(today))
        .map(|period| period.id);
    let period = AcademicPeriod::pick(&periods, filters.periode.or(open).or(running)).cloned();
    let period_id = period.as_ref().map_or(0, |period| period.id);
    let students = Student::query()
        .filter(advised_by(&user).await?)
        .with(Student::study_program)
        .order_by(Student::nim)
        .get()
        .await?;
    let ids: Vec<i64> = students.iter().map(|student| student.id).collect();
    let plans: HashMap<i64, StudyPlan> = StudyPlan::query()
        .filter(StudyPlan::academic_period_id.eq(period_id) & StudyPlan::student_id.is_in(ids))
        .get()
        .await?
        .into_iter()
        .map(|plan| (plan.student_id, plan))
        .collect();
    let totals = plan_credits(plans.values().map(|plan| plan.id).collect()).await?;
    let rules = CampusPolicy::current().await?.rules;
    let mut rows = Vec::new();

    for student in &students {
        let plan = plans.get(&student.id);

        rows.push(json!({
            "student": student,
            "semester": period.as_ref().map(|period| period.semester_of(student.entry_year)),
            "gpa": Record::load(student.id).await?.summary(&rules).gpa,
            "plan": plan,
            "credits": plan.and_then(|plan| totals.get(&plan.id)),
        }));
    }

    Ok(inertia::render(
        "Advisees/Index",
        props! {
            rows => rows,
            periods => periods,
            period => period,
        },
    ))
}

pub async fn show(user: Authenticated<User>, study_plan: StudyPlan) -> laravel::Result<Page> {
    let student = Student::query()
        .filter(advised_by(&user).await? & Student::id.eq(study_plan.student_id))
        .with(Student::study_program)
        .first_or_fail()
        .await?;
    let period = AcademicPeriod::find_or_fail(study_plan.academic_period_id).await?;
    let ids = chosen_ids(study_plan.id).await?;
    let classes = ClassSection::loaded()
        .filter(ClassSection::id.is_in(ids))
        .order_by(ClassSection::id)
        .get()
        .await?;
    let approved = ClassSection::query()
        .filter(
            ClassSection::id.is_in(
                held(study_plan.id)
                    .await?
                    .iter()
                    .filter(|row| row.status == crate::models::EnrollmentStatus::Terdaftar)
                    .map(|row| row.class_section_id)
                    .collect::<Vec<_>>(),
            ),
        )
        .with(ClassSection::course)
        .get()
        .await?;
    let planner = Planner::load(&student, &period).await?;
    let warnings = planner
        .as_ref()
        .map(|planner| planner.violations(&classes.iter().collect::<Vec<_>>()))
        .unwrap_or_default();
    let summary = planner.as_ref().map(|planner| planner.record.summary(&planner.rules));

    Ok(inertia::render(
        "Advisees/Show",
        props! {
            windowOpen => period.plans_open(Institution::today().await?),
            credits => credits(&classes.iter().collect::<Vec<_>>()),
            classes => classes,
            approvedClasses => approved,
            warnings => warnings,
            summary => summary,
            limit => planner.map(|planner| planner.limit),
            events => events(study_plan.id).await?,
            plan => study_plan,
            student => student,
            period => period,
        },
    ))
}

/// Mahasiswa yang Dosen PA-nya saat ini adalah pengguna.
pub async fn advised_by(user: &User) -> laravel::Result<Condition> {
    let lecturer = Lecturer::of_user(user.id).await?.map_or(0, |lecturer| lecturer.id);

    Ok(Student::id.is_in(
        AcademicAdvisor::query()
            .filter(AcademicAdvisor::lecturer_id.eq(lecturer) & AcademicAdvisor::ends_on.is_null())
            .select_column(AcademicAdvisor::student_id),
    ) & Student::status.is_in([StudentStatus::Aktif, StudentStatus::Cuti, StudentStatus::Nonaktif]))
}

/// Jumlah SKS yang dipilih di setiap KRS.
pub async fn plan_credits(plans: Vec<i64>) -> laravel::Result<HashMap<i64, i32>> {
    let items = StudyPlanItem::query()
        .filter(StudyPlanItem::study_plan_id.is_in(plans))
        .get()
        .await?;
    let classes: HashMap<i64, i32> = ClassSection::query()
        .filter(ClassSection::id.is_in(items.iter().map(|item| item.class_section_id).collect::<Vec<_>>()))
        .with(ClassSection::course)
        .get()
        .await?
        .iter()
        .map(|class| (class.id, class.course.credits))
        .collect();
    let mut totals = HashMap::new();

    for item in items {
        *totals.entry(item.study_plan_id).or_default() += classes[&item.class_section_id];
    }

    Ok(totals)
}
