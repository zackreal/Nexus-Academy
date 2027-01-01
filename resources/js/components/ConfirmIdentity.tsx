import { router, useForm } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { PasswordInput } from '@/components/PasswordInput';
import { Button } from '@/components/ui';

type HeldVisit = Parameters<Parameters<typeof router.on<'start'>>[1]>[0]['detail']['visit'];

/**
 * Server menolak aksi berisiko dengan galat `confirmation` bila kata sandi lama tidak dikonfirmasi.
 * Dialog ini memintanya di tempat, lalu mengulang permintaan yang tertahan supaya isian tidak hilang.
 */
export function ConfirmIdentity() {
    const last = useRef<HeldVisit | null>(null);
    const [held, setHeld] = useState<HeldVisit | null>(null);

    useEffect(() => {
        const stops = [
            router.on('start', ({ detail: { visit } }) => {
                last.current = visit;
            }),
            router.on('error', ({ detail: { errors } }) => {
                if (errors.confirmation) setHeld(last.current);
            }),
        ];

        return () => stops.forEach((stop) => stop());
    }, []);

    return held && <ConfirmDialog visit={held} onClose={() => setHeld(null)} />;
}

function ConfirmDialog({ visit, onClose }: { visit: HeldVisit; onClose: () => void }) {
    const form = useForm({ password: '' });

    return (
        <Dialog
            title="Konfirmasi kata sandi"
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button variant="utama" type="submit" form="konfirmasi-sandi" busy={form.processing}>
                        Konfirmasi dan lanjutkan
                    </Button>
                </>
            }
        >
            <form
                id="konfirmasi-sandi"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.put('/konfirmasi-sandi', {
                        preserveScroll: true,
                        preserveState: true,
                        onError: () => form.reset(),
                        onSuccess: () => {
                            onClose();
                            router.visit(visit.url, visit);
                        },
                    });
                }}
            >
                <p>
                    Perubahan nilai dan hak akses perlu dipastikan dari Anda. Setelah ini, kata sandi tidak diminta lagi
                    selama satu jam.
                </p>
                <PasswordInput
                    value={form.data.password}
                    error={form.errors.password}
                    onChange={(value) => form.setData('password', value)}
                />
            </form>
        </Dialog>
    );
}
