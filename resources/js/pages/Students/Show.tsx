import { Head, usePage } from '@inertiajs/react';
import { StudyResultsView } from '@/components/StudyResultsView';
import { ButtonLink, Card, PageHeader, StatusBadge } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { date, programName } from '@/lib/format';
import type { SharedProps, Student, StudentStatus, StudyResults } from '@/types';

interface Props extends SharedProps {
    student: Student;
    history: {
        id: number;
        from_status: StudentStatus | null;
        to_status: StudentStatus;
        effective_on: string;
        reason: string;
    }[];
    results: StudyResults;
    canList: boolean;
}

export default function StudentsShow() {
    const { student, history, results, canList } = usePage<Props>().props;

    return (
        <>
            <Head title={student.name} />
            <PageHeader
                title={student.name}
                note={`NIM ${student.nim}`}
                action={canList && <ButtonLink href="/mahasiswa">Kembali ke daftar</ButtonLink>}
            />
            <div className="utama-sisi">
                <Card title="Riwayat status" note="Riwayat tidak bisa dihapus atau diubah.">
                    {history.length > 0 ? (
                        <ul className="daftar">
                            {history.map((entry) => (
                                <li key={entry.id}>
                                    <div className="isi">
                                        <b>{date(entry.effective_on)}</b>
                                        <small>{entry.reason}</small>
                                    </div>
                                    <StatusBadge status={entry.to_status} />
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="redup">Belum ada perubahan status yang tercatat.</p>
                    )}
                </Card>
                <Card title="Data akademik">
                    <dl className="dl">
                        <dt>Program studi</dt>
                        <dd>{programName(student.study_program)}</dd>
                        <dt>Angkatan</dt>
                        <dd>{student.entry_year}</dd>
                        <dt>Status</dt>
                        <dd>
                            <StatusBadge status={student.status} />
                        </dd>
                    </dl>
                </Card>
            </div>
            <h2 className="judul-bagian">Hasil studi</h2>
            <StudyResultsView results={results} />
        </>
    );
}

StudentsShow.layout = AppLayout;
