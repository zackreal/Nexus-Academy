use std::collections::HashMap;

use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, row};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde::Serialize;
use serde_json::json;

use crate::academics::CampusRules;
use crate::academics::attendance::{self, Course as Progress, Summary};
use crate::academics::grading::{self, DEFAULT_COMPONENTS, MAX_SCORE, final_score, teaching_position};
use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{
    AcademicPeriod, AssessmentComponent, AssessmentScore, CampusPolicy, ClassEnrollment, ClassLecturer, ClassSection,
    ClassStatus, CorrectionStatus, EnrollmentStatus, FinalGrade, GradeCorrection, GradeSheet, Institution, Lecturer,
    PeriodStatus, SheetStatus, StudyProgram, User,
};

#[laravel::query]
#[derive(Serialize)]
pub struct Filters {
    periode: Option<i64>,
    prodi: Option<i64>,
    status: Option<SheetStatus>,
}

/// Kelas yang diampu dosen yang sedang masuk, beserta kelengkapan nilainya.
pub async fn index(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    laravel::abort_unless(access::of(user.id).await?.personas().contains(&"dosen"), 403)?;

    let lecturer = Lecturer::of_user(user.id).await?.map_or(0, |lecturer| lecturer.id);
    let taught = ClassLecturer::query()
        .filter(ClassLecturer::lecturer_id.eq(lecturer))
        .pluck(ClassLecturer::class_section_id)
        .await?;

    list(filters, None, Some(taught)).await
}

/// Kelas di program studi yang nilainya diperiksa dan dikunci pengguna.
pub async fn review(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    let access = access::of(user.id).await?;
    access.authorize(Permission::LockGrades)?;

    list(filters, Some(access.program_ids(Permission::LockGrades).await?), None).await
}

async fn list(filters: Filters, programs: Option<Vec<i64>>, taught: Option<Vec<i64>>) -> laravel::Result<Page> {
    let periods = AcademicPeriod::newest_first().await?;
    let running = AcademicPeriod::running().await?.map(|period| period.id);
    let period = AcademicPeriod::pick(&periods, filters.periode.or(running)).cloned();
    let reviewing = programs.is_some();
    let mut query = ClassSection::loaded().filter(
        ClassSection::academic_period_id.eq(period.as_ref().map_or(0, |period| period.id))
            & ClassSection::status.eq(ClassStatus::Terbit),
    );

    if let Some(programs) = &programs {
        query = query.filter(ClassSection::study_program_id.is_in(programs.clone()));
    }
    if let Some(taught) = taught {
        query = query.filter(ClassSection::id.is_in(taught));
    }
    if let Some(program) = filters.prodi {
        query = query.filter(ClassSection::study_program_id.eq(program));
    }

    let classes = query
        .order_by(ClassSection::course_id)
        .order_by(ClassSection::section)
        .get()
        .await?;
    let ids: Vec<i64> = classes.iter().map(|class| class.id).collect();
    let sheets: HashMap<i64, SheetStatus> = GradeSheet::query()
        .filter(GradeSheet::class_section_id.is_in(ids.clone()))
        .get()
        .await?
        .iter()
        .map(|sheet| (sheet.class_section_id, sheet.status))
        .collect();
    let mut students: HashMap<i64, i64> = HashMap::new();
    let mut graded: HashMap<i64, i64> = HashMap::new();
    let mut parts: HashMap<i64, usize> = HashMap::new();
    let enrollments = ClassEnrollment::query()
        .filter(
            ClassEnrollment::class_section_id.is_in(ids.clone())
                & ClassEnrollment::status.eq(EnrollmentStatus::Terdaftar),
        )
        .get()
        .await?;
    let mut filled: HashMap<i64, usize> = HashMap::new();

    for component in AssessmentComponent::query()
        .filter(AssessmentComponent::class_section_id.is_in(ids))
        .get()
        .await?
    {
        *parts.entry(component.class_section_id).or_default() += 1;
    }
    for id in AssessmentScore::query()
        .filter(AssessmentScore::class_enrollment_id.is_in(enrollments.iter().map(|row| row.id).collect::<Vec<_>>()))
        .pluck(AssessmentScore::class_enrollment_id)
        .await?
    {
        *filled.entry(id).or_default() += 1;
    }
    for row in &enrollments {
        *students.entry(row.class_section_id).or_default() += 1;
        if filled
            .get(&row.id)
            .is_some_and(|count| Some(count) == parts.get(&row.class_section_id))
        {
            *graded.entry(row.class_section_id).or_default() += 1;
        }
    }

    let rows: Vec<_> = classes
        .iter()
        .map(|class| {
            json!({
                "id": class.id,
                "section": class,
                "students": students.get(&class.id).unwrap_or(&0),
                "graded": graded.get(&class.id).unwrap_or(&0),
                "status": sheets.get(&class.id).unwrap_or(&SheetStatus::Terbuka),
            })
        })
        .filter(|row| filters.status.is_none_or(|status| row["status"] == json!(status)))
        .collect();

    Ok(inertia::render(
        "Grades/Index",
        props! {
            rows => rows,
            reviewing => reviewing,
            programs => match programs {
                Some(ids) => StudyProgram::query().filter(StudyProgram::id.is_in(ids)).order_by(StudyProgram::code).get().await?,
                None => Vec::new(),
            },
            filters => filters,
            periods => periods,
            period => period,
        },
    ))
}

