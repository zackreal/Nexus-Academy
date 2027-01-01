import { useForm, usePage } from '@inertiajs/react';
import { useRef, useState } from 'react';
import { MarkBadge, MarkInput } from '@/components/Attendance';
import { Dialog } from '@/components/Dialog';
import { Badge, Button, Card, Empty, FieldError, Input, Notice, Person, Textarea } from '@/components/ui';
import { type AttendanceProps, type Mark, type Session } from '@/lib/attendance';
import { date } from '@/lib/format';
import { useUnsavedWarning } from '@/lib/unsaved';

type Marks = Record<number, Mark | undefined>;

interface SessionFormProps {
    /** Kosong untuk pertemuan baru. */
    session: Session | null;
    number: number;
    onSaved: () => void;
}

/** Satu pertemuan: mencatat yang baru, membaca yang sudah ada, atau mengoreksinya dengan alasan. */
export function SessionForm({ session, number, onSaved }: SessionFormProps) {
    const { section, rows, sessions, names, next, earliest, latest, canRecord, errors } =
        usePage<AttendanceProps>().props;
    const saved: Marks = session
        ? Object.fromEntries(rows.map((row) => [row.student_id, row.marks[number - 1] ?? undefined]))
        : {};
    const [marks, setMarks] = useState<Marks>(saved);
    const [correcting, setCorrecting] = useState(false);
    const [removing, setRemoving] = useState(false);
    const list = useRef<HTMLUListElement>(null);
    const form = useForm({
        held_on: session?.held_on ?? next?.held_on ?? latest,
        topic: session?.topic ?? '',
        reason: '',
    });
    const editing = session ? correcting : canRecord;
    const changed = rows.filter((row) => marks[row.student_id] !== saved[row.student_id]);
    const missing = rows.filter((row) => !marks[row.student_id]).length;
    const count = (...wanted: Mark[]) =>
        rows.filter((row) => wanted.some((mark) => mark === marks[row.student_id])).length;
    const dirty = editing && (changed.length > 0 || form.isDirty);

    useUnsavedWarning(dirty, 'Presensi yang belum disimpan akan hilang. Tetap pindah halaman?');

    const stop = () => {
        setCorrecting(false);
        setMarks(saved);
        form.resetAndClearErrors();
    };
    const save = () => {
        const options = {
            preserveScroll: true,
            onSuccess: onSaved,
            onError: (failed: Record<string, string>) => {
                if (!failed.reason || failed.session) window.scrollTo({ top: 0 });
            },
        };

        if (session) {
            form.transform((data) => ({
                ...data,
                records: changed.map(({ student_id }) => ({
                    student_id,
                    before: saved[student_id] ?? null,
                    status: marks[student_id],
                })),
            }));
            form.put(`/presensi/${section.id}/${session.id}`, options);
        } else {
            form.transform(({ held_on, topic }) => ({
                number,
                held_on,
                topic,
                records: rows.map(({ student_id }) => ({ student_id, status: marks[student_id] })),
            }));
            form.post(`/presensi/${section.id}`, options);
        }
    };
    /** Langsung membawa dosen ke mahasiswa pertama yang terlewat. */
    const findMissing = () => {
        const index = rows.findIndex((row) => !marks[row.student_id]);
        list.current?.children[index]?.querySelector('button')?.focus();
    };

    if (rows.length === 0) {
        return (
            <Card>
                <Empty icon="mhs" title="Belum ada peserta">
                    Mahasiswa muncul setelah KRS-nya disetujui Dosen PA.
                </Empty>
            </Card>
        );
    }

    return (
        <form
            className="card rapat"
            onSubmit={(event) => {
                event.preventDefault();
                save();
            }}
        >
            <div className="saring antara">
                <div>
                    <h2>Pertemuan {number}</h2>
                    {session && !correcting && (
                        <p className="redup">
                            {session.topic}, {date(session.held_on)}
                            <small className="blok-k">Dicatat oleh {names[session.recorded_by]}</small>
                        </p>
                    )}
                    {!session && <p className="redup">Belum dicatat. Mahasiswa melihatnya setelah disimpan.</p>}
                </div>
                <div className="baris">
                    {!session && missing > 0 && (
                        <Button
                            small
                            icon="cek"
                            onClick={() =>
                                setMarks(
                                    Object.fromEntries(
                                        rows.map(({ student_id }) => [student_id, marks[student_id] ?? 'hadir']),
                                    ),
                                )
                            }
                        >
                            {missing === rows.length ? 'Tandai semua hadir' : 'Tandai sisanya hadir'}
                        </Button>
                    )}
                    {session && canRecord && !correcting && (
                        <>
                            {number === sessions.length && (
                                <Button small variant="polos" icon="hapus" onClick={() => setRemoving(true)}>
                                    Hapus pertemuan
                                </Button>
                            )}
                            <Button small icon="ubah" onClick={() => setCorrecting(true)}>
                                Koreksi
                            </Button>
                        </>
                    )}
                </div>
            </div>
            {editing && (
                <div className="pertemuan-isi">
                    <Input
                        label="Tanggal"
                        type="date"
                        required
                        min={earliest}
                        max={latest}
                        value={form.data.held_on}
                        error={errors.held_on}
                        onChange={(event) => form.setData('held_on', event.target.value)}
                    />
                    <Input
                        label="Materi"
                        required
                        minLength={3}
                        maxLength={200}
                        placeholder="Contoh: Normalisasi basis data"
                        value={form.data.topic}
                        error={errors.topic}
                        onChange={(event) => form.setData('topic', event.target.value)}
                    />
                    {session && (
                        <Textarea
                            label="Alasan koreksi"
                            hint="Minimal 10 karakter, misalnya surat sakit menyusul. Tersimpan di riwayat."
                            required
                            minLength={10}
                            maxLength={500}
                            value={form.data.reason}
                            error={errors.reason}
                            onChange={(event) => form.setData('reason', event.target.value)}
                        />
                    )}
                </div>
            )}
            <div className="hitung" role="status">
                <Badge tone="sukses">{count('hadir')} hadir</Badge>
                <Badge tone="awas">{count('izin', 'sakit')} izin atau sakit</Badge>
                <Badge tone="bahaya">{count('alpa')} alpa</Badge>
                {missing > 0 && (
                    <Badge>
                        {missing} {session ? 'belum tercatat' : 'belum ditandai'}
                    </Badge>
                )}
            </div>
            {errors.records && (
                <div className="hitung">
                    <FieldError message={errors.records} />
                </div>
            )}
            <ul className="peserta" ref={list}>
                {rows.map((row) => (
                    <li key={row.student_id}>
                        <Person name={row.name} sub={row.nim} />
                        {editing ? (
                            <MarkInput
                                label={`Kehadiran ${row.name}`}
                                value={marks[row.student_id]}
                                onChange={(mark) => setMarks((before) => ({ ...before, [row.student_id]: mark }))}
                            />
                        ) : (
                            <MarkBadge mark={marks[row.student_id] ?? null} />
                        )}
                    </li>
                ))}
            </ul>
            {editing && (
                <div className="hal simpan-bawah">
                    {session ? (
                        <span role="status">
                            {dirty ? `${changed.length} kehadiran diubah` : 'Belum ada yang diubah'}
                        </span>
                    ) : missing > 0 ? (
                        <Button small variant="polos" onClick={findMissing}>
                            {`${missing} belum ditandai, tunjukkan`}
                        </Button>
                    ) : (
                        <span role="status">Semua mahasiswa sudah ditandai</span>
                    )}
                    <div>
                        {session && <Button onClick={stop}>Batal</Button>}
                        <Button
                            variant="utama"
                            type="submit"
                            busy={form.processing}
                            disabled={session ? !dirty : missing > 0}
                        >
                            {session ? 'Simpan koreksi' : 'Simpan presensi'}
                        </Button>
                    </div>
                </div>
            )}
            {removing && session && (
                <RemoveDialog session={session} onClose={() => setRemoving(false)} onDone={onSaved} />
            )}
        </form>
    );
}

