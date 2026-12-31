import { useState } from 'react';
import { Badge, Card, Empty, Meter, Select } from '@/components/ui';
import { gpa, periodName, score } from '@/lib/format';
import type { StudyResults } from '@/types';

/** KHS per semester beserta IPK. Semua angka berasal dari nilai yang sudah dikunci. */
export function StudyResultsView({ results }: { results: StudyResults }) {
    const { summary, periods, required_credits, repeat_rule } = results;
    const [index, setIndex] = useState(() =>
        Math.max(
            0,
            periods.findIndex(({ grades }) => grades.length > 0),
        ),
    );
    const shown = periods[index];

    if (!shown) {
        return (
            <Card>
                <Empty icon="laporan" title="Belum ada nilai">
                    Nilai muncul setelah dosen mengirimnya dan program studi menguncinya.
                </Empty>
            </Card>
        );
    }

    return (
        <div className="tumpukan">
            <Card>
                <div className="hasil">
                    <p className="angka">
                        {summary.gpa === null ? '-' : gpa(summary.gpa)}
                        <small>IPK</small>
                    </p>
                    <div>
                        <p>
                            <b>
                                {summary.credits_passed} dari {required_credits} SKS
                            </b>{' '}
                            sudah lulus
                        </p>
                        <Meter value={summary.credits_passed} max={required_credits} label="SKS lulus" />
                        <p className="bantu">
                            IPK adalah jumlah mutu dibagi SKS: {gpa(summary.quality)} ÷ {summary.credits_taken}. Bila
                            mata kuliah diulang, yang dihitung nilai {repeat_rule}.
                        </p>
                    </div>
                </div>
            </Card>
            <Card flush>
                <div className="saring hasil-k">
                    <Select
                        label="Semester"
                        value={index}
                        options={periods.map(({ semester, period }, position): [string, string] => [
                            String(position),
                            `Semester ${semester}, ${periodName(period)}`,
                        ])}
                        onChange={(event) => setIndex(Number(event.target.value))}
                    />
                    {shown.gpa !== null && (
                        <p className="angka">
                            {gpa(shown.gpa)}
                            <small>{shown.pending.length > 0 ? 'IPS sementara' : 'IPS'}</small>
                        </p>
                    )}
                </div>
                <div className="tbl-s">
                    <table className="tbl">
                        <caption className="sr">Nilai {periodName(shown.period)}</caption>
                        <thead>
                            <tr>
                                {['Mata kuliah', 'SKS', 'Angka', 'Huruf', 'Mutu'].map((title) => (
                                    <th key={title} scope="col">
                                        {title}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {shown.grades.map((grade) => (
                                <tr key={grade.id}>
                                    <td className="utama" data-l="Mata kuliah">
                                        <b>{grade.course.name}</b>
                                        <small className="redup blok-k">
                                            {grade.course.code}
                                            {!grade.counted && ', tidak dihitung di IPK karena sudah diulang'}
                                        </small>
                                    </td>
                                    <td data-l="SKS">{grade.credits}</td>
                                    <td data-l="Angka">{grade.score === null ? '-' : score(grade.score)}</td>
                                    <td data-l="Huruf">
                                        <b>{grade.letter}</b>
                                    </td>
                                    <td data-l="Mutu">{gpa(grade.credits * grade.points)}</td>
                                </tr>
                            ))}
                            {shown.pending.map((course) => (
                                <tr key={`menunggu-${course.id}`}>
                                    <td className="utama" data-l="Mata kuliah">
                                        <b>{course.name}</b>
                                        <small className="redup blok-k">{course.code}</small>
                                    </td>
                                    <td data-l="SKS">{course.credits}</td>
                                    <td data-l="Nilai" colSpan={3}>
                                        <Badge icon="jam">Belum keluar</Badge>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
