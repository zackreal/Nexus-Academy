import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Badge, Button, Card, Empty, Input, PageHeader, Select, Switch } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { number } from '@/lib/format';
import type { Room, SharedProps } from '@/types';

interface Props extends SharedProps {
    rooms: Room[];
    canManage: boolean;
}

const kinds: Record<Room['kind'], string> = { kelas: 'Ruang kelas', laboratorium: 'Laboratorium' };

export default function RoomsIndex() {
    const { rooms, canManage } = usePage<Props>().props;
    const [editing, setEditing] = useState<Room | 'baru' | null>(null);
    const seats = rooms.filter((room) => room.active).reduce((sum, room) => sum + room.capacity, 0);

    return (
        <>
            <Head title="Ruang" />
            <PageHeader
                title="Ruang"
                note={`${number(rooms.length)} ruang dengan ${number(seats)} kursi yang bisa dijadwalkan.`}
                action={
                    canManage && (
                        <Button variant="utama" icon="plus" onClick={() => setEditing('baru')}>
                            Tambah ruang
                        </Button>
                    )
                }
            />
            <Card>
                {rooms.length === 0 ? (
                    <Empty icon="ruang" title="Belum ada ruang">
                        Tambahkan ruang supaya kelas bisa diberi tempat.
                    </Empty>
                ) : (
                    <ul className="daftar">
                        {rooms.map((room) => (
                            <li key={room.id}>
                                <div className="isi">
                                    <b>
                                        <Link className="tautan-baris" href={`/jadwal?tampil=ruang&ruang=${room.id}`}>
                                            {room.code}
                                        </Link>
                                    </b>
                                    <small>
                                        {kinds[room.kind]}, {room.capacity} orang
                                    </small>
                                </div>
                                {!room.active && <Badge tone="awas">Tidak dipakai</Badge>}
                                {canManage && (
                                    <Button small onClick={() => setEditing(room)} aria-label={`Ubah ${room.code}`}>
                                        Ubah
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </Card>
            {editing && <RoomDialog room={editing === 'baru' ? null : editing} onClose={() => setEditing(null)} />}
        </>
    );
}

RoomsIndex.layout = AppLayout;

function RoomDialog({ room, onClose }: { room: Room | null; onClose: () => void }) {
    const form = useForm({
        code: room?.code ?? '',
        kind: room?.kind ?? ('kelas' as Room['kind']),
        capacity: String(room?.capacity ?? ''),
        active: room?.active ?? true,
    });

    return (
        <Dialog
            title={room ? `Ubah ${room.code}` : 'Tambah ruang'}
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button variant="utama" type="submit" form="form-ruang" busy={form.processing}>
                        Simpan ruang
                    </Button>
                </>
            }
        >
            <form
                id="form-ruang"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.submit(room ? 'put' : 'post', room ? `/ruang/${room.id}` : '/ruang', {
                        preserveScroll: true,
                        onSuccess: onClose,
                    });
                }}
            >
                <Input
                    label="Kode ruang"
                    hint="Kode yang tertulis di pintu, misalnya R.301."
                    required
                    maxLength={30}
                    value={form.data.code}
                    error={form.errors.code}
                    onChange={(event) => form.setData('code', event.target.value)}
                />
                <div className="grid2">
                    <Select
                        label="Jenis"
                        value={form.data.kind}
                        error={form.errors.kind}
                        options={Object.entries(kinds)}
                        onChange={(event) => form.setData('kind', event.target.value as Room['kind'])}
                    />
                    <Input
                        label="Kapasitas"
                        type="number"
                        min={1}
                        max={2000}
                        required
                        value={form.data.capacity}
                        error={form.errors.capacity}
                        onChange={(event) => form.setData('capacity', event.target.value)}
                    />
                </div>
                {room && (
                    <Switch
                        label="Bisa dijadwalkan"
                        hint="Matikan saat ruang direnovasi. Kelas yang memakainya akan ditandai perlu ruang lain."
                        checked={form.data.active}
                        onChange={(active) => form.setData('active', active)}
                    />
                )}
            </form>
        </Dialog>
    );
}
