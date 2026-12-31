import type { IconName } from '@/components/Icon';
import { Badge } from '@/components/ui';
import { planStatuses, sheetStatuses } from '@/lib/format';
import type { PlanStatus, SheetStatus } from '@/types';

export function PlanBadge({ status }: { status: PlanStatus | 'belum' }) {
    const [text, tone] = planStatuses[status];
    const icons: Partial<Record<typeof status, IconName>> = { diajukan: 'jam', draf: 'ubah' };

    return (
        <Badge tone={tone} icon={icons[status]}>
            {text}
        </Badge>
    );
}

export function SheetBadge({ status }: { status: SheetStatus }) {
    const [text, tone] = sheetStatuses[status];
    const icons: Record<SheetStatus, IconName> = { terbuka: 'ubah', dikirim: 'jam', terkunci: 'aman' };

    return (
        <Badge tone={tone} icon={icons[status]}>
            {text}
        </Badge>
    );
}
