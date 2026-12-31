import type { StudentStatus, StudyProgram, Timezone } from '@/types';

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
