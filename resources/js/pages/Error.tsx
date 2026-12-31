import { Head } from '@inertiajs/react';
import { Empty } from '@/components/ui';

const messages: Record<number, [string, string]> = {
    403: ['Anda tidak punya akses ke halaman ini', 'Minta administrator menambah peran bila Anda memerlukannya.'],
    404: ['Halaman tidak ditemukan', 'Alamatnya salah, datanya sudah dipindah, atau di luar wewenang Anda.'],
    419: ['Sesi Anda sudah berakhir', 'Muat ulang halaman, lalu ulangi tindakan terakhir Anda.'],
    429: ['Terlalu banyak percobaan', 'Tunggu sebentar, lalu coba lagi.'],
    503: ['Aplikasi sedang dipelihara', 'Silakan kembali beberapa saat lagi.'],
};

export default function Error({ error }: { error: { status: number } }) {
    const [title, text] = messages[error.status] ?? [
        'Terjadi kesalahan di server',
        'Permintaan Anda belum diproses. Coba lagi sebentar lagi.',
    ];

    return (
        <main>
            <Head title={title} />
            <h1 className="sr">{title}</h1>
            <Empty
                icon={error.status === 403 ? 'aman' : 'awas'}
                title={title}
                action={
                    <a href="/beranda" className="btn b-utama">
                        Ke beranda
                    </a>
                }
            >
                {text}
            </Empty>
        </main>
    );
}
