use std::collections::HashMap;

use laravel::model::{create, row};
use laravel::time::civil::date;

use crate::academics::timetable::{MINUTES_PER_CREDIT, Slot, Timetable};
use crate::models::{
    AcademicPeriod, ClassLecturer, ClassMeeting, ClassSection, ClassStatus, Course, CourseKind, CoursePrerequisite,
    Curriculum, CurriculumCourse, CurriculumStatus, Delivery, Lecturer, PeriodStatus, Room, RoomKind, StudyProgram,
    Term,
};

/// Kode, nama, SKS, semester, dan prasyarat. Kode berawalan UN milik universitas.
const REQUIRED: &str = "\
IF101|Dasar Pemrograman|4|1|
IF102|Pengantar Teknologi Informasi|3|1|
MA101|Kalkulus I|4|1|
IF103|Logika Informatika|3|1|
UN101|Pendidikan Agama|2|1|
UN102|Bahasa Indonesia|2|1|
UN103|Pancasila|2|1|
IF104|Struktur Data|4|2|IF101
MA102|Kalkulus II|3|2|MA101
MA103|Aljabar Linear|3|2|
IF105|Matematika Diskrit|3|2|IF103
IF106|Organisasi Komputer|3|2|
UN104|Bahasa Inggris|2|2|
UN105|Kewarganegaraan|2|2|
IF201|Algoritma dan Kompleksitas|3|3|IF104
IF202|Basis Data|4|3|IF104
IF203|Sistem Operasi|3|3|IF106
IF204|Pemrograman Berorientasi Objek|3|3|IF101
MA201|Statistika dan Probabilitas|3|3|MA101
IF205|Interaksi Manusia dan Komputer|3|3|
UN201|Kewirausahaan|2|3|
IF206|Rekayasa Perangkat Lunak|3|4|IF204
IF207|Jaringan Komputer|3|4|IF203
IF208|Pemrograman Web|3|4|IF202
IF209|Teori Bahasa dan Automata|3|4|IF105
IF210|Metode Numerik|3|4|MA102
IF211|Kecerdasan Buatan|3|4|IF201
IF212|Administrasi Basis Data|3|4|IF202
IF301|Pembelajaran Mesin|3|5|IF211,MA201
IF302|Keamanan Informasi|3|5|IF207
IF303|Pemrograman Perangkat Bergerak|3|5|IF208
IF304|Analisis dan Perancangan Sistem|3|5|IF206
IF305|Grafika Komputer|3|5|MA103
IF306|Sistem Terdistribusi|3|5|IF207
UN301|Etika Profesi|2|5|
IF307|Manajemen Proyek Perangkat Lunak|3|6|IF206
IF308|Pengujian Perangkat Lunak|3|6|IF206
IF309|Metodologi Penelitian|2|6|
IF310|Komputasi Awan|3|6|IF306
IF311|Proyek Perangkat Lunak|3|6|IF304
IF401|Kerja Praktik|3|7|IF206
IF402|Proposal Tugas Akhir|2|7|IF309
IF403|Technopreneurship|2|7|UN201
UN401|Kuliah Kerja Nyata|3|7|
IF404|Tugas Akhir|6|8|IF402";

const ELECTIVE: &str = "\
IF351|Visi Komputer|3|6|IF301
IF352|Pengolahan Bahasa Alami|3|6|IF301
IF353|Visualisasi Data|3|6|MA201
IF354|Pengujian Keamanan|3|6|IF302
IF355|Pengembangan Gim|3|6|IF305
IF356|Internet of Things|3|6|IF207";

const NATIONAL: [&str; 4] = ["UN101", "UN102", "UN103", "UN105"];
const SUPERVISED: [&str; 4] = ["IF401", "IF402", "UN401", "IF404"];

const ROOMS: [(&str, RoomKind, i32); 6] = [
    ("R.301", RoomKind::Kelas, 45),
    ("R.302", RoomKind::Kelas, 45),
    ("R.303", RoomKind::Kelas, 45),
    ("Lab A", RoomKind::Laboratorium, 40),
    ("Lab B", RoomKind::Laboratorium, 40),
    ("Lab C", RoomKind::Laboratorium, 40),
];

