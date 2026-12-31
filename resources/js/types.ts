export type Permission =
    | 'pengguna.lihat'
    | 'pengguna.kelola'
    | 'institusi.kelola'
    | 'kebijakan.lihat'
    | 'kebijakan.kelola'
    | 'mahasiswa.lihat'
    | 'audit.lihat';

export interface SharedProps {
    auth: { name: string; email: string; roles: string[]; permissions: Permission[] } | null;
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

export interface CampusRules {
    credit_tiers: { min_gpa: number; credits: number }[];
    min_attendance: number;
    meetings: number;
    repeat_rule: 'terbaik' | 'terakhir';
    max_leave_semesters: number;
    fee_required_for_plan: boolean;
}
