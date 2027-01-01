/* State bersama, aturan akademik di sisi klien, dan server tiruan. */
(function () {
    const D = window.DATA,
        KEY = 'nexus-academic-v2';
    const BLN = [
        'Januari',
        'Februari',
        'Maret',
        'April',
        'Mei',
        'Juni',
        'Juli',
        'Agustus',
        'September',
        'Oktober',
        'November',
        'Desember',
    ];
    const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

    /* ---------- Format ---------- */
    const tgl = (s) => {
        const [y, m, d] = s.slice(0, 10).split('-').map(Number);
        return new Date(y, m - 1, d);
    };
    const iso = (d) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const F = {
        ipk: (n) => n.toFixed(2).replace('.', ','),
        des: (n, k = 1) => n.toFixed(k).replace('.', ','),
        ang: (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'),
        pct: (n) => String(Math.round(n)) + '%',
        tgl: (s) => {
            const d = tgl(s);
            return `${d.getDate()} ${BLN[d.getMonth()]} ${d.getFullYear()}`;
        },
        tglP: (s) => {
            const d = tgl(s);
            return `${d.getDate()} ${BLN[d.getMonth()].slice(0, 3)}`;
        },
        hariTgl: (s) => `${HARI[tgl(s).getDay()]}, ${F.tgl(s)}`,
        rentang: (a, b) => {
            const x = tgl(a),
                y = tgl(b);
            return x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear()
                ? a === b
                    ? F.tgl(a)
                    : `${x.getDate()}–${F.tgl(b)}`
                : `${x.getDate()} ${BLN[x.getMonth()]} – ${F.tgl(b)}`;
        },
        jam: (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`,
        waktu: (k) =>
            !k.hari
                ? 'Bimbingan perorangan, tanpa jadwal mingguan'
                : `${HARI[k.hari]}, ${F.jam(k.mulai)}–${F.jam(k.selesai)} WIB`,
        inisial: (n) => {
            const p = n
                .replace(/^(Prof\. |Dr\. )+/, '')
                .replace(/,.*/, '')
                .split(' ');
            return (p[0][0] + (p[1] ? p[1][0] : '')).toUpperCase();
        },
        sisa: (a, b) => Math.round((tgl(b) - tgl(a)) / 864e5),
    };
    const HARIINI = { krs: '2027-02-04', kuliah: '2027-04-22', nilai: '2027-07-01' };
    const FASE = [
        ['krs', 'KRS'],
        ['kuliah', 'Kuliah'],
        ['nilai', 'Penilaian'],
    ];

    const PERAN = {
        mhs: {
            label: 'Mahasiswa',
            nama: 'Raka Adiputra',
            unit: 'S1 Informatika, angkatan 2024',
            email: 'raka.adiputra@kampus.example',
        },
        dosen: {
            label: 'Dosen dan Dosen PA',
            nama: 'Dr. Maya Kusumawardani, M.Kom.',
            sapa: 'Bu Maya',
            unit: 'S1 Informatika',
            email: 'maya.k@kampus.example',
            mfa: true,
        },
        operator: {
            label: 'Operator Program Studi',
            nama: 'Tri Handoko',
            unit: 'S1 Informatika',
            email: 'tri.handoko@kampus.example',
            mfa: true,
        },
        fakultas: {
            label: 'Admin Fakultas',
            nama: 'Wening Lestari',
            unit: 'Fakultas Teknik',
            email: 'wening.l@kampus.example',
            mfa: true,
        },
        akademik: {
            label: 'Admin Akademik',
            nama: 'Hendra Saputra',
            unit: 'Biro Akademik',
            email: 'hendra.s@kampus.example',
            mfa: true,
        },
        super: {
            label: 'Super Admin',
            nama: 'Agnes Wirawan',
            unit: 'Pusat Sistem Informasi',
            email: 'agnes.w@kampus.example',
            mfa: true,
        },
        pimpinan: {
            label: 'Pimpinan',
            nama: 'Prof. Dr. Surya Hadinata',
            sapa: 'Prof. Surya',
            unit: 'Wakil Rektor Bidang Akademik',
            email: 'surya.h@kampus.example',
            mfa: true,
        },
    };

    const IZIN = [
        ['krs.isi', 'Mengisi KRS', 'Layanan akademik', ['mhs']],
        ['krs.setuju', 'Menyetujui atau mengembalikan KRS', 'Layanan akademik', ['dosen']],
        ['krs.pantau', 'Memantau KRS unit', 'Layanan akademik', ['operator', 'fakultas', 'akademik']],
        ['presensi.kelola', 'Mengelola presensi kelas', 'Layanan akademik', ['dosen']],
        ['nilai.isi', 'Mengisi nilai kelas yang diampu', 'Layanan akademik', ['dosen']],
        ['nilai.kunci', 'Memeriksa dan mengunci nilai', 'Layanan akademik', ['operator', 'fakultas', 'akademik']],
        ['nilai.koreksi', 'Memutuskan koreksi nilai', 'Layanan akademik', ['akademik']],
        ['mhs.lihat', 'Melihat data mahasiswa', 'Data induk', ['operator', 'fakultas', 'akademik']],
        ['mhs.ubah', 'Mengubah status mahasiswa', 'Data induk', ['operator']],
        ['cuti.putus', 'Memutuskan pengajuan cuti', 'Layanan akademik', ['fakultas']],
        ['lulus.tetap', 'Menetapkan kelulusan', 'Layanan akademik', ['akademik']],
        ['pddikti.lapor', 'Melaporkan data ke PDDikti', 'Laporan', ['akademik']],
        ['dosen.kelola', 'Mengelola dosen dan penugasan', 'Data induk', ['operator', 'fakultas']],
        ['kurikulum.lihat', 'Melihat kurikulum dan mata kuliah', 'Akademik', ['operator', 'akademik']],
        ['kelas.kelola', 'Mengelola kelas dan jadwal', 'Akademik', ['operator']],
        ['periode.kelola', 'Mengatur periode dan kalender', 'Akademik', ['akademik']],
        ['laporan.lihat', 'Melihat laporan agregat', 'Laporan', ['fakultas', 'akademik', 'pimpinan']],
        ['audit.lihat', 'Melihat audit log', 'Sistem', ['operator', 'akademik', 'super']],
        ['sistem.kelola', 'Mengelola pengguna, peran, dan sistem', 'Sistem', ['super']],
    ];

    /* ---------- State awal ---------- */
    function awal() {
        const izin = {};
        IZIN.forEach(([k, , , r]) => {
            izin[k] = Object.fromEntries(Object.keys(PERAN).map((p) => [p, r.includes(p)]));
        });
        return {
            v: 2,
            masuk: false,
            peran: 'mhs',
            fase: 'krs',
            tema: null,
            ciut: false,
            sim: { net: 'normal', penuh: false, konflik: false, ukt: false },
            periode: {
                krs: ['2027-02-01', '2027-02-12'],
                kuliah: ['2027-02-15', '2027-06-18'],
                nilai: ['2027-06-21', '2027-07-16'],
            },
            kebijakan: {
                maks: [
                    [3, 24],
                    [2.5, 21],
                    [2, 18],
                    [0, 15],
                ],
                lulusMin: 'C',
                hadirMin: 75,
                ulang: 'terbaik',
                cutiMaks: 4,
            },
            cuti: [
                {
                    nim: D.MHS.find(
                        (m) => m.prodi === 'SI' && m.angkatan === 2024 && m.status === 'Aktif' && m.krs === 'belum',
                    ).nim,
                    status: 'diajukan',
                    alasan: 'Bekerja penuh waktu selama satu semester.',
                    ket: '',
                    waktu: '2027-02-03 10.05',
                },
            ],
            keberatan: [],
            lulus: {},
            pddikti: {},
            nuptk: {},
            krs: { status: 'draf', kelas: ['IF307-A', 'IF308-A', 'IF309-A'], simpan: '09.41', alasan: '', log: [] },
            kelas: D.KELAS.map((k) => ({ ...k })),
            mhs: {}, // perubahan per NIM: {status, krs, riwayatStatus}
            putus: [
                {
                    nim: D.MHS.find((m) => m.pa === 'D1' && m.krs === 'dikembalikan').nim,
                    hasil: 'dikembalikan',
                    alasan: 'Total SKS terlalu rendah untuk semester ini. Tambahkan Matematika Diskrit atau Kalkulus II.',
                    waktu: '2027-02-03 15.20',
                },
            ],
            absen: {},
            nilai: {
                'IF206-A': {
                    [D.peserta(D.KELAS.find((k) => k.id === 'IF206-A'))[3].nim]: { tugas: 72, uts: 66, uas: 62 },
                },
            },
            statusNilai: {},
            koreksi: [],
            simpanNilai: {
                status: { 'IF206-A': 'terkunci', 'IF206-B': 'dikirim' },
                koreksi: [
                    {
                        id: 'KN-01',
                        kelas: 'IF206-A',
                        nim: D.peserta(D.KELAS.find((k) => k.id === 'IF206-A'))[3].nim,
                        dari: 'BC',
                        ke: 'B',
                        alasan: 'Nilai UAS salah salin dari lembar jawaban.',
                        oleh: 'Dr. Maya Kusumawardani, M.Kom.',
                        waktu: '2027-06-30 10.12',
                        status: 'menunggu',
                    },
                ],
            },
            acara: [
                ['2027-02-01', '2027-02-12', 'Pengisian KRS', 'krs'],
                ['2027-01-18', '2027-02-10', 'Pembayaran UKT', 'info'],
                ['2027-02-15', '2027-06-18', 'Perkuliahan semester genap', 'kuliah'],
                ['2027-04-12', '2027-04-16', 'Ujian Tengah Semester', 'ujian'],
                ['2027-04-29', '2027-04-29', 'Seminar kerja praktik', 'info'],
                ['2027-06-14', '2027-06-18', 'Ujian Akhir Semester', 'ujian'],
                ['2027-06-21', '2027-07-16', 'Pengisian nilai', 'nilai'],
                ['2027-07-19', '2027-07-19', 'KHS diterbitkan', 'nilai'],
                /* Libur nasional dan cuti bersama menurut SKB 3 Menteri untuk 2027 */
                ['2027-02-05', '2027-02-06', 'Libur Imlek', 'libur'],
                ['2027-03-08', '2027-03-08', 'Libur Nyepi', 'libur'],
                ['2027-03-09', '2027-03-15', 'Libur Idulfitri', 'libur'],
                ['2027-03-25', '2027-03-26', 'Libur Wafat Yesus Kristus', 'libur'],
                ['2027-05-01', '2027-05-01', 'Libur Hari Buruh', 'libur'],
                ['2027-05-06', '2027-05-06', 'Libur Kenaikan Yesus Kristus', 'libur'],
                ['2027-05-17', '2027-05-18', 'Libur Iduladha', 'libur'],
                ['2027-05-19', '2027-05-20', 'Libur Waisak', 'libur'],
                ['2027-06-01', '2027-06-01', 'Libur Hari Lahir Pancasila', 'libur'],
                ['2027-08-17', '2027-08-17', 'Libur Hari Kemerdekaan', 'libur'],
            ].map((a, i) => ({ id: 'A' + i, mulai: a[0], selesai: a[1], nama: a[2], jenis: a[3] })),
            notif: [
                [
                    'mhs',
                    'KRS semester genap sudah dibuka',
                    'Pengisian berlangsung sampai 12 Februari 2027.',
                    'krs',
                    '1 Februari 2027, 08.00 WIB',
                    0,
                ],
                [
                    'mhs',
                    'Ruang Metodologi Penelitian pindah',
                    'Kelas IF309-A sekarang di R.302.',
                    'jadwal',
                    '3 Februari 2027, 14.10 WIB',
                    0,
                ],
                [
                    'mhs',
                    'KHS Ganjil 2026/2027 terbit',
                    'IPS semester ini 2,73. Batas SKS semester genap adalah 21.',
                    'nilai',
                    '20 Januari 2027, 09.00 WIB',
                    1,
                ],
                [
                    'dosen',
                    'KRS bimbingan menunggu pemeriksaan',
                    'Batas persetujuan 12 Februari 2027.',
                    'persetujuan',
                    '4 Februari 2027, 07.30 WIB',
                    0,
                ],
                [
                    'dosen',
                    'Penugasan mengajar terbit',
                    'Anda mengampu 4 kelas pada semester genap.',
                    'kelas',
                    '25 Januari 2027, 10.00 WIB',
                    1,
                ],
                [
                    'operator',
                    'Bentrok jadwal ditemukan',
                    'IF212-B dan IF104-B memakai dosen yang sama pada Rabu siang.',
                    'jadwal',
                    '4 Februari 2027, 08.05 WIB',
                    0,
                ],
                [
                    'operator',
                    'Kelas belum punya ruang',
                    'UN104-B perlu ruang sebelum 12 Februari 2027.',
                    'kelas',
                    '3 Februari 2027, 16.00 WIB',
                    0,
                ],
                [
                    'fakultas',
                    'Pengajuan cuti menunggu keputusan',
                    'Satu mahasiswa S1 Sistem Informasi mengajukan cuti semester genap.',
                    'beranda',
                    '3 Februari 2027, 10.05 WIB',
                    0,
                ],
                [
                    'akademik',
                    'Pelaporan PDDikti semester genap',
                    'Periksa kelengkapan data sebelum tahap pertama dilaporkan.',
                    'pddikti',
                    '22 April 2027, 08.00 WIB',
                    0,
                    'kuliah',
                ],
                [
                    'fakultas',
                    'Rekap KRS harian tersedia',
                    'Lihat prodi yang pengisiannya paling lambat.',
                    'krs',
                    '4 Februari 2027, 07.00 WIB',
                    0,
                ],
                [
                    'akademik',
                    'Permintaan koreksi nilai',
                    'Satu permintaan menunggu keputusan Biro Akademik.',
                    'koreksi',
                    '30 Juni 2027, 10.12 WIB',
                    0,
                    'nilai',
                ],
                [
                    'akademik',
                    'Periode KRS genap sudah berjalan',
                    'Berakhir 12 Februari 2027. Pantau prodi yang tertinggal.',
                    'krs',
                    '1 Februari 2027, 08.00 WIB',
                    0,
                    'krs',
                ],
                [
                    'super',
                    'Percobaan masuk gagal berulang',
                    '6 kali gagal pada satu akun operator dalam 10 menit.',
                    'keamanan',
                    '4 Februari 2027, 06.48 WIB',
                    0,
                ],
                [
                    'super',
                    'Batch migrasi MG-07 punya baris gagal',
                    '18 baris perlu diperiksa sebelum dijalankan ulang.',
                    'migrasi',
                    '3 Februari 2027, 22.15 WIB',
                    0,
                ],
                [
                    'pimpinan',
                    'Laporan Ganjil 2026/2027 siap',
                    'Data ditutup pada 22 Januari 2027.',
                    'kinerja',
                    '22 Januari 2027, 16.00 WIB',
                    0,
                ],
            ].map((n, i) => ({
                id: i,
                peran: n[0],
                judul: n[1],
                isi: n[2],
                ke: n[3],
                waktu: n[4],
                baca: !!n[5],
                fase: n[6],
            })),
            audit: [
                [
                    '2027-02-04 08.05',
                    'Sistem',
                    'Periksa jadwal',
                    'IF212-B',
                    'Status',
                    'Belum diperiksa',
                    'Bentrok dosen',
                    'jadwal',
                ],
                [
                    '2027-02-04 06.48',
                    'Sistem',
                    'Blokir sementara akun',
                    'operator.te@kampus.example',
                    'Akses',
                    'Aktif',
                    'Terkunci 15 menit',
                    'keamanan',
                ],
                [
                    '2027-02-03 15.20',
                    'Dr. Maya Kusumawardani, M.Kom.',
                    'Kembalikan KRS',
                    D.MHS.find((m) => m.pa === 'D1' && m.krs === 'dikembalikan').nim,
                    'Status KRS',
                    'Diajukan',
                    'Dikembalikan',
                    'krs',
                ],
                ['2027-02-03 14.10', 'Tri Handoko', 'Ubah ruang kelas', 'IF309-A', 'Ruang', 'R.301', 'R.302', 'jadwal'],
                [
                    '2027-02-02 11.32',
                    'Tri Handoko',
                    'Ubah kapasitas kelas',
                    'IF311-B',
                    'Kapasitas',
                    '30',
                    '35',
                    'jadwal',
                ],
                [
                    '2027-02-01 08.00',
                    'Hendra Saputra',
                    'Buka periode KRS',
                    'Genap 2026/2027',
                    'Status',
                    'Terjadwal',
                    'Berjalan',
                    'periode',
                ],
                [
                    '2027-01-29 13.45',
                    'Agnes Wirawan',
                    'Ubah peran pengguna',
                    'wening.l@kampus.example',
                    'Peran',
                    'Operator Program Studi',
                    'Admin Fakultas',
                    'akses',
                ],
                [
                    '2027-01-22 16.00',
                    'Hendra Saputra',
                    'Tutup periode nilai',
                    'Ganjil 2026/2027',
                    'Status',
                    'Berjalan',
                    'Ditutup',
                    'periode',
                ],
            ].map((a, i) => ({
                id: i,
                waktu: a[0],
                aktor: a[1],
                aksi: a[2],
                objek: a[3],
                kolom: a[4],
                dari: a[5],
                ke: a[6],
                jenis: a[7],
            })),
            pengguna: {},
            tambahPengguna: [],
            prefNotif: { krs: true, jadwal: true, nilai: true, pengumuman: false },
            batch: {},
            integrasi: { sso: true, email: true, lms: false },
            pengaturan: { mfa: true, sesi: '30', bahasa: 'id', zona: 'WIB' },
            filterSimpan: [
                { nama: 'KRS belum diajukan', f: { krs: 'belum' } },
                { nama: 'IPK di bawah 2,50', f: { ipk: 'rendah' } },
            ],
            dokumen: {
                mhs: [
                    ['Kartu Tanda Mahasiswa.pdf', 'Identitas', '18 Agustus 2024', 412],
                    ['Ijazah SMA.pdf', 'Penerimaan', '2 Agustus 2024', 1240],
                    ['Surat Keterangan Aktif.pdf', 'Surat', '12 Januari 2027', 188],
                ],
            },
        };
    }

    let S = awal();
    try {
        const x = JSON.parse(localStorage.getItem(KEY));
        if (x && x.v === 2) S = Object.assign(S, x);
    } catch {}
    D.atur.ulang = S.kebijakan.ulang;
    const subs = new Set();
    let tm;
    const simpan = () => {
        clearTimeout(tm);
        tm = setTimeout(() => {
            try {
                localStorage.setItem(KEY, JSON.stringify(S));
            } catch {}
        }, 200);
    };
    const set = (fn) => {
        fn(S);
        D.atur.ulang = S.kebijakan.ulang;
        subs.forEach((f) => f());
        simpan();
    };

    /* ---------- Toast ---------- */
    const T = { list: [], n: 0 };
    const toast = (teks, urung) => {
        const id = ++T.n;
        T.list.push({ id, teks, urung });
        subs.forEach((f) => f());
        setTimeout(() => tutupToast(id), urung ? 7000 : 4500);
    };
    const tutupToast = (id) => {
        T.list = T.list.filter((t) => t.id !== id);
        subs.forEach((f) => f());
    };

    /* ---------- Server tiruan ---------- */
    const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
    async function server(fn, ms = 550) {
        if (S.sim.net === 'offline') {
            await tunggu(300);
            throw Object.assign(
                new Error('Koneksi terputus. Perubahan belum terkirim. Periksa jaringan, lalu coba lagi.'),
                { jenis: 'offline' },
            );
        }
        await tunggu(S.sim.net === 'lambat' ? 2200 : ms);
        return fn ? fn() : undefined;
    }

    /* ---------- Pembaca ---------- */
    const jamKini = () => {
        const d = new Date();
        return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
    };
    const Q = {
        hariIni: () => HARIINI[S.fase],
        pertemuan: () => (S.fase === 'krs' ? 0 : S.fase === 'nilai' ? 16 : 9),
        kelas: (id) => S.kelas.find((k) => k.id === id),
        mk: (id) => D.MK[id.split('-')[0]],
        dosen: (id) => D.DOSEN.find((d) => d.id === id) || { nama: 'Belum ditentukan' },
        /* Setelah periode KRS ditutup, mahasiswa yang tidak mendaftar menjadi Nonaktif pada semester itu */
        status: (m) =>
            (S.mhs[m.nim] || {}).status ||
            (S.fase !== 'krs' &&
            m.status === 'Aktif' &&
            ((S.mhs[m.nim] || {}).krs || m.krs) === 'belum' &&
            D.hash(m.nim) % 5 === 0
                ? 'Nonaktif'
                : m.status),
        /* Setelah KRS ditutup, yang KRS-nya sah berarti sudah lunas */
        ukt: (m) => {
            const u = m === D.RAKA && S.sim.ukt ? 'Belum lunas' : m.ukt || 'Belum lunas';
            return S.fase !== 'krs' && u === 'Belum lunas' && Q.krsStatus(m) === 'disetujui' ? 'Lunas' : u;
        },
        ipsAkhir: (m) => m.ips[m.ips.length - 1],
        pa: (m) => (S.mhs[m.nim] || {}).pa || m.pa,
        krsStatus: (m) => {
            if (Q.status(m) !== 'Aktif') return 'tidak';
            if (m === D.RAKA) return S.krs.status;
            const x = (S.mhs[m.nim] || {}).krs || m.krs;
            return S.fase !== 'krs' && x !== 'tidak' ? 'disetujui' : x;
        },
        krsKelas: (m) => (m === D.RAKA ? S.krs.kelas : D.krsContoh(m)),
        sks: (ids) => ids.reduce((a, id) => a + Q.mk(id).sks, 0),
        /* Tabel IPS milik kampus tidak boleh melewati batas nasional semester berjalan */
        batas: (m) => {
            const nas = D.batasNas(m.sem),
                ips = Q.ipsAkhir(m);
            return ips == null ? nas : Math.min(nas, S.kebijakan.maks.find(([min]) => ips >= min)[1]);
        },
        cuti: (m) => S.cuti.find((c) => c.nim === m.nim) || { status: '' },
        nuptk: (d) => S.nuptk[d.id] || d.nuptk,
        beban: (id) => S.kelas.filter((k) => k.dosen === id && k.hari).reduce((a, k) => a + D.MK[k.kode].sks, 0),
        /* Pekan dihitung efektif bila minimal tiga hari kerjanya bukan hari libur */
        pekanEfektif: ([a, b]) => {
            let n = 0;
            const libur = S.acara.filter((x) => x.jenis === 'libur');
            for (let d = tgl(a); iso(d) <= b; d.setDate(d.getDate() + 7)) {
                let h = 0;
                for (let i = 0; i < 5; i++) {
                    const x = new Date(d);
                    x.setDate(x.getDate() + i);
                    const s = iso(x);
                    if (s <= b && !libur.some((l) => l.mulai <= s && l.selesai >= s)) h++;
                }
                if (h >= 3) n++;
            }
            return n;
        },
        batasKet: (m) =>
            m.sem <= 2
                ? `Batas nasional semester 1 dan 2 adalah ${D.NAS.awal} SKS`
                : `Dari IPS terakhir ${F.ipk(Q.ipsAkhir(m))}`,
        /* KRS yang sudah pernah disetujui tetap berlaku selama perubahan belum disetujui lagi */
        krsSah: () =>
            Q.status(D.RAKA) !== 'Aktif' ? [] : S.krs.status === 'disetujui' ? S.krs.kelas : S.krs.sah || [],
        isi: (k) => Q.peserta(k).length + (k.tambah || 0),
        bentrok: (k, list) => list.filter((o) => o.id !== k.id && D.tumbuk(o, k)),
        masalah: (k) => {
            const out = [];
            S.kelas.forEach((o) => {
                if (o.id === k.id || !D.tumbuk(o, k)) return;
                if (o.dosen === k.dosen) out.push(`Dosen juga mengajar ${o.id}`);
                if (k.ruang && o.ruang === k.ruang) out.push(`${k.ruang} dipakai ${o.id}`);
            });
            if (k.hari && !k.ruang) out.push('Belum punya ruang');
            return out;
        },
        /* Pemegang kursi: KRS yang diajukan atau disetujui */
        peserta: (k) => {
            const p = D.peserta(k).filter((m) => ['diajukan', 'disetujui'].includes(Q.krsStatus(m))),
                ya =
                    Q.status(D.RAKA) === 'Aktif' &&
                    ((['diajukan', 'disetujui'].includes(S.krs.status) && S.krs.kelas.includes(k.id)) ||
                        Q.krsSah().includes(k.id));
            return ya ? [...p, D.RAKA].sort((a, b) => a.nim.localeCompare(b.nim)) : p;
        },
        izin: (kunci, peran = S.peran) =>
            !kunci ||
            (S.izin ? S.izin[kunci][peran] : (IZIN.find((i) => i[0] === kunci) || ['', '', '', []])[3].includes(peran)),
        notif: () => S.notif.filter((n) => n.peran === S.peran && (!n.fase || n.fase === S.fase)),
        absen: (k, p, m) => {
            const x = ((S.absen[k.id] || {})[p] || {})[m.nim];
            if (x) return x;
            if (p >= Q.pertemuan() && S.fase === 'kuliah') return '';
            const r = D.rng(D.hash(k.id + p + m.nim))();
            return r < 0.9 ? 'H' : r < 0.93 ? 'I' : r < 0.96 ? 'S' : 'A';
        },
        komponen: [
            ['tugas', 'Tugas', 30],
            ['uts', 'UTS', 30],
            ['uas', 'UAS', 40],
        ],
        skor: (k, m) => {
            const x = (S.nilai[k.id] || {})[m.nim] || {},
                r = D.rng(D.hash(k.id + m.nim + 'n')),
                base = 42 + m.ipk * 11,
                g = () => Math.round(D.clamp(base + (r() - 0.4) * 26, 20, 98));
            const o = { tugas: g(), uts: g(), uas: g() },
                u = r();
            if (!S.statusNilai[k.id] && u > 0.55) o.uas = null;
            return { ...o, ...x };
        },
        akhir: (s) =>
            Q.komponen.some(([c]) => s[c] == null || s[c] === '' || !(+s[c] >= 0 && +s[c] <= 100))
                ? null
                : Q.komponen.reduce((a, [c, , w]) => a + (+s[c] * w) / 100, 0),
        riwayatRaka: () => D.RAKA.riwayat,
    };
    S.izin =
        S.izin ||
        Object.fromEntries(
            IZIN.map(([k, , , r]) => [k, Object.fromEntries(Object.keys(PERAN).map((p) => [p, r.includes(p)]))]),
        );

    /* Pemeriksaan satu kelas terhadap pilihan sementara */
    function periksa(k, ids, m = D.RAKA) {
        const c = D.MK[k.kode],
            st = D.ringkasStudi(m.riwayat),
            sudah = st.best[k.kode];
        const dipilih = ids
            .filter((i) => i !== k.id)
            .map(Q.kelas)
            .filter(Boolean);
        if (sudah && D.lulus(sudah.huruf)) return { jenis: 'lulus', teks: `Sudah lulus dengan nilai ${sudah.huruf}` };
        const kurang = c.pra.filter((p) => !D.lulus((st.best[p] || {}).huruf));
        if (kurang.length)
            return {
                jenis: 'prasyarat',
                teks: `Prasyarat belum lulus: ${kurang.map((p) => D.MK[p].nama + (st.best[p] ? ` (nilai ${st.best[p].huruf})` : '')).join(', ')}`,
            };
        const paralel = dipilih.find((o) => o.kode === k.kode);
        if (paralel)
            return { jenis: 'paralel', teks: `Kelas ${paralel.id.split('-')[1]} sudah dipilih`, tukar: paralel.id };
        if (Q.isi(k) >= k.kap && !Q.krsSah().includes(k.id)) {
            const alt = S.kelas.find((o) => o.kode === k.kode && o.id !== k.id && Q.isi(o) < o.kap);
            return {
                jenis: 'penuh',
                teks: alt
                    ? `Kelas penuh. Kelas ${alt.id.split('-')[1]} masih ada ${alt.kap - Q.isi(alt)} kursi`
                    : 'Kelas penuh dan belum ada kelas paralel',
                alt: alt && alt.id,
            };
        }
        const b = dipilih.find((o) => D.tumbuk(o, k));
        if (b)
            return {
                jenis: 'bentrok',
                teks: `Bentrok dengan ${D.MK[b.kode].nama}, ${HARI[b.hari]} ${F.jam(b.mulai)}`,
                dengan: b.id,
            };
        const tot = Q.sks(dipilih.map((o) => o.id)) + c.sks;
        if (tot > Q.batas(m)) return { jenis: 'sks', teks: `Melebihi batas ${Q.batas(m)} SKS (menjadi ${tot} SKS)` };
        return null;
    }

    /* ---------- Aksi ---------- */
    const cap = () => {
        const d = HARIINI[S.fase];
        return `${d} ${jamKini()}`;
    };
    const audit = (s, aksi, objek, kolom, dari, ke, jenis, aktor) =>
        s.audit.unshift({
            id: Date.now() + Math.random(),
            waktu: cap(),
            aktor: aktor || PERAN[s.peran].nama,
            aksi,
            objek,
            kolom,
            dari: String(dari),
            ke: String(ke),
            jenis,
        });
    const kabar = (s, peran, judul, isi, ke) =>
        s.notif.unshift({
            id: Date.now() + Math.random(),
            peran,
            judul,
            isi,
            ke,
            waktu: `${F.tgl(HARIINI[s.fase])}, ${jamKini()} WIB`,
            baca: false,
        });

    const A = {
        fase: (f) =>
            set((s) => {
                /* Status nilai dan koreksi hanya ada pada masa penilaian */
                if (f === 'nilai' && s.fase !== 'nilai') {
                    s.statusNilai = s.simpanNilai.status;
                    s.koreksi = s.simpanNilai.koreksi;
                }
                if (f !== 'nilai' && s.fase === 'nilai') {
                    s.simpanNilai = { status: s.statusNilai, koreksi: s.koreksi };
                    s.statusNilai = {};
                    s.koreksi = [];
                }
                s.fase = f;
                if (f !== 'krs' && s.krs.status !== 'disetujui') {
                    s.krsLama = s.krsLama || { ...s.krs };
                    s.krs = {
                        ...s.krs,
                        status: 'disetujui',
                        otomatis: true,
                        sah: null,
                        kelas: s.krs.sah || [
                            'IF307-A',
                            'IF308-A',
                            'IF309-A',
                            'IF311-A',
                            'IF306-A',
                            'IF351-B',
                            'IF352-A',
                        ],
                    };
                }
                if (f === 'krs' && s.krs.otomatis && s.krsLama) {
                    s.krs = s.krsLama;
                    s.krsLama = null;
                }
            }),
        krs: (fn) =>
            set((s) => {
                fn(s.krs);
                if (S.sim.net !== 'offline') {
                    s.krs.simpan = jamKini();
                    s.krs.belum = false;
                } else s.krs.belum = true;
            }),
        catatKRS: (s, teks) => s.krs.log.unshift({ waktu: `${F.tgl(HARIINI[s.fase])}, ${jamKini()} WIB`, teks }),
        reset: () => {
            const t = S.tema;
            S = awal();
            S.tema = t;
            D.atur.ulang = S.kebijakan.ulang;
            S.izin = Object.fromEntries(
                IZIN.map(([k, , , r]) => [k, Object.fromEntries(Object.keys(PERAN).map((p) => [p, r.includes(p)]))]),
            );
            W.S = S;
            subs.forEach((f) => f());
            simpan();
        },
        ubahMhs: (s, nim, o) => (s.mhs[nim] = { ...s.mhs[nim], ...o }),
        audit,
        kabar,
        cap,
    };

    const W = {
        S,
        set,
        subs,
        F,
        Q,
        A,
        periksa,
        PERAN,
        IZIN,
        FASE,
        HARI,
        BLN,
        HARIINI,
        T,
        toast,
        tutupToast,
        server,
        tunggu,
        tgl,
        iso,
        jamKini,
    };
    window.STORE = W;
})();
