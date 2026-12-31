import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';

interface TabsProps<T extends string> {
    label: string;
    value: T;
    options: [T, string][];
    onChange: (value: T) => void;
}

export function Tabs<T extends string>({ label, value, options, onChange }: TabsProps<T>) {
    const ref = useRef<HTMLDivElement>(null);
    const [mark, setMark] = useState({ left: 0, width: 0 });

    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) return;

        const measure = () => {
            const active = element.querySelector<HTMLElement>('[aria-selected="true"]');
            if (active) setMark({ left: active.offsetLeft, width: active.offsetWidth });
        };
        const observer = new ResizeObserver(measure);
        measure();
        observer.observe(element);

        return () => observer.disconnect();
    }, [value]);

    const move = (event: KeyboardEvent) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!step) return;

        event.preventDefault();
        const index = options.findIndex(([option]) => option === value);
        const next = (index + step + options.length) % options.length;
        onChange(options[next][0]);
        ref.current?.querySelectorAll('button')[next].focus();
    };

    return (
        <div className="tabs seg" role="tablist" aria-label={label} ref={ref} onKeyDown={move}>
            <i className="tab-ind" style={{ width: mark.width, transform: `translateX(${mark.left}px)` }} />
            {options.map(([option, text]) => (
                <button
                    key={option}
                    type="button"
                    role="tab"
                    aria-selected={option === value}
                    tabIndex={option === value ? 0 : -1}
                    onClick={() => onChange(option)}
                >
                    {text}
                </button>
            ))}
        </div>
    );
}
