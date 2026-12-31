import { Head, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import {
    Badge,
    Button,
    Card,
    FieldError,
    IconButton,
    Input,
    Notice,
    PageHeader,
    Select,
    Switch,
    Textarea,
} from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { dateTime, gpa } from '@/lib/format';
import type { CampusRules, SharedProps } from '@/types';

interface PolicyVersion {
    id: number;
    version: number;
    rules: CampusRules;
    reason: string;
    created_at: string;
}

interface Props extends SharedProps {
    national: { title: string; value: string }[];
    policy: PolicyVersion;
    versions: PolicyVersion[];
    feeTerm: string;
    canManage: boolean;
}

export default function PolicyEdit() {
    const { national, policy, versions, feeTerm, canManage, campus } = usePage<Props>().props;

    return (
        <>
            <Head title="Kebijakan akademik" />
            <PageHeader
                title="Kebijakan akademik"
                note="Aturan nasional dikunci. Kebijakan kampus bisa diatur selama tidak melewatinya."
            />
            <div className="tumpukan">
                <Card
                    title="Aturan nasional"
                    note="Permendiktisaintek Nomor 39 Tahun 2025, diubah dengan Nomor 10 Tahun 2026"
                    action={<Badge icon="aman">Dikunci</Badge>}
                >
                    <dl className="aturan">
                        {national.map((rule) => (
                            <div key={rule.title}>
                                <dt>{rule.title}</dt>
                                <dd>{rule.value}</dd>
                            </div>
                        ))}
                    </dl>
                </Card>
                <CampusRulesForm key={policy.version} policy={policy} feeTerm={feeTerm} canManage={canManage} />
                <Card title="Riwayat perubahan" note="Sepuluh versi terakhir. Versi lama tetap tersimpan.">
                    <ul className="daftar">
                        {versions.map((entry) => (
                            <li key={entry.id}>
                                <div className="isi">
                                    <b>Versi {entry.version}</b>
                                    <small>{entry.reason}</small>
                                    <small>{dateTime(entry.created_at, campus?.timezone)}</small>
                                </div>
                                {entry.version === policy.version && <Badge tone="sukses">Berlaku</Badge>}
                            </li>
                        ))}
                    </ul>
                </Card>
            </div>
        </>
    );
}

PolicyEdit.layout = AppLayout;

const serverFields = ['credit_tiers', 'min_attendance', 'meetings', 'max_leave_semesters', 'base_version', 'reason'];

function CampusRulesForm({ policy, feeTerm, canManage }: Pick<Props, 'policy' | 'feeTerm' | 'canManage'>) {
    const [reviewing, setReviewing] = useState(false);
    const form = useForm<{ base_version: number; rules: CampusRules; reason: string }>({
        base_version: policy.version,
        rules: policy.rules,
        reason: '',
    });
    const { rules } = form.data;
    const errors: Record<string, string | undefined> = form.errors;
    const changed = JSON.stringify(rules) !== JSON.stringify(policy.rules);
    const change = (next: Partial<CampusRules>) => {
        form.clearErrors();
        form.setData('rules', { ...rules, ...next });
    };
    const changeTier = (index: number, next: Partial<CampusRules['credit_tiers'][number]>) =>
        change({ credit_tiers: rules.credit_tiers.map((tier, i) => (i === index ? { ...tier, ...next } : tier)) });
    const last = rules.credit_tiers.length - 1;
    const other = Object.keys(errors).find((field) => !serverFields.includes(field));

    return (
        <>
            <h2>Kebijakan kampus</h2>
            {!canManage && <Notice title="Anda bisa melihat kebijakan ini, tetapi tidak mengubahnya." />}
            {other && <Notice tone="bahaya" title={errors[other] ?? 'Perubahan belum tersimpan.'} />}
            <div className="utama-sisi">
                <Card
                    title="Batas SKS menurut IPS terakhir"
                    note="Berlaku mulai semester 3. Urutkan dari IPS paling tinggi."
                >
                    <div className="tumpukan">
                        {rules.credit_tiers.map((tier, index) => (
                            <div className={canManage ? 'tier' : 'tier terkunci'} key={index}>
                                <GpaInput
                                    label="IPS mulai dari"
                                    value={tier.min_gpa}
                                    disabled={!canManage || index === last}
                                    onChange={(min_gpa) => changeTier(index, { min_gpa })}
                                />
                                <Input
                                    label="Maksimal SKS"
                                    type="number"
                                    min={1}
                                    max={24}
                                    value={tier.credits}
                                    disabled={!canManage}
                                    onChange={(event) => changeTier(index, { credits: Number(event.target.value) })}
                                />
                                {canManage && index !== last && (
                                    <IconButton
                                        icon="hapus"
                                        label={`Hapus baris IPS ${gpa(tier.min_gpa)}`}
                                        onClick={() =>
                                            change({ credit_tiers: rules.credit_tiers.filter((_, i) => i !== index) })
                                        }
                                    />
                                )}
                            </div>
                        ))}
                        <FieldError message={errors.credit_tiers} />
                        {canManage && (
                            <div>
                                <Button
                                    icon="plus"
                                    small
                                    onClick={() =>
                                        change({ credit_tiers: [{ min_gpa: 400, credits: 24 }, ...rules.credit_tiers] })
                                    }
                                >
                                    Tambah baris
                                </Button>
                            </div>
                        )}
                    </div>
                </Card>
                <Card title="Aturan lain">
                    <div className="tumpukan">
                        <Input
                            label="Kehadiran minimal untuk ujian (%)"
                            type="number"
                            min={0}
                            max={100}
                            value={rules.min_attendance}
                            disabled={!canManage}
                            error={errors.min_attendance}
                            onChange={(event) => change({ min_attendance: Number(event.target.value) })}
                        />
                        <Input
                            label="Pertemuan per semester"
                            type="number"
                            min={1}
                            value={rules.meetings}
                            disabled={!canManage}
                            error={errors.meetings}
                            onChange={(event) => change({ meetings: Number(event.target.value) })}
                        />
                        <Select
                            label="Nilai saat mengulang"
                            value={rules.repeat_rule}
                            disabled={!canManage}
                            options={[
                                ['terbaik', 'Pakai nilai terbaik'],
                                ['terakhir', 'Pakai nilai terakhir'],
                            ]}
                            onChange={(event) =>
                                change({ repeat_rule: event.target.value as CampusRules['repeat_rule'] })
                            }
                        />
                        <Input
                            label="Cuti paling banyak (semester)"
                            type="number"
                            min={0}
                            value={rules.max_leave_semesters}
                            disabled={!canManage}
                            error={errors.max_leave_semesters}
                            onChange={(event) => change({ max_leave_semesters: Number(event.target.value) })}
                        />
                        <Switch
                            label={`${feeTerm} lunas sebelum mengisi KRS`}
                            checked={rules.fee_required_for_plan}
                            disabled={!canManage}
                            onChange={(fee_required_for_plan) => change({ fee_required_for_plan })}
                        />
                    </div>
                </Card>
            </div>
            {changed && (
                <div className="massal">
                    <span>Ada perubahan yang belum disimpan</span>
                    <Button small onClick={() => form.resetAndClearErrors()}>
                        Batalkan
                    </Button>
                    <Button small onClick={() => setReviewing(true)}>
                        Simpan kebijakan
                    </Button>
                </div>
            )}
            {reviewing && (
                <Dialog
                    title="Simpan sebagai versi baru?"
                    onClose={() => setReviewing(false)}
                    footer={
                        <>
                            <Button onClick={() => setReviewing(false)}>Batal</Button>
                            <Button variant="utama" type="submit" form="simpan-kebijakan" busy={form.processing}>
                                Simpan versi {policy.version + 1}
                            </Button>
                        </>
                    }
                >
                    <form
                        id="simpan-kebijakan"
                        className="tumpukan"
                        onSubmit={(event) => {
                            event.preventDefault();
                            form.post('/kebijakan', {
                                preserveScroll: true,
                                onError: (failed) => {
                                    if (!failed.reason && !failed.base_version) setReviewing(false);
                                },
                            });
                        }}
                    >
                        <p>Aturan baru langsung berlaku. Versi {policy.version} tetap tersimpan di riwayat.</p>
                        <Textarea
                            label="Alasan perubahan"
                            hint="Minimal 10 karakter, misalnya nomor surat keputusan."
                            required
                            minLength={10}
                            maxLength={500}
                            value={form.data.reason}
                            error={errors.reason}
                            onChange={(event) => form.setData('reason', event.target.value)}
                        />
                        <FieldError message={errors.base_version} />
                    </form>
                </Dialog>
            )}
        </>
    );
}

function GpaInput({
    label,
    value,
    disabled,
    onChange,
}: {
    label: string;
    value: number;
    disabled: boolean;
    onChange: (hundredths: number) => void;
}) {
    const [text, setText] = useState(gpa(value));
    const parse = (input: string) => Math.round(Number(input.replace(',', '.')) * 100);
    const valid = /^[0-4]([.,]\d{0,2})?$/.test(text) && parse(text) <= 400;

    return (
        <Input
            label={label}
            inputMode="decimal"
            value={valid && parse(text) !== value ? gpa(value) : text}
            disabled={disabled}
            error={valid ? undefined : 'Isi 0,00 sampai 4,00.'}
            onChange={(event) => {
                const next = event.target.value;
                setText(next);
                if (/^[0-4]([.,]\d{0,2})?$/.test(next) && parse(next) <= 400) onChange(parse(next));
            }}
            onBlur={() => setText(gpa(value))}
        />
    );
}