#[derive(Serialize)]
struct Row {
    enrollment_id: i64,
    nim: String,
    name: String,
    scores: Vec<Option<i32>>,
    attendance: Summary,
    grade: Option<FinalGrade>,
    correcting: bool,
}

pub async fn show(user: Authenticated<User>, class_section: ClassSection) -> laravel::Result<Page> {
    let position = teaching_position(user.id, class_section.id).await?;
    let reviewer = reviews(&user, &class_section).await?;
    laravel::abort_unless(position.is_some() || reviewer, 404)?;

    let class = ClassSection::loaded()
        .filter(ClassSection::id.eq(class_section.id))
        .first_or_fail()
        .await?;
    let period = AcademicPeriod::find_or_fail(class.academic_period_id).await?;
    let today = Institution::today().await?;
    let sheet = grading::sheet(class.id).await?;
    let status = sheet.as_ref().map_or(SheetStatus::Terbuka, |sheet| sheet.status);
    let components = grading::components(class.id).await?;
    // Nilai yang belum dikirim hanya terlihat oleh pengampunya...
    let hidden = position.is_none() && status == SheetStatus::Terbuka;

    Ok(inertia::render(
        "Grades/Show",
        props! {
            rows => if hidden { Vec::new() } else { rows(class.id, &components).await? },
            components => if components.is_empty() {
                DEFAULT_COMPONENTS.iter().map(|(name, weight)| json!({ "id": null, "name": name, "weight": weight })).collect::<Vec<_>>()
            } else {
                components.iter().map(|part| json!({ "id": part.id, "name": part.name, "weight": part.weight })).collect()
            },
            scale => rules_for(sheet.as_ref()).await?.grade_scale,
            status => status,
            note => sheet.and_then(|sheet| sheet.note),
            hidden => hidden,
            canFill => position.is_some() && status == SheetStatus::Terbuka && fillable(&period, today).is_none(),
            blocked => fillable(&period, today),
            canSubmit => position == Some(1),
            submissionOpen => (period.grading_starts_on..=period.grading_ends_on).contains(&today),
            canReview => reviewer && status == SheetStatus::Dikirim,
            teaches => position.is_some(),
            section => class,
            period => period,
        },
    ))
}

