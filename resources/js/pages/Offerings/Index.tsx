import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ClassSummary } from '@/components/ClassSummary';
import { PeriodSelect } from '@/components/PeriodSelect';
import { Tabs } from '@/components/Tabs';
import { Button, Card, Empty, PageHeader, Select } from '@/components/ui';
import { Week } from '@/components/Week';
import AppLayout from '@/layouts/AppLayout';
import { classCode, dateRange, lecturerNames, slotTime } from '@/lib/format';
import type { AcademicPeriod, ClassSection, SharedProps } from '@/types';

interface Props extends SharedProps {
    classes: ClassSection[];
    semesters: Record<number, number>;
    periods: AcademicPeriod[];
    periodId: number | null;
    suggestedSemester: number | null;
    hasCurriculum: boolean;
}

export default function OfferingsIndex() {
    const { classes, semesters, periods, periodId, suggestedSemester, hasCurriculum } = usePage<Props>().props;
    const available = [...new Set(classes.map(({ course_id }) => semesters[course_id]))].sort((a, b) => a - b);
    const [choice, setChoice] = useState<string | null>(null);
    const [view, setView] = useState<'daftar' | 'jadwal'>('daftar');
    const [selected, setSelected] = useState<ClassSection | null>(null);
    const suggested = suggestedSemester !== null && available.includes(suggestedSemester) ? suggestedSemester : '';
    const semester = choice ?? String(suggested);
    const shown = classes.filter(({ course_id }) => !semester || semesters[course_id] === Number(semester));
    const period = periods.find(({ id }) => id === periodId);

    return (
        <>
            <Head title="Kelas yang dibuka" />
            <PageHeader
                title="Kelas yang dibuka"
                note={period && `KRS dibuka ${dateRange(period.study_plan_starts_on, period.study_plan_ends_on)}.`}
                action={
                    periods.length > 1 && (
                        <PeriodSelect
                            periods={periods}
                            value={periodId}
                            onChange={(periode) => {
                                setChoice(null);
                                router.get('/penawaran-kelas', { periode }, { preserveState: true, replace: true });
                            }}
                        />
                    )
                }
            />
            {classes.length === 0 ? (
                <Card>
                    <Empty icon="kelas" title="Belum ada kelas yang dibuka">
                        {hasCurriculum
                            ? 'Kelas muncul di sini setelah program studi menerbitkan jadwalnya.'
                            : 'Kurikulum untuk angkatan Anda belum terbit. Hubungi program studi.'}
                    </Empty>
                </Card>
            ) : (
                <Card>
                    <div className="tumpukan">
                        <div className="baris antara penawaran">
                            <Tabs
                                label="Tampilan kelas"
                                value={view}
                                onChange={setView}
                                options={[
                                    ['daftar', 'Daftar'],
                                    ['jadwal', 'Jadwal'],
                                ]}
                            />
                            <Select
                                label="Semester kurikulum"
                                value={semester}
                                options={[
                                    ['', 'Semua semester'],
                                    ...available.map((value): [string, string] => [String(value), `Semester ${value}`]),
                                ]}
                                onChange={(event) => setChoice(event.target.value)}
                            />
                        </div>
                        {view === 'jadwal' ? (
                            <Week
                                classes={shown}
                                detail={(section, { room }) => room?.code ?? 'Belum ada ruang'}
                                onOpen={setSelected}
                            />
                        ) : (
                            <ul className="daftar">
                                {shown.map((section) => (
                                    <li key={section.id}>
                                        <div className="isi">
                                            <b>
                                                {section.course.name}, kelas {section.section}
                                            </b>
                                            <small>
                                                {classCode(section)}, {section.course.credits} SKS.{' '}
                                                {lecturerNames(section)}
                                            </small>
                                            <small>
                                                {section.meetings
                                                    .map((meeting) => `${slotTime(meeting)}, ${meeting.room?.code}`)
                                                    .join('; ') || 'Bimbingan, tanpa jadwal mingguan'}
                                            </small>
                                        </div>
                                        <Button
                                            small
                                            aria-label={`Rincian ${classCode(section)}`}
                                            onClick={() => setSelected(section)}
                                        >
                                            Rincian
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </Card>
            )}
            {selected && <ClassSummary section={selected} onClose={() => setSelected(null)} />}
        </>
    );
}

OfferingsIndex.layout = AppLayout;
