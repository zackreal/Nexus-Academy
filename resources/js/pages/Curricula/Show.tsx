import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { CurriculumMap } from '@/components/CurriculumMap';
import { Dialog } from '@/components/Dialog';
import { Tabs } from '@/components/Tabs';
import { Badge, Button, Card, Empty, FieldError, Input, Notice, PageHeader, Select } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { courseKinds, programName } from '@/lib/format';
import type { Course, CourseKind, Curriculum, CurriculumCourse, SharedProps, StudyProgram } from '@/types';

interface Props extends SharedProps {
    curriculum: Curriculum;
    program: StudyProgram;
    courses: CurriculumCourse[];
    prerequisites: Record<number, number[]>;
    review: { required_credits: number; problems: string[]; notes: string[] };
    semesters: number;
    courseOptions: Course[];
    canManage: boolean;
    errors: Record<string, string>;
}

type Panel = CurriculumCourse | 'tambah' | 'ubah' | 'terbit' | 'hapus' | null;

export default function CurriculumShow() {
    const { curriculum, program, courses, prerequisites, review, semesters, canManage, errors } =
        usePage<Props>().props;
    const [view, setView] = useState<'peta' | 'daftar'>('peta');
    const [panel, setPanel] = useState<Panel>(null);
    const editable = canManage && curriculum.status === 'draf';
    const close = () => setPanel(null);

    return (
        <>
            <Head title={curriculum.name} />
            <PageHeader
                title={curriculum.name}
                note={`${programName(program)}, angkatan ${curriculum.start_year} dan seterusnya. ${review.required_credits} SKS wajib dan ${curriculum.elective_credits} SKS pilihan.`}
                action={
                    editable && (
                        <>
                            <Button icon="ubah" onClick={() => setPanel('ubah')}>
                                Ubah data
                            </Button>
                            <Button variant="utama" icon="plus" onClick={() => setPanel('tambah')}>
                                Tambah mata kuliah
                            </Button>
                        </>
                    )
                }
            />
            <div className="tumpukan">
                {editable && (
                    <>
                        {errors.curriculum && <Notice tone="bahaya" title={errors.curriculum} />}
                        <Notice
                            tone={review.problems.length > 0 ? 'awas' : 'sukses'}
                            title={review.problems.length > 0 ? 'Belum bisa diterbitkan' : 'Siap diterbitkan'}
                            action={
                                review.problems.length === 0 && (
                                    <Button small onClick={() => setPanel('terbit')}>
                                        Terbitkan
                                    </Button>
                                )
                            }
                        >
                            {[...review.problems, ...review.notes].map((text) => (
                                <p key={text}>{text}</p>
                            ))}
                        </Notice>
                    </>
                )}
                {courses.length === 0 ? (
                    <Card>
                        <Empty icon="kurikulum" title="Kurikulum masih kosong">
                            Tambahkan mata kuliah satu per satu, lalu tentukan semester dan prasyaratnya.
                        </Empty>
                    </Card>
                ) : (
                    <>
                        <Tabs
                            label="Tampilan kurikulum"
                            value={view}
                            onChange={setView}
                            options={[
                                ['peta', 'Peta prasyarat'],
                                ['daftar', 'Daftar per semester'],
                            ]}
                        />
                        {view === 'peta' ? (
                            <Card flush>
                                <CurriculumMap
                                    courses={courses}
                                    prerequisites={prerequisites}
                                    semesters={semesters}
                                    onOpen={setPanel}
                                />
                            </Card>
                        ) : (
                            <SemesterList courses={courses} prerequisites={prerequisites} onOpen={setPanel} />
                        )}
                    </>
                )}
                {editable && (
                    <div>
                        <Button variant="polos" icon="hapus" onClick={() => setPanel('hapus')}>
                            Hapus draf ini
                        </Button>
                    </div>
                )}
            </div>
            {panel === 'tambah' && <PlacementDialog row={null} onClose={close} />}
            {panel === 'ubah' && <CurriculumDialog onClose={close} />}
            {(panel === 'terbit' || panel === 'hapus') && <ConfirmDialog action={panel} onClose={close} />}
            {typeof panel === 'object' &&
                panel &&
                (editable ? (
                    <PlacementDialog row={panel} onClose={close} />
                ) : (
                    <CourseDialog row={panel} onClose={close} />
                ))}
        </>
    );
}

CurriculumShow.layout = AppLayout;

interface SemesterListProps {
    courses: CurriculumCourse[];
    prerequisites: Record<number, number[]>;
    onOpen: (row: CurriculumCourse) => void;
}

