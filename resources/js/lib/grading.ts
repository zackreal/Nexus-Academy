import type { AttendanceSummary } from '@/lib/attendance';
import type { AcademicPeriod, ClassSection, GradeStep, SharedProps, SheetStatus } from '@/types';

export interface GradeComponent {
    id: number | null;
    name: string;
    weight: number;
}

export interface GradeRow {
    enrollment_id: number;
    nim: string;
    name: string;
    scores: (number | null)[];
    attendance: AttendanceSummary;
    grade: { score: number; letter: string; points: number } | null;
    correcting: boolean;
}

export interface GradeSheetProps extends SharedProps {
    section: ClassSection;
    period: AcademicPeriod;
    components: GradeComponent[];
    rows: GradeRow[];
    scale: GradeStep[];
    status: SheetStatus;
    note: string | null;
    hidden: boolean;
    canFill: boolean;
    blocked: string | null;
    canSubmit: boolean;
    submissionOpen: boolean;
    canReview: boolean;
    teaches: boolean;
    errors: Record<string, string>;
}

/** Perhitungan yang sama dengan server, supaya nilai akhir terlihat sebelum disimpan. */
export function finalScore(components: GradeComponent[], scores: (number | null | undefined)[]) {
    if (components.some((_, index) => scores[index] == null)) return null;

    return Math.floor(
        (components.reduce((sum, { weight }, index) => sum + weight * (scores[index] ?? 0), 0) + 50) / 100,
    );
}

export const letterFor = (scale: GradeStep[], value: number) =>
    (scale.find(({ min_score }) => value >= min_score * 100) ?? scale[scale.length - 1]).letter;
