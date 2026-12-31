import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ClassDialog } from '@/components/ClassDialog';
import { ClassSummary } from '@/components/ClassSummary';
import { PeriodSelect } from '@/components/PeriodSelect';
import { Tabs } from '@/components/Tabs';
import { Card, Empty, PageHeader, Select } from '@/components/ui';
import { Week } from '@/components/Week';
import AppLayout from '@/layouts/AppLayout';
import { classCode, lecturerNames, programName } from '@/lib/format';
import type { AcademicPeriod, ClassSection, Lecturer, Room, SharedProps, StudyProgram } from '@/types';

type View = 'ruang' | 'dosen' | 'semester';

interface Props extends SharedProps {
    classes: ClassSection[];
    filters: {
        periode: number | null;
        tampil: View;
        ruang: number | null;
        dosen: number | null;
        prodi: number | null;
        semester: number;
    };
    periods: AcademicPeriod[];
    programs: StudyProgram[];
    rooms: Room[];
    lecturers: Lecturer[];
    managedPrograms: number[];
    minutesPerCredit: number;
}

export default function SchedulesIndex() {
    const props = usePage<Props>().props;
    const { classes, filters, periods, programs, rooms, lecturers, managedPrograms } = props;
    const [selected, setSelected] = useState<ClassSection | null>(null);
    const period = periods.find(({ id }) => id === filters.periode);
    const unscheduled = classes.filter(({ meetings }) => meetings.length === 0);
    const shown =
        filters.tampil === 'ruang'
            ? classes.map((section) => ({
                  ...section,
                  meetings: section.meetings.filter(({ room_id }) => room_id === filters.ruang),
              }))
            : classes;
    const visit = (changes: Partial<Record<keyof Props['filters'], string>>) =>
        router.get('/jadwal', { ...filters, ...changes }, { preserveState: true, preserveScroll: true, replace: true });
    const editable =
        selected !== null && period?.status !== 'selesai' && managedPrograms.includes(selected.study_program_id);
    const original = classes.find(({ id }) => id === selected?.id);

    return (
        <>
            <Head title="Jadwal mingguan" />
            <PageHeader
                title="Jadwal mingguan"
                note={
                    managedPrograms.length > 0
                        ? 'Pilih kelas di jadwal untuk mengubah waktu, ruang, atau dosennya.'
                        : 'Pantau pemakaian ruang dan jadwal dosen.'
                }
            />
            {!period ? (
                <Card>
                    <Empty icon="jam" title="Belum ada periode akademik">
                        Jadwal muncul setelah periode dibuat dan kelasnya dibuka.
                    </Empty>
                </Card>
            ) : (
                <Card>
                    <div className="tumpukan">
                        <Tabs
                            label="Tampilkan jadwal menurut"
                            value={filters.tampil}
                            onChange={(tampil) => visit({ tampil })}
                            options={[
                                ['ruang', 'Ruang'],
                                ['dosen', 'Dosen'],
                                ['semester', 'Semester'],
                            ]}
                        />
                        <div className="grid3">
                            <PeriodSelect
                                periods={periods}
                                value={filters.periode}
                                onChange={(periode) => visit({ periode })}
                            />
                            {filters.tampil === 'ruang' && (
                                <Select
                                    label="Ruang"
                                    value={filters.ruang ?? ''}
                                    options={rooms.map((room) => [String(room.id), room.code])}
                                    onChange={(event) => visit({ ruang: event.target.value })}
                                />
                            )}
                            {filters.tampil === 'dosen' && (
                                <Select
                                    label="Dosen"
                                    value={filters.dosen ?? ''}
                                    options={lecturers.map((lecturer) => [String(lecturer.id), lecturer.name])}
                                    onChange={(event) => visit({ dosen: event.target.value })}
                                />
                            )}
                            {filters.tampil === 'semester' && (
                                <>
                                    <Select
                                        label="Program studi"
                                        value={filters.prodi ?? ''}
                                        options={programs.map((program) => [String(program.id), programName(program)])}
                                        onChange={(event) => visit({ prodi: event.target.value })}
                                    />
                                    <Select
                                        label="Semester kurikulum"
                                        value={filters.semester}
                                        options={[1, 2, 3, 4, 5, 6, 7, 8].map((semester) => [
                                            String(semester),
                                            `Semester ${semester}`,
                                        ])}
                                        onChange={(event) => visit({ semester: event.target.value })}
                                    />
                                </>
                            )}
                        </div>
                        {classes.length === 0 ? (
                            <Empty icon="jadwal" title="Tidak ada kelas di sini">
                                Coba pilihan lain, atau buka kelasnya lebih dulu di halaman Kelas.
                            </Empty>
                        ) : (
                            <Week
                                classes={shown}
                                detail={(section, { room }) =>
                                    filters.tampil === 'ruang'
                                        ? lecturerNames(section)
                                        : (room?.code ?? 'Belum ada ruang')
                                }
                                onOpen={setSelected}
                            />
                        )}
                        {unscheduled.length > 0 && (
                            <p className="redup kecil">
                                Tanpa jadwal mingguan:{' '}
                                {unscheduled
                                    .map((section) => `${section.course.name} (${classCode(section)})`)
                                    .join(', ')}
                                .
                            </p>
                        )}
                        {classes.some(({ status }) => status === 'draf') && (
                            <p className="redup kecil">
                                Blok bergaris putus masih draf dan belum terlihat oleh dosen dan mahasiswa.
                            </p>
                        )}
                    </div>
                </Card>
            )}
            {original &&
                (editable ? (
                    <ClassDialog
                        {...props}
                        periodId={original.academic_period_id}
                        section={original}
                        onClose={() => setSelected(null)}
                    />
                ) : (
                    <ClassSummary section={original} onClose={() => setSelected(null)} />
                ))}
        </>
    );
}

SchedulesIndex.layout = AppLayout;