async fn rows(class_id: i64, components: &[AssessmentComponent]) -> laravel::Result<Vec<Row>> {
    let participants = grading::participants(class_id).await?;
    let scores: HashMap<(i64, i64), i32> = AssessmentScore::query()
        .filter(AssessmentScore::class_enrollment_id.is_in(participants.iter().map(|row| row.id).collect::<Vec<_>>()))
        .get()
        .await?
        .iter()
        .map(|score| ((score.class_enrollment_id, score.assessment_component_id), score.score))
        .collect();
    let mut grades: HashMap<i64, FinalGrade> = FinalGrade::query()
        .filter(FinalGrade::class_section_id.eq(class_id))
        .get()
        .await?
        .into_iter()
        .map(|grade| (grade.student_id, grade))
        .collect();
    let class = ClassSection::find_or_fail(class_id).await?;
    let period = AcademicPeriod::find_or_fail(class.academic_period_id).await?;
    let rules = CampusPolicy::current().await?.rules;
    let held = attendance::held(vec![class_id])
        .await?
        .get(&class_id)
        .map_or(0, |(count, _)| *count);
    let progress = Progress::new(&rules, &period, held, Institution::today().await?);
    let tallies = attendance::tallies(vec![class_id], None).await?;
    let correcting: Vec<i64> = GradeCorrection::query()
        .filter(
            GradeCorrection::status.eq(CorrectionStatus::Menunggu)
                & GradeCorrection::final_grade_id.is_in(grades.values().map(|grade| grade.id).collect::<Vec<_>>()),
        )
        .pluck(GradeCorrection::final_grade_id)
        .await?;

    Ok(participants
        .iter()
        .map(|row| {
            let grade = grades.remove(&row.student_id);

            Row {
                enrollment_id: row.id,
                nim: row.student.nim.clone(),
                name: row.student.name.clone(),
                scores: components
                    .iter()
                    .map(|part| scores.get(&(row.id, part.id)).copied())
                    .collect(),
                attendance: progress.summary(
                    &rules,
                    tallies.get(&(class_id, row.student_id)).copied().unwrap_or_default(),
                ),
                correcting: grade.as_ref().is_some_and(|grade| correcting.contains(&grade.id)),
                grade,
            }
        })
        .collect())
}

#[laravel::input]
pub struct ScoreInput {
    enrollment_id: i64,
    /// Urutan komponen, mulai dari 0.
    component: usize,
    score: Option<i32>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct Scores {
    #[validate(required, max_items(5000), label = "nilai")]
    scores: Vec<ScoreInput>,
}

/// Menyimpan sel yang berubah saja, supaya dua dosen bisa mengisi komponen yang berbeda bersamaan.
pub async fn update(
    user: Authenticated<User>,
    class_section: ClassSection,
    form: Valid<Scores>,
) -> laravel::Result<Redirect> {
    laravel::abort_unless(teaching_position(user.id, class_section.id).await?.is_some(), 404)?;

    if form
        .scores
        .iter()
        .any(|cell| cell.score.is_some_and(|score| !(0..=MAX_SCORE).contains(&score)))
    {
        invalid!(scores => "Nilai harus 0 sampai 100.");
    }

    db::transaction(async |_| {
        open_sheet(&class_section).await?;
        let components = ensure_components(class_section.id).await?;
        let participants = grading::participants(class_section.id).await?;
        let saved: HashMap<(i64, i64), i32> = AssessmentScore::query()
            .filter(
                AssessmentScore::class_enrollment_id.is_in(participants.iter().map(|row| row.id).collect::<Vec<_>>()),
            )
            .get()
            .await?
            .iter()
            .map(|score| ((score.class_enrollment_id, score.assessment_component_id), score.score))
            .collect();
        let mut kept = Vec::new();
        let (mut before, mut after) = (Vec::new(), Vec::new());

        for cell in &form.scores {
            let Some(component) = components.get(cell.component) else {
                invalid!(scores => "Susunan komponen nilai baru saja berubah. Muat ulang halaman.");
            };
            let Some(participant) = participants.iter().find(|row| row.id == cell.enrollment_id) else {
                invalid!(scores => "Daftar peserta kelas baru saja berubah. Muat ulang halaman.");
            };
            let old = saved.get(&(cell.enrollment_id, component.id)).copied();
            if old == cell.score {
                continue;
            }
            let describe = |score: Option<i32>| {
                json!({
                    "nim": participant.student.nim,
                    "komponen": component.name,
                    "nilai": score.map_or(json!("kosong"), |score| json!(f64::from(score) / 100.0)),
                })
            };
            before.push(describe(old));
            after.push(describe(cell.score));

            match cell.score {
                Some(score) => kept.push(row!(AssessmentScore {
                    assessment_component_id: component.id,
                    class_enrollment_id: cell.enrollment_id,
                    score
                })),
                None => {
                    AssessmentScore::query()
                        .filter(
                            AssessmentScore::assessment_component_id.eq(component.id)
                                & AssessmentScore::class_enrollment_id.eq(cell.enrollment_id),
                        )
                        .delete()
                        .await?;
                }
            }
        }

        if !kept.is_empty() {
            AssessmentScore::upsert(
                kept,
                [
                    AssessmentScore::assessment_component_id,
                    AssessmentScore::class_enrollment_id,
                ],
                [AssessmentScore::score],
            )
            .await?;
        }
        if !after.is_empty() {
            Entry::new(
                &user,
                "nilai.isi",
                "nilai",
                class_section.id,
                title(&class_section).await?,
            )
            .change(json!(before), json!(after))
            .record()
            .await?;
        }

        Ok(())
    })
    .await?;

    inertia::flash("toast", "Nilai tersimpan. Mahasiswa belum bisa melihatnya.")?;

    Ok(Redirect::back())
}

/// Mengunci lembar nilai dan memastikan dosen masih boleh mengubahnya.
pub async fn open_sheet(class: &ClassSection) -> laravel::Result<GradeSheet> {
    let sheet = lock(class).await?;
    let period = AcademicPeriod::find_or_fail(class.academic_period_id).await?;

    if let Some(reason) = fillable(&period, Institution::today().await?) {
        invalid!(sheet => reason);
    }
    if sheet.status != SheetStatus::Terbuka {
        invalid!(sheet => "Nilai kelas ini sudah dikirim. Perubahan hanya lewat pengembalian atau koreksi.");
    }

    Ok(sheet)
}

/// Baris kelas dikunci lebih dulu, sehingga lembar nilainya hanya dibuat sekali.
pub async fn lock(class: &ClassSection) -> laravel::Result<GradeSheet> {
    ClassSection::query()
        .filter(ClassSection::id.eq(class.id))
        .lock_for_no_key_update()
        .first_or_fail()
        .await?;

    match grading::sheet(class.id).await? {
        Some(sheet) => Ok(sheet),
        None => {
            create!(GradeSheet {
                class_section_id: class.id,
                status: SheetStatus::Terbuka
            })
            .await
        }
    }
}

/// Alasan nilai belum atau tidak lagi bisa diisi.
fn fillable(period: &AcademicPeriod, today: laravel::time::civil::Date) -> Option<&'static str> {
    if period.status == PeriodStatus::Selesai {
        Some("Periode ini sudah selesai.")
    } else if period.status == PeriodStatus::Persiapan || today < period.classes_start_on {
        Some("Nilai bisa diisi setelah perkuliahan dimulai.")
    } else if today > period.grading_ends_on {
        Some("Masa pengisian nilai sudah berakhir. Hubungi Biro Akademik bila nilainya perlu diubah.")
    } else {
        None
    }
}

