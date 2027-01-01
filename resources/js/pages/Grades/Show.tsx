import { Head, router, usePage } from '@inertiajs/react';
import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { ActionDialog, ComponentsDialog, CorrectionDialog, type SheetAction } from '@/components/GradeDialogs';
import { Icon } from '@/components/Icon';
import { SheetBadge } from '@/components/PlanBadge';
import { Badge, Button, Card, Empty, Notice, PageHeader } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { classCode, dateRange, lecturerNames, parseScore, periodName, score } from '@/lib/format';
import { finalScore, letterFor, type GradeRow, type GradeSheetProps } from '@/lib/grading';
import { useUnsavedWarning } from '@/lib/unsaved';
import type { GradeStep } from '@/types';

type Edits = Record<string, string>;

const key = (row: GradeRow, index: number) => `${row.enrollment_id}:${index}`;

const cellText = (row: GradeRow, index: number, edits: Edits) => {
    const saved = row.scores[index];

    return edits[key(row, index)] ?? (saved == null ? '' : score(saved));
};

export default function GradesShow() {
    const { section, period, components, rows, scale, status, note, hidden, canFill, blocked, teaches, errors } =
        usePage<GradeSheetProps>().props;
    const [edits, setEdits] = useState<Edits>({});
    const [saving, setSaving] = useState(false);
    const [panel, setPanel] = useState<SheetAction | 'komponen' | null>(null);
    const [correcting, setCorrecting] = useState<GradeRow | null>(null);
    const dirty = Object.keys(edits).length;
    const current = rows.map((row) => {
        const values = components.map((_, index) => parseScore(cellText(row, index, edits)));

        return { row, values, total: finalScore(components, values) };
    });
    const totals = current.flatMap(({ total }) => (total === null ? [] : [total]));
    const invalid = current.flatMap(({ values }) => values).filter((value) => value === undefined).length;
    const missing = rows.length - totals.length;

    useUnsavedWarning(dirty > 0, 'Nilai yang belum disimpan akan hilang. Tetap pindah halaman?');

    const write = (changes: [GradeRow, number, string][]) =>
        setEdits((before) => {
            const next = { ...before };
            for (const [row, index, text] of changes) {
                if (parseScore(text) === (row.scores[index] ?? null)) delete next[key(row, index)];
                else next[key(row, index)] = text;
            }

            return next;
        });
    const save = () =>
        router.put(
            `/nilai/${section.id}`,
            {
                scores: Object.entries(edits).map(([name, text]) => {
                    const [enrollment_id, component] = name.split(':').map(Number);

                    return { enrollment_id, component, score: parseScore(text) ?? null };
                }),
            },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setSaving(true),
                onSuccess: () => setEdits({}),
                onError: () => window.scrollTo({ top: 0 }),
                onFinish: () => setSaving(false),
            },
        );

    return (
        <>
            <Head title={`Nilai ${classCode(section)}`} />
            <PageHeader
                title={section.course.name}
                note={`Kelas ${classCode(section)}, ${periodName(period)}, ${lecturerNames(section)}`}
                action={<Actions dirty={dirty > 0} onOpen={setPanel} />}
            />
            <div className="tumpukan">
                {errors.sheet && <Notice tone="bahaya" title={errors.sheet} />}
                {errors.scores && !correcting && <Notice tone="bahaya" title={errors.scores} />}
                {note && status === 'terbuka' && (
                    <Notice tone="awas" title="Dikembalikan program studi">
                        {note}
                    </Notice>
                )}
                {teaches && status === 'terbuka' && blocked && <Notice title={blocked} />}
                {teaches && status === 'dikirim' && (
                    <Notice title="Nilai sedang diperiksa program studi">
                        Bila ada yang keliru, minta program studi mengembalikannya.
                    </Notice>
                )}
                {hidden && (
                    <Card>
                        <Empty icon="laporan" title="Dosen belum mengirim nilai kelas ini">
                            Rinciannya bisa diperiksa setelah dikirim. Masa pengiriman{' '}
                            {dateRange(period.grading_starts_on, period.grading_ends_on)}.
                        </Empty>
                    </Card>
                )}
                {!hidden && totals.length > 0 && <Distribution scale={scale} totals={totals} />}
                {!hidden && (
                    <Card flush>
                        <div className="saring antara">
                            <div>
                                <h2>Lembar nilai</h2>
                                <p className="redup">
                                    {components.map(({ name, weight }) => `${name} ${weight}%`).join(', ')}.
                                    {canFill && ' Bisa ditempel dari Excel.'}
                                </p>
                            </div>
                            <div className="baris">
                                <SheetBadge status={status} />
                                {canFill && (
                                    <Button small icon="atur" disabled={dirty > 0} onClick={() => setPanel('komponen')}>
                                        Atur komponen
                                    </Button>
                                )}
                            </div>
                        </div>
                        {rows.length === 0 ? (
                            <Empty icon="mhs" title="Belum ada peserta">
                                Mahasiswa muncul setelah KRS-nya disetujui Dosen PA.
                            </Empty>
                        ) : (
                            <Sheet current={current} edits={edits} onWrite={write} onCorrect={setCorrecting} />
                        )}
                        {canFill && rows.length > 0 && (
                            <div className="hal">
                                <span role="status">
                                    {invalid > 0
                                        ? `${invalid} isian bukan nilai 0 sampai 100`
                                        : missing > 0
                                          ? `${missing} dari ${rows.length} mahasiswa belum lengkap`
                                          : 'Semua nilai lengkap'}
                                </span>
                            </div>
                        )}
                    </Card>
                )}
            </div>
            {dirty > 0 && (
                <div className="massal">
                    <span>{dirty} nilai belum disimpan</span>
                    <Button small onClick={() => setEdits({})}>
                        Batalkan
                    </Button>
                    <Button small busy={saving} disabled={invalid > 0} onClick={save}>
                        Simpan nilai
                    </Button>
                </div>
            )}
            {panel === 'komponen' && <ComponentsDialog onClose={() => setPanel(null)} />}
            {panel && panel !== 'komponen' && (
                <ActionDialog action={panel} missing={missing} onClose={() => setPanel(null)} />
            )}
            {correcting && <CorrectionDialog row={correcting} onClose={() => setCorrecting(null)} />}
        </>
    );
}

