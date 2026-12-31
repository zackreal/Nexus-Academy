import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { PeriodSelect } from '@/components/PeriodSelect';
import { PlanBadge } from '@/components/PlanBadge';
import { Tabs } from '@/components/Tabs';
import { ButtonLink, Card, Empty, PageHeader, Person, StatusBadge } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { gpa } from '@/lib/format';
import type { AcademicPeriod, SharedProps, Student, StudyPlan } from '@/types';

interface Advisee {
    student: Student;
    semester: number | null;
    gpa: number | null;
    plan: StudyPlan | null;
    credits: number | null;
}

interface Props extends SharedProps {
    rows: Advisee[];
    periods: AcademicPeriod[];
    period: AcademicPeriod | null;
}

const facts = ({ student, semester, gpa: value, credits }: Advisee) =>
    [
        student.nim,
        semester && `semester ${semester}`,
        value !== null && `IPK ${gpa(value)}`,
        credits && `${credits} SKS`,
    ]
        .filter(Boolean)
        .join(', ');

export default function AdviseesIndex() {
    const { rows, periods, period } = usePage<Props>().props;
    const waiting = rows.filter(({ plan }) => plan?.status === 'diajukan');
    const [view, setView] = useState<'menunggu' | 'semua'>(waiting.length > 0 ? 'menunggu' : 'semua');
    const shown = view === 'menunggu' ? waiting : rows;

    return (
        <>
            <Head title="Mahasiswa bimbingan" />
            <PageHeader
                title="Mahasiswa bimbingan"
                note={
                    waiting.length > 0
                        ? `${waiting.length} KRS menunggu persetujuan Anda.`
                        : `${rows.length} mahasiswa. Tidak ada KRS yang menunggu.`
                }
                action={
                    <PeriodSelect
                        periods={periods}
                        value={period?.id ?? null}
                        onChange={(periode) => router.get('/bimbingan', { periode }, { replace: true })}
                    />
                }
            />
            <Card>
                <div className="tumpukan">
                    <div>
                        <Tabs
                            label="Saring mahasiswa"
                            value={view}
                            onChange={setView}
                            options={[
                                ['menunggu', `Menunggu (${waiting.length})`],
                                ['semua', `Semua (${rows.length})`],
                            ]}
                        />
                    </div>
                    {rows.length === 0 && (
                        <Empty icon="mhs" title="Belum ada mahasiswa bimbingan">
                            Program studi belum menetapkan mahasiswa bimbingan untuk Anda.
                        </Empty>
                    )}
                    {rows.length > 0 && shown.length === 0 && (
                        <Empty icon="setuju" title="Tidak ada KRS yang menunggu">
                            Pengajuan mahasiswa bimbingan Anda akan muncul di sini.
                        </Empty>
                    )}
                    {shown.length > 0 && (
                        <ul className="daftar bimbingan">
                            {shown.map((row) => (
                                <li key={row.student.id}>
                                    <Link className="isi tautan-baris" href={`/mahasiswa/${row.student.id}`}>
                                        <Person name={row.student.name} sub={facts(row)} />
                                    </Link>
                                    {row.student.status === 'aktif' ? (
                                        <PlanBadge status={row.plan?.status ?? 'belum'} />
                                    ) : (
                                        <StatusBadge status={row.student.status} />
                                    )}
                                    {row.plan && (row.plan.status !== 'draf' || row.plan.approved_at) && (
                                        <ButtonLink
                                            href={`/bimbingan/${row.plan.id}`}
                                            variant={row.plan.status === 'diajukan' ? 'utama' : 'sekunder'}
                                        >
                                            {row.plan.status === 'diajukan' ? 'Periksa' : 'Lihat'} KRS
                                            <span className="sr"> {row.student.name}</span>
                                        </ButtonLink>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </Card>
        </>
    );
}

AdviseesIndex.layout = AppLayout;
