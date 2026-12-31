import { Head, Link, usePage } from '@inertiajs/react';
import { SearchForm } from '@/components/SearchForm';
import { Table } from '@/components/Table';
import { ButtonLink, Card, Empty, PageHeader, Person, Select, StatusBadge } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { number, programName, studentStatuses } from '@/lib/format';
import type { Paginated, SharedProps, Student, StudyProgram } from '@/types';

interface Props extends SharedProps {
    students: Paginated<Student>;
    filters: { cari: string | null; status: string | null; prodi: number | null };
    programs: StudyProgram[];
}

export default function StudentsIndex() {
    const { students, filters, programs } = usePage<Props>().props;
    const filtered = Object.values(filters).some(Boolean);

    return (
        <>
            <Head title="Mahasiswa" />
            <PageHeader
                title="Mahasiswa"
                note={`${number(students.total)} mahasiswa ${filtered ? 'cocok dengan saringan' : 'dalam wewenang Anda'}.`}
            />
            <Card flush>
                <SearchForm path="/mahasiswa" placeholder="Cari nama atau NIM" filters={filters}>
                    {(change) => (
                        <>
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
                            <Select
                                label="Status"
                                value={filters.status ?? ''}
                                onChange={(event) => change('status', event.target.value)}
                                options={[
                                    ['', 'Semua'],
                                    ...Object.entries(studentStatuses).map(([value, [text]]): [string, string] => [
                                        value,
                                        text,
                                    ]),
                                ]}
                            />
                        </>
                    )}
                </SearchForm>
                <Table
                    label="Daftar mahasiswa"
                    rows={students}
                    columns={[
                        {
                            title: 'Nama',
                            cell: (student) => (
                                <Link className="tautan-baris" href={`/mahasiswa/${student.id}`}>
                                    <Person name={student.name} sub={student.nim} />
                                </Link>
                            ),
                        },
                        { title: 'Program studi', cell: (student) => programName(student.study_program) },
                        { title: 'Angkatan', cell: (student) => student.entry_year },
                        { title: 'Status', cell: (student) => <StatusBadge status={student.status} /> },
                    ]}
                    empty={
                        filtered ? (
                            <Empty
                                title="Tidak ada yang cocok"
                                action={<ButtonLink href="/mahasiswa">Hapus saringan</ButtonLink>}
                            >
                                Periksa ejaan nama atau NIM, atau longgarkan saringannya.
                            </Empty>
                        ) : (
                            <Empty icon="mhs" title="Belum ada mahasiswa">
                                Data mahasiswa di unit Anda akan muncul di sini.
                            </Empty>
                        )
                    }
                />
            </Card>
        </>
    );
}

StudentsIndex.layout = AppLayout;
