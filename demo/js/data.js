/* Data contoh. Semua nama, NIM, dan angka di sini fiktif dan dibuat tetap (seeded). */
(function () {
    const rng = (seed) => () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const hash = (s) => {
        let h = 2166136261;
        for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
        return h >>> 0;
    };
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    /* ---------- Organisasi ---------- */
    const FAK = [
        { id: 'FT', nama: 'Fakultas Teknik' },
        { id: 'FEB', nama: 'Fakultas Ekonomi dan Bisnis' },
        { id: 'FIK', nama: 'Fakultas Ilmu Kesehatan' },
        { id: 'FISIP', nama: 'Fakultas Ilmu Sosial' },
    ];
    const PRODI = [
        { id: 'IF', kode: '511', nama: 'S1 Informatika', fak: 'FT', n: 180 },
        { id: 'SI', kode: '512', nama: 'S1 Sistem Informasi', fak: 'FT', n: 132 },
        { id: 'TE', kode: '513', nama: 'S1 Teknik Elektro', fak: 'FT', n: 96 },
        { id: 'MN', kode: '521', nama: 'S1 Manajemen', fak: 'FEB', n: 148 },
        { id: 'AK', kode: '522', nama: 'S1 Akuntansi', fak: 'FEB', n: 120 },
        { id: 'KP', kode: '531', nama: 'S1 Keperawatan', fak: 'FIK', n: 92 },
        { id: 'GZ', kode: '532', nama: 'S1 Gizi', fak: 'FIK', n: 64 },
        { id: 'KM', kode: '541', nama: 'S1 Ilmu Komunikasi', fak: 'FISIP', n: 116 },
        { id: 'AP', kode: '542', nama: 'S1 Administrasi Publik', fak: 'FISIP', n: 72 },
    ];

    /* ---------- Kurikulum S1 Informatika ---------- */
    const MK = {};
    const mk = (kode, nama, sks, sem, jenis, pra) => {
        MK[kode] = {
            kode,
            nama,
            sks,
            sem,
            jenis: jenis || 'Wajib',
            pra: pra || [],
            nas: ['UN101', 'UN102', 'UN103', 'UN105'].includes(kode),
        };
    };
    mk('IF101', 'Dasar Pemrograman', 4, 1);
    mk('IF102', 'Pengantar Teknologi Informasi', 3, 1);
    mk('MA101', 'Kalkulus I', 4, 1);
    mk('IF103', 'Logika Informatika', 3, 1);
    mk('UN101', 'Pendidikan Agama', 2, 1);
    mk('UN102', 'Bahasa Indonesia', 2, 1);
    mk('UN103', 'Pancasila', 2, 1);
    mk('IF104', 'Struktur Data', 4, 2, 0, ['IF101']);
    mk('MA102', 'Kalkulus II', 3, 2, 0, ['MA101']);
    mk('MA103', 'Aljabar Linear', 3, 2);
    mk('IF105', 'Matematika Diskrit', 3, 2, 0, ['IF103']);
    mk('IF106', 'Organisasi Komputer', 3, 2);
    mk('UN104', 'Bahasa Inggris', 2, 2);
    mk('UN105', 'Kewarganegaraan', 2, 2);
    mk('IF201', 'Algoritma dan Kompleksitas', 3, 3, 0, ['IF104']);
    mk('IF202', 'Basis Data', 4, 3, 0, ['IF104']);
    mk('IF203', 'Sistem Operasi', 3, 3, 0, ['IF106']);
    mk('IF204', 'Pemrograman Berorientasi Objek', 3, 3, 0, ['IF101']);
    mk('MA201', 'Statistika dan Probabilitas', 3, 3, 0, ['MA101']);
    mk('IF205', 'Interaksi Manusia dan Komputer', 3, 3);
    mk('UN201', 'Kewirausahaan', 2, 3);
    mk('IF206', 'Rekayasa Perangkat Lunak', 3, 4, 0, ['IF204']);
    mk('IF207', 'Jaringan Komputer', 3, 4, 0, ['IF203']);
    mk('IF208', 'Pemrograman Web', 3, 4, 0, ['IF202']);
    mk('IF209', 'Teori Bahasa dan Automata', 3, 4, 0, ['IF105']);
    mk('IF210', 'Metode Numerik', 3, 4, 0, ['MA102']);
    mk('IF211', 'Kecerdasan Buatan', 3, 4, 0, ['IF201']);
    mk('IF212', 'Administrasi Basis Data', 3, 4, 0, ['IF202']);
    mk('IF301', 'Pembelajaran Mesin', 3, 5, 0, ['IF211', 'MA201']);
    mk('IF302', 'Keamanan Informasi', 3, 5, 0, ['IF207']);
    mk('IF303', 'Pemrograman Perangkat Bergerak', 3, 5, 0, ['IF208']);
    mk('IF304', 'Analisis dan Perancangan Sistem', 3, 5, 0, ['IF206']);
    mk('IF305', 'Grafika Komputer', 3, 5, 0, ['MA103']);
    mk('IF306', 'Sistem Terdistribusi', 3, 5, 0, ['IF207']);
    mk('UN301', 'Etika Profesi', 2, 5);
    mk('IF307', 'Manajemen Proyek Perangkat Lunak', 3, 6, 0, ['IF206']);
    mk('IF308', 'Pengujian Perangkat Lunak', 3, 6, 0, ['IF206']);
    mk('IF309', 'Metodologi Penelitian', 2, 6);
    mk('IF310', 'Komputasi Awan', 3, 6, 0, ['IF306']);
    mk('IF311', 'Proyek Perangkat Lunak', 3, 6, 0, ['IF304']);
    mk('IF351', 'Visi Komputer', 3, 6, 'Pilihan', ['IF301']);
    mk('IF352', 'Pengolahan Bahasa Alami', 3, 6, 'Pilihan', ['IF301']);
    mk('IF353', 'Visualisasi Data', 3, 6, 'Pilihan', ['MA201']);
    mk('IF354', 'Pengujian Keamanan', 3, 6, 'Pilihan', ['IF302']);
    mk('IF355', 'Pengembangan Gim', 3, 6, 'Pilihan', ['IF305']);
    mk('IF356', 'Internet of Things', 3, 6, 'Pilihan', ['IF207']);
    mk('IF401', 'Kerja Praktik', 3, 7, 0, ['IF206']);
    mk('IF402', 'Proposal Tugas Akhir', 2, 7, 0, ['IF309']);
    mk('IF403', 'Technopreneurship', 2, 7, 0, ['UN201']);
    mk('UN401', 'Kuliah Kerja Nyata', 3, 7);
    mk('IF404', 'Tugas Akhir', 6, 8, 0, ['IF402']);

    /* ---------- Dosen ---------- */
    const DOSEN = [
        ['Dr. Maya Kusumawardani, M.Kom.', 'Lektor Kepala'],
        ['Dr. Bambang Suryono, M.T.', 'Lektor Kepala'],
        ['Indah Permatasari, M.Kom.', 'Lektor'],
        ['Fajar Nugraha, M.Cs.', 'Asisten Ahli'],
        ['Prof. Dr. Retno Wulandari', 'Profesor'],
        ['Andreas Simanjuntak, M.T.', 'Lektor'],
        ['Nurul Hidayah, M.Kom.', 'Lektor'],
        ['Yosef Tanoto, M.Sc.', 'Asisten Ahli'],
        ['Dewi Anggraini, M.Si.', 'Lektor'],
        ['Rizal Firmansyah, M.Kom.', 'Asisten Ahli'],
        ['Ketut Ariawan, M.T.', 'Lektor'],
        ['Siti Rahmawati, M.Hum.', 'Lektor'],
    ].map(([nama, jabatan], i) => ({
        id: 'D' + (i + 1),
        nuptk: i === 9 ? '' : '99' + String(41205700100000 + i * 1341768213),
        nama,
        jabatan,
        prodi: 'IF',
        status: i === 7 ? 'Dosen tidak tetap' : 'Dosen tetap',
    }));

    /* ---------- Kelas Genap 2026/2027 ---------- */
    /* Slot z: tugas akhir, bimbingan perorangan tanpa jadwal mingguan */
    const SLOT = { z: 0, a: 450, b: 610, c: 780, d: 940 };
    const KELAS =
        `IF307-A 1 1 a R.301 40 31|IF307-B 1 3 c R.301 40 22|IF308-A 0 2 a Lab_A 40 28|IF308-B 0 4 c Lab_A 38 38|IF309-A 4 2 b R.302 45 36|IF310-A 5 3 a Lab_B 35 19
|IF311-A 2 4 a Lab_A 35 30|IF311-B 2 5 a Lab_A 35 17|IF351-A 7 1 b Lab_C 30 30|IF351-B 7 3 b Lab_C 30 12|IF352-A 6 2 c R.303 35 21|IF353-A 8 4 b R.302 35 18
|IF354-A 5 1 c Lab_B 30 14|IF355-A 3 5 c Lab_C 30 11|IF356-A 10 2 a Lab_B 30 16|IF306-A 5 4 b Lab_B 35 20
|IF206-A 0 1 a R.302 40 34|IF206-B 0 3 a R.302 40 27|IF207-A 5 2 a R.301 45 37|IF208-A 2 2 c Lab_A 40 38|IF209-A 9 3 b R.303 40 26|IF209-B 9 5 a R.303 40 19|IF210-A 8 1 b R.303 45 37|IF211-A 6 4 a R.303 45 37|IF212-A 3 4 c Lab_B 40 25|IF212-B 3 3 c Lab_A 40 13
|IF104-A 9 2 a Lab_C 40 33|IF104-B 3 3 c Lab_C 40 21|MA102-A 8 2 a R.303 45 42|MA103-A 8 3 a R.303 45 39|IF105-A 10 4 a R.301 45 40|IF106-A 10 1 c R.301 45 38|UN104-A 11 1 a R.303 45 30|UN104-B 11 4 b - 45 14|UN105-A 11 2 c R.302 45 41|IF404-A 4 0 z Bimbingan 45 0`
            .split('|')
            .map((r) => {
                const [id, d, hari, s, ruang, kap] = r.trim().split(' ');
                const kode = id.split('-')[0],
                    m = MK[kode],
                    mulai = SLOT[s];
                return {
                    id,
                    kode,
                    dosen: 'D' + (+d + 1),
                    hari: +hari,
                    mulai,
                    selesai: +hari ? mulai + m.sks * 50 : 0,
                    ruang: ruang === '-' ? '' : ruang.replace('_', ' '),
                    kap: +kap,
                };
            });
    const RUANG = ['R.301', 'R.302', 'R.303', 'Lab A', 'Lab B', 'Lab C'];

    /* ---------- Skala nilai ---------- */
    const SKALA = [
        ['A', 4, 80],
        ['AB', 3.5, 75],
        ['B', 3, 70],
        ['BC', 2.5, 65],
        ['C', 2, 55],
        ['D', 1, 40],
        ['E', 0, 0],
    ];
    const BOBOT = Object.fromEntries(SKALA.map(([h, b]) => [h, b]));
    const huruf = (n) => SKALA.find(([, , min]) => n >= min)[0];
    const lulus = (h) => h && BOBOT[h] >= 2;

    /* ---------- Mahasiswa ---------- */
    const DEPAN =
        'Aditya Alya Anisa Arif Aulia Ayu Bagas Bella Bima Cahya Citra Daffa Dian Dimas Dinda Eka Elisa Fadhil Farah Fikri Galih Gita Hana Haikal Ilham Intan Irfan Jihan Joshua Kartika Kevin Laras Lestari Lukman Made Maria Mega Michael Nabila Naufal Nadia Nanda Oktavia Putri Putu Rafi Rahma Ratna Reza Rini Rizky Salma Satria Sekar Shinta Tegar Tiara Umar Vania Wahyu Wulan Yoga Yusuf Zahra Zaki'.split(
            ' ',
        );
    const BELAKANG =
        'Adriansyah Amalia Anggara Aritonang Astuti Azzahra Budiman Damayanti Fauzan Febrianti Ginting Gunawan Hakim Halim Handayani Harahap Hartono Hidayat Iskandar Kurniawan Kusuma Lubis Maharani Mahendra Maulana Nasution Ningsih Nugroho Pangestu Pertiwi Prasetyo Pratama Purnomo Puspita Rahayu Ramadhan Rangkuti Safitri Santoso Saputra Saragih Setiawan Siregar Situmorang Suharto Sulistyo Susanto Utami Wibowo Wicaksono Wijaya Wirawan Yulianti Yunus'.split(
            ' ',
        );
    const SEM_KE = { 2026: 2, 2025: 4, 2024: 6, 2023: 8 };
    const PERIODE = [
        'Ganjil 2023/2024',
        'Genap 2023/2024',
        'Ganjil 2024/2025',
        'Genap 2024/2025',
        'Ganjil 2025/2026',
        'Genap 2025/2026',
        'Ganjil 2026/2027',
        'Genap 2026/2027',
    ];
    const namaPeriode = (angkatan, sem) => PERIODE[(angkatan - 2023) * 2 + sem - 1];
    const KUR = Object.values(MK);
    const hitungIPS = (rows) => {
        const s = rows.reduce((a, r) => a + r.sks, 0);
        return s ? rows.reduce((a, r) => a + r.sks * BOBOT[r.huruf], 0) / s : 0;
    };
    /* Kebijakan kampus: nilai terbaik atau nilai terakhir yang masuk IPK saat mengulang. */
    const atur = { ulang: 'terbaik' };
    const ringkasStudi = (riwayat) => {
        const best = {};
        riwayat.forEach((r) => {
            if (!best[r.kode] || atur.ulang === 'terakhir' || BOBOT[r.huruf] > BOBOT[best[r.kode].huruf])
                best[r.kode] = r;
        });
        const all = Object.values(best);
        return {
            ipk: hitungIPS(all),
            sksTempuh: all.reduce((a, r) => a + r.sks, 0),
            sksLulus: all.filter((r) => lulus(r.huruf)).reduce((a, r) => a + r.sks, 0),
            best,
        };
    };
    const MHS = [];
    PRODI.forEach((p) => {
        const r = rng(hash(p.id));
        for (let i = 0; i < p.n; i++) {
            const angkatan = 2023 + Math.floor((i * 4) / p.n),
                k = i - Math.ceil(((angkatan - 2023) * p.n) / 4) + 1;
            const nim = String(angkatan).slice(2) + p.kode + String(k).padStart(4, '0');
            const bakat = clamp(3.18 + (r() + r() + r() - 1.5) * 0.85, 1.7, 3.95);
            const u = r(),
                status = u < 0.93 ? 'Aktif' : u < 0.965 ? 'Cuti' : 'Nonaktif';
            const nama = DEPAN[Math.floor(r() * DEPAN.length)] + ' ' + BELAKANG[Math.floor(r() * BELAKANG.length)];
            const m = {
                nim,
                nama,
                prodi: p.id,
                fak: p.fak,
                angkatan,
                sem: SEM_KE[angkatan],
                status,
                pa: 'D' + (1 + (i % 10)),
            };
            const n = m.sem - 1;
            if (p.id === 'IF') {
                m.riwayat = [];
                KUR.filter((c) => c.sem <= n && c.jenis === 'Wajib').forEach((c) => {
                    const skor = clamp(bakat + (r() + r() - 1) * 1.1, 0, 4);
                    const h =
                        skor >= 3.75
                            ? 'A'
                            : skor >= 3.3
                              ? 'AB'
                              : skor >= 2.8
                                ? 'B'
                                : skor >= 2.3
                                  ? 'BC'
                                  : skor >= 1.7
                                    ? 'C'
                                    : skor >= 1.2
                                      ? 'D'
                                      : 'E';
                    m.riwayat.push({
                        kode: c.kode,
                        nama: c.nama,
                        sks: c.sks,
                        sem: c.sem,
                        huruf: c.kode === 'IF306' && angkatan === 2024 && i % 4 === 1 ? 'D' : h,
                    });
                });
            } else {
                m.ips = Array.from({ length: n }, () => clamp(bakat + (r() - 0.5) * 0.5, 1.2, 4));
            }
            const v = r();
            m.krs =
                status !== 'Aktif'
                    ? 'tidak'
                    : v < 0.41
                      ? 'disetujui'
                      : v < 0.63
                        ? 'diajukan'
                        : v < 0.7
                          ? 'dikembalikan'
                          : v < 0.84
                            ? 'draf'
                            : 'belum';
            MHS.push(m);
        }
    });
    /* Akun contoh: Raka */
    const RAKA = MHS.find((m) => m.prodi === 'IF' && m.angkatan === 2024 && m.nim.endsWith('0042'));
    Object.assign(RAKA, { nama: 'Raka Adiputra', status: 'Aktif', pa: 'D1', krs: 'draf' });
    const nilaiRaka = 'AB A B AB A A A|AB B B AB B A A|B AB B A BC A AB|A B AB D B AB B|AB B A B C E A'
        .split('|')
        .map((s) => s.split(' '));
    RAKA.riwayat = [];
    nilaiRaka.forEach((arr, i) =>
        KUR.filter((c) => c.sem === i + 1).forEach((c, j) =>
            RAKA.riwayat.push({ kode: c.kode, nama: c.nama, sks: c.sks, sem: i + 1, huruf: arr[j] }),
        ),
    );
    MHS.forEach((m) => {
        if (m.riwayat) {
            const s = ringkasStudi(m.riwayat);
            m.ipk = s.ipk;
            m.sks = s.sksLulus;
            m.ips = Array.from({ length: m.sem - 1 }, (_, i) => hitungIPS(m.riwayat.filter((x) => x.sem === i + 1)));
        } else {
            m.ipk = m.ips.reduce((a, b) => a + b, 0) / m.ips.length;
            m.sks = Math.round((m.sem - 1) * 20 * (0.86 + m.ipk / 30));
        }
    });
    const byNim = Object.fromEntries(MHS.map((m) => [m.nim, m]));

    /* Bimbingan Dr. Maya: susun agar antreannya realistis */
    const bimbingan = MHS.filter((m) => m.prodi === 'IF' && m.pa === 'D1' && m.sem < 8 && m.status === 'Aktif');
    const pola = [
        'diajukan',
        'disetujui',
        'diajukan',
        'belum',
        'diajukan',
        'disetujui',
        'draf',
        'diajukan',
        'disetujui',
        'dikembalikan',
        'diajukan',
        'disetujui',
        'belum',
        'diajukan',
    ];
    bimbingan.filter((m) => m !== RAKA).forEach((m, i) => (m.krs = pola[i % pola.length]));

    /* Batas nasional, Permendiktisaintek 39/2025 Pasal 15 dan 18, serta batas masa studi Pasal 23 */
    const NAS = { awal: 20, lanjut: 24, antara: 9, sksLulus: 144, ipkLulus: 2, maksSem: 16 };
    const batasNas = (sem) => (sem <= 2 ? NAS.awal : NAS.lanjut);
    const batasSKS = (ips, sem) => Math.min(batasNas(sem), ips >= 3 ? 24 : ips >= 2.5 ? 21 : ips >= 2 ? 18 : 15);
    const tumbuk = (a, b) => a.hari === b.hari && a.mulai < b.selesai && b.mulai < a.selesai;

    /* KRS contoh tiap mahasiswa S1 Informatika. Daftar peserta kelas dibentuk dari sini,
     jadi KRS, kursi, dan daftar hadir selalu cocok satu sama lain. */
    const KRSM = {},
        PESERTA = Object.fromEntries(KELAS.map((k) => [k.id, []]));
    const susunKRS = (m) => {
        const r = rng(hash(m.nim + 'krs')),
            st = ringkasStudi(m.riwayat),
            max = batasSKS(m.ips[m.ips.length - 1], m.sem),
            out = [];
        let sks = 0,
            pilihan = 0;
        KELAS.filter((k) => MK[k.kode].sem <= m.sem && !lulus((st.best[k.kode] || {}).huruf))
            .map((k) => {
                const c = MK[k.kode];
                return [
                    (c.jenis === 'Pilihan' ? 1 : c.sem === m.sem ? 0 : 0.5) +
                        r() * 0.45 -
                        (PENUH.includes(k.id) ? 0.2 : 0),
                    k,
                ];
            })
            .sort((a, b) => a[0] - b[0])
            .forEach(([, k]) => {
                const c = MK[k.kode];
                if (
                    sks + c.sks > max ||
                    PESERTA[k.id].length >= k.kap ||
                    (c.jenis === 'Pilihan' && pilihan >= 6) ||
                    out.some((o) => o.kode === k.kode || tumbuk(o, k)) ||
                    !c.pra.every((p) => lulus((st.best[p] || {}).huruf))
                )
                    return;
                out.push(k);
                sks += c.sks;
                if (c.jenis === 'Pilihan') pilihan += c.sks;
            });
        KRSM[m.nim] = out.map((k) => k.id);
        out.forEach((k) => PESERTA[k.id].push(m));
    };
    const PENUH = ['IF351-A', 'IF308-B'],
        anak = MHS.filter((m) => m.prodi === 'IF' && m.status === 'Aktif' && m !== RAKA),
        duluan = (m) => ['diajukan', 'disetujui'].includes(m.krs);
    anak.filter(duluan).forEach(susunKRS);
    PENUH.forEach((id) => {
        const k = KELAS.find((x) => x.id === id);
        k.kap = PESERTA[id].length;
    });
    anak.filter((m) => !duluan(m)).forEach(susunKRS);
    Object.values(PESERTA).forEach((l) => l.sort((a, b) => a.nim.localeCompare(b.nim)));
    const krsContoh = (m) => KRSM[m.nim] || [];
    const peserta = (k) => PESERTA[k.id] || [];

    /* Biaya kuliah: yang sudah mengajukan KRS pasti sudah lunas atau dapat keringanan */
    MHS.forEach((m) => {
        const v = hash(m.nim + 'ukt') % 100;
        m.ukt = v < 6 ? 'Keringanan' : duluan(m) || m === RAKA || v < 55 ? 'Lunas' : 'Belum lunas';
    });

    /* Calon lulusan semester ganjil 2026/2027. Kolom kampus: tugas akhir, bebas tanggungan */
    const CALON = [
        ['0011', 'Amanda Wijaya', 146, 3.62, 9, 1, 1],
        ['0023', 'Bayu Setiawan', 144, 3.08, 9, 1, 1],
        ['0037', 'Clara Situmorang', 145, 3.31, 9, 1, 0],
        ['0052', 'Dito Prasetyo', 141, 2.74, 9, 1, 1],
        ['0068', 'Erika Maharani', 144, 3.77, 9, 1, 1],
        ['0084', 'Fajri Ramadhan', 144, 2.41, 9, 0, 1],
    ].map(([n, nama, sks, ipk, sem, ta, bebas]) => ({
        nim: '22511' + n,
        nama,
        sks,
        ipk,
        sem,
        ta: !!ta,
        bebas: !!bebas,
    }));

    /* Tren per periode (agregat contoh) */
    const TREN = {};
    FAK.forEach((f, i) => {
        const r = rng(hash(f.id + 'tren'));
        let a = [3.05, 3.12, 3.2, 3.02][i],
            t = [71, 76, 81, 68][i],
            n = [340, 230, 130, 160][i];
        TREN[f.id] = PERIODE.slice(0, 7).map((p) => {
            a = clamp(a + (r() - 0.42) * 0.07, 2.8, 3.6);
            t = clamp(t + (r() - 0.4) * 3.4, 55, 94);
            n = Math.round(n * (1 + (r() - 0.32) * 0.07));
            return { periode: p, ipk: a, tepat: t, aktif: n };
        });
    });

    window.DATA = {
        rng,
        hash,
        clamp,
        FAK,
        PRODI,
        MK,
        KUR,
        DOSEN,
        KELAS,
        RUANG,
        SKALA,
        BOBOT,
        huruf,
        lulus,
        MHS,
        byNim,
        RAKA,
        PERIODE,
        namaPeriode,
        hitungIPS,
        ringkasStudi,
        batasSKS,
        batasNas,
        NAS,
        atur,
        CALON,
        tumbuk,
        krsContoh,
        peserta,
        TREN,
    };
})();
