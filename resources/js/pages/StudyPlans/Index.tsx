import { Head, Link, usePage } from '@inertiajs/react';
import { PlanBadge } from '@/components/PlanBadge';
import { SearchForm } from '@/components/SearchForm';
import { Table } from '@/components/Table';
import { ButtonLink, Card, Empty, PageHeader, Person, Select } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { dateRange, number, periodName, planStatuses, programName } from '@/lib/format';
import type { AcademicPeriod, Paginated, PlanStatus, SharedProps, Student, StudyPlan, StudyProgram } from '@/types';

interface Props extends SharedProps {
    students: Paginated<Student>;
    plans: Record<number, StudyPlan>;
    credits: Record<number, number>;
    advisors: Record<number, string>;
    counts: Record<PlanStatus | 'belum', number>;
    filters: { cari: string | null; periode: number | null; prodi: number | null; krs: string | null };
    periods: AcademicPeriod[];
    period: AcademicPeriod | null;
    programs: StudyProgram[];
}

const order = ['belum', 'draf', 'dikembalikan', 'diajukan', 'disetujui'] as const;

export default function StudyPlansIndex() {
    const { students, plans, credits, advisors, counts, filters, periods, period, programs } = usePage<Props>().props;
    const sum = order.reduce((all, status) => all + counts[status], 0);
    const link = (krs: string) => {
        const query = new URLSearchParams();
        for (const [key, value] of Object.entries({ ...filters, krs: filters.krs === krs ? null : krs })) {
            if (value) query.set(key, String(value));
        }

        return `/pemantauan-krs?${query}`;
    };

    return (
        <>
            <Head title="Pemantauan KRS" />
            <PageHeader
                title="Pemantauan KRS"
                note={
                    period
                        ? `${periodName(period)}, KRS ${dateRange(period.study_plan_starts_on, period.study_plan_ends_on)}.`
                        : undefined
                }
            />
            <div className="tumpukan">
                <Card>
                    <p>
                        <b>{sum > 0 ? Math.round((counts.disetujui / sum) * 100) : 0}% mahasiswa aktif</b> sudah punya
                        KRS yang disetujui.
                    </p>
                    <div className="tumpuk sela-m" aria-hidden="true">
                        {order
                            .filter((status) => counts[status] > 0)
                            .map((status) => (
                                <i key={status} className={`w-${status}`} style={{ flexGrow: counts[status] }} />
                            ))}
                    </div>
                    <ul className="tumpuk-l pilih-status">
                        {order.map((status) => (
                            <li key={status}>
                                <Link
                                    href={link(status)}
                                    aria-current={filters.krs === status ? 'true' : undefined}
                                    preserveState
                                    preserveScroll
                                >
                                    <i className={`w-${status}`} />
                                    {planStatuses[status][0]}
                                    <b>{number(counts[status])}</b>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </Card>
                <Card flush>
                    <SearchForm path="/pemantauan-krs" placeholder="Cari nama atau NIM" filters={filters}>
                        {(change) => (
                            <>
                                <Select
                                    label="Periode"
                                    value={period?.id ?? ''}
                                    onChange={(event) => change('periode', event.target.value)}
                                    options={periods.map((row): [string, string] => [String(row.id), periodName(row)])}
                                />
                                {programs.length > 1 && (
                                    <Select
                                        label="Program studi"
                                        value={filters.prodi ?? ''}
                                        onChange={(event) => change('prodi', event.target.value)}
                                        options={[
                                            ['', 'Semua'],
                                            ...programs.map((row): [string, string] => [
                                                String(row.id),
                                                programName(row),
                                            ]),
                                        ]}
                                    />
                                )}
                            </>
                        )}
                    </SearchForm>
                    <Table
                        label="KRS mahasiswa"
                        rows={students}
                        columns={[
                            {
                                title: 'Mahasiswa',
                                cell: (student) => (
                                    <Link className="tautan-baris" href={`/mahasiswa/${student.id}`}>
                                        <Person name={student.name} sub={student.nim} />
                                    </Link>
                                ),
                            },
                            { title: 'Angkatan', cell: (student) => student.entry_year },
                            { title: 'Dosen PA', cell: (student) => advisors[student.id] ?? 'Belum ditetapkan' },
                            {
                                title: 'SKS',
                                cell: (student) => (plans[student.id] ? (credits[plans[student.id].id] ?? 0) : '-'),
                            },
                            {
                                title: 'KRS',
                                cell: (student) => <PlanBadge status={plans[student.id]?.status ?? 'belum'} />,
                            },
                        ]}
                        empty={
                            <Empty
                                title="Tidak ada mahasiswa yang cocok"
                                action={<ButtonLink href="/pemantauan-krs">Hapus saringan</ButtonLink>}
                            >
                                Ubah kata pencarian atau pilih status KRS yang lain.
                            </Empty>
                        }
                    />
                </Card>
            </div>
        </>
    );
}

StudyPlansIndex.layout = AppLayout;