/// Kelas, urutan dosen, hari, menit mulai, ruang (kosong bila belum ada), dan kapasitas.
const EVEN_CLASSES: &str = "\
IF307-A|1|1|450|R.301|40
IF307-B|1|3|780|R.301|40
IF308-A|0|2|450|Lab A|40
IF308-B|0|4|780|Lab A|38
IF309-A|6|2|610|R.302|45
IF310-A|7|3|450|Lab B|35
IF311-A|2|4|450|Lab A|35
IF311-B|2|5|450|Lab A|35
IF351-A|5|1|610|Lab C|30
IF351-B|5|3|610|Lab C|30
IF352-A|4|2|780|R.303|35
IF353-A|8|4|610|R.302|35
IF354-A|7|1|780|Lab B|30
IF355-A|3|5|780|Lab C|30
IF356-A|10|2|450|Lab B|30
IF306-A|7|4|610|Lab B|35
IF206-A|0|1|450|R.302|40
IF206-B|0|3|450|R.302|40
IF207-A|7|2|450|R.301|45
IF208-A|2|2|780|Lab A|40
IF209-A|9|3|610|R.303|40
IF209-B|9|5|450|R.303|40
IF210-A|8|1|610|R.303|45
IF211-A|4|4|450|R.303|45
IF212-A|3|4|780|Lab B|40
IF212-B|3|3|780|Lab A|40
IF104-A|9|2|450|Lab C|40
IF104-B|3|3|940|Lab C|40
MA102-A|8|2|450|R.303|45
MA103-A|8|3|450|R.303|45
IF105-A|10|4|450|R.301|45
IF106-A|10|1|780|R.301|45
UN104-A|11|1|450|R.303|45
UN104-B|11|4|610||45
UN105-A|11|2|780|R.302|45
IF404-A|6|0|0||45";

/// Kurikulum Informatika, ruang, serta kelas semester ganjil dan genap. Semuanya fiktif.
pub async fn seed(program: &StudyProgram, lecturers: &[Lecturer]) -> laravel::Result<()> {
    let courses = curriculum(program).await?;

    for (code, kind, capacity) in ROOMS {
        create!(Room { code, kind, capacity }).await?;
    }

    let odd = create!(AcademicPeriod {
        start_year: 2026,
        term: Term::Ganjil,
        status: PeriodStatus::Berjalan,
        study_plan_starts_on: date(2026, 8, 24),
        study_plan_ends_on: date(2026, 9, 4),
        classes_start_on: date(2026, 9, 7),
        classes_end_on: date(2026, 12, 23),
        grading_starts_on: date(2026, 12, 21),
        grading_ends_on: date(2027, 1, 29),
    })
    .await?;
    let even = create!(AcademicPeriod {
        start_year: 2026,
        term: Term::Genap,
        status: PeriodStatus::Persiapan,
        study_plan_starts_on: date(2026, 12, 28),
        study_plan_ends_on: date(2027, 2, 12),
        classes_start_on: date(2027, 2, 8),
        classes_end_on: date(2027, 6, 18),
        grading_starts_on: date(2027, 6, 7),
        grading_ends_on: date(2027, 7, 2),
    })
    .await?;

    odd_classes(&odd, program, &courses, lecturers).await?;
    even_classes(&even, program, &courses, lecturers).await
}

async fn curriculum(program: &StudyProgram) -> laravel::Result<HashMap<String, (Course, i32)>> {
    let curriculum = create!(Curriculum {
        study_program_id: program.id,
        name: "Kurikulum 2023",
        start_year: 2023,
        elective_credits: 12,
        status: CurriculumStatus::Berlaku,
    })
    .await?;
    let mut courses = HashMap::new();
    let mut rows: HashMap<&str, i64> = HashMap::new();
    let lines = REQUIRED
        .lines()
        .map(|line| (line, false))
        .chain(ELECTIVE.lines().map(|line| (line, true)));

    for (line, elective) in lines {
        let [code, name, credits, semester, prerequisites] = fields(line);
        let course = create!(Course {
            study_program_id: (!code.starts_with("UN")).then_some(program.id),
            code,
            name,
            credits: number(credits),
            delivery: if SUPERVISED.contains(&code) {
                Delivery::Bimbingan
            } else {
                Delivery::Kuliah
            },
        })
        .await?;
        let row = create!(CurriculumCourse {
            curriculum_id: curriculum.id,
            course_id: course.id,
            semester: number(semester),
            kind: if elective {
                CourseKind::Pilihan
            } else if NATIONAL.contains(&code) {
                CourseKind::WajibNasional
            } else {
                CourseKind::WajibProdi
            },
        })
        .await?;

        rows.insert(code, row.id);
        courses.insert(code.to_owned(), (course, row.semester));

        for prerequisite in prerequisites.split(',').filter(|code| !code.is_empty()) {
            create!(CoursePrerequisite {
                curriculum_id: curriculum.id,
                curriculum_course_id: row.id,
                prerequisite_id: rows[prerequisite],
            })
            .await?;
        }
    }

    Ok(courses)
}

