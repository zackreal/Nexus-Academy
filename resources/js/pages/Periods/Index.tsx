import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Badge, Button, Card, Empty, Input, Notice, PageHeader, Select } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { dateRange, periodName, terms, type Tone } from '@/lib/format';
import type { AcademicPeriod, SharedProps, Term } from '@/types';

interface Props extends SharedProps {
    periods: AcademicPeriod[];
    meetings: number;
    canManage: boolean;
}

const statuses: Record<AcademicPeriod['status'], [string, Tone]> = {
    persiapan: ['Disiapkan', 'info'],
    berjalan: ['Berjalan', 'sukses'],
    selesai: ['Selesai', 'netral'],
};

const day = 86_400_000;
const weeks = (period: Pick<AcademicPeriod, 'classes_start_on' | 'classes_end_on'>) =>
    Math.floor((Date.parse(period.classes_end_on) - Date.parse(period.classes_start_on) + day) / (7 * day));

export default function PeriodsIndex() {
    const { periods, meetings, canManage } = usePage<Props>().props;
    const [editing, setEditing] = useState<AcademicPeriod | 'baru' | null>(null);
    const [advancing, setAdvancing] = useState<AcademicPeriod | null>(null);

    return (
        <>
            <Head title="Periode akademik" />
            <PageHeader
                title="Periode akademik"
                note="Jadwal KRS, kuliah, dan pengisian nilai untuk setiap semester."
                action={
                    canManage && (
                        <Button variant="utama" icon="plus" onClick={() => setEditing('baru')}>
                            Buat periode
                        </Button>
                    )
                }
            />
            {periods.length === 0 ? (
                <Card>
                    <Empty icon="jam" title="Belum ada periode">
                        Kelas dan jadwal baru bisa disusun setelah periodenya dibuat.
                    </Empty>
                </Card>
            ) : (
                <div className="tumpukan">
                    {periods.map((period) => {
                        const [text, tone] = statuses[period.status];

                        return (
                            <Card
                                key={period.id}
                                title={periodName(period)}
                                note={`${weeks(period)} minggu kuliah`}
                                action={<Badge tone={tone}>{text}</Badge>}
                            >
                                <div className="tumpukan">
                                    <dl className="dl">
                                        <dt>KRS</dt>
                                        <dd>{dateRange(period.study_plan_starts_on, period.study_plan_ends_on)}</dd>
                                        <dt>Kuliah</dt>
                                        <dd>{dateRange(period.classes_start_on, period.classes_end_on)}</dd>
                                        <dt>Pengisian nilai</dt>
                                        <dd>{dateRange(period.grading_starts_on, period.grading_ends_on)}</dd>
                                    </dl>
                                    {period.term !== 'antara' &&
                                        period.status !== 'selesai' &&
                                        weeks(period) < meetings && (
                                            <Notice tone="awas" title="Masa kuliah terlalu pendek">
                                                Kebijakan kampus mensyaratkan {meetings} pertemuan, sedangkan masa
                                                kuliahnya hanya {weeks(period)} minggu.
                                            </Notice>
                                        )}
                                    {canManage && period.status !== 'selesai' && (
                                        <div className="baris">
                                            <Button icon="ubah" onClick={() => setEditing(period)}>
                                                Ubah tanggal
                                            </Button>
                                            <Button variant="polos" onClick={() => setAdvancing(period)}>
                                                {period.status === 'persiapan' ? 'Jalankan periode' : 'Tutup periode'}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            </Card>
                        );
                    })}
                </div>
            )}
            {editing && (
                <PeriodDialog
                    period={editing === 'baru' ? null : editing}
                    latest={periods[0]}
                    onClose={() => setEditing(null)}
                />
            )}
            {advancing && <AdvanceDialog period={advancing} onClose={() => setAdvancing(null)} />}
        </>
    );
}

PeriodsIndex.layout = AppLayout;

type Dates = Omit<AcademicPeriod, 'id' | 'start_year' | 'term' | 'status'>;

const windows: { title: string; from: [keyof Dates, string]; to: [keyof Dates, string] }[] = [
    { title: 'KRS', from: ['study_plan_starts_on', 'KRS dibuka'], to: ['study_plan_ends_on', 'KRS ditutup'] },
    { title: 'Kuliah', from: ['classes_start_on', 'Kuliah mulai'], to: ['classes_end_on', 'Kuliah berakhir'] },
    {
        title: 'Nilai',
        from: ['grading_starts_on', 'Pengisian nilai dibuka'],
        to: ['grading_ends_on', 'Pengisian nilai ditutup'],
    },
];

interface PeriodDialogProps {
    period: AcademicPeriod | null;
    latest?: AcademicPeriod;
    onClose: () => void;
}

function PeriodDialog({ period, latest, onClose }: PeriodDialogProps) {
    const form = useForm({
        start_year: String(period?.start_year ?? (latest ? latest.start_year + 1 : new Date().getFullYear())),
        term: period?.term ?? ('ganjil' as Term),
        study_plan_starts_on: period?.study_plan_starts_on ?? '',
        study_plan_ends_on: period?.study_plan_ends_on ?? '',
        classes_start_on: period?.classes_start_on ?? '',
        classes_end_on: period?.classes_end_on ?? '',
        grading_starts_on: period?.grading_starts_on ?? '',
        grading_ends_on: period?.grading_ends_on ?? '',
    });
    const locked = period?.status === 'berjalan';

    return (
        <Dialog
            drawer
            title={period ? periodName(period) : 'Buat periode'}
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button variant="utama" type="submit" form="form-periode" busy={form.processing}>
                        Simpan periode
                    </Button>
                </>
            }
        >
            <form
                id="form-periode"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.submit(period ? 'put' : 'post', period ? `/periode/${period.id}` : '/periode', {
                        preserveScroll: true,
                        onSuccess: onClose,
                    });
                }}
            >
                <div className="grid2">
                    <Input
                        label="Tahun mulai"
                        hint={`Tahun akademik ${form.data.start_year}/${Number(form.data.start_year) + 1}`}
                        type="number"
                        min={2000}
                        max={2100}
                        required
                        disabled={locked}
                        value={form.data.start_year}
                        error={form.errors.start_year}
                        onChange={(event) => form.setData('start_year', event.target.value)}
                    />
                    <Select
                        label="Semester"
                        disabled={locked}
                        value={form.data.term}
                        error={form.errors.term}
                        options={Object.entries(terms)}
                        onChange={(event) => form.setData('term', event.target.value as Term)}
                    />
                    {windows
                        .flatMap(({ from, to }) => [from, to])
                        .map(([field, label]) => (
                            <Input
                                key={field}
                                label={label}
                                type="date"
                                required
                                value={form.data[field]}
                                error={form.errors[field]}
                                onChange={(event) => form.setData(field, event.target.value)}
                            />
                        ))}
                </div>
            </form>
        </Dialog>
    );
}

