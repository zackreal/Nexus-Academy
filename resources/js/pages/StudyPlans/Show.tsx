import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ClassSummary } from '@/components/ClassSummary';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { PeriodSelect } from '@/components/PeriodSelect';
import { PlanBadge } from '@/components/PlanBadge';
import { PlanHistory } from '@/components/PlanHistory';
import { Tabs } from '@/components/Tabs';
import { Badge, Button, Card, Empty, IconButton, Meter, Notice, PageHeader, StatusBadge } from '@/components/ui';
import { Week } from '@/components/Week';
import AppLayout from '@/layouts/AppLayout';
import { classCode, courseKinds, date, gpa, lecturerNames, meetingTimes, periodName } from '@/lib/format';
import type {
    AcademicPeriod,
    ClassSection,
    CourseKind,
    CreditLimit,
    PlanEvent,
    SharedProps,
    StudentStatus,
    StudyPlan,
} from '@/types';

interface Props extends SharedProps {
    period: AcademicPeriod;
    periods: AcademicPeriod[];
    windowOpen: boolean;
    upcoming: boolean;
    plan: StudyPlan | null;
    chosen: number[];
    /** Kelas cadangan, paling banyak satu untuk setiap mata kuliah yang dipilih. */
    backups: number[];
    held: { class_section_id: number; status: 'dipesan' | 'terdaftar' }[];
    events: PlanEvent[];
    classes: ClassSection[];
    seats: Record<number, number>;
    /** Alasan per mata kuliah, misalnya prasyarat yang belum lulus. */
    obstacles: Record<number, string>;
    details: Record<number, { semester: number; kind: CourseKind }>;
    limit: CreditLimit;
    feeRequired: boolean;
    feeTerm: string;
    fee: 'lunas' | 'keringanan' | null;
    advisor: string | null;
    studentStatus: StudentStatus;
    errors: Record<string, string>;
}

/** Hasil terakhir saat mengajukan, satu baris untuk setiap kelas yang baru dicoba. */
interface Outcome {
    course: string;
    section: string;
    instead_of: string | null;
    secured: boolean;
}

const total = (classes: ClassSection[]) => classes.reduce((sum, { course }) => sum + course.credits, 0);

const clashes = (a: ClassSection, b: ClassSection) =>
    a.meetings.some((x) =>
        b.meetings.some((y) => x.day === y.day && x.starts_at < y.ends_at && y.starts_at < x.ends_at),
    );

export default function StudyPlansShow() {
    const props = usePage<Props>().props;
    const { period, periods, windowOpen, plan, events, errors, studentStatus } = props;
    const status = plan?.status ?? 'belum';
    const editable = windowOpen && studentStatus === 'aktif' && status !== 'diajukan' && status !== 'disetujui';
    const message = errors.revision ?? errors.plan;

    return (
        <>
            <Head title="KRS" />
            <PageHeader
                title="KRS"
                note={windowNote(props)}
                action={
                    <PeriodSelect
                        periods={periods}
                        value={period.id}
                        onChange={(periode) => router.get('/krs', { periode }, { replace: true })}
                    />
                }
            />
            <div className="tumpukan">
                {message && (
                    <Notice
                        tone="bahaya"
                        title={message}
                        action={
                            errors.revision && (
                                <Button small onClick={() => router.reload()}>
                                    Muat versi terbaru
                                </Button>
                            )
                        }
                    />
                )}
                <Outcomes />
                {studentStatus !== 'aktif' && (
                    <Notice tone="awas" title="KRS hanya bisa diisi mahasiswa berstatus aktif">
                        Status Anda sekarang: <StatusBadge status={studentStatus} />
                    </Notice>
                )}
                {editable ? <Editor /> : <Summary status={status} />}
                {events.length > 0 && (
                    <Card title="Riwayat KRS">
                        <PlanHistory events={events} />
                    </Card>
                )}
            </div>
        </>
    );
}

StudyPlansShow.layout = AppLayout;

function windowNote({ period, windowOpen, upcoming }: Props) {
    if (windowOpen) return `${periodName(period)}. Ajukan paling lambat ${date(period.study_plan_ends_on)}.`;
    if (upcoming) return `${periodName(period)}. KRS dibuka ${date(period.study_plan_starts_on)}.`;

    return `${periodName(period)}. KRS ditutup ${date(period.study_plan_ends_on)}.`;
}

