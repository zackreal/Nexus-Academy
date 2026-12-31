import { Head, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ClassSummary } from '@/components/ClassSummary';
import { Dialog } from '@/components/Dialog';
import { PlanBadge } from '@/components/PlanBadge';
import { PlanHistory } from '@/components/PlanHistory';
import { Button, ButtonLink, Card, Notice, PageHeader, Textarea } from '@/components/ui';
import { Week } from '@/components/Week';
import AppLayout from '@/layouts/AppLayout';
import { classCode, date, gpa, meetingTimes, periodName } from '@/lib/format';
import type {
    AcademicPeriod,
    ClassSection,
    CreditLimit,
    PlanEvent,
    SharedProps,
    Student,
    StudyPlan,
    StudySummary,
} from '@/types';

interface Props extends SharedProps {
    student: Student;
    plan: StudyPlan;
    period: AcademicPeriod;
    classes: ClassSection[];
    approvedClasses: ClassSection[];
    credits: number;
    warnings: string[];
    summary: StudySummary;
    limit: CreditLimit | null;
    events: PlanEvent[];
    windowOpen: boolean;
    errors: Record<string, string>;
}

export default function AdviseesShow() {
    const { student, plan, period, classes, approvedClasses, credits, warnings, summary, limit, events, errors } =
        usePage<Props>().props;
    const [selected, setSelected] = useState<ClassSection | null>(null);
    const [deciding, setDeciding] = useState<'setujui' | 'kembalikan' | null>(null);
    const waiting = plan.status === 'diajukan';
    const dropped = approvedClasses.filter(({ id }) => !classes.some((section) => section.id === id));

    return (
        <>
            <Head title={`KRS ${student.name}`} />
            <PageHeader
                title={student.name}
                note={`NIM ${student.nim}. KRS ${periodName(period)}.`}
                action={
                    waiting ? (
                        <>
                            <Button onClick={() => setDeciding('kembalikan')}>Kembalikan</Button>
                            <Button variant="utama" icon="cek" onClick={() => setDeciding('setujui')}>
                                Setujui KRS
                            </Button>
                        </>
                    ) : (
                        <ButtonLink href={`/bimbingan?periode=${period.id}`}>Kembali ke daftar</ButtonLink>
                    )
                }
            />
            <div className="tumpukan">
                {errors.plan && <Notice tone="bahaya" title={errors.plan} />}
                {errors.revision && <Notice tone="bahaya" title={errors.revision} />}
                {waiting && warnings.length > 0 && (
                    <Notice tone="awas" title="Ada yang perlu diperiksa">
                        {warnings.join(' ')}
                    </Notice>
                )}
                {waiting && approvedClasses.length > 0 && (
                    <Notice title="Ini perubahan dari KRS yang sudah disetujui">
                        {dropped.length > 0
                            ? `Kelas yang dilepas: ${dropped.map(classCode).join(', ')}.`
                            : 'Tidak ada kelas lama yang dilepas.'}
                    </Notice>
                )}
                <div className="utama-sisi">
                    <Card title={`${classes.length} kelas, ${credits} SKS`} action={<PlanBadge status={plan.status} />}>
                        <Week
                            classes={classes}
                            detail={(_, { room }) => room?.code ?? 'Ruang menyusul'}
                            onOpen={setSelected}
                        />
                        <ul className="daftar sela-m">
                            {classes.map((section) => (
                                <li key={section.id}>
                                    <div className="isi">
                                        <b>{section.course.name}</b>
                                        <small>
                                            {classCode(section)}, {section.course.credits} SKS. {meetingTimes(section)}
                                        </small>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </Card>
                    <div className="tumpukan">
                        <Card
                            title="Hasil studi"
                            action={<ButtonLink href={`/mahasiswa/${student.id}`}>Lihat nilai</ButtonLink>}
                        >
                            <dl className="dl">
                                <dt>Semester</dt>
                                <dd>{limit?.semester ?? '-'}</dd>
                                <dt>IPK</dt>
                                <dd>{summary.gpa === null ? 'Belum ada' : gpa(summary.gpa)}</dd>
                                <dt>SKS lulus</dt>
                                <dd>{summary.credits_passed}</dd>
                                <dt>Batas SKS</dt>
                                <dd>
                                    {limit?.credits ?? '-'}
                                    {limit && limit.gpa !== null && `, dari IPS ${gpa(limit.gpa)}`}
                                </dd>
                            </dl>
                        </Card>
                        <Card title="Riwayat KRS">
                            <PlanHistory events={events} />
                        </Card>
                    </div>
                </div>
            </div>
            {selected && <ClassSummary section={selected} onClose={() => setSelected(null)} />}
            {deciding && <DecisionDialog approve={deciding === 'setujui'} onClose={() => setDeciding(null)} />}
        </>
    );
}

AdviseesShow.layout = AppLayout;

function DecisionDialog({ approve, onClose }: { approve: boolean; onClose: () => void }) {
    const { student, plan, period, credits, windowOpen } = usePage<Props>().props;
    const form = useForm({ revision: plan.revision, approve, note: '' });

    return (
        <Dialog
            title={approve ? `Setujui KRS ${student.name}?` : `Kembalikan KRS ${student.name}?`}
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button variant="utama" type="submit" form="keputusan-krs" busy={form.processing}>
                        {approve ? `Setujui ${credits} SKS` : 'Kembalikan KRS'}
                    </Button>
                </>
            }
        >
            <form
                id="keputusan-krs"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post(`/bimbingan/${plan.id}/keputusan`, {
                        onError: (failed) => {
                            if (!failed.note) onClose();
                        },
                    });
                }}
            >
                <p>
                    {approve
                        ? 'Mahasiswa menjadi peserta tetap di semua kelas ini.'
                        : 'Kursi yang baru dipesan dilepas, dan mahasiswa memperbaiki KRS-nya.'}
                </p>
                {!approve && !windowOpen && (
                    <Notice tone="awas" title={`KRS sudah ditutup ${date(period.study_plan_ends_on)}`}>
                        Mahasiswa tidak bisa mengajukan lagi, kecuali Admin Akademik memperpanjang jadwal KRS.
                    </Notice>
                )}
                <Textarea
                    label={approve ? 'Catatan (boleh kosong)' : 'Yang perlu diperbaiki'}
                    hint={approve ? undefined : 'Minimal 10 karakter. Mahasiswa akan membaca catatan ini.'}
                    required={!approve}
                    minLength={approve ? undefined : 10}
                    maxLength={500}
                    value={form.data.note}
                    error={form.errors.note}
                    onChange={(event) => form.setData('note', event.target.value)}
                />
            </form>
        </Dialog>
    );
}
