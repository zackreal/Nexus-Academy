import { usePage } from '@inertiajs/react';
import { Icon, type IconName } from '@/components/Icon';
import { dateTime } from '@/lib/format';
import type { PlanEvent, SharedProps } from '@/types';

const actions: Record<PlanEvent['action'], [string, IconName]> = {
    ajukan: ['Diajukan', 'kanan'],
    tarik: ['Pengajuan ditarik', 'balik'],
    setujui: ['Disetujui', 'cek'],
    kembalikan: ['Dikembalikan', 'balik'],
    ubah: ['Mulai diubah', 'ubah'],
    batal_ubah: ['Perubahan dibatalkan', 'tutup'],
};

export function PlanHistory({ events }: { events: PlanEvent[] }) {
    const { campus } = usePage<SharedProps>().props;

    if (events.length === 0) return <p className="redup">Belum ada pengajuan.</p>;

    return (
        <ol className="tahap">
            {events.map((event) => {
                const [text, icon] = actions[event.action];

                return (
                    <li key={event.id}>
                        <i>
                            <Icon name={icon} size={16} />
                        </i>
                        <div>
                            <b>{text}</b>
                            <p>
                                {event.actor_name}, {dateTime(event.created_at, campus?.timezone)}
                            </p>
                            <p>
                                {event.credits} SKS: {event.classes.join(', ')}
                            </p>
                            {event.note && <p className="catatan">{event.note}</p>}
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}