GradesShow.layout = AppLayout;

function Actions({ dirty, onOpen }: { dirty: boolean; onOpen: (panel: SheetAction) => void }) {
    const { status, canSubmit, canReview, submissionOpen, blocked, rows } = usePage<GradeSheetProps>().props;

    if (canReview) {
        return (
            <>
                <Button onClick={() => onOpen('kembalikan')}>Kembalikan</Button>
                <Button variant="utama" icon="aman" onClick={() => onOpen('kunci')}>
                    Kunci nilai
                </Button>
            </>
        );
    }
    if (canSubmit && submissionOpen && status === 'terbuka' && !blocked && rows.length > 0) {
        return (
            <Button variant="utama" disabled={dirty} onClick={() => onOpen('kirim')}>
                Kirim ke prodi
            </Button>
        );
    }

    return null;
}

interface SheetProps {
    current: { row: GradeRow; values: (number | null | undefined)[]; total: number | null }[];
    edits: Edits;
    onWrite: (changes: [GradeRow, number, string][]) => void;
    onCorrect: (row: GradeRow) => void;
}

function Sheet({ current, edits, onWrite, onCorrect }: SheetProps) {
    const { components, scale, status, canFill, teaches } = usePage<GradeSheetProps>().props;
    const table = useRef<HTMLDivElement>(null);
    const correctable = teaches && status === 'terkunci';

    const move = (event: KeyboardEvent, line: number, column: number) => {
        const step = { ArrowDown: 1, Enter: 1, ArrowUp: -1 }[event.key];
        if (!step) return;

        event.preventDefault();
        table.current?.querySelector<HTMLInputElement>(`[data-sel="${line + step}:${column}"]`)?.focus();
    };
    /** Tempelan dari Excel mengisi sel ke kanan dan ke bawah mulai dari sel yang aktif. */
    const paste = (event: ClipboardEvent, line: number, column: number) => {
        const lines = event.clipboardData
            .getData('text')
            .replace(/\r?\n$/, '')
            .split(/\r?\n/)
            .map((text) => text.split('\t'));
        if (lines.length === 1 && lines[0].length === 1) return;

        event.preventDefault();
        onWrite(
            lines.flatMap((cells, down) =>
                cells.flatMap((text, right): [GradeRow, number, string][] => {
                    const target = current[line + down]?.row;

                    return target && column + right < components.length ? [[target, column + right, text.trim()]] : [];
                }),
            ),
        );
    };

    return (
        <div className="lembar" ref={table} tabIndex={0} role="region" aria-label="Lembar nilai">
            <table>
                <thead>
                    <tr>
                        <th scope="col" className="hanya-d">
                            NIM
                        </th>
                        <th scope="col">Mahasiswa</th>
                        <th scope="col">Kehadiran</th>
                        {components.map((part) => (
                            <th scope="col" key={part.name}>
                                {part.name}
                            </th>
                        ))}
                        <th scope="col">Akhir</th>
                        <th scope="col">Huruf</th>
                        {correctable && (
                            <th scope="col">
                                <span className="sr">Koreksi</span>
                            </th>
                        )}
                    </tr>
                </thead>
                <tbody>
                    {current.map(({ row, values, total }, line) => (
                        <tr key={row.enrollment_id}>
                            <td className="redup hanya-d">{row.nim}</td>
                            <td>{row.name}</td>
                            <td className={row.attendance.standing === 'kurang' ? 'kurang-hadir' : undefined}>
                                {row.attendance.percent === null ? '-' : `${row.attendance.percent}%`}
                                {row.attendance.standing === 'kurang' && (
                                    <>
                                        <Icon name="awas" size={14} />
                                        <span className="sr">, di bawah batas minimal</span>
                                    </>
                                )}
                            </td>
                            {components.map((part, index) =>
                                canFill ? (
                                    <td key={part.name} className={cellClass(values[index])}>
                                        <input
                                            inputMode="decimal"
                                            autoComplete="off"
                                            data-sel={`${line}:${index}`}
                                            aria-label={`${part.name} ${row.name}`}
                                            aria-invalid={values[index] === undefined || undefined}
                                            value={cellText(row, index, edits)}
                                            onChange={(event) => onWrite([[row, index, event.target.value]])}
                                            onFocus={(event) => event.target.select()}
                                            onKeyDown={(event) => move(event, line, index)}
                                            onPaste={(event) => paste(event, line, index)}
                                        />
                                    </td>
                                ) : (
                                    <td key={part.name}>{cellText(row, index, edits) || '-'}</td>
                                ),
                            )}
                            <td>{row.grade ? score(row.grade.score) : total === null ? '-' : score(total)}</td>
                            <td className="huruf">
                                {row.grade?.letter ?? (total === null ? '-' : letterFor(scale, total))}
                            </td>
                            {correctable && (
                                <td>
                                    {row.correcting ? (
                                        <Badge icon="jam">Diajukan</Badge>
                                    ) : (
                                        <Button
                                            small
                                            variant="polos"
                                            aria-label={`Ajukan koreksi ${row.name}`}
                                            onClick={() => onCorrect(row)}
                                        >
                                            Koreksi
                                        </Button>
                                    )}
                                </td>
                            )}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function cellClass(value: number | null | undefined) {
    if (value === undefined) return 'sel-n salah';

    return value === null ? 'sel-n kosongan' : 'sel-n';
}

function Distribution({ scale, totals }: { scale: GradeStep[]; totals: number[] }) {
    const counts = scale.map(({ letter }) => ({
        letter,
        count: totals.filter((total) => letterFor(scale, total) === letter).length,
    }));
    const most = Math.max(1, ...counts.map(({ count }) => count));
    const mean = totals.reduce((sum, total) => sum + total, 0) / totals.length;

    return (
        <Card
            title="Sebaran nilai huruf"
            note={`Rata-rata ${score(Math.round(mean))} dari ${totals.length} mahasiswa yang nilainya lengkap.`}
        >
            <ul className="sebaran">
                {counts.map(({ letter, count }) => (
                    <li key={letter}>
                        <b>{letter}</b>
                        <span aria-hidden="true">
                            <i style={{ width: `${(count / most) * 100}%` }} />
                        </span>
                        <span>
                            {count}
                            <span className="sr"> mahasiswa</span>
                        </span>
                    </li>
                ))}
            </ul>
        </Card>
    );
}