function Outcomes() {
    const { flash } = usePage();
    const outcomes = Array.isArray(flash.outcomes) ? (flash.outcomes as Outcome[]) : [];
    const missed = outcomes.filter(({ secured }) => !secured).length;

    if (outcomes.length === 0) return null;

    return (
        <Card
            title={
                missed > 0 ? `${outcomes.length - missed} dari ${outcomes.length} kelas didapat` : 'Semua kelas didapat'
            }
            note={
                missed > 0
                    ? 'KRS belum diajukan. Ganti atau hapus kelas yang penuh, lalu ajukan lagi.'
                    : 'KRS sudah diteruskan ke Dosen PA.'
            }
        >
            <ul className="daftar">
                {outcomes.map(({ course, section, instead_of, secured }) => (
                    <li key={course}>
                        <div className="isi">
                            <b>{course}</b>
                            <small>
                                Kelas {section}
                                {instead_of && `, cadangan karena kelas ${instead_of} penuh`}
                            </small>
                        </div>
                        <Badge tone={secured ? 'sukses' : 'bahaya'}>{secured ? 'Didapat' : 'Penuh'}</Badge>
                    </li>
                ))}
            </ul>
        </Card>
    );
}

type Shown = 'semester' | 'bisa' | 'semua';

function Editor() {
    const props = usePage<Props>().props;
    const { period, plan, chosen, backups, held, classes, seats, obstacles, details, limit } = props;
    const { feeRequired, feeTerm, fee } = props;
    const [shown, setShown] = useState<Shown>('semester');
    const [text, setText] = useState('');
    const [saving, setSaving] = useState<number | null>(null);
    const [panel, setPanel] = useState<'ringkasan' | 'ajukan' | null>(null);
    const [releasing, setReleasing] = useState<{ section: ClassSection; next: number[]; spares: number[] } | null>(
        null,
    );
    const picked = classes.filter(({ id }) => chosen.includes(id));
    const credits = total(picked);
    const unpaid = feeRequired && !fee;

    const owned = (id: number) => held.some((row) => row.class_section_id === id);
    const reserved = held.filter(({ status }) => status === 'dipesan').map((row) => row.class_section_id);

    const save = (next: number[], id: number, spares = backups) => {
        setSaving(id);
        router.put(
            `/krs/${period.id}`,
            { revision: plan?.revision ?? 0, classes: next, backups: spares },
            {
                preserveScroll: true,
                preserveState: true,
                // Pesan galat ada di atas halaman, sedangkan tombol yang ditekan bisa jauh di bawah.
                onError: () => window.scrollTo({ top: 0 }),
                onFinish: () => setSaving(null),
            },
        );
    };
    const courseOf = (id: number) => classes.find((section) => section.id === id)?.course_id;
    /** Kursi yang sudah didapat bisa langsung diambil mahasiswa lain, jadi melepasnya perlu dipastikan. */
    const change = (section: ClassSection, next: number[], spares: number[]) => {
        const losing = reserved.find((id) => !next.includes(id));
        const lost = classes.find(({ id }) => id === losing);

        if (lost) setReleasing({ section: lost, next, spares });
        else save(next, section.id, spares);
    };
    const remove = (section: ClassSection) =>
        change(
            section,
            chosen.filter((id) => id !== section.id),
            backups.filter((id) => courseOf(id) !== section.course_id),
        );
    const pick = (section: ClassSection) =>
        change(
            section,
            [...picked.filter(({ course_id }) => course_id !== section.course_id).map(({ id }) => id), section.id],
            backups.filter((id) => id !== section.id),
        );
    const toggleBackup = (section: ClassSection) =>
        save(
            chosen,
            section.id,
            backups.includes(section.id)
                ? backups.filter((id) => id !== section.id)
                : [...backups.filter((id) => courseOf(id) !== section.course_id), section.id],
        );
    /** Kursi yang sudah dipegang tetap bisa dipilih walau kelasnya penuh. */
    const left = (section: ClassSection) => {
        const free = section.capacity - (seats[section.id] ?? 0);

        return owned(section.id) ? Math.max(1, free) : free;
    };
    const reason = (section: ClassSection) => {
        const others = picked.filter(({ course_id }) => course_id !== section.course_id);
        const clash = others.find((other) => clashes(other, section));
        const after = total(others) + section.course.credits;

        if (obstacles[section.course_id]) return obstacles[section.course_id];
        if (left(section) <= 0) return 'Kursi sudah penuh.';
        if (clash) return `Bentrok dengan ${clash.course.name}.`;
        if (after > limit.credits) return `Menjadi ${after} SKS, melewati batas ${limit.credits} SKS.`;

        return null;
    };

    const query = text.trim().toLowerCase();
    const visible = classes.filter((section) => {
        if (query) {
            return `${section.course.name} ${classCode(section)} ${lecturerNames(section)}`
                .toLowerCase()
                .includes(query);
        }
        if (chosen.includes(section.id)) return true;
        if (shown === 'semester') return details[section.course_id].semester === limit.semester;
        if (shown === 'bisa') return !reason(section);

        return true;
    });
    const groups = [...new Set(visible.map(({ course_id }) => course_id))]
        .map((id) => visible.filter(({ course_id }) => course_id === id))
        .sort(
            ([a], [b]) =>
                details[a.course_id].semester - details[b.course_id].semester ||
                a.course.code.localeCompare(b.course.code),
        );

    const summary = (
        <PlanSummary credits={credits} limit={limit} classes={picked} busy={saving !== null} onRemove={remove} />
    );
    const waiting = reserved.length > 0 ? picked.filter(({ id }) => !owned(id)) : [];
    const review = (
        <Button variant="utama" disabled={picked.length === 0 || saving !== null} onClick={() => setPanel('ajukan')}>
            Tinjau KRS
        </Button>
    );

    return (
        <>
            {plan?.status === 'dikembalikan' && (
                <Notice tone="awas" title="Catatan Dosen PA">
                    {props.events.find(({ action }) => action === 'kembalikan')?.note}
                </Notice>
            )}
            {plan?.approved_at && (
                <Notice
                    title="Anda sedang mengubah KRS yang sudah disetujui"
                    action={
                        <Button
                            small
                            onClick={() => router.delete(`/krs/${period.id}/perubahan`, { preserveScroll: true })}
                        >
                            Batalkan perubahan
                        </Button>
                    }
                >
                    Versi yang disetujui dan kursinya tetap berlaku sampai perubahan ini disetujui Dosen PA.
                </Notice>
            )}
            {reserved.length > 0 && (
                <Notice tone="awas" title={`${reserved.length} kursi sudah Anda pegang, tetapi KRS belum diajukan`}>
                    {waiting.length > 0
                        ? `Belum dapat kursi: ${waiting.map(({ course, section }) => `${course.name} kelas ${section}`).join(', ')}. Ganti atau hapus, lalu tinjau dan ajukan lagi`
                        : 'Tinjau dan ajukan KRS supaya diperiksa Dosen PA'}{' '}
                    paling lambat {date(period.study_plan_ends_on)}.
                </Notice>
            )}
            {unpaid && (
                <Notice tone="awas" title={`${feeTerm} semester ini belum tercatat lunas`}>
                    Anda tetap bisa memilih kelas. KRS baru bisa diajukan setelah pembayaran atau keringanannya
                    tercatat.
                </Notice>
            )}
            <div className="krs">
                <Card flush>
                    <div className="saring">
                        <div className="cari">
                            <Icon name="cari" size={18} />
                            <input
                                type="search"
                                aria-label="Cari mata kuliah atau dosen"
                                placeholder="Cari mata kuliah"
                                value={text}
                                onChange={(event) => setText(event.target.value)}
                            />
                        </div>
                        <Tabs
                            label="Saring kelas"
                            value={shown}
                            onChange={setShown}
                            options={[
                                ['semester', `Semester ${limit.semester}`],
                                ['bisa', 'Bisa diambil'],
                                ['semua', 'Semua'],
                            ]}
                        />
                    </div>
                    {groups.length === 0 ? (
                        <Empty title="Tidak ada kelas yang cocok">Coba kata lain, atau tampilkan semua kelas.</Empty>
                    ) : (
                        groups.map((sections) => {
                            const { course } = sections[0];
                            const { semester, kind } = details[course.id];

                            return (
                                <section className="mk-g" key={course.id}>
                                    <div className="mk-h">
                                        <h2>{course.name}</h2>
                                        <span>
                                            {course.code}, {course.credits} SKS, {courseKinds[kind].toLowerCase()},
                                            semester {semester}
                                        </span>
                                    </div>
                                    {obstacles[course.id] && <Reason text={obstacles[course.id]} />}
                                    {sections.map((section) => (
                                        <ClassRow
                                            key={section.id}
                                            section={section}
                                            left={left(section)}
                                            picked={chosen.includes(section.id)}
                                            owned={owned(section.id)}
                                            backup={backups.includes(section.id)}
                                            canBackup={picked.some(
                                                (other) => other.course_id === course.id && !owned(other.id),
                                            )}
                                            replaces={picked.some(({ course_id }) => course_id === course.id)}
                                            reason={reason(section)}
                                            blockedCourse={Boolean(obstacles[course.id])}
                                            busy={saving === section.id}
                                            locked={saving !== null}
                                            onRemove={() => remove(section)}
                                            onPick={() => pick(section)}
                                            onBackup={() => toggleBackup(section)}
                                        />
                                    ))}
                                </section>
                            );
                        })
                    )}
                </Card>
                <aside className="krs-p" aria-label="Ringkasan KRS">
                    {summary}
                    {review}
                </aside>
            </div>
            <div className="lengket">
                <button type="button" onClick={() => setPanel('ringkasan')}>
                    <b>
                        {credits} dari {limit.credits} SKS
                    </b>{' '}
                    <span className="redup">{picked.length} kelas</span>
                    <Meter value={credits} max={limit.credits} label="SKS dipilih" />
                </button>
                {review}
            </div>
            {panel === 'ringkasan' && (
                <Dialog title="Ringkasan KRS" onClose={() => setPanel(null)}>
                    {summary}
                </Dialog>
            )}
            {releasing && (
                <Dialog
                    title={`Lepas kursi ${releasing.section.course.name}?`}
                    onClose={() => setReleasing(null)}
                    footer={
                        <>
                            <Button onClick={() => setReleasing(null)}>Batal</Button>
                            <Button
                                variant="bahaya"
                                onClick={() => {
                                    save(releasing.next, releasing.section.id, releasing.spares);
                                    setReleasing(null);
                                }}
                            >
                                Lepas kursi
                            </Button>
                        </>
                    }
                >
                    <p>
                        Kursi Anda di kelas {releasing.section.section} bisa langsung diambil mahasiswa lain. Kelas
                        penggantinya belum punya kursi sampai KRS diajukan.
                    </p>
                </Dialog>
            )}
            {panel === 'ajukan' && (
                <SubmitDialog classes={picked} credits={credits} unpaid={unpaid} onClose={() => setPanel(null)} />
            )}
        </>
    );
}

