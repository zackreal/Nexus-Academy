import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

export function Toast() {
    const page = usePage();
    const message = typeof page.flash.toast === 'string' ? page.flash.toast : null;

    return (
        <div className="toasts" role="status">
            {message && <Message key={`${message}${Date.now()}`} text={message} />}
        </div>
    );
}

function Message({ text }: { text: string }) {
    const [open, setOpen] = useState(true);

    useEffect(() => {
        const timer = setTimeout(() => setOpen(false), 6000);

        return () => clearTimeout(timer);
    }, []);

    if (!open) return null;

    return (
        <div className="toast">
            <span>{text}</span>
            <button type="button" onClick={() => setOpen(false)}>
                Tutup
            </button>
        </div>
    );
}
