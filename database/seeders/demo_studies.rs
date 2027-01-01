use std::collections::HashMap;

use laravel::model::{create, row};
use laravel::time::ToSpan;
use laravel::time::civil::date;
use serde_json::json;

use crate::academics::study_plan::{Planner, credits};
use crate::models::{
    AcademicPeriod, AssessmentComponent, AssessmentScore, AttendanceRecord, AttendanceStatus, CampusPolicy,
    ClassEnrollment, ClassSection, ClassSession, ComponentScore, CorrectionStatus, Course, CourseKind, Curriculum,
    CurriculumCourse, Delivery, EnrollmentStatus, FeeClearance, FeeKind, FinalGrade, GradeChange, GradeCorrection,
    GradeSheet, GradeValue, PeriodStatus, PlanAction, PlanStatus, SheetStatus, Student, StudentStatus, StudyPlan,
    StudyPlanEvent, StudyPlanItem, StudyProgram, Term, User,
};

const DEMO_NIM: &str = "245110042";

/// Nilai huruf akun contoh mahasiswa untuk semester 1 sampai 5, menurut urutan mata kuliah di kurikulum.
const DEMO_LETTERS: [&str; 5] = [
    "AB A B AB A A A",
    "AB B B AB B A A",
    "B AB B A BC A AB",
    "A B AB D B AB B",
    "AB B A B C E A",
];

/// Kelas yang nilainya sengaja belum resmi, supaya pengisian dan pemeriksaannya bisa dicoba.
const STILL_OPEN: &str = "IF205";
const SUBMITTED: [&str; 2] = ["UN101", "UN201"];

/// Riwayat nilai, KRS, dan nilai semester berjalan untuk mahasiswa Informatika. Semuanya fiktif.
pub async fn seed(program: &StudyProgram, lecturer: &User) -> laravel::Result<()> {
    let students = Student::query()
        .filter(Student::study_program_id.eq(program.id))
        .order_by(Student::nim)
        .get()
        .await?;
    let odd = period(2026, Term::Ganjil).await?;
    let even = period(2026, Term::Genap).await?;

    history(program, &students).await?;
    running(&odd, &students, lecturer).await?;
    next(&even, &students).await
}

async fn period(start_year: i32, term: Term) -> laravel::Result<AcademicPeriod> {
    AcademicPeriod::query()
        .filter(AcademicPeriod::start_year.eq(start_year) & AcademicPeriod::term.eq(term))
        .first_or_fail()
        .await
}

/// Enam semester sebelum semester berjalan, hanya nilai akhirnya.
async fn history(program: &StudyProgram, students: &[Student]) -> laravel::Result<()> {
    let policy = CampusPolicy::current().await?;
    let courses = courses(program).await?;

    for index in 0..6 {
        let year = 2023 + index / 2;
        let calendar = year as i16;
        let odd = index % 2 == 0;
        let period = create!(AcademicPeriod {
            start_year: year,
            term: if odd { Term::Ganjil } else { Term::Genap },
            status: PeriodStatus::Selesai,
            study_plan_starts_on: if odd {
                date(calendar, 8, 21)
            } else {
                date(calendar + 1, 1, 22)
            },
            study_plan_ends_on: if odd {
                date(calendar, 9, 1)
            } else {
                date(calendar + 1, 2, 9)
            },
            classes_start_on: if odd {
                date(calendar, 9, 4)
            } else {
                date(calendar + 1, 2, 12)
            },
            classes_end_on: if odd {
                date(calendar, 12, 22)
            } else {
                date(calendar + 1, 6, 14)
            },
            grading_starts_on: if odd {
                date(calendar, 12, 18)
            } else {
                date(calendar + 1, 6, 10)
            },
            grading_ends_on: if odd {
                date(calendar + 1, 1, 12)
            } else {
                date(calendar + 1, 7, 5)
            },
        })
        .await?;
        let mut rows = Vec::new();

        for student in students {
            let semester = period.semester_of(student.entry_year);

            if student.entry_year > year {
                continue;
            }
            for (position, course) in courses.get(&semester).into_iter().flatten().enumerate() {
                let score = score(student, semester, position, course);
                let step = policy.rules.grade(score);

                rows.push(row!(FinalGrade {
                    student_id: student.id,
                    course_id: course.id,
                    academic_period_id: period.id,
                    credits: course.credits,
                    score,
                    letter: &step.letter,
                    points: step.points as i32,
                }));
            }
        }

        FinalGrade::insert(rows).await?;
    }

    Ok(())
}

