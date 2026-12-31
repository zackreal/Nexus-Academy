import { Dialog } from '@/components/Dialog';
import { classCode, lecturerNames, slotTime } from '@/lib/format';
import type { ClassSection } from '@/types';

export function ClassSummary({ section, onClose }: { section: ClassSection; onClose: () => void }) {
    return (
        <Dialog title={`${section.course.name}, kelas ${section.section}`} onClose={onClose}>
            <dl className="dl">
                <dt>Kode</dt>
                <dd>{classCode(section)}</dd>
                <dt>Beban</dt>
                <dd>{section.course.credits} SKS</dd>
                <dt>Dosen</dt>
                <dd>{lecturerNames(section)}</dd>
                {section.meetings.map((meeting, index) => (
                    <div className="dl-baris" key={meeting.id}>
                        <dt>{index === 0 ? 'Jadwal' : <span className="sr">Jadwal berikutnya</span>}</dt>
                        <dd>
                            {slotTime(meeting)}, {meeting.room?.code ?? 'belum ada ruang'}
                        </dd>
                    </div>
                ))}
                <dt>Kapasitas</dt>
                <dd>{section.capacity} orang</dd>
            </dl>
        </Dialog>
    );
}
