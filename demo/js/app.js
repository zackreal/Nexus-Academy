/* Bingkai aplikasi: menu per peran, rute, pencarian, notifikasi, dan kontrol simulasi. */
(function () {
    const {
        html,
        Component,
        useState,
        useEffect,
        useRef,
        useLayoutEffect,
        cx,
        Icon,
        Btn,
        IBtn,
        Select,
        Saklar,
        Tabs,
        Dialog,
        Toasts,
        Kosong,
        Card,
        Kepala,
        Ava,
    } = UI;
    const W = STORE,
        { F, Q, A, set } = W,
        { render } = window.htmPreact;

    /* [kunci, label, ikon, izin] */
    const MENU = {
        mhs: [
            [
                '',
                [
                    ['beranda', 'Beranda', 'beranda'],
                    ['krs', 'KRS', 'krs', 'krs.isi'],
                    ['jadwal', 'Jadwal', 'jadwal'],
                    ['nilai', 'Nilai', 'nilai'],
                    ['akun', 'Akun', 'akun'],
                ],
            ],
        ],
        dosen: [
            ['', [['beranda', 'Beranda', 'beranda']]],
            [
                'Mengajar',
                [
                    ['jadwal', 'Jadwal mengajar', 'jadwal'],
                    ['kelas', 'Kelas saya', 'kelas'],
                ],
            ],
            [
                'Pembimbing akademik',
                [
                    ['persetujuan', 'Persetujuan KRS', 'setuju', 'krs.setuju'],
                    ['bimbingan', 'Mahasiswa bimbingan', 'mhs'],
                ],
            ],
        ],
        operator: [
            ['', [['beranda', 'Beranda', 'beranda']]],
            [
                'Data',
                [
                    ['mahasiswa', 'Mahasiswa', 'mhs', 'mhs.lihat'],
                    ['dosen', 'Dosen', 'dosen', 'dosen.kelola'],
                ],
            ],
            [
                'Perkuliahan',
                [
                    ['kurikulum', 'Kurikulum', 'kurikulum', 'kurikulum.lihat'],
                    ['kelas', 'Kelas', 'kelas', 'kelas.kelola'],
                    ['jadwal', 'Penjadwalan', 'jadwal', 'kelas.kelola'],
                ],
            ],
            [
                'Pemantauan',
                [
                    ['krs', 'KRS', 'krs', 'krs.pantau'],
                    ['nilai', 'Nilai', 'nilai', 'nilai.kunci'],
                    ['audit', 'Riwayat perubahan', 'audit', 'audit.lihat'],
                ],
            ],
        ],
        fakultas: [
            ['', [['beranda', 'Beranda', 'beranda']]],
            [
                'Data',
                [
                    ['mahasiswa', 'Mahasiswa', 'mhs', 'mhs.lihat'],
                    ['dosen', 'Dosen', 'dosen', 'dosen.kelola'],
                ],
            ],
            [
                'Pemantauan',
                [
                    ['jadwal', 'Jadwal dan ruang', 'jadwal'],
                    ['krs', 'KRS', 'krs', 'krs.pantau'],
                    ['nilai', 'Nilai', 'nilai', 'nilai.kunci'],
                    ['laporan', 'Laporan', 'laporan', 'laporan.lihat'],
                ],
            ],
        ],
        akademik: [
            ['', [['beranda', 'Beranda', 'beranda']]],
            [
                'Pengaturan akademik',
                [
                    ['periode', 'Periode akademik', 'periode', 'periode.kelola'],
                    ['kalender', 'Kalender', 'jadwal', 'periode.kelola'],
                    ['kurikulum', 'Kurikulum', 'kurikulum', 'kurikulum.lihat'],
                    ['kebijakan', 'Kebijakan', 'atur', 'periode.kelola'],
                ],
            ],
            [
                'Pemantauan',
                [
                    ['mahasiswa', 'Mahasiswa', 'mhs', 'mhs.lihat'],
                    ['krs', 'KRS', 'krs', 'krs.pantau'],
                    ['nilai', 'Nilai', 'nilai', 'nilai.kunci'],
                    ['koreksi', 'Koreksi nilai', 'balik', 'nilai.koreksi'],
                    ['lulus', 'Kelulusan', 'setuju', 'lulus.tetap'],
                    ['pddikti', 'Pelaporan PDDikti', 'unggah', 'pddikti.lapor'],
                    ['laporan', 'Laporan', 'laporan', 'laporan.lihat'],
                    ['audit', 'Riwayat perubahan', 'audit', 'audit.lihat'],
                ],
            ],
        ],
        super: [
            ['', [['beranda', 'Beranda', 'beranda']]],
            [
                'Akses',
                [
                    ['pengguna', 'Pengguna', 'akun', 'sistem.kelola'],
                    ['izin', 'Peran dan izin', 'setuju', 'sistem.kelola'],
                    ['organisasi', 'Organisasi', 'org', 'sistem.kelola'],
                ],
            ],
            [
                'Sistem',
                [
                    ['keamanan', 'Keamanan', 'aman', 'sistem.kelola'],
                    ['audit', 'Audit log', 'audit', 'audit.lihat'],
                    ['migrasi', 'Migrasi data', 'migrasi', 'sistem.kelola'],
                    ['pengaturan', 'Pengaturan sistem', 'atur', 'sistem.kelola'],
                ],
            ],
        ],
        pimpinan: [
            ['', [['beranda', 'Ringkasan', 'beranda']]],
            [
                'Laporan',
                [
                    ['fakultas', 'Perbandingan fakultas', 'org', 'laporan.lihat'],
                    ['kinerja', 'Kinerja akademik', 'laporan', 'laporan.lihat'],
                ],
            ],
        ],
    };
    const LAIN = { notifikasi: 'Notifikasi', akun: 'Akun' };
    const butir = (p) => MENU[p].flatMap((g) => g[1]);
    const cariButir = (p, k) =>
        butir(p).find((b) => b[0] === k) || (LAIN[k] && [k, LAIN[k], k === 'akun' ? 'akun' : 'lonceng']);
    const lencana = (p, k) =>
        p === 'dosen' && k === 'persetujuan'
            ? UI.antreanPA().length
            : p === 'operator' && k === 'jadwal'
              ? W.S.kelas.filter((x) => Q.masalah(x).length).length
              : p === 'operator' && k === 'nilai'
                ? Object.values(W.S.statusNilai).filter((x) => x === 'dikirim').length
                : p === 'akademik' && k === 'koreksi'
                  ? W.S.koreksi.filter((x) => x.status === 'menunggu').length
                  : 0;

    const Samping = ({ rute, ke, ciut, setCiut, diLaci }) => {
        const S = W.S,
            r = useRef(),
            [y, setY] = useState(null);
        useLayoutEffect(() => {
            const u = () => {
                const a = r.current && r.current.querySelector('[aria-current]');
                setY(a ? a.offsetTop : null);
            };
            u();
            const o = new ResizeObserver(u);
            o.observe(r.current);
            return () => o.disconnect();
        }, [rute.k, S.peran, ciut, JSON.stringify(S.izin)]);
        return html`<div class="samping">
            <div class="merek">
                <span>N<span class="sisa">EXUS</span></span> <small>Academic</small>
            </div>
            <nav class="menu" ref=${r} aria-label="Menu utama">
                ${y != null && html`<i class="ind" style=${{ transform: `translateY(${y}px)` }}></i>`}${MENU[
                    S.peran
                ].map(([g, l]) => {
                    const v = l.filter((b) => Q.izin(b[3]));
                    return (
                        v.length > 0 &&
                        html`${g && html`<div class="menu-g">${g}</div>`}${v.map(([k, t, i]) => {
                            const n = lencana(S.peran, k);
                            return html`<a
                                href=${`#${S.peran}-${k}`}
                                key=${k}
                                aria-current=${rute.k === k ? 'page' : undefined}
                                aria-label=${n ? `${t}, ${n} perlu ditangani` : t}
                                title=${ciut ? t : undefined}
                                onClick=${(e) => {
                                    e.preventDefault();
                                    ke(k);
                                }}
                                ><${Icon} n=${i} /><span>${t}</span>${n > 0 && html`<b class="hit">${n}</b>`}</a
                            >`;
                        })}`
                    );
                })}
            </nav>
            ${
                !diLaci &&
                html`<div class="samping-k">
                    <button
                        type="button"
                        class="ibtn"
                        aria-expanded=${ciut ? 'false' : 'true'}
                        aria-label=${ciut ? 'Lebarkan menu' : 'Ciutkan menu'}
                        title=${ciut ? 'Lebarkan menu' : 'Ciutkan menu'}
                        onClick=${() => setCiut(!ciut)}
                    >
                        <${Icon} n=${ciut ? 'kanan' : 'kiri'} />
                    </button>
                </div>`
            }
        </div>`;
    };

    const Palet = ({ ke, tutup }) => {
        const S = W.S,
            [q, setQ] = useState(''),
            [i, setI] = useState(0),
            t = q.toLowerCase();
        const hal = [
            ...butir(S.peran)
                .filter((b) => Q.izin(b[3]))
                .map((b) => ({ n: b[1], i: b[2], j: 'Halaman', f: () => ke(b[0]) })),
            { n: 'Notifikasi', i: 'lonceng', j: 'Halaman', f: () => ke('notifikasi') },
            { n: 'Akun', i: 'akun', j: 'Halaman', f: () => ke('akun') },
            {
                n: S.tema === 'gelap' ? 'Pakai tema terang' : 'Pakai tema gelap',
                i: 'gelap',
                j: 'Tindakan',
                f: () => set((s) => (s.tema = s.tema === 'gelap' ? 'terang' : 'gelap')),
            },
        ].filter((x, a, l) => x.n.toLowerCase().includes(t) && l.findIndex((y) => y.n === x.n) === a);
        const org =
            t.length > 1 && ['operator', 'fakultas', 'akademik'].includes(S.peran) && Q.izin('mhs.lihat')
                ? UI.mhsKu()
                      .filter((m) => (m.nama + m.nim).toLowerCase().includes(t))
                      .slice(0, 6)
                      .map((m) => ({ n: m.nama, i: 'mhs', j: m.nim, f: () => ke('mahasiswa', { q: m.nim }) }))
                : t.length > 1 && S.peran === 'dosen'
                  ? UI.antreanPA()
                        .map((a) => a.m)
                        .filter((m) => m.nama.toLowerCase().includes(t))
                        .map((m) => ({ n: m.nama, i: 'mhs', j: 'KRS menunggu', f: () => ke('persetujuan') }))
                  : [];
        const l = [...hal, ...org],
            pilih = (x) => {
                tutup();
                x.f();
            };
        return html`<${Dialog} jenis="modal palet" judul="Cari" onTutup=${tutup}
            >${html`<label class="sr" for="palet-q">Cari halaman${org.length ? ' atau mahasiswa' : ''}</label
                ><input
                    id="palet-q"
                    autocomplete="off"
                    autofocus
                    placeholder=${['operator', 'fakultas', 'akademik'].includes(S.peran) ? 'Cari halaman, nama, atau NIM' : 'Cari halaman'}
                    value=${q}
                    role="combobox"
                    aria-expanded="true"
                    aria-controls="palet-l"
                    aria-activedescendant=${l[i] ? 'p' + i : undefined}
                    onInput=${(e) => {
                        setQ(e.target.value);
                        setI(0);
                    }}
                    onKeyDown=${(e) => {
                        if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            setI(Math.min(l.length - 1, i + 1));
                        }
                        if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            setI(Math.max(0, i - 1));
                        }
                        if (e.key === 'Enter' && l[i]) {
                            e.preventDefault();
                            pilih(l[i]);
                        }
                    }}
                />
                <ul id="palet-l" role="listbox" aria-label="Hasil">
                    ${l.map(
                        (x, n) =>
                            html`<li role="presentation">
                                <button
                                    type="button"
                                    role="option"
                                    id=${'p' + n}
                                    tabindex="-1"
                                    aria-selected=${n === i ? 'true' : 'false'}
                                    onPointerMove=${() => setI(n)}
                                    onClick=${() => pilih(x)}
                                >
                                    <${Icon} n=${x.i} /><span>${x.n}</span><small>${x.j}</small>
                                </button>
                            </li>`,
                    )}${!l.length && html`<li style=${{ padding: '16px' }} class="redup">Tidak ada hasil untuk "${q}". Coba kata lain.</li>`}
                </ul>`}<//
        >`;
    };

    const IsiNotif = ({ ke, tutup, semua }) => {
        const [f, setF] = useState('semua'),
            l = Q.notif().filter((n) => f === 'semua' || !n.baca);
        return html`${
            semua &&
            html`<div style=${{ marginBottom: '16px' }}>
                <${Tabs}
                    seg
                    label="Saring notifikasi"
                    value=${f}
                    onVal=${setF}
                    opsi=${[
                        ['semua', 'Semua'],
                        ['belum', 'Belum dibaca', Q.notif().filter((n) => !n.baca).length],
                    ]}
                />
            </div>`
        }${
            l.length
                ? html`<ul class="daftar">
                      ${l.slice(0, semua ? 50 : 6).map(
                          (n) =>
                              html`<li key=${n.id} style=${{ alignItems: 'flex-start' }}>
                                  <span class=${cx('ik-b', n.baca && 't')}><${Icon} n="lonceng" /></span>
                                  <div class="isi">
                                      <b>${n.judul}</b><small>${n.isi}</small
                                      ><small>${n.waktu}${n.baca ? '' : ', belum dibaca'}</small>
                                  </div>
                                  <${Btn}
                                      kecil
                                      onClick=${() => {
                                          set((s) => {
                                              const x = s.notif.find((y) => y.id === n.id);
                                              if (x) x.baca = true;
                                          });
                                          if (tutup) tutup();
                                          ke(n.ke);
                                      }}
                                      aria-label=${`Buka: ${n.judul}`}
                                      >Buka<//
                                  >
                              </li>`,
                      )}
                  </ul>`
                : html`<${Kosong} ikon="lonceng" judul="Tidak ada notifikasi baru"
                      >Kabar tentang KRS, jadwal, dan nilai muncul di sini.<//
                  >`
        }`;
    };
    const tandaiSemua = () =>
        set((s) =>
            s.notif.forEach((n) => {
                if (n.peran === s.peran) n.baca = true;
            }),
        );
    const HalNotif = ({ ke }) =>
        html`<${Kepala}
                judul="Notifikasi"
                aksi=${html`<${Btn} ikon="cek" disabled=${!Q.notif().some((n) => !n.baca)} onClick=${tandaiSemua}>Tandai semua dibaca<//>`}
            /><${Card}><${IsiNotif} ke=${ke} semua /><//>`;

    const Simulasi = ({ tutup, ke }) => {
        const S = W.S;
        return html`<${Dialog} jenis="laci" lebar=${440} judul="Kontrol simulasi" onTutup=${tutup}
            ><div class="tumpukan" style=${{ gap: '24px' }}>
                <p class="redup kecil">Panel ini hanya ada di demo, untuk mencoba peran, waktu, dan kondisi gagal.</p>
                <${Select}
                    label="Masuk sebagai"
                    value=${S.peran}
                    onVal=${(v) => {
                        set((s) => (s.peran = v));
                        ke('beranda');
                    }}
                    opsi=${Object.entries(W.PERAN).map(([k, p]) => [k, `${p.label}, ${p.nama.replace(/,.*/, '')}`])}
                />
                <div class="field">
                    <b class="kecil">Tahap semester</b
                    ><${Tabs} seg label="Tahap semester" value=${S.fase} onVal=${A.fase} opsi=${W.FASE} />
                    <p class="bantu">Tanggal aplikasi: ${F.hariTgl(Q.hariIni())}</p>
                </div>
                <div class="field">
                    <b class="kecil">Koneksi</b
                    ><${Tabs}
                        seg
                        label="Koneksi"
                        value=${S.sim.net}
                        onVal=${(v) => {
                            set((s) => {
                                s.sim.net = v;
                                if (v !== 'offline' && s.krs.belum) {
                                    s.krs.belum = false;
                                    s.krs.simpan = W.jamKini();
                                }
                            });
                        }}
                        opsi=${[
                            ['normal', 'Normal'],
                            ['lambat', 'Lambat'],
                            ['offline', 'Terputus'],
                        ]}
                    />
                </div>
                <div>
                    <b class="kecil">Kondisi khusus</b
                    ><${Saklar}
                        label="Kursi habis saat KRS diajukan"
                        bantu="Berlaku untuk satu pengajuan mahasiswa"
                        on=${S.sim.penuh}
                        onVal=${(v) => set((s) => (s.sim.penuh = v))}
                    /><${Saklar}
                        label="UKT Raka belum lunas"
                        on=${!!S.sim.ukt}
                        onVal=${(v) => set((s) => (s.sim.ukt = v))}
                    /><${Saklar}
                        label="KRS diubah dari perangkat lain"
                        on=${S.sim.konflik}
                        onVal=${(v) => set((s) => (s.sim.konflik = v))}
                    /><${Saklar}
                        label="Halaman gagal dimuat"
                        on=${!!S.sim.gagal}
                        onVal=${(v) => set((s) => (s.sim.gagal = v))}
                    />
                </div>
                <div class="baris">
                    <${Btn}
                        ikon="jam"
                        onClick=${() => {
                            tutup();
                            set((s) => (s.sesiHabis = true));
                        }}
                        >Akhiri sesi<//
                    ><${Btn}
                        ikon="balik"
                        onClick=${() => {
                            const m = S.masuk,
                                p = S.peran;
                            A.reset();
                            set((s) => {
                                s.masuk = m;
                                s.peran = p;
                            });
                            tutup();
                            ke('beranda');
                            W.toast('Data contoh dikembalikan seperti semula');
                        }}
                        >Atur ulang data<//
                    >
                </div>
            </div><//
        >`;
    };
    const SesiHabis = ({ keluar }) => {
        const [s, setS] = useState(''),
            [g, setG] = useState(''),
            P = W.PERAN[W.S.peran];
        const buka = (e) => {
            if (e) e.preventDefault();
            if (!s) return setG('Isi kata sandi untuk melanjutkan.');
            set((x) => (x.sesiHabis = false));
            W.toast('Sesi dilanjutkan');
        };
        return html`<${Dialog}
            judul="Sesi Anda berakhir"
            onTutup=${() => setG('Masuk lagi atau keluar untuk melanjutkan.')}
            key=${g ? 'g' : 'a'}
            kaki=${html`<${Btn} onClick=${keluar}>Keluar<//><${Btn} v="utama" onClick=${buka}>Lanjutkan sesi<//>`}
            ><form class="tumpukan" onSubmit=${buka}>
                <p>
                    Tidak ada aktivitas selama ${W.S.pengaturan.sesi} menit. Pekerjaan yang sudah tersimpan tetap aman,
                    dan Anda kembali ke halaman ini.
                </p>
                <${UI.Input}
                    label=${`Kata sandi ${P.email}`}
                    type="password"
                    autocomplete="current-password"
                    value=${s}
                    onVal=${setS}
                    galat=${g}
                    bantu="Di demo ini, isi apa saja."
                /></form
        ><//>`;
    };
    const Salin = () => {
        const x = W.S._salin,
            [ok, setOk] = useState(false),
            r = useRef();
        if (!x) return null;
        return html`<${Dialog}
            lebar=${640}
            judul=${x.nama}
            onTutup=${() => set((s) => (s._salin = null))}
            kaki=${html`<${Btn}
                v="utama"
                ikon="cek"
                onClick=${async () => {
                    try {
                        await navigator.clipboard.writeText(x.isi);
                        setOk(true);
                    } catch {
                        r.current.select();
                        setOk('pilih');
                    }
                }}
                >${ok === true ? 'Tersalin' : 'Salin isi'}<//
            >`}
            ><p style=${{ marginBottom: '12px' }}>
                ${ok === 'pilih' ? 'Teks sudah dipilih. Tekan Ctrl+C atau tahan untuk menyalin.' : 'Unduhan tidak tersedia di tampilan ini. Salin isinya, lalu tempel ke Excel.'}
            </p>
            <label class="sr" for="salin">Isi berkas</label
            ><textarea id="salin" class="salin" ref=${r} readonly value=${x.isi}></textarea>
        <//>`;
    };
    const Kerangka = () =>
        html`<div class="kerangka" role="status" aria-label="Memuat halaman">
            <i style=${{ height: '36px', width: 'min(320px, 70%)' }}></i><i style=${{ height: '120px' }}></i>
            <div class="grid2"><i style=${{ height: '260px' }}></i><i style=${{ height: '260px' }}></i></div>
        </div>`;

    class Jaga extends Component {
        componentDidCatch(e) {
            console.error(e);
            this.setState({ e });
        }
        componentWillReceiveProps(n) {
            if (n.k !== this.props.k) this.setState({ e: null });
        }
        render(p, s) {
            return s.e
                ? html`<div class="card">
                      <${Kosong}
                          ikon="awas"
                          judul="Halaman ini tidak bisa ditampilkan"
                          aksi=${html`<${Btn} onClick=${() => this.setState({ e: null })}>Coba lagi<//>`}
                          >Pekerjaan Anda yang sudah tersimpan tetap aman. Bila terulang, atur ulang data lewat Kontrol
                          simulasi.<//
                      >
                  </div>`
                : p.children;
        }
    }

    const Isi = ({ rute, ke, keluar }) => {
        const S = W.S,
            b = cariButir(S.peran, rute.k),
            [muat, setMuat] = useState(false),
            kunci = S.peran + rute.k + (rute.p ? JSON.stringify(rute.p) : '');
        useEffect(() => {
            if (S.sim.net !== 'lambat') return setMuat(false);
            setMuat(true);
            const t = setTimeout(() => setMuat(false), 1500);
            return () => clearTimeout(t);
        }, [kunci, S.sim.net]);
        const C = rute.k === 'akun' ? HAL.umum.akun : rute.k === 'notifikasi' ? HalNotif : HAL[S.peran][rute.k];
        if (!b || !C)
            return html`<${Kosong}
                judul="Halaman tidak ditemukan"
                aksi=${html`<${Btn} v="utama" onClick=${() => ke('beranda')}>Ke beranda<//>`}
                >Alamatnya salah atau halamannya sudah dipindah.<//
            >`;
        if (!Q.izin(b[3]))
            return html`<div class="card">
                <${Kosong}
                    ikon="aman"
                    judul="Anda tidak punya akses ke halaman ini"
                    aksi=${html`<${Btn} v="utama" onClick=${() => ke('beranda')}>Ke beranda<//>`}
                    >Peran ${W.PERAN[S.peran].label} belum diberi izin. Minta Super Admin bila Anda memerlukannya.<//
                >
            </div>`;
        if (muat) return html`<div style=${rute.k === 'beranda' ? { paddingTop: '8px' } : {}}><${Kerangka} /></div>`;
        if (S.sim.gagal)
            return html`<div class="card">
                <${Kosong}
                    ikon="awas"
                    judul=${`${b[1]} gagal dimuat`}
                    aksi=${html`<${Btn} v="utama" ikon="balik" onClick=${() => set((s) => (s.sim.gagal = false))}>Coba lagi<//>`}
                    >Server tidak merespons. Data yang sudah tersimpan tidak berubah.<//
                >
            </div>`;
        return html`<${Jaga} k=${kunci}
            ><div class="masuk-hal" key=${kunci}><${C} ke=${ke} param=${rute.p} keluar=${keluar} /></div
        ><//>`;
    };

    const baca = () => {
        const [p, ...k] = location.hash.slice(1).split('-');
        return W.PERAN[p] && cariButir(p, k.join('-')) ? { p, k: k.join('-') } : null;
    };
    const App = () => {
        const [, tik] = useState(0),
            [rute, setRute] = useState(() => {
                const b = baca();
                return { k: b && b.p === W.S.peran ? b.k : 'beranda' };
            }),
            [ov, setOv] = useState(null),
            [gulir, setGulir] = useState(false),
            main = useRef(),
            S = W.S;
        useEffect(() => {
            const f = () => tik((n) => n + 1);
            W.subs.add(f);
            return () => W.subs.delete(f);
        }, []);
        const ke = (k, p) => {
            setRute({ k, p });
            setOv(null);
            try {
                history.replaceState(null, '', `#${W.S.peran}-${k}`);
            } catch {}
            scrollTo(0, 0);
            requestAnimationFrame(() => {
                const j = document.querySelector('main h1');
                if (j) j.focus({ preventScroll: true });
            });
        };
        useEffect(() => {
            const b = baca();
            if (b && !W.S.masuk) {
                set((s) => {
                    s.masuk = true;
                    s.peran = b.p;
                });
                setRute({ k: b.k });
            } else if (b && b.p !== W.S.peran) {
                set((s) => (s.peran = b.p));
                setRute({ k: b.k });
            }
            const hs = () => {
                const x = baca();
                if (x) {
                    if (x.p !== W.S.peran || !W.S.masuk)
                        set((s) => {
                            s.peran = x.p;
                            s.masuk = true;
                        });
                    setRute((r) => (r.k === x.k ? r : { k: x.k }));
                }
            };
            const kd = (e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && W.S.masuk) {
                        e.preventDefault();
                        setOv('cari');
                    }
                },
                sc = () => setGulir(scrollY > 12);
            addEventListener('hashchange', hs);
            addEventListener('keydown', kd);
            addEventListener('scroll', sc, { passive: true });
            return () => {
                removeEventListener('hashchange', hs);
                removeEventListener('keydown', kd);
                removeEventListener('scroll', sc);
            };
        }, []);
        useEffect(() => {
            const mq = matchMedia('(prefers-color-scheme: dark)'),
                f = () => {
                    const luar = document.documentElement.dataset.theme,
                        g = W.S.tema ? W.S.tema === 'gelap' : luar ? luar === 'dark' : mq.matches;
                    document.documentElement.classList.toggle('dark', g);
                };
            f();
            mq.addEventListener('change', f);
            const o = new MutationObserver(f);
            o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
            return () => {
                mq.removeEventListener('change', f);
                o.disconnect();
            };
        }, [S.tema]);
        const keluar = () => {
            set((s) => {
                s.masuk = false;
                s.sesiHabis = false;
            });
            setOv(null);
            setRute({ k: 'beranda' });
            try {
                history.replaceState(null, '', location.pathname + location.search);
            } catch {}
        };
        if (!S.masuk)
            return html`<${UI.Masuk}
                    kePeran=${(p) => {
                        set((s) => {
                            s.masuk = true;
                            s.peran = p;
                        });
                        ke('beranda');
                    }}
                /><${Toasts} />`;
        const P = W.PERAN[S.peran],
            b = cariButir(S.peran, rute.k) || ['', 'Halaman'],
            hero = rute.k === 'beranda' && !S.sim.gagal && S.sim.net !== 'lambat',
            mhs = S.peran === 'mhs',
            belum = Q.notif().filter((n) => !n.baca).length,
            gelap = document.documentElement.classList.contains('dark'),
            iMenu = butir('mhs').findIndex((x) => x[0] === rute.k);
        return html`<a
                class="lewati"
                href="#isi"
                onClick=${(e) => {
                    e.preventDefault();
                    main.current.focus();
                }}
                >Lewati ke isi</a
            >
            <div class=${cx('app', S.ciut && 'ciut', hero && 'di-hero', mhs && 'ada-bawah')}>
                <${Samping} rute=${rute} ke=${ke} ciut=${S.ciut} setCiut=${(v) => set((s) => (s.ciut = v))} />
                <div class="badan">
                    <header class=${cx('atas', gulir && 'gulir')}>
                        ${!mhs && html`<${IBtn} n="menu" label="Buka menu" c="hanya-hp" onClick=${() => setOv('menu')} />`}
                        <nav class="jejak" aria-label="Lokasi">
                            ${
                                rute.k === 'beranda'
                                    ? html`<b
                                          >${mhs ? html`<span class="hanya-hp">NEXUS Academic</span><span class="hanya-d">Beranda</span>` : b[1]}</b
                                      >`
                                    : html`<a
                                              href=${`#${S.peran}-beranda`}
                                              onClick=${(e) => {
                                                  e.preventDefault();
                                                  ke('beranda');
                                              }}
                                              >Beranda</a
                                          ><${Icon} n="kanan" s=${14} />${
                                              rute.p && rute.p.id
                                                  ? html`<a
                                                            href=${`#${S.peran}-${rute.k}`}
                                                            onClick=${(e) => {
                                                                e.preventDefault();
                                                                ke(rute.k);
                                                            }}
                                                            >${b[1]}</a
                                                        ><${Icon} n="kanan" s=${14} /><b>${rute.p.id}</b>`
                                                  : html`<b>${b[1]}</b>`
                                          }`
                            }
                        </nav>
                        <button type="button" class="cari-m" aria-label="Cari halaman" onClick=${() => setOv('cari')}>
                            <${Icon} n="cari" s=${18} /><span>Cari halaman</span><kbd>Ctrl K</kbd></button
                        ><button
                            type="button"
                            class="sim-t"
                            aria-label="Buka kontrol simulasi"
                            onClick=${() => setOv('sim')}
                        >
                            <${Icon} n="simulasi" s=${18} /><span>Simulasi</span>
                        </button>
                        <${IBtn}
                            n=${gelap ? 'terang' : 'gelap'}
                            c="hanya-d"
                            label=${gelap ? 'Pakai tema terang' : 'Pakai tema gelap'}
                            onClick=${() => set((s) => (s.tema = gelap ? 'terang' : 'gelap'))}
                        /><button
                            type="button"
                            class="ibtn"
                            aria-label=${belum ? `Notifikasi, ${belum} belum dibaca` : 'Notifikasi'}
                            title="Notifikasi"
                            onClick=${() => setOv('notif')}
                        >
                            <${Icon}
                                n="lonceng"
                            />${belum > 0 && html`<span class="titik" aria-hidden="true">${belum}</span>`}</button
                        ><button
                            type="button"
                            class="pro"
                            aria-label=${`Akun ${P.nama}`}
                            title=${P.nama}
                            onClick=${() => ke('akun')}
                        >
                            <${Ava} nama=${P.nama} s=${36} />
                        </button>
                    </header>
                    ${S.sim.net === 'offline' && html`<div class="net" role="status" style=${{ position: 'relative', zIndex: 4 }}><${Icon} n="awas" s=${18} />Koneksi terputus. Anda masih bisa melihat data, perubahan dikirim setelah tersambung.</div>`}
                    <main id="isi" tabindex="-1" ref=${main} style=${{ outline: 'none' }}>
                        <${Isi} rute=${rute} ke=${ke} keluar=${keluar} />
                    </main>
                    <footer class="kaki-app">
                        Demo NEXUS Academic. Semua nama, angka, dan kejadian fiktif.${' '}
                        <a href="https://github.com/zackreal/Nexus-Academy">Kode sumber di GitHub</a>
                    </footer>
                </div>
                ${
                    mhs &&
                    html`<nav class="bawah" aria-label="Menu utama">
                        ${iMenu >= 0 && html`<i style=${{ left: `${iMenu * 20 + 10}%` }}></i>`}${butir('mhs')
                            .filter((x) => Q.izin(x[3]))
                            .map(
                                ([k, t, i]) =>
                                    html`<a
                                        href=${`#mhs-${k}`}
                                        aria-current=${rute.k === k ? 'page' : undefined}
                                        onClick=${(e) => {
                                            e.preventDefault();
                                            ke(k);
                                        }}
                                        ><${Icon} n=${i} s=${22} />${t}</a
                                    >`,
                            )}
                    </nav>`
                }
            </div>
            ${ov === 'cari' && html`<${Palet} ke=${ke} tutup=${() => setOv(null)} />`}${
                ov === 'sim' &&
                html`<${Simulasi}
                    ke=${(k) => {
                        setRute({ k });
                        try {
                            history.replaceState(null, '', `#${W.S.peran}-${k}`);
                        } catch {}
                    }}
                    tutup=${() => setOv(null)}
                />`
            }
            ${ov === 'notif' && html`<${Dialog} jenis="laci" lebar=${460} judul="Notifikasi" onTutup=${() => setOv(null)} kaki=${html`<${Btn} disabled=${!belum} onClick=${tandaiSemua}>Tandai semua dibaca<//><${Btn} onClick=${() => ke('notifikasi')}>Lihat semua<//>`}><${IsiNotif} ke=${ke} tutup=${() => setOv(null)} /><//>`}
            ${ov === 'menu' && html`<${MenuHP} tutup=${() => setOv(null)}><${Samping} diLaci rute=${rute} ke=${ke} /><//>`}
            ${S.sesiHabis && html`<${SesiHabis} keluar=${keluar} />`}<${Salin} /><${Toasts} />`;
    };
    const MenuHP = ({ children, tutup }) => {
        const r = useRef();
        useEffect(() => {
            r.current.showModal();
        }, []);
        return html`<dialog
            ref=${r}
            class="dlg menu-hp"
            aria-label="Menu"
            onCancel=${(e) => {
                e.preventDefault();
                tutup();
            }}
            onMouseDown=${(e) => e.target === r.current && tutup()}
        >
            <button type="button" class="ibtn tutup-m" aria-label="Tutup menu" onClick=${tutup}>
                <${Icon} n="tutup" /></button
            >${children}
        </dialog>`;
    };
    const akar = document.getElementById('app');
    akar.innerHTML = '';
    render(html`<${App} />`, akar);
})();
