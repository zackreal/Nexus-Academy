import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Button, Input } from '@/components/ui';
import AuthLayout from '@/layouts/AuthLayout';

export default function TwoFactorChallenge() {
    const [recovery, setRecovery] = useState(false);
    const form = useForm({ code: '' });

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                form.post('/verifikasi', { onError: () => form.reset('code') });
            }}
        >
            <Head title="Verifikasi dua langkah" />
            <div>
                <h2>Verifikasi dua langkah</h2>
                <p>
                    {recovery
                        ? 'Masukkan salah satu kode cadangan Anda. Setiap kode hanya bisa dipakai sekali.'
                        : 'Masukkan 6 angka dari aplikasi autentikator di ponsel Anda.'}
                </p>
            </div>
            <Input
                key={recovery ? 'cadangan' : 'kode'}
                label={recovery ? 'Kode cadangan' : 'Kode verifikasi'}
                inputMode={recovery ? 'text' : 'numeric'}
                autoComplete={recovery ? 'off' : 'one-time-code'}
                autoFocus
                required
                value={form.data.code}
                error={form.errors.code}
                onChange={(event) => form.setData('code', event.target.value)}
            />
            <Button variant="utama" type="submit" busy={form.processing}>
                Verifikasi dan masuk
            </Button>
            <Button
                variant="polos"
                onClick={() => {
                    form.reset();
                    form.clearErrors();
                    setRecovery(!recovery);
                }}
            >
                {recovery ? 'Pakai aplikasi autentikator' : 'Pakai kode cadangan'}
            </Button>
            <Link href="/masuk" className="btn b-polos">
                Kembali ke halaman masuk
            </Link>
        </form>
    );
}

TwoFactorChallenge.layout = AuthLayout;
