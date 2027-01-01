import { Head, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { MarkBadge, StandingBadge, Strip } from '@/components/Attendance';
import { SessionForm } from '@/components/SessionForm';
import { Tabs } from '@/components/Tabs';
import { Card, Empty, Notice, PageHeader, Person, Select } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { allowance, breakdown, ruleNote, type AttendanceProps } from '@/lib/attendance';
import { classCode, date, dateTime, lecturerNames, periodName } from '@/lib/format';

type Tab = 'pertemuan' | 'rekap' | 'koreksi';

export default function AttendanceShow() {
    const { section, period, sessions, rows, corrections, next, canRecord, blocked, teaches, errors } =
        usePage<AttendanceProps>().props;
    const [tab, setTab] = useState<Tab>(teaches ? 'pertemuan' : 'rekap');
    const addable = canRecord && next !== null;
    const [chosen, setChosen] = useState(addable && next.due ? next.number : sessions.length);
    const [version, setVersion] = useState(0);
    const last = addable ? next.number : sessions.length;
    const number = Math.min(Math.max(chosen, 1), last);
    // Isi dari server yang berubah, misalnya karena dosen lain lebih dulu menyimpan, mengganti isian di layar.
    const contents = rows.map(({ marks }) => marks[number - 1]?.[0] ?? '-').join('');
    const options = Array.from({ length: last }, (_, index): [string, string] => {
        const session = sessions[last - index - 1];

        return [
            String(last - index),
            `Pertemuan ${last - index}, ${session ? date(session.held_on) : 'belum dicatat'}`,
        ];
    });

    return (
        <>
            <Head title={`Presensi ${classCode(section)}`} />
            <PageHeader
                title={section.course.name}
                note={`Kelas ${classCode(section)}, ${periodName(period)}, ${lecturerNames(section)}`}
            />
            <div className="tumpukan">
                {errors.session && <Notice tone="bahaya" title={errors.session} />}
                {teaches && blocked && <Notice title={blocked} />}
                <Tabs
                    label="Bagian presensi"
                    value={tab}
                    onChange={setTab}
                    options={[
                        ['pertemuan', 'Pertemuan'],
                        ['rekap', 'Rekap'],
                        ['koreksi', corrections.length > 0 ? `Koreksi (${corrections.length})` : 'Koreksi'],
                    ]}
                />
                {tab === 'pertemuan' &&
                    (last === 0 ? (
                        <Card>
                            <Empty icon="hadir" title="Belum ada pertemuan yang dicatat">
                                Masa kuliah mulai {date(period.classes_start_on)}.
                            </Empty>
                        </Card>
                    ) : (
                        <>
                            <div className="pilih-pertemuan">
                                <Select
                                    label="Pertemuan"
                                    value={number}
                                    options={options}
                                    onChange={(event) => setChosen(Number(event.target.value))}
                                />
                            </div>
                            <SessionForm
                                key={`${number}-${version}-${sessions[number - 1]?.id}-${contents}`}
                                session={sessions[number - 1] ?? null}
                                number={number}
                                onSaved={() => setVersion((before) => before + 1)}
                            />
                        </>
                    ))}
                {tab === 'rekap' && <Recap />}
                {tab === 'koreksi' && <Corrections />}
            </div>
        </>
    );
}

AttendanceShow.layout = AppLayout;

function Recap() {
    const { rows, progress, minAttendance, excusedCounts } = usePage<AttendanceProps>().props;
    const [filter, setFilter] = useState<'' | 'perhatian'>('');
    const risky = rows.filter(({ summary }) => summary.standing !== 'aman');
    const shown = filter ? risky : rows;
    const headings = ['Mahasiswa', 'Kehadiran', 'Pertemuan', 'Status'];

    return (
        <Card flush>
            <div className="saring antara">
                <div>
                    <h2>Rekap kehadiran</h2>
                    <p className="redup">
                        {progress.held} pertemuan sudah dicatat. {ruleNote(minAttendance, excusedCounts)}
                    </p>
                </div>
                <Select
                    label="Tampilkan"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value as typeof filter)}
                    options={[
                        ['', `Semua mahasiswa (${rows.length})`],
                        ['perhatian', `Perlu perhatian (${risky.length})`],
                    ]}
                />
            </div>
            {shown.length === 0 ? (
                <Empty icon="mhs" title={filter ? 'Semua mahasiswa aman' : 'Belum ada peserta'}>
                    {filter
                        ? 'Tidak ada yang mendekati atau melewati batas minimal kehadiran.'
                        : 'Mahasiswa muncul setelah KRS-nya disetujui Dosen PA.'}
                </Empty>
            ) : (
                <div className="tbl-s">
                    <table className="tbl rekap">
                        <caption className="sr">Rekap kehadiran</caption>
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
                            {shown.map(({ student_id, name, nim, marks, summary }) => (
                                <tr key={student_id}>
                                    <td className="utama" data-l={headings[0]}>
                                        <Person name={name} sub={nim} />
                                    </td>
                                    <td data-l={headings[1]}>
                                        <span>
                                            <b>{summary.percent === null ? '-' : `${summary.percent}%`}</b>
                                            <small className="redup blok-k">{breakdown(summary)}</small>
                                        </span>
                                    </td>
                                    <td data-l={headings[2]} className="sel-pert">
                                        <Strip values={marks} planned={progress.planned} />
                                    </td>
                                    <td data-l={headings[3]}>
                                        <span>
                                            <StandingBadge summary={summary} />
                                            {(summary.standing === 'kurang' || progress.planned > progress.held) && (
                                                <small className="redup blok-k">{allowance(summary, progress)}</small>
                                            )}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Card>
    );
}

function Corrections() {
    const { corrections, names, campus } = usePage<AttendanceProps>().props;

    return (
        <Card title="Riwayat koreksi" note="Setiap perubahan kehadiran setelah presensi disimpan. Tidak bisa dihapus.">
            {corrections.length === 0 ? (
                <Empty icon="ubah" title="Belum ada koreksi">
                    Kehadiran yang keliru bisa dikoreksi dosen dari pertemuannya, dengan alasan.
                </Empty>
            ) : (
                <ul className="daftar">
                    {corrections.map((row) => (
                        <li key={row.id}>
                            <div className="isi">
                                <b>
                                    {row.student.name}, pertemuan {row.session_number}
                                </b>
                                <small>{row.reason}</small>
                                <small className="blok-k">
                                    {names[row.corrected_by]}, {dateTime(row.created_at, campus?.timezone)}
                                </small>
                            </div>
                            <div className="baris">
                                <MarkBadge mark={row.before} />
                                <span className="redup">menjadi</span>
                                <MarkBadge mark={row.after} />
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </Card>
    );
}
