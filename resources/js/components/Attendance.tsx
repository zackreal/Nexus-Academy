import type { KeyboardEvent } from 'react';
import { Badge } from '@/components/ui';
import { markNames, marks, type AttendanceSummary, type Mark } from '@/lib/attendance';

export function MarkBadge({ mark }: { mark: Mark | null }) {
    return mark ? <Badge tone={marks[mark][2]}>{marks[mark][1]}</Badge> : <Badge>Belum tercatat</Badge>;
}

export function StandingBadge({ summary }: { summary: AttendanceSummary }) {
    if (summary.percent === null) return <Badge>Belum ada catatan</Badge>;
    if (summary.standing === 'kurang') return <Badge tone="bahaya">Di bawah batas</Badge>;
    if (summary.standing === 'mendekati') return <Badge tone="awas">Hampir di batas</Badge>;

    return <Badge tone="sukses">Aman</Badge>;
}

interface MarkInputProps {
    label: string;
    value: Mark | undefined;
    onChange: (mark: Mark) => void;
}

/** Pilihan satu huruf per status. Panah kiri dan kanan mengganti pilihan, Tab pindah ke mahasiswa berikutnya. */
export function MarkInput({ label, value, onChange }: MarkInputProps) {
    const move = (event: KeyboardEvent<HTMLDivElement>) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (!step) return;

        event.preventDefault();
        const next = value
            ? (markNames.indexOf(value) + step + markNames.length) % markNames.length
            : step > 0
              ? 0
              : markNames.length - 1;
        onChange(markNames[next]);
        event.currentTarget.querySelectorAll('button')[next].focus();
    };

    return (
        <div className="hadir" role="radiogroup" aria-label={label} onKeyDown={move}>
            {markNames.map((name, index) => (
                <button
                    key={name}
                    type="button"
                    role="radio"
                    className={marks[name][0]}
                    aria-checked={value === name}
                    aria-label={marks[name][1]}
                    title={marks[name][1]}
                    tabIndex={value === name || (!value && index === 0) ? 0 : -1}
                    onClick={() => onChange(name)}
                >
                    {marks[name][0]}
                </button>
            ))}
        </div>
    );
}

/** Satu kotak per pertemuan: huruf bila sudah tercatat, nomor bila belum berlangsung, tanda hubung bila belum menjadi peserta. */
export function Strip({ values, planned }: { values: (Mark | null)[]; planned: number }) {
    const cells = Array.from({ length: Math.max(planned, values.length) }, (_, index) => values[index]);
    const spoken = values.map(
        (mark, index) => `Pertemuan ${index + 1} ${mark ? marks[mark][1].toLowerCase() : 'belum tercatat'}`,
    );

    return (
        <div className="pert" role="img" aria-label={spoken.join(', ') || 'Belum ada pertemuan'}>
            {cells.map((mark, index) => (
                <span
                    key={index}
                    className={mark ? marks[mark][0] : undefined}
                    title={`Pertemuan ${index + 1}: ${mark ? marks[mark][1] : index < values.length ? 'belum tercatat' : 'belum berlangsung'}`}
                >
                    {mark ? marks[mark][0] : index < values.length ? '-' : index + 1}
                </span>
            ))}
        </div>
    );
}
