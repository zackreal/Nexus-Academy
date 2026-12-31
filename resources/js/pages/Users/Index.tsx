import { Head, Link, usePage } from '@inertiajs/react';
import { SearchForm } from '@/components/SearchForm';
import { Table } from '@/components/Table';
import { Badge, ButtonLink, Card, Empty, PageHeader, Person } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { dateTime } from '@/lib/format';
import type { Paginated, SharedProps } from '@/types';

interface Account {
    id: number;
    name: string;
    email: string;
    roles: string[];
    twoFactor: boolean;
    deactivated: boolean;
    lastLoginAt: string | null;
}

interface Props extends SharedProps {
    users: Paginated<Account>;
    filters: { cari: string | null };
}

export default function UsersIndex() {
    const { users, filters, campus } = usePage<Props>().props;

    return (
        <>
            <Head title="Pengguna dan peran" />
            <PageHeader title="Pengguna dan peran" note="Peran menentukan halaman dan data yang bisa dibuka." />
            <Card flush>
                <SearchForm path="/pengguna" placeholder="Cari nama atau email" filters={filters} />
                <Table
                    label="Daftar pengguna"
                    rows={users}
                    columns={[
                        {
                            title: 'Pengguna',
                            cell: (user) => (
                                <Link className="tautan-baris" href={`/pengguna/${user.id}`}>
                                    <Person name={user.name} sub={user.email} />
                                </Link>
                            ),
                        },
                        {
                            title: 'Peran',
                            cell: (user) => (user.roles.length > 0 ? user.roles.join(', ') : 'Belum ada peran'),
                        },
                        {
                            title: 'Akun',
                            cell: (user) =>
                                user.deactivated ? (
                                    <Badge tone="bahaya">Dinonaktifkan</Badge>
                                ) : (
                                    <Badge tone="sukses">Aktif</Badge>
                                ),
                        },
                        { title: 'Dua langkah', cell: (user) => (user.twoFactor ? 'Aktif' : 'Belum aktif') },
                        {
                            title: 'Terakhir masuk',
                            cell: (user) =>
                                user.lastLoginAt ? dateTime(user.lastLoginAt, campus?.timezone) : 'Belum pernah',
                        },
                    ]}
                    empty={
                        <Empty
                            title="Pengguna tidak ditemukan"
                            action={<ButtonLink href="/pengguna">Tampilkan semua</ButtonLink>}
                        >
                            Periksa ejaan nama atau alamat emailnya.
                        </Empty>
                    }
                />
            </Card>
        </>
    );
}

UsersIndex.layout = AppLayout;
