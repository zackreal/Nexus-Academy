use std::collections::HashMap;

use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Serialize;

use super::advisees::plan_credits;
use crate::access::{self, Permission};
use crate::models::{
    AcademicAdvisor, AcademicPeriod, Institution, PlanStatus, Student, StudentStatus, StudyPlan, StudyProgram, User,
};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, serde::Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum PlanFilter {
    Belum,
    Draf,
    Diajukan,
    Dikembalikan,
    Disetujui,
}

impl PlanFilter {
    fn status(self) -> Option<PlanStatus> {
        match self {
            PlanFilter::Belum => None,
            PlanFilter::Draf => Some(PlanStatus::Draf),
            PlanFilter::Diajukan => Some(PlanStatus::Diajukan),
            PlanFilter::Dikembalikan => Some(PlanStatus::Dikembalikan),
            PlanFilter::Disetujui => Some(PlanStatus::Disetujui),
        }
    }
}

#[laravel::query]
#[derive(Serialize)]
pub struct Filters {
    #[validate(max_length(100))]
    cari: Option<String>,
    periode: Option<i64>,
    prodi: Option<i64>,
    krs: Option<PlanFilter>,
}

/// Perkembangan KRS mahasiswa aktif di program studi yang menjadi wewenang pengguna.
pub async fn index(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    let access = access::of(user.id).await?;
    access.authorize(Permission::ViewPlans)?;

    let today = Institution::today().await?;
    let visible = access.program_ids(Permission::ViewPlans).await?;
    let programs = StudyProgram::query()
        .filter(StudyProgram::id.is_in(visible.clone()))
        .order_by(StudyProgram::code)
        .get()
        .await?;
    let periods = AcademicPeriod::newest_first().await?;
    let open = periods
        .iter()
        .find(|period| period.plans_open(today))
        .map(|period| period.id);
    let period = AcademicPeriod::pick(&periods, filters.periode.or(open)).cloned();
    let period_id = period.as_ref().map_or(0, |period| period.id);

    let mut scope = Student::study_program_id.is_in(visible) & Student::status.eq(StudentStatus::Aktif);
    if let Some(program) = filters.prodi {
        scope &= Student::study_program_id.eq(program);
    }
    if let Some(period) = &period {
        scope &= Student::entry_year.le(period.start_year);
    }

    let with_plan = |status: Option<PlanStatus>| {
        let mut plans = StudyPlan::query().filter(StudyPlan::academic_period_id.eq(period_id));
        if let Some(status) = status {
            plans = plans.filter(StudyPlan::status.eq(status));
        }

        Student::id.is_in(plans.select_column(StudyPlan::student_id))
    };
    let matching = |filter: PlanFilter| match filter.status() {
        None => !with_plan(None),
        status => with_plan(status),
    };

    let mut counts = HashMap::new();
    for filter in [
        PlanFilter::Belum,
        PlanFilter::Draf,
        PlanFilter::Diajukan,
        PlanFilter::Dikembalikan,
        PlanFilter::Disetujui,
    ] {
        let count = Student::query()
            .filter(scope.clone() & matching(filter))
            .count()
            .await?;
        counts.insert(
            filter.status().map_or("belum".into(), |status| json_name(&status)),
            count,
        );
    }

    let mut query = Student::query().filter(scope).with(Student::study_program);
    if let Some(filter) = filters.krs {
        query = query.filter(matching(filter));
    }
    if let Some(text) = &filters.cari {
        query = query.filter(Student::name.contains(text) | Student::nim.starts_with(text));
    }

    let students = query.order_by(Student::nim).paginate(20).await?.appends(&filters);
    let ids: Vec<i64> = students.items().iter().map(|student| student.id).collect();
    let plans: HashMap<i64, StudyPlan> = StudyPlan::query()
        .filter(StudyPlan::academic_period_id.eq(period_id) & StudyPlan::student_id.is_in(ids.clone()))
        .get()
        .await?
        .into_iter()
        .map(|plan| (plan.student_id, plan))
        .collect();
    let advisors: HashMap<i64, String> = AcademicAdvisor::query()
        .filter(AcademicAdvisor::student_id.is_in(ids) & AcademicAdvisor::ends_on.is_null())
        .with(AcademicAdvisor::lecturer)
        .get()
        .await?
        .iter()
        .map(|row| (row.student_id, row.lecturer.name.clone()))
        .collect();
    let credits = plan_credits(plans.values().map(|plan| plan.id).collect()).await?;

    Ok(inertia::render(
        "StudyPlans/Index",
        props! {
            students => students,
            plans => plans,
            credits => credits,
            advisors => advisors,
            counts => counts,
            filters => filters,
            periods => periods,
            period => period,
            programs => programs,
        },
    ))
}

fn json_name(status: &PlanStatus) -> String {
    serde_json::to_value(status)
        .ok()
        .and_then(|value| value.as_str().map(str::to_owned))
        .unwrap_or_default()
}
