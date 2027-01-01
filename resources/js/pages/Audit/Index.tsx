import { Head, usePage } from '@inertiajs/react';
import { SearchForm } from '@/components/SearchForm';
import { Table } from '@/components/Table';
import { ButtonLink, Card, Empty, PageHeader, Select } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { dateTime } from '@/lib/format';
import type { Paginated, SharedProps } from '@/types';

interface Entry {
    id: number;
    actor_name: string;
    action: string;
    subject_name: string;
    before: unknown;
    after: unknown;
    reason: string | null;
    ip: string | null;
    created_at: string;
}

interface Props extends SharedProps {
    entries: Paginated<Entry>;
    filters: { cari: string | null; jenis: string | null };
}

export default function AuditIndex() {
    const { entries, filters, campus } = usePage<Props>().props;

    return (
        <>
            <Head title="Catatan audit" />
            <PageHeader title="Catatan audit" note="Siapa mengubah apa dan kapan. Catatan ini tidak bisa diubah." />
            <Card flush>
                <SearchForm path="/audit" placeholder="Cari pelaku atau objek" filters={filters}>
                    {(change) => (
                        <Select
                            label="Jenis"
                            value={filters.jenis ?? ''}
                            onChange={(event) => change('jenis', event.target.value)}
                            options={[
                                ['', 'Semua'],
                                ['akun', 'Akun'],
                                ['pengguna', 'Pengguna dan peran'],
                                ['kebijakan', 'Kebijakan'],
                                ['institusi', 'Institusi'],
                                ['periode', 'Periode akademik'],
                                ['ruang', 'Ruang'],
                                ['matakuliah', 'Mata kuliah'],
                                ['kurikulum', 'Kurikulum'],
                                ['kelas', 'Kelas dan jadwal'],
                                ['krs', 'KRS'],
                                ['biaya', 'Pembayaran'],
                                ['presensi', 'Presensi'],
                                ['nilai', 'Nilai'],
                            ]}
                        />
                    )}
                </SearchForm>
                <Table
                    label="Catatan audit"
                    rows={entries}
                    columns={[
                        { title: 'Kejadian', cell: (entry) => <Event entry={entry} /> },
                        { title: 'Pelaku', cell: (entry) => entry.actor_name },
                        { title: 'Objek', cell: (entry) => entry.subject_name },
                        { title: 'Waktu', cell: (entry) => dateTime(entry.created_at, campus?.timezone) },
                        { title: 'Alamat IP', cell: (entry) => entry.ip ?? 'Tidak tercatat' },
                    ]}
                    empty={
                        <Empty
                            icon="audit"
                            title="Tidak ada catatan yang cocok"
                            action={<ButtonLink href="/audit">Tampilkan semua</ButtonLink>}
                        >
                            Ubah kata pencarian atau jenisnya.
                        </Empty>
                    }
                />
            </Card>
        </>
    );
}

AuditIndex.layout = AppLayout;

const actions: Record<string, string> = {
    'akun.masuk': 'Masuk',
    'akun.keluar': 'Keluar',
    'akun.masuk_gagal': 'Gagal masuk',
    'akun.masuk_dibatasi': 'Percobaan masuk dibatasi',
    'akun.kode_salah': 'Kode verifikasi salah',
    'akun.dua_langkah_aktif': 'Verifikasi dua langkah diaktifkan',
    'akun.dua_langkah_mati': 'Verifikasi dua langkah dimatikan',
    'akun.kode_cadangan_baru': 'Kode cadangan diganti',
    'akun.sandi_diubah': 'Kata sandi diganti',
    'pengguna.beri_peran': 'Peran diberikan',
    'pengguna.cabut_peran': 'Peran dicabut',
    'pengguna.nonaktifkan': 'Akun dinonaktifkan',
    'pengguna.aktifkan': 'Akun diaktifkan lagi',
    'kebijakan.ubah': 'Kebijakan akademik diubah',
    'institusi.ubah': 'Data institusi diubah',
    'periode.buat': 'Periode akademik dibuat',
    'periode.ubah': 'Periode akademik diubah',
    'periode.ubah_status': 'Tahap periode diubah',
    'ruang.buat': 'Ruang ditambahkan',
    'ruang.ubah': 'Ruang diubah',
    'matakuliah.buat': 'Mata kuliah ditambahkan',
    'matakuliah.ubah': 'Mata kuliah diubah',
    'kurikulum.buat': 'Draf kurikulum dibuat',
    'kurikulum.ubah': 'Kurikulum diubah',
    'kurikulum.hapus': 'Draf kurikulum dihapus',
    'kurikulum.terbitkan': 'Kurikulum diterbitkan',
    'kurikulum.tambah_matakuliah': 'Mata kuliah masuk kurikulum',
    'kurikulum.ubah_matakuliah': 'Penempatan mata kuliah diubah',
    'kurikulum.lepas_matakuliah': 'Mata kuliah dilepas dari kurikulum',
    'kelas.buka': 'Kelas dibuka',
    'kelas.ubah': 'Kelas diubah',
    'kelas.hapus': 'Draf kelas dihapus',
    'kelas.terbitkan': 'Kelas diterbitkan',
    'kelas.tarik': 'Kelas ditarik menjadi draf',
    'krs.setujui': 'KRS disetujui',
    'krs.kembalikan': 'KRS dikembalikan',
    'biaya.catat': 'Pembayaran dicatat',
    'biaya.hapus': 'Catatan pembayaran dihapus',
    'presensi.catat': 'Presensi dicatat',
    'presensi.koreksi': 'Presensi dikoreksi',
    'presensi.hapus': 'Pertemuan dihapus',
    'nilai.isi': 'Nilai diisi atau diubah',
    'nilai.ubah_komponen': 'Komponen nilai diubah',
    'nilai.kirim': 'Nilai dikirim ke prodi',
    'nilai.kembalikan': 'Nilai dikembalikan ke dosen',
    'nilai.kunci': 'Nilai dikunci',
    'nilai.ajukan_koreksi': 'Koreksi nilai diajukan',
    'nilai.setujui_koreksi': 'Koreksi nilai disetujui',
    'nilai.tolak_koreksi': 'Koreksi nilai ditolak',
};

function Event({ entry }: { entry: Entry }) {
    const changes = Boolean(entry.before ?? entry.after);

    return (
        <div>
            <b>{actions[entry.action] ?? entry.action}</b>
            {entry.reason && <p className="redup kecil">{entry.reason}</p>}
            {changes && (
                <details>
                    <summary>Lihat perubahan</summary>
                    <dl className="dl rincian">
                        <dt>Sebelum</dt>
                        <dd>{describe(entry.before)}</dd>
                        <dt>Sesudah</dt>
                        <dd>{describe(entry.after)}</dd>
                    </dl>
                </details>
            )}
        </div>
    );
}

function describe(value: unknown): string {
    if (value === null || value === undefined) return 'Kosong';
    if (Array.isArray(value)) return value.map(describe).join('; ');
    if (typeof value === 'object') {
        return Object.entries(value)
            .filter(([, item]) => item !== null)
            .map(([key, item]) => `${key.replaceAll('_', ' ')}: ${describe(item)}`)
            .join(', ');
    }
    if (typeof value === 'boolean') return value ? 'ya' : 'tidak';

    return String(value as string | number);
}
