import { Head, usePage } from '@inertiajs/react';
import { ButtonLink, Card, Notice, StatusBadge } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { number, programName } from '@/lib/format';
import type { Role, SharedProps, Student } from '@/types';

interface Props extends SharedProps {
    roles: Role[];
    students: number;
    activeStudents: number;
    tasks: { title: string; note: string; href: string; action: string }[];
    own: Student | null;
    ownershipSet: boolean;
}

export default function Dashboard() {
    const { auth, campus, roles, students, activeStudents, tasks, own, ownershipSet } = usePage<Props>().props;
    const permissions = auth?.permissions ?? [];
    const canList = permissions.includes('mahasiswa.lihat');

    return (
        <>
            <Head title="Beranda" />
            <div className="tumpukan">
                <section className="hero">
                    <div className="hero-in hero-t">
                        <div>
                            <h1>Halo, {auth?.name.replace(/,.*/, '')}</h1>
                            <p>{campus?.name}</p>
                        </div>
                    </div>
                </section>
                {!ownershipSet && permissions.includes('institusi.kelola') && (
                    <Notice
                        tone="awas"
                        title="Bentuk kampus belum diisi"
                        action={<ButtonLink href="/institusi">Lengkapi data institusi</ButtonLink>}
                    >
                        Pilih negeri atau swasta, karena aturan biaya kuliah keduanya berbeda.
                    </Notice>
                )}
                {tasks.length > 0 && (
                    <Card title="Perlu Anda lihat">
                        <ul className="daftar">
                            {tasks.map((task) => (
                                <li key={task.href}>
                                    <div className="isi">
                                        <b>{task.title}</b>
                                        <small>{task.note}</small>
                                    </div>
                                    <ButtonLink href={task.href}>{task.action}</ButtonLink>
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}
                <div className={own || canList || students > 0 ? 'utama-sisi' : undefined}>
                    {own && (
                        <Card
                            title="Data akademik Anda"
                            action={<ButtonLink href={`/mahasiswa/${own.id}`}>Lihat riwayat</ButtonLink>}
                        >
                            <dl className="dl">
                                <dt>NIM</dt>
                                <dd>{own.nim}</dd>
                                <dt>Program studi</dt>
                                <dd>{programName(own.study_program)}</dd>
                                <dt>Angkatan</dt>
                                <dd>{own.entry_year}</dd>
                                <dt>Status</dt>
                                <dd>
                                    <StatusBadge status={own.status} />
                                </dd>
                            </dl>
                        </Card>
                    )}
                    {!own && (canList || students > 0) && (
                        <Card
                            title="Mahasiswa dalam wewenang Anda"
                            action={
                                canList && students > 0 ? (
                                    <ButtonLink href="/mahasiswa">Lihat daftar</ButtonLink>
                                ) : undefined
                            }
                        >
                            {students > 0 ? (
                                <p className="angka">
                                    {number(students)}
                                    <small>mahasiswa, {number(activeStudents)} di antaranya aktif</small>
                                </p>
                            ) : (
                                <p className="redup">Belum ada mahasiswa yang bisa Anda lihat dengan peran ini.</p>
                            )}
                        </Card>
                    )}
                    <Card title="Peran Anda">
                        {roles.length > 0 ? (
                            <ul className="daftar">
                                {roles.map((role) => (
                                    <li key={role.id}>
                                        <div className="isi">
                                            <b>{role.name}</b>
                                            <small>{role.description}</small>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="redup">Akun ini belum punya peran. Hubungi administrator.</p>
                        )}
                    </Card>
                </div>
            </div>
        </>
    );
}

Dashboard.layout = AppLayout;
