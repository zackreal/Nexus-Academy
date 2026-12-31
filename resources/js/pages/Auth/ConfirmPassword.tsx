import { Head, Link, useForm } from '@inertiajs/react';
import { PasswordInput } from '@/components/PasswordInput';
import { Button } from '@/components/ui';
import AuthLayout from '@/layouts/AuthLayout';

export default function ConfirmPassword() {
    const form = useForm({ password: '' });

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                form.post('/konfirmasi-sandi', { onError: () => form.reset() });
            }}
        >
            <Head title="Konfirmasi kata sandi" />
            <div>
                <h2>Konfirmasi kata sandi</h2>
                <p>Pengaturan keamanan hanya terbuka setelah Anda memasukkan kata sandi lagi.</p>
            </div>
            <PasswordInput
                value={form.data.password}
                error={form.errors.password}
                onChange={(value) => form.setData('password', value)}
            />
            <Button variant="utama" type="submit" busy={form.processing}>
                Lanjutkan
            </Button>
            <Link href="/beranda" className="btn b-polos">
                Kembali ke beranda
            </Link>
        </form>
    );
}

ConfirmPassword.layout = AuthLayout;
