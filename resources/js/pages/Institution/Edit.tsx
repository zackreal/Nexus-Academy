import { Head, useForm, usePage } from '@inertiajs/react';
import { Button, Card, Input, PageHeader, Select } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps, Timezone } from '@/types';

interface Props extends SharedProps {
    institution: { name: string; ownership: 'negeri' | 'swasta' | null; fee_term: string; timezone: Timezone };
}

export default function InstitutionEdit() {
    const { institution } = usePage<Props>().props;
    const form = useForm({
        name: institution.name,
        ownership: institution.ownership,
        fee_term: institution.fee_term,
        timezone: institution.timezone,
    });

    return (
        <>
            <Head title="Institusi" />
            <PageHeader title="Institusi" note="Nama dan identitas kampus yang dipakai di seluruh aplikasi." />
            <Card>
                <form
                    className="tumpukan"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.put('/institusi', { preserveScroll: true, onSuccess: () => form.setDefaults() });
                    }}
                >
                    <div className="grid2">
                        <Input
                            label="Nama kampus"
                            required
                            maxLength={255}
                            value={form.data.name}
                            error={form.errors.name}
                            onChange={(event) => form.setData('name', event.target.value)}
                        />
                        <Select
                            label="Bentuk kampus"
                            hint="Boleh dikosongkan sampai ada keputusan."
                            value={form.data.ownership ?? ''}
                            error={form.errors.ownership}
                            options={[
                                ['', 'Belum ditentukan'],
                                ['negeri', 'Perguruan tinggi negeri'],
                                ['swasta', 'Perguruan tinggi swasta'],
                            ]}
                            onChange={(event) =>
                                form.setData('ownership', (event.target.value || null) as 'negeri' | 'swasta' | null)
                            }
                        />
                        <Input
                            label="Istilah biaya kuliah"
                            hint="Misalnya UKT di kampus negeri atau SPP di kampus swasta."
                            required
                            maxLength={40}
                            value={form.data.fee_term}
                            error={form.errors.fee_term}
                            onChange={(event) => form.setData('fee_term', event.target.value)}
                        />
                        <Select
                            label="Zona waktu"
                            value={form.data.timezone}
                            error={form.errors.timezone}
                            options={[
                                ['WIB', 'WIB'],
                                ['WITA', 'WITA'],
                                ['WIT', 'WIT'],
                            ]}
                            onChange={(event) => form.setData('timezone', event.target.value as Timezone)}
                        />
                    </div>
                    <div>
                        <Button variant="utama" type="submit" busy={form.processing} disabled={!form.isDirty}>
                            Simpan perubahan
                        </Button>
                    </div>
                </form>
            </Card>
        </>
    );
}

InstitutionEdit.layout = AppLayout;
