import { router } from '@inertiajs/react';
import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { Button, IconButton } from '@/components/ui';

interface SearchFormProps {
    path: string;
    placeholder: string;
    filters: Record<string, string | number | null>;
    children?: (change: (key: string, value: string) => void) => ReactNode;
}

export function SearchForm({ path, placeholder, filters, children }: SearchFormProps) {
    const [text, setText] = useState(String(filters.cari ?? ''));

    const visit = (changes: Record<string, string>) => {
        const query = Object.entries({ ...filters, cari: text.trim(), ...changes }).filter(([, value]) => value);
        router.get(path, Object.fromEntries(query) as Record<string, string>, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    return (
        <form
            className="saring"
            role="search"
            onSubmit={(event) => {
                event.preventDefault();
                visit({});
            }}
        >
            <div className="cari">
                <Icon name="cari" size={18} />
                <input
                    type="search"
                    aria-label={placeholder}
                    placeholder={placeholder}
                    maxLength={100}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                />
                {text && (
                    <IconButton
                        icon="tutup"
                        label="Hapus pencarian"
                        onClick={() => {
                            setText('');
                            visit({ cari: '' });
                        }}
                    />
                )}
            </div>
            {children?.((key, value) => visit({ [key]: value }))}
            <Button type="submit">Cari</Button>
        </form>
    );
}
