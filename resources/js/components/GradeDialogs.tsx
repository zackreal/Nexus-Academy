import { useForm, usePage } from '@inertiajs/react';
import { Dialog } from '@/components/Dialog';
import { Button, FieldError, IconButton, Input, Notice, Textarea } from '@/components/ui';
import { parseScore, score } from '@/lib/format';
import { finalScore, letterFor, type GradeComponent, type GradeRow, type GradeSheetProps } from '@/lib/grading';

export function ComponentsDialog({ onClose }: { onClose: () => void }) {
    const { section, components } = usePage<GradeSheetProps>().props;
    const form = useForm({ components });
    const parts = form.data.components;
    const total = parts.reduce((sum, { weight }) => sum + weight, 0);
    const errors: Record<string, string | undefined> = form.errors;
    const change = (index: number, next: Partial<GradeComponent>) =>
        form.setData(
            'components',
            parts.map((part, i) => (i === index ? { ...part, ...next } : part)),
        );

    return (
        <Dialog
            title="Komponen nilai"
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button
                        variant="utama"
                        type="submit"
                        form="komponen-nilai"
                        busy={form.processing}
                        disabled={total !== 100}
                    >
                        Simpan komponen
                    </Button>
                </>
            }
        >
            <form
                id="komponen-nilai"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.put(`/nilai/${section.id}/komponen`, { preserveScroll: true, onSuccess: onClose });
                }}
            >
                {parts.map((part, index) => (
                    <div className="tier" key={index}>
                        <Input
                            label="Nama"
                            required
                            maxLength={40}
                            value={part.name}
                            onChange={(event) => change(index, { name: event.target.value })}
                        />
                        <Input
                            label="Bobot (%)"
                            type="number"
                            min={1}
                            max={100}
                            required
                            value={part.weight}
                            onChange={(event) => change(index, { weight: Number(event.target.value) })}
                        />
                        <IconButton
                            icon="hapus"
                            label={`Hapus ${part.name || 'komponen'}`}
                            disabled={parts.length === 1}
                            onClick={() =>
                                form.setData(
                                    'components',
                                    parts.filter((_, i) => i !== index),
                                )
                            }
                        />
                    </div>
                ))}
                <div className="baris antara">
                    <Button
                        small
                        icon="plus"
                        disabled={parts.length >= 10}
                        onClick={() =>
                            form.setData('components', [
                                ...parts,
                                { id: null, name: '', weight: Math.max(1, 100 - total) },
                            ])
                        }
                    >
                        Tambah komponen
                    </Button>
                    <span role="status">
                        Jumlah bobot <b>{total}%</b>
                        {total !== 100 && ', harus 100%'}
                    </span>
                </div>
                <FieldError message={Object.values(errors)[0]} />
            </form>
        </Dialog>
    );
}

export type SheetAction = 'kirim' | 'kunci' | 'kembalikan';

interface ActionDialogProps {
    action: SheetAction;
    missing: number;
    onClose: () => void;
}