/// Kelas ganjil disusun dengan pencari slot yang sama dengan yang dipakai operator prodi.
async fn odd_classes(
    period: &AcademicPeriod,
    program: &StudyProgram,
    courses: &HashMap<String, (Course, i32)>,
    lecturers: &[Lecturer],
) -> laravel::Result<()> {
    let rooms = Room::all().await?;
    let mut cohorts: HashMap<i32, Vec<Slot>> = HashMap::new();
    let offered = REQUIRED
        .lines()
        .map(|line| &courses[fields::<5>(line)[0]])
        .filter(|(_, semester)| semester % 2 == 1);

    for (index, (course, semester)) in offered.enumerate() {
        let lecturer = &lecturers[index % lecturers.len()];
        let mut slot = None;

        if course.delivery == Delivery::Kuliah {
            let taken = cohorts.entry(*semester).or_default();
            let free = Timetable::load(period.id, None).await?.free_slots(
                &[lecturer.id],
                course.credits * MINUTES_PER_CREDIT,
                45,
                &rooms,
                taken,
                5,
            );
            let chosen = free[index % free.len()];

            taken.push(chosen);
            slot = Some(chosen);
        }

        class(period, program, course, "A", 45, lecturer, slot, ClassStatus::Terbit).await?;
    }

    Ok(())
}

async fn even_classes(
    period: &AcademicPeriod,
    program: &StudyProgram,
    courses: &HashMap<String, (Course, i32)>,
    lecturers: &[Lecturer],
) -> laravel::Result<()> {
    let rooms = Room::all().await?;

    for line in EVEN_CLASSES.lines() {
        let [label, lecturer, day, starts_at, room, capacity] = fields(line);
        let (code, section) = label.split_once('-').expect("kode kelas contoh");
        let (course, _) = &courses[code];
        let starts_at = number(starts_at);
        let slot = (course.delivery == Delivery::Kuliah).then(|| Slot {
            day: number(day),
            starts_at,
            ends_at: starts_at + course.credits * MINUTES_PER_CREDIT,
            room_id: rooms.iter().find(|row| row.code == room).map(|row| row.id),
        });
        // Sebagian kelas sengaja masih draf supaya proses penerbitannya bisa dicoba...
        let ready = !matches!(label, "UN104-B" | "IF353-A" | "IF355-A");

        class(
            period,
            program,
            course,
            section,
            number(capacity),
            &lecturers[number(lecturer) as usize],
            slot,
            if ready { ClassStatus::Terbit } else { ClassStatus::Draf },
        )
        .await?;
    }

    Ok(())
}

#[expect(clippy::too_many_arguments, reason = "hanya dipakai data contoh")]
async fn class(
    period: &AcademicPeriod,
    program: &StudyProgram,
    course: &Course,
    section: &str,
    capacity: i32,
    lecturer: &Lecturer,
    slot: Option<Slot>,
    status: ClassStatus,
) -> laravel::Result<()> {
    let class = create!(ClassSection {
        academic_period_id: period.id,
        study_program_id: program.id,
        course_id: course.id,
        section,
        capacity,
        status,
    })
    .await?;

    create!(ClassLecturer {
        class_section_id: class.id,
        lecturer_id: lecturer.id,
        position: 1
    })
    .await?;

    if let Some(slot) = slot {
        ClassMeeting::insert([row!(ClassMeeting {
            class_section_id: class.id,
            academic_period_id: period.id,
            room_id: slot.room_id,
            day: slot.day,
            starts_at: slot.starts_at,
            ends_at: slot.ends_at,
        })])
        .await?;
    }

    Ok(())
}

fn fields<const N: usize>(line: &'static str) -> [&'static str; N] {
    line.split('|')
        .collect::<Vec<_>>()
        .try_into()
        .expect("baris data contoh lengkap")
}

fn number(text: &str) -> i32 {
    text.parse().expect("angka data contoh")
}
