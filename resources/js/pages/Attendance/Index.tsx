import { Head, Link, router, usePage } from '@inertiajs/react';
import { Badge, Card, Empty, Meter, PageHeader, Select } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { classCode, date, dateRange, lecturerNames, meetingTimes, periodName, programName } from '@/lib/format';
import type { AcademicPeriod, ClassSection, SharedProps, StudyProgram } from '@/types';

interface Props extends SharedProps {
    rows: {
        id: number;
        section: ClassSection;
        students: number;
        held: number;
        last: string | null;
        short: number;
    }[];
    reporting: boolean;
    meetings: number;
    minAttendance: number;
    programs: StudyProgram[];
    filters: { periode: number | null; prodi: number | null };
    periods: AcademicPeriod[];
    period: AcademicPeriod | null;
}

export default function AttendanceIndex() {
    const { rows, reporting, meetings, minAttendance, programs, filters, periods, period } = usePage<Props>().props;
    const path = reporting ? '/rekap-presensi' : '/presensi';
    const title = reporting ? 'Rekap presensi' : 'Presensi';
    const headings = [
        'Kelas',
        reporting ? 'Dosen' : 'Jadwal',
        'Pertemuan',
        'Terakhir dicatat',
        `Di bawah ${minAttendance}%`,
    ];
    const change = (changes: Partial<Record<keyof Props['filters'], string>>) => {
        const query = { periode: String(filters.periode ?? ''), prodi: String(filters.prodi ?? ''), ...changes };
        router.get(path, query, { preserveState: true, replace: true });
    };

    return (
        <>
            <Head title={title} />
            <PageHeader
                title={title}
                note={
                    period
                        ? `${periodName(period)}. Masa kuliah ${dateRange(period.classes_start_on, period.classes_end_on)}.`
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
                </div>
                {rows.length === 0 ? (
                    <Empty icon="hadir" title="Tidak ada kelas di periode ini">
                        {reporting
                            ? 'Kelas muncul setelah diterbitkan. Pilih periode atau program studi lain.'
                            : 'Kelas tatap muka yang Anda ampu muncul di sini setelah diterbitkan program studi.'}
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
                                {rows.map(({ id, section, students, held, last, short }) => (
                                    <tr key={id}>
                                        <td className="utama" data-l={headings[0]}>
                                            <Link className="tautan-baris" href={`/presensi/${id}`}>
                                                <span>
                                                    <b>{section.course.name}</b>
                                                    <small className="redup blok-k">
                                                        {classCode(section)}, {students} peserta
                                                    </small>
                                                </span>
                                            </Link>
                                        </td>
                                        <td data-l={headings[1]}>
                                            {reporting ? lecturerNames(section) : meetingTimes(section)}
                                        </td>
                                        <td data-l={headings[2]}>
                                            <div className="kemajuan">
                                                <span>
                                                    {held} dari {meetings}
                                                </span>
                                                <Meter
                                                    value={held}
                                                    max={meetings}
                                                    label="Pertemuan tercatat"
                                                    tone={held >= meetings ? 'sukses' : undefined}
                                                />
                                            </div>
                                        </td>
                                        <td data-l={headings[3]}>
                                            {last ? date(last) : <span className="redup">Belum ada</span>}
                                        </td>
                                        <td data-l={headings[4]}>
                                            {short > 0 ? (
                                                <Badge tone="bahaya">{short} mahasiswa</Badge>
                                            ) : (
                                                <span className="redup">Tidak ada</span>
                                            )}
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

AttendanceIndex.layout = AppLayout;
