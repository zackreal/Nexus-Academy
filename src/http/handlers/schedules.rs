use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::{Deserialize, Serialize};

use crate::academics::timetable::MINUTES_PER_CREDIT;
use crate::access::{self, Permission};
use crate::models::{
    AcademicPeriod, ClassLecturer, ClassMeeting, ClassSection, Curriculum, CurriculumCourse, Lecturer, Room,
    StudyProgram, User,
};

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum View {
    #[default]
    Ruang,
    Dosen,
    Semester,
}

#[laravel::query]
#[derive(Serialize)]
pub struct Filters {
    periode: Option<i64>,
    #[serde(default)]
    tampil: View,
    ruang: Option<i64>,
    dosen: Option<i64>,
    prodi: Option<i64>,
    semester: Option<i32>,
}

/// Jadwal mingguan satu ruang, satu dosen, atau satu semester kurikulum.
pub async fn index(user: Authenticated<User>, Query(mut filters): Query<Filters>) -> laravel::Result<Page> {
    let access = access::of(user.id).await?;
    access.authorize(Permission::ViewClasses)?;

    let programs = StudyProgram::query()
        .filter(StudyProgram::id.is_in(access.program_ids(Permission::ViewClasses).await?))
        .order_by(StudyProgram::code)
        .get()
        .await?;
    let periods = AcademicPeriod::newest_first().await?;
    let period = AcademicPeriod::pick(&periods, filters.periode);
    let rooms = Room::query().order_by(Room::code).get().await?;
    let lecturers = Lecturer::query().order_by(Lecturer::name).get().await?;

    // Pilihan yang kosong atau tidak dikenal kembali ke pilihan pertama...
    filters.periode = period.map(|period| period.id);
    filters.ruang = known(filters.ruang, rooms.iter().map(|room| room.id));
    filters.dosen = known(filters.dosen, lecturers.iter().map(|lecturer| lecturer.id));
    filters.prodi = known(filters.prodi, programs.iter().map(|program| program.id));
    filters.semester = filters.semester.or(Some(1));

    let chosen = match filters.tampil {
        View::Ruang => ClassSection::id.is_in(
            ClassMeeting::query()
                .filter(ClassMeeting::room_id.eq(filters.ruang.unwrap_or(0)))
                .select_column(ClassMeeting::class_section_id),
        ),
        View::Dosen => ClassSection::id.is_in(
            ClassLecturer::query()
                .filter(ClassLecturer::lecturer_id.eq(filters.dosen.unwrap_or(0)))
                .select_column(ClassLecturer::class_section_id),
        ),
        View::Semester => {
            let program = filters.prodi.unwrap_or(0);

            ClassSection::study_program_id.eq(program)
                & ClassSection::course_id.is_in(
                    CurriculumCourse::query()
                        .filter(
                            CurriculumCourse::semester.eq(filters.semester.unwrap_or(1))
                                & CurriculumCourse::curriculum_id.is_in(
                                    Curriculum::query()
                                        .filter(Curriculum::in_force(program))
                                        .select_column(Curriculum::id),
                                ),
                        )
                        .select_column(CurriculumCourse::course_id),
                )
        }
    };
    let classes = ClassSection::loaded()
        .filter(ClassSection::academic_period_id.eq(filters.periode.unwrap_or(0)) & chosen)
        .order_by(ClassSection::id)
        .get()
        .await?;

    Ok(inertia::render(
        "Schedules/Index",
        props! {
            classes => classes,
            filters => filters,
            periods => periods,
            programs => programs,
            rooms => rooms,
            lecturers => lecturers,
            managedPrograms => access.program_ids(Permission::ManageClasses).await?,
            minutesPerCredit => MINUTES_PER_CREDIT,
        },
    ))
}

fn known(wanted: Option<i64>, mut ids: impl Iterator<Item = i64> + Clone) -> Option<i64> {
    let first = ids.clone().next();

    wanted.filter(|id| ids.any(|known| known == *id)).or(first)
}