function SemesterList({ courses, prerequisites, onOpen }: SemesterListProps) {
    const name = (id: number) => courses.find((row) => row.id === id)?.course.name;

    return [...new Set(courses.map(({ semester }) => semester))].map((semester) => {
        const rows = courses.filter((row) => row.semester === semester);

        return (
            <Card
                key={semester}
                title={`Semester ${semester}`}
                note={`${rows.length} mata kuliah, ${rows.reduce((sum, { course }) => sum + course.credits, 0)} SKS`}
            >
                <ul className="daftar">
                    {rows.map((row) => (
                        <li key={row.id}>
                            <button type="button" className="isi tautan-baris" onClick={() => onOpen(row)}>
                                <b>{row.course.name}</b>
                                <small>
                                    {row.course.code}, {row.course.credits} SKS
                                    {prerequisites[row.id] &&
                                        `. Prasyarat: ${prerequisites[row.id].map(name).join(', ')}`}
                                </small>
                            </button>
                            {row.kind !== 'wajib_prodi' && (
                                <Badge tone={row.kind === 'pilihan' ? 'info' : 'netral'}>{courseKinds[row.kind]}</Badge>
                            )}
                        </li>
                    ))}
                </ul>
            </Card>
        );
    });
}

function CourseDialog({ row, onClose }: { row: CurriculumCourse; onClose: () => void }) {
    const { courses, prerequisites } = usePage<Props>().props;
    const names = (ids: number[]) =>
        courses
            .filter(({ id }) => ids.includes(id))
            .map(({ course }) => course.name)
            .join(', ') || 'Tidak ada';
    const followers = courses.filter(({ id }) => prerequisites[id]?.includes(row.id)).map(({ id }) => id);

    return (
        <Dialog title={row.course.name} onClose={onClose}>
            <dl className="dl">
                <dt>Kode</dt>
                <dd>{row.course.code}</dd>
                <dt>Beban</dt>
                <dd>
                    {row.course.credits} SKS, {courseKinds[row.kind].toLowerCase()}
                </dd>
                <dt>Semester</dt>
                <dd>{row.semester}</dd>
                <dt>Prasyarat</dt>
                <dd>{names(prerequisites[row.id] ?? [])}</dd>
                <dt>Dibutuhkan untuk</dt>
                <dd>{names(followers)}</dd>
            </dl>
        </Dialog>
    );
}

function PlacementDialog({ row, onClose }: { row: CurriculumCourse | null; onClose: () => void }) {
    const { curriculum, courses, prerequisites, semesters, courseOptions } = usePage<Props>().props;
    const [removing, setRemoving] = useState(false);
    const available = courseOptions.filter(({ id }) => !courses.some(({ course_id }) => course_id === id));
    const form = useForm({
        course_id: String(row?.course_id ?? available[0]?.id ?? ''),
        placement: {
            semester: String(row?.semester ?? 1),
            kind: row?.kind ?? ('wajib_prodi' as CourseKind),
            prerequisites: row ? (prerequisites[row.id] ?? []) : [],
        },
    });
    const { placement } = form.data;
    const change = (values: Partial<typeof placement>) => form.setData('placement', { ...placement, ...values });
    const earlier = courses.filter(({ semester }) => semester < Number(placement.semester));
    const errors = form.errors as Record<string, string | undefined>;
    const path = `/kurikulum/${curriculum.id}/mata-kuliah`;

    if (!row && available.length === 0) {
        return (
            <Dialog title="Tambah mata kuliah" onClose={onClose}>
                <Empty icon="buku" title="Semua mata kuliah sudah masuk">
                    Tambahkan mata kuliah baru di halaman Mata kuliah, lalu kembali ke sini.
                </Empty>
            </Dialog>
        );
    }

    return (
        <Dialog
            drawer
            title={row ? row.course.name : 'Tambah mata kuliah'}
            onClose={onClose}
            footer={
                <>
                    {row && (
                        <Button
                            variant="polos"
                            busy={removing}
                            onClick={() =>
                                router.delete(`${path}/${row.id}`, {
                                    preserveScroll: true,
                                    onStart: () => setRemoving(true),
                                    onFinish: () => {
                                        setRemoving(false);
                                        onClose();
                                    },
                                })
                            }
                        >
                            Lepas dari kurikulum
                        </Button>
                    )}
                    <Button variant="utama" type="submit" form="form-penempatan" busy={form.processing}>
                        {row ? 'Simpan penempatan' : 'Tambahkan'}
                    </Button>
                </>
            }
        >
            <form
                id="form-penempatan"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.submit(row ? 'put' : 'post', row ? `${path}/${row.id}` : path, {
                        preserveScroll: true,
                        onSuccess: onClose,
                    });
                }}
            >
                {!row && (
                    <Select
                        label="Mata kuliah"
                        value={form.data.course_id}
                        error={errors.course_id}
                        options={available.map((course) => [
                            String(course.id),
                            `${course.code} ${course.name}, ${course.credits} SKS`,
                        ])}
                        onChange={(event) => form.setData('course_id', event.target.value)}
                    />
                )}
                <div className="grid2">
                    <Select
                        label="Semester"
                        value={placement.semester}
                        error={errors['placement.semester']}
                        options={Array.from({ length: semesters }, (_, index) => {
                            const semester = String(index + 1);

                            return [semester, `Semester ${semester}`];
                        })}
                        onChange={(event) => {
                            const semester = event.target.value;
                            const kept = placement.prerequisites.filter((id) =>
                                courses.some((other) => other.id === id && other.semester < Number(semester)),
                            );
                            change({ semester, prerequisites: kept });
                        }}
                    />
                    <Select
                        label="Jenis"
                        value={placement.kind}
                        error={errors['placement.kind']}
                        options={Object.entries(courseKinds)}
                        onChange={(event) => change({ kind: event.target.value as CourseKind })}
                    />
                </div>
                <fieldset className="tumpukan t8">
                    <legend>Prasyarat</legend>
                    <p className="bantu">Hanya mata kuliah dari semester yang lebih awal.</p>
                    <FieldError message={errors['placement.prerequisites']} />
                    {earlier.length === 0 ? (
                        <p className="redup kecil">Tidak ada mata kuliah di semester sebelumnya.</p>
                    ) : (
                        <ul className="daftar pilihan">
                            {earlier.map(({ id, course, semester }) => (
                                <li key={id}>
                                    <input
                                        type="checkbox"
                                        id={`prasyarat-${id}`}
                                        checked={placement.prerequisites.includes(id)}
                                        onChange={(event) =>
                                            change({
                                                prerequisites: event.target.checked
                                                    ? [...placement.prerequisites, id]
                                                    : placement.prerequisites.filter((other) => other !== id),
                                            })
                                        }
                                    />
                                    <label className="isi" htmlFor={`prasyarat-${id}`}>
                                        <b>{course.name}</b>
                                        <small>
                                            {course.code}, semester {semester}
                                        </small>
                                    </label>
                                </li>
                            ))}
                        </ul>
                    )}
                </fieldset>
            </form>
        </Dialog>
    );
}

