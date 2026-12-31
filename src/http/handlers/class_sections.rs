use std::collections::{HashMap, HashSet};

use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, row, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde::Serialize;
use serde_json::json;

use super::academic_periods;
use crate::academics::timetable::{CLOSES_AT, MINUTES_PER_CREDIT, OPENS_AT, Slot, Timetable};
use crate::access::{self, Permission};
use crate::audit::Entry;
use crate::models::{
    AcademicPeriod, ClassEnrollment, ClassLecturer, ClassMeeting, ClassSection, ClassStatus, Course, Curriculum,
    CurriculumCourse, Delivery, Lecturer, PeriodStatus, Room, StudyProgram, User,
};

#[laravel::query]
#[derive(Serialize)]
pub struct Filters {
    #[validate(max_length(100))]
    cari: Option<String>,
    periode: Option<i64>,
    prodi: Option<i64>,
    status: Option<ClassStatus>,
}

pub async fn index(user: Authenticated<User>, Query(filters): Query<Filters>) -> laravel::Result<Page> {
    let access = access::of(user.id).await?;
    access.authorize(Permission::ViewClasses)?;

    let visible = access.program_ids(Permission::ViewClasses).await?;
    let managed = access.program_ids(Permission::ManageClasses).await?;
    let periods = AcademicPeriod::newest_first().await?;
    let period = AcademicPeriod::pick(&periods, filters.periode).cloned();
    let programs = StudyProgram::query()
        .filter(StudyProgram::id.is_in(visible.clone()))
        .order_by(StudyProgram::code)
        .get()
        .await?;

    let mut query = ClassSection::loaded().filter(
        ClassSection::academic_period_id.eq(period.as_ref().map_or(0, |period| period.id))
            & ClassSection::study_program_id.is_in(visible),
    );

    if let Some(text) = &filters.cari {
        let courses = Course::query()
            .filter(Course::name.contains(text) | Course::code.contains(text))
            .select_column(Course::id);
        let taught = ClassLecturer::query()
            .filter(
                ClassLecturer::lecturer_id.is_in(
                    Lecturer::query()
                        .filter(Lecturer::name.contains(text))
                        .select_column(Lecturer::id),
                ),
            )
            .select_column(ClassLecturer::class_section_id);
        query = query.filter(ClassSection::course_id.is_in(courses) | ClassSection::id.is_in(taught));
    }
    if let Some(program) = filters.prodi {
        query = query.filter(ClassSection::study_program_id.eq(program));
    }

    // Daftar kelas satu periode dibaca sekaligus supaya jumlah kelas siap dan belum siap selalu cocok dengan tabel...
    let mut drafts = query
        .clone()
        .filter(ClassSection::status.eq(ClassStatus::Draf) & ClassSection::study_program_id.is_in(managed.clone()))
        .get()
        .await?;
    drafts.retain(|class| class.gaps().is_empty());

    if let Some(status) = filters.status {
        query = query.filter(ClassSection::status.eq(status));
    }

    let classes = query
        .order_by(ClassSection::study_program_id)
        .order_by(ClassSection::course_id)
        .order_by(ClassSection::section)
        .paginate(20)
        .await?
        .appends(&filters);
    let gaps: HashMap<i64, Vec<String>> = classes.items().iter().map(|class| (class.id, class.gaps())).collect();

    Ok(inertia::render(
        "Classes/Index",
        props! {
            classes => classes,
            gaps => gaps,
            readyDrafts => drafts.iter().map(|class| class.id).collect::<Vec<_>>(),
            filters => filters,
            periods => periods,
            period => period,
            programs => programs,
            managedPrograms => managed.clone(),
            offerings => offerings(&managed).await?,
            lecturers => Lecturer::query().filter(Lecturer::active.eq(true)).order_by(Lecturer::name).get().await?,
            rooms => Room::query().order_by(Room::code).get().await?,
            minutesPerCredit => MINUTES_PER_CREDIT,
        },
    ))
}

#[derive(Serialize)]
pub struct Offering {
    study_program_id: i64,
    semester: i32,
    course: Course,
}

