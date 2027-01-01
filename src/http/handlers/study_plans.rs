use std::collections::HashMap;

use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, row, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use crate::academics::study_plan::{Planner, credits};
use crate::access;
use crate::models::{
    AcademicAdvisor, AcademicPeriod, CampusPolicy, ClassEnrollment, ClassSection, EnrollmentStatus, FeeClearance,
    Institution, PlanAction, PlanStatus, Student, StudentStatus, StudyPlan, StudyPlanEvent, StudyPlanItem, User,
};

#[laravel::query]
pub struct Filters {
    periode: Option<i64>,
}

pub async fn show(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    laravel::abort_unless(access::of(user.id).await?.personas().contains(&"mahasiswa"), 403)?;

    let today = Institution::today().await?;
    let periods = AcademicPeriod::newest_first().await?;
    let running = AcademicPeriod::running().await?.map(|period| period.id);
    let open = periods
        .iter()
        .find(|period| period.plans_open(today))
        .map(|period| period.id);
    let period = AcademicPeriod::pick(&periods, filters.periode.or(open).or(running)).cloned();
    let student = Student::first_where(Student::user_id.eq(user.id)).await?;
    let planner = match (&student, &period) {
        (Some(student), Some(period)) => Planner::load(student, period).await?,
        _ => None,
    };
    let (Some(student), Some(period), Some(planner)) = (student, period, planner) else {
        return Ok(inertia::render("StudyPlans/Unavailable", props! {}));
    };

    let plan =
        StudyPlan::first_where(StudyPlan::student_id.eq(student.id) & StudyPlan::academic_period_id.eq(period.id))
            .await?;
    let plan_id = plan.as_ref().map_or(0, |plan| plan.id);
    let items = items(plan_id).await?;
    let classes = planner.offered().await?;
    let seats = ClassEnrollment::seats(classes.iter().map(|class| class.id).collect()).await?;
    let obstacles: HashMap<i64, String> = classes
        .iter()
        .filter_map(|class| Some((class.course_id, planner.obstacle(class.course_id)?)))
        .collect();
    let details: HashMap<i64, _> = planner
        .courses
        .iter()
        .map(|row| (row.course_id, json!({ "semester": row.semester, "kind": row.kind })))
        .collect();
    let fee = FeeClearance::first_where(
        FeeClearance::student_id.eq(student.id) & FeeClearance::academic_period_id.eq(period.id),
    )
    .await?;

    Ok(inertia::render(
        "StudyPlans/Show",
        props! {
            windowOpen => period.plans_open(today),
            upcoming => today < period.study_plan_starts_on,
            plan => plan,
            chosen => items.iter().map(|item| item.class_section_id).collect::<Vec<_>>(),
            backups => items.iter().filter_map(|item| item.backup_class_section_id).collect::<Vec<_>>(),
            held => held(plan_id).await?.iter().map(|row| json!({
                "class_section_id": row.class_section_id,
                "status": row.status,
            })).collect::<Vec<_>>(),
            events => events(plan_id).await?,
            classes => classes,
            seats => seats,
            obstacles => obstacles,
            details => details,
            limit => planner.limit,
            feeRequired => planner.rules.fee_required_for_plan,
            feeTerm => Institution::current().await?.fee_term,
            fee => fee.map(|fee| fee.kind),
            advisor => AcademicAdvisor::current(student.id).await?.map(|row| row.lecturer.name.clone()),
            studentStatus => student.status,
            period => period,
            periods => periods,
        },
    ))
}

#[laravel::input]
#[validate(authenticated)]
pub struct Choice {
    revision: i32,
    #[serde(default)]
    #[validate(max_items(20), distinct, label = "kelas")]
    classes: Vec<i64>,
    /// Paling banyak satu kelas cadangan untuk setiap mata kuliah yang dipilih.
    #[serde(default)]
    #[validate(max_items(20), distinct, label = "kelas cadangan")]
    backups: Vec<i64>,
}