function CurriculumDialog({ onClose }: { onClose: () => void }) {
    const { curriculum } = usePage<Props>().props;
    const form = useForm({
        name: curriculum.name,
        start_year: String(curriculum.start_year),
        elective_credits: String(curriculum.elective_credits),
    });

    return (
        <Dialog
            title="Ubah data kurikulum"
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button variant="utama" type="submit" form="form-kurikulum" busy={form.processing}>
                        Simpan perubahan
                    </Button>
                </>
            }
        >
            <form
                id="form-kurikulum"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.put(`/kurikulum/${curriculum.id}`, { preserveScroll: true, onSuccess: onClose });
                }}
            >
                <Input
                    label="Nama"
                    required
                    maxLength={100}
                    value={form.data.name}
                    error={form.errors.name}
                    onChange={(event) => form.setData('name', event.target.value)}
                />
                <div className="grid2">
                    <Input
                        label="Mulai angkatan"
                        type="number"
                        min={1950}
                        max={2200}
                        required
                        value={form.data.start_year}
                        error={form.errors.start_year}
                        onChange={(event) => form.setData('start_year', event.target.value)}
                    />
                    <Input
                        label="SKS pilihan"
                        hint="Jumlah minimal yang harus diambil mahasiswa."
                        type="number"
                        min={0}
                        max={144}
                        required
                        value={form.data.elective_credits}
                        error={form.errors.elective_credits}
                        onChange={(event) => form.setData('elective_credits', event.target.value)}
                    />
                </div>
            </form>
        </Dialog>
    );
}

function ConfirmDialog({ action, onClose }: { action: 'terbit' | 'hapus'; onClose: () => void }) {
    const { curriculum } = usePage<Props>().props;
    const [busy, setBusy] = useState(false);
    const publishing = action === 'terbit';
    const options = { onStart: () => setBusy(true), onFinish: onClose };

    return (
        <Dialog
            title={publishing ? `Terbitkan ${curriculum.name}?` : `Hapus ${curriculum.name}?`}
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button
                        variant={publishing ? 'utama' : 'bahaya'}
                        busy={busy}
                        onClick={() =>
                            publishing
                                ? router.post(`/kurikulum/${curriculum.id}/terbit`, {}, options)
                                : router.delete(`/kurikulum/${curriculum.id}`, options)
                        }
                    >
                        {publishing ? 'Terbitkan kurikulum' : 'Hapus draf'}
                    </Button>
                </>
            }
        >
            <p>
                {publishing
                    ? `Kurikulum ini dipakai angkatan ${curriculum.start_year} dan seterusnya. Setelah terbit isinya dikunci, dan perubahan berikutnya dibuat sebagai kurikulum baru.`
                    : 'Susunan mata kuliah dan prasyarat di draf ini ikut terhapus. Data mata kuliahnya sendiri tetap ada.'}
            </p>
        </Dialog>
    );
}