/// Mata kuliah yang boleh dibuka sebagai kelas: yang tercantum di kurikulum berlaku sebuah program studi.
async fn offerings(program_ids: &[i64]) -> laravel::Result<Vec<Offering>> {
    let mut found: Vec<Offering> = Vec::new();

    for program_id in program_ids {
        for curriculum in Curriculum::query()
            .filter(Curriculum::in_force(*program_id))
            .with(Curriculum::courses.with(CurriculumCourse::course))
            .order_by(Curriculum::start_year.desc())
            .get()
            .await?
        {
            for row in curriculum.courses.iter() {
                if !found
                    .iter()
                    .any(|other| other.study_program_id == *program_id && other.course.id == row.course_id)
                {
                    found.push(Offering {
                        study_program_id: *program_id,
                        semester: row.semester,
                        course: Course::clone(&row.course),
                    });
                }
            }
        }
    }

    found.sort_by(|a, b| {
        (a.study_program_id, a.semester, &a.course.code).cmp(&(b.study_program_id, b.semester, &b.course.code))
    });

    Ok(found)
}

#[laravel::input]
#[derive(Clone, Copy)]
pub struct MeetingInput {
    #[validate(min_value(1), max_value(6), label = "hari")]
    day: i32,
    starts_at: i32,
    ends_at: i32,
    room_id: Option<i64>,
}

impl MeetingInput {
    pub fn slot(self) -> Slot {
        Slot {
            day: self.day,
            starts_at: self.starts_at,
            ends_at: self.ends_at,
            room_id: self.room_id,
        }
    }
}

