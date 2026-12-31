import { Head } from '@inertiajs/react';
import { Card, Empty, PageHeader } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';

export default function StudyPlansUnavailable() {
    return (
        <>
            <Head title="KRS" />
            <PageHeader title="KRS" />
            <Card>
                <Empty icon="setuju" title="KRS belum bisa diisi">
                    Periode akademik atau kurikulum untuk angkatan Anda belum tersedia. Hubungi program studi.
                </Empty>
            </Card>
        </>
    );
}

StudyPlansUnavailable.layout = AppLayout;
