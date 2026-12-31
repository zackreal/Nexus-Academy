import { Select } from '@/components/ui';
import { periodName } from '@/lib/format';
import type { AcademicPeriod } from '@/types';

interface PeriodSelectProps {
    periods: AcademicPeriod[];
    value: number | null;
    onChange: (value: string) => void;
}

export function PeriodSelect({ periods, value, onChange }: PeriodSelectProps) {
    return (
        <Select
            label="Periode"
            value={value ?? ''}
            onChange={(event) => onChange(event.target.value)}
            options={periods.map((period) => [String(period.id), periodName(period)])}
        />
    );
}
