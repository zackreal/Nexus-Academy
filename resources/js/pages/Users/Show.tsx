import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Badge, Button, ButtonLink, Card, Notice, PageHeader, Select, Textarea } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { dateTime, programName } from '@/lib/format';
import type { Role, SharedProps, StudyProgram } from '@/types';

interface Assignment {
    id: number;
    faculty_id: number | null;
    study_program_id: number | null;
    role: Role;
}

interface Props extends SharedProps {
    account: {
        id: number;
        name: string;
        email: string;
        twoFactor: boolean;
        deactivated: boolean;
        lastLoginAt: string | null;
    };
    assignments: Assignment[];
    roles: Role[];
    faculties: { id: number; name: string }[];
    programs: StudyProgram[];
    isSelf: boolean;
    canManage: boolean;
}

export default function UsersShow() {
    const { account, assignments, faculties, programs, isSelf, canManage, campus, errors } = usePage<Props>().props;
    const [revoking, setRevoking] = useState<Assignment | null>(null);
    const [deactivating, setDeactivating] = useState(false);

    const unit = ({ faculty_id, study_program_id }: Assignment) => {
        const program = programs.find(({ id }) => id === study_program_id);
        if (program) return programName(program);

        return faculties.find(({ id }) => id === faculty_id)?.name;
    };

    return (
        <>
            <Head title={account.name} />
            <PageHeader
                title={account.name}
                note={account.email}
                action={<ButtonLink href="/pengguna">Kembali ke daftar</ButtonLink>}
            />
            <div className="tumpukan">
                {errors.account && <Notice tone="bahaya" title={errors.account} />}
                <div className="utama-sisi">
                    <Card title="Peran">
                        <div className="tumpukan">
                            {assignments.length > 0 ? (
                                <ul className="daftar">
                                    {assignments.map((assignment) => (
                                        <li key={assignment.id}>
                                            <div className="isi">
                                                <b>
                                                    {[assignment.role.name, unit(assignment)]
                                                        .filter(Boolean)
                                                        .join(', ')}
                                                </b>
                                                <small>{assignment.role.description}</small>
                                            </div>
                                            {canManage && (
                                                <Button
                                                    small
                                                    aria-label={`Cabut peran ${assignment.role.name}`}
                                                    onClick={() => setRevoking(assignment)}
                                                >
                                                    Cabut
                                                </Button>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="redup">Belum ada peran. Pengguna ini hanya bisa membuka beranda.</p>
                            )}
                            {canManage && <AssignRole />}
                        </div>
                    </Card>
                    <Card title="Akun">
                        <div className="tumpukan">
                            <dl className="dl">
                                <dt>Status</dt>
                                <dd>
                                    {account.deactivated ? (
                                        <Badge tone="bahaya">Dinonaktifkan</Badge>
                                    ) : (
                                        <Badge tone="sukses">Aktif</Badge>
                                    )}
                                </dd>
                                <dt>Dua langkah</dt>
                                <dd>{account.twoFactor ? 'Aktif' : 'Belum aktif'}</dd>
                                <dt>Terakhir masuk</dt>
                                <dd>
                                    {account.lastLoginAt
                                        ? dateTime(account.lastLoginAt, campus?.timezone)
                                        : 'Belum pernah'}
                                </dd>
                            </dl>
                            {canManage && !isSelf && (
                                <div>
                                    {account.deactivated ? (
                                        <Button
                                            onClick={() =>
                                                router.delete(`/pengguna/${account.id}/nonaktif`, {
                                                    preserveScroll: true,
                                                })
                                            }
                                        >
                                            Aktifkan lagi
                                        </Button>
                                    ) : (
                                        <Button onClick={() => setDeactivating(true)}>Nonaktifkan akun</Button>
                                    )}
                                </div>
                            )}
                        </div>
                    </Card>
                </div>
            </div>
            {revoking && (
                <Dialog
                    title={`Cabut peran ${revoking.role.name}?`}
                    onClose={() => setRevoking(null)}
                    footer={
                        <>
                            <Button onClick={() => setRevoking(null)}>Batal</Button>
                            <Button
                                variant="bahaya"
                                onClick={() =>
                                    router.delete(`/pengguna/${account.id}/peran/${revoking.id}`, {
                                        preserveScroll: true,
                                        onFinish: () => setRevoking(null),
                                    })
                                }
                            >
                                Cabut peran
                            </Button>
                        </>
                    }
                >
                    <p>{account.name} langsung kehilangan akses dari peran ini.</p>
                </Dialog>
            )}
            {deactivating && <DeactivateDialog onClose={() => setDeactivating(false)} />}
        </>
    );
}

UsersShow.layout = AppLayout;

function AssignRole() {
    const { account, roles, faculties, programs } = usePage<Props>().props;
    const form = useForm({ role_id: '', faculty_id: '', study_program_id: '' });
    const role = roles.find(({ id }) => String(id) === form.data.role_id);

    form.transform((data) => ({
        role_id: Number(data.role_id),
        faculty_id: role?.scope === 'fakultas' && data.faculty_id ? Number(data.faculty_id) : null,
        study_program_id: role?.scope === 'prodi' && data.study_program_id ? Number(data.study_program_id) : null,
    }));

    return (
        <form
            className="tumpukan"
            onSubmit={(event) => {
                event.preventDefault();
                form.post(`/pengguna/${account.id}/peran`, { preserveScroll: true, onSuccess: () => form.reset() });
            }}
        >
            <h3>Beri peran</h3>
            <div className="grid2">
                <Select
                    label="Peran"
                    required
                    value={form.data.role_id}
                    error={form.errors.role_id}
                    hint={role?.description}
                    options={[
                        ['', 'Pilih peran'],
                        ...roles.map(({ id, name }): [string, string] => [String(id), name]),
                    ]}
                    onChange={(event) => form.setData('role_id', event.target.value)}
                />
                {role?.scope === 'fakultas' && (
                    <Select
                        label="Fakultas"
                        required
                        value={form.data.faculty_id}
                        error={form.errors.faculty_id}
                        options={[
                            ['', 'Pilih fakultas'],
                            ...faculties.map(({ id, name }): [string, string] => [String(id), name]),
                        ]}
                        onChange={(event) => form.setData('faculty_id', event.target.value)}
                    />
                )}
                {role?.scope === 'prodi' && (
                    <Select
                        label="Program studi"
                        required
                        value={form.data.study_program_id}
                        error={form.errors.study_program_id}
                        options={[
                            ['', 'Pilih program studi'],
                            ...programs.map((program): [string, string] => [String(program.id), programName(program)]),
                        ]}
                        onChange={(event) => form.setData('study_program_id', event.target.value)}
                    />
                )}
            </div>
            <div>
                <Button type="submit" icon="plus" busy={form.processing} disabled={!role}>
                    Beri peran
                </Button>
            </div>
        </form>
    );
}

function DeactivateDialog({ onClose }: { onClose: () => void }) {
    const { account } = usePage<Props>().props;
    const form = useForm({ reason: '' });

    return (
        <Dialog
            title="Nonaktifkan akun?"
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button variant="bahaya" type="submit" form="nonaktifkan" busy={form.processing}>
                        Nonaktifkan akun
                    </Button>
                </>
            }
        >
            <form
                id="nonaktifkan"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post(`/pengguna/${account.id}/nonaktif`, {
                        preserveScroll: true,
                        onSuccess: onClose,
                        onError: (errors) => {
                            if (!errors.reason && !errors.confirmation) onClose();
                        },
                    });
                }}
            >
                <p>{account.name} tidak bisa masuk sampai akunnya diaktifkan lagi. Datanya tetap tersimpan.</p>
                <Textarea
                    label="Alasan"
                    hint="Minimal 10 karakter. Alasan ini masuk catatan audit."
                    required
                    minLength={10}
                    maxLength={500}
                    value={form.data.reason}
                    error={form.errors.reason}
                    onChange={(event) => form.setData('reason', event.target.value)}
                />
            </form>
        </Dialog>
    );
}
