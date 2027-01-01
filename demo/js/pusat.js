/* Layar Admin Akademik, Super Admin, dan Pimpinan. */
(function () {
    const {
        html,
        useState,
        useMemo,
        cx,
        Icon,
        Btn,
        Badge,
        Input,
        Select,
        Cari,
        Saklar,
        Tabs,
        Dialog,
        Pesan,
        Kosong,
        Card,
        Kepala,
        Orang,
        Tabel,
        Garis,
        Batang,
        Kolom,
        Tumpuk,
        unduh,
        useTunda,
        Hero,
        SisaWaktu,
        TugasBaris,
        rekapKRS,
        barKRS,
        pendekP,
    } = UI;
    const W = STORE,
        { F, Q, A, set } = W,
        D = DATA;
    const fakKRS = () =>
        D.FAK.map((f) => {
            const r = rekapKRS(D.MHS.filter((m) => m.fak === f.id));
            return { ...f, r, p: ((r.disetujui + r.diajukan) / r.total) * 100 };
        });

    /* ---------- Admin Akademik ---------- */
    const BerandaAk = ({ ke }) => {
        const S = W.S,
            f = fakKRS(),
            kor = S.koreksi.filter((k) => k.status === 'menunggu').length,
            h = Q.hariIni(),
            r = rekapKRS(D.MHS);
        return html`<${Hero}
                sapa="Selamat bekerja, Pak Hendra"
                teks=${`${F.hariTgl(h)}. Memantau 4 fakultas dan 9 program studi.`}
            />
            <div class="sela">
                <${Card} judul="Perlu perhatian Anda"
                    ><ul class="daftar">
                        ${kor > 0 && html`<${TugasBaris} ikon="nilai" nada="k" judul=${`${kor} permintaan koreksi nilai`} ket="Nilai terkunci hanya berubah setelah Anda putuskan." tombol="Periksa" aksi=${() => ke('koreksi')} />`}<${TugasBaris}
                            ikon="periode"
                            judul=${`Periode ${W.FASE.find((x) => x[0] === S.fase)[1]} berakhir ${SisaWaktu(S.periode[S.fase][1])}`}
                            ket=${F.rentang(...S.periode[S.fase])}
                            tombol="Atur periode"
                            aksi=${() => ke('periode')}
                        /></ul
                ><//>
                <div class="utama-sisi">
                    <div class="tumpukan">
                        <${Card}
                            judul="Mahasiswa yang sudah mengajukan KRS"
                            ket="Persentase dari mahasiswa aktif tiap fakultas"
                            aksi=${html`<${Btn} v="polos" kecil onClick=${() => ke('krs')}>Rincian prodi<//>`}
                            ><${Batang}
                                max=${100}
                                fmt=${F.pct}
                                data=${f.map((x) => ({ t: x.nama, v: x.p, ket: `${x.r.disetujui + x.r.diajukan} dari ${x.r.total} mahasiswa` }))}
                        /><//>
                        <${Card}
                            judul="Agenda akademik"
                            aksi=${html`<${Btn} v="polos" kecil onClick=${() => ke('kalender')}>Buka kalender<//>`}
                            ><${UI.AcaraDekat} n=${4}
                        /><//>
                    </div>
                    <div class="tumpukan">
                        <${Card} judul="Status KRS universitas"><${Tumpuk} data=${barKRS(r)} label="Status KRS" /><//
                        ><${Card} judul="Kebijakan yang berlaku"
                            ><dl class="dl">
                                <dt>Semester 1 dan 2</dt>
                                <dd>Maksimal ${D.NAS.awal} SKS</dd>
                                <dt>Mulai semester 3</dt>
                                <dd>
                                    ${S.kebijakan.maks[0][1]} SKS untuk IPS ${F.ipk(S.kebijakan.maks[0][0])} ke atas
                                </dd>
                                <dt>Syarat ujian</dt>
                                <dd>Hadir ${S.kebijakan.hadirMin}%</dd>
                                <dt>Nilai lulus</dt>
                                <dd>Minimal ${S.kebijakan.lulusMin}</dd>
                            </dl><//
                        >
                    </div>
                </div>
            </div>`;
    };
    const Periode = () => {
        const S = W.S,
            [v, setV] = useState(null),
            [g, setG] = useState({}),
            [ub, setUb] = useState(null),
            h = Q.hariIni();
        const T = [
            ['krs', 'Pengisian KRS', 'Mahasiswa mengisi dan Dosen PA menyetujui'],
            [
                'kuliah',
                'Perkuliahan',
                `${Q.pekanEfektif(S.periode.kuliah)} pekan efektif setelah dikurangi libur nasional, untuk 16 pertemuan termasuk UTS dan UAS`,
            ],
            ['nilai', 'Penilaian', 'Dosen mengirim nilai, prodi mengunci'],
        ];
        const periksa = () => {
            const x = {};
            if (!v[0] || !v[1]) x.b = 'Isi kedua tanggal.';
            else if (v[0] > v[1]) x.b = 'Tanggal selesai harus setelah tanggal mulai.';
            else {
                const lain = T.map((t) => t[0])
                    .filter((k) => k !== ub)
                    .find((k) => S.periode[k][0] <= v[1] && S.periode[k][1] >= v[0]);
                if (lain)
                    x.b = `Bertabrakan dengan ${T.find((t) => t[0] === lain)[1].toLowerCase()}, ${F.rentang(...S.periode[lain])}.`;
            }
            return x;
        };
        const kena = ub === 'krs' ? D.MHS.filter((m) => Q.status(m) === 'Aktif').length : 0;
        const [simpan, sibuk, galat] = useTunda(async () => {
            await W.server(null, 600);
            set((s) => {
                const l = s.periode[ub];
                A.audit(
                    s,
                    'Ubah periode',
                    T.find((t) => t[0] === ub)[1],
                    'Tanggal',
                    F.rentang(...l),
                    F.rentang(...v),
                    'periode',
                );
                s.periode[ub] = [...v];
                const a = s.acara.find((x) => x.jenis === ub && x.mulai === l[0]);
                if (a) {
                    a.mulai = v[0];
                    a.selesai = v[1];
                }
                if (ub === 'krs') A.kabar(s, 'mhs', 'Periode KRS berubah', `Sekarang ${F.rentang(...v)}.`, 'krs');
            });
            setUb(null);
            W.toast('Periode diperbarui');
        });
        return html`<${Kepala}
                judul="Periode akademik"
                ket="Tahun akademik 2026/2027. KRS, presensi, dan nilai hanya terbuka pada tanggal di bawah ini."
            />
            <${Card} judul="Semester genap 2026/2027" aksi=${html`<${Badge} t="sukses">Berjalan<//>`}
                ><ul class="daftar">
                    ${T.map(([k, t, d]) => {
                        const [a, b] = S.periode[k],
                            st =
                                h > b
                                    ? ['netral', 'Selesai', 'cek']
                                    : h >= a
                                      ? ['info', 'Berjalan', 'jam']
                                      : ['netral', 'Terjadwal', 'jadwal'];
                        return html`<li style=${{ flexWrap: 'wrap' }}>
                            <div class="isi" style=${{ flexBasis: '200px' }}><b>${t}</b><small>${d}</small></div>
                            <span style=${{ fontWeight: 500 }}>${F.rentang(a, b)}</span
                            ><${Badge} t=${st[0]} ikon=${st[2]}>${st[1]}<//
                            ><${Btn}
                                kecil
                                onClick=${() => {
                                    setUb(k);
                                    setV([...S.periode[k]]);
                                    setG({});
                                }}
                                aria-label=${`Ubah tanggal ${t}`}
                                >Ubah tanggal<//
                            >
                        </li>`;
                    })}
                </ul><//
            >
            <div class="card rapat" style=${{ marginTop: 'var(--sela)' }}>
                <div class="card-h"><h2>Semester sebelumnya</h2></div>
                <${Tabel}
                    label="Semester"
                    data=${D.PERIODE.slice(0, 7)
                        .reverse()
                        .map((p) => ({
                            id: p,
                            nama: p,
                            n: D.FAK.reduce((a, f) => a + D.TREN[f.id].find((x) => x.periode === p).aktif, 0),
                        }))}
                    kolom=${[
                        { k: 'nama', t: 'Semester', r: (x) => html`<b>${x.nama}</b>` },
                        { k: 'n', t: 'Mahasiswa aktif', num: 1, r: (x) => F.ang(x.n) },
                        { k: 's', t: 'Status', urut: false, r: () => html`<${Badge} ikon="aman">Ditutup<//>` },
                    ]}
                />
            </div>
            ${
                ub &&
                html`<${Dialog}
                    judul=${`Ubah tanggal ${T.find((t) => t[0] === ub)[1].toLowerCase()}`}
                    onTutup=${() => setUb(null)}
                    kaki=${(t) =>
                        html`<${Btn} onClick=${t}>Batal<//
                            ><${Btn}
                                v="utama"
                                sibuk=${sibuk}
                                onClick=${() => {
                                    const x = periksa();
                                    setG(x);
                                    if (!x.b) simpan();
                                }}
                                >Simpan tanggal<//
                            >`}
                    ><div class="tumpukan">
                        <div class="grid2">
                            <${Input}
                                label="Mulai"
                                type="date"
                                value=${v[0]}
                                onVal=${(x) => {
                                    setV([x, v[1]]);
                                    setG({});
                                }}
                            /><${Input}
                                label="Selesai"
                                type="date"
                                value=${v[1]}
                                onVal=${(x) => {
                                    setV([v[0], x]);
                                    setG({});
                                }}
                                galat=${g.b}
                            />
                        </div>
                        ${kena > 0 && html`<${Pesan} judul=${`${F.ang(kena)} mahasiswa aktif terpengaruh`}>Mereka mendapat notifikasi setelah tanggal disimpan.<//>`}${ub === 'kuliah' && v[0] && v[1] && v[0] <= v[1] && Q.pekanEfektif(v) < 16 && html`<${Pesan} t="awas" judul=${`Hanya ${Q.pekanEfektif(v)} pekan efektif`}>16 pertemuan butuh 16 pekan. Mundurkan tanggal selesai atau siapkan kuliah pengganti.<//>`}${galat && html`<${Pesan} t="bahaya" judul=${galat} />`}
                    </div><//
                >`
            }`;
    };
    const Kalender = () => {
        const [ed, setEd] = useState(null),
            [g, setG] = useState(''),
            J = [
                ['krs', 'KRS'],
                ['kuliah', 'Perkuliahan'],
                ['ujian', 'Ujian'],
                ['nilai', 'Nilai'],
                ['libur', 'Libur'],
                ['info', 'Kegiatan lain'],
            ],
            u = (o) => {
                setEd({ ...ed, ...o });
                setG('');
            };
        return html`<${Kepala}
                judul="Kalender akademik"
                ket="Kegiatan di sini tampil di kalender semua mahasiswa dan dosen."
                aksi=${html`<${Btn} v="utama" ikon="plus" onClick=${() => setEd({ nama: '', mulai: Q.hariIni(), selesai: Q.hariIni(), jenis: 'info' })}>Tambah kegiatan<//>`}
            /><${UI.Kalender} kelola=${(a) => setEd({ ...a })} /> ${
                ed &&
                html`<${Dialog}
                    judul=${ed.id ? 'Ubah kegiatan' : 'Tambah kegiatan'}
                    onTutup=${() => {
                        setEd(null);
                        setG('');
                    }}
                    kaki=${(t) =>
                        html`${
                                ed.id &&
                                html`<${Btn}
                                    v="polos"
                                    ikon="hapus"
                                    onClick=${() => {
                                        const lama = W.S.acara.find((a) => a.id === ed.id);
                                        set((s) => {
                                            s.acara = s.acara.filter((a) => a.id !== ed.id);
                                            A.audit(
                                                s,
                                                'Hapus kegiatan',
                                                lama.nama,
                                                'Tanggal',
                                                F.rentang(lama.mulai, lama.selesai),
                                                'Dihapus',
                                                'periode',
                                            );
                                        });
                                        setEd(null);
                                        W.toast('Kegiatan dihapus', () => set((s) => s.acara.push(lama)));
                                    }}
                                    >Hapus kegiatan<//
                                >`
                            }<${Btn} onClick=${t}>Batal<//
                            ><${Btn}
                                v="utama"
                                onClick=${() => {
                                    if (ed.nama.trim().length < 3) return setG('Isi nama kegiatan.');
                                    if (!ed.mulai || !ed.selesai || ed.mulai > ed.selesai)
                                        return setG('Tanggal selesai harus sama dengan atau setelah tanggal mulai.');
                                    set((s) => {
                                        if (ed.id)
                                            Object.assign(
                                                s.acara.find((a) => a.id === ed.id),
                                                ed,
                                            );
                                        else s.acara.push({ ...ed, id: 'A' + Date.now() });
                                        A.audit(
                                            s,
                                            ed.id ? 'Ubah kegiatan' : 'Tambah kegiatan',
                                            ed.nama,
                                            'Tanggal',
                                            ed.id ? 'Tersimpan' : 'Kosong',
                                            F.rentang(ed.mulai, ed.selesai),
                                            'periode',
                                        );
                                    });
                                    setEd(null);
                                    W.toast('Kegiatan tersimpan');
                                }}
                                >Simpan kegiatan<//
                            >`}
                    ><div class="tumpukan">
                        <${Input} label="Nama kegiatan" value=${ed.nama} onVal=${(x) => u({ nama: x })} />
                        <div class="grid2">
                            <${Input}
                                label="Mulai"
                                type="date"
                                value=${ed.mulai}
                                onVal=${(x) => u({ mulai: x })}
                            /><${Input}
                                label="Selesai"
                                type="date"
                                value=${ed.selesai}
                                onVal=${(x) => u({ selesai: x })}
                            />
                        </div>
                        <${Select}
                            label="Jenis"
                            value=${ed.jenis}
                            onVal=${(x) => u({ jenis: x })}
                            opsi=${J}
                        />${g && html`<p class="galat" role="alert"><${Icon} n="awas" s=${14} />${g}</p>`}
                    </div><//
                >`
            }`;
    };
    const Koreksi = () => {
        const S = W.S,
            [tolak, setTolak] = useState(null),
            [al, setAl] = useState(''),
            [g, setG] = useState(''),
            nm = (k) => {
                const m = k.nim ? D.byNim[k.nim] : Q.peserta(Q.kelas(k.kelas))[3];
                return m;
            };
        const putus = (k, st, ket) => {
            const m = nm(k);
            set((s) => {
                const x = s.koreksi.find((i) => i.id === k.id);
                x.status = st;
                x.ket = ket;
                x.nim = m.nim;
                if (m === D.RAKA && st === 'disetujui')
                    A.kabar(
                        s,
                        'mhs',
                        `Nilai ${D.MK[k.kelas.split('-')[0]].nama} dikoreksi`,
                        `${k.dari} menjadi ${k.ke}.`,
                        'nilai',
                    );
                if (st === 'disetujui') {
                    const t = D.SKALA.find((q) => q[0] === k.ke)[2] || 0;
                    s.nilai[k.kelas] = { ...s.nilai[k.kelas], [m.nim]: { tugas: t, uts: t, uas: t } };
                }
                A.audit(
                    s,
                    st === 'disetujui' ? 'Setujui koreksi nilai' : 'Tolak koreksi nilai',
                    `${k.kelas}, ${m.nim}`,
                    'Nilai',
                    k.dari,
                    st === 'disetujui' ? k.ke : k.dari,
                    'nilai',
                );
                A.kabar(
                    s,
                    'dosen',
                    st === 'disetujui' ? 'Koreksi nilai disetujui' : 'Koreksi nilai ditolak',
                    `${k.kelas}, ${m.nama}.${ket ? ' ' + ket : ''}`,
                    'kelas',
                );
            });
            W.toast(st === 'disetujui' ? 'Koreksi disetujui dan nilai diperbarui' : 'Koreksi ditolak');
        };
        const l = [...S.koreksi].sort((a, b) => (a.status === 'menunggu' ? 0 : 1) - (b.status === 'menunggu' ? 0 : 1));
        return html`<${Kepala}
                judul="Koreksi nilai"
                ket="Setiap keputusan tercatat di riwayat perubahan bersama alasannya."
            />${!l.length && html`<${Card}><${Kosong} ikon="nilai" judul="Belum ada permintaan koreksi">Permintaan muncul setelah dosen mengajukan koreksi pada nilai yang sudah terkunci.<//><//>`}
            <div class="tumpukan">
                ${l.map((k) => {
                    const m = nm(k);
                    return html`<section class="card" key=${k.id}>
                        <div class="baris antara" style=${{ marginBottom: '16px' }}>
                            <${Orang}
                                nama=${m.nama}
                                sub=${`${m.nim}, ${UI.namaKelas(Q.kelas(k.kelas))}`}
                            />${k.status === 'menunggu' ? html`<${Badge} t="info" ikon="jam">Menunggu keputusan<//>` : k.status === 'disetujui' ? html`<${Badge} t="sukses">Disetujui<//>` : html`<${Badge} t="bahaya">Ditolak<//>`}
                        </div>
                        <div class="beda" style=${{ fontSize: '1.125rem', marginBottom: '12px' }}>
                            <del><b>${k.dari}</b></del
                            ><${Icon} n="kanan" s=${16} /><ins><b>${k.ke}</b></ins>
                        </div>
                        <p>${k.alasan}</p>
                        <p class="kecil redup" style=${{ marginTop: '4px' }}>Diajukan ${k.oleh}, ${F.tgl(k.waktu)}</p>
                        ${k.ket && html`<p class="kecil" style=${{ marginTop: '8px' }}>Alasan penolakan: ${k.ket}</p>`}${k.status === 'menunggu' && html`<div class="baris" style=${{ marginTop: '16px' }}><${Btn} v="utama" ikon="cek" onClick=${() => putus(k, 'disetujui')}>Setujui koreksi<//><${Btn} onClick=${() => setTolak(k)}>Tolak<//></div>`}
                    </section>`;
                })}
            </div>
            ${
                tolak &&
                html`<${Dialog}
                    judul="Tolak koreksi nilai?"
                    onTutup=${() => setTolak(null)}
                    kaki=${(t) =>
                        html`<${Btn} onClick=${t}>Batal<//
                            ><${Btn}
                                v="bahaya"
                                onClick=${() => {
                                    if (al.trim().length < 10)
                                        return setG('Tulis alasan minimal 10 karakter untuk dosen pengampu.');
                                    putus(tolak, 'ditolak', al.trim());
                                    setTolak(null);
                                    setAl('');
                                }}
                                >Tolak koreksi<//
                            >`}
                    ><${Input}
                        area
                        label="Alasan penolakan"
                        value=${al}
                        onVal=${(v) => {
                            setAl(v);
                            setG('');
                        }}
                        galat=${g}
                /><//>`
            }`;
    };
    /* Aturan nasional hanya ditampilkan. Kampus mengatur sisanya di dalam batas itu. */
    const NASIONAL = [
        ['Semester 1 dan 2', 'Maksimal 20 SKS per semester', 'Pasal 18'],
        ['Mulai semester 3', 'Maksimal 24 SKS per semester', 'Pasal 18'],
        ['Semester antara', 'Maksimal 9 SKS', 'Pasal 18'],
        ['Beban 1 SKS', '45 jam belajar per semester', 'Pasal 15'],
        ['Lulus sarjana', 'Minimal 144 SKS dan IPK 2,00', 'Pasal 18 dan 30'],
        ['Masa studi sarjana', 'Paling lama 16 semester untuk studi penuh waktu', 'Pasal 23'],
        ['Bobot nilai', 'A 4, B 3, C 2, D 1, E 0. Nilai antara boleh ditambahkan', 'Pasal 28'],
        ['Tugas akhir', 'Skripsi, prototipe, proyek, atau bentuk sejenis', 'Pasal 18'],
    ];
    const Kebijakan = () => {
        const S = W.S,
            [v, setV] = useState(() => JSON.parse(JSON.stringify(S.kebijakan))),
            [g, setG] = useState(''),
            ubah = JSON.stringify(v) !== JSON.stringify(S.kebijakan);
        const kena = useMemo(
            () =>
                D.MHS.filter(
                    (m) =>
                        m.ips.length &&
                        Q.status(m) === 'Aktif' &&
                        Math.min(D.batasNas(m.sem), (v.maks.find(([a]) => Q.ipsAkhir(m) >= a) || [0, 0])[1]) !==
                            Q.batas(m),
                ).length,
            [v, S.kebijakan],
        );
        const cek = () => {
            if (v.maks.some(([, b], i) => !(b >= 1 && b <= D.NAS.lanjut) || (i && b > v.maks[i - 1][1])))
                return 'Batas SKS harus 1 sampai 24 dan tidak boleh lebih besar untuk IPS yang lebih rendah.';
            if (!(v.hadirMin >= 0 && v.hadirMin <= 100)) return 'Kehadiran harus 0 sampai 100 persen.';
            if (!(v.cutiMaks >= 0 && v.cutiMaks <= 8)) return 'Batas cuti harus 0 sampai 8 semester.';
            return '';
        };
        const NAMA = {
                maks: 'Batas SKS',
                hadirMin: 'Kehadiran minimal',
                ulang: 'Nilai saat mengulang',
                cutiMaks: 'Batas cuti',
            },
            teks = (k, x) => (k === 'maks' ? x.map((y) => y[1]).join(', ') : x);
        return html`<${Kepala}
                judul="Kebijakan akademik"
                ket="Aturan nasional dikunci. Kebijakan kampus bisa diubah selama tidak melewatinya."
            />
            <${Card}
                judul="Aturan nasional"
                ket="Permendiktisaintek Nomor 39 Tahun 2025, diubah dengan Nomor 10 Tahun 2026"
                aksi=${html`<${Badge} ikon="aman">Dikunci<//>`}
                ><dl class="aturan">
                    ${NASIONAL.map(
                        ([t, d, p]) =>
                            html`<div>
                                <dt>${t}</dt>
                                <dd>${d}<small>${p}</small></dd>
                            </div>`,
                    )}
                </dl><//
            >
            <h2 style=${{ margin: '32px 0 16px' }}>Kebijakan kampus</h2>
            <div class="utama-sisi">
                <${Card}
                    judul="Batas SKS menurut IPS terakhir"
                    ket="Berlaku mulai semester 3. Angka awal adalah contoh."
                    ><div class="tumpukan">
                        ${v.maks.map(
                            ([a, b], i) =>
                                html`<div class="baris antara" key=${i}>
                                    <label for=${'maks' + i} style=${{ flex: 1 }}
                                        >IPS
                                        ${i === 0 ? `${F.ipk(a)} ke atas` : i === v.maks.length - 1 ? `di bawah ${F.ipk(v.maks[i - 1][0])}` : `${F.ipk(a)} sampai ${F.ipk(v.maks[i - 1][0] - 0.01)}`}</label
                                    >
                                    <div class="field" style=${{ width: '120px' }}>
                                        <input
                                            id=${'maks' + i}
                                            type="number"
                                            min="1"
                                            max="24"
                                            value=${b}
                                            onInput=${(e) => {
                                                const n = JSON.parse(JSON.stringify(v));
                                                n.maks[i][1] = +e.target.value;
                                                setV(n);
                                                setG('');
                                            }}
                                        />
                                    </div>
                                    <span>SKS</span>
                                </div>`,
                        )}
                    </div><//
                >
                <${Card} judul="Aturan lain"
                    ><div class="tumpukan">
                        <${Input}
                            label="Kehadiran minimal untuk ujian (%)"
                            type="number"
                            min="0"
                            max="100"
                            value=${v.hadirMin}
                            onVal=${(x) => {
                                setV({ ...v, hadirMin: +x });
                                setG('');
                            }}
                        /><${Select}
                            label="Nilai saat mengulang"
                            value=${v.ulang}
                            onVal=${(x) => setV({ ...v, ulang: x })}
                            opsi=${[
                                ['terbaik', 'Pakai nilai terbaik'],
                                ['terakhir', 'Pakai nilai terakhir'],
                            ]}
                        /><${Input}
                            label="Cuti paling banyak (semester)"
                            type="number"
                            min="0"
                            max="8"
                            value=${v.cutiMaks}
                            onVal=${(x) => {
                                setV({ ...v, cutiMaks: +x });
                                setG('');
                            }}
                        /></div
                ><//>
            </div>
            ${
                ubah &&
                html`<div class="massal">
                    <span
                        >${kena ? `Batas SKS ${F.ang(kena)} mahasiswa berubah` : 'Ada perubahan yang belum disimpan'}</span
                    ><${Btn}
                        kecil
                        onClick=${() => {
                            setV(JSON.parse(JSON.stringify(S.kebijakan)));
                            setG('');
                        }}
                        >Batalkan<//
                    ><${Btn}
                        kecil
                        onClick=${() => {
                            const e = cek();
                            if (e) return setG(e);
                            const lama = S.kebijakan;
                            set((s) => {
                                Object.keys(NAMA)
                                    .filter((k) => JSON.stringify(lama[k]) !== JSON.stringify(v[k]))
                                    .forEach((k) =>
                                        A.audit(
                                            s,
                                            'Ubah kebijakan akademik',
                                            'Semua program studi',
                                            NAMA[k],
                                            teks(k, lama[k]),
                                            teks(k, v[k]),
                                            'periode',
                                        ),
                                    );
                                s.kebijakan = JSON.parse(JSON.stringify(v));
                            });
                            W.toast('Kebijakan tersimpan');
                        }}
                        >Simpan kebijakan<//
                    >
                </div>`
            }${g && html`<p class="galat" role="alert" style=${{ marginTop: '12px' }}><${Icon} n="awas" s=${14} />${g}</p>`}`;
    };

    /* ---------- Kelulusan ---------- */
    const syarat = (c) => [
        ['nas', `${c.sks} dari 144 SKS`, c.sks >= D.NAS.sksLulus],
        ['nas', `IPK ${F.ipk(c.ipk)}, minimal 2,00`, c.ipk >= D.NAS.ipkLulus],
        ['nas', `Semester ${c.sem}, paling lama ${D.NAS.maksSem}`, c.sem <= D.NAS.maksSem],
        ['kmp', 'Tugas akhir dinyatakan lulus', c.ta],
        ['kmp', 'Bebas tanggungan perpustakaan dan keuangan', c.bebas],
    ];
    const Kelulusan = () => {
        const S = W.S,
            [nim, setNim] = useState(null),
            [no, setNo] = useState(''),
            [g, setG] = useState(''),
            c = nim && D.CALON.find((x) => x.nim === nim),
            l = c && (S.lulus[c.nim] || {}),
            siap = c && syarat(c).every((x) => x[2]);
        const st = (x) => {
            const y = S.lulus[x.nim];
            return y
                ? y.no
                    ? ['sukses', 'Ijazah siap dicetak']
                    : ['info', 'Menunggu nomor ijazah', 'jam']
                : syarat(x).every((z) => z[2])
                  ? ['info', 'Siap ditetapkan', 'cek']
                  : ['awas', 'Syarat belum lengkap'];
        };
        const Daftar = ({ j }) =>
            html`<ul class="cek-l">
                ${syarat(c)
                    .filter((x) => x[0] === j)
                    .map(
                        ([, t, v]) =>
                            html`<li class=${!v && 'no'}>
                                <${Icon} n=${v ? 'cek' : 'tutup'} />${t}<span class="sr"
                                    >${v ? ', terpenuhi' : ', belum terpenuhi'}</span
                                >
                            </li>`,
                    )}
            </ul>`;
        return html`<${Kepala} judul="Kelulusan" ket="Calon lulusan S1 Informatika, yudisium Februari 2027" />
            <div class="card rapat">
                <${Tabel}
                    label="Calon lulusan"
                    data=${D.CALON}
                    kunci=${(x) => x.nim}
                    onBaris=${(x) => {
                        setNim(x.nim);
                        setNo('');
                        setG('');
                    }}
                    kolom=${[
                        { k: 'nama', t: 'Mahasiswa', r: (x) => html`<${Orang} nama=${x.nama} sub=${x.nim} />` },
                        { k: 'sks', t: 'SKS lulus', num: 1 },
                        { k: 'ipk', t: 'IPK', num: 1, r: (x) => F.ipk(x.ipk) },
                        { k: 'sem', t: 'Semester', num: 1 },
                        {
                            k: 's',
                            t: 'Status',
                            nilai: (x) => st(x)[1],
                            r: (x) => {
                                const y = st(x);
                                return html`<${Badge} t=${y[0]} ikon=${y[2]}>${y[1]}<//>`;
                            },
                        },
                    ]}
                />
            </div>
            ${
                c &&
                html`<${Dialog}
                    jenis="laci"
                    judul=${c.nama}
                    onTutup=${() => setNim(null)}
                    kaki=${
                        !l.tgl &&
                        html`<${Btn}
                            v="utama"
                            disabled=${!siap}
                            onClick=${() => {
                                set((s) => {
                                    s.lulus[c.nim] = { tgl: Q.hariIni() };
                                    A.audit(s, 'Tetapkan kelulusan', c.nim, 'Status', 'Aktif', 'Lulus', 'mhs');
                                });
                                W.toast(`${c.nama} ditetapkan lulus`);
                            }}
                            >Tetapkan lulus<//
                        >`
                    }
                    ><div class="tumpukan">
                        <${Orang} nama=${c.nama} s=${52} sub=${`${c.nim}, S1 Informatika`} />
                        <section>
                            <h3 style=${{ marginBottom: '8px' }}>Syarat nasional</h3>
                            <${Daftar} j="nas" />
                        </section>
                        <section>
                            <h3 style=${{ marginBottom: '8px' }}>Syarat kampus</h3>
                            <${Daftar} j="kmp" />
                        </section>
                        ${!l.tgl && !siap && html`<p class="bantu">Kelulusan bisa ditetapkan setelah semua syarat terpenuhi.</p>`}
                        ${l.tgl && html`<${Pesan} t="sukses" judul=${`Lulus pada ${F.tgl(l.tgl)}`}>${l.no ? `Nomor ijazah nasional ${l.no}. Ijazah, transkrip, dan SKPI siap dicetak.` : 'Minta nomor ijazah nasional (PISN) dari sistem kementerian, lalu catat di bawah.'}<//>`}
                        ${
                            l.tgl &&
                            !l.no &&
                            html`<div class="tumpukan">
                                <${Input}
                                    label="Nomor ijazah nasional"
                                    value=${no}
                                    onVal=${(x) => {
                                        setNo(x);
                                        setG('');
                                    }}
                                    galat=${g}
                                    bantu="Salin persis dari sistem kementerian"
                                />
                                <div>
                                    <${Btn}
                                        v="utama"
                                        onClick=${() => {
                                            if (no.trim().length < 6)
                                                return setG('Isi nomor lengkap dari sistem kementerian.');
                                            set((s) => {
                                                s.lulus[c.nim].no = no.trim();
                                                A.audit(
                                                    s,
                                                    'Catat nomor ijazah',
                                                    c.nim,
                                                    'Nomor ijazah nasional',
                                                    'Kosong',
                                                    no.trim(),
                                                    'mhs',
                                                );
                                            });
                                            W.toast('Nomor ijazah tersimpan');
                                        }}
                                        >Simpan nomor<//
                                    >
                                </div>
                            </div>`
                        }
                    </div><//
                >`
            }`;
    };

    /* ---------- Pelaporan PDDikti ---------- */
    const tambahBulan = (s, n) => {
        const d = W.tgl(s),
            h = d.getDate();
        d.setDate(1);
        d.setMonth(d.getMonth() + n);
        d.setDate(Math.min(h, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
        return W.iso(d);
    };
    const Pddikti = () => {
        const S = W.S,
            h = Q.hariIni(),
            kls = S.kelas,
            mhs = D.MHS,
            n = (s) => mhs.filter((m) => Q.status(m) === s).length,
            aktif = mhs.filter((m) => Q.status(m) === 'Aktif'),
            akhir = `${S.periode.kuliah[1].slice(0, 4)}-10-31`;
        const soal = kls.filter((k) => Q.masalah(k).length),
            tanpa = D.DOSEN.filter((d) => !Q.nuptk(d)),
            krsBelum = aktif.filter((m) => Q.krsStatus(m) !== 'disetujui').length,
            kunci = kls.filter((k) => S.statusNilai[k.id] === 'terkunci').length,
            lulus = Object.keys(S.lulus).length,
            tanpaNo = Object.values(S.lulus).filter((x) => !x.no).length,
            ukt = aktif.filter((m) => Q.ukt(m) === 'Belum lunas').length;
        const T = [
            {
                id: 'awal',
                judul: 'Tahap 1, awal semester',
                tenggat: tambahBulan(S.periode.kuliah[0], 2),
                buka: S.fase !== 'krs',
                tunggu: 'Dibuka setelah periode KRS ditutup.',
                baris: [
                    [
                        'Kelas kuliah S1 Informatika',
                        `${kls.length} kelas`,
                        soal.length ? `${soal.length} kelas masih bentrok atau belum punya ruang` : '',
                    ],
                    [
                        'Dosen pengajar',
                        `${D.DOSEN.length} dosen`,
                        tanpa.length ? `${tanpa.map((d) => d.nama).join(', ')} belum punya NUPTK` : '',
                    ],
                    [
                        'KRS',
                        `${F.ang(aktif.length - krsBelum)} mahasiswa`,
                        krsBelum ? `${F.ang(krsBelum)} KRS belum disetujui` : '',
                    ],
                    [
                        'Aktivitas kuliah mahasiswa',
                        `${F.ang(n('Aktif'))} aktif, ${n('Cuti')} cuti, ${n('Nonaktif')} nonaktif`,
                        '',
                    ],
                ],
            },
            {
                id: 'akhir',
                judul: 'Tahap 2, akhir semester',
                tenggat: tambahBulan(S.periode.kuliah[1], 2),
                buka: S.fase === 'nilai',
                tunggu: 'Dibuka pada masa penilaian.',
                baris: [
                    [
                        'Nilai kelas S1 Informatika',
                        `${kunci} dari ${kls.length} kelas terkunci`,
                        kunci < kls.length ? `${kls.length - kunci} kelas belum dikunci prodi` : '',
                    ],
                    [
                        'Aktivitas akhir dengan IPS dan IPK',
                        `${F.ang(aktif.length)} mahasiswa`,
                        kunci < kls.length ? 'Menunggu semua nilai terkunci' : '',
                    ],
                    [
                        'Mahasiswa lulus atau keluar',
                        `${lulus + mhs.filter((m) => !['Aktif', 'Cuti', 'Nonaktif'].includes(Q.status(m))).length} mahasiswa`,
                        tanpaNo ? `${tanpaNo} lulusan belum punya nomor ijazah nasional` : '',
                    ],
                    [
                        'Biaya kuliah mahasiswa',
                        `${F.ang(aktif.length)} mahasiswa`,
                        ukt ? `${F.ang(ukt)} pembayaran belum tercatat` : '',
                    ],
                ],
            },
        ];
        return html`<${Kepala}
                judul="Pelaporan PDDikti"
                ket=${`Genap 2026/2027. Batas akhir pelaporan semester ini ${F.tgl(akhir)}.`}
            />
            <div class="tumpukan" style=${{ gap: 'var(--sela)' }}>
                ${T.map((t) => {
                    const s = S.pddikti[t.id] || {},
                        m = t.baris.filter((b) => b[2]).length,
                        lewat = !s.waktu && h > t.tenggat;
                    return html`<${Card}
                        key=${t.id}
                        judul=${t.judul}
                        ket=${`Tenggat ${F.tgl(t.tenggat)}, dua bulan setelah kuliah ${t.id === 'awal' ? 'dimulai' : 'berakhir'}`}
                        aksi=${s.waktu ? html`<${Badge} t="sukses">Sudah dilaporkan<//>` : lewat ? html`<${Badge} t="bahaya">Lewat ${F.sisa(t.tenggat, h)} hari<//>` : html`<${Badge} t=${t.buka ? 'info' : 'netral'} ikon="jam">${t.buka ? SisaWaktu(t.tenggat) : 'Belum dibuka'}<//>`}
                    >
                        <ul class="daftar">
                            ${t.baris.map(
                                ([a, b, c]) =>
                                    html`<li>
                                        <span class=${cx('ik-b', !t.buka ? '' : c ? 'k' : 't')}
                                            ><${Icon} n=${!t.buka ? 'jam' : c ? 'awas' : 'cek'}
                                        /></span>
                                        <div class="isi">
                                            <b>${a}</b><small>${b}${t.buka && c ? `. ${c}` : ''}</small>
                                        </div>
                                    </li>`,
                            )}
                        </ul>
                        ${
                            s.waktu
                                ? html`<p class="kecil redup" style=${{ marginTop: '16px' }}>
                                      Dicatat ${F.tgl(s.waktu)} pukul ${s.waktu.slice(11)} WIB bersama SPTJM.
                                  </p>`
                                : !t.buka
                                  ? html`<p class="kecil redup" style=${{ marginTop: '16px' }}>${t.tunggu}</p>`
                                  : html`<div style=${{ marginTop: '16px' }}>
                                        <${Saklar}
                                            label="SPTJM sudah ditandatangani pimpinan"
                                            bantu="Surat pertanggungjawaban mutlak atas kebenaran data"
                                            on=${!!s.sptjm}
                                            onVal=${(v) =>
                                                set((x) => {
                                                    x.pddikti[t.id] = { ...s, sptjm: v };
                                                })}
                                        />
                                        <div class="baris" style=${{ marginTop: '12px' }}>
                                            <${Btn}
                                                v="utama"
                                                disabled=${m > 0 || !s.sptjm}
                                                onClick=${() => {
                                                    set((x) => {
                                                        x.pddikti[t.id] = { ...s, waktu: A.cap() };
                                                        A.audit(
                                                            x,
                                                            'Catat pelaporan PDDikti',
                                                            t.judul,
                                                            'Status',
                                                            'Belum',
                                                            'Sudah dilaporkan',
                                                            'periode',
                                                        );
                                                    });
                                                    W.toast('Pelaporan dicatat');
                                                }}
                                                >Catat sudah dilaporkan<//
                                            >${m > 0 && html`<span class="kecil redup">${m} bagian perlu dilengkapi dulu.</span>`}
                                        </div>
                                    </div>`
                        }<//
                    >`;
                })}
            </div>`;
    };

    /* ---------- Pimpinan dan laporan ---------- */
    const DEF = {
        ipk: [
            'Rata-rata IPS',
            'Rata-rata IPS semua mahasiswa aktif pada semester itu, dibobot jumlah mahasiswa per fakultas.',
        ],
        tepat: [
            'Lulus tepat waktu',
            'Persentase lulusan yang selesai paling lama 8 semester, dari semua lulusan pada semester itu.',
        ],
        aktif: [
            'Mahasiswa aktif',
            'Mahasiswa dengan KRS disetujui pada semester itu. Cuti dan nonaktif tidak dihitung.',
        ],
    };
    const gab = (i, k, f) => {
        const l = D.FAK.filter((x) => !f || x.id === f).map((x) => D.TREN[x.id][i]),
            n = l.reduce((a, x) => a + x.aktif, 0);
        return k === 'aktif' ? n : l.reduce((a, x) => a + x[k] * x.aktif, 0) / n;
    };
    const fmtI = { ipk: F.ipk, tepat: (v) => F.pct(v), aktif: F.ang };
    const Beda = ({ k, a, b }) => {
        const d = a - b,
            naik = d >= 0,
            t = k === 'ipk' ? F.des(Math.abs(d), 2) : k === 'tepat' ? `${F.des(Math.abs(d))} poin` : F.ang(Math.abs(d)),
            nol = /^0([,.]0+)?( poin)?$/.test(t);
        return html`<span
            class="kecil"
            style=${{ fontWeight: 600, color: nol ? 'var(--text-muted)' : naik ? 'var(--success)' : 'var(--danger)' }}
            >${nol ? 'Tidak berubah' : `${naik ? 'Naik' : 'Turun'} ${t}`}</span
        >`;
    };
    const Pilihan = ({ v, setV, fak }) =>
        html`<${Select}
                label="Semester"
                value=${v.p}
                onVal=${(x) => setV({ ...v, p: +x })}
                opsi=${D.PERIODE.slice(1, 7)
                    .map((p, i) => [i + 1, p])
                    .reverse()}
            />${fak && html`<${Select} label="Unit" value=${v.f} onVal=${(x) => setV({ ...v, f: x })} opsi=${[['', 'Semua fakultas'], ...D.FAK.map((f) => [f.id, f.nama])]} />`}`;
    const BerandaPim = ({ ke }) => {
        const [v, setV] = useState({ p: 6, f: '' }),
            p = D.PERIODE[v.p],
            lalu = D.PERIODE[v.p - 1],
            kr = ['ipk', 'tepat', 'aktif'],
            terbaik = [...D.FAK]
                .map((f) => ({ f, d: D.TREN[f.id][v.p].tepat - D.TREN[f.id][Math.max(0, v.p - 2)].tepat }))
                .sort((a, b) => a.d - b.d)[0];
        return html`<${Hero}
                sapa="Selamat datang, Prof. Surya"
                teks=${`Ringkasan akademik ${p}. Data ditutup 22 Januari 2027 pukul 16.00 WIB.`}
            />
            <div class="sela">
                <section class="card">
                    <div class="saring antara" style=${{ padding: 0, marginBottom: '20px' }}>
                        <${Pilihan} v=${v} setV=${setV} fak /><${Btn}
                            ikon="unduh"
                            onClick=${() => unduh('ringkasan-akademik.csv', [['Semester', 'Unit', ...kr.map((k) => DEF[k][0])], ...D.PERIODE.slice(0, 7).map((x, i) => [x, v.f || 'Semua', ...kr.map((k) => fmtI[k](gab(i, k, v.f)))])])}
                            >Unduh ringkasan<//
                        >
                    </div>
                    <div class="grid3 ind3">
                        ${kr.map(
                            (k) =>
                                html`<div>
                                    <span class="redup kecil">${DEF[k][0]}</span>
                                    <p class="angka" style=${{ margin: '8px 0' }}>${fmtI[k](gab(v.p, k, v.f))}</p>
                                    <${Beda} k=${k} a=${gab(v.p, k, v.f)} b=${gab(v.p - 1, k, v.f)} />
                                    <span class="kecil redup">dari ${lalu}</span>
                                    <details>
                                        <summary>Definisi</summary>
                                        <p>${DEF[k][1]}</p>
                                    </details>
                                </div>`,
                        )}
                    </div>
                </section>
                <div class="utama-sisi">
                    <${Card}
                        judul="Apakah lulusan makin tepat waktu?"
                        ket=${v.f ? D.FAK.find((f) => f.id === v.f).nama : 'Semua fakultas'}
                        ><${Garis}
                            seri=${[{ nama: 'Lulus tepat waktu', data: D.PERIODE.slice(0, 7).map((_, i) => gab(i, 'tepat', v.f)), warna: 'var(--g1)' }]}
                            label=${D.PERIODE.slice(0, 7)}
                            pendek=${pendekP}
                            min=${50}
                            max=${100}
                            langkah=${10}
                            fmt=${F.pct}
                            t=${240}
                    /><//>
                    <div class="tumpukan">
                        <${Card} judul="Perlu dibahas"
                            ><p>
                                ${terbaik.d < 0 ? html`<b>${terbaik.f.nama}</b> turun ${F.des(Math.abs(terbaik.d))} poin pada kelulusan tepat waktu dibanding dua semester sebelumnya.` : html`Semua fakultas naik atau bertahan pada kelulusan tepat waktu dibanding dua semester sebelumnya. Kenaikan terkecil ada di <b>${terbaik.f.nama}</b>, ${F.des(terbaik.d)} poin.`}
                            </p>
                            <div style=${{ marginTop: '16px' }}>
                                <${Btn} onClick=${() => ke('fakultas')}>Bandingkan fakultas<//>
                            </div><//
                        ><${Card} judul="Pengisian KRS saat ini"
                            ><${Batang}
                                max=${100}
                                fmt=${F.pct}
                                data=${fakKRS().map((x) => ({ t: x.nama.replace('Fakultas ', ''), v: x.p }))}
                        /><//>
                    </div>
                </div>
            </div>`;
    };
    const Fakultas = () => {
        const [v, setV] = useState({ p: 6 }),
            [k, setK] = useState('tepat'),
            rg = { ipk: [2.8, 3.6, 0.2], tepat: [50, 100, 25], aktif: [0, 500, 250] }[k];
        const l = D.FAK.map((f) => ({ ...f, d: D.TREN[f.id].map((x) => x[k]) })).sort((a, b) => b.d[v.p] - a.d[v.p]);
        return html`<${Kepala}
                judul="Perbandingan fakultas"
                ket="Skala sumbu dibuat sama supaya bisa dibandingkan langsung."
                aksi=${html`<${Btn} ikon="unduh" onClick=${() => unduh(`fakultas-${k}.csv`, [['Fakultas', ...D.PERIODE.slice(0, 7)], ...l.map((f) => [f.nama, ...f.d.map(fmtI[k])])])}>Unduh data<//>`}
            />
            <div class="card saring antara" style=${{ marginBottom: 'var(--sela)' }}>
                <${Tabs}
                    seg
                    label="Indikator"
                    value=${k}
                    onVal=${setK}
                    opsi=${[
                        ['tepat', 'Lulus tepat waktu'],
                        ['ipk', 'Rata-rata IPS'],
                        ['aktif', 'Mahasiswa aktif'],
                    ]}
                /><${Pilihan} v=${v} setV=${setV} />
            </div>
            <div class="utama-sisi">
                <${Card} judul=${`${DEF[k][0]}, ${D.PERIODE[v.p]}`} ket=${DEF[k][1]}
                    ><${Batang} max=${rg[1]} fmt=${fmtI[k]} data=${l.map((f) => ({ t: f.nama, v: f.d[v.p] }))} /><//
                ><${Card} judul=${`Perubahan dari ${D.PERIODE[v.p - 1]}`}
                    ><ul class="krs-r">
                        ${l.map((f) => html`<li><span>${f.nama}</span><${Beda} k=${k} a=${f.d[v.p]} b=${f.d[v.p - 1]} /></li>`)}
                    </ul><//
                >
            </div>
            <div class="grid2" style=${{ marginTop: 'var(--sela)' }}>
                ${l.map((f) => html`<${Card} judul=${f.nama} key=${f.id}><${Garis} seri=${[{ nama: DEF[k][0], data: f.d, warna: 'var(--g1)' }]} label=${D.PERIODE.slice(0, 7)} pendek=${pendekP} min=${rg[0]} max=${rg[1]} langkah=${rg[2]} fmt=${fmtI[k]} t=${150} /><//>`)}
            </div>`;
    };
    const Kinerja = () => {
        const S = W.S,
            luas = S.peran !== 'fakultas',
            [f, setF] = useState(luas ? '' : 'FT'),
            l = D.MHS.filter((m) => (!f || m.fak === f) && ['Aktif', 'Cuti'].includes(Q.status(m))),
            bin = [
                ['< 2,00', 0, 2],
                ['2,00–2,49', 2, 2.5],
                ['2,50–2,99', 2.5, 3],
                ['3,00–3,49', 3, 3.5],
                ['3,50–4,00', 3.5, 4.01],
            ].map(([t, a, b]) => ({ t, v: l.filter((m) => m.ipk >= a && m.ipk < b).length }));
        const pr = D.PRODI.filter((p) => !f || p.fak === f).map((p) => {
                const m = l.filter((x) => x.prodi === p.id);
                return {
                    id: p.id,
                    nama: p.nama,
                    fak: D.FAK.find((x) => x.id === p.fak).nama,
                    n: m.length,
                    ipk: m.reduce((a, x) => a + x.ipk, 0) / m.length,
                    r: (m.filter((x) => x.ipk < 2.5).length / m.length) * 100,
                    t: (m.filter((x) => x.ipk >= 3.5).length / m.length) * 100,
                };
            }),
            rendah = l.filter((m) => m.ipk < 2.5).length;
        return html`<${Kepala}
                judul=${S.peran === 'pimpinan' ? 'Kinerja akademik' : 'Laporan akademik'}
                ket="Data agregat, tanpa identitas mahasiswa. Diperbarui 4 Februari 2027 pukul 07.00 WIB."
                aksi=${html`<${Btn} ikon="unduh" onClick=${() => unduh('kinerja-prodi.csv', [['Program studi', 'Fakultas', 'Mahasiswa', 'Rata-rata IPK', 'IPK di bawah 2,50', 'IPK 3,50 ke atas'], ...pr.map((p) => [p.nama, p.fak, p.n, F.ipk(p.ipk), F.pct(p.r), F.pct(p.t)])])}>Unduh laporan<//>`}
            />
            ${luas && html`<div class="card saring" style=${{ marginBottom: 'var(--sela)' }}><${Select} label="Fakultas" value=${f} onVal=${setF} opsi=${[['', 'Semua fakultas'], ...D.FAK.map((x) => [x.id, x.nama])]} /></div>`}
            <${Card}
                judul=${`${F.ang(rendah)} dari ${F.ang(l.length)} mahasiswa punya IPK di bawah 2,50`}
                ket="Jumlah mahasiswa per rentang IPK"
                ><${Kolom}
                    t=${190}
                    label="Sebaran IPK"
                    satuan="mahasiswa"
                    data=${bin.map((b, i) => ({ ...b, w: i < 2 ? 'var(--g3)' : 'var(--g1)' }))}
                />
                <p class="kecil redup" style=${{ marginTop: '12px' }}>Oranye menandai IPK di bawah 2,50.</p><//
            >
            <div class="card rapat" style=${{ marginTop: 'var(--sela)' }}>
                <${Tabel}
                    label="Kinerja program studi"
                    data=${pr}
                    per=${10}
                    urut=${['ipk', -1]}
                    kolom=${[
                        {
                            k: 'nama',
                            t: 'Program studi',
                            r: (p) => html`<b>${p.nama}</b><br /><span class="redup">${p.fak}</span>`,
                        },
                        { k: 'n', t: 'Mahasiswa', num: 1 },
                        { k: 'ipk', t: 'Rata-rata IPK', num: 1, r: (p) => F.ipk(p.ipk) },
                        { k: 'r', t: 'IPK di bawah 2,50', num: 1, r: (p) => F.pct(p.r) },
                        { k: 't', t: 'IPK 3,50 ke atas', num: 1, r: (p) => F.pct(p.t) },
                    ]}
                />
            </div>`;
    };

    /* ---------- Super Admin ---------- */
    const semuaUser = () => {
        const S = W.S,
            staf = Object.entries(W.PERAN)
                .filter(([k]) => !['mhs', 'dosen'].includes(k))
                .map(([k, p]) => ({ id: p.email, nama: p.nama, email: p.email, peran: k, unit: p.unit }));
        const dsn = D.DOSEN.map((d, i) => {
            const e = i
                ? d.nama
                      .replace(/^(Prof\. |Dr\. )+/, '')
                      .replace(/,.*/, '')
                      .toLowerCase()
                      .split(' ')
                      .slice(0, 2)
                      .join('.') + '@kampus.example'
                : W.PERAN.dosen.email;
            return { id: e, nama: d.nama, email: e, peran: 'dosen', unit: 'S1 Informatika' };
        });
        const mh = D.MHS.filter((m) => m.prodi === 'IF')
            .slice(90, 116)
            .concat(D.RAKA)
            .filter((m, i, a) => a.indexOf(m) === i)
            .map((m) => ({
                id: m.nim,
                nama: m.nama,
                email: m === D.RAKA ? W.PERAN.mhs.email : m.nim + '@mhs.kampus.example',
                peran: 'mhs',
                unit: 'S1 Informatika',
            }));
        return [...S.tambahPengguna, ...staf, ...dsn, ...mh].map((u) => ({
            ...u,
            mfa: u.peran !== 'mhs',
            aktif: true,
            ...S.pengguna[u.id],
        }));
    };
    const BerandaSup = ({ ke }) => {
        const S = W.S,
            u = semuaUser(),
            sehat = [
                ['Aplikasi web', 'sukses', 'Normal'],
                ['Basis data', 'sukses', 'Normal'],
                ['Antrean tugas', 'awas', '42 tugas menunggu'],
                ['Penyimpanan dokumen', 'sukses', 'Normal'],
            ];
        return html`<${Hero}
                sapa="Selamat bekerja, Agnes"
                teks=${`${F.hariTgl(Q.hariIni())}. Satu layanan perlu dipantau.`}
            />
            <div class="sela">
                <${Card} judul="Perlu ditangani"
                    ><ul class="daftar">
                        <${TugasBaris}
                            ikon="aman"
                            nada="m"
                            judul="Percobaan masuk gagal berulang"
                            ket="6 kali gagal pada operator.te@kampus.example dalam 10 menit."
                            tombol="Periksa"
                            aksi=${() => ke('keamanan')}
                        />${!(S.batch['MG-07'] || {}).ok && html`<${TugasBaris} ikon="migrasi" nada="k" judul="18 baris gagal di batch MG-07" ket="Riwayat nilai angkatan 2019. Data lain di batch ini belum diterapkan." tombol="Buka batch" aksi=${() => ke('migrasi')} />`}
                    </ul><//
                >
                <div class="utama-sisi">
                    <div class="tumpukan">
                        <${Card} judul="Kondisi layanan"
                            ><ul class="daftar">
                                ${sehat.map(
                                    ([n, t, s]) =>
                                        html`<li>
                                            <div class="isi"><b>${n}</b></div>
                                            <${Badge} t=${t}>${s}<//>
                                        </li>`,
                                )}
                            </ul><//
                        >
                        <${Card} judul="Aktivitas administratif terakhir"
                            ><ul class="daftar">
                                ${S.audit
                                    .filter((a) => ['akses', 'keamanan', 'sistem'].includes(a.jenis))
                                    .slice(0, 5)
                                    .map(
                                        (a) =>
                                            html`<li>
                                                <div class="isi">
                                                    <b>${a.aksi}</b
                                                    ><small
                                                        >${a.objek}. ${a.aktor}, ${F.tglP(a.waktu)}
                                                        ${a.waktu.slice(11)}</small
                                                    >
                                                </div>
                                            </li>`,
                                    )}
                            </ul><//
                        >
                    </div>
                    <${Card}
                        judul="Akun per peran"
                        aksi=${html`<${Btn} v="polos" kecil onClick=${() => ke('pengguna')}>Kelola<//>`}
                        ><${Batang}
                            data=${Object.entries(W.PERAN).map(([k, p]) => ({ t: p.label, v: u.filter((x) => x.peran === k).length }))}
                    /><//>
                </div>
            </div>`;
    };
    const Pengguna = () => {
        const [q, setQ] = useState(''),
            [r, setR] = useState(''),
            [ed, setEd] = useState(null),
            [g, setG] = useState({}),
            l = semuaUser().filter(
                (u) => (u.nama + u.email).toLowerCase().includes(q.toLowerCase()) && (!r || u.peran === r),
            ),
            opsiR = Object.entries(W.PERAN).map(([k, p]) => [k, p.label]);
        const [simpan, sibuk, galat] = useTunda(async () => {
            await W.server(null, 500);
            const baru = !ed.id;
            set((s) => {
                if (baru) {
                    s.tambahPengguna.unshift({
                        id: ed.email,
                        nama: ed.nama.trim(),
                        email: ed.email,
                        peran: ed.peran,
                        unit: ed.unit || 'Belum ditentukan',
                    });
                    A.audit(s, 'Tambah pengguna', ed.email, 'Peran', 'Kosong', W.PERAN[ed.peran].label, 'akses');
                } else {
                    const lama = semuaUser().find((x) => x.id === ed.id);
                    s.pengguna[ed.id] = { peran: ed.peran, aktif: ed.aktif, mfa: ed.mfa };
                    if (lama.peran !== ed.peran)
                        A.audit(
                            s,
                            'Ubah peran pengguna',
                            ed.email,
                            'Peran',
                            W.PERAN[lama.peran].label,
                            W.PERAN[ed.peran].label,
                            'akses',
                        );
                    if (lama.aktif !== ed.aktif)
                        A.audit(
                            s,
                            ed.aktif ? 'Aktifkan akun' : 'Nonaktifkan akun',
                            ed.email,
                            'Akses',
                            lama.aktif ? 'Aktif' : 'Nonaktif',
                            ed.aktif ? 'Aktif' : 'Nonaktif',
                            'akses',
                        );
                    if (lama.mfa !== ed.mfa)
                        A.audit(
                            s,
                            'Ubah verifikasi dua langkah',
                            ed.email,
                            'MFA',
                            lama.mfa ? 'Aktif' : 'Mati',
                            ed.mfa ? 'Aktif' : 'Mati',
                            'keamanan',
                        );
                }
            });
            setEd(null);
            W.toast(baru ? 'Undangan akun dibuat' : 'Akun diperbarui');
        });
        return html`<${Kepala}
                judul="Pengguna"
                ket="Contoh akun dari semua peran"
                aksi=${html`<${Btn}
                    v="utama"
                    ikon="plus"
                    onClick=${() => {
                        setG({});
                        setEd({ nama: '', email: '', peran: 'operator', unit: '', aktif: true, mfa: true });
                    }}
                    >Tambah pengguna<//
                >`}
            />
            <div class="card rapat">
                <div class="saring">
                    <${Cari} value=${q} onVal=${setQ} label="Cari pengguna" ph="Cari nama atau email" /><${Select}
                        label="Peran"
                        value=${r}
                        onVal=${setR}
                        opsi=${[['', 'Semua peran'], ...opsiR]}
                    />
                </div>
                <${Tabel}
                    label="Pengguna"
                    data=${l}
                    per=${12}
                    onBaris=${(u) => {
                        setG({});
                        setEd({ ...u });
                    }}
                    kosong=${html`<${Kosong} judul="Pengguna tidak ditemukan" />`}
                    kolom=${[
                        { k: 'nama', t: 'Pengguna', r: (u) => html`<${Orang} nama=${u.nama} sub=${u.email} />` },
                        {
                            k: 'peran',
                            t: 'Peran',
                            nilai: (u) => W.PERAN[u.peran].label,
                            r: (u) => W.PERAN[u.peran].label,
                        },
                        { k: 'unit', t: 'Unit' },
                        {
                            k: 'mfa',
                            t: 'Dua langkah',
                            r: (u) => (u.mfa ? html`<${Badge} t="sukses">Aktif<//>` : html`<${Badge}>Mati<//>`),
                        },
                        {
                            k: 'aktif',
                            t: 'Akses',
                            r: (u) =>
                                u.aktif
                                    ? html`<${Badge} t="sukses">Aktif<//>`
                                    : html`<${Badge} t="bahaya">Nonaktif<//>`,
                        },
                    ]}
                />
            </div>
            ${
                ed &&
                html`<${Dialog}
                    judul=${ed.id ? ed.nama : 'Tambah pengguna'}
                    onTutup=${() => setEd(null)}
                    kaki=${(t) =>
                        html`<${Btn} onClick=${t}>Batal<//
                            ><${Btn}
                                v="utama"
                                sibuk=${sibuk}
                                onClick=${() => {
                                    const x = ed.id
                                        ? {}
                                        : {
                                              nama: ed.nama.trim().length < 3 ? 'Isi nama lengkap.' : '',
                                              email: !/^\S+@\S+\.\S+$/.test(ed.email)
                                                  ? 'Isi email kampus yang benar.'
                                                  : semuaUser().some((u) => u.email === ed.email)
                                                    ? 'Email ini sudah dipakai akun lain.'
                                                    : '',
                                          };
                                    if (
                                        ed.id &&
                                        ed.email === W.PERAN.super.email &&
                                        (!ed.aktif || ed.peran !== 'super')
                                    )
                                        x.p = 'Anda tidak bisa mencabut akses akun sendiri. Minta Super Admin lain.';
                                    setG(x);
                                    if (!Object.values(x).some(Boolean)) simpan();
                                }}
                                >${ed.id ? 'Simpan akun' : 'Buat akun'}<//
                            >`}
                    ><div class="tumpukan">
                        ${!ed.id && html`<${Input} label="Nama lengkap" value=${ed.nama} onVal=${(x) => setEd({ ...ed, nama: x })} galat=${g.nama} /><${Input} label="Email kampus" type="email" value=${ed.email} onVal=${(x) => setEd({ ...ed, email: x.trim().toLowerCase() })} galat=${g.email} /><${Input} label="Unit" value=${ed.unit} onVal=${(x) => setEd({ ...ed, unit: x })} />`}<${Select}
                            label="Peran"
                            value=${ed.peran}
                            onVal=${(x) => setEd({ ...ed, peran: x })}
                            opsi=${opsiR}
                            galat=${g.p}
                            bantu="Menu dan data yang terlihat mengikuti peran."
                        /><${Saklar}
                            label="Akun aktif"
                            bantu="Akun nonaktif tidak bisa masuk. Riwayatnya tetap ada."
                            on=${ed.aktif}
                            onVal=${(x) => setEd({ ...ed, aktif: x })}
                        /><${Saklar}
                            label="Verifikasi dua langkah"
                            on=${ed.mfa}
                            onVal=${(x) => setEd({ ...ed, mfa: x })}
                        />${galat && html`<${Pesan} t="bahaya" judul=${galat} />`}
                    </div><//
                >`
            }`;
    };
    const Izin = () => {
        const S = W.S,
            P = Object.keys(W.PERAN),
            grup = [...new Set(W.IZIN.map((i) => i[2]))],
            pdk = {
                mhs: 'Mahasiswa',
                dosen: 'Dosen',
                operator: 'Operator',
                fakultas: 'Fakultas',
                akademik: 'Akademik',
                super: 'Super',
                pimpinan: 'Pimpinan',
            };
        const ganti = (k, p, n) => {
            const l = S.izin[k][p];
            set((s) => {
                s.izin[k][p] = !l;
                A.audit(
                    s,
                    l ? 'Cabut izin' : 'Beri izin',
                    W.PERAN[p].label,
                    n,
                    l ? 'Diizinkan' : 'Tidak',
                    l ? 'Tidak' : 'Diizinkan',
                    'akses',
                );
            });
            W.toast(`${n}: ${l ? 'dicabut dari' : 'diberikan ke'} ${W.PERAN[p].label}`, () =>
                set((s) => {
                    s.izin[k][p] = l;
                }),
            );
        };
        return html`<${Kepala}
                judul="Peran dan izin"
                ket="Perubahan langsung memengaruhi menu peran tersebut. Server tetap memeriksa izin pada setiap permintaan."
            />
            <div class="card rapat">
                <div class="tbl-s tetap-s" tabindex="0" role="region" aria-label="Matriks izin">
                    <table class="tbl tetap matriks" style=${{ minWidth: '860px' }}>
                        <thead>
                            <tr>
                                <th>Izin</th>
                                ${P.map((p) => html`<th>${pdk[p]}</th>`)}
                            </tr>
                        </thead>
                        <tbody>
                            ${grup.map(
                                (gr) =>
                                    html`<tr class="grp">
                                            <td colspan=${P.length + 1}>${gr}</td>
                                        </tr>
                                        ${W.IZIN.filter((i) => i[2] === gr).map(
                                            ([k, n]) =>
                                                html`<tr>
                                                    <td>${n}</td>
                                                    ${P.map(
                                                        (p) =>
                                                            html`<td>
                                                                <label class="sentuh"
                                                                    ><input
                                                                        type="checkbox"
                                                                        aria-label=${`${n}, ${W.PERAN[p].label}`}
                                                                        checked=${S.izin[k][p]}
                                                                        disabled=${k === 'sistem.kelola' && p === 'super'}
                                                                        title=${k === 'sistem.kelola' && p === 'super' ? 'Izin ini tidak bisa dicabut agar sistem tetap bisa dikelola' : undefined}
                                                                        onChange=${() => ganti(k, p, n)}
                                                                /></label>
                                                            </td>`,
                                                    )}
                                                </tr>`,
                                        )}`,
                            )}
                        </tbody>
                    </table>
                </div>
            </div>`;
    };
    const Organisasi = () => {
        const [bk, setBk] = useState({ FT: true }),
            [q, setQ] = useState(''),
            n = (f) => D.MHS.filter(f).length;
        const cocok = (t) => t.toLowerCase().includes(q.toLowerCase());
        return html`<${Kepala} judul="Organisasi" ket="4 fakultas dan 9 program studi" />
            <div class="card">
                <div class="baris" style=${{ marginBottom: '12px' }}>
                    <${Cari} value=${q} onVal=${setQ} label="Cari unit" ph="Cari fakultas atau program studi" />
                </div>
                <div class="pohon">
                    <div class="smp">
                        <span class="ik-b"><${Icon} n="org" /></span><b>Universitas Contoh</b
                        ><small>${F.ang(D.MHS.length)} mahasiswa</small>
                    </div>
                    <ul>
                        ${D.FAK.filter(
                            (f) => !q || cocok(f.nama) || D.PRODI.some((p) => p.fak === f.id && cocok(p.nama)),
                        ).map((f) => {
                            const b = q || bk[f.id];
                            return html`<li key=${f.id}>
                                <button
                                    type="button"
                                    class="smp"
                                    style=${{ width: '100%' }}
                                    aria-expanded=${b ? 'true' : 'false'}
                                    onClick=${() => setBk({ ...bk, [f.id]: !bk[f.id] })}
                                >
                                    <${Icon} n=${b ? 'bawah' : 'kanan'} s=${16} /><b>${f.nama}</b
                                    ><small
                                        >${D.PRODI.filter((p) => p.fak === f.id).length} prodi,
                                        ${n((m) => m.fak === f.id)} mahasiswa</small
                                    ></button
                                >${
                                    b &&
                                    html`<ul>
                                        ${D.PRODI.filter(
                                            (p) => p.fak === f.id && (!q || cocok(p.nama) || cocok(f.nama)),
                                        ).map(
                                            (p) =>
                                                html`<li>
                                                    <div class="smp">
                                                        <b>${p.nama}</b><span class="redup kecil">Kode ${p.kode}</span
                                                        ><small>${n((m) => m.prodi === p.id)} mahasiswa</small>
                                                    </div>
                                                </li>`,
                                        )}
                                    </ul>`
                                }
                            </li>`;
                        })}
                    </ul>
                </div>
            </div>`;
    };
    const Keamanan = () => {
        const S = W.S,
            [ok, setOk] = useState(false),
            EV = [
                [
                    '2027-02-04 06.48',
                    'operator.te@kampus.example',
                    'Gagal masuk 6 kali',
                    'Akun terkunci 15 menit',
                    'bahaya',
                ],
                [
                    '2027-02-03 21.10',
                    'nurul.hidayah@kampus.example',
                    'Masuk dari perangkat baru',
                    'Terverifikasi dua langkah',
                    'info',
                ],
                [
                    '2027-02-03 09.02',
                    'yosef.tanoto@kampus.example',
                    'Atur ulang kata sandi',
                    'Lewat email kampus',
                    'info',
                ],
                [
                    '2027-02-02 13.37',
                    'tri.handoko@kampus.example',
                    'Akses halaman tanpa izin',
                    'Ditolak server',
                    'awas',
                ],
            ];
        const jam = [2, 1, 0, 1, 1, 3, 9, 4, 5, 3, 2, 2],
            ditangani = S.pengguna['operator.te'] && S.pengguna['operator.te'].aman;
        return html`<${Kepala}
                judul="Keamanan"
                ket="Kejadian 7 hari terakhir. Kata sandi dan kode tidak pernah dicatat."
            />${!ditangani ? html`<div style=${{ marginBottom: 'var(--sela)' }}><${Pesan} t="bahaya" judul="operator.te@kampus.example gagal masuk 6 kali dalam 10 menit" aksi=${html`<${Btn} kecil onClick=${() => setOk(true)}>Wajibkan ganti kata sandi<//>`}>Akun terkunci otomatis. Hubungi pemilik akun untuk memastikan apakah itu dirinya.<//></div>` : html`<div style=${{ marginBottom: 'var(--sela)' }}><${Pesan} t="sukses" judul="Pemilik akun operator.te wajib membuat kata sandi baru saat masuk" /></div>`}
            <div class="utama-sisi">
                <div class="card rapat">
                    <${Tabel}
                        label="Kejadian keamanan"
                        data=${EV.map((e, i) => ({ id: i, w: e[0], a: e[1], k: e[2], h: e[3], t: e[4] }))}
                        kolom=${[
                            {
                                k: 'k',
                                t: 'Kejadian',
                                r: (e) =>
                                    html`<b>${e.k}</b><br /><span class="redup" style=${{ overflowWrap: 'anywhere' }}
                                            >${e.a}</span
                                        >`,
                            },
                            { k: 'h', t: 'Hasil', r: (e) => html`<${Badge} t=${e.t}>${e.h}<//>` },
                            { k: 'w', t: 'Waktu', r: (e) => `${F.tglP(e.w)}, ${e.w.slice(11)} WIB` },
                        ]}
                    />
                </div>
                <${Card} judul="Gagal masuk per jam, 4 Februari"
                    ><${Kolom}
                        t=${130}
                        label="Gagal masuk per jam"
                        satuan="kali"
                        data=${jam.map((v, i) => ({ t: String(i).padStart(2, '0'), v, w: v > 6 ? 'var(--danger)' : 'var(--g0)' }))}
                /><//>
            </div>
            ${
                ok &&
                html`<${Dialog}
                    judul="Wajibkan ganti kata sandi?"
                    onTutup=${() => setOk(false)}
                    kaki=${(t) =>
                        html`<${Btn} onClick=${t}>Batal<//
                            ><${Btn}
                                v="utama"
                                onClick=${() => {
                                    set((s) => {
                                        s.pengguna['operator.te'] = { aman: true };
                                        A.audit(
                                            s,
                                            'Wajibkan ganti kata sandi',
                                            'operator.te@kampus.example',
                                            'Akses',
                                            'Terkunci 15 menit',
                                            'Wajib ganti kata sandi',
                                            'keamanan',
                                        );
                                    });
                                    setOk(false);
                                    W.toast('Akun wajib mengganti kata sandi');
                                }}
                                >Wajibkan sekarang<//
                            >`}
                    ><p>Semua sesi akun ini diakhiri dan kata sandi lama tidak bisa dipakai lagi.</p><//
                >`
            }`;
    };
    const BATCH = [
        ['MG-07', 'Riwayat nilai angkatan 2019', 8420, 18, 'gagal'],
        ['MG-06', 'Mata kuliah dan prasyarat', 312, 0, 'cocok'],
        ['MG-05', 'Data dosen', 148, 0, 'cocok'],
        ['MG-04', 'Biodata mahasiswa 2023 sampai 2026', 1020, 0, 'cocok'],
    ];
    const Migrasi = () => {
        const S = W.S,
            [b, setB] = useState(null),
            [aju, setAju] = useState({}),
            rows = BATCH.map(([id, nama, n, g, st]) => {
                const x = S.batch[id];
                return { id, nama, n, g: x && x.ok ? 0 : g, st: x && x.ok ? 'cocok' : st };
            }),
            GL = [
                ['19511-0033', 'Kode mata kuliah TI-204 tidak dikenal', 14, 'TI-204', 'IF204'],
                ['19511-0107', 'Nilai huruf "B+" tidak ada di skala', 4, 'B+', 'AB'],
            ];
        const J = [
            ['Penilaian sumber', 'ok'],
            ['Ekstraksi', 'ok'],
            ['Pemetaan', 'ok'],
            ['Pembersihan', 'ok'],
            ['Validasi', rows[0].g ? 'kini' : 'ok'],
            ['Impor', rows[0].g ? '' : 'ok'],
            ['Rekonsiliasi', rows[0].g ? '' : 'kini'],
            ['Peralihan', ''],
        ];
        const [ulang, sibuk, galat] = useTunda(async () => {
            await W.server(null, 1400);
            set((s) => {
                s.batch['MG-07'] = { ok: true };
                A.audit(s, 'Jalankan ulang batch migrasi', 'MG-07', 'Baris gagal', '18', '0', 'sistem');
            });
            setB(null);
            W.toast('MG-07 selesai, 8.420 baris cocok');
        });
        return html`<${Kepala}
                judul="Migrasi data"
                ket="Dari SIAKAD lama ke NEXUS. Data sumber tidak diubah, dan setiap batch bisa dijalankan ulang."
            /><${Card} judul="Tahap migrasi"
                ><ol class="jalur">
                    ${J.map(([t, s]) => html`<li class=${s}><b>${t}</b><small>${s === 'ok' ? 'Selesai' : s === 'kini' ? 'Berjalan' : 'Belum mulai'}</small></li>`)}
                </ol><//
            >
            <div class="card rapat" style=${{ marginTop: 'var(--sela)' }}>
                <${Tabel}
                    label="Batch migrasi"
                    data=${rows}
                    onBaris=${(x) => setB(x)}
                    kolom=${[
                        {
                            k: 'id',
                            t: 'Batch',
                            r: (x) => html`<b>${x.nama}</b><br /><span class="redup">${x.id}</span>`,
                        },
                        { k: 'n', t: 'Baris sumber', num: 1, r: (x) => F.ang(x.n) },
                        { k: 'm', t: 'Cocok', num: 1, nilai: (x) => x.n - x.g, r: (x) => F.ang(x.n - x.g) },
                        { k: 'g', t: 'Gagal', num: 1 },
                        {
                            k: 'st',
                            t: 'Rekonsiliasi',
                            r: (x) =>
                                x.st === 'cocok'
                                    ? html`<${Badge} t="sukses">Cocok<//>`
                                    : html`<${Badge} t="bahaya">Perlu diperbaiki<//>`,
                        },
                    ]}
                />
            </div>
            ${
                b &&
                html`<${Dialog}
                    jenis="laci"
                    judul=${`${b.id}, ${b.nama}`}
                    onTutup=${() => setB(null)}
                    kaki=${b.g > 0 && html`<${Btn} v="utama" sibuk=${sibuk} disabled=${!GL.every((g) => aju[g[3]])} onClick=${ulang}>Jalankan ulang batch<//>`}
                    ><div class="tumpukan">
                        <div class="kunci-a">
                            <div><span>Baris sumber</span><b>${F.ang(b.n)}</b></div>
                            <div><span>Cocok</span><b>${F.ang(b.n - b.g)}</b></div>
                            <div><span>Gagal</span><b>${b.g}</b></div>
                        </div>
                        ${
                            b.g
                                ? html`<${Pesan} t="awas" judul="Batch belum diterapkan"
                                          >Semua baris harus lolos sebelum data masuk ke NEXUS. Terima pemetaan di bawah
                                          atau perbaiki data sumber.<//
                                      >${GL.map(
                                          (g) =>
                                              html`<section class="card">
                                                  <b>${g[1]}</b>
                                                  <p class="kecil redup">${g[2]} baris, contoh NIM ${g[0]}</p>
                                                  <div class="baris antara" style=${{ marginTop: '12px' }}>
                                                      <span class="beda"
                                                          ><del>${g[3]}</del><${Icon} n="kanan" s=${14} /><ins
                                                              >${g[4]}</ins
                                                          ></span
                                                      >${aju[g[3]] ? html`<${Badge} t="sukses">Diterima<//>` : html`<${Btn} kecil onClick=${() => setAju({ ...aju, [g[3]]: true })}>Terima pemetaan<//>`}
                                                  </div>
                                              </section>`,
                                      )}`
                                : html`<${Pesan} t="sukses" judul="Jumlah baris dan total SKS sama dengan sumber" />`
                        }${galat && html`<${Pesan} t="bahaya" judul=${galat} />`}
                    </div><//
                >`
            }`;
    };
    const Pengaturan = () => {
        const S = W.S,
            ganti = (o, k, v, n) =>
                set((s) => {
                    const l = s[o][k];
                    s[o][k] = v;
                    const t = (x) => (x === true ? 'Aktif' : x === false ? 'Mati' : x);
                    A.audit(s, 'Ubah pengaturan sistem', n, n, t(l), t(v), 'sistem');
                });
        return html`<${Kepala}
                judul="Pengaturan sistem"
                ket="Berlaku untuk semua pengguna. Perubahan langsung disimpan dan tercatat."
            />
            <div class="grid2">
                <${Card} judul="Keamanan masuk"
                    ><${Saklar}
                        label="Wajib dua langkah untuk dosen dan staf"
                        bantu="Mahasiswa tetap bisa mengaktifkannya sendiri."
                        on=${S.pengaturan.mfa}
                        onVal=${(v) => {
                            ganti('pengaturan', 'mfa', v, 'Verifikasi dua langkah');
                            W.toast(
                                v ? 'Verifikasi dua langkah diwajibkan' : 'Verifikasi dua langkah tidak lagi wajib',
                            );
                        }} /><${Select}
                        label="Sesi berakhir setelah tidak aktif"
                        value=${S.pengaturan.sesi}
                        onVal=${(v) => {
                            ganti('pengaturan', 'sesi', v, 'Batas sesi');
                            W.toast('Batas sesi disimpan');
                        }}
                        opsi=${[
                            ['15', '15 menit'],
                            ['30', '30 menit'],
                            ['60', '1 jam'],
                        ]} /><//
                ><${Card} judul="Wilayah"
                    ><${Select}
                        label="Zona waktu kampus"
                        value=${S.pengaturan.zona}
                        onVal=${(v) => {
                            ganti('pengaturan', 'zona', v, 'Zona waktu');
                            W.toast(`Zona waktu diatur ke ${v}`);
                        }}
                        opsi=${[
                            ['WIB', 'WIB (UTC+7)'],
                            ['WITA', 'WITA (UTC+8)'],
                            ['WIT', 'WIT (UTC+9)'],
                        ]}
                        bantu="Label waktu di seluruh aplikasi mengikuti pilihan ini." /><//
                ><${Card} judul="Integrasi" ket="Simulasi, tidak tersambung ke layanan nyata"
                    >${[
                        ['sso', 'Masuk tunggal (SSO)', 'Akun kampus untuk semua layanan'],
                        ['email', 'Email notifikasi', 'Mengirim status KRS dan nilai'],
                        ['lms', 'Sistem pembelajaran', 'Sinkronisasi peserta kelas'],
                    ].map(
                        ([k, t, d]) =>
                            html`<${Saklar}
                                label=${t}
                                bantu=${d}
                                on=${S.integrasi[k]}
                                onVal=${(v) => {
                                    ganti('integrasi', k, v, t);
                                    W.toast(`${t} ${v ? 'diaktifkan' : 'dimatikan'}`);
                                }}
                            />`,
                    )}<//
                >
            </div>`;
    };
    Object.assign(HAL.akademik, {
        beranda: BerandaAk,
        lulus: Kelulusan,
        pddikti: Pddikti,
        periode: Periode,
        kalender: Kalender,
        koreksi: Koreksi,
        kebijakan: Kebijakan,
        laporan: Kinerja,
    });
    HAL.fakultas.laporan = Kinerja;
    HAL.super = {
        beranda: BerandaSup,
        pengguna: Pengguna,
        izin: Izin,
        organisasi: Organisasi,
        audit: UI.Audit,
        keamanan: Keamanan,
        migrasi: Migrasi,
        pengaturan: Pengaturan,
    };
    HAL.pimpinan = { beranda: BerandaPim, fakultas: Fakultas, kinerja: Kinerja };
})();
