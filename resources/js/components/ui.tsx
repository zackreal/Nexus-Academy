import { Link } from '@inertiajs/react';
import {
    useId,
    type ButtonHTMLAttributes,
    type InputHTMLAttributes,
    type ReactNode,
    type SelectHTMLAttributes,
    type TextareaHTMLAttributes,
} from 'react';
import { Icon, type IconName } from '@/components/Icon';
import { initials, studentStatuses, type Tone } from '@/lib/format';
import type { StudentStatus } from '@/types';

type Variant = 'utama' | 'sekunder' | 'polos' | 'bahaya';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: Variant;
    icon?: IconName;
    busy?: boolean;
    small?: boolean;
}

export function Button({
    variant = 'sekunder',
    icon,
    busy = false,
    small = false,
    disabled,
    children,
    type = 'button',
    ...rest
}: ButtonProps) {
    return (
        <button
            type={type}
            className={`btn b-${variant}${small ? ' b-kecil' : ''}`}
            aria-busy={busy || undefined}
            disabled={disabled || busy}
            {...rest}
        >
            {busy ? <span className="putar" aria-hidden="true" /> : icon && <Icon name={icon} size={18} />}
            <span>{children}</span>
        </button>
    );
}

export function ButtonLink({
    href,
    variant = 'sekunder',
    children,
}: {
    href: string;
    variant?: Variant;
    children: ReactNode;
}) {
    return (
        <Link href={href} className={`btn b-${variant}`}>
            {children}
        </Link>
    );
}

