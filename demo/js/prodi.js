/* Layar bersama Operator Prodi, Admin Fakultas, dan Admin Akademik. Isi disaring menurut unit peran. */
(function () {
    const {
        html,
        useState,
        useMemo,
        useRef,
        useLayoutEffect,
        cx,
        Icon,
        Btn,
        Badge,
        KrsBadge,
        MhsBadge,
        NilaiBadge,
        KRS_ST,
        Input,
        Select,
        Cari,
        Tabs,
        Dialog,
        Pesan,
        Kosong,
        Card,
        Kepala,
        Ava,
        Orang,
        Meter,
        Tabel,
        Garis,
        Batang,
        Kolom,
        Tumpuk,
        Minggu,
        unduh,
        useTunda,
        Hero,
        SisaWaktu,
    } = UI;
    const W = STORE,
        { F, Q, A, set } = W,
        D = DATA,
        WK = {
            disetujui: 'var(--g1)',
            diajukan: 'var(--g2)',
            dikembalikan: 'var(--g3)',
            draf: 'var(--g0)',
            belum: 'color-mix(in srgb, var(--text-muted) 75%, var(--surface))',
        };
    const prodiKu = () => {
        const p = W.S.peran;
        return p === 'operator'
            ? D.PRODI.filter((x) => x.id === 'IF')
            : p === 'fakultas'
              ? D.PRODI.filter((x) => x.fak === 'FT')
              : D.PRODI;
    };
    const semuaMhs = () => [...(W.S.mhsBaru || []), ...D.MHS];
    const mhsKu = () => {
        const p = prodiKu().map((x) => x.id);
        return semuaMhs().filter((m) => p.includes(m.prodi));
    };
    const ipkT = (m) => (m.ips.length ? F.ipk(m.ipk) : 'Belum ada');
    const namaProdi = (id) => D.PRODI.find((p) => p.id === id).nama;
    const rekapKRS = (l) => {
        const r = { disetujui: 0, diajukan: 0, dikembalikan: 0, draf: 0, belum: 0 };
        l.forEach((m) => {
            const s = Q.status(m) !== 'Aktif' ? 'tidak' : Q.krsStatus(m);
            if (r[s] != null) r[s]++;
        });
        r.total = r.disetujui + r.diajukan + r.dikembalikan + r.draf + r.belum;
        return r;
    };
    const barKRS = (r) => Object.keys(WK).map((k) => ({ t: KRS_ST[k][1], v: r[k], w: WK[k] }));
    const kelasSoal = () => W.S.kelas.map((k) => ({ k, p: Q.masalah(k) })).filter((x) => x.p.length);
    Object.assign(UI, { rekapKRS, barKRS, namaProdi, mhsKu, semuaMhs });

    const KELUAR = ['Aktif', 'Cuti', 'Nonaktif', 'Mengundurkan diri', 'Dikeluarkan', 'Mutasi', 'Wafat'];

    /* ---------- Beranda operator dan fakultas ---------- */
    const TugasBaris = ({ ikon, nada, judul, ket, tombol, aksi }) =>
        html`<li>
            <span class=${cx('ik-b', nada)}><${Icon} n=${ikon} /></span>
            <div class="isi"><b>${judul}</b><small>${ket}</small></div>
            <${Btn} kecil onClick=${aksi}>${tombol}<//>
        </li>`;
    const BerandaOp = ({ ke }) => {
        const S = W.S,
            soal = kelasSoal(),
            r = rekapKRS(mhsKu()),
            masuk = Object.values(S.statusNilai).filter((x) => x === 'dikirim').length,
            blm = r.belum + r.draf,
            isi = S.kelas.reduce((a, k) => a + Q.isi(k), 0),
            kap = S.kelas.reduce((a, k) => a + k.kap, 0),
            sepi = S.kelas
                .filter((k) => k.hari)
                .sort((a, b) => Q.isi(a) / a.kap - Q.isi(b) / b.kap)
                .slice(0, 5);
        const tugas = [
            soal.length && [
                'jadwal',
                'm',
                `${soal.length} kelas punya masalah jadwal`,
                soal.map((x) => x.k.id).join(', '),
                'Perbaiki',
                () => ke('jadwal'),
            ],
            masuk && [
                'nilai',
                '',
                `${masuk} kelas menunggu pemeriksaan nilai`,
                'Periksa sebaran lalu kunci nilainya.',
                'Periksa',
                () => ke('nilai'),
            ],
            S.fase === 'krs' &&
                blm && [
                    'krs',
                    'k',
                    `${blm} mahasiswa belum mengajukan KRS`,
                    `Periode berakhir ${F.tgl(S.periode.krs[1])}, ${SisaWaktu(S.periode.krs[1])}.`,
                    'Lihat daftar',
                    () => ke('krs'),
                ],
            [
                'mhs',
                't',
                'Data mahasiswa',
                `${F.ang(mhsKu().length)} mahasiswa di S1 Informatika.`,
                'Buka direktori',
                () => ke('mahasiswa'),
            ],
        ].filter(Boolean);
        return html`<${Hero}
                sapa="Selamat bekerja, Tri"
                teks=${`${F.hariTgl(Q.hariIni())}. S1 Informatika, ${S.kelas.length} kelas dibuka semester ini.`}
            />
            <div class="sela">
                <${Card} judul="Perlu dikerjakan"
                    ><ul class="daftar">
                        ${tugas.map((t) => html`<${TugasBaris} ikon=${t[0]} nada=${t[1]} judul=${t[2]} ket=${t[3]} tombol=${t[4]} aksi=${t[5]} />`)}
                    </ul><//
                >
                <div class="utama-sisi">
                    <div class="tumpukan">
                        <${Card}
                            judul="Pengisian KRS S1 Informatika"
                            ket=${`${r.disetujui} dari ${r.total} mahasiswa aktif sudah disetujui`}
                            ><${Tumpuk} data=${barKRS(r)} label="Status KRS"
                        /><//>
                        <${Card}
                            judul="Kelas paling sepi"
                            ket="Pertimbangkan digabung sebelum KRS ditutup"
                            aksi=${html`<${Btn} v="polos" kecil onClick=${() => ke('kelas')}>Semua kelas<//>`}
                            ><${Batang}
                                max=${100}
                                fmt=${F.pct}
                                data=${sepi.map((k) => ({ t: UI.namaKelas(k), v: (Q.isi(k) / k.kap) * 100, ket: `${Q.isi(k)} dari ${k.kap} kursi` }))}
                        /><//>
                    </div>
                    <div class="tumpukan">
                        <${Card} judul="Kursi terisi"
                            ><p class="angka">
                                ${F.pct((isi / kap) * 100)}<small>${F.ang(isi)} dari ${F.ang(kap)}</small>
                            </p><//
                        ><${Card} judul="Perubahan terakhir"
                            ><ul class="daftar">
                                ${S.audit
                                    .filter((a) => ['jadwal', 'krs', 'nilai', 'mhs'].includes(a.jenis))
                                    .slice(0, 4)
                                    .map(
                                        (a) =>
                                            html`<li>
                                                <div class="isi">
                                                    <b>${a.aksi}, ${a.objek}</b
                                                    ><small>${a.aktor}, ${F.tglP(a.waktu)} ${a.waktu.slice(11)}</small>
                                                </div>
                                            </li>`,
                                    )}
                            </ul><//
                        >
                    </div>
                </div>
            </div>`;
    };
    const BerandaFak = ({ ke }) => {
        const [tolak, setTolak] = useState(null),
            [al, setAl] = useState(''),
            [gt, setGt] = useState('');
        const putus = (c, hasil, ket) => {
            const m = D.byNim[c.nim],
                d = Q.status(m);
            set((s) => {
                Object.assign(
                    s.cuti.find((x) => x.nim === c.nim),
                    { status: hasil, ket },
                );
                if (hasil === 'disetujui')
                    A.ubahMhs(s, m.nim, {
                        status: 'Cuti',
                        log: [
                            { dari: d, ke: 'Cuti', alasan: c.alasan.replace(/\.$/, ''), waktu: A.cap() },
                            ...((s.mhs[m.nim] || {}).log || []),
                        ],
                    });
                A.audit(
                    s,
                    hasil === 'disetujui' ? 'Setujui cuti' : 'Tolak cuti',
                    m.nim,
                    'Status',
                    d,
                    hasil === 'disetujui' ? 'Cuti' : d,
                    'mhs',
                );
                if (m === D.RAKA)
                    A.kabar(
                        s,
                        'mhs',
                        hasil === 'disetujui' ? 'Cuti Anda disetujui' : 'Pengajuan cuti ditolak',
                        ket || 'Berlaku untuk semester genap 2026/2027.',
                        'akun',
                    );
            });
            W.toast(hasil === 'disetujui' ? `Cuti ${m.nama} disetujui` : 'Pengajuan cuti ditolak');
        };
        const l = prodiKu().map((p) => {
                const m = mhsKu().filter((x) => x.prodi === p.id),
                    r = rekapKRS(m);
                return {
                    id: p.id,
                    nama: p.nama,
                    n: m.filter((x) => Q.status(x) === 'Aktif').length,
                    r,
                    setuju: (r.disetujui / r.total) * 100,
                    ajukan: ((r.disetujui + r.diajukan) / r.total) * 100,
                    ipk: m.reduce((a, x) => a + x.ipk, 0) / m.length,
                    rendah: m.filter((x) => x.ips.length && x.ipk < 2.5).length,
                };
            }),
            lambat = [...l].sort((a, b) => a.ajukan - b.ajukan)[0],
            S = W.S;
        return html`<${Hero}
                sapa="Selamat bekerja, Bu Wening"
                teks=${`${F.hariTgl(Q.hariIni())}. Fakultas Teknik, ${l.length} program studi.`}
            />
            <div class="sela">
                <section class="aksi-u">
                    <div>
                        ${
                            S.fase === 'krs'
                                ? html`<${Badge} t="awas">Perlu perhatian<//>
                                      <h2>${lambat.nama} paling lambat mengisi KRS</h2>
                                      <p>
                                          ${F.pct(lambat.ajukan)} mahasiswa aktif sudah mengajukan. Periode berakhir
                                          ${F.tgl(S.periode.krs[1])}, ${SisaWaktu(S.periode.krs[1])}.
                                      </p>`
                                : html`<${Badge} t="sukses">Berjalan baik<//>
                                      <h2>KRS semester ini sudah lengkap</h2>
                                      <p>Pantau pengisian nilai sampai ${F.tgl(S.periode.nilai[1])}.</p>`
                        }
                    </div>
                    <div class="tomb">
                        <${Btn} v="utama" onClick=${() => ke(S.fase === 'krs' ? 'krs' : 'nilai')}
                            >${S.fase === 'krs' ? 'Lihat KRS per prodi' : 'Pantau nilai'}<//
                        >
                    </div>
                </section>
                ${
                    S.cuti.filter((c) => c.status === 'diajukan').length > 0 &&
                    html`<${Card}
                        judul="Pengajuan cuti"
                        ket="Setelah disetujui, status menjadi Cuti dan kursi KRS dilepas."
                        ><ul class="daftar">
                            ${S.cuti
                                .filter((c) => c.status === 'diajukan')
                                .map((c) => {
                                    const m = D.byNim[c.nim];
                                    return html`<li key=${c.nim} style=${{ flexWrap: 'wrap' }}>
                                        <${Ava} nama=${m.nama} />
                                        <div class="isi" style=${{ flexBasis: '220px' }}>
                                            <b>${m.nama}, ${namaProdi(m.prodi)}</b
                                            ><small>${m.nim}, semester ${m.sem}. ${c.alasan}</small>
                                        </div>
                                        ${Q.izin('cuti.putus') && html`<div class="baris"><${Btn} kecil onClick=${() => setTolak(c)} aria-label=${`Tolak cuti ${m.nama}`}>Tolak<//><${Btn} kecil v="utama" onClick=${() => putus(c, 'disetujui', '')} aria-label=${`Setujui cuti ${m.nama}`}>Setujui<//></div>`}
                                    </li>`;
                                })}
                        </ul><//
                    >`
                }
                <div class="grid3">
                    ${l.map(
                        (p) =>
                            html`<${Card} judul=${p.nama}
                                ><p class="angka">${F.ang(p.n)}<small>mahasiswa aktif</small></p>
                                <div style=${{ margin: '20px 0' }}>
                                    <${Tumpuk} data=${barKRS(p.r)} label=${'KRS ' + p.nama} />
                                </div>
                                <dl class="dl">
                                    <dt>Rata-rata IPK</dt>
                                    <dd>${F.ipk(p.ipk)}</dd>
                                    <dt>IPK di bawah 2,50</dt>
                                    <dd>${p.rendah} mahasiswa</dd>
                                </dl><//
                            >`,
                    )}
                </div>
                <${Card} judul="Rata-rata IPS fakultas per semester"
                    ><${Garis}
                        seri=${[{ nama: 'Fakultas Teknik', data: D.TREN.FT.map((x) => x.ipk), warna: 'var(--g1)' }]}
                        label=${D.TREN.FT.map((x) => x.periode)}
                        pendek=${pendekP}
                        min=${2.6}
                        max=${3.6}
                        langkah=${0.2}
                /><//>
            </div>
            ${
                tolak &&
                html`<${Dialog}
                    judul="Tolak pengajuan cuti?"
                    onTutup=${() => setTolak(null)}
                    kaki=${(t) =>
                        html`<${Btn} onClick=${t}>Batal<//
                            ><${Btn}
                                v="bahaya"
                                onClick=${() => {
                                    if (al.trim().length < 10)
                                        return setGt('Tulis alasan minimal 10 karakter untuk mahasiswa.');
                                    putus(tolak, 'ditolak', al.trim());
                                    setTolak(null);
                                    setAl('');
                                }}
                                >Tolak cuti<//
                            >`}
                    ><${Input}
                        area
                        label="Alasan penolakan"
                        value=${al}
                        onVal=${(v) => {
                            setAl(v);
                            setGt('');
                        }}
                        galat=${gt}
                /><//>`
            }`;
    };
    const pendekP = (p) =>
        p
            .replace('Ganjil', 'Gj')
            .replace('Genap', 'Gn')
            .replace(/20(\d\d)\/20(\d\d)/, '$1/$2');
    UI.pendekP = pendekP;

    /* ---------- Mahasiswa ---------- */
    const F0 = { prodi: '', angkatan: '', status: '', krs: '', ipk: '' };
    const Mahasiswa = ({ param }) => {
        const S = W.S,
            ubah = Q.izin('mhs.ubah'),
            [q, setQ] = useState((param && param.q) || ''),
            [f, setF] = useState({ ...F0, ...(param && param.f) }),
            [pilih, setPilih] = useState(new Set()),
            [buka, setBuka] = useState(null),
            [massal, setMassal] = useState(null),
            [nama, setNama] = useState(null),
            [baru, setBaru] = useState(false);
        const data = useMemo(
            () =>
                mhsKu().filter(
                    (m) =>
                        (!q || (m.nama + m.nim).toLowerCase().includes(q.toLowerCase())) &&
                        (!f.prodi || m.prodi === f.prodi) &&
                        (!f.angkatan || m.angkatan === +f.angkatan) &&
                        (!f.status || Q.status(m) === f.status) &&
                        (!f.krs || (Q.status(m) === 'Aktif' && Q.krsStatus(m) === f.krs)) &&
                        (!f.ipk ||
                            (m.ips.length &&
                                (f.ipk === 'rendah'
                                    ? m.ipk < 2.5
                                    : f.ipk === 'tinggi'
                                      ? m.ipk >= 3.5
                                      : m.ipk >= 2.5 && m.ipk < 3.5))),
                ),
            [q, f, S.mhs, S.mhsBaru, S.krs.status, S.fase],
        );
        const aktif = Object.values(f).some(Boolean) || q,
            pr = prodiKu();
        return html`<${Kepala}
                judul="Mahasiswa"
                ket=${pr.length === 1 ? pr[0].nama : pr.length < 9 ? 'Fakultas Teknik' : 'Semua program studi'}
                aksi=${html`<${Btn} ikon="unduh" onClick=${() => unduh('mahasiswa.csv', [['NIM', 'Nama', 'Program studi', 'Angkatan', 'Status', 'IPK', 'KRS'], ...data.map((m) => [m.nim, m.nama, namaProdi(m.prodi), m.angkatan, Q.status(m), ipkT(m), KRS_ST[Q.krsStatus(m)][1]])])}>Unduh ${F.ang(data.length)} baris<//>${ubah && html`<${Btn} v="utama" ikon="plus" onClick=${() => setBaru(true)}>Registrasi mahasiswa<//>`}`}
            />
            <div class="card rapat">
                <div class="saring">
                    <${Cari} value=${q} onVal=${setQ} label="Cari mahasiswa" ph="Cari nama atau NIM" />
                    ${pr.length > 1 && html`<${Select} label="Program studi" value=${f.prodi} onVal=${(v) => setF({ ...f, prodi: v })} opsi=${[['', 'Semua'], ...pr.map((p) => [p.id, p.nama])]} />`}
                    <${Select}
                        label="Angkatan"
                        value=${f.angkatan}
                        onVal=${(v) => setF({ ...f, angkatan: v })}
                        opsi=${[['', 'Semua'], 2026, 2025, 2024, 2023]}
                    /><${Select}
                        label="Status"
                        value=${f.status}
                        onVal=${(v) => setF({ ...f, status: v })}
                        opsi=${[['', 'Semua'], ...KELUAR]}
                    /><${Select}
                        label="KRS"
                        value=${f.krs}
                        onVal=${(v) => setF({ ...f, krs: v })}
                        opsi=${[['', 'Semua'], ...['belum', 'draf', 'diajukan', 'dikembalikan', 'disetujui'].map((k) => [k, KRS_ST[k][1]])]}
                    /><${Select}
                        label="IPK"
                        value=${f.ipk}
                        onVal=${(v) => setF({ ...f, ipk: v })}
                        opsi=${[
                            ['', 'Semua'],
                            ['rendah', 'Di bawah 2,50'],
                            ['sedang', '2,50 sampai 3,49'],
                            ['tinggi', '3,50 ke atas'],
                        ]}
                    />
                </div>
                <div class="baris" style=${{ padding: '0 var(--tepi) 16px' }}>
                    <span class="kecil redup">Filter tersimpan</span
                    >${S.filterSimpan.map((s) => html`<button type="button" class="chip" aria-pressed=${JSON.stringify({ ...F0, ...s.f }) === JSON.stringify(f) ? 'true' : 'false'} onClick=${() => setF({ ...F0, ...s.f })}><${Icon} n="saring" s=${16} />${s.nama}</button>`)}${
                        aktif &&
                        html`<${Btn} v="polos" kecil onClick=${() => setNama('')}>Simpan filter ini<//
                            ><${Btn}
                                v="polos"
                                kecil
                                onClick=${() => {
                                    setF(F0);
                                    setQ('');
                                }}
                                >Hapus filter<//
                            >`
                    }
                </div>
                <${Tabel}
                    label="Daftar mahasiswa"
                    data=${data}
                    kunci=${(m) => m.nim}
                    per=${12}
                    urut=${['nim', -1]}
                    onBaris=${(m) => setBuka(m)}
                    pilih=${ubah ? pilih : undefined}
                    onPilih=${setPilih}
                    kosong=${html`<${Kosong}
                        judul="Tidak ada mahasiswa yang cocok"
                        aksi=${html`<${Btn}
                            onClick=${() => {
                                setF(F0);
                                setQ('');
                            }}
                            >Hapus filter<//
                        >`}
                        >Longgarkan filter atau periksa ejaan nama dan NIM.<//
                    >`}
                    kolom=${[
                        {
                            k: 'nama',
                            t: 'Mahasiswa',
                            r: (m) =>
                                html`<${Orang} nama=${m.nama} sub=${pr.length > 1 ? namaProdi(m.prodi) : m.nim} />`,
                        },
                        { k: 'nim', t: 'NIM' },
                        { k: 'angkatan', t: 'Angkatan', num: 1 },
                        { k: 'ipk', t: 'IPK', num: 1, r: ipkT },
                        { k: 'sks', t: 'SKS lulus', num: 1 },
                        {
                            k: 'krs',
                            t: 'KRS',
                            nilai: (m) => Q.krsStatus(m),
                            r: (m) => html`<${KrsBadge} s=${Q.status(m) !== 'Aktif' ? 'tidak' : Q.krsStatus(m)} />`,
                        },
                        {
                            k: 'status',
                            t: 'Status',
                            nilai: (m) => Q.status(m),
                            r: (m) => html`<${MhsBadge} s=${Q.status(m)} />`,
                        },
                    ]}
                />
            </div>
            ${pilih.size > 0 && html`<div class="massal" role="region" aria-label="Aksi massal"><span>${pilih.size} dipilih</span><${Btn} kecil onClick=${() => setMassal('ingat')}>Kirim pengingat KRS<//><${Btn} kecil onClick=${() => setMassal('status')}>Ubah status<//><${Btn} kecil onClick=${() => setPilih(new Set())}>Batalkan pilihan<//></div>`}
            ${
                massal &&
                html`<${Massal}
                    jenis=${massal}
                    nim=${[...pilih]}
                    onTutup=${(ok) => {
                        setMassal(null);
                        if (ok) setPilih(new Set());
                    }}
                />`
            }
            ${buka && html`<${DetailMhs} m=${buka} onTutup=${() => setBuka(null)} />`}${baru && html`<${Registrasi} onTutup=${() => setBaru(false)} />`}
            ${
                nama != null &&
                html`<${Dialog}
                    judul="Simpan filter"
                    onTutup=${() => setNama(null)}
                    kaki=${(t) =>
                        html`<${Btn} onClick=${t}>Batal<//
                            ><${Btn}
                                v="utama"
                                disabled=${!nama.trim()}
                                onClick=${() => {
                                    set((s) => s.filterSimpan.push({ nama: nama.trim(), f: { ...f } }));
                                    setNama(null);
                                    W.toast('Filter tersimpan');
                                }}
                                >Simpan filter<//
                            >`}
                    ><${Input}
                        label="Nama filter"
                        value=${nama}
                        onVal=${setNama}
                        placeholder="Misalnya: Angkatan 2024 cuti"
                /><//>`
            }`;
    };
    const Massal = ({ jenis, nim, onTutup }) => {
        const l = nim.map((n) => semuaMhs().find((m) => m.nim === n)),
            [st, setSt] = useState('Cuti'),
            [al, setAl] = useState(''),
            [g, setG] = useState('');
        const kena =
                jenis === 'ingat'
                    ? l.filter(
                          (m) => Q.status(m) === 'Aktif' && ['belum', 'draf', 'dikembalikan'].includes(Q.krsStatus(m)),
                      )
                    : l.filter((m) => Q.status(m) !== st),
            lewat = l.length - kena.length;
        const [jalan, sibuk, galat] = useTunda(async () => {
            await W.server(null, 800);
            const lama = Object.fromEntries(kena.map((m) => [m.nim, Q.status(m)]));
            if (jenis === 'status') {
                set((s) => {
                    kena.forEach((m) => {
                        const d = Q.status(m);
                        A.ubahMhs(s, m.nim, {
                            status: st,
                            log: [{ dari: d, ke: st, alasan: al, waktu: A.cap() }, ...((s.mhs[m.nim] || {}).log || [])],
                        });
                        A.audit(s, 'Ubah status mahasiswa', m.nim, 'Status', d, st, 'mhs');
                    });
                });
                W.toast(`Status ${kena.length} mahasiswa diubah`, () =>
                    set((s) =>
                        Object.entries(lama).forEach(([n, d]) => {
                            A.ubahMhs(s, n, { status: d });
                            A.audit(s, 'Urungkan status mahasiswa', n, 'Status', st, d, 'mhs');
                        }),
                    ),
                );
            } else {
                set((s) => {
                    if (kena.includes(D.RAKA))
                        A.kabar(
                            s,
                            'mhs',
                            'Pengingat pengisian KRS',
                            `Ajukan KRS sebelum ${F.tgl(s.periode.krs[1])}.`,
                            'krs',
                        );
                    A.audit(s, 'Kirim pengingat KRS', `${kena.length} mahasiswa`, 'Pengingat', '0', kena.length, 'krs');
                });
                W.toast(`Pengingat dikirim ke ${kena.length} mahasiswa`);
            }
            onTutup(true);
        });
        return html`<${Dialog}
            lebar=${600}
            judul=${jenis === 'ingat' ? 'Pratinjau pengingat KRS' : 'Pratinjau perubahan status'}
            onTutup=${() => onTutup()}
            kaki=${(t) =>
                html`<${Btn} onClick=${t}>Batal<//
                    ><${Btn}
                        v="utama"
                        sibuk=${sibuk}
                        disabled=${!kena.length}
                        onClick=${() => {
                            if (jenis === 'status' && al.trim().length < 5)
                                return setG('Tulis alasan perubahan, misalnya nomor surat keputusan.');
                            jalan();
                        }}
                        >${jenis === 'ingat' ? `Kirim ke ${kena.length} mahasiswa` : `Ubah ${kena.length} mahasiswa`}<//
                    >`}
            ><div class="tumpukan">
                ${
                    jenis === 'status' &&
                    html`<div class="grid2">
                        <${Select}
                            label="Status baru"
                            value=${st}
                            onVal=${setSt}
                            opsi=${['Aktif', 'Cuti', 'Nonaktif']}
                        /><${Input}
                            label="Alasan"
                            value=${al}
                            onVal=${(v) => {
                                setAl(v);
                                setG('');
                            }}
                            galat=${g}
                            placeholder="Nomor SK atau keterangan"
                        />
                    </div>`
                }
                ${lewat > 0 && html`<${Pesan} t="info" judul=${`${lewat} mahasiswa dilewati`}>${jenis === 'ingat' ? 'KRS mereka sudah diajukan atau statusnya tidak aktif.' : `Statusnya memang sudah ${st}.`}<//>`}
                ${galat && html`<${Pesan} t="bahaya" judul=${galat} />`}
                <ul class="daftar" style=${{ maxHeight: '260px', overflow: 'auto' }}>
                    ${kena.map(
                        (m) =>
                            html`<li>
                                <${Ava} nama=${m.nama} s=${32} />
                                <div class="isi"><b>${m.nama}</b><small>${m.nim}</small></div>
                                ${jenis === 'status' ? html`<span class="beda"><del>${Q.status(m)}</del><${Icon} n="kanan" s=${14} /><ins>${st}</ins></span>` : html`<${KrsBadge} s=${Q.krsStatus(m)} />`}
                            </li>`,
                    )}
                </ul>
            </div><//
        >`;
    };
    const Registrasi = ({ onTutup }) => {
        const [n, setN] = useState(''),
            [e, setE] = useState(''),
            [g, setG] = useState({}),
            no = semuaMhs().filter((m) => m.prodi === 'IF' && m.angkatan === 2026).length + 1,
            [nik, setNik] = useState(''),
            [jd, setJd] = useState('Peserta didik baru'),
            nim = '26511' + String(no).padStart(4, '0');
        const [simpan, sibuk, galat] = useTunda(async () => {
            await W.server(null, 600);
            set((s) => {
                s.mhsBaru = [
                    {
                        nim,
                        nama: n.trim(),
                        prodi: 'IF',
                        fak: 'FT',
                        angkatan: 2026,
                        sem: 1,
                        status: 'Aktif',
                        krs: 'belum',
                        pa: 'D2',
                        ukt: 'Belum lunas',
                        nik,
                        jalur: jd,
                        ipk: 0,
                        sks: 0,
                        ips: [],
                        riwayat: [],
                        email: e,
                    },
                    ...(s.mhsBaru || []),
                ];
                A.audit(s, 'Registrasi mahasiswa', nim, 'Data', 'Kosong', n.trim(), 'mhs');
            });
            W.toast(`${n.trim()} terdaftar dengan NIM ${nim}`);
            onTutup();
        });
        return html`<${Dialog}
            judul="Registrasi mahasiswa"
            onTutup=${onTutup}
            kaki=${(t) =>
                html`<${Btn} onClick=${t}>Batal<//
                    ><${Btn}
                        v="utama"
                        sibuk=${sibuk}
                        onClick=${() => {
                            const x = {
                                n: n.trim().length < 3 ? 'Isi nama lengkap sesuai ijazah.' : '',
                                nik: nik.length === 16 ? '' : 'NIK terdiri dari 16 angka.',
                                e: /^\S+@\S+\.\S+$/.test(e) ? '' : 'Isi email yang aktif, contoh nama@email.com.',
                            };
                            setG(x);
                            if (!x.n && !x.e && !x.nik) simpan();
                        }}
                        >Daftarkan mahasiswa<//
                    >`}
            ><div class="tumpukan">
                <${Input} label="Nama lengkap" value=${n} onVal=${setN} galat=${g.n} bantu="Sesuai ijazah terakhir" />
                <div class="grid2">
                    <${Input}
                        label="NIK"
                        inputmode="numeric"
                        value=${nik}
                        onVal=${(v) => setNik(v.replace(/\D/g, '').slice(0, 16))}
                        galat=${g.nik}
                        bantu="Untuk pelaporan PDDikti"
                    /><${Select}
                        label="Jenis pendaftaran"
                        value=${jd}
                        onVal=${setJd}
                        opsi=${['Peserta didik baru', 'Pindahan', 'Rekognisi pembelajaran lampau']}
                    />
                </div>
                <${Input}
                    label="Email pribadi"
                    type="email"
                    value=${e}
                    onVal=${setE}
                    galat=${g.e}
                    bantu="Dipakai untuk mengirim akun kampus"
                />
                <dl class="dl">
                    <dt>NIM</dt>
                    <dd>${nim}, dibuat otomatis</dd>
                    <dt>Program studi</dt>
                    <dd>S1 Informatika</dd>
                    <dt>Angkatan</dt>
                    <dd>2026, mulai semester genap</dd>
                </dl>
                ${galat && html`<${Pesan} t="bahaya" judul=${galat} />`}
            </div><//
        >`;
    };
    const DetailMhs = ({ m, onTutup }) => {
        const S = W.S,
            [tab, setTab] = useState('ringkas'),
            [ub, setUb] = useState(false),
            [st, setSt] = useState(Q.status(m)),
            [al, setAl] = useState(''),
            [g, setG] = useState(''),
            stu = m.riwayat && D.ringkasStudi(m.riwayat),
            log = (S.mhs[m.nim] || {}).log || [],
            bisa = Q.izin('mhs.ubah'),
            krs = Q.krsStatus(m);
        return html`<${Dialog} jenis="laci" lebar=${620} judul=${m.nama} onTutup=${onTutup}
            ><div class="tumpukan">
                <div class="baris antara">
                    <${Orang} nama=${m.nama} s=${52} sub=${`${m.nim}, ${namaProdi(m.prodi)}`} /><${MhsBadge}
                        s=${Q.status(m)}
                    />
                </div>
                <div class="kunci-a">
                    <div><span>IPK</span><b>${ipkT(m)}</b></div>
                    <div><span>SKS lulus</span><b>${m.sks}</b></div>
                    <div><span>Semester</span><b>${m.sem}</b></div>
                </div>
                <${Tabs}
                    label="Bagian data mahasiswa"
                    value=${tab}
                    onVal=${setTab}
                    opsi=${[
                        ['ringkas', 'Ringkasan'],
                        ['studi', 'Riwayat studi'],
                        ['krs', 'KRS'],
                        ['status', 'Status dan dokumen'],
                    ]}
                />
                ${
                    tab === 'ringkas' &&
                    html`<dl class="dl">
                            <dt>Angkatan</dt>
                            <dd>${m.angkatan}</dd>
                            <dt>Fakultas</dt>
                            <dd>${D.FAK.find((x) => x.id === m.fak).nama}</dd>
                            <dt>Dosen PA</dt>
                            <dd>${m.prodi === 'IF' ? Q.dosen(Q.pa(m)).nama : 'Dikelola prodi masing-masing'}</dd>
                            <dt>UKT semester genap</dt>
                            <dd>${Q.ukt(m)}</dd>
                            <dt>Masa studi</dt>
                            <dd>Semester ${m.sem}, paling lama ${D.NAS.maksSem}</dd>
                            <dt>Batas KRS</dt>
                            <dd>${Q.batas(m)} SKS. ${Q.batasKet(m)}</dd>
                            <dt>Status KRS</dt>
                            <dd><${KrsBadge} s=${Q.status(m) !== 'Aktif' ? 'tidak' : krs} /></dd>
                        </dl>
                        ${
                            m.ips.length > 1 &&
                            html`<h3>IPS per semester</h3>
                                <${Garis}
                                    seri=${[{ nama: 'IPS', data: m.ips, warna: 'var(--g1)' }]}
                                    label=${m.ips.map((_, i) => 'Semester ' + (i + 1))}
                                    pendek=${(l) => l.replace('Semester', 'Sem')}
                                    min=${0}
                                    max=${4}
                                    langkah=${1}
                                    t=${170}
                                />`
                        }`
                }
                ${
                    tab === 'studi' &&
                    (stu && m.riwayat.length
                        ? html`${Array.from({ length: m.sem - 1 }, (_, i) => m.sem - 1 - i).map(
                              (s) =>
                                  html`<section>
                                      <div class="baris antara">
                                          <h3>Semester ${s}</h3>
                                          <b class="kecil">IPS ${F.ipk(m.ips[s - 1])}</b>
                                      </div>
                                      <ul class="krs-r">
                                          ${m.riwayat
                                              .filter((r) => r.sem === s)
                                              .map(
                                                  (r) =>
                                                      html`<li>
                                                          <span>${r.nama} <span class="redup">${r.sks} SKS</span></span
                                                          >${D.lulus(r.huruf) ? html`<b>${r.huruf}</b>` : html`<${Badge} t="awas" ikon="balik">${r.huruf}, ulang<//>`}
                                                      </li>`,
                                              )}
                                      </ul>
                                  </section>`,
                          )}`
                        : html`<${Kosong} ikon="nilai" judul="Rincian nilai belum tersedia"
                              >${m.riwayat ? 'Mahasiswa ini belum menyelesaikan semester pertama.' : 'Data contoh hanya memuat rincian mata kuliah untuk S1 Informatika.'}<//
                          >`)
                }
                ${
                    tab === 'krs' &&
                    (m.riwayat && m.riwayat.length && ['diajukan', 'disetujui', 'dikembalikan', 'draf'].includes(krs)
                        ? html`<div class="baris antara">
                                  <${KrsBadge} s=${krs} /><b>${Q.sks(Q.krsKelas(m))} SKS</b>
                              </div>
                              <${Minggu} mini px=${0.36} kelas=${Q.krsKelas(m).map(Q.kelas).filter(Boolean)} />
                              <ul class="krs-r">
                                  ${Q.krsKelas(m)
                                      .map(Q.kelas)
                                      .filter(Boolean)
                                      .map(
                                          (k) =>
                                              html`<li>
                                                  <span>${UI.namaKelas(k)}</span
                                                  ><span class="redup">${W.HARI[k.hari]} ${F.jam(k.mulai)}</span>
                                              </li>`,
                                      )}
                              </ul>`
                        : html`<${Kosong}
                              ikon="krs"
                              judul=${m.riwayat ? 'Belum ada KRS semester ini' : 'Rincian KRS belum tersedia'}
                              >${m.riwayat ? 'Mahasiswa belum memilih kelas.' : 'Data contoh hanya memuat rincian KRS untuk S1 Informatika.'}<//
                          >`)
                }
                ${
                    tab === 'status' &&
                    html`${
                            bisa &&
                            (!ub
                                ? html`<div><${Btn} ikon="ubah" onClick=${() => setUb(true)}>Ubah status<//></div>`
                                : html`<div class="tumpukan">
                                      <div class="grid2">
                                          <${Select}
                                              label="Status baru"
                                              value=${st}
                                              onVal=${setSt}
                                              opsi=${KELUAR}
                                          /><${Input}
                                              label="Alasan"
                                              value=${al}
                                              onVal=${(v) => {
                                                  setAl(v);
                                                  setG('');
                                              }}
                                              galat=${g}
                                              placeholder="Nomor SK atau keterangan"
                                          />
                                      </div>
                                      ${KELUAR.indexOf(st) > 2 && html`<${Pesan} t="awas" judul="Status ini mengakhiri studi">Mahasiswa dilaporkan keluar ke PDDikti dan kursi kelasnya dilepas. Isi nomor surat keputusan.<//>`}
                                      <div class="baris">
                                          <${Btn}
                                              v="utama"
                                              onClick=${() => {
                                                  const d = Q.status(m);
                                                  if (st === d)
                                                      return setG(`Status sekarang sudah ${d}. Pilih status lain.`);
                                                  if (al.trim().length < 5)
                                                      return setG(
                                                          'Tulis alasan perubahan, misalnya nomor surat keputusan.',
                                                      );
                                                  set((s) => {
                                                      A.ubahMhs(s, m.nim, {
                                                          status: st,
                                                          log: [
                                                              { dari: d, ke: st, alasan: al.trim(), waktu: A.cap() },
                                                              ...log,
                                                          ],
                                                      });
                                                      A.audit(
                                                          s,
                                                          'Ubah status mahasiswa',
                                                          m.nim,
                                                          'Status',
                                                          d,
                                                          st,
                                                          'mhs',
                                                      );
                                                  });
                                                  setUb(false);
                                                  setAl('');
                                                  W.toast('Status mahasiswa diubah');
                                              }}
                                              >Simpan status<//
                                          ><${Btn} onClick=${() => setUb(false)}>Batal<//>
                                      </div>
                                  </div>`)
                        }
                        <h3>Riwayat status</h3>
                        <ol class="tahap">
                            ${log.map(
                                (l) =>
                                    html`<li class="ok">
                                        <i><${Icon} n="cek" s=${16} /></i>
                                        <div>
                                            <b>${l.dari} menjadi ${l.ke}</b>
                                            <p>${l.alasan}. ${F.tgl(l.waktu)}</p>
                                        </div>
                                    </li>`,
                            )}
                            <li class="ok">
                                <i><${Icon} n="cek" s=${16} /></i>
                                <div>
                                    <b
                                        >Terdaftar sebagai mahasiswa
                                        ${m.status === 'Aktif' ? 'aktif' : 'dengan status ' + m.status.toLowerCase()}</b
                                    >
                                    <p>Angkatan ${m.angkatan}</p>
                                </div>
                            </li>
                        </ol>
                        <h3>Dokumen</h3>
                        ${
                            m === D.RAKA
                                ? html`<ul class="daftar">
                                      ${S.dokumen.mhs.map(
                                          (d) =>
                                              html`<li>
                                                  <span class="ik-b t"><${Icon} n="berkas" /></span>
                                                  <div class="isi"><b>${d[0]}</b><small>${d[1]}, ${d[2]}</small></div>
                                              </li>`,
                                      )}
                                  </ul>`
                                : html`<p class="redup">Belum ada dokumen yang diunggah.</p>`
                        }`
                }
            </div><//
        >`;
    };
    UI.DetailMhs = DetailMhs;

    /* ---------- Dosen ---------- */
    const beban = (id) => Q.beban(id),
        MAKS = 12;
    const bimb = (id) => D.MHS.filter((m) => m.prodi === 'IF' && Q.pa(m) === id).length;
    const Dosen = () => {
        const S = W.S,
            [tab, setTab] = useState('dir'),
            [q, setQ] = useState(''),
            [buka, setBuka] = useState(null),
            [pa, setPa] = useState(null),
            ubah = Q.izin('kelas.kelola'),
            l = D.DOSEN.filter((d) => (d.nama + Q.nuptk(d)).toLowerCase().includes(q.toLowerCase()));
        return html`<${Kepala} judul="Dosen" ket="S1 Informatika, semester genap 2026/2027" /><${Tabs}
                label="Bagian dosen"
                value=${tab}
                onVal=${setTab}
                opsi=${[
                    ['dir', 'Direktori'],
                    ['tugas', 'Penugasan'],
                    ['beban', 'Beban mengajar'],
                    ['pa', 'Pembimbing akademik'],
                ]}
            />
            <div style=${{ height: '16px' }}></div>
            ${
                tab === 'dir' &&
                html`<div class="card rapat">
                    <div class="saring">
                        <${Cari} value=${q} onVal=${setQ} label="Cari dosen" ph="Cari nama atau NUPTK" />
                    </div>
                    <${Tabel}
                        label="Direktori dosen"
                        data=${l}
                        onBaris=${setBuka}
                        per=${12}
                        kosong=${html`<${Kosong} judul="Dosen tidak ditemukan" />`}
                        kolom=${[
                            {
                                k: 'nama',
                                t: 'Dosen',
                                r: (d) =>
                                    html`<${Orang}
                                        nama=${d.nama}
                                        sub=${Q.nuptk(d) ? 'NUPTK ' + Q.nuptk(d) : 'NUPTK belum ada'}
                                    />`,
                            },
                            { k: 'jabatan', t: 'Jabatan' },
                            { k: 'status', t: 'Kepegawaian' },
                            { k: 'b', t: 'Beban', num: 1, nilai: (d) => beban(d.id), r: (d) => `${beban(d.id)} SKS` },
                            { k: 'm', t: 'Bimbingan', num: 1, nilai: (d) => bimb(d.id), r: (d) => bimb(d.id) },
                        ]}
                    />
                </div>`
            }
            ${
                tab === 'tugas' &&
                html`<div class="card rapat">
                    <${Tabel}
                        label="Penugasan"
                        data=${S.kelas}
                        per=${12}
                        kolom=${[
                            {
                                k: 'id',
                                t: 'Kelas',
                                r: (k) => html`<b>${UI.namaKelas(k)}</b><br /><span class="redup">${k.id}</span>`,
                            },
                            { k: 'waktu', t: 'Waktu', nilai: (k) => k.hari * 2000 + k.mulai, r: F.waktu },
                            {
                                k: 'dosen',
                                t: 'Dosen',
                                nilai: (k) => Q.dosen(k.dosen).nama,
                                r: (k) => (ubah ? html`<${GantiDosen} k=${k} />` : Q.dosen(k.dosen).nama),
                            },
                        ]}
                    />
                </div>`
            }
            ${
                tab === 'beban' &&
                html`<${Card}
                    judul=${`Beban mengajar, acuan ${MAKS} SKS`}
                    ket="Hanya mengajar. Beban kerja nasional dosen tetap minimal 12 SKS mencakup seluruh tridarma, dan pembagiannya diatur kampus."
                    ><${Batang}
                        max=${18}
                        fmt=${(v) => `${v} SKS`}
                        data=${D.DOSEN.map((d) => ({ t: d.nama, v: beban(d.id), w: beban(d.id) > MAKS ? 'var(--warning)' : undefined, d })).sort((a, b) => b.v - a.v)}
                        onKlik=${(x) => setBuka(x.d)}
                    />${
                        D.DOSEN.some((d) => beban(d.id) > MAKS) &&
                        html`<div style=${{ marginTop: 'var(--sela)' }}>
                            <${Pesan}
                                t="awas"
                                judul=${`${D.DOSEN.filter((d) => beban(d.id) > MAKS).length} dosen melebihi acuan`}
                                >${D.DOSEN.filter((d) => beban(d.id) > MAKS)
                                    .map((d) => d.nama)
                                    .join('; ')}.
                                Pindahkan kelas lewat tab Penugasan.<//
                            >
                        </div>`
                    }<//
                >`
            }
            ${tab === 'pa' && html`<div class="card rapat"><${Tabel} label="Pembimbing akademik" data=${D.DOSEN.slice(0, 10)} per=${12} kolom=${[{ k: 'nama', t: 'Dosen PA', r: (d) => html`<${Orang} nama=${d.nama} sub=${d.jabatan} />` }, { k: 'n', t: 'Bimbingan', num: 1, nilai: (d) => bimb(d.id), r: (d) => `${bimb(d.id)} mahasiswa` }, { k: 'w', t: 'KRS menunggu', num: 1, nilai: (d) => tunggu(d.id), r: (d) => tunggu(d.id) }, ...(ubah ? [{ k: 'a', t: '', urut: false, r: (d) => html`<${Btn} kecil onClick=${() => setPa(d)}>Alihkan bimbingan<//>` }] : [])]} /></div>`}
            ${
                buka &&
                html`<${Dialog} jenis="laci" judul=${buka.nama} onTutup=${() => setBuka(null)}
                    ><div class="tumpukan">
                        <${Orang}
                            nama=${buka.nama}
                            s=${52}
                            sub=${Q.nuptk(buka) ? 'NUPTK ' + Q.nuptk(buka) : 'NUPTK belum ada'}
                        />
                        <dl class="dl">
                            <dt>Jabatan akademik</dt>
                            <dd>${buka.jabatan}</dd>
                            <dt>Kepegawaian</dt>
                            <dd>${buka.status}</dd>
                            <dt>Beban semester ini</dt>
                            <dd>${beban(buka.id)} SKS</dd>
                            <dt>Mahasiswa bimbingan</dt>
                            <dd>${bimb(buka.id)}</dd>
                        </dl>
                        ${!Q.nuptk(buka) && html`<${IsiNuptk} d=${buka} />`}
                        <h3>Jadwal mengajar</h3>
                        <${Minggu} mini px=${0.36} kelas=${S.kelas.filter((k) => k.dosen === buka.id)} />
                        <ul class="krs-r">
                            ${S.kelas
                                .filter((k) => k.dosen === buka.id)
                                .map(
                                    (k) =>
                                        html`<li>
                                            <span
                                                ><b>${UI.namaKelas(k)}</b><br /><span class="redup"
                                                    >${F.waktu(k)}</span
                                                ></span
                                            ><span>${k.ruang || 'Belum ada ruang'}</span>
                                        </li>`,
                                )}
                        </ul>
                    </div><//
                >`
            }
            ${pa && html`<${AlihPA} d=${pa} onTutup=${() => setPa(null)} />`}`;
    };
    const IsiNuptk = ({ d }) => {
        const [v, setV] = useState(''),
            [g, setG] = useState('');
        return (
            Q.izin('dosen.kelola') &&
            html`<div class="tumpukan">
                <${Pesan} t="awas" judul="NUPTK belum diisi"
                    >Tanpa NUPTK, kelas dosen ini belum bisa dilaporkan ke PDDikti.<//
                ><${Input}
                    label="NUPTK"
                    inputmode="numeric"
                    value=${v}
                    onVal=${(x) => {
                        setV(x.replace(/\D/g, '').slice(0, 16));
                        setG('');
                    }}
                    galat=${g}
                    bantu="16 angka"
                />
                <div>
                    <${Btn}
                        v="utama"
                        onClick=${() => {
                            if (v.length !== 16)
                                return setG(`NUPTK terdiri dari 16 angka. Yang diisi baru ${v.length}.`);
                            set((s) => {
                                s.nuptk[d.id] = v;
                                A.audit(s, 'Isi NUPTK dosen', d.nama, 'NUPTK', 'Kosong', v, 'mhs');
                            });
                            W.toast('NUPTK tersimpan');
                        }}
                        >Simpan NUPTK<//
                    >
                </div>
            </div>`
        );
    };
    const tunggu = (id) =>
        D.MHS.filter(
            (m) => m.prodi === 'IF' && Q.pa(m) === id && Q.status(m) === 'Aktif' && Q.krsStatus(m) === 'diajukan',
        ).length;
    const GantiDosen = ({ k }) =>
        html`<${Select}
            label=${html`<span class="sr">Dosen ${k.id}</span>`}
            value=${k.dosen}
            opsi=${D.DOSEN.map((d) => [d.id, d.nama])}
            onVal=${(v) => {
                const lama = k.dosen,
                    t = W.S.kelas.find((o) => o.id !== k.id && o.dosen === v && D.tumbuk(o, k));
                ubahKelas(k.id, { dosen: v }, 'Ubah dosen kelas', 'Dosen', Q.dosen(lama).nama, Q.dosen(v).nama);
                W.toast(t ? `Dosen diganti, tetapi bentrok dengan ${t.id}` : 'Dosen diganti', () =>
                    ubahKelas(
                        k.id,
                        { dosen: lama },
                        'Urungkan dosen kelas',
                        'Dosen',
                        Q.dosen(v).nama,
                        Q.dosen(lama).nama,
                    ),
                );
            }}
        />`;
    const AlihPA = ({ d, onTutup }) => {
        const [ke, setKe] = useState(D.DOSEN.find((x) => x.id !== d.id).id),
            l = D.MHS.filter((m) => m.prodi === 'IF' && Q.pa(m) === d.id),
            [n, setN] = useState(new Set(l.slice(0, 5).map((m) => m.nim)));
        return html`<${Dialog}
            lebar=${560}
            judul=${`Alihkan bimbingan ${d.nama}`}
            onTutup=${onTutup}
            kaki=${(t) =>
                html`<${Btn} onClick=${t}>Batal<//
                    ><${Btn}
                        v="utama"
                        disabled=${!n.size}
                        onClick=${() => {
                            set((s) => {
                                n.forEach((x) => A.ubahMhs(s, x, { pa: ke }));
                                A.audit(
                                    s,
                                    'Alihkan Dosen PA',
                                    `${n.size} mahasiswa`,
                                    'Dosen PA',
                                    d.nama,
                                    Q.dosen(ke).nama,
                                    'mhs',
                                );
                            });
                            W.toast(`${n.size} mahasiswa dialihkan`);
                            onTutup();
                        }}
                        >Alihkan ${n.size} mahasiswa<//
                    >`}
            ><div class="tumpukan">
                <${Select}
                    label="Dosen PA baru"
                    value=${ke}
                    onVal=${setKe}
                    opsi=${D.DOSEN.filter((x) => x.id !== d.id).map((x) => [x.id, `${x.nama}, ${bimb(x.id)} bimbingan`])}
                />
                <ul class="daftar" style=${{ maxHeight: '300px', overflow: 'auto' }}>
                    ${l.map(
                        (m) =>
                            html`<li>
                                <input
                                    type="checkbox"
                                    id=${'pa' + m.nim}
                                    checked=${n.has(m.nim)}
                                    onChange=${() => {
                                        const s = new Set(n);
                                        if (s.has(m.nim)) s.delete(m.nim);
                                        else s.add(m.nim);
                                        setN(s);
                                    }}
                                /><label for=${'pa' + m.nim} class="isi"><b>${m.nama}</b><small>${m.nim}</small></label>
                            </li>`,
                    )}
                </ul>
            </div><//
        >`;
    };

    /* ---------- Kurikulum ---------- */
    const Kurikulum = () => {
        const [tab, setTab] = useState('peta'),
            [q, setQ] = useState(''),
            [buka, setBuka] = useState(null);
        const lanjut = (k) => D.KUR.filter((c) => c.pra.includes(k));
        return html`<${Kepala}
                judul="Kurikulum"
                ket="S1 Informatika, versi 2023, berlaku untuk angkatan 2023 sampai 2026"
            /><${Tabs}
                label="Tampilan kurikulum"
                value=${tab}
                onVal=${setTab}
                opsi=${[
                    ['peta', 'Peta prasyarat'],
                    ['mk', 'Mata kuliah', D.KUR.length],
                ]}
            />
            <div style=${{ height: '16px' }}></div>
            ${
                tab === 'peta'
                    ? html`<${Peta} onBuka=${setBuka} />`
                    : html`<div class="card rapat">
                          <div class="saring">
                              <${Cari} value=${q} onVal=${setQ} label="Cari mata kuliah" ph="Cari nama atau kode" />
                          </div>
                          <${Tabel}
                              label="Mata kuliah"
                              data=${D.KUR.filter((c) => (c.nama + c.kode).toLowerCase().includes(q.toLowerCase()))}
                              kunci=${(c) => c.kode}
                              per=${14}
                              onBaris=${setBuka}
                              kosong=${html`<${Kosong} judul="Mata kuliah tidak ditemukan" />`}
                              kolom=${[
                                  { k: 'nama', t: 'Mata kuliah', r: (c) => html`<b>${c.nama}</b>` },
                                  { k: 'kode', t: 'Kode' },
                                  { k: 'sks', t: 'SKS', num: 1 },
                                  { k: 'sem', t: 'Semester', num: 1 },
                                  {
                                      k: 'jenis',
                                      t: 'Jenis',
                                      r: (c) =>
                                          c.nas ? 'Wajib nasional' : c.jenis === 'Wajib' ? 'Wajib prodi' : c.jenis,
                                  },
                                  {
                                      k: 'pra',
                                      t: 'Prasyarat',
                                      nilai: (c) => c.pra.length,
                                      r: (c) =>
                                          c.pra.map((p) => D.MK[p].nama).join(', ') ||
                                          html`<span class="redup">Tidak ada</span>`,
                                  },
                              ]}
                          />
                      </div>`
            }
            ${
                buka &&
                html`<${Dialog} judul=${buka.nama} onTutup=${() => setBuka(null)}
                    ><dl class="dl">
                        <dt>Kode</dt>
                        <dd>${buka.kode}</dd>
                        <dt>Beban</dt>
                        <dd>
                            ${buka.sks} SKS,
                            ${buka.nas ? 'wajib nasional' : buka.jenis === 'Wajib' ? 'wajib prodi' : 'pilihan'}
                        </dd>
                        ${
                            buka.kode === 'IF404' &&
                            html`<dt>Bentuk</dt>
                                <dd>Skripsi, prototipe, proyek, atau bentuk lain yang sejenis</dd>`
                        }
                        <dt>Semester</dt>
                        <dd>${buka.sem}</dd>
                        <dt>Prasyarat</dt>
                        <dd>${buka.pra.map((p) => D.MK[p].nama).join(', ') || 'Tidak ada'}</dd>
                        <dt>Dibutuhkan untuk</dt>
                        <dd>
                            ${
                                lanjut(buka.kode)
                                    .map((c) => c.nama)
                                    .join(', ') || 'Tidak ada'
                            }
                        </dd>
                        <dt>Kelas semester ini</dt>
                        <dd>
                            ${
                                W.S.kelas
                                    .filter((k) => k.kode === buka.kode)
                                    .map((k) => k.id)
                                    .join(', ') || 'Tidak dibuka'
                            }
                        </dd>
                    </dl><//
                >`
            }`;
    };
    const Peta = ({ onBuka }) => {
        const r = useRef(),
            [garis, setG] = useState([]),
            [f, setF] = useState(null);
        useLayoutEffect(() => {
            const ukur = () => {
                const b = r.current.getBoundingClientRect(),
                    P = (k) => {
                        const e = r.current.querySelector(`[data-k=${k}]`).getBoundingClientRect();
                        return { l: e.left - b.left, r: e.right - b.left, y: e.top - b.top + e.height / 2 };
                    };
                setG(
                    D.KUR.flatMap((c) =>
                        c.pra.map((p) => {
                            const a = P(p),
                                z = P(c.kode),
                                d = Math.max(20, (z.l - a.r) * 0.5);
                            return {
                                a: p,
                                z: c.kode,
                                d: `M${a.r},${a.y}C${a.r + d},${a.y} ${z.l - d},${z.y} ${z.l},${z.y}`,
                            };
                        }),
                    ),
                );
            };
            ukur();
            const o = new ResizeObserver(ukur);
            o.observe(r.current);
            return () => o.disconnect();
        }, []);
        const hulu = new Set(),
            hilir = new Set();
        if (f) {
            const u = (k) =>
                D.MK[k].pra.forEach((p) => {
                    hulu.add(p);
                    u(p);
                });
            u(f);
            const h = (k) =>
                D.KUR.forEach((c) => c.pra.includes(k) && !hilir.has(c.kode) && (hilir.add(c.kode), h(c.kode)));
            h(f);
        }
        return html`<div class="card rapat">
            <div class="saring antara">
                <p class="kecil redup" style=${{ maxWidth: '60ch' }}>
                    Arahkan kursor atau fokus ke mata kuliah untuk melihat jalurnya. Garis oranye menuju prasyarat,
                    garis biru menuju mata kuliah lanjutan.
                </p>
                <span class="kecil"
                    >${f ? html`<b>${D.MK[f].nama}</b>: ${hulu.size} prasyarat, ${hilir.size} lanjutan` : '132 SKS wajib, 12 SKS pilihan'}</span
                >
            </div>
            <div class="peta-s" tabindex="0" role="region" aria-label="Peta kurikulum, bisa digeser">
                <div class=${cx('peta', f && 'fokus')} ref=${r}>
                    <svg aria-hidden="true">
                        ${garis.map((g) => html`<path d=${g.d} class=${cx(f && (g.z === f || hulu.has(g.z)) && 'pra', f && (g.a === f || hilir.has(g.a)) && 'lanjut')} />`)}
                    </svg>
                    ${[1, 2, 3, 4, 5, 6, 7, 8].map((s) => {
                        const l = D.KUR.filter((c) => c.sem === s);
                        return html`<div class="peta-k">
                            <h3>
                                Semester ${s}<small
                                    >${l.filter((c) => c.jenis === 'Wajib').reduce((a, c) => a + c.sks, 0)} SKS
                                    wajib</small
                                >
                            </h3>
                            ${l.map((c) => html`<button type="button" data-k=${c.kode} class=${cx('simp', c.jenis === 'Pilihan' && 'pil', f === c.kode && 'on', hulu.has(c.kode) && 'p', hilir.has(c.kode) && 'l')} onPointerEnter=${(e) => e.pointerType === 'mouse' && setF(c.kode)} onPointerLeave=${() => setF(null)} onFocus=${() => setF(c.kode)} onBlur=${() => setF(null)} onClick=${() => onBuka(c)}><b>${c.nama}</b><span>${c.kode}, ${c.sks} SKS${c.jenis === 'Pilihan' ? ', pilihan' : ''}</span></button>`)}
                        </div>`;
                    })}
                </div>
            </div>
        </div>`;
    };

    /* ---------- Kelas dan penjadwalan ---------- */
    function ubahKelas(id, o, aksi, kolom, dari, ke) {
        set((s) => {
            Object.assign(
                s.kelas.find((k) => k.id === id),
                o,
            );
            A.audit(s, aksi, id, kolom, dari, ke, 'jadwal');
            if (s.krs.kelas.includes(id) && /waktu|ruang|jadwal/i.test(aksi))
                A.kabar(
                    s,
                    'mhs',
                    `Jadwal ${Q.mk(id).nama} berubah`,
                    `${kolom}: ${ke}. Periksa kembali jadwal Anda.`,
                    'jadwal',
                );
            const d = s.kelas.find((k) => k.id === id).dosen;
            if (d === 'D1') A.kabar(s, 'dosen', `Kelas ${id} diperbarui`, `${kolom}: ${dari} menjadi ${ke}.`, 'jadwal');
        });
    }
    const saranSlot = (k) => {
        const out = [],
            dur = k.selesai - k.mulai;
        for (let h = 1; h <= 5; h++)
            for (const m of [450, 610, 780, 940])
                for (const r of [k.ruang, ...D.RUANG].filter((x, i, a) => x && a.indexOf(x) === i)) {
                    if (out.length >= 3) return out;
                    if (m + dur > 1110) continue;
                    const c = { ...k, hari: h, mulai: m, selesai: m + dur, ruang: r };
                    if (!Q.masalah(c).length && !out.some((o) => o.hari === h && o.mulai === m)) out.push(c);
                }
        return out;
    };
    const FormKelas = ({ k, onTutup, baru }) => {
        const [v, setV] = useState({ ...k }),
            [g, setG] = useState({}),
            dur = D.MK[v.kode].sks * 50,
            c = { ...v, hari: +v.hari, mulai: +v.mulai, selesai: +v.mulai + dur, kap: +v.kap },
            soal = Q.masalah(c).filter((x) => x !== 'Belum punya ruang'),
            u = (o) => setV({ ...v, ...o }),
            sl = soal.length || !v.ruang ? saranSlot(c) : [];
        const jam = [];
        for (let m = 420; m + dur <= 1110; m += 10) jam.push([m, F.jam(m)]);
        if (!jam.some((j) => j[0] === +v.mulai)) jam.push([v.mulai, F.jam(v.mulai)]);
        const [simpan, sibuk, galat] = useTunda(async () => {
            await W.server(null, 550);
            if (baru) {
                set((s) => {
                    s.kelas.push({ ...c, isi: 0 });
                    A.audit(s, 'Buka kelas', c.id, 'Jadwal', 'Kosong', F.waktu(c), 'jadwal');
                });
                W.toast(`Kelas ${c.id} dibuka`);
            } else {
                const a = [],
                    b = [];
                if (c.hari !== k.hari || c.mulai !== k.mulai) {
                    a.push(F.waktu(k));
                    b.push(F.waktu(c));
                }
                if (c.ruang !== k.ruang) {
                    a.push(k.ruang || 'Tanpa ruang');
                    b.push(c.ruang || 'Tanpa ruang');
                }
                if (c.dosen !== k.dosen) {
                    a.push(Q.dosen(k.dosen).nama);
                    b.push(Q.dosen(c.dosen).nama);
                }
                if (c.kap !== k.kap) {
                    a.push(k.kap + ' kursi');
                    b.push(c.kap + ' kursi');
                }
                if (b.length) {
                    ubahKelas(k.id, c, 'Ubah jadwal kelas', 'Kelas', a.join('; '), b.join('; '));
                    W.toast(`Kelas ${k.id} diperbarui`);
                }
            }
            onTutup();
        });
        return html`<${Dialog}
            jenis="laci"
            judul=${baru ? 'Buka kelas baru' : UI.namaKelas(k)}
            onTutup=${onTutup}
            kaki=${(t) =>
                html`<${Btn} onClick=${t}>Batal<//
                    ><${Btn}
                        v="utama"
                        sibuk=${sibuk}
                        disabled=${soal.length > 0}
                        onClick=${() => {
                            const min = Q.isi(k);
                            if (!(c.kap >= Math.max(1, min)) || c.kap > 200)
                                return setG({
                                    kap: min
                                        ? `Kapasitas minimal ${min}, sesuai jumlah peserta sekarang.`
                                        : 'Isi kapasitas antara 1 dan 200.',
                                });
                            simpan();
                        }}
                        >${baru ? 'Buka kelas' : 'Simpan kelas'}<//
                    >`}
            ><div class="tumpukan">
                ${
                    baru &&
                    html`<${Select}
                            label="Mata kuliah"
                            value=${v.kode}
                            onVal=${(x) => {
                                const n = W.S.kelas.filter((o) => o.kode === x).length;
                                u({ kode: x, id: `${x}-${'ABCDEFGH'[n]}` });
                            }}
                            opsi=${D.KUR.filter((m) => m.kode !== 'IF404').map((m) => [m.kode, `${m.nama}, semester ${m.sem}`])}
                        />
                        <p class="kecil redup">Kode kelas: ${v.id}</p>`
                }
                <div class="grid2">
                    <${Select}
                        label="Hari"
                        value=${v.hari}
                        onVal=${(x) => u({ hari: +x })}
                        opsi=${[1, 2, 3, 4, 5].map((d) => [d, W.HARI[d]])}
                    /><${Select}
                        label="Mulai"
                        value=${v.mulai}
                        onVal=${(x) => u({ mulai: +x })}
                        opsi=${jam}
                        bantu=${`Selesai ${F.jam(c.selesai)} WIB, ${D.MK[v.kode].sks} SKS`}
                    /><${Select}
                        label="Ruang"
                        value=${v.ruang}
                        onVal=${(x) => u({ ruang: x })}
                        opsi=${[['', 'Belum ditentukan'], ...D.RUANG]}
                    /><${Input}
                        label="Kapasitas"
                        type="number"
                        min="1"
                        value=${v.kap}
                        onVal=${(x) => {
                            u({ kap: x });
                            setG({});
                        }}
                        galat=${g.kap}
                    />
                </div>
                <${Select}
                    label="Dosen"
                    value=${v.dosen}
                    onVal=${(x) => u({ dosen: x })}
                    opsi=${D.DOSEN.map((d) => [d.id, d.nama])}
                />
                ${soal.length ? html`<${Pesan} t="bahaya" judul="Jadwal ini bentrok">${soal.join('. ')}.<//>` : html`<${Pesan} t="sukses" judul="Tidak ada bentrok dosen maupun ruang" />`}
                ${
                    sl.length > 0 &&
                    html`<div>
                        <h3 style=${{ marginBottom: '8px' }}>Slot yang kosong</h3>
                        <div class="tumpukan t8">
                            ${sl.map((s) => html`<button type="button" class="chip" style=${{ justifyContent: 'space-between' }} onClick=${() => u({ hari: s.hari, mulai: s.mulai, ruang: s.ruang })}><span>${F.waktu(s)}, ${s.ruang}</span><b>Pakai slot</b></button>`)}
                        </div>
                    </div>`
                }${galat && html`<${Pesan} t="bahaya" judul=${galat} />`}
                ${!baru && html`<p class="kecil redup">Mahasiswa dan dosen di kelas ini mendapat notifikasi setelah jadwal disimpan.</p>`}
            </div><//
        >`;
    };
    const kelasBaru = () => ({
        id: `IF310-${'ABCDEFGH'[W.S.kelas.filter((k) => k.kode === 'IF310').length]}`,
        kode: 'IF310',
        dosen: 'D8',
        hari: 5,
        mulai: 780,
        selesai: 930,
        ruang: '',
        kap: 35,
        isi: 0,
    });
    const Kelas = () => {
        const S = W.S,
            [q, setQ] = useState(''),
            [sem, setSem] = useState(''),
            [ub, setUb] = useState(null),
            [bk, setBk] = useState(false),
            kelola = Q.izin('kelas.kelola');
        const l = S.kelas.filter(
            (k) =>
                (UI.namaKelas(k) + k.id + Q.dosen(k.dosen).nama).toLowerCase().includes(q.toLowerCase()) &&
                (!sem || D.MK[k.kode].sem === +sem),
        );
        return html`<${Kepala}
                judul="Kelas"
                ket="S1 Informatika, genap 2026/2027"
                aksi=${kelola && html`<${Btn} v="utama" ikon="plus" onClick=${() => setBk(true)}>Buka kelas<//>`}
            />
            <div class="card rapat">
                <div class="saring">
                    <${Cari}
                        value=${q}
                        onVal=${setQ}
                        label="Cari kelas"
                        ph="Cari mata kuliah, kode, atau dosen"
                    /><${Select}
                        label="Semester kurikulum"
                        value=${sem}
                        onVal=${setSem}
                        opsi=${[['', 'Semua'], 2, 4, 5, 6, 8]}
                    />
                </div>
                <${Tabel}
                    label="Daftar kelas"
                    data=${l}
                    per=${12}
                    onBaris=${kelola ? (k) => (k.hari ? setUb(k) : W.toast('Tugas akhir dibimbing perorangan dan tidak memakai jadwal mingguan')) : undefined}
                    kosong=${html`<${Kosong}
                        judul="Kelas tidak ditemukan"
                        aksi=${html`<${Btn}
                            onClick=${() => {
                                setQ('');
                                setSem('');
                            }}
                            >Hapus filter<//
                        >`}
                    />`}
                    kolom=${[
                        {
                            k: 'id',
                            t: 'Kelas',
                            r: (k) =>
                                html`<b>${UI.namaKelas(k)}</b><br /><span class="redup"
                                        >${k.id}, ${D.MK[k.kode].sks} SKS</span
                                    >`,
                        },
                        {
                            k: 'dosen',
                            t: 'Dosen',
                            nilai: (k) => Q.dosen(k.dosen).nama,
                            r: (k) => Q.dosen(k.dosen).nama,
                        },
                        { k: 'w', t: 'Waktu', nilai: (k) => k.hari * 2000 + k.mulai, r: F.waktu },
                        { k: 'ruang', t: 'Ruang', r: (k) => k.ruang || html`<${Badge} t="awas">Belum ada<//>` },
                        {
                            k: 'isi',
                            t: 'Kursi',
                            nilai: (k) => Q.isi(k) / k.kap,
                            r: (k) =>
                                html`<span>${Q.isi(k)} dari ${k.kap}</span
                                    ><${Meter}
                                        v=${Q.isi(k)}
                                        max=${k.kap}
                                        label="Kursi terisi"
                                        t=${Q.isi(k) >= k.kap ? 'bahaya' : ''}
                                    />`,
                            w: '150px',
                        },
                        {
                            k: 's',
                            t: 'Jadwal',
                            nilai: (k) => Q.masalah(k).length,
                            r: (k) => {
                                const p = Q.masalah(k);
                                return p.length
                                    ? html`<${Badge} t="bahaya" ikon="awas">Perlu diperbaiki<//>`
                                    : html`<${Badge} t="sukses">Siap<//>`;
                            },
                        },
                    ]}
                />
            </div>
            ${ub && html`<${FormKelas} k=${ub} onTutup=${() => setUb(null)} />`}${bk && html`<${FormKelas} baru k=${kelasBaru()} onTutup=${() => setBk(false)} />`}`;
    };
    const Penjadwalan = () => {
        const S = W.S,
            kelola = Q.izin('kelas.kelola'),
            [mode, setMode] = useState('ruang'),
            [v, setV] = useState({ ruang: 'Lab A', dosen: 'D4', sem: '6' }),
            [ub, setUb] = useState(null),
            soal = kelasSoal();
        const l = S.kelas.filter((k) =>
            mode === 'ruang'
                ? k.ruang === v.ruang
                : mode === 'dosen'
                  ? k.dosen === v.dosen
                  : D.MK[k.kode].sem === +v.sem,
        );
        const jatuh = (id, hari, mulai) => {
            const k = Q.kelas(id);
            if (!k) return;
            const dur = k.selesai - k.mulai,
                c = { ...k, hari, mulai: Math.min(1110 - dur, mulai) };
            c.selesai = c.mulai + dur;
            const p = Q.masalah(c).filter((x) => x !== 'Belum punya ruang');
            if (p.length) return W.toast(`Tidak dipindahkan. ${p[0]}.`);
            const lama = { hari: k.hari, mulai: k.mulai, selesai: k.selesai };
            ubahKelas(
                id,
                { hari: c.hari, mulai: c.mulai, selesai: c.selesai },
                'Ubah waktu kelas',
                'Waktu',
                F.waktu(lama),
                F.waktu(c),
            );
            W.toast(`${id} dipindah ke ${F.waktu(c)}`, () =>
                ubahKelas(id, lama, 'Urungkan waktu kelas', 'Waktu', F.waktu(c), F.waktu(lama)),
            );
        };
        return html`<${Kepala}
                judul="Penjadwalan"
                ket=${kelola ? 'Seret kelas untuk memindahkan, atau pilih kelas untuk mengubah waktu, ruang, dan dosen.' : 'Pantau pemakaian ruang dan jadwal dosen.'}
            />
            <div class="utama-sisi" style=${{ gridTemplateColumns: undefined }}>
                <div class="card">
                    <div class="baris antara" style=${{ marginBottom: '16px', alignItems: 'flex-end' }}>
                        <${Tabs}
                            seg
                            label="Tampilkan menurut"
                            value=${mode}
                            onVal=${setMode}
                            opsi=${[
                                ['ruang', 'Ruang'],
                                ['dosen', 'Dosen'],
                                ['sem', 'Semester'],
                            ]}
                        />
                        <div style=${{ width: '260px' }}>
                            ${mode === 'ruang' ? html`<${Select} label="Ruang" value=${v.ruang} onVal=${(x) => setV({ ...v, ruang: x })} opsi=${D.RUANG} />` : mode === 'dosen' ? html`<${Select} label="Dosen" value=${v.dosen} onVal=${(x) => setV({ ...v, dosen: x })} opsi=${D.DOSEN.map((d) => [d.id, d.nama])} />` : html`<${Select} label="Semester" value=${v.sem} onVal=${(x) => setV({ ...v, sem: x })} opsi=${[2, 4, 5, 6]} />`}
                        </div>
                    </div>
                    <div class="peta-s">
                        <div style=${{ minWidth: '560px' }}>
                            <${Minggu}
                                kelas=${l}
                                px=${0.8}
                                onKlik=${kelola ? setUb : undefined}
                                onJatuh=${kelola ? jatuh : undefined}
                                tandai=${(k) => Q.masalah(k).length > 0}
                                sub=${(k) => (mode === 'ruang' ? Q.dosen(k.dosen).nama : k.ruang || 'Belum ada ruang')}
                            />
                        </div>
                    </div>
                    ${!l.length && html`<p class="redup" style=${{ marginTop: '12px' }}>Belum ada kelas di sini.</p>`}
                </div>
                <${Card} judul="Masalah jadwal" ket=${soal.length ? 'Selesaikan sebelum KRS ditutup' : ''}
                    >${
                        soal.length
                            ? html`<ul class="daftar">
                                  ${soal.map(
                                      ({ k, p }) =>
                                          html`<li>
                                              <span
                                                  class=${cx('ik-b', p.some((x) => x !== 'Belum punya ruang') ? 'm' : 'k')}
                                                  ><${Icon} n="awas"
                                              /></span>
                                              <div class="isi">
                                                  <b>${UI.namaKelas(k)}</b><small>${p.join('. ')}</small>
                                              </div>
                                              ${kelola && html`<${Btn} kecil onClick=${() => setUb(k)} aria-label=${`Perbaiki ${k.id}`}>Perbaiki<//>`}
                                          </li>`,
                                  )}
                              </ul>`
                            : html`<${Kosong} ikon="cek" judul="Semua kelas siap"
                                  >Tidak ada bentrok dosen atau ruang, dan setiap kelas sudah punya ruang.<//
                              >`
                    }<//
                >
            </div>
            ${ub && html`<${FormKelas} k=${Q.kelas(ub.id)} onTutup=${() => setUb(null)} />`}`;
    };

    /* ---------- Pemantauan KRS ---------- */
    const KRS = ({ ke }) => {
        const S = W.S,
            op = S.peran === 'operator',
            akad = S.peran === 'akademik',
            semua = mhsKu(),
            r = rekapKRS(semua),
            grup = op
                ? [2026, 2025, 2024, 2023].map((a) => ({
                      id: a,
                      nama: `Angkatan ${a}`,
                      l: semua.filter((m) => m.angkatan === a),
                  }))
                : prodiKu().map((p) => ({
                      id: p.id,
                      nama: p.nama,
                      sub: D.FAK.find((f) => f.id === p.fak).nama,
                      l: semua.filter((m) => m.prodi === p.id),
                  }));
        const rows = grup.map((g) => {
            const x = rekapKRS(g.l);
            return { ...g, ...x, p: ((x.disetujui + x.diajukan) / (x.total || 1)) * 100 };
        });
        return html`<${Kepala}
                judul="Pemantauan KRS"
                ket=${`Periode ${F.rentang(...S.periode.krs)}${S.fase === 'krs' ? `, berakhir ${SisaWaktu(S.periode.krs[1])}` : ', sudah ditutup'}`}
                aksi=${html`<${Btn} ikon="unduh" onClick=${() => unduh('rekap-krs.csv', [['Unit', 'Disetujui', 'Menunggu', 'Dikembalikan', 'Draf', 'Belum'], ...rows.map((x) => [x.nama, x.disetujui, x.diajukan, x.dikembalikan, x.draf, x.belum])])}>Unduh rekap<//>`}
            />
            <${Card}
                judul=${`${F.pct(((r.disetujui + r.diajukan) / r.total) * 100)} mahasiswa aktif sudah mengajukan`}
                ket=${`${F.ang(r.total)} mahasiswa aktif${akad ? ' di semua fakultas' : ''}`}
                aksi=${S.fase === 'krs' && r.belum + r.draf > 0 && html`<${Btn} v="utama" onClick=${() => ke('mahasiswa', { f: { krs: 'belum' } })}>Lihat yang belum mengisi<//>`}
                ><${Tumpuk} data=${barKRS(r)} label="Status KRS"
            /><//>
            <div class="card rapat" style=${{ marginTop: 'var(--sela)' }}>
                <${Tabel}
                    label="Rekap KRS"
                    data=${rows}
                    kolom=${[
                        {
                            k: 'nama',
                            t: op ? 'Angkatan' : 'Program studi',
                            r: (x) => html`<b>${x.nama}</b>${x.sub && html`<br /><span class="redup">${x.sub}</span>`}`,
                        },
                        {
                            k: 'p',
                            t: 'Sudah mengajukan',
                            w: '200px',
                            r: (x) =>
                                html`<span>${F.pct(x.p)}</span
                                    ><${Meter}
                                        v=${x.p}
                                        max=${100}
                                        label="Sudah mengajukan"
                                        t=${x.p < 55 ? 'awas' : ''}
                                    />`,
                        },
                        { k: 'disetujui', t: 'Disetujui', num: 1 },
                        { k: 'diajukan', t: 'Menunggu', num: 1 },
                        { k: 'dikembalikan', t: 'Dikembalikan', num: 1 },
                        { k: 'draf', t: 'Draf', num: 1 },
                        { k: 'belum', t: 'Belum', num: 1 },
                    ]}
                />
            </div>`;
    };

    /* ---------- Pemantauan nilai ---------- */
    const Nilai = () => {
        const S = W.S,
            [buka, setB] = useState(null),
            kunci = Q.izin('nilai.kunci') && S.peran === 'operator',
            [bl, setBl] = useState(false),
            [al, setAl] = useState(''),
            [g, setG] = useState('');
        const l = S.kelas.map((k) => ({
                ...k,
                st: S.statusNilai[k.id] || 'belum',
                pr: S.fase === 'krs' ? { n: Q.isi(k), isi: 0 } : UI.progNilai(k),
            })),
            n = (s) => l.filter((x) => x.st === s).length;
        const b = buka && Q.kelas(buka),
            rows = b
                ? Q.peserta(b).map((m) => {
                      const a = Q.akhir(Q.skor(b, m));
                      return { m, a, h: a == null ? null : D.huruf(a) };
                  })
                : [];
        return html`<${Kepala}
                judul="Pemantauan nilai"
                ket=${`Masa penilaian ${F.rentang(...S.periode.nilai)}. S1 Informatika.`}
            /><${Card} judul=${`${n('terkunci')} dari ${l.length} kelas sudah terkunci`}
                ><${Tumpuk}
                    label="Status nilai kelas"
                    data=${[
                        { t: 'Terkunci', v: n('terkunci'), w: 'var(--g1)' },
                        { t: 'Menunggu pemeriksaan', v: n('dikirim'), w: 'var(--g2)' },
                        { t: 'Belum dikirim', v: n('belum'), w: 'var(--g0)' },
                    ]}
            /><//>
            <div class="card rapat" style=${{ marginTop: 'var(--sela)' }}>
                <${Tabel}
                    label="Nilai per kelas"
                    data=${l}
                    per=${12}
                    urut=${['st', 1]}
                    onBaris=${(k) => setB(k.id)}
                    kolom=${[
                        {
                            k: 'id',
                            t: 'Kelas',
                            r: (k) => html`<b>${UI.namaKelas(k)}</b><br /><span class="redup">${k.id}</span>`,
                        },
                        {
                            k: 'dosen',
                            t: 'Dosen',
                            nilai: (k) => Q.dosen(k.dosen).nama,
                            r: (k) => Q.dosen(k.dosen).nama,
                        },
                        {
                            k: 'p',
                            t: 'Kelengkapan',
                            nilai: (k) => k.pr.isi / (k.pr.n || 1),
                            w: '170px',
                            r: (k) =>
                                html`<span>${k.pr.isi} dari ${k.pr.n}</span
                                    ><${Meter}
                                        v=${k.pr.isi}
                                        max=${k.pr.n}
                                        label="Nilai terisi"
                                        t=${k.pr.isi === k.pr.n ? 'sukses' : ''}
                                    />`,
                        },
                        {
                            k: 'st',
                            t: 'Status',
                            nilai: (k) => ({ dikirim: 0, belum: 1, terkunci: 2 })[k.st],
                            r: (k) => html`<${NilaiBadge} s=${k.st} />`,
                        },
                    ]}
                />
            </div>
            ${
                b &&
                html`<${Dialog}
                    jenis="laci"
                    lebar=${620}
                    judul=${`Nilai ${UI.namaKelas(b)}`}
                    onTutup=${() => {
                        setB(null);
                        setBl(false);
                    }}
                    kaki=${
                        kunci &&
                        S.statusNilai[b.id] === 'dikirim' &&
                        html`<${Btn} ikon="balik" onClick=${() => setBl(!bl)}>Kembalikan ke dosen<//
                            ><${Btn}
                                v="utama"
                                ikon="aman"
                                onClick=${() => {
                                    set((s) => {
                                        s.statusNilai[b.id] = 'terkunci';
                                        A.audit(
                                            s,
                                            'Kunci nilai',
                                            b.id,
                                            'Status nilai',
                                            'Menunggu pemeriksaan',
                                            'Terkunci',
                                            'nilai',
                                        );
                                        if (b.dosen === 'D1')
                                            A.kabar(
                                                s,
                                                'dosen',
                                                `Nilai ${b.id} terkunci`,
                                                'Perubahan hanya lewat permintaan koreksi.',
                                                'kelas',
                                            );
                                        if (s.krs.kelas.includes(b.id))
                                            A.kabar(
                                                s,
                                                'mhs',
                                                `Nilai ${D.MK[b.kode].nama} terbit`,
                                                'Lihat di KHS semester 6.',
                                                'nilai',
                                            );
                                    });
                                    setB(null);
                                    W.toast(`Nilai ${b.id} terkunci`);
                                }}
                                >Kunci nilai<//
                            >`
                    }
                    ><div class="tumpukan">
                        <div class="baris antara">
                            <span>${Q.dosen(b.dosen).nama}</span><${NilaiBadge} s=${S.statusNilai[b.id]} />
                        </div>
                        ${!S.statusNilai[b.id] && html`<${Pesan} judul="Dosen belum mengirim nilai kelas ini">${S.fase === 'nilai' ? 'Rincian nilai bisa diperiksa setelah dosen mengirimnya.' : `Penilaian dibuka ${F.rentang(...S.periode.nilai)}.`}<//>`}
                        ${
                            bl &&
                            html`<div class="tumpukan">
                                <${Input}
                                    area
                                    label="Alasan pengembalian"
                                    value=${al}
                                    onVal=${(v) => {
                                        setAl(v);
                                        setG('');
                                    }}
                                    galat=${g}
                                />
                                <div>
                                    <${Btn}
                                        v="utama"
                                        onClick=${() => {
                                            if (al.trim().length < 10)
                                                return setG('Jelaskan apa yang harus diperbaiki, minimal 10 karakter.');
                                            set((s) => {
                                                delete s.statusNilai[b.id];
                                                A.audit(
                                                    s,
                                                    'Kembalikan nilai',
                                                    b.id,
                                                    'Status nilai',
                                                    'Menunggu pemeriksaan',
                                                    'Draf',
                                                    'nilai',
                                                );
                                                A.kabar(s, 'dosen', `Nilai ${b.id} dikembalikan`, al.trim(), 'kelas');
                                            });
                                            setB(null);
                                            setBl(false);
                                            setAl('');
                                            W.toast('Nilai dikembalikan ke dosen');
                                        }}
                                        >Kirim pengembalian<//
                                    >
                                </div>
                            </div>`
                        }
                        ${
                            S.statusNilai[b.id] &&
                            html`<h3>Sebaran nilai huruf</h3>
                                <${Kolom}
                                    label="Sebaran nilai"
                                    satuan="mahasiswa"
                                    data=${D.SKALA.map(([h]) => ({ t: h, v: rows.filter((r) => r.h === h).length }))}
                                /><${Tabel}
                                    label="Nilai mahasiswa"
                                    data=${rows}
                                    kunci=${(r) => r.m.nim}
                                    per=${10}
                                    kolom=${[
                                        {
                                            k: 'nama',
                                            t: 'Mahasiswa',
                                            nilai: (r) => r.m.nama,
                                            r: (r) =>
                                                html`<b>${r.m.nama}</b><br /><span class="redup">${r.m.nim}</span>`,
                                        },
                                        {
                                            k: 'a',
                                            t: 'Akhir',
                                            num: 1,
                                            nilai: (r) => r.a || 0,
                                            r: (r) => (r.a == null ? 'Belum lengkap' : F.des(r.a)),
                                        },
                                        { k: 'h', t: 'Huruf', num: 1, r: (r) => html`<b>${r.h}</b>` },
                                    ]}
                                />`
                        }
                    </div><//
                >`
            }`;
    };

    /* ---------- Audit ---------- */
    const IK = {
        jadwal: ['jadwal', ''],
        krs: ['krs', ''],
        nilai: ['nilai', 'k'],
        mhs: ['mhs', 't'],
        keamanan: ['aman', 'm'],
        akses: ['akun', 't'],
        periode: ['periode', ''],
        presensi: ['kelas', 't'],
        sistem: ['atur', 't'],
    };
    const Audit = () => {
        const S = W.S,
            [q, setQ] = useState(''),
            [j, setJ] = useState(''),
            [n, setN] = useState(12),
            bol =
                S.peran === 'operator'
                    ? ['jadwal', 'krs', 'nilai', 'mhs', 'presensi']
                    : S.peran === 'akademik'
                      ? ['jadwal', 'krs', 'nilai', 'mhs', 'presensi', 'periode']
                      : null;
        const l = S.audit.filter(
            (a) =>
                (!bol || bol.includes(a.jenis)) &&
                (!j || a.jenis === j) &&
                (a.aktor + a.aksi + a.objek).toLowerCase().includes(q.toLowerCase()),
        );
        return html`<${Kepala}
                judul=${S.peran === 'super' ? 'Audit log' : 'Riwayat perubahan'}
                ket="Catatan tidak bisa diubah atau dihapus. Kata sandi dan kode verifikasi tidak pernah dicatat."
                aksi=${html`<${Btn} ikon="unduh" onClick=${() => unduh('audit-log.csv', [['Waktu', 'Pelaku', 'Tindakan', 'Objek', 'Kolom', 'Sebelum', 'Sesudah'], ...l.map((a) => [a.waktu, a.aktor, a.aksi, a.objek, a.kolom, a.dari, a.ke])])}>Unduh log<//>`}
            />
            <div class="card rapat">
                <div class="saring">
                    <${Cari}
                        value=${q}
                        onVal=${setQ}
                        label="Cari riwayat"
                        ph="Cari pelaku, tindakan, atau objek"
                    /><${Select}
                        label="Jenis"
                        value=${j}
                        onVal=${setJ}
                        opsi=${[
                            ['', 'Semua'],
                            ...[
                                ['jadwal', 'Jadwal'],
                                ['krs', 'KRS'],
                                ['nilai', 'Nilai'],
                                ['mhs', 'Mahasiswa'],
                                ['presensi', 'Presensi'],
                                ['periode', 'Periode'],
                                ['akses', 'Hak akses'],
                                ['keamanan', 'Keamanan'],
                                ['sistem', 'Sistem'],
                            ].filter((x) => !bol || bol.includes(x[0])),
                        ]}
                    />
                </div>
                ${
                    l.length
                        ? html`<ul class="log">
                                  ${l.slice(0, n).map(
                                      (a) =>
                                          html`<li key=${a.id}>
                                              <span class=${cx('ik-b', (IK[a.jenis] || ['info', ''])[1])}
                                                  ><${Icon} n=${(IK[a.jenis] || ['info'])[0]}
                                              /></span>
                                              <div>
                                                  <p>
                                                      <b>${a.aktor}</b>
                                                      ${a.aksi.charAt(0).toLowerCase() + a.aksi.slice(1)} pada
                                                      <b>${a.objek}</b>
                                                  </p>
                                                  <span class="beda"
                                                      ><span class="redup">${a.kolom}</span><del>${a.dari}</del
                                                      ><${Icon} n="kanan" s=${14} /><ins>${a.ke}</ins></span
                                                  >
                                              </div>
                                              <time>${F.tgl(a.waktu)}, ${a.waktu.slice(11)} WIB</time>
                                          </li>`,
                                  )}
                              </ul>
                              ${l.length > n && html`<div style=${{ padding: '12px var(--tepi)' }}><${Btn} onClick=${() => setN(n + 12)}>Tampilkan lebih banyak<//></div>`}`
                        : html`<${Kosong} ikon="audit" judul="Tidak ada catatan yang cocok"
                              >Ubah kata kunci atau jenisnya.<//
                          >`
                }
            </div>`;
    };
    Object.assign(UI, { TugasBaris, Audit });
    const umum = {
        mahasiswa: Mahasiswa,
        dosen: Dosen,
        kurikulum: Kurikulum,
        kelas: Kelas,
        jadwal: Penjadwalan,
        krs: KRS,
        nilai: Nilai,
        audit: Audit,
    };
    HAL.operator = { ...umum, beranda: BerandaOp };
    HAL.fakultas = { ...umum, beranda: BerandaFak };
    HAL.akademik = { ...umum };
})();
