import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ClassDialog, type Offering } from '@/components/ClassDialog';
import { Dialog } from '@/components/Dialog';
import { PeriodSelect } from '@/components/PeriodSelect';
import { SearchForm } from '@/components/SearchForm';
import { Table } from '@/components/Table';
import { Badge, Button, ButtonLink, Card, Empty, Notice, PageHeader, Select } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { classCode, lecturerNames, number, periodName, programName, slotTime } from '@/lib/format';
import type { AcademicPeriod, ClassSection, Lecturer, Paginated, Room, SharedProps, StudyProgram } from '@/types';

interface Props extends SharedProps {
    classes: Paginated<ClassSection>;
    gaps: Record<number, string[]>;
    readyDrafts: number[];
    filters: { cari: string | null; periode: number | null; prodi: number | null; status: string | null };
    periods: AcademicPeriod[];
    period: AcademicPeriod | null;
    programs: StudyProgram[];
    managedPrograms: number[];
    offerings: Offering[];
    lecturers: Lecturer[];
    rooms: Room[];
    minutesPerCredit: number;
    errors: Record<string, string>;
}

export default function ClassesIndex() {
    const props = usePage<Props>().props;
    const { classes, gaps, readyDrafts, filters, periods, period, programs, managedPrograms, offerings, errors } =
        props;
    const [panel, setPanel] = useState<number | 'buka' | null>(null);
    const [publishing, setPublishing] = useState(false);
    const selected = classes.data.find(({ id }) => id === panel);
    const filtered = Boolean(filters.cari ?? filters.prodi ?? filters.status);
    const open = period !== null && period.status !== 'selesai';
    const canManage = open && managedPrograms.length > 0;

    if (!period) {
        return (
            <>
                <Head title="Kelas" />
                <PageHeader title="Kelas" />
                <Card>
                    <Empty icon="jam" title="Belum ada periode akademik">
                        Admin Akademik perlu membuat periode sebelum kelas bisa dibuka.
                    </Empty>
                </Card>
            </>
        );
    }

    const publish = () =>
        router.post(
            '/kelas/terbit',
            { academic_period_id: period.id, classes: readyDrafts },
            {
                preserveScroll: true,
                onStart: () => setPublishing(true),
                onFinish: () => setPublishing(false),
            },
        );

    return (
        <>
            <Head title="Kelas" />
            <PageHeader
                title="Kelas"
                note={`${periodName(period)}, ${number(classes.total)} kelas${filtered ? ' cocok dengan saringan' : ''}.`}
                action={
                    canManage &&
                    offerings.length > 0 && (
                        <Button variant="utama" icon="plus" onClick={() => setPanel('buka')}>
                            Buka kelas
                        </Button>
                    )
                }
            />
            <div className="tumpukan">
                {errors.classes && <Notice tone="bahaya" title={errors.classes} />}
                {canManage && offerings.length === 0 && (
                    <Notice
                        tone="awas"
                        title="Belum ada kurikulum yang berlaku"
                        action={<ButtonLink href="/kurikulum">Buka kurikulum</ButtonLink>}
                    >
                        Kelas hanya bisa dibuka untuk mata kuliah di kurikulum yang sudah terbit.
                    </Notice>
                )}
                {canManage && readyDrafts.length > 0 && (
                    <Notice
                        title={`${readyDrafts.length} draf sudah lengkap`}
                        action={
                            <Button small busy={publishing} onClick={publish}>
                                {readyDrafts.length === 1 ? 'Terbitkan kelas ini' : 'Terbitkan semua'}
                            </Button>
                        }
                    >
                        Setelah terbit, kelasnya terlihat oleh dosen pengampu dan mahasiswa.
                    </Notice>
                )}
                <Card flush>
                    <SearchForm path="/kelas" placeholder="Cari mata kuliah atau dosen" filters={filters}>
                        {(change) => (
                            <>
                                <PeriodSelect
                                    periods={periods}
                                    value={period.id}
                                    onChange={(value) => change('periode', value)}
                                />
                                {programs.length > 1 && (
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
                                <Select
                                    label="Status"
                                    value={filters.status ?? ''}
                                    onChange={(event) => change('status', event.target.value)}
                                    options={[
                                        ['', 'Semua'],
                                        ['draf', 'Draf'],
                                        ['terbit', 'Terbit'],
                                    ]}
                                />
                            </>
                        )}
                    </SearchForm>
                    <Table
                        label="Daftar kelas"
                        rows={classes}
                        columns={[
                            {
                                title: 'Kelas',
                                cell: (section) => (
                                    <button
                                        type="button"
                                        className="ringkas tautan-baris"
                                        onClick={() => setPanel(section.id)}
                                    >
                                        <b>{section.course.name}</b>
                                        <span className="redup kecil">
                                            {classCode(section)}, {section.course.credits} SKS
                                            {programs.length > 1 && `, ${section.study_program.name}`}
                                        </span>
                                    </button>
                                ),
                            },
                            { title: 'Dosen', cell: lecturerNames },
                            { title: 'Jadwal', cell: (section) => <Meetings section={section} /> },
                            { title: 'Kapasitas', cell: (section) => section.capacity },
                            {
                                title: 'Status',
                                cell: (section) => <ClassStatus section={section} gaps={gaps[section.id]} />,
                            },
                        ]}
                        empty={
                            filtered ? (
                                <Empty
                                    title="Tidak ada yang cocok"
                                    action={
                                        <ButtonLink href={`/kelas?periode=${period.id}`}>Hapus saringan</ButtonLink>
                                    }
                                >
                                    Periksa ejaan mata kuliah atau nama dosennya.
                                </Empty>
                            ) : (
                                <Empty icon="kelas" title="Belum ada kelas di periode ini">
                                    Kelas yang dibuka akan muncul di sini sebagai draf sampai diterbitkan.
                                </Empty>
                            )
                        }
                    />
                </Card>
            </div>
            {panel === 'buka' && <ClassDialog {...props} periodId={period.id} onClose={() => setPanel(null)} />}
            {selected && (
                <SectionDialog
                    section={selected}
                    gaps={gaps[selected.id]}
                    canManage={open && managedPrograms.includes(selected.study_program_id)}
                    onClose={() => setPanel(null)}
                />
            )}
        </>
    );
}

ClassesIndex.layout = AppLayout;

function Meetings({ section }: { section: ClassSection }) {
    if (section.course.delivery === 'bimbingan') return <span className="redup">Bimbingan</span>;
    if (section.meetings.length === 0) return <span className="redup">Belum ada jadwal</span>;

    return section.meetings.map((meeting) => (
        <span className="ringkas" key={meeting.id}>
            <span>{slotTime(meeting)}</span>
            <span className="redup kecil">{meeting.room?.code ?? 'Belum ada ruang'}</span>
        </span>
    ));
}

function ClassStatus({ section, gaps }: { section: ClassSection; gaps: string[] }) {
    if (gaps.length > 0) {
        return (
            <span className="ringkas">
                <span>
                    <Badge tone={section.status === 'terbit' ? 'bahaya' : 'awas'}>
                        {section.status === 'terbit' ? 'Perlu diperbaiki' : 'Belum lengkap'}
                    </Badge>
                </span>
                <span className="redup kecil">{gaps[0]}</span>
            </span>
        );
    }

    return section.status === 'terbit' ? <Badge tone="sukses">Terbit</Badge> : <Badge tone="info">Draf lengkap</Badge>;
}

interface SectionDialogProps {
    section: ClassSection;
    gaps: string[];
    canManage: boolean;
    onClose: () => void;
}

/** Rincian kelas beserta tindakan yang mungkin untuk statusnya. */
function SectionDialog({ section, gaps, canManage, onClose }: SectionDialogProps) {
    const props = usePage<Props>().props;
    const [editing, setEditing] = useState(false);
    const [busy, setBusy] = useState(false);
    const [removing, setRemoving] = useState(false);
    const published = section.status === 'terbit';
    const options = { preserveScroll: true, onStart: () => setBusy(true), onFinish: onClose };

    if (editing)
        return <ClassDialog {...props} periodId={section.academic_period_id} section={section} onClose={onClose} />;

    return (
        <Dialog
            title={`${section.course.name}, kelas ${section.section}`}
            onClose={onClose}
            footer={
                canManage &&
                (removing ? (
                    <>
                        <Button onClick={() => setRemoving(false)}>Jangan hapus</Button>
                        <Button
                            variant="bahaya"
                            busy={busy}
                            onClick={() => router.delete(`/kelas/${section.id}`, options)}
                        >
                            Hapus draf kelas
                        </Button>
                    </>
                ) : (
                    <>
                        {published ? (
                            <Button
                                variant="polos"
                                busy={busy}
                                onClick={() => router.delete(`/kelas/${section.id}/terbit`, options)}
                            >
                                Tarik menjadi draf
                            </Button>
                        ) : (
                            <Button variant="polos" onClick={() => setRemoving(true)}>
                                Hapus
                            </Button>
                        )}
                        {!published && gaps.length === 0 && (
                            <Button
                                busy={busy}
                                onClick={() =>
                                    router.post(
                                        '/kelas/terbit',
                                        { academic_period_id: section.academic_period_id, classes: [section.id] },
                                        options,
                                    )
                                }
                            >
                                Terbitkan
                            </Button>
                        )}
                        <Button variant="utama" onClick={() => setEditing(true)}>
                            Ubah kelas
                        </Button>
                    </>
                ))
            }
        >
            <div className="tumpukan">
                {gaps.length > 0 && (
                    <Notice tone="awas" title={published ? 'Perlu diperbaiki' : 'Belum bisa terbit'}>
                        {gaps.map((gap) => (
                            <p key={gap}>{gap}</p>
                        ))}
                    </Notice>
                )}
                <dl className="dl">
                    <dt>Kode</dt>
                    <dd>{classCode(section)}</dd>
                    <dt>Beban</dt>
                    <dd>{section.course.credits} SKS</dd>
                    <dt>Dosen</dt>
                    <dd>{lecturerNames(section)}</dd>
                    <dt>Jadwal</dt>
                    <dd>
                        <Meetings section={section} />
                    </dd>
                    <dt>Kapasitas</dt>
                    <dd>{section.capacity} orang</dd>
                    <dt>Status</dt>
                    <dd>{published ? 'Terbit' : 'Draf'}</dd>
                </dl>
            </div>
        </Dialog>
    );
}
