import { Head, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Table } from '@/components/Table';
import { Badge, Button, Card, Empty, FieldError, PageHeader, Person, Textarea } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { dateTime, periodName, score, type Tone } from '@/lib/format';
import type { AcademicPeriod, Course, Paginated, SharedProps, Student } from '@/types';

interface GradeValue {
    score: number | null;
    letter: string;
    points: number;
}

interface Correction {
    id: number;
    status: 'menunggu' | 'disetujui' | 'ditolak';
    change: { before: GradeValue; after: GradeValue; scores: { name: string; score: number }[] };
    reason: string;
    decision_note: string | null;
    requested_by: number;
    decided_by: number | null;
    created_at: string;
    final_grade: {
        student: Student;
        course: Course;
        academic_period: AcademicPeriod;
        class_section: { section: string } | null;
    };
}

interface Props extends SharedProps {
    corrections: Paginated<Correction>;
    names: Record<number, string>;
}

const statuses: Record<Correction['status'], [string, Tone]> = {
    menunggu: ['Menunggu', 'info'],
    disetujui: ['Disetujui', 'sukses'],
    ditolak: ['Ditolak', 'awas'],
};

const gradeText = ({ score: value, letter }: GradeValue) => (value === null ? letter : `${letter} (${score(value)})`);

export default function GradesCorrections() {
    const { corrections } = usePage<Props>().props;
    const [selected, setSelected] = useState<Correction | null>(null);

    return (
        <>
            <Head title="Koreksi nilai" />
            <PageHeader
                title="Koreksi nilai"
                note="Nilai yang sudah dikunci hanya berubah lewat keputusan di halaman ini."
            />
            <Card flush>
                <Table
                    label="Koreksi nilai"
                    rows={corrections}
                    columns={[
                        {
                            title: 'Mahasiswa',
                            cell: ({ final_grade: { student } }) => <Person name={student.name} sub={student.nim} />,
                        },
                        {
                            title: 'Mata kuliah',
                            cell: ({ final_grade: { course, class_section, academic_period } }) => (
                                <span>
                                    {course.name}
                                    <small className="redup blok-k">
                                        {course.code}
                                        {class_section && `-${class_section.section}`}, {periodName(academic_period)}
                                    </small>
                                </span>
                            ),
                        },
                        {
                            title: 'Perubahan',
                            cell: ({ change }) => (
                                <span>
                                    {gradeText(change.before)} menjadi <b>{gradeText(change.after)}</b>
                                </span>
                            ),
                        },
                        {
                            title: 'Status',
                            cell: ({ status }) => (
                                <Badge tone={statuses[status][1]} icon={status === 'menunggu' ? 'jam' : undefined}>
                                    {statuses[status][0]}
                                </Badge>
                            ),
                        },
                        {
                            title: 'Tindakan',
                            cell: (correction) => {
                                const action = correction.status === 'menunggu' ? 'Putuskan' : 'Lihat';

                                return (
                                    <Button
                                        small
                                        aria-label={`${action} koreksi ${correction.final_grade.student.name}`}
                                        onClick={() => setSelected(correction)}
                                    >
                                        {action}
                                    </Button>
                                );
                            },
                        },
                    ]}
                    empty={
                        <Empty icon="balik" title="Belum ada permintaan koreksi">
                            Permintaan muncul setelah dosen mengajukan koreksi pada nilai yang sudah dikunci.
                        </Empty>
                    }
                />
            </Card>
            {selected && <DecisionDialog correction={selected} onClose={() => setSelected(null)} />}
        </>
    );
}

GradesCorrections.layout = AppLayout;

function DecisionDialog({ correction, onClose }: { correction: Correction; onClose: () => void }) {
    const { names, campus } = usePage<Props>().props;
    const { change, final_grade: grade } = correction;
    const waiting = correction.status === 'menunggu';
    const form = useForm({ note: '' });
    const { note, ...others }: Record<string, string | undefined> = form.errors;
    const decide = (approve: boolean) => {
        form.transform((data) => ({ ...data, approve }));
        form.put(`/koreksi-nilai/${correction.id}`, { preserveScroll: true, onSuccess: onClose });
    };

    return (
        <Dialog
            title={`Koreksi ${grade.course.name}`}
            onClose={onClose}
            footer={
                waiting ? (
                    <>
                        <Button disabled={form.processing} onClick={() => decide(false)}>
                            Tolak
                        </Button>
                        <Button variant="utama" busy={form.processing} onClick={() => decide(true)}>
                            Setujui menjadi {change.after.letter}
                        </Button>
                    </>
                ) : (
                    <Button onClick={onClose}>Tutup</Button>
                )
            }
        >
            <div className="tumpukan">
                <dl className="dl">
                    <dt>Mahasiswa</dt>
                    <dd>
                        {grade.student.name}, {grade.student.nim}
                    </dd>
                    <dt>Diajukan</dt>
                    <dd>
                        {names[correction.requested_by]}, {dateTime(correction.created_at, campus?.timezone)}
                    </dd>
                    <dt>Nilai semula</dt>
                    <dd>{gradeText(change.before)}</dd>
                    <dt>Usulan</dt>
                    <dd>
                        <b>{gradeText(change.after)}</b>, dari{' '}
                        {change.scores.map((part) => `${part.name} ${score(part.score)}`).join(', ')}
                    </dd>
                    <dt>Alasan</dt>
                    <dd>{correction.reason}</dd>
                    {correction.decided_by && (
                        <>
                            <dt>{statuses[correction.status][0]}</dt>
                            <dd>
                                {names[correction.decided_by]}
                                {correction.decision_note && `: ${correction.decision_note}`}
                            </dd>
                        </>
                    )}
                </dl>
                {waiting && (
                    <Textarea
                        label="Catatan keputusan"
                        hint="Wajib bila ditolak, minimal 10 karakter."
                        maxLength={500}
                        value={form.data.note}
                        error={note}
                        onChange={(event) => form.setData('note', event.target.value)}
                    />
                )}
                <FieldError message={Object.values(others)[0]} />
            </div>
        </Dialog>
    );
}
