import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { PasswordInput } from '@/components/PasswordInput';
import { Badge, Button, Card, Input, Notice, PageHeader } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface Props extends SharedProps {
    setup: { qrCode: string; key: string } | null;
    recoveryCodes: string[] | null;
    required: boolean;
}

export default function Security() {
    const { setup, recoveryCodes, required } = usePage<Props>().props;

    return (
        <>
            <Head title="Keamanan akun" />
            <PageHeader title="Keamanan akun" note="Kata sandi dan verifikasi dua langkah untuk akun Anda." />
            <div className="tumpukan">
                {required && !recoveryCodes && (
                    <Notice tone="awas" title="Aktifkan verifikasi dua langkah untuk melanjutkan">
                        Peran Anda bisa melihat atau mengubah data orang lain, jadi langkah ini wajib.
                    </Notice>
                )}
                <div className="utama-sisi">
                    <TwoFactorCard setup={setup} recoveryCodes={recoveryCodes} required={required} />
                    <PasswordCard />
                </div>
            </div>
        </>
    );
}

Security.layout = AppLayout;

function TwoFactorCard({ setup, recoveryCodes, required }: Pick<Props, 'setup' | 'recoveryCodes' | 'required'>) {
    const [busy, setBusy] = useState(false);
    const [confirming, setConfirming] = useState<'disable' | 'regenerate' | null>(null);
    const options = {
        preserveScroll: true,
        onStart: () => setBusy(true),
        onFinish: () => {
            setBusy(false);
            setConfirming(null);
        },
    };

    return (
        <Card
            title="Verifikasi dua langkah"
            note="Selain kata sandi, Anda memasukkan kode dari aplikasi autentikator."
            action={recoveryCodes ? <Badge tone="sukses">Aktif</Badge> : <Badge>Belum aktif</Badge>}
        >
            {recoveryCodes ? (
                <div className="tumpukan">
                    <div>
                        <h3>Kode cadangan</h3>
                        <p className="redup kecil">
                            Simpan di tempat aman. Setiap kode bisa dipakai sekali saat ponsel Anda tidak ada.
                        </p>
                    </div>
                    <ul className="cadangan">
                        {recoveryCodes.map((code) => (
                            <li key={code}>{code}</li>
                        ))}
                    </ul>
                    <div className="baris">
                        <Button icon="balik" onClick={() => setConfirming('regenerate')}>
                            Buat kode baru
                        </Button>
                        {!required && (
                            <Button variant="polos" onClick={() => setConfirming('disable')}>
                                Matikan verifikasi
                            </Button>
                        )}
                    </div>
                </div>
            ) : setup ? (
                <TwoFactorSetup setup={setup} />
            ) : (
                <Button
                    variant="utama"
                    icon="aman"
                    busy={busy}
                    onClick={() => router.post('/keamanan/dua-langkah', {}, options)}
                >
                    Aktifkan verifikasi
                </Button>
            )}
            {confirming && (
                <Dialog
                    title={confirming === 'disable' ? 'Matikan verifikasi dua langkah?' : 'Buat kode cadangan baru?'}
                    onClose={() => setConfirming(null)}
                    footer={
                        <>
                            <Button onClick={() => setConfirming(null)}>Batal</Button>
                            <Button
                                variant={confirming === 'disable' ? 'bahaya' : 'utama'}
                                busy={busy}
                                onClick={() =>
                                    confirming === 'disable'
                                        ? router.delete('/keamanan/dua-langkah', options)
                                        : router.post('/keamanan/dua-langkah/kode-cadangan', {}, options)
                                }
                            >
                                {confirming === 'disable' ? 'Matikan' : 'Buat kode baru'}
                            </Button>
                        </>
                    }
                >
                    <p>
                        {confirming === 'disable'
                            ? 'Akun Anda hanya akan dilindungi kata sandi.'
                            : 'Semua kode cadangan yang lama langsung tidak berlaku.'}
                    </p>
                </Dialog>
            )}
        </Card>
    );
}

function TwoFactorSetup({ setup }: { setup: { qrCode: string; key: string } }) {
    const form = useForm({ code: '' });

    return (
        <form
            className="tumpukan"
            onSubmit={(event) => {
                event.preventDefault();
                form.post('/keamanan/dua-langkah/konfirmasi', {
                    preserveScroll: true,
                    onError: () => form.reset('code'),
                });
            }}
        >
            <p>Pindai kode ini dengan aplikasi autentikator, lalu masukkan 6 angka yang muncul.</p>
            <div className="qr" role="img" aria-label="Kode QR" dangerouslySetInnerHTML={{ __html: setup.qrCode }} />
            <div>
                <p className="kecil redup">Tidak bisa memindai? Ketik kunci ini di aplikasi:</p>
                <p className="kunci-qr">{setup.key}</p>
            </div>
            <Input
                label="Kode verifikasi"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={form.data.code}
                error={form.errors.code}
                onChange={(event) => form.setData('code', event.target.value)}
            />
            <div>
                <Button variant="utama" type="submit" busy={form.processing}>
                    Konfirmasi kode
                </Button>
            </div>
        </form>
    );
}

function PasswordCard() {
    const form = useForm({ password: '', password_confirmation: '' });

    return (
        <Card title="Ganti kata sandi" note="Perangkat lain yang sedang masuk akan dikeluarkan.">
            <form
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.put('/keamanan/sandi', { preserveScroll: true, onSuccess: () => form.reset() });
                }}
            >
                <PasswordInput
                    label="Kata sandi baru"
                    autoComplete="new-password"
                    hint="Minimal 12 karakter."
                    value={form.data.password}
                    error={form.errors.password}
                    onChange={(value) => form.setData('password', value)}
                />
                <PasswordInput
                    label="Ulangi kata sandi baru"
                    autoComplete="new-password"
                    value={form.data.password_confirmation}
                    error={form.errors.password_confirmation}
                    onChange={(value) => form.setData('password_confirmation', value)}
                />
                <div>
                    <Button variant="utama" type="submit" busy={form.processing}>
                        Simpan kata sandi
                    </Button>
                </div>
            </form>
        </Card>
    );
}
