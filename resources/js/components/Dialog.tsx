import { useEffect, useId, useRef, type ReactNode } from 'react';
import { IconButton } from '@/components/ui';

interface DialogProps {
    title: string;
    onClose: () => void;
    footer?: ReactNode;
    /** Membuka panel dari sisi kanan, untuk formulir yang panjang. */
    drawer?: boolean;
    children: ReactNode;
}

export function Dialog({ title, onClose, footer, drawer = false, children }: DialogProps) {
    const ref = useModal();
    const id = useId();

    return (
        <dialog
            ref={ref}
            className={drawer ? 'dlg laci' : 'dlg modal'}
            aria-labelledby={id}
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onMouseDown={(event) => event.target === ref.current && onClose()}
        >
            <div className="dlg-in">
                <header>
                    <h2 id={id}>{title}</h2>
                    <IconButton icon="tutup" label="Tutup" onClick={onClose} />
                </header>
                <div className="dlg-isi">{children}</div>
                {footer && <footer>{footer}</footer>}
            </div>
        </dialog>
    );
}

export function MobileMenu({ onClose, children }: { onClose: () => void; children: ReactNode }) {
    const ref = useModal();

    return (
        <dialog
            ref={ref}
            className="dlg menu-hp"
            aria-label="Menu"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onMouseDown={(event) => event.target === ref.current && onClose()}
        >
            <IconButton icon="tutup" label="Tutup menu" className="tutup-m" onClick={onClose} />
            {children}
        </dialog>
    );
}

function useModal() {
    const ref = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = ref.current;
        const opener = document.activeElement;
        dialog?.showModal();

        return () => {
            dialog?.close();
            if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
        };
    }, []);

    return ref;
}
