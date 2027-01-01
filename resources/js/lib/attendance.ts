import type { Tone } from '@/lib/format';
import type { AcademicPeriod, ClassSection, SharedProps } from '@/types';

export type Mark = 'hadir' | 'izin' | 'sakit' | 'alpa';

export const marks: Record<Mark, [string, string, Tone]> = {
    hadir: ['H', 'Hadir', 'sukses'],
    izin: ['I', 'Izin', 'awas'],
    sakit: ['S', 'Sakit', 'awas'],
    alpa: ['A', 'Alpa', 'bahaya'],
};

export const markNames = Object.keys(marks) as Mark[];

export interface AttendanceSummary {
    hadir: number;
    izin: number;
    sakit: number;
    alpa: number;
    recorded: number;
    percent: number | null;
    remaining: number;
    standing: 'aman' | 'mendekati' | 'kurang';
}

export interface Progress {
    held: number;
    planned: number;
}

export interface AttendanceRow {
    student_id: number;
    nim: string;
    name: string;
    marks: (Mark | null)[];
    summary: AttendanceSummary;
}

export interface Session {
    id: number;
    number: number;
    held_on: string;
    topic: string;
    recorded_by: number;
}

export interface Correction {
    id: number;
    session_number: number;
    before: Mark | null;
    after: Mark;
    reason: string;
    corrected_by: number;
    created_at: string;
    student: { nim: string; name: string };
}

export interface AttendanceProps extends SharedProps {
    section: ClassSection;
    period: AcademicPeriod;
    sessions: Session[];
    rows: AttendanceRow[];
    corrections: Correction[];
    names: Record<string, string>;
    progress: Progress;
    next: { number: number; held_on: string; due: boolean } | null;
    earliest: string;
    latest: string;
    minAttendance: number;
    excusedCounts: boolean;
    canRecord: boolean;
    blocked: string | null;
    teaches: boolean;
    errors: Record<string, string>;
}

/** Kalimat tentang sisa jatah tidak hadir, menurut sisa pertemuan semester ini. */
export function allowance({ recorded, remaining, standing }: AttendanceSummary, { held, planned }: Progress) {
    if (recorded === 0) return 'Belum ada kehadiran yang tercatat';
    if (standing === 'kurang') return `Melewati batas ${-remaining} kali`;
    if (planned === held) return 'Memenuhi batas minimal';

    return remaining === 0 ? 'Jatah tidak hadir sudah habis' : `Masih boleh tidak hadir ${remaining} kali`;
}

export const ruleNote = (minAttendance: number, excusedCounts: boolean) =>
    `Batas minimal kehadiran ${minAttendance}%. Izin dan sakit ${excusedCounts ? 'ikut' : 'tidak'} dihitung sebagai hadir.`;

/** Misalnya "12 hadir, 1 sakit". Status yang tidak pernah terjadi dilewati, kecuali hadir. */
export const breakdown = (summary: AttendanceSummary) =>
    markNames
        .filter((name) => name === 'hadir' || summary[name] > 0)
        .map((name) => `${summary[name]} ${name}`)
        .join(', ');
