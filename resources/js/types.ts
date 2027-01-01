export type Permission =
    | 'pengguna.lihat'
    | 'pengguna.kelola'
    | 'institusi.kelola'
    | 'kebijakan.lihat'
    | 'kebijakan.kelola'
    | 'mahasiswa.lihat'
    | 'periode.kelola'
    | 'kurikulum.lihat'
    | 'kurikulum.kelola'
    | 'kelas.lihat'
    | 'kelas.kelola'
    | 'ruang.kelola'
    | 'krs.pantau'
    | 'biaya.kelola'
    | 'nilai.kunci'
    | 'nilai.koreksi'
    | 'audit.lihat';

export type Persona = 'dosen' | 'mahasiswa';

export interface SharedProps {
    auth: { name: string; email: string; roles: string[]; permissions: Permission[]; personas: Persona[] } | null;
    campus: { name: string; timezone: Timezone } | null;
    status: string | null;
    [key: string]: unknown;
}

export type Timezone = 'WIB' | 'WITA' | 'WIT';

export interface Paginated<T> {
    data: T[];
    total: number;
    from: number | null;
    to: number | null;
    current_page: number;
    last_page: number;
    prev_page_url: string | null;
    next_page_url: string | null;
}

export type StudentStatus =
    | 'aktif'
    | 'cuti'
    | 'nonaktif'
    | 'lulus'
    | 'mengundurkan_diri'
    | 'dikeluarkan'
    | 'putus_studi'
    | 'mutasi'
    | 'wafat';

export interface StudyProgram {
    id: number;
    faculty_id: number;
    code: string;
    name: string;
    degree: string;
}

export interface Student {
    id: number;
    nim: string;
    name: string;
    entry_year: number;
    status: StudentStatus;
    study_program: StudyProgram;
}

export interface Role {
    id: number;
    code: string;
    name: string;
    description: string;
    scope: 'universitas' | 'fakultas' | 'prodi' | 'pribadi';
}

export interface GradeStep {
    letter: string;
    points: number;
    min_score: number;
}

export interface CampusRules {
    credit_tiers: { min_gpa: number; credits: number }[];
    min_attendance: number;
    meetings: number;
    repeat_rule: 'terbaik' | 'terakhir';
    max_leave_semesters: number;
    fee_required_for_plan: boolean;
    grade_scale: GradeStep[];
    passing_points: number;
    retake_passed: boolean;
    excused_counts: boolean;
}

export type Term = 'ganjil' | 'genap' | 'antara';

export interface AcademicPeriod {
    id: number;
    start_year: number;
    term: Term;
    status: 'persiapan' | 'berjalan' | 'selesai';
    study_plan_starts_on: string;
    study_plan_ends_on: string;
    classes_start_on: string;
    classes_end_on: string;
    grading_starts_on: string;
    grading_ends_on: string;
}

export interface Room {
    id: number;
    code: string;
    kind: 'kelas' | 'laboratorium';
    capacity: number;
    active: boolean;
}

export interface Course {
    id: number;
    study_program_id: number | null;
    code: string;
    name: string;
    credits: number;
    delivery: 'kuliah' | 'bimbingan';
}

export type CourseKind = 'wajib_nasional' | 'wajib_prodi' | 'pilihan';

export interface CurriculumCourse {
    id: number;
    course_id: number;
    semester: number;
    kind: CourseKind;
    course: Course;
}

export interface Curriculum {
    id: number;
    study_program_id: number;
    name: string;
    start_year: number;
    elective_credits: number;
    status: 'draf' | 'berlaku';
}

export interface Lecturer {
    id: number;
    study_program_id: number;
    name: string;
}

export interface Slot {
    day: number;
    starts_at: number;
    ends_at: number;
    room_id: number | null;
}

export interface Meeting extends Slot {
    id: number;
    room: Room | null;
}

export interface ClassSection {
    id: number;
    academic_period_id: number;
    study_program_id: number;
    course_id: number;
    section: string;
    capacity: number;
    status: 'draf' | 'terbit';
    course: Course;
    study_program: StudyProgram;
    lecturers: { id: number; lecturer_id: number; lecturer: Lecturer }[];
    meetings: Meeting[];
}

export type PlanStatus = 'draf' | 'diajukan' | 'dikembalikan' | 'disetujui';

export interface StudyPlan {
    id: number;
    student_id: number;
    academic_period_id: number;
    status: PlanStatus;
    revision: number;
    submitted_at: string | null;
    approved_at: string | null;
}

export interface PlanEvent {
    id: number;
    actor_name: string;
    action: 'ajukan' | 'tarik' | 'setujui' | 'kembalikan' | 'ubah' | 'batal_ubah';
    classes: string[];
    credits: number;
    note: string | null;
    created_at: string;
}

export interface CreditLimit {
    credits: number;
    semester: number;
    gpa: number | null;
    period: string | null;
}

export interface StudySummary {
    gpa: number | null;
    credits_taken: number;
    credits_passed: number;
    quality: number;
}

export type SheetStatus = 'terbuka' | 'dikirim' | 'terkunci';

export interface StudyResults {
    summary: StudySummary;
    required_credits: number;
    repeat_rule: CampusRules['repeat_rule'];
    periods: {
        semester: number;
        gpa: number | null;
        period: AcademicPeriod;
        pending: Course[];
        grades: {
            id: number;
            course: Course;
            credits: number;
            score: number | null;
            letter: string;
            points: number;
            counted: boolean;
        }[];
    }[];
}