/// Mata kuliah wajib per semester, ditambah dua pilihan di semester 6.
async fn courses(program: &StudyProgram) -> laravel::Result<HashMap<i32, Vec<Course>>> {
    let curriculum = Curriculum::first_where(Curriculum::in_force(program.id))
        .await?
        .expect("kurikulum contoh");
    let mut courses: HashMap<i32, Vec<Course>> = HashMap::new();

    for row in CurriculumCourse::query()
        .filter(CurriculumCourse::curriculum_id.eq(curriculum.id))
        .with(CurriculumCourse::course)
        .order_by(CurriculumCourse::id)
        .get()
        .await?
    {
        if row.kind != CourseKind::Pilihan || matches!(row.course.code.as_str(), "IF353" | "IF356") {
            courses
                .entry(row.semester)
                .or_default()
                .push(Course::clone(&row.course));
        }
    }

    Ok(courses)
}

/// Nilai angka tetap untuk pasangan mahasiswa dan mata kuliah, dalam perseratus.
fn score(student: &Student, semester: i32, position: usize, course: &Course) -> i32 {
    if student.nim == DEMO_NIM {
        let letter = DEMO_LETTERS[semester as usize - 1].split(' ').nth(position);

        return match letter.expect("nilai akun contoh lengkap") {
            "A" => 8600,
            "AB" => 7700,
            "B" => 7200,
            "BC" => 6700,
            "C" => 5800,
            "D" => 4500,
            _ => 3100,
        };
    }

    let talent = student.id * 7919 % 24;
    let luck = (student.id * 31 + course.id * 131) % 21;

    5200 + (talent + luck) as i32 * 95
}

