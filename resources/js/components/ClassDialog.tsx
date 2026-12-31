import { useForm, useHttp, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Button, FieldError, IconButton, Input, Notice, Select } from '@/components/ui';
import { classCode, clock, days, slotTime } from '@/lib/format';
import type { ClassSection, Course, Lecturer, Room, SharedProps, Slot } from '@/types';

export interface Offering {
    study_program_id: number;
    semester: number;
    course: Course;
}

interface ClassDialogProps {
    periodId: number;
    rooms: Room[];
    lecturers: Lecturer[];
    minutesPerCredit: number;
    onClose: () => void;
    /** Kelas yang diubah. Tanpa ini, formulir membuka kelas baru dari `offerings`. */
    section?: ClassSection;
    offerings?: Offering[];
}

interface Check {
    conflicts: string[];
    suggestions: Slot[];
}

const MAX_ITEMS = 4;
const starts = Array.from({ length: (20 * 60 - 7 * 60) / 10 + 1 }, (_, index) => 420 + index * 10);

export function ClassDialog({
    periodId,
    rooms,
    lecturers,
    minutesPerCredit,
    section,
    offerings = [],
    onClose,
}: ClassDialogProps) {
    const { campus } = usePage<SharedProps>().props;
    const form = useForm({
        academic_period_id: periodId,
        offering: offerings.length > 0 ? key(offerings[0]) : '',
        plan: {
            capacity: String(section?.capacity ?? 40),
            lecturers: section?.lecturers.map(({ lecturer_id }) => lecturer_id) ?? ([] as number[]),
            meetings:
                section?.meetings.map(({ day, starts_at, ends_at, room_id }) => ({
                    day,
                    starts_at,
                    ends_at,
                    room_id,
                })) ?? ([] as Slot[]),
        },
    });
    form.transform(({ academic_period_id, offering, plan }) => {
        const chosen = offerings.find((other) => key(other) === offering);

        return section
            ? { plan }
            : {
                  academic_period_id,
                  study_program_id: chosen?.study_program_id,
                  course_id: chosen?.course.id,
                  plan,
              };
    });

    const { plan } = form.data;
    const change = (values: Partial<typeof plan>) => form.setData('plan', { ...plan, ...values });
    const course = section?.course ?? offerings.find((offering) => key(offering) === form.data.offering)?.course;
    const scheduled = course?.delivery === 'kuliah';
    const minutes = (course?.credits ?? 0) * minutesPerCredit;
    const planned = plan.meetings.reduce((sum, slot) => sum + slot.ends_at - slot.starts_at, 0);
    const remaining = minutes - planned > 0 ? minutes - planned : minutes;
    const check = useCheck({
        academic_period_id: periodId,
        class_id: section?.id ?? null,
        capacity: Number(plan.capacity) || 1,
        minutes: Math.min(Math.max(plan.meetings.length === 1 ? minutes : remaining, 30), 840),
        lecturers: plan.lecturers,
        meetings: plan.meetings,
    });
    const errors = form.errors as Record<string, string | undefined>;
    const setSlot = (index: number, values: Partial<Slot>) =>
        change({ meetings: plan.meetings.map((slot, other) => (other === index ? { ...slot, ...values } : slot)) });
    const useSuggestion = (slot: Slot) =>
        change({ meetings: plan.meetings.length <= 1 ? [slot] : [...plan.meetings.slice(0, -1), slot] });
    const free = plan.meetings.length > 0 && check !== null && check.conflicts.length === 0;

    return (
        <Dialog
            drawer
            title={section ? `${section.course.name}, kelas ${section.section}` : 'Buka kelas'}
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button
                        variant="utama"
                        type="submit"
                        form="form-kelas"
                        busy={form.processing}
                        disabled={Boolean(check?.conflicts.length)}
                    >
                        {section ? 'Simpan kelas' : 'Buka kelas'}
                    </Button>
                </>
            }
        >
            <form
                id="form-kelas"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.submit(section ? 'put' : 'post', section ? `/kelas/${section.id}` : '/kelas', {
                        preserveScroll: true,
                        onSuccess: onClose,
                    });
                }}
            >
                {errors.class && <Notice tone="bahaya" title={errors.class} />}
                {section ? (
                    <p className="redup">
                        {classCode(section)}, {section.course.credits} SKS
                    </p>
                ) : (
                    <Select
                        label="Mata kuliah"
                        value={form.data.offering}
                        error={errors.course_id}
                        options={offerings.map((offering) => [
                            key(offering),
                            `Semester ${offering.semester}: ${offering.course.name}, ${offering.course.credits} SKS`,
                        ])}
                        onChange={(event) => form.setData('offering', event.target.value)}
                    />
                )}
                <Input
                    label="Kapasitas"
                    type="number"
                    min={1}
                    max={2000}
                    required
                    value={plan.capacity}
                    error={errors['plan.capacity']}
                    onChange={(event) => change({ capacity: event.target.value })}
                />
                <LecturerFields
                    lecturers={lecturers}
                    chosen={plan.lecturers}
                    error={errors['plan.lecturers']}
                    onChange={(chosen) => change({ lecturers: chosen })}
                />
                {scheduled ? (
                    <fieldset className="tumpukan">
                        <legend>Jadwal mingguan</legend>
                        {plan.meetings.map((slot, index) => (
                            <div className="pertemuan" key={index}>
                                <Select
                                    label="Hari"
                                    value={slot.day}
                                    options={days.map((day, position) => [String(position + 1), day])}
                                    onChange={(event) => setSlot(index, { day: Number(event.target.value) })}
                                />
                                <Select
                                    label="Mulai"
                                    value={slot.starts_at}
                                    options={options(starts, slot.starts_at)}
                                    onChange={(event) => {
                                        const starts_at = Number(event.target.value);
                                        setSlot(index, {
                                            starts_at,
                                            ends_at: Math.min(starts_at + slot.ends_at - slot.starts_at, 1260),
                                        });
                                    }}
                                />
                                <Select
                                    label="Selesai"
                                    value={slot.ends_at}
                                    options={options(
                                        starts
                                            .map((start) => start + 60)
                                            .concat(420 + 50)
                                            .filter((end) => end > slot.starts_at),
                                        slot.ends_at,
                                    )}
                                    onChange={(event) => setSlot(index, { ends_at: Number(event.target.value) })}
                                />
                                <Select
                                    label="Ruang"
                                    value={slot.room_id ?? ''}
                                    options={[
                                        ['', 'Belum ditentukan'],
                                        ...rooms
                                            .filter((room) => room.active || room.id === slot.room_id)
                                            .map((room): [string, string] => [
                                                String(room.id),
                                                `${room.code}, ${room.capacity} orang`,
                                            ]),
                                    ]}
                                    onChange={(event) =>
                                        setSlot(index, { room_id: Number(event.target.value) || null })
                                    }
                                />
                                <IconButton
                                    icon="hapus"
                                    label={`Hapus pertemuan ${days[slot.day - 1]}`}
                                    onClick={() =>
                                        change({ meetings: plan.meetings.filter((_, other) => other !== index) })
                                    }
                                />
                            </div>
                        ))}
                        {planned > 0 && planned !== minutes && (
                            <p className="bantu">
                                Total {planned} menit per minggu. Lazimnya {course?.credits} SKS berarti {minutes}{' '}
                                menit.
                            </p>
                        )}
                        <FieldError
                            message={
                                errors['plan.meetings'] === check?.conflicts.join(' ')
                                    ? undefined
                                    : errors['plan.meetings']
                            }
                        />
                        {check !== null && check.conflicts.length > 0 && (
                            <Notice tone="bahaya" title="Jadwal ini bentrok">
                                {check.conflicts.map((text) => (
                                    <p key={text}>{text}</p>
                                ))}
                            </Notice>
                        )}
                        {free && <Notice tone="sukses" title="Tidak ada bentrok dosen maupun ruang" />}
                        {plan.meetings.length < MAX_ITEMS && (
                            <div>
                                <Button
                                    icon="plus"
                                    onClick={() => {
                                        const start = 480;
                                        change({
                                            meetings: [
                                                ...plan.meetings,
                                                { day: 1, starts_at: start, ends_at: start + remaining, room_id: null },
                                            ],
                                        });
                                    }}
                                >
                                    Tambah pertemuan
                                </Button>
                            </div>
                        )}
                        {check !== null && check.suggestions.length > 0 && !(free && plan.meetings.at(-1)?.room_id) && (
                            <div className="tumpukan t8">
                                <h3>Slot yang kosong</h3>
                                {check.suggestions.map((slot) => (
                                    <button
                                        key={`${slot.day}-${slot.starts_at}`}
                                        type="button"
                                        className="chip antara"
                                        onClick={() => useSuggestion(slot)}
                                    >
                                        <span>
                                            {slotTime(slot)}, {rooms.find(({ id }) => id === slot.room_id)?.code}
                                        </span>
                                        <b>Pakai slot</b>
                                    </button>
                                ))}
                            </div>
                        )}
                        <p className="bantu">Jam memakai {campus?.timezone ?? 'WIB'}.</p>
                    </fieldset>
                ) : (
                    <Notice title="Tanpa jadwal mingguan">
                        Mata kuliah ini berbentuk bimbingan atau kegiatan lapangan, jadi cukup menentukan dosennya.
                    </Notice>
                )}
            </form>
        </Dialog>
    );
}