function AdvanceDialog({ period, onClose }: { period: AcademicPeriod; onClose: () => void }) {
    const { errors } = usePage<SharedProps & { errors: Record<string, string> }>().props;
    const [busy, setBusy] = useState(false);
    const starting = period.status === 'persiapan';

    return (
        <Dialog
            title={starting ? `Jalankan ${periodName(period)}?` : `Tutup ${periodName(period)}?`}
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button
                        variant={starting ? 'utama' : 'bahaya'}
                        busy={busy}
                        onClick={() =>
                            router.post(
                                `/periode/${period.id}/tahap`,
                                {},
                                {
                                    preserveScroll: true,
                                    onStart: () => setBusy(true),
                                    onFinish: () => setBusy(false),
                                    onSuccess: onClose,
                                },
                            )
                        }
                    >
                        {starting ? 'Jalankan periode' : 'Tutup periode'}
                    </Button>
                </>
            }
        >
            <div className="tumpukan">
                {errors.period && <Notice tone="bahaya" title={errors.period} />}
                <p>
                    {starting
                        ? 'Periode ini menjadi semester yang sedang berjalan. Hanya satu periode yang bisa berjalan pada satu waktu, dan tahap ini tidak bisa dibatalkan.'
                        : 'Setelah ditutup, tanggal dan kelas di periode ini tidak bisa diubah lagi. Langkah ini tidak bisa dibatalkan.'}
                </p>
            </div>
        </Dialog>
    );
}