/// Semester berjalan: KRS sudah disetujui dan hampir semua nilainya sudah dikunci.
async fn running(period: &AcademicPeriod, students: &[Student], lecturer: &User) -> laravel::Result<()> {
    let policy = CampusPolicy::current().await?;
    let classes = ClassSection::query()
        .filter(ClassSection::academic_period_id.eq(period.id))
        .with((ClassSection::course, ClassSection::meetings))
        .order_by(ClassSection::id)
        .get()
        .await?;
    let active: Vec<&Student> = students
        .iter()
        .filter(|student| student.status == StudentStatus::Aktif)
        .collect();
    let mut semesters: HashMap<i64, (i32, usize)> = HashMap::new();
    let mut positions: HashMap<i32, usize> = HashMap::new();

    for row in CurriculumCourse::query().order_by(CurriculumCourse::id).get().await? {
        let position = positions.entry(row.semester).or_default();
        semesters.insert(row.course_id, (row.semester, *position));
        *position += 1;
    }

    StudyPlan::insert(active.iter().map(|student| {
        row!(StudyPlan {
            student_id: student.id,
            academic_period_id: period.id,
            status: PlanStatus::Disetujui,
            revision: 2,
            submitted_at: laravel::now(),
            approved_at: laravel::now(),
        })
    }))
    .await?;
    FeeClearance::insert(active.iter().map(|student| {
        row!(FeeClearance {
            student_id: student.id,
            academic_period_id: period.id,
            kind: FeeKind::Lunas
        })
    }))
    .await?;
    let plans: HashMap<i64, i64> = StudyPlan::query()
        .filter(StudyPlan::academic_period_id.eq(period.id))
        .get()
        .await?
        .iter()
        .map(|plan| (plan.student_id, plan.id))
        .collect();

    for class in &classes {
        let (semester, position) = semesters[&class.course_id];
        let participants: Vec<&&Student> = active
            .iter()
            .filter(|student| period.semester_of(student.entry_year) == semester)
            .take(class.capacity as usize)
            .collect();

        StudyPlanItem::insert(participants.iter().map(|student| {
            row!(StudyPlanItem {
                study_plan_id: plans[&student.id],
                class_section_id: class.id
            })
        }))
        .await?;
        ClassEnrollment::insert(participants.iter().map(|student| {
            row!(ClassEnrollment {
                study_plan_id: plans[&student.id],
                student_id: student.id,
                class_section_id: class.id,
                status: EnrollmentStatus::Terdaftar,
            })
        }))
        .await?;

        attendance(class, period, &participants, lecturer).await?;

        let mut parts = Vec::new();
        for (index, (name, weight)) in [("Tugas", 30), ("UTS", 30), ("UAS", 40)].into_iter().enumerate() {
            parts.push(
                create!(AssessmentComponent {
                    class_section_id: class.id,
                    name,
                    weight,
                    position: index as i32 + 1
                })
                .await?,
            );
        }

        let open = class.course.code == STILL_OPEN;
        let submitted = SUBMITTED.contains(&class.course.code.as_str());
        let mut scores = Vec::new();
        let mut grades = Vec::new();

        for (index, enrollment) in ClassEnrollment::query()
            .filter(ClassEnrollment::class_section_id.eq(class.id))
            .order_by(ClassEnrollment::id)
            .get()
            .await?
            .iter()
            .enumerate()
        {
            let student = active
                .iter()
                .find(|student| student.id == enrollment.student_id)
                .expect("peserta contoh");
            let total = score(student, semester, position, &class.course);

            // Selisih tugas dan UTS saling meniadakan, jadi nilai akhirnya tepat `total`...
            for (part, shift) in parts.iter().zip([200, -200, 0]) {
                if open && part.position == 3 && index >= 12 {
                    continue;
                }
                scores.push(row!(AssessmentScore {
                    assessment_component_id: part.id,
                    class_enrollment_id: enrollment.id,
                    score: total + shift
                }));
            }

            let step = policy.rules.grade(total);
            grades.push(row!(FinalGrade {
                student_id: enrollment.student_id,
                course_id: class.course_id,
                academic_period_id: period.id,
                class_section_id: class.id,
                credits: class.course.credits,
                score: total,
                letter: &step.letter,
                points: step.points as i32,
            }));
        }

        AssessmentScore::insert(scores).await?;

        if open {
            continue;
        }
        create!(GradeSheet {
            class_section_id: class.id,
            status: if submitted {
                SheetStatus::Dikirim
            } else {
                SheetStatus::Terkunci
            },
            submitted_at: laravel::now(),
            locked_at: (!submitted).then(|| laravel::now()),
            campus_policy_id: (!submitted).then_some(policy.id),
        })
        .await?;
        if !submitted {
            FinalGrade::insert(grades).await?;
        }
        if class.course.code == "IF101" {
            correction(class, &parts, &policy, lecturer).await?;
        }
    }

    Ok(())
}