const key = (offering: Offering) => `${offering.study_program_id}-${offering.course.id}`;

const options = (values: number[], current: number): [string, string][] =>
    [...new Set([...values, current])].sort((a, b) => a - b).map((value) => [String(value), clock(value)]);

interface LecturerFieldsProps {
    lecturers: Lecturer[];
    chosen: number[];
    error?: string;
    onChange: (chosen: number[]) => void;
}

/** Selalu menyediakan satu baris kosong untuk menambah dosen tim. */
function LecturerFields({ lecturers, chosen, error, onChange }: LecturerFieldsProps) {
    const rows = chosen.length < MAX_ITEMS ? [...chosen, null] : chosen;

    return (
        <fieldset className="tumpukan t8">
            <legend>Dosen</legend>
            {rows.map((id, index) => (
                <Select
                    key={index}
                    label={index === 0 ? 'Koordinator' : `Dosen tim ${index}`}
                    value={id ?? ''}
                    error={index === 0 ? error : undefined}
                    options={[
                        ['', index === 0 ? 'Belum ditentukan' : 'Tidak ada'],
                        ...lecturers
                            .filter((lecturer) => lecturer.id === id || !chosen.includes(lecturer.id))
                            .map((lecturer): [string, string] => [String(lecturer.id), lecturer.name]),
                    ]}
                    onChange={(event) => {
                        const next: (number | null)[] = [...rows];
                        next[index] = Number(event.target.value) || null;
                        onChange(next.filter((value) => value !== null));
                    }}
                />
            ))}
        </fieldset>
    );
}

type Draft = {
    academic_period_id: number;
    class_id: number | null;
    capacity: number;
    minutes: number;
    lecturers: number[];
    meetings: Slot[];
};

/** Menanyakan bentrok dan slot kosong ke server, sesaat setelah isian berhenti berubah. */
function useCheck(draft: Draft): Check | null {
    const http = useHttp<Draft, Check>(draft);
    const [result, setResult] = useState<Check | null>(null);
    const body = JSON.stringify(draft);
    const latest = useRef(body);
    latest.current = body;

    useEffect(() => {
        const timer = setTimeout(() => {
            http.transform(() => JSON.parse(body) as Draft);
            http.post('/kelas/periksa')
                .then((check) => latest.current === body && setResult(check))
                // Pemeriksaan ini hanya bantuan. Saat disimpan, server memeriksa ulang...
                .catch(() => undefined);
        }, 250);

        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [body]);

    return result;
}
