import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Badge, Button, Card, Empty, Input, PageHeader, Select } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { programName } from '@/lib/format';
import type { Curriculum, CurriculumCourse, SharedProps, StudyProgram } from '@/types';

type Row = Curriculum & { study_program: StudyProgram; courses: CurriculumCourse[] };

interface Props extends SharedProps {
    curricula: Row[];
    programs: StudyProgram[];
    managedPrograms: number[];
}

const requiredCredits = (row: Row) =>
    row.courses.filter(({ kind }) => kind !== 'pilihan').reduce((sum, { course }) => sum + course.credits, 0);

export default function CurriculaIndex() {
    const { curricula, programs, managedPrograms } = usePage<Props>().props;
    const [creating, setCreating] = useState(false);
    const withCurricula = programs.filter(({ id }) => curricula.some((row) => row.study_program_id === id));
    const without = programs.filter((program) => !withCurricula.includes(program));

    return (
        <>
            <Head title="Kurikulum" />
            <PageHeader
                title="Kurikulum"
                note="Setiap angkatan memakai kurikulum terbaru yang berlaku saat mereka masuk."
                action={
                    managedPrograms.length > 0 && (
                        <Button variant="utama" icon="plus" onClick={() => setCreating(true)}>
                            Buat kurikulum
                        </Button>
                    )
                }
            />
            <div className="tumpukan">
                {withCurricula.map((program) => (
                    <Card key={program.id} title={programName(program)}>
                        <ul className="daftar">
                            {curricula
                                .filter((row) => row.study_program_id === program.id)
                                .map((row) => (
                                    <li key={row.id}>
                                        <div className="isi">
                                            <Link className="tautan-baris" href={`/kurikulum/${row.id}`}>
                                                <b>{row.name}</b>
                                            </Link>
                                            <small>
                                                Angkatan {row.start_year} dan seterusnya, {row.courses.length} mata
                                                kuliah, {requiredCredits(row)} SKS wajib dan {row.elective_credits} SKS
                                                pilihan
                                            </small>
                                        </div>
                                        <CurriculumBadge status={row.status} />
                                    </li>
                                ))}
                        </ul>
                    </Card>
                ))}
                {withCurricula.length === 0 && (
                    <Card>
                        <Empty icon="kurikulum" title="Belum ada kurikulum">
                            {managedPrograms.length > 0
                                ? 'Buat kurikulum pertama supaya kelas bisa dibuka.'
                                : 'Kurikulum untuk Anda belum diterbitkan. Hubungi operator program studi.'}
                        </Empty>
                    </Card>
                )}
                {without.length > 0 && withCurricula.length > 0 && (
                    <Card title="Belum punya kurikulum">
                        <p className="redup">{without.map(programName).join(', ')}</p>
                    </Card>
                )}
            </div>
            {creating && (
                <NewCurriculumDialog
                    programs={programs.filter(({ id }) => managedPrograms.includes(id))}
                    curricula={curricula}
                    onClose={() => setCreating(false)}
                />
            )}
        </>
    );
}

CurriculaIndex.layout = AppLayout;

export const CurriculumBadge = ({ status }: { status: Curriculum['status'] }) =>
    status === 'berlaku' ? <Badge tone="sukses">Berlaku</Badge> : <Badge tone="awas">Draf</Badge>;

interface NewCurriculumDialogProps {
    programs: StudyProgram[];
    curricula: Row[];
    onClose: () => void;
}

function NewCurriculumDialog({ programs, curricula, onClose }: NewCurriculumDialogProps) {
    const year = new Date().getFullYear() + 1;
    const sourceOf = (program: string) =>
        String(curricula.find((row) => String(row.study_program_id) === program)?.id ?? '');
    const form = useForm({
        study_program_id: String(programs[0].id),
        name: `Kurikulum ${year}`,
        start_year: String(year),
        source_id: sourceOf(String(programs[0].id)),
    });
    form.transform((data) => ({ ...data, source_id: data.source_id || null }));

    return (
        <Dialog
            title="Buat kurikulum"
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button variant="utama" type="submit" form="form-kurikulum" busy={form.processing}>
                        Buat draf
                    </Button>
                </>
            }
        >
            <form
                id="form-kurikulum"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post('/kurikulum');
                }}
            >
                {programs.length > 1 && (
                    <Select
                        label="Program studi"
                        value={form.data.study_program_id}
                        error={form.errors.study_program_id}
                        options={programs.map((program) => [String(program.id), programName(program)])}
                        onChange={(event) =>
                            form.setData({
                                ...form.data,
                                study_program_id: event.target.value,
                                source_id: sourceOf(event.target.value),
                            })
                        }
                    />
                )}
                <Input
                    label="Nama"
                    required
                    maxLength={100}
                    value={form.data.name}
                    error={form.errors.name}
                    onChange={(event) => form.setData('name', event.target.value)}
                />
                <Input
                    label="Mulai angkatan"
                    hint="Angkatan sebelumnya tetap memakai kurikulum lama."
                    type="number"
                    min={1950}
                    max={2200}
                    required
                    value={form.data.start_year}
                    error={form.errors.start_year}
                    onChange={(event) => form.setData('start_year', event.target.value)}
                />
                <Select
                    label="Salin isi dari"
                    value={form.data.source_id}
                    error={form.errors.source_id}
                    options={[
                        ['', 'Mulai dari kosong'],
                        ...curricula
                            .filter((row) => String(row.study_program_id) === form.data.study_program_id)
                            .map((row): [string, string] => [String(row.id), row.name]),
                    ]}
                    onChange={(event) => form.setData('source_id', event.target.value)}
                />
            </form>
        </Dialog>
    );
}