function RemoveDialog({ session, onClose, onDone }: { session: Session; onClose: () => void; onDone: () => void }) {
    const { section } = usePage<AttendanceProps>().props;
    const form = useForm({ reason: '' });
    const errors: Record<string, string | undefined> = form.errors;
    const remove = () =>
        form.delete(`/presensi/${section.id}/${session.id}`, { preserveScroll: true, onSuccess: onDone });

    return (
        <Dialog
            title={`Hapus pertemuan ${session.number}?`}
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button
                        variant="bahaya"
                        busy={form.processing}
                        disabled={form.data.reason.trim().length < 10}
                        onClick={remove}
                    >
                        Hapus pertemuan
                    </Button>
                </>
            }
        >
            <div className="tumpukan">
                {errors.session && <Notice tone="bahaya" title={errors.session} />}
                <p>
                    Kehadiran tanggal {date(session.held_on)} tidak lagi dihitung. Isinya tetap tersimpan di catatan
                    audit.
                </p>
                <Textarea
                    label="Alasan"
                    hint="Minimal 10 karakter, misalnya kuliah dibatalkan."
                    required
                    maxLength={500}
                    value={form.data.reason}
                    error={errors.reason}
                    onChange={(event) => form.setData('reason', event.target.value)}
                />
            </div>
        </Dialog>
    );
}