/// Enam belas pertemuan mingguan. Kelas yang nilainya masih terbuka kurang dua, supaya pencatatannya bisa dicoba.
async fn attendance(
    class: &ClassSection,
    period: &AcademicPeriod,
    participants: &[&&Student],
    lecturer: &User,
) -> laravel::Result<()> {
    let Some(meeting) = class.meetings.first() else {
        return Ok(());
    };
    if class.course.delivery == Delivery::Bimbingan || participants.is_empty() {
        return Ok(());
    }

    let first = period.classes_start_on.checked_add((meeting.day - 1).days())?;
    let count = if class.course.code == STILL_OPEN { 14 } else { 16 };

    for number in 1..=count {
        let session = create!(ClassSession {
            class_section_id: class.id,
            number,
            held_on: first.checked_add(((number - 1) * 7).days())?.min(period.classes_end_on),
            topic: match number {
                1 => "Pengantar dan kontrak kuliah".to_owned(),
                8 => "Ujian tengah semester".to_owned(),
                16 => "Ujian akhir semester".to_owned(),
                _ => format!("Pokok bahasan {}", if number < 8 { number - 1 } else { number - 2 }),
            },
            recorded_by: lecturer.id,
        })
        .await?;

        AttendanceRecord::insert(participants.iter().map(|student| {
            row!(AttendanceRecord {
                class_session_id: session.id,
                student_id: student.id,
                status: presence(student, class, number)
            })
        }))
        .await?;
    }

    Ok(())
}

/// Kebanyakan mahasiswa jarang absen, dan sebagian kecil berada di bawah batas minimal.
fn presence(student: &Student, class: &ClassSection, number: i32) -> AttendanceStatus {
    use AttendanceStatus::{Alpa, Hadir, Izin, Sakit};

    if student.nim == DEMO_NIM {
        return match (class.id % 4, number) {
            (_, 5) => Izin,
            (1 | 2, 11) => Sakit,
            (1, 3 | 9) => Alpa,
            _ => Hadir,
        };
    }

    let roll = (student.id * 37 + class.id * 101 + i64::from(number) * 53 + student.id * i64::from(number) * 17) % 100;
    let absent = if (student.id + class.id) % 19 == 0 { 38 } else { 9 };

    match roll {
        roll if roll >= absent => Hadir,
        roll if roll % 3 == 0 => Izin,
        roll if roll % 3 == 1 => Sakit,
        _ => Alpa,
    }
}

async fn correction(
    class: &ClassSection,
    parts: &[AssessmentComponent],
    policy: &CampusPolicy,
    lecturer: &User,
) -> laravel::Result<()> {
    let grade = FinalGrade::query()
        .filter(FinalGrade::class_section_id.eq(class.id) & FinalGrade::points.lt(300))
        .order_by(FinalGrade::id)
        .first_or_fail()
        .await?;
    let step = policy.rules.grade(7600);

    create!(GradeCorrection {
        final_grade_id: grade.id,
        status: CorrectionStatus::Menunggu,
        change: (GradeChange {
            before: GradeValue {
                score: grade.score,
                letter: grade.letter.clone(),
                points: grade.points
            },
            after: GradeValue {
                score: Some(7600),
                letter: step.letter.clone(),
                points: step.points as i32
            },
            scores: parts
                .iter()
                .map(|part| ComponentScore {
                    component_id: part.id,
                    name: part.name.clone(),
                    score: 7600
                })
                .collect(),
        }),
        reason: "Nilai UAS salah salin dari lembar jawaban.",
        requested_by: lecturer.id,
    })
    .await?;

    Ok(())
}

