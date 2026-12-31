import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CurriculumCourse } from '@/types';

interface CurriculumMapProps {
    courses: CurriculumCourse[];
    prerequisites: Record<number, number[]>;
    semesters: number;
    onOpen: (row: CurriculumCourse) => void;
}

interface Line {
    from: number;
    to: number;
    path: string;
}

/** Peta mata kuliah per semester, dengan garis dari setiap prasyarat ke mata kuliah lanjutannya. */
export function CurriculumMap({ courses, prerequisites, semesters, onOpen }: CurriculumMapProps) {
    const ref = useRef<HTMLDivElement>(null);
    const [lines, setLines] = useState<Line[]>([]);
    const [focus, setFocus] = useState<number | null>(null);
    const links = useMemo(
        () =>
            Object.entries(prerequisites).flatMap(([to, sources]) => sources.map((from) => ({ from, to: Number(to) }))),
        [prerequisites],
    );

    useLayoutEffect(() => {
        const map = ref.current;
        if (!map) return;

        const measure = () => {
            const origin = map.getBoundingClientRect();
            const edges = (id: number) => {
                const box = map.querySelector(`[data-id="${id}"]`)?.getBoundingClientRect();

                return (
                    box && {
                        left: box.left - origin.left,
                        right: box.right - origin.left,
                        middle: box.top - origin.top + box.height / 2,
                    }
                );
            };

            setLines(
                links.flatMap(({ from, to }) => {
                    const start = edges(from);
                    const end = edges(to);
                    if (!start || !end) return [];

                    const bend = Math.max(20, (end.left - start.right) / 2);
                    const path = `M${start.right},${start.middle}C${start.right + bend},${start.middle} ${end.left - bend},${end.middle} ${end.left},${end.middle}`;

                    return [{ from, to, path }];
                }),
            );
        };
        const observer = new ResizeObserver(measure);
        measure();
        observer.observe(map);

        return () => observer.disconnect();
    }, [links]);

    const before = focus === null ? new Set<number>() : reachable(focus, (id) => prerequisites[id] ?? []);
    const after =
        focus === null
            ? new Set<number>()
            : reachable(focus, (id) => links.filter(({ from }) => from === id).map(({ to }) => to));
    const focused = courses.find(({ id }) => id === focus);

    return (
        <>
            <div className="saring antara">
                <p className="kecil redup peta-ket">
                    Arahkan kursor atau fokus ke mata kuliah untuk melihat jalurnya. Garis oranye menuju prasyarat,
                    garis biru menuju mata kuliah lanjutan.
                </p>
                {focused && (
                    <span className="kecil">
                        <b>{focused.course.name}</b>: {before.size} prasyarat, {after.size} lanjutan
                    </span>
                )}
            </div>
            <div className="peta-s" tabIndex={0} role="region" aria-label="Peta kurikulum, bisa digeser">
                <div
                    className={focus === null ? 'peta' : 'peta fokus'}
                    ref={ref}
                    style={{
                        gridTemplateColumns: `repeat(${semesters}, minmax(148px, 1fr))`,
                        minWidth: semesters * 172,
                    }}
                >
                    <svg aria-hidden="true">
                        {lines.map(({ from, to, path }) => {
                            const upstream = focus !== null && (to === focus || before.has(to));
                            const downstream = focus !== null && (from === focus || after.has(from));

                            return (
                                <path
                                    key={`${from}-${to}`}
                                    d={path}
                                    className={upstream ? 'pra' : downstream ? 'lanjut' : undefined}
                                />
                            );
                        })}
                    </svg>
                    {Array.from({ length: semesters }, (_, index) => index + 1).map((semester) => {
                        const rows = courses.filter((row) => row.semester === semester);
                        const required = rows
                            .filter(({ kind }) => kind !== 'pilihan')
                            .reduce((sum, { course }) => sum + course.credits, 0);

                        return (
                            <div className="peta-k" key={semester}>
                                <h3>
                                    Semester {semester}
                                    <small>{required} SKS wajib</small>
                                </h3>
                                {rows.map((row) => (
                                    <button
                                        key={row.id}
                                        type="button"
                                        data-id={row.id}
                                        className={[
                                            'simp',
                                            row.kind === 'pilihan' && 'pil',
                                            row.id === focus && 'on',
                                            before.has(row.id) && 'p',
                                            after.has(row.id) && 'l',
                                        ]
                                            .filter(Boolean)
                                            .join(' ')}
                                        onPointerEnter={(event) => event.pointerType === 'mouse' && setFocus(row.id)}
                                        onPointerLeave={() => setFocus(null)}
                                        onFocus={() => setFocus(row.id)}
                                        onBlur={() => setFocus(null)}
                                        onClick={() => onOpen(row)}
                                    >
                                        <b>{row.course.name}</b>
                                        <span>
                                            {row.course.code}, {row.course.credits} SKS
                                            {row.kind === 'pilihan' && ', pilihan'}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        );
                    })}
                </div>
            </div>
        </>
    );
}

function reachable(start: number, next: (id: number) => number[]) {
    const found = new Set<number>();
    const queue = [...next(start)];

    for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
        if (found.has(id)) continue;
        found.add(id);
        queue.push(...next(id));
    }

    return found;
}