/// Menyimpan seluruh pilihan sebagai draf. Kursi yang sudah didapat dilepas bila kelasnya tidak dipilih lagi.
pub async fn update(
    user: Authenticated<User>,
    academic_period: AcademicPeriod,
    form: Valid<Choice>,
) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
        let (student, period) = open_plan(&user, academic_period.id).await?;
        let mut plan = match find(&student, &period).await? {
            Some(plan) => plan,
            None => {
                create!(StudyPlan {
                    student_id: student.id,
                    academic_period_id: period.id,
                    status: PlanStatus::Draf
                })
                .await?
            }
        };

        ensure_current(&plan, form.revision)?;
        ensure_editable(&plan)?;

        let planner = planner(&student, &period).await?;
        let offered = planner.offered().await?;
        let chosen = ensure_valid(&planner, &offered, &form.classes)?;
        let backups = pair_backups(&chosen, &offered, &form.backups)?;

        fill(&plan, &form.classes, &backups).await?;
        ClassEnrollment::query()
            .filter(
                ClassEnrollment::study_plan_id.eq(plan.id)
                    & ClassEnrollment::status.eq(EnrollmentStatus::Dipesan)
                    & !ClassEnrollment::class_section_id.is_in(form.classes.clone()),
            )
            .delete()
            .await?;
        update!(plan { revision += 1 }).await?;

        Ok(())
    })
    .await?;

    Ok(Redirect::back())
}

/// Mengunci periode dan baris mahasiswa, lalu memastikan KRS sedang bisa diubah.
/// Kunci periode bersifat berbagi: KRS lain tetap jalan, tetapi perubahan kelas harus menunggu.
pub async fn open_plan(user: &User, period_id: i64) -> laravel::Result<(Student, AcademicPeriod)> {
    let period = AcademicPeriod::query()
        .filter(AcademicPeriod::id.eq(period_id))
        .shared_lock()
        .first_or_fail()
        .await?;
    let student = Student::query()
        .filter(Student::user_id.eq(user.id))
        .lock_for_no_key_update()
        .first_or_fail()
        .await?;

    if !period.plans_open(Institution::today().await?) {
        invalid!(plan => format!("KRS {} sedang tidak dibuka.", period.name()));
    }
    if student.status != StudentStatus::Aktif {
        invalid!(plan => "KRS hanya bisa diisi mahasiswa berstatus aktif.");
    }

    Ok((student, period))
}

pub async fn find(student: &Student, period: &AcademicPeriod) -> laravel::Result<Option<StudyPlan>> {
    StudyPlan::first_where(StudyPlan::student_id.eq(student.id) & StudyPlan::academic_period_id.eq(period.id)).await
}

pub fn ensure_current(plan: &StudyPlan, revision: i32) -> laravel::Result<()> {
    if plan.revision != revision {
        invalid!(revision => "KRS ini baru saja diubah dari perangkat lain. Muat ulang halaman untuk melihat versi terbaru.");
    }

    Ok(())
}

fn ensure_editable(plan: &StudyPlan) -> laravel::Result<()> {
    match plan.status {
        PlanStatus::Draf | PlanStatus::Dikembalikan => Ok(()),
        PlanStatus::Diajukan => {
            invalid!(plan => "KRS sedang diperiksa Dosen PA. Tarik pengajuan dulu untuk mengubahnya.")
        }
        PlanStatus::Disetujui => invalid!(plan => "KRS sudah disetujui. Mulai perubahan KRS untuk mengubahnya."),
    }
}

pub async fn planner(student: &Student, period: &AcademicPeriod) -> laravel::Result<Planner> {
    match Planner::load(student, period).await? {
        Some(planner) => Ok(planner),
        None => invalid!(plan => "Kurikulum untuk angkatan Anda belum terbit. Hubungi program studi."),
    }
}

pub fn ensure_valid<'a>(
    planner: &Planner,
    offered: &'a [ClassSection],
    ids: &[i64],
) -> laravel::Result<Vec<&'a ClassSection>> {
    let chosen: Vec<&ClassSection> = offered.iter().filter(|class| ids.contains(&class.id)).collect();

    if chosen.len() != ids.len() {
        invalid!(plan => "Ada kelas yang sudah tidak dibuka. Muat ulang halaman, lalu pilih kelas lain.");
    }

    let violations = planner.violations(&chosen);

    if !violations.is_empty() {
        invalid!(plan => violations.join(" "));
    }

    Ok(chosen)
}