pub async fn ensure_components(class_id: i64) -> laravel::Result<Vec<AssessmentComponent>> {
    if AssessmentComponent::query()
        .filter(AssessmentComponent::class_section_id.eq(class_id))
        .exists()
        .await?
    {
        return grading::components(class_id).await;
    }

    AssessmentComponent::insert(DEFAULT_COMPONENTS.iter().zip(1..).map(|((name, weight), position)| {
        row!(AssessmentComponent {
            class_section_id: class_id,
            name: *name,
            weight: *weight,
            position
        })
    }))
    .await?;

    grading::components(class_id).await
}

/// Nilai akhir setiap peserta menurut nilai komponennya, `None` bila belum lengkap.
pub async fn totals(class_id: i64) -> laravel::Result<Vec<(ClassEnrollment, Option<i32>)>> {
    let components = grading::components(class_id).await?;
    let rows = rows(class_id, &components).await?;

    Ok(grading::participants(class_id)
        .await?
        .into_iter()
        .zip(rows)
        .map(|(participant, row)| {
            let parts: Vec<(i32, Option<i32>)> = components.iter().map(|part| part.weight).zip(row.scores).collect();

            (participant, final_score(&parts))
        })
        .collect())
}

/// Skala yang berlaku saat nilai dikunci, atau skala sekarang bila belum dikunci.
pub async fn rules_for(sheet: Option<&GradeSheet>) -> laravel::Result<CampusRules> {
    Ok(match sheet.and_then(|sheet| sheet.campus_policy_id) {
        Some(id) => CampusPolicy::find_or_fail(id).await?.rules,
        None => CampusPolicy::current().await?.rules,
    })
}

pub async fn reviews(user: &User, class: &ClassSection) -> laravel::Result<bool> {
    Ok(access::of(user.id)
        .await?
        .program_ids(Permission::LockGrades)
        .await?
        .contains(&class.study_program_id))
}

pub async fn title(class: &ClassSection) -> laravel::Result<String> {
    let class = super::class_sections::reload(class.id).await?;
    let period = AcademicPeriod::find_or_fail(class.academic_period_id).await?;

    Ok(super::class_sections::title(&class, &period))
}
