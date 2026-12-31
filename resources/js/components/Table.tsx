import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { number } from '@/lib/format';
import type { Paginated } from '@/types';

export interface Column<T> {
    title: string;
    cell: (row: T) => ReactNode;
}

interface TableProps<T extends { id: number }> {
    label: string;
    columns: Column<T>[];
    rows: Paginated<T>;
    empty: ReactNode;
}

/** Di layar sempit setiap baris berubah menjadi kartu. */
export function Table<T extends { id: number }>({ label, columns, rows, empty }: TableProps<T>) {
    if (rows.data.length === 0) return empty;

    return (
        <>
            <div className="tbl-s">
                <table className="tbl">
                    <caption className="sr">{label}</caption>
                    <thead>
                        <tr>
                            {columns.map((column) => (
                                <th key={column.title} scope="col">
                                    {column.title}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.data.map((row) => (
                            <tr key={row.id}>
                                {columns.map((column, index) => (
                                    <td
                                        key={column.title}
                                        data-l={column.title}
                                        className={index === 0 ? 'utama' : undefined}
                                    >
                                        {column.cell(row)}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {rows.last_page > 1 && (
                <nav className="hal" aria-label="Halaman">
                    <span>
                        {number(rows.from ?? 0)} sampai {number(rows.to ?? 0)} dari {number(rows.total)}
                    </span>
                    <div>
                        <PageLink href={rows.prev_page_url} icon="kiri" label="Halaman sebelumnya" />
                        <b>
                            {rows.current_page} / {rows.last_page}
                        </b>
                        <PageLink href={rows.next_page_url} icon="kanan" label="Halaman berikutnya" />
                    </div>
                </nav>
            )}
        </>
    );
}

function PageLink({ href, icon, label }: { href: string | null; icon: 'kiri' | 'kanan'; label: string }) {
    if (!href) {
        return (
            <button type="button" className="ibtn" aria-label={label} disabled>
                <Icon name={icon} />
            </button>
        );
    }

    return (
        <Link href={href} className="ibtn" aria-label={label} title={label} preserveState>
            <Icon name={icon} />
        </Link>
    );
}
