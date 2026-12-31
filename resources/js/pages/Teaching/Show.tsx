import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ClassSummary } from '@/components/ClassSummary';
import { PeriodSelect } from '@/components/PeriodSelect';
import { Card, Empty, PageHeader } from '@/components/ui';
import { Week } from '@/components/Week';
import AppLayout from '@/layouts/AppLayout';
import { classCode, slotTime } from '@/lib/format';
import type { AcademicPeriod, ClassSection, SharedProps } from '@/types';

interface Props extends SharedProps {
    classes: ClassSection[];
    periods: AcademicPeriod[];
    periodId: number;
}

export default function TeachingShow() {
    const { classes, periods, periodId } = usePage<Props>().props;
    const [selected, setSelected] = useState<ClassSection | null>(null);
    const credits = classes.reduce((sum, { course }) => sum + course.credits, 0);

    return (
        <>
            <Head title="Jadwal mengajar" />
            <PageHeader
                title="Jadwal mengajar"
                note={classes.length > 0 ? `${classes.length} kelas, ${credits} SKS.` : undefined}
                action={
                    periods.length > 1 && (
                        <PeriodSelect
                            periods={periods}
                            value={periodId}
                            onChange={(periode) =>
                                router.get('/jadwal-mengajar', { periode }, { preserveState: true, replace: true })
                            }
                        />
                    )
                }
            />
            {classes.length === 0 ? (
                <Card>
                    <Empty icon="jadwal" title="Belum ada kelas untuk Anda">
                        Kelas muncul di sini setelah program studi menerbitkan jadwalnya.
                    </Empty>
                </Card>
            ) : (
                <div className="tumpukan">
                    <Card>
                        <Week
                            classes={classes}
                            detail={(section, { room }) => room?.code ?? 'Belum ada ruang'}
                            onOpen={setSelected}
                        />
                    </Card>
                    <Card title="Daftar kelas">
                        <ul className="daftar">
                            {classes.map((section) => (
                                <li key={section.id}>
                                    <button
                                        type="button"
                                        className="isi tautan-baris"
                                        onClick={() => setSelected(section)}
                                    >
                                        <b>{section.course.name}</b>
                                        <small>
                                            {classCode(section)}, {section.course.credits} SKS.{' '}
                                            {section.meetings
                                                .map((meeting) => `${slotTime(meeting)}, ${meeting.room?.code}`)
                                                .join('; ') || 'Bimbingan, tanpa jadwal mingguan'}
                                        </small>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </Card>
                </div>
            )}
            {selected && <ClassSummary section={selected} onClose={() => setSelected(null)} />}
        </>
    );
}

TeachingShow.layout = AppLayout;
