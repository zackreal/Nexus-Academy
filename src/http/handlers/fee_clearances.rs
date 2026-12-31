use std::collections::HashMap;

use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::row;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde::Serialize;
use serde_json::json;

use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{
    AcademicPeriod, FeeClearance, FeeKind, Institution, PeriodStatus, PlanStatus, Student, StudentStatus, StudyPlan,
    User,
};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, serde::Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum FeeFilter {
    Belum,
    Sudah,
}

#[laravel::query]
#[derive(Serialize)]
pub struct Filters {
    #[validate(max_length(100))]
    cari: Option<String>,
    periode: Option<i64>,
    biaya: Option<FeeFilter>,
}

pub async fn index(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    authorize(&user).await?;

    let periods = AcademicPeriod::newest_first().await?;
    let period = AcademicPeriod::pick(&periods, filters.periode).cloned();
    let period_id = period.as_ref().map_or(0, |period| period.id);
    let cleared = || {
        Student::id.is_in(
            FeeClearance::query()
                .filter(FeeClearance::academic_period_id.eq(period_id))
                .select_column(FeeClearance::student_id),
        )
    };
    let active = Student::status.eq(StudentStatus::Aktif);
    let mut query = Student::query().filter(active.clone()).with(Student::study_program);

    if let Some(text) = &filters.cari {
        query = query.filter(Student::name.contains(text) | Student::nim.starts_with(text));
    }
    match filters.biaya {
        Some(FeeFilter::Sudah) => query = query.filter(cleared()),
        Some(FeeFilter::Belum) => query = query.filter(!cleared()),
        None => {}
    }

    let students = query.order_by(Student::nim).paginate(20).await?.appends(&filters);
    let kinds: HashMap<i64, FeeKind> = FeeClearance::query()
        .filter(
            FeeClearance::academic_period_id.eq(period_id)
                & FeeClearance::student_id.is_in(students.items().iter().map(|student| student.id).collect::<Vec<_>>()),
        )
        .get()
        .await?
        .iter()
        .map(|row| (row.student_id, row.kind))
        .collect();

    Ok(inertia::render(
        "Fees/Index",
        props! {
            students => students,
            kinds => kinds,
            clearedCount => Student::query().filter(active.clone() & cleared()).count().await?,
            activeCount => Student::query().filter(active).count().await?,
            feeTerm => Institution::current().await?.fee_term,
            filters => filters,
            periods => periods,
            period => period,
        },
    ))
}

#[laravel::input]
#[validate(authenticated)]
pub struct Clearance {
    academic_period_id: i64,
    kind: FeeKind,
    #[validate(required, max_items(1000), distinct, label = "NIM")]
    nims: Vec<String>,
}

/// Mencatat banyak mahasiswa sekaligus. Satu NIM yang tidak dikenal membatalkan semuanya.
pub async fn store(user: Authenticated<User>, form: Valid<Clearance>) -> laravel::Result<Redirect> {
    authorize(&user).await?;

    db::transaction(async |_| {
        let period = open_period(form.academic_period_id).await?;
        let students = Student::query()
            .filter(Student::nim.is_in(form.nims.clone()))
            .get()
            .await?;
        let unknown: Vec<&str> = form
            .nims
            .iter()
            .filter(|nim| !students.iter().any(|student| student.nim == **nim))
            .map(String::as_str)
            .take(5)
            .collect();

        if !unknown.is_empty() {
            invalid!(nims => format!("NIM ini tidak ditemukan: {}.", unknown.join(", ")));
        }

        FeeClearance::upsert(
            students.iter().map(|student| {
                row!(FeeClearance {
                    student_id: student.id,
                    academic_period_id: period.id,
                    kind: form.kind,
                    recorded_by: user.id,
                })
            }),
            (FeeClearance::student_id, FeeClearance::academic_period_id),
            (FeeClearance::kind, FeeClearance::recorded_by),
        )
        .await?;

        Entry::new(
            &user,
            "biaya.catat",
            "biaya",
            period.id,
            format!("{} mahasiswa, {}", students.len(), period.name()),
        )
        .change(json!(null), json!({ "status": form.kind, "nim": form.nims }))
        .record()
        .await
    })
    .await?;

    inertia::flash("toast", format!("{} mahasiswa dicatat.", form.nims.len()))?;

    Ok(Redirect::back())
}

pub async fn destroy(
    user: Authenticated<User>,
    academic_period: AcademicPeriod,
    student: Student,
) -> laravel::Result<Redirect> {
    authorize(&user).await?;

    db::transaction(async |_| {
        let period = open_period(academic_period.id).await?;
        let Some(clearance) = FeeClearance::first_where(
            FeeClearance::student_id.eq(student.id) & FeeClearance::academic_period_id.eq(period.id),
        )
        .await?
        else {
            invalid!(student => "Catatan ini sudah tidak ada.");
        };

        if StudyPlan::query()
            .filter(
                StudyPlan::student_id.eq(student.id)
                    & StudyPlan::academic_period_id.eq(period.id)
                    & StudyPlan::status.is_in([PlanStatus::Diajukan, PlanStatus::Disetujui]),
            )
            .exists()
            .await?
        {
            invalid!(student => "KRS mahasiswa ini sudah diajukan, jadi catatannya tidak bisa dihapus.");
        }

        let kind = clearance.kind;
        clearance.delete().await?;

        Entry::new(
            &user,
            "biaya.hapus",
            "biaya",
            student.id,
            format!("{} {}, {}", student.nim, student.name, period.name()),
        )
        .change(json!({ "status": kind }), json!(null))
        .record()
        .await
    })
    .await?;

    inertia::flash("toast", "Catatan pembayaran dihapus.")?;

    Ok(Redirect::back())
}

async fn authorize(user: &User) -> laravel::Result<()> {
    access::of(user.id).await?.authorize_university(Permission::ManageFees)
}

async fn open_period(id: i64) -> laravel::Result<AcademicPeriod> {
    let period = AcademicPeriod::find_or_fail(id).await?;

    if period.status == PeriodStatus::Selesai {
        invalid!(academic_period_id => "Periode ini sudah selesai.");
    }

    Ok(period)
}
