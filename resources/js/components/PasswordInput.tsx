import { useState } from 'react';
import { Input } from '@/components/ui';

interface PasswordInputProps {
    label?: string;
    hint?: string;
    error?: string;
    value: string;
    onChange: (value: string) => void;
    autoComplete?: 'current-password' | 'new-password';
}

export function PasswordInput({
    label = 'Kata sandi',
    autoComplete = 'current-password',
    error,
    hint,
    value,
    onChange,
}: PasswordInputProps) {
    const [visible, setVisible] = useState(false);

    return (
        <div className="sandi">
            <Input
                label={label}
                type={visible ? 'text' : 'password'}
                autoComplete={autoComplete}
                required
                hint={hint}
                error={error}
                value={value}
                onChange={(event) => onChange(event.target.value)}
            />
            {!error && !hint && (
                <button type="button" className="ibtn" aria-pressed={visible} onClick={() => setVisible(!visible)}>
                    {visible ? 'Sembunyikan' : 'Tampilkan'}
                </button>
            )}
        </div>
    );
}
