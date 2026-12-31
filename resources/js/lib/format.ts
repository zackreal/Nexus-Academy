import type {
    AcademicPeriod,
    ClassSection,
    CourseKind,
    PlanStatus,
    SheetStatus,
    Slot,
    StudentStatus,
    StudyProgram,
    Timezone,
} from '@/types';

const zones: Record<Timezone, string> = { WIB: 'Asia/Jakarta', WITA: 'Asia/Makassar', WIT: 'Asia/Jayapura' };

export const number = (value: number) => value.toLocaleString('id-ID');

export const gpa = (hundredths: number) => (hundredths / 100).toFixed(2).replace('.', ',');

export function dateTime(value: string, zone: Timezone = 'WIB') {
    const text = new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: zones[zone],
    }).format(new Date(value));

    return `${text} ${zone}`;
}

export const date = (value: string) =>
    new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
        new Date(`${value}T00:00:00Z`),
    );

export const initials = (name: string) =>
    name
        .replace(/,.*/, '')
        .split(' ')
        .filter((word) => /^\p{L}/u.test(word) && !word.endsWith('.'))
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join('');

export const programName = (program: StudyProgram) => `${program.degree} ${program.name}`;

export type Tone = 'netral' | 'sukses' | 'awas' | 'bahaya' | 'info';

export const studentStatuses: Record<StudentStatus, [string, Tone]> = {
    aktif: ['Aktif', 'sukses'],
    cuti: ['Cuti', 'awas'],
    nonaktif: ['Nonaktif', 'bahaya'],
    lulus: ['Lulus', 'info'],
    mengundurkan_diri: ['Mengundurkan diri', 'netral'],
    dikeluarkan: ['Dikeluarkan', 'bahaya'],
    putus_studi: ['Putus studi', 'bahaya'],
    mutasi: ['Mutasi', 'netral'],
    wafat: ['Wafat', 'netral'],
};

export const days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const clock = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, '0')}.${String(minutes % 60).padStart(2, '0')}`;

export const slotTime = (slot: Slot) => `${days[slot.day - 1]} ${clock(slot.starts_at)} sampai ${clock(slot.ends_at)}`;

export const terms = { ganjil: 'Ganjil', genap: 'Genap', antara: 'Antara' };

export const periodName = (period: AcademicPeriod) =>
    `${terms[period.term]} ${period.start_year}/${period.start_year + 1}`;

export const dateRange = (from: string, to: string) => `${date(from)} sampai ${date(to)}`;

export const courseKinds: Record<CourseKind, string> = {
    wajib_nasional: 'Wajib nasional',
    wajib_prodi: 'Wajib prodi',
    pilihan: 'Pilihan',
};

export const classCode = (section: ClassSection) => `${section.course.code}-${section.section}`;

export const lecturerNames = (section: ClassSection) =>
    section.lecturers.map(({ lecturer }) => lecturer.name).join('; ') || 'Belum ada dosen';

export const meetingTimes = (section: ClassSection) =>
    section.meetings.map(slotTime).join('; ') || 'Bimbingan, tanpa jadwal mingguan';

export const planStatuses: Record<PlanStatus | 'belum', [string, Tone]> = {
    belum: ['Belum mengisi', 'bahaya'],
    draf: ['Draf', 'netral'],
    diajukan: ['Menunggu PA', 'info'],
    dikembalikan: ['Dikembalikan', 'awas'],
    disetujui: ['Disetujui', 'sukses'],
};

export const sheetStatuses: Record<SheetStatus, [string, Tone]> = {
    terbuka: ['Diisi dosen', 'netral'],
    dikirim: ['Diperiksa prodi', 'info'],
    terkunci: ['Terkunci', 'sukses'],
};

/** Nilai angka disimpan dalam perseratus: 8750 tampil sebagai 87,5. */
export const score = (hundredths: number) =>
    (hundredths / 100).toLocaleString('id-ID', { maximumFractionDigits: 2, useGrouping: false });

/** Membaca ketikan seperti "87,5". `null` untuk kosong, `undefined` bila bukan nilai 0 sampai 100. */
export function parseScore(text: string): number | null | undefined {
    const value = text.trim().replace(',', '.');
    if (value === '') return null;
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(value) || Number(value) > 100) return undefined;

    return Math.round(Number(value) * 100);
}