function Reason({ text }: { text: string }) {
    return (
        <p className="alasan">
            <Icon name="info" size={16} />
            <span>{text}</span>
        </p>
    );
}

interface ClassRowProps {
    section: ClassSection;
    left: number;
    picked: boolean;
    /** Kursinya sudah dipegang mahasiswa ini. */
    owned: boolean;
    backup: boolean;
    /** Kelas lain dari mata kuliah ini sudah dipilih tetapi belum punya kursi. */
    canBackup: boolean;
    /** Kelas lain dari mata kuliah yang sama sudah dipilih, jadi memilih ini berarti pindah kelas. */
    replaces: boolean;
    reason: string | null;
    blockedCourse: boolean;
    busy: boolean;
    locked: boolean;
    onPick: () => void;
    onRemove: () => void;
    onBackup: () => void;
}

function ClassRow({
    section,
    left,
    picked,
    owned,
    backup,
    canBackup,
    replaces,
    reason,
    blockedCourse,
    busy,
    locked,
    ...on
}: ClassRowProps) {
    const name = `${section.course.name} kelas ${section.section}`;
    const room = section.meetings[0]?.room;

    return (
        <div className={picked ? 'kls ya' : 'kls'}>
            <span className="hrf">
                <span className="sr">Kelas </span>
                {section.section}
            </span>
            <div>
                <b>{meetingTimes(section)}</b>
                <small>
                    {lecturerNames(section)}
                    {room && `, ${room.code}`}
                </small>
            </div>
            <div className="kursi">
                {owned
                    ? 'Kursi sudah Anda pegang'
                    : left <= 0
                      ? 'Kursi habis'
                      : `Sisa ${left} dari ${section.capacity} kursi`}
                <Meter
                    value={section.capacity - left}
                    max={section.capacity}
                    label="Kursi terisi"
                    tone={left <= 0 ? 'bahaya' : left <= 5 ? 'awas' : undefined}
                />
            </div>
            {picked ? (
                <Button small busy={busy} disabled={locked} onClick={on.onRemove} aria-label={`Hapus ${name}`}>
                    Hapus
                </Button>
            ) : (
                <div className="kls-a">
                    <Button
                        small
                        busy={busy}
                        disabled={locked || reason !== null}
                        onClick={on.onPick}
                        aria-label={replaces ? `Pindah ke ${name}` : `Pilih ${name}`}
                    >
                        {replaces ? 'Pindah' : 'Pilih'}
                    </Button>
                    {(backup || (canBackup && reason === null)) && (
                        <Button
                            small
                            variant="polos"
                            icon={backup ? 'cek' : undefined}
                            aria-pressed={backup}
                            aria-label={`Cadangan: ${name}`}
                            disabled={locked}
                            onClick={on.onBackup}
                        >
                            Cadangan
                        </Button>
                    )}
                </div>
            )}
            {!picked && reason && !blockedCourse && <Reason text={reason} />}
        </div>
    );
}

