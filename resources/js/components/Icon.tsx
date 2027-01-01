interface Glyph {
    soft?: string;
    line?: string;
}

const glyphs = {
    beranda: { soft: 'M3 9.5 10 3l7 6.5V16a1 1 0 0 1-1 1h-3.5v-5h-5v5H4a1 1 0 0 1-1-1z', line: 'M3 9.5 10 3l7 6.5' },
    akun: { soft: 'M10 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3.5 17.5c.6-3.6 3-5.5 6.5-5.5s5.9 1.9 6.5 5.5z' },
    setuju: {
        soft: 'M10 2.5l6.5 2.4v4.6c0 4-2.7 6.7-6.5 8-3.8-1.3-6.5-4-6.5-8V4.900z',
        line: 'M7 10l2.200 2.200L13.200 8',
    },
    mhs: {
        soft: 'M7.500 9.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 16.500c.5-3.200 2.500-4.800 5.500-4.800s5 1.600 5.500 4.800z',
        line: 'M13 4a2.800 2.800 0 0 1 0 5.300M14.800 12c1.900.600 2.900 2.100 3.200 4.500',
    },
    dosen: { soft: 'M10 3 1.500 7 10 11l8.500-4z', line: 'M5 9v4.500c1.400 1.300 3 2 5 2s3.600-.700 5-2V9M18.500 7v5' },
    laporan: { soft: 'M3 3h14v14H3z', line: 'M6 13l3-3.500 2.500 2L14.500 7' },
    audit: { soft: 'M4 3h12v14H4z', line: 'M7 7h6M7 10h6M7 13h3' },
    aman: { soft: 'M4.500 9h11v8h-11z', line: 'M7 9V6.500a3 3 0 0 1 6 0V9M10 12v2' },
    org: { soft: 'M7.500 3h5v4h-5zM2.500 13h5v4h-5zM12.500 13h5v4h-5z', line: 'M10 7v3M5 13v-3h10v3' },
    atur: {
        soft: 'M7 7.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM13 16.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
        line: 'M9 5.500h8M3 5.500h2M3 14.500h8M15 14.500h2',
    },
    cari: { line: 'M9 14.500a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11zM13 13l4 4' },
    menu: { line: 'M3 5.500h14M3 10h14M3 14.500h9' },
    tutup: { line: 'M5 5l10 10M15 5L5 15' },
    cek: { line: 'M4 10.500l4 4 8-9' },
    plus: { line: 'M10 4v12M4 10h12' },
    kurang: { line: 'M4 10h12' },
    kanan: { line: 'M8 4.500 13.500 10 8 15.500' },
    kiri: { line: 'M12 4.500 6.500 10 12 15.500' },
    bawah: { line: 'M4.500 8 10 13.500 15.500 8' },
    awas: { soft: 'M10 3 1.800 17h16.400z', line: 'M10 8v4M10 14.300v.200' },
    info: { soft: 'M10 17.500a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15z', line: 'M10 9v4.500M10 6.300v.200' },
    jam: { soft: 'M10 17.500a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15z', line: 'M10 6v4.200l3 1.800' },
    balik: { line: 'M7 4 3 8l4 4M3 8h8.500a4.500 4.500 0 0 1 0 9H8' },
    terang: {
        soft: 'M10 13.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
        line: 'M10 2v1.500M10 16.500V18M2 10h1.500M16.500 10H18M4.300 4.300l1.100 1.100M14.600 14.600l1.100 1.100M15.700 4.300l-1.100 1.100M5.400 14.600l-1.100 1.100',
    },
    gelap: { soft: 'M16.500 12A7 7 0 0 1 8 3.500a7 7 0 1 0 8.500 8.500z' },
    keluar: { soft: 'M3 3h8v14H3z', line: 'M8 10h9M14 7l3 3-3 3' },
    hapus: { soft: 'M5 6h10l-.800 11H5.800z', line: 'M3.500 6h13M8 6V3.500h4V6' },
    ubah: { line: 'M4 16l.8-3.800L13 4l3 3-8.200 8.200zM11 6l3 3' },
    jeda: { line: 'M7 4.500v11M13 4.500v11' },
    putar: { soft: 'M6 4l10 6-10 6z' },
    jadwal: { soft: 'M3 5h14v12H3z', line: 'M3 8.500h14M7 3v3M13 3v3' },
    hadir: { soft: 'M3 5h14v12H3z', line: 'M7 3v3M13 3v3M7 11.500l2.200 2.200L13.200 9.500' },
    kelas: { soft: 'M3 4h14v9H3z', line: 'M10 13v4M6.500 17h7M6.500 7.500h5' },
    ruang: { soft: 'M5 3h10v14H5z', line: 'M3 17h14M11.800 10v.200M15 17V3H5v14' },
    buku: { soft: 'M4 3h12v14H4z', line: 'M7.500 3v14M10.500 7h3' },
    kurikulum: {
        soft: 'M2.500 3h5v4h-5zM12.500 3h5v4h-5zM7.500 13h5v4h-5z',
        line: 'M5 7c0 4 5 2 5 6M15 7c0 4-5 2-5 6',
    },
} satisfies Record<string, Glyph>;

export type IconName = keyof typeof glyphs;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
    const glyph: Glyph = glyphs[name];

    return (
        <svg className="ic" width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
            {glyph.soft && <path d={glyph.soft} className="ic-a" />}
            {glyph.line && <path d={glyph.line} className="ic-b" />}
        </svg>
    );
}
