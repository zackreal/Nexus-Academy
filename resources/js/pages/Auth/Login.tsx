import { Head, useForm, usePage } from '@inertiajs/react';
import { PasswordInput } from '@/components/PasswordInput';
import { Button, Input, Notice } from '@/components/ui';
import AuthLayout from '@/layouts/AuthLayout';
import type { SharedProps } from '@/types';

export default function Login() {
    const { status } = usePage<SharedProps>().props;
    const form = useForm({ email: '', password: '' });

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                form.post('/masuk', { onError: () => form.reset('password') });
            }}
        >
            <Head title="Masuk" />
            <div>
                <h2>Masuk ke akun Anda</h2>
                <p>Gunakan email kampus.</p>
            </div>
            {status && <Notice title={status} />}
            <Input
                label="Email kampus"
                type="email"
                autoComplete="username"
                placeholder="nama@kampus.ac.id"
                required
                value={form.data.email}
                error={form.errors.email}
                onChange={(event) => form.setData('email', event.target.value)}
            />
            <PasswordInput
                value={form.data.password}
                error={form.errors.password}
                onChange={(value) => form.setData('password', value)}
            />
            <Button variant="utama" type="submit" busy={form.processing}>
                Masuk
            </Button>
            <p className="bantu">Lupa kata sandi atau akun terkunci? Hubungi pusat sistem informasi kampus.</p>
        </form>
    );
}

Login.layout = AuthLayout;
