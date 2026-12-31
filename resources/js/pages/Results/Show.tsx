import { Head, usePage } from '@inertiajs/react';
import { StudyResultsView } from '@/components/StudyResultsView';
import { Card, Empty, PageHeader } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps, StudyResults } from '@/types';

export default function ResultsShow() {
    const { results } = usePage<SharedProps & { results: StudyResults | null }>().props;

    return (
        <>
            <Head title="Hasil studi" />
            <PageHeader title="Hasil studi" note="KHS setiap semester. Nilai muncul setelah dikunci program studi." />
            {results ? (
                <StudyResultsView results={results} />
            ) : (
                <Card>
                    <Empty icon="mhs" title="Akun ini belum terhubung ke data mahasiswa">
                        Hubungi program studi untuk menghubungkannya.
                    </Empty>
                </Card>
            )}
        </>
    );
}

ResultsShow.layout = AppLayout;