/// Memasangkan setiap kelas pilihan dengan cadangannya. Cadangan harus kelas lain dari mata kuliah yang sama.
fn pair_backups(
    chosen: &[&ClassSection],
    offered: &[ClassSection],
    backups: &[i64],
) -> laravel::Result<HashMap<i64, i64>> {
    let mut pairs = HashMap::new();

    for id in backups {
        let class = offered
            .iter()
            .find(|backup| backup.id == *id)
            .and_then(|backup| chosen.iter().find(|class| class.course_id == backup.course_id));

        match class {
            Some(class) if class.id != *id && pairs.insert(class.id, *id).is_none() => {}
            _ => invalid!(plan => "Kelas cadangan tidak cocok dengan kelas pilihan. Muat ulang halaman."),
        }
    }

    Ok(pairs)
}

pub async fn items(plan_id: i64) -> laravel::Result<Vec<StudyPlanItem>> {
    StudyPlanItem::query()
        .filter(StudyPlanItem::study_plan_id.eq(plan_id))
        .order_by(StudyPlanItem::id)
        .get()
        .await
}

pub async fn chosen_ids(plan_id: i64) -> laravel::Result<Vec<i64>> {
    Ok(items(plan_id).await?.iter().map(|item| item.class_section_id).collect())
}

pub async fn held(plan_id: i64) -> laravel::Result<Vec<ClassEnrollment>> {
    ClassEnrollment::query()
        .filter(ClassEnrollment::study_plan_id.eq(plan_id))
        .order_by(ClassEnrollment::id)
        .get()
        .await
}

pub async fn events(plan_id: i64) -> laravel::Result<Vec<StudyPlanEvent>> {
    StudyPlanEvent::query()
        .filter(StudyPlanEvent::study_plan_id.eq(plan_id))
        .order_by(StudyPlanEvent::id.desc())
        .get()
        .await
}

pub async fn fill(plan: &StudyPlan, classes: &[i64], backups: &HashMap<i64, i64>) -> laravel::Result<()> {
    StudyPlanItem::query()
        .filter(StudyPlanItem::study_plan_id.eq(plan.id))
        .delete()
        .await?;

    if !classes.is_empty() {
        StudyPlanItem::insert(classes.iter().map(|class| {
            row!(StudyPlanItem {
                study_plan_id: plan.id,
                class_section_id: *class,
                backup_class_section_id: backups.get(class).copied(),
            })
        }))
        .await?;
    }

    Ok(())
}

/// Melepas kursi yang baru dipesan. Kursi dari versi yang sudah disetujui tidak ikut dilepas.
pub async fn release(plan: &StudyPlan) -> laravel::Result<()> {
    ClassEnrollment::query()
        .filter(ClassEnrollment::study_plan_id.eq(plan.id) & ClassEnrollment::status.eq(EnrollmentStatus::Dipesan))
        .delete()
        .await?;

    Ok(())
}

pub async fn remember(user: &User, plan: &StudyPlan, action: PlanAction, note: Option<&str>) -> laravel::Result<()> {
    let classes = ClassSection::query()
        .filter(ClassSection::id.is_in(chosen_ids(plan.id).await?))
        .with(ClassSection::course)
        .get()
        .await?;

    create!(StudyPlanEvent {
        study_plan_id: plan.id,
        actor_id: user.id,
        actor_name: &user.name,
        action,
        classes: json!(classes.iter().map(|class| class.label()).collect::<Vec<_>>()),
        credits: credits(&classes.iter().collect::<Vec<_>>()),
        note: note.map(str::to_owned),
    })
    .await?;

    Ok(())
}

/// Biaya yang belum beres menahan pengajuan, bukan pengisian draf.
pub async fn ensure_paid(student: &Student, period: &AcademicPeriod) -> laravel::Result<()> {
    if CampusPolicy::current().await?.rules.fee_required_for_plan
        && !FeeClearance::query()
            .filter(FeeClearance::student_id.eq(student.id) & FeeClearance::academic_period_id.eq(period.id))
            .exists()
            .await?
    {
        let term = Institution::current().await?.fee_term;
        invalid!(plan => format!("{term} belum tercatat lunas. Pilihan kelas tetap tersimpan."));
    }

    Ok(())
}
