import { router } from '@inertiajs/react';
import { useEffect } from 'react';

/** Menahan perpindahan halaman selama ada isian yang belum disimpan. */
export function useUnsavedWarning(active: boolean, message: string) {
    useEffect(() => {
        if (!active) return;

        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener('beforeunload', warn);
        const stop = router.on(
            'before',
            ({ detail: { visit } }) => visit.method !== 'get' || visit.prefetch || window.confirm(message),
        );

        return () => {
            window.removeEventListener('beforeunload', warn);
            stop();
        };
    }, [active, message]);
}