#[laravel::input]
pub struct ClassPlan {
    #[validate(min_value(1), max_value(2000), label = "kapasitas")]
    capacity: i32,
    #[serde(default)]
    #[validate(max_items(4), distinct, label = "dosen")]
    lecturers: Vec<i64>,
    #[serde(default)]
    #[validate(max_items(4), label = "jadwal")]
    meetings: Vec<MeetingInput>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct NewClass {
    academic_period_id: i64,
    study_program_id: i64,
    course_id: i64,
    plan: ClassPlan,
}

pub async fn store(user: Authenticated<User>, form: Valid<NewClass>) -> laravel::Result<Redirect> {
    access::of(user.id)
        .await?
        .authorize_program(Permission::ManageClasses, form.study_program_id)
        .await?;

    let label = db::transaction(async |_| {
        let period = open_period(form.academic_period_id).await?;
        let Some(course) = offerings(&[form.study_program_id])
            .await?
            .into_iter()
            .find(|offering| offering.course.id == form.course_id)
            .map(|offering| offering.course)
        else {
            invalid!(course_id => "Mata kuliah ini tidak ada di kurikulum yang berlaku.");
        };

        ensure_possible(period.id, None, &course, &form.plan).await?;

        let class = create!(ClassSection {
            academic_period_id: period.id,
            study_program_id: form.study_program_id,
            course_id: course.id,
            section: next_section(period.id, course.id).await?,
            capacity: form.plan.capacity,
            status: ClassStatus::Draf,
        })
        .await?;

        assign(&class, &form.plan).await?;

        let class = reload(class.id).await?;
        Entry::new(&user, "kelas.buka", "kelas", class.id, title(&class, &period))
            .change(json!(null), summary(&class))
            .record()
            .await?;

        Ok(class.label())
    })
    .await?;

    inertia::flash("toast", format!("Kelas {label} dibuka sebagai draf."))?;

    Ok(Redirect::back())
}

#[laravel::input]
#[validate(authenticated)]
pub struct ClassForm {
    plan: ClassPlan,
}

pub async fn update(
    user: Authenticated<User>,
    class_section: ClassSection,
    form: Valid<ClassForm>,
) -> laravel::Result<Redirect> {
    authorize(&user, &class_section).await?;

    let label = db::transaction(async |_| {
        let period = open_period(class_section.academic_period_id).await?;
        let mut class = reload(class_section.id).await?;
        let before = summary(&class);

        ensure_possible(period.id, Some(class.id), &class.course, &form.plan).await?;
        ensure_fits_participants(&class, &form.plan).await?;
        update!(class {
            capacity: form.plan.capacity
        })
        .await?;
        assign(&class, &form.plan).await?;

        let class = reload(class.id).await?;

        if class.status == ClassStatus::Terbit
            && let Some(gap) = class.gaps().first()
        {
            invalid!("plan.meetings" => format!("{gap} Kelas yang sudah terbit harus tetap lengkap, atau tarik dulu menjadi draf."));
        }

        let after = summary(&class);

        if before != after {
            Entry::new(&user, "kelas.ubah", "kelas", class.id, title(&class, &period))
                .change(before, after)
                .record()
                .await?;
        }

        Ok(class.label())
    })
    .await?;

    inertia::flash("toast", format!("Kelas {label} tersimpan."))?;

    Ok(Redirect::back())
}

pub async fn destroy(user: Authenticated<User>, class_section: ClassSection) -> laravel::Result<Redirect> {
    authorize(&user, &class_section).await?;

    db::transaction(async |_| {
        let period = open_period(class_section.academic_period_id).await?;
        let class = reload(class_section.id).await?;

        if class.status == ClassStatus::Terbit {
            invalid!(class => "Tarik kelas ini menjadi draf sebelum menghapusnya.");
        }

        let (id, name, before) = (class.id, title(&class, &period), summary(&class));
        class.delete().await?;

        Entry::new(&user, "kelas.hapus", "kelas", id, name)
            .change(before, json!(null))
            .record()
            .await
    })
    .await?;

    inertia::flash("toast", "Draf kelas dihapus.")?;

    Ok(Redirect::back())
}

pub async fn authorize(user: &User, class: &ClassSection) -> laravel::Result<()> {
    access::of(user.id)
        .await?
        .authorize_program(Permission::ManageClasses, class.study_program_id)
        .await
}

/// Mengunci periode sekaligus memastikan jadwalnya masih boleh diubah.
pub async fn open_period(id: i64) -> laravel::Result<AcademicPeriod> {
    let period = academic_periods::lock(id).await?;

    if period.status == PeriodStatus::Selesai {
        invalid!(class => format!("Periode {} sudah selesai, jadi kelasnya tidak bisa diubah.", period.name()));
    }

    Ok(period)
}

pub async fn reload(id: i64) -> laravel::Result<ClassSection> {
    ClassSection::loaded()
        .filter(ClassSection::id.eq(id))
        .first_or_fail()
        .await
}

async fn ensure_possible(
    period_id: i64,
    except: Option<i64>,
    course: &Course,
    plan: &ClassPlan,
) -> laravel::Result<()> {
    if course.delivery == Delivery::Bimbingan && !plan.meetings.is_empty() {
        invalid!("plan.meetings" => "Mata kuliah bimbingan tidak memakai jadwal mingguan.");
    }
    if plan.meetings.iter().any(|meeting| {
        meeting.starts_at < OPENS_AT || meeting.ends_at > CLOSES_AT || meeting.starts_at >= meeting.ends_at
    }) {
        invalid!("plan.meetings" => "Jam kuliah harus di antara 07.00 dan 21.00, dan selesai setelah mulai.");
    }

    let lecturers = Lecturer::query()
        .filter(Lecturer::id.is_in(plan.lecturers.clone()) & Lecturer::active.eq(true))
        .count()
        .await?;
    if lecturers as usize != plan.lecturers.len() {
        invalid!("plan.lecturers" => "Pilih dosen yang masih aktif.");
    }

    let rooms = Room::query().get().await?;
    let slots: Vec<Slot> = plan.meetings.iter().map(|meeting| meeting.slot()).collect();

    for room_id in slots.iter().filter_map(|slot| slot.room_id) {
        match rooms.iter().find(|room| room.id == room_id && room.active) {
            None => invalid!("plan.meetings" => "Pilih ruang yang masih dipakai."),
            Some(room) if room.capacity < plan.capacity => {
                invalid!("plan.capacity" => format!("Ruang {} hanya memuat {} orang.", room.code, room.capacity))
            }
            Some(_) => {}
        }
    }

    let conflicts = Timetable::load(period_id, except)
        .await?
        .conflicts(&plan.lecturers, &slots, &rooms);

    if !conflicts.is_empty() {
        invalid!("plan.meetings" => conflicts.join(" "));
    }

    Ok(())
}

/// Kelas yang sudah punya peserta tidak boleh menjadi terlalu kecil atau bentrok dengan kelas lain di KRS mereka.
async fn ensure_fits_participants(class: &ClassSection, plan: &ClassPlan) -> laravel::Result<()> {
    let students: Vec<i64> = ClassEnrollment::query()
        .filter(ClassEnrollment::class_section_id.eq(class.id))
        .pluck(ClassEnrollment::student_id)
        .await?;

    if students.len() > plan.capacity as usize {
        invalid!("plan.capacity" => format!("Sudah ada {} mahasiswa di kelas ini.", students.len()));
    }

    let slots: Vec<Slot> = plan.meetings.iter().map(|meeting| meeting.slot()).collect();
    let taken = ClassEnrollment::query()
        .filter(ClassEnrollment::student_id.is_in(students) & ClassEnrollment::class_section_id.ne(class.id))
        .get()
        .await?;
    let clashing: Vec<i64> = ClassSection::query()
        .filter(
            ClassSection::academic_period_id.eq(class.academic_period_id)
                & ClassSection::id.is_in(taken.iter().map(|row| row.class_section_id).collect::<Vec<_>>()),
        )
        .with(ClassSection::meetings)
        .get()
        .await?
        .iter()
        .filter(|other| {
            other
                .meetings
                .iter()
                .any(|meeting| slots.iter().any(|slot| slot.overlaps(&meeting.slot())))
        })
        .map(|other| other.id)
        .collect();
    let affected: HashSet<i64> = taken
        .iter()
        .filter(|row| clashing.contains(&row.class_section_id))
        .map(|row| row.student_id)
        .collect();

    if !affected.is_empty() {
        invalid!("plan.meetings" => format!("Jadwal ini bentrok dengan kelas lain di KRS {} mahasiswa.", affected.len()));
    }

    Ok(())
}

async fn assign(class: &ClassSection, plan: &ClassPlan) -> laravel::Result<()> {
    ClassLecturer::query()
        .filter(ClassLecturer::class_section_id.eq(class.id))
        .delete()
        .await?;
    ClassMeeting::query()
        .filter(ClassMeeting::class_section_id.eq(class.id))
        .delete()
        .await?;

    if !plan.lecturers.is_empty() {
        ClassLecturer::insert(plan.lecturers.iter().zip(1..).map(|(lecturer_id, position)| {
            row!(ClassLecturer {
                class_section_id: class.id,
                lecturer_id: *lecturer_id,
                position
            })
        }))
        .await?;
    }
    if !plan.meetings.is_empty() {
        ClassMeeting::insert(plan.meetings.iter().map(|meeting| {
            row!(ClassMeeting {
                class_section_id: class.id,
                academic_period_id: class.academic_period_id,
                room_id: meeting.room_id,
                day: meeting.day,
                starts_at: meeting.starts_at,
                ends_at: meeting.ends_at,
            })
        }))
        .await?;
    }

    Ok(())
}

async fn next_section(period_id: i64, course_id: i64) -> laravel::Result<String> {
    let taken: Vec<String> = ClassSection::query()
        .filter(ClassSection::academic_period_id.eq(period_id) & ClassSection::course_id.eq(course_id))
        .pluck(ClassSection::section)
        .await?;

    match ('A'..='Z').map(String::from).find(|section| !taken.contains(section)) {
        Some(section) => Ok(section),
        None => invalid!(course_id => "Mata kuliah ini sudah punya 26 kelas di periode ini."),
    }
}

pub fn title(class: &ClassSection, period: &AcademicPeriod) -> String {
    format!("{} {}, {}", class.label(), class.course.name, period.name())
}

fn summary(class: &ClassSection) -> serde_json::Value {
    json!({
        "kapasitas": class.capacity,
        "dosen": class.lecturers.iter().map(|row| row.lecturer.name.as_str()).collect::<Vec<_>>(),
        "jadwal": class
            .meetings
            .iter()
            .map(|meeting| match &*meeting.room {
                Some(room) => format!("{}, {}", meeting.slot().label(), room.code),
                None => format!("{}, belum ada ruang", meeting.slot().label()),
            })
            .collect::<Vec<_>>(),
    })
}
