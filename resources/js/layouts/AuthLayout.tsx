import { usePage } from '@inertiajs/react';
import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { Sea } from '@/components/Sea';
import type { SharedProps } from '@/types';

export default function AuthLayout({ children }: { children: ReactNode }) {
    const { campus } = usePage<SharedProps>().props;
    const [moving, setMoving] = useState(false);
    const label = moving ? 'Hentikan gerak latar' : 'Jalankan gerak latar';

    useEffect(() => setMoving(!matchMedia('(prefers-reduced-motion: reduce)').matches), []);

    return (
        <div className="login">
            <Sea moving={moving} />
            <div className="login-k">
                <div className="baris antara">
                    <div className="merek">
                        NEXUS <small>Academic</small>
                    </div>
                    <button
                        type="button"
                        className="ibtn b-kaca jeda"
                        aria-label={label}
                        title={label}
                        onClick={() => setMoving(!moving)}
                    >
                        <Icon name={moving ? 'jeda' : 'putar'} size={18} />
                    </button>
                </div>
                <div>
                    <h1>Satu semester, satu alur.</h1>
                    <p>Sistem informasi akademik {campus?.name ?? 'kampus'}.</p>
                </div>
            </div>
            <main className="login-f">{children}</main>
        </div>
    );
}
