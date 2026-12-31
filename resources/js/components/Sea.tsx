import { useEffect, useRef } from 'react';

const front = (x: number, t: number) => 44 + 13 * Math.sin(x * 0.105 - t * 0.8) + 5 * Math.sin(x * 0.19 + t * 0.55);
const back = (x: number, t: number) => 46 + 13 * Math.sin(x * 0.085 + 2.1 + t * 0.6);

function line(height: typeof front, t: number) {
    const points = Array.from({ length: 51 }, (_, index) => `${index * 2} ${height(index * 2, t).toFixed(2)}`);

    return `M${points.join('L')}`;
}

const START = 4;
const SUN = 40;

export function Sea({ moving }: { moving: boolean }) {
    const root = useRef<HTMLDivElement>(null);
    const time = useRef(START);

    useEffect(() => {
        const element = root.current;
        if (!moving || !element) return;

        const paint = () => {
            const wave = line(front, time.current);
            element.querySelectorAll('.g-dasar, .g-isi').forEach((path) => path.setAttribute('d', wave));
            element.querySelector('.g-air')?.setAttribute('d', `${wave}V130H0Z`);
            element.querySelector('.g-air2')?.setAttribute('d', `${line(back, time.current)}V130H0Z`);
            const sun = element.querySelector<HTMLElement>('.kini-t');
            if (sun) sun.style.top = `${(front(SUN, time.current) / 130) * 100}%`;
        };
        let last = performance.now();
        let frame = requestAnimationFrame(function step(now) {
            time.current += Math.min(60, now - last) / 1000;
            last = now;
            paint();
            frame = requestAnimationFrame(step);
        });

        return () => cancelAnimationFrame(frame);
    }, [moving]);

    const wave = line(front, START);

    return (
        <div className="laut" ref={root} aria-hidden="true">
            <div className="garis">
                <svg viewBox="0 0 100 130" preserveAspectRatio="none">
                    <defs>
                        <linearGradient id="air" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0" stopColor="var(--ombak)" stopOpacity=".42" />
                            <stop offset="1" stopColor="var(--ombak)" stopOpacity=".12" />
                        </linearGradient>
                    </defs>
                    <path className="g-air2" d={`${line(back, START)}V130H0Z`} />
                    <path className="g-air" d={`${wave}V130H0Z`} />
                    <path className="g-dasar" d={wave} />
                </svg>
                <svg
                    viewBox="0 0 100 130"
                    preserveAspectRatio="none"
                    className="g-klip"
                    style={{ clipPath: `inset(-20px ${100 - SUN}% -20px -20px)` }}
                >
                    <path className="g-isi" d={wave} />
                </svg>
                <div
                    className="kini-t"
                    style={{ left: `${SUN}%`, top: `${(front(SUN, START) / 130) * 100}%`, transition: 'none' }}
                />
            </div>
        </div>
    );
}