/// Semester berikutnya: KRS sedang dibuka, dengan pengajuan di berbagai tahap.
async fn next(period: &AcademicPeriod, students: &[Student]) -> laravel::Result<()> {
    use PlanStatus::{Diajukan, Dikembalikan, Disetujui, Draf};

    let stages = [
        Some(Diajukan),
        Some(Disetujui),
        Some(Diajukan),
        None,
        Some(Disetujui),
        Some(Draf),
        Some(Disetujui),
        Some(Dikembalikan),
        Some(Disetujui),
        Some(Diajukan),
        None,
    ];
    let mut seats: HashMap<i64, i32> = HashMap::new();

    for (index, student) in students
        .iter()
        .filter(|student| student.status == StudentStatus::Aktif)
        .enumerate()
    {
        let demo = student.nim == DEMO_NIM;
        let stage = if demo {
            Some(Draf)
        } else {
            stages[index / 6 % stages.len()]
        };

        if stage.is_some() || index % 3 == 0 {
            create!(FeeClearance {
                student_id: student.id,
                academic_period_id: period.id,
                kind: if index % 9 == 0 {
                    FeeKind::Keringanan
                } else {
                    FeeKind::Lunas
                },
            })
            .await?;
        }

        let Some(status) = stage else { continue };
        let planner = Planner::load(student, period).await?.expect("kurikulum contoh");
        let offered = planner.offered().await?;
        let semester_of: HashMap<i64, (i32, CourseKind)> = planner
            .courses
            .iter()
            .map(|row| (row.course_id, (row.semester, row.kind)))
            .collect();
        let mut chosen: Vec<&ClassSection> = Vec::new();
        let mut electives = 0;
        // Paralel dibagi rata, supaya kelas B juga terisi...
        let mut options: Vec<&ClassSection> = offered.iter().collect();
        options.sort_by_key(|class| {
            (
                (semester_of[&class.course_id].0 - planner.limit.semester).abs(),
                class.id,
            )
        });
        if index % 2 == 1 {
            options.reverse();
            options.sort_by_key(|class| (semester_of[&class.course_id].0 - planner.limit.semester).abs());
        }

        for class in options {
            let (semester, kind) = semester_of[&class.course_id];
            let wanted = if demo {
                matches!(class.label().as_str(), "IF307-A" | "IF308-A" | "IF309-A")
            } else {
                semester <= planner.limit.semester && (kind != CourseKind::Pilihan || electives < 2)
            };

            if !wanted || seats.get(&class.id).copied().unwrap_or(0) >= class.capacity {
                continue;
            }
            chosen.push(class);
            if planner.violations(&chosen).is_empty() {
                electives += i32::from(kind == CourseKind::Pilihan);
            } else {
                chosen.pop();
            }
        }
        if chosen.is_empty() {
            continue;
        }

        let holds = matches!(status, Diajukan | Disetujui);
        let plan = create!(StudyPlan {
            student_id: student.id,
            academic_period_id: period.id,
            status,
            revision: 1,
            submitted_at: (status != Draf).then(|| laravel::now()),
            approved_at: (status == Disetujui).then(|| laravel::now()),
        })
        .await?;
        StudyPlanItem::insert(chosen.iter().map(|class| {
            row!(StudyPlanItem {
                study_plan_id: plan.id,
                class_section_id: class.id
            })
        }))
        .await?;
        if holds {
            ClassEnrollment::insert(chosen.iter().map(|class| {
                row!(ClassEnrollment {
                    study_plan_id: plan.id,
                    student_id: student.id,
                    class_section_id: class.id,
                    status: if status == Disetujui {
                        EnrollmentStatus::Terdaftar
                    } else {
                        EnrollmentStatus::Dipesan
                    },
                })
            }))
            .await?;
            for class in &chosen {
                *seats.entry(class.id).or_default() += 1;
            }
        }

        let labels = json!(chosen.iter().map(|class| class.label()).collect::<Vec<_>>());
        let total = credits(&chosen);
        if status != Draf {
            event(&plan, &student.name, PlanAction::Ajukan, &labels, total, None).await?;
        }
        if status == Disetujui {
            event(&plan, "Dosen PA", PlanAction::Setujui, &labels, total, None).await?;
        }
        if status == Dikembalikan {
            let note = "Total SKS masih bisa ditambah. Pertimbangkan satu mata kuliah wajib lagi.";
            event(&plan, "Dosen PA", PlanAction::Kembalikan, &labels, total, Some(note)).await?;
        }
    }

    Ok(())
}

async fn event(
    plan: &StudyPlan,
    actor: &str,
    action: PlanAction,
    classes: &serde_json::Value,
    credits: i32,
    note: Option<&str>,
) -> laravel::Result<()> {
    create!(StudyPlanEvent {
        study_plan_id: plan.id,
        actor_name: actor,
        action,
        classes: classes.clone(),
        credits,
        note: note.map(str::to_owned),
    })
    .await?;

    Ok(())
}
