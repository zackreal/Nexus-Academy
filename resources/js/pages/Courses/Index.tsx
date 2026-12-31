import { Head, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { SearchForm } from '@/components/SearchForm';
import { Table } from '@/components/Table';
import { Button, ButtonLink, Card, Empty, Input, PageHeader, Select } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { number, programName } from '@/lib/format';
import type { Course, Paginated, SharedProps, StudyProgram } from '@/types';

type Row = Course & { study_program: StudyProgram | null };

interface Props extends SharedProps {
    courses: Paginated<Row>;
    filters: { cari: string | null; prodi: number | null };
    programs: StudyProgram[];
    managedPrograms: number[];
    managesUniversity: boolean;
}

const deliveries: Record<Course['delivery'], string> = {
    kuliah: 'Kuliah terjadwal',
    bimbingan: 'Bimbingan atau lapangan',
};

export default function CoursesIndex() {
    const { courses, filters, programs, managedPrograms, managesUniversity } = usePage<Props>().props;
    const [editing, setEditing] = useState<Row | 'baru' | null>(null);
    const canManage = managedPrograms.length > 0;
    const filtered = Object.values(filters).some(Boolean);
    const owners: [string, string][] = [
        ...(managesUniversity ? [['', 'Universitas'] as [string, string]] : []),
        ...programs
            .filter(({ id }) => managedPrograms.includes(id))
            .map((program): [string, string] => [String(program.id), programName(program)]),
    ];

    return (
        <>
            <Head title="Mata kuliah" />
            <PageHeader
                title="Mata kuliah"
                note={`${number(courses.total)} mata kuliah ${filtered ? 'cocok dengan saringan' : 'tercatat di kampus'}.`}
                action={
                    canManage && (
                        <Button variant="utama" icon="plus" onClick={() => setEditing('baru')}>
                            Tambah mata kuliah
                        </Button>
                    )
                }
            />
            <Card flush>
                <SearchForm path="/mata-kuliah" placeholder="Cari nama atau kode" filters={filters}>
                    {(change) => (
                        <Select
                            label="Program studi"
                            value={filters.prodi ?? ''}
                            onChange={(event) => change('prodi', event.target.value)}
                            options={[
                                ['', 'Semua'],
                                ...programs.map((program): [string, string] => [
                                    String(program.id),
                                    programName(program),
                                ]),
                            ]}
                        />
                    )}
                </SearchForm>
                <Table
                    label="Daftar mata kuliah"
                    rows={courses}
                    columns={[
                        {
                            title: 'Mata kuliah',
                            cell: (course) => (
                                <span className="ringkas">
                                    <b>{course.name}</b>
                                    <span className="redup kecil">{course.code}</span>
                                </span>
                            ),
                        },
                        { title: 'SKS', cell: (course) => course.credits },
                        {
                            title: 'Pemilik',
                            cell: (course) =>
                                course.study_program ? programName(course.study_program) : 'Universitas',
                        },
                        { title: 'Bentuk', cell: (course) => deliveries[course.delivery] },
                        ...(canManage
                            ? [
                                  {
                                      title: 'Tindakan',
                                      cell: (course: Row) =>
                                          (
                                              course.study_program_id === null
                                                  ? managesUniversity
                                                  : managedPrograms.includes(course.study_program_id)
                                          ) ? (
                                              <Button
                                                  small
                                                  aria-label={`Ubah ${course.name}`}
                                                  onClick={() => setEditing(course)}
                                              >
                                                  Ubah
                                              </Button>
                                          ) : (
                                              <span className="redup kecil">Dikelola unit lain</span>
                                          ),
                                  },
                              ]
                            : []),
                    ]}
                    empty={
                        filtered ? (
                            <Empty
                                title="Tidak ada yang cocok"
                                action={<ButtonLink href="/mata-kuliah">Hapus saringan</ButtonLink>}
                            >
                                Periksa ejaan nama atau kodenya.
                            </Empty>
                        ) : (
                            <Empty icon="buku" title="Belum ada mata kuliah">
                                Mata kuliah yang ditambahkan akan muncul di sini dan bisa dimasukkan ke kurikulum.
                            </Empty>
                        )
                    }
                />
            </Card>
            {editing && (
                <CourseDialog
                    course={editing === 'baru' ? null : editing}
                    owners={owners}
                    onClose={() => setEditing(null)}
                />
            )}
        </>
    );
}

CoursesIndex.layout = AppLayout;

interface CourseDialogProps {
    course: Course | null;
    owners: [string, string][];
    onClose: () => void;
}

function CourseDialog({ course, owners, onClose }: CourseDialogProps) {
    const form = useForm({
        study_program_id: course ? String(course.study_program_id ?? '') : owners[0][0],
        code: course?.code ?? '',
        name: course?.name ?? '',
        credits: String(course?.credits ?? 3),
        delivery: course?.delivery ?? ('kuliah' as Course['delivery']),
    });
    form.transform((data) => ({ ...data, study_program_id: data.study_program_id || null }));

    return (
        <Dialog
            title={course ? 'Ubah mata kuliah' : 'Tambah mata kuliah'}
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button variant="utama" type="submit" form="form-mk" busy={form.processing}>
                        Simpan mata kuliah
                    </Button>
                </>
            }
        >
            <form
                id="form-mk"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.submit(course ? 'put' : 'post', course ? `/mata-kuliah/${course.id}` : '/mata-kuliah', {
                        preserveScroll: true,
                        onSuccess: onClose,
                    });
                }}
            >
                {!course && (
                    <Select
                        label="Pemilik"
                        hint="Mata kuliah universitas bisa dipakai semua program studi."
                        value={form.data.study_program_id}
                        error={form.errors.study_program_id}
                        options={owners}
                        onChange={(event) => form.setData('study_program_id', event.target.value)}
                    />
                )}
                <Input
                    label="Nama"
                    required
                    maxLength={255}
                    value={form.data.name}
                    error={form.errors.name}
                    onChange={(event) => form.setData('name', event.target.value)}
                />
                <div className="grid2">
                    <Input
                        label="Kode"
                        required
                        maxLength={20}
                        value={form.data.code}
                        error={form.errors.code}
                        onChange={(event) => form.setData('code', event.target.value.toUpperCase())}
                    />
                    <Input
                        label="SKS"
                        type="number"
                        min={1}
                        max={20}
                        required
                        value={form.data.credits}
                        error={form.errors.credits}
                        onChange={(event) => form.setData('credits', event.target.value)}
                    />
                </div>
                <Select
                    label="Bentuk"
                    hint="Tugas akhir, kerja praktik, dan KKN tidak memakai jadwal mingguan."
                    value={form.data.delivery}
                    error={form.errors.delivery}
                    options={Object.entries(deliveries)}
                    onChange={(event) => form.setData('delivery', event.target.value as Course['delivery'])}
                />
            </form>
        </Dialog>
    );
}