export function ActionDialog({ action, missing, onClose }: ActionDialogProps) {
    const { section, rows } = usePage<GradeSheetProps>().props;
    const form = useForm({ note: '' });
    const copy = {
        kirim: {
            title: 'Kirim nilai ke program studi?',
            text: `Nilai ${rows.length} mahasiswa tidak bisa diubah selama diperiksa.`,
            button: 'Kirim nilai',
        },
        kunci: {
            title: 'Kunci nilai kelas ini?',
            text: `Nilai ${rows.length} mahasiswa menjadi resmi, terlihat oleh mereka, dan masuk IPS serta IPK. Setelah itu perubahan hanya lewat koreksi.`,
            button: 'Kunci nilai',
        },
        kembalikan: {
            title: 'Kembalikan nilai ke dosen?',
            text: 'Dosen bisa mengubah nilainya, lalu mengirim ulang.',
            button: 'Kembalikan nilai',
        },
    }[action];
    const incomplete = action === 'kirim' && missing > 0;
    const submit = () => {
        const options = {
            onSuccess: onClose,
            onError: (failed: Partial<Record<string, string>>) => {
                if (!failed.note && !failed.confirmation) onClose();
            },
        };
        if (action === 'kunci') form.post(`/nilai/${section.id}/kunci`, options);
        else if (action === 'kirim') form.post(`/nilai/${section.id}/pengiriman`, options);
        else form.delete(`/nilai/${section.id}/pengiriman`, options);
    };

    return (
        <Dialog
            title={copy.title}
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button
                        variant="utama"
                        type="submit"
                        form="tindakan-nilai"
                        busy={form.processing}
                        disabled={incomplete}
                    >
                        {copy.button}
                    </Button>
                </>
            }
        >
            <form
                id="tindakan-nilai"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    submit();
                }}
            >
                {incomplete ? (
                    <Notice tone="awas" title={`Nilai ${missing} mahasiswa belum lengkap`}>
                        Isi dulu semua komponennya. Tulis 0 bila memang tidak mengumpulkan.
                    </Notice>
                ) : (
                    <p>{copy.text}</p>
                )}
                {action === 'kembalikan' && (
                    <Textarea
                        label="Yang perlu diperbaiki"
                        hint="Minimal 10 karakter. Dosen akan membaca catatan ini."
                        required
                        minLength={10}
                        maxLength={500}
                        value={form.data.note}
                        error={form.errors.note}
                        onChange={(event) => form.setData('note', event.target.value)}
                    />
                )}
            </form>
        </Dialog>
    );
}

export function CorrectionDialog({ row, onClose }: { row: GradeRow; onClose: () => void }) {
    const { section, components, scale } = usePage<GradeSheetProps>().props;
    const form = useForm({ texts: row.scores.map((value) => (value == null ? '' : score(value))), reason: '' });
    const values = form.data.texts.map(parseScore);
    const total = finalScore(components, values);
    const errors: Record<string, string | undefined> = form.errors;
    form.transform(({ reason }) => ({ enrollment_id: row.enrollment_id, scores: values.map((v) => v ?? 0), reason }));

    return (
        <Dialog
            title={`Koreksi nilai ${row.name}`}
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button
                        variant="utama"
                        type="submit"
                        form="koreksi-nilai"
                        busy={form.processing}
                        disabled={total === null}
                    >
                        Ajukan koreksi
                    </Button>
                </>
            }
        >
            <form
                id="koreksi-nilai"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post(`/nilai/${section.id}/koreksi`, { preserveScroll: true, onSuccess: onClose });
                }}
            >
                <div className="kolom-nilai">
                    {components.map((part, index) => (
                        <Input
                            key={part.id}
                            label={`${part.name} (${part.weight}%)`}
                            inputMode="decimal"
                            value={form.data.texts[index]}
                            error={values[index] === undefined ? 'Isi 0 sampai 100.' : undefined}
                            onChange={(event) =>
                                form.setData(
                                    'texts',
                                    form.data.texts.map((text, i) => (i === index ? event.target.value : text)),
                                )
                            }
                        />
                    ))}
                </div>
                <FieldError message={errors.scores ?? errors.sheet} />
                <p>
                    Nilai akhir {row.grade && `${score(row.grade.score)} (${row.grade.letter})`} menjadi{' '}
                    <b>{total === null ? 'belum lengkap' : `${score(total)} (${letterFor(scale, total)})`}</b>
                </p>
                <Textarea
                    label="Alasan"
                    hint="Minimal 10 karakter. Admin Akademik memutuskan berdasarkan alasan ini."
                    required
                    minLength={10}
                    maxLength={500}
                    value={form.data.reason}
                    error={errors.reason}
                    onChange={(event) => form.setData('reason', event.target.value)}
                />
            </form>
        </Dialog>
    );
}