interface PlanSummaryProps {
    credits: number;
    limit: CreditLimit;
    classes: ClassSection[];
    busy: boolean;
    onRemove: (section: ClassSection) => void;
}

function PlanSummary({ credits, limit, classes, busy, onRemove }: PlanSummaryProps) {
    return (
        <div className="card">
            <p className="angka">
                {credits}
                <small>dari {limit.credits} SKS</small>
            </p>
            <div className="sela-m">
                <Meter value={credits} max={limit.credits} label="SKS dipilih" />
            </div>
            <p className="bantu">
                {limit.gpa === null
                    ? 'Batas nasional untuk semester ini.'
                    : `Batas dari IPS ${gpa(limit.gpa)} pada ${limit.period}.`}
            </p>
            {classes.length === 0 ? (
                <p className="redup sela-m">Belum ada kelas. Pilih dari daftar.</p>
            ) : (
                <ul className="krs-r">
                    {classes.map((section) => (
                        <li key={section.id}>
                            <span>
                                <b>{section.course.name}</b>{' '}
                                <span className="redup">
                                    {section.section}, {section.course.credits} SKS
                                </span>
                            </span>
                            <IconButton
                                icon="tutup"
                                label={`Hapus ${section.course.name}`}
                                disabled={busy}
                                onClick={() => onRemove(section)}
                            />
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

interface SubmitDialogProps {
    classes: ClassSection[];
    credits: number;
    unpaid: boolean;
    onClose: () => void;
}

function SubmitDialog({ classes, credits, unpaid, onClose }: SubmitDialogProps) {
    const { period, plan, advisor, feeTerm, classes: offered, backups } = usePage<Props>().props;
    const [busy, setBusy] = useState(false);
    const submit = () =>
        router.post(
            `/krs/${period.id}/pengajuan`,
            { revision: plan?.revision ?? 0 },
            { onStart: () => setBusy(true), onFinish: () => setBusy(false), onSuccess: onClose, onError: onClose },
        );

    return (
        <Dialog
            title="Ajukan KRS?"
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Kembali memilih</Button>
                    <Button variant="utama" busy={busy} disabled={unpaid || !advisor} onClick={submit}>
                        Ajukan {credits} SKS
                    </Button>
                </>
            }
        >
            <div className="tumpukan">
                {unpaid && (
                    <Notice tone="awas" title={`${feeTerm} belum tercatat lunas, jadi KRS belum bisa diajukan.`} />
                )}
                {!advisor && (
                    <Notice tone="awas" title="Dosen PA Anda belum ditetapkan. Hubungi operator program studi." />
                )}
                <ul className="krs-r">
                    {classes.map((section) => (
                        <li key={section.id}>
                            <span>
                                <b>
                                    {section.course.name}, kelas {section.section}
                                </b>
                                <small className="redup blok-k">{meetingTimes(section)}</small>
                                {offered
                                    .filter(
                                        ({ id, course_id }) => backups.includes(id) && course_id === section.course_id,
                                    )
                                    .map((backup) => (
                                        <small className="redup blok-k" key={backup.id}>
                                            Cadangan bila penuh: kelas {backup.section}, {meetingTimes(backup)}
                                        </small>
                                    ))}
                            </span>
                            <span className="tak-putus">{section.course.credits} SKS</span>
                        </li>
                    ))}
                </ul>
                <p>
                    Kursi langsung dipesan saat diajukan. Kalau ada kelas yang penuh, kursi kelas lainnya tetap Anda
                    dapat. Setelah semuanya dapat, {advisor ?? 'Dosen PA'} memeriksa KRS ini.
                </p>
            </div>
        </Dialog>
    );
}

function Summary({ status }: { status: StudyPlan['status'] | 'belum' }) {
    const { period, plan, windowOpen, chosen, classes, limit, advisor, held } = usePage<Props>().props;
    const [selected, setSelected] = useState<ClassSection | null>(null);
    const [withdrawing, setWithdrawing] = useState(false);
    // Setelah KRS ditutup, yang berlaku adalah versi yang disetujui, bukan draf perubahannya.
    const official = held.filter((row) => row.status === 'terdaftar').map(({ class_section_id }) => class_section_id);
    const showOfficial = !windowOpen && status !== 'diajukan' && official.length > 0;
    const ids = showOfficial ? official : chosen;
    const picked = classes.filter(({ id }) => ids.includes(id));

    if (picked.length === 0) {
        return (
            <Card>
                <Empty icon="setuju" title="Tidak ada KRS di periode ini">
                    Pilih periode lain untuk melihat KRS yang pernah Anda isi.
                </Empty>
            </Card>
        );
    }

    return (
        <>
            {status === 'diajukan' && (
                <Notice
                    title={`Menunggu ${advisor ?? 'Dosen PA'}`}
                    action={
                        windowOpen && (
                            <Button small onClick={() => setWithdrawing(true)}>
                                Tarik pengajuan
                            </Button>
                        )
                    }
                >
                    Kursi Anda sudah dipesan. Keputusannya akan muncul di halaman ini.
                </Notice>
            )}
            <Card
                title={`${picked.length} kelas, ${total(picked)} SKS`}
                note={`Batas ${limit.credits} SKS`}
                action={
                    <div className="baris">
                        <PlanBadge status={showOfficial ? 'disetujui' : status} />
                        {status === 'disetujui' && windowOpen && (
                            <Button small icon="ubah" onClick={() => router.post(`/krs/${period.id}/perubahan`)}>
                                Ubah KRS
                            </Button>
                        )}
                    </div>
                }
            >
                <Week classes={picked} detail={(_, { room }) => room?.code ?? 'Ruang menyusul'} onOpen={setSelected} />
                <ul className="daftar sela-m">
                    {picked.map((section) => (
                        <li key={section.id}>
                            <div className="isi">
                                <b>{section.course.name}</b>
                                <small>
                                    {classCode(section)}, {section.course.credits} SKS. {meetingTimes(section)}
                                </small>
                            </div>
                            {section.course.delivery === 'bimbingan' && <Badge>Bimbingan</Badge>}
                        </li>
                    ))}
                </ul>
            </Card>
            {selected && <ClassSummary section={selected} onClose={() => setSelected(null)} />}
            {withdrawing && (
                <Dialog
                    title="Tarik pengajuan KRS?"
                    onClose={() => setWithdrawing(false)}
                    footer={
                        <>
                            <Button onClick={() => setWithdrawing(false)}>Batal</Button>
                            <Button
                                variant="bahaya"
                                onClick={() =>
                                    router.delete(`/krs/${period.id}/pengajuan`, {
                                        data: { revision: plan?.revision ?? 0 },
                                        onFinish: () => setWithdrawing(false),
                                    })
                                }
                            >
                                Tarik pengajuan
                            </Button>
                        </>
                    }
                >
                    <p>
                        KRS kembali menjadi draf dan kursi yang baru dipesan dilepas, jadi mahasiswa lain bisa
                        mengambilnya.
                    </p>
                </Dialog>
            )}
        </>
    );
}
