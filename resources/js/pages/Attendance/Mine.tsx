import { Head, router, usePage } from '@inertiajs/react';
import { MarkBadge, StandingBadge, Strip } from '@/components/Attendance';
import { PeriodSelect } from '@/components/PeriodSelect';
import { ButtonLink, Card, Empty, PageHeader } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { allowance, ruleNote, type AttendanceSummary, type Mark, type Progress } from '@/lib/attendance';
import { classCode, date, lecturerNames } from '@/lib/format';
import type { AcademicPeriod, ClassSection, SharedProps } from '@/types';

interface CourseAttendance {
    section: ClassSection;
    summary: AttendanceSummary;
    progress: Progress;
    sessions: { number: number; held_on: string; topic: string; status: Mark | null }[];
}

interface Props extends SharedProps {
    courses: CourseAttendance[];
    periods: AcademicPeriod[];
    period: AcademicPeriod | null;
    minAttendance: number;
    excusedCounts: boolean;
}

export default function AttendanceMine() {
    const { courses, periods, period, minAttendance, excusedCounts } = usePage<Props>().props;

    return (
        <>
            <Head title="Kehadiran" />
            <PageHeader
                title="Kehadiran"
                note={`${ruleNote(minAttendance, excusedCounts)} Bila ada yang keliru, hubungi dosen pengampunya.`}
                action={
                    periods.length > 1 && (
                        <PeriodSelect
                            periods={periods}
                            value={period?.id ?? null}
                            onChange={(periode) => router.get('/kehadiran', { periode }, { replace: true })}
                        />
                    )
                }
            />
            {courses.length === 0 ? (
                <Card>
                    <Empty
                        icon="hadir"
                        title="Belum ada kelas yang Anda ikuti"
                        action={<ButtonLink href="/krs">Buka KRS</ButtonLink>}
                    >
                        Kehadiran muncul di sini setelah KRS Anda disetujui Dosen PA.
                    </Empty>
                </Card>
            ) : (
                <div className="tumpukan">
                    {courses.map((course) => (
                        <Course key={course.section.id} course={course} />
                    ))}
                </div>
            )}
        </>
    );
}

AttendanceMine.layout = AppLayout;

function Course({ course: { section, summary, progress, sessions } }: { course: CourseAttendance }) {
    return (
        <section className="card hadir-mk">
            <header>
                <div>
                    <h2>{section.course.name}</h2>
                    <p className="redup">
                        {classCode(section)}, {lecturerNames(section)}
                    </p>
                </div>
                <StandingBadge summary={summary} />
            </header>
            <p>
                <b className="angka">{summary.percent === null ? '-' : `${summary.percent}%`}</b>{' '}
                <span className="redup">
                    Hadir {summary.hadir} dari {summary.recorded} pertemuan. {allowance(summary, progress)}.
                </span>
            </p>
            <Strip values={sessions.map(({ status }) => status)} planned={progress.planned} />
            {sessions.length > 0 && (
                <details>
                    <summary>Lihat tanggal dan materi</summary>
                    <ul className="daftar">
                        {sessions.map(({ number, held_on, topic, status }) => (
                            <li key={number}>
                                <div className="isi">
                                    <b>
                                        {number}. {topic}
                                    </b>
                                    <small>{date(held_on)}</small>
                                </div>
                                <MarkBadge mark={status} />
                            </li>
                        ))}
                    </ul>
                </details>
            )}
        </section>
    );
}
