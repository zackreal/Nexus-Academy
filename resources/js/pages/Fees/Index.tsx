import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { SearchForm } from '@/components/SearchForm';
import { Table } from '@/components/Table';
import { Badge, Button, ButtonLink, Card, Empty, Notice, PageHeader, Person, Select, Textarea } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { number, periodName, programName } from '@/lib/format';
import type { AcademicPeriod, Paginated, SharedProps, Student } from '@/types';

type Kind = 'lunas' | 'keringanan';

interface Props extends SharedProps {
    students: Paginated<Student>;
    kinds: Record<number, Kind>;
    clearedCount: number;
    activeCount: number;
    feeTerm: string;
    filters: { cari: string | null; periode: number | null; biaya: string | null };
    periods: AcademicPeriod[];
    period: AcademicPeriod | null;
    errors: Record<string, string>;
}

export default function FeesIndex() {
    const { students, kinds, clearedCount, activeCount, feeTerm, filters, periods, period, errors } =
        usePage<Props>().props;
    const [recording, setRecording] = useState<string | null>(null);
    const [removing, setRemoving] = useState<Student | null>(null);
    const open = period !== null && period.status !== 'selesai';

    return (
        <>
            <Head title="Pembayaran" />
            <PageHeader
                title={`Pembayaran ${feeTerm}`}
                note={`${number(clearedCount)} dari ${number(activeCount)} mahasiswa aktif sudah tercatat${period ? ` untuk ${periodName(period)}` : ''}.`}
                action={
                    open && (
                        <Button variant="utama" icon="plus" onClick={() => setRecording('')}>
                            Catat pembayaran
                        </Button>
                    )
                }
            />
            <div className="tumpukan">
                {errors.student && <Notice tone="bahaya" title={errors.student} />}
                <Card flush>
                    <SearchForm path="/pembayaran" placeholder="Cari nama atau NIM" filters={filters}>
                        {(change) => (
                            <>
                                <Select
                                    label="Periode"
                                    value={period?.id ?? ''}
                                    onChange={(event) => change('periode', event.target.value)}
                                    options={periods.map((row): [string, string] => [String(row.id), periodName(row)])}
                                />
                                <Select
                                    label="Status"
                                    value={filters.biaya ?? ''}
                                    onChange={(event) => change('biaya', event.target.value)}
                                    options={[
                                        ['', 'Semua'],
                                        ['belum', 'Belum tercatat'],
                                        ['sudah', 'Sudah tercatat'],
                                    ]}
                                />
                            </>
                        )}
                    </SearchForm>
                    <Table
                        label="Pembayaran mahasiswa"
                        rows={students}
                        columns={[
                            {
                                title: 'Mahasiswa',
                                cell: (student) => <Person name={student.name} sub={student.nim} />,
                            },
                            { title: 'Program studi', cell: (student) => programName(student.study_program) },
                            {
                                title: 'Status',
                                cell: (student) => {
                                    const kind = kinds[student.id];
                                    if (!kind) return <Badge tone="awas">Belum tercatat</Badge>;

                                    return <Badge tone="sukses">{kind === 'lunas' ? 'Lunas' : 'Keringanan'}</Badge>;
                                },
                            },
                            ...(open
                                ? [
                                      {
                                          title: 'Tindakan',
                                          cell: (student: Student) =>
                                              kinds[student.id] ? (
                                                  <Button
                                                      small
                                                      variant="polos"
                                                      aria-label={`Hapus catatan ${student.name}`}
                                                      onClick={() => setRemoving(student)}
                                                  >
                                                      Hapus catatan
                                                  </Button>
                                              ) : (
                                                  <Button
                                                      small
                                                      aria-label={`Catat pembayaran ${student.name}`}
                                                      onClick={() => setRecording(student.nim)}
                                                  >
                                                      Catat
                                                  </Button>
                                              ),
                                      },
                                  ]
                                : []),
                        ]}
                        empty={
                            <Empty
                                title="Tidak ada mahasiswa yang cocok"
                                action={<ButtonLink href="/pembayaran">Hapus saringan</ButtonLink>}
                            >
                                Ubah kata pencarian atau statusnya.
                            </Empty>
                        }
                    />
                </Card>
            </div>
            {recording !== null && period && (
                <RecordDialog period={period} initial={recording} onClose={() => setRecording(null)} />
            )}
            {removing && period && (
                <Dialog
                    title={`Hapus catatan ${removing.name}?`}
                    onClose={() => setRemoving(null)}
                    footer={
                        <>
                            <Button onClick={() => setRemoving(null)}>Batal</Button>
                            <Button
                                variant="bahaya"
                                onClick={() =>
                                    router.delete(`/pembayaran/${period.id}/${removing.id}`, {
                                        preserveScroll: true,
                                        onFinish: () => setRemoving(null),
                                    })
                                }
                            >
                                Hapus catatan
                            </Button>
                        </>
                    }
                >
                    <p>Mahasiswa tidak bisa mengajukan KRS {periodName(period)} sampai pembayarannya dicatat lagi.</p>
                </Dialog>
            )}
        </>
    );
}

FeesIndex.layout = AppLayout;

function RecordDialog({ period, initial, onClose }: { period: AcademicPeriod; initial: string; onClose: () => void }) {
    const form = useForm({ kind: 'lunas' as Kind, text: initial });
    const nims = [...new Set(form.data.text.split(/[\s,;]+/).filter(Boolean))];
    const errors: Record<string, string | undefined> = form.errors;
    form.transform(({ kind }) => ({ academic_period_id: period.id, kind, nims }));

    return (
        <Dialog
            title="Catat pembayaran"
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Batal</Button>
                    <Button
                        variant="utama"
                        type="submit"
                        form="catat-bayar"
                        busy={form.processing}
                        disabled={nims.length === 0}
                    >
                        Catat {nims.length} mahasiswa
                    </Button>
                </>
            }
        >
            <form
                id="catat-bayar"
                className="tumpukan"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post('/pembayaran', { preserveScroll: true, onSuccess: onClose });
                }}
            >
                <Textarea
                    label="NIM"
                    hint="Bisa banyak sekaligus. Tempel satu kolom NIM dari Excel."
                    rows={5}
                    value={form.data.text}
                    error={errors.nims ?? errors.academic_period_id}
                    onChange={(event) => form.setData('text', event.target.value)}
                />
                <Select
                    label="Status"
                    value={form.data.kind}
                    options={[
                        ['lunas', 'Lunas'],
                        ['keringanan', 'Keringanan, cicilan, atau beasiswa'],
                    ]}
                    onChange={(event) => form.setData('kind', event.target.value as Kind)}
                />
                <p className="bantu">Setelah tercatat, mahasiswa bisa mengajukan KRS {periodName(period)}.</p>
            </form>
        </Dialog>
    );
}
