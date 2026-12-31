import { Head, Link, router, usePage } from '@inertiajs/react';
import { SheetBadge } from '@/components/PlanBadge';
import { ButtonLink, Card, Empty, Meter, PageHeader, Select } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { classCode, dateRange, lecturerNames, periodName, programName, sheetStatuses } from '@/lib/format';
import type { AcademicPeriod, ClassSection, SharedProps, SheetStatus, StudyProgram } from '@/types';

interface Props extends SharedProps {
    rows: { id: number; section: ClassSection; students: number; graded: number; status: SheetStatus }[];
    reviewing: boolean;
    programs: StudyProgram[];
    filters: { periode: number | null; prodi: number | null; status: SheetStatus | null };
    periods: AcademicPeriod[];
    period: AcademicPeriod | null;
}

export default function GradesIndex() {
    const { rows, reviewing, programs, filters, periods, period } = usePage<Props>().props;
    const path = reviewing ? '/pemeriksaan-nilai' : '/nilai';
    const title = reviewing ? 'Pemeriksaan nilai' : 'Nilai kelas';
    const headings = reviewing ? ['Kelas', 'Dosen', 'Nilai lengkap', 'Status'] : ['Kelas', 'Nilai lengkap', 'Status'];
    const change = (changes: Record<string, string>) => {
        const query = Object.entries({ ...filters, ...changes }).filter(([, value]) => value);
        router.get(path, Object.fromEntries(query) as Record<string, string>, { preserveState: true, replace: true });
    };

    return (
        <>
            <Head title={title} />
            <PageHeader
                title={title}
                note={
                    period
                        ? `${periodName(period)}. Pengiriman nilai ${dateRange(period.grading_starts_on, period.grading_ends_on)}.`
                        : undefined
                }
            />
            <Card flush>
                <div className="saring">
                    <Select
                        label="Periode"
                        value={period?.id ?? ''}
                        onChange={(event) => change({ periode: event.target.value })}
                        options={periods.map((row): [string, string] => [String(row.id), periodName(row)])}
                    />
                    {programs.length > 1 && (
                        <Select
                            label="Program studi"
                            value={filters.prodi ?? ''}
                            onChange={(event) => change({ prodi: event.target.value })}
                            options={[
                                ['', 'Semua'],
                                ...programs.map((row): [string, string] => [String(row.id), programName(row)]),
                            ]}
                        />
                    )}
                    <Select
                        label="Status"
                        value={filters.status ?? ''}
                        onChange={(event) => change({ status: event.target.value })}
                        options={[
                            ['', 'Semua'],
                            ...Object.entries(sheetStatuses).map(([value, [text]]): [string, string] => [value, text]),
                        ]}
                    />
                </div>
                {rows.length === 0 ? (
                    <Empty
                        icon="laporan"
                        title="Tidak ada kelas di sini"
                        action={filters.status && <ButtonLink href={path}>Tampilkan semua status</ButtonLink>}
                    >
                        {reviewing
                            ? 'Kelas muncul setelah diterbitkan. Pilih periode atau status lain.'
                            : 'Tidak ada kelas yang Anda ampu untuk pilihan ini.'}
                    </Empty>
                ) : (
                    <div className="tbl-s">
                        <table className="tbl">
                            <caption className="sr">{title}</caption>
                            <thead>
                                <tr>
                                    {headings.map((heading) => (
                                        <th key={heading} scope="col">
                                            {heading}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map(({ id, section, students, graded, status }) => (
                                    <tr key={id}>
                                        <td className="utama" data-l="Kelas">
                                            <Link className="tautan-baris" href={`/nilai/${id}`}>
                                                <span>
                                                    <b>{section.course.name}</b>
                                                    <small className="redup blok-k">
                                                        {classCode(section)}, {section.course.credits} SKS
                                                    </small>
                                                </span>
                                            </Link>
                                        </td>
                                        {reviewing && <td data-l="Dosen">{lecturerNames(section)}</td>}
                                        <td data-l="Nilai lengkap">
                                            {students === 0 ? (
                                                <span className="redup">Belum ada peserta</span>
                                            ) : (
                                                <div className="kemajuan">
                                                    <span>
                                                        {graded} dari {students}
                                                    </span>
                                                    <Meter
                                                        value={graded}
                                                        max={students}
                                                        label="Nilai lengkap"
                                                        tone={graded === students ? 'sukses' : undefined}
                                                    />
                                                </div>
                                            )}
                                        </td>
                                        <td data-l="Status">
                                            <SheetBadge status={status} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </>
    );
}

GradesIndex.layout = AppLayout;