export function IconButton({
    icon,
    label,
    className = '',
    ...rest
}: { icon: IconName; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
    return (
        <button type="button" className={`ibtn ${className}`} aria-label={label} title={label} {...rest}>
            <Icon name={icon} />
        </button>
    );
}

interface FieldProps {
    label: string;
    hint?: string;
    error?: string;
}

function Field({ id, label, hint, error, children }: FieldProps & { id: string; children: ReactNode }) {
    return (
        <div className="field">
            <label htmlFor={id}>{label}</label>
            {children}
            <FieldError id={`${id}-ket`} message={error} />
            {!error && hint && (
                <p className="bantu" id={`${id}-ket`}>
                    {hint}
                </p>
            )}
        </div>
    );
}

export function FieldError({ message, id }: { message?: string; id?: string }) {
    if (!message) return null;

    return (
        <p className="galat" role="alert" id={id}>
            <Icon name="awas" size={14} />
            {message}
        </p>
    );
}

const described = (id: string, { hint, error }: Pick<FieldProps, 'hint' | 'error'>) => ({
    'aria-invalid': error ? true : undefined,
    'aria-describedby': hint || error ? `${id}-ket` : undefined,
});

export function Input({ label, hint, error, ...rest }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
    const id = useId();

    return (
        <Field id={id} label={label} hint={hint} error={error}>
            <input id={id} {...described(id, { hint, error })} {...rest} />
        </Field>
    );
}

export function Textarea({ label, hint, error, ...rest }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
    const id = useId();

    return (
        <Field id={id} label={label} hint={hint} error={error}>
            <textarea id={id} {...described(id, { hint, error })} {...rest} />
        </Field>
    );
}

export function Select({
    label,
    hint,
    error,
    options,
    ...rest
}: FieldProps & { options: [string, string][] } & SelectHTMLAttributes<HTMLSelectElement>) {
    const id = useId();

    return (
        <Field id={id} label={label} hint={hint} error={error}>
            <span className="sel">
                <select id={id} {...described(id, { hint, error })} {...rest}>
                    {options.map(([value, text]) => (
                        <option key={value} value={value}>
                            {text}
                        </option>
                    ))}
                </select>
                <Icon name="bawah" size={16} />
            </span>
        </Field>
    );
}

export function Switch({
    label,
    hint,
    checked,
    disabled,
    onChange,
}: {
    label: string;
    hint?: string;
    checked: boolean;
    disabled?: boolean;
    onChange: (checked: boolean) => void;
}) {
    const id = useId();

    return (
        <div className="saklar">
            <div>
                <span id={id}>{label}</span>
                {hint && <p className="bantu">{hint}</p>}
            </div>
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-labelledby={id}
                disabled={disabled}
                onClick={() => onChange(!checked)}
            >
                <i />
            </button>
        </div>
    );
}

const toneIcons: Record<Tone, IconName> = {
    sukses: 'cek',
    awas: 'awas',
    bahaya: 'tutup',
    info: 'info',
    netral: 'kurang',
};

export function Badge({ tone = 'netral', icon, children }: { tone?: Tone; icon?: IconName; children: ReactNode }) {
    return (
        <span className={`badge t-${tone}`}>
            <Icon name={icon ?? toneIcons[tone]} size={14} />
            {children}
        </span>
    );
}

export function StatusBadge({ status }: { status: StudentStatus }) {
    const [text, tone] = studentStatuses[status];

    return <Badge tone={tone}>{text}</Badge>;
}

export function Notice({
    tone = 'info',
    title,
    action,
    children,
}: {
    tone?: Tone;
    title: string;
    action?: ReactNode;
    children?: ReactNode;
}) {
    return (
        <div className={`pesan t-${tone}`} role={tone === 'bahaya' ? 'alert' : undefined}>
            <Icon name={toneIcons[tone]} />
            <div>
                <strong>{title}</strong>
                {children && <div className="pesan-isi">{children}</div>}
            </div>
            {action && <div className="pesan-aksi">{action}</div>}
        </div>
    );
}

export function Empty({
    icon = 'cari',
    title,
    action,
    children,
}: {
    icon?: IconName;
    title: string;
    action?: ReactNode;
    children?: ReactNode;
}) {
    return (
        <div className="kosong">
            <span className="kosong-ik">
                <Icon name={icon} size={28} />
            </span>
            <strong>{title}</strong>
            {children && <p>{children}</p>}
            {action}
        </div>
    );
}

export function Card({
    title,
    note,
    action,
    flush = false,
    children,
}: {
    title?: string;
    note?: string;
    action?: ReactNode;
    flush?: boolean;
    children: ReactNode;
}) {
    return (
        <section className={flush ? 'card rapat' : 'card'}>
            {title && (
                <header className="card-h">
                    <div>
                        <h2>{title}</h2>
                        {note && <p>{note}</p>}
                    </div>
                    {action}
                </header>
            )}
            {children}
        </section>
    );
}

export function PageHeader({ title, note, action }: { title: string; note?: string; action?: ReactNode }) {
    return (
        <header className="kepala">
            <div>
                <h1>{title}</h1>
                {note && <p>{note}</p>}
            </div>
            {action && <div className="kepala-a">{action}</div>}
        </header>
    );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
    const tone = Array.from(name).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 4;

    return (
        <span
            className={`ava a${tone}`}
            style={{ width: size, height: size, fontSize: size * 0.36 }}
            aria-hidden="true"
        >
            {initials(name)}
        </span>
    );
}

export function Person({ name, sub }: { name: string; sub?: string }) {
    return (
        <span className="orang">
            <Avatar name={name} />
            <span>
                <b>{name}</b>
                {sub && <small>{sub}</small>}
            </span>
        </span>
    );
}

export function Meter({
    value,
    max,
    label,
    tone,
}: {
    value: number;
    max: number;
    label: string;
    tone?: 'awas' | 'bahaya' | 'sukses';
}) {
    const share = max > 0 ? Math.min(1, value / max) : 0;

    return (
        <div
            className={tone ? `meter m-${tone}` : 'meter'}
            role="meter"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={max}
            aria-valuenow={Math.min(value, max)}
            aria-valuetext={`${value} dari ${max}`}
        >
            <i style={{ transform: `scaleX(${share})` }} />
        </div>
    );
}
