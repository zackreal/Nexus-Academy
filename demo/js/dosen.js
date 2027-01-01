/* Layar dosen dan Dosen PA: mengajar, presensi, nilai, persetujuan KRS, bimbingan. */
(function () {
    const {
        html,
        useState,
        useEffect,
        useMemo,
        useRef,
        cx,
        Icon,
        Btn,
        IBtn,
        Badge,
        KrsBadge,
        NilaiBadge,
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
        Kolom,
        Spark,
        Minggu,
        unduh,
        useTunda,
        Hero,
        SisaWaktu,
    } = UI;
    const W = STORE,
        { F, Q, A, set } = W,
        D = DATA,
        AKU = 'D1';
    const kelasku = () => W.S.kelas.filter((k) => k.dosen === AKU);
    const bimbinganku = () => D.MHS.filter((m) => m.prodi === 'IF' && Q.pa(m) === AKU && m.sem < 9);
    const antrean = () =>
        bimbinganku()
            .filter((m) => Q.krsStatus(m) === 'diajukan')
            .map((m) => ({ m, sejak: m === D.RAKA ? 0 : 1 + (D.hash(m.nim) % 3) }))
            .sort((a, b) => b.sejak - a.sejak);
    /* Teks sel disimpan sendiri supaya ketikan tidak tertimpa saat lembar digambar ulang */
    const Sel = ({ r, c, label, v, salah, simpan, tekan, tempel }) => {
        const asli = v == null ? '' : String(v).replace('.', ','),
            [t, setT] = useState(asli);
        useEffect(() => setT(asli), [asli]);
        return html`<input
            inputmode="decimal"
            data-r=${r}
            data-c=${c}
            aria-label=${label}
            aria-invalid=${salah ? 'true' : undefined}
            title=${salah ? 'Isi angka 0 sampai 100' : undefined}
            value=${t}
            onInput=${(e) => setT(e.target.value)}
            onBlur=${() => t !== asli && simpan(t)}
            onKeyDown=${tekan}
            onPaste=${tempel}
            onFocus=${(e) => e.target.select()}
        />`;
    };
    const namaKelas = (k) => `${D.MK[k.kode].nama} ${k.id.split('-')[1]}`;
    const progNilai = (k) => {
        const p = Q.peserta(k);
        return { n: p.length, isi: p.filter((m) => Q.akhir(Q.skor(k, m)) != null).length };
    };

    const Beranda = ({ ke }) => {
        const S = W.S,
            a = antrean(),
            kls = kelasku(),
            hariIni = kls.filter((k) => k.hari === UI.hariKe()),
            belum = kls.filter((k) => !S.statusNilai[k.id]),
            batas = S.periode;
        const p = Q.pertemuan(),
            blmHadir = hariIni.filter((k) => !(S.absen[k.id] || {})[p]);
        const u =
            S.fase === 'krs'
                ? a.length
                    ? [
                          'awas',
                          'Perlu diperiksa',
                          `${a.length} KRS menunggu persetujuan Anda`,
                          `Yang paling lama menunggu ${a[0].sejak ? a[0].sejak + ' hari' : 'sejak hari ini'}. Batas persetujuan ${F.tgl(batas.krs[1])}, ${SisaWaktu(batas.krs[1])}.`,
                          'Periksa KRS',
                          () => ke('persetujuan'),
                      ]
                    : [
                          'sukses',
                          'Selesai',
                          'Tidak ada KRS yang menunggu',
                          'Semua pengajuan mahasiswa bimbingan sudah diperiksa.',
                          'Lihat bimbingan',
                          () => ke('bimbingan'),
                      ]
                : S.fase === 'kuliah'
                  ? blmHadir.length
                      ? [
                            'info',
                            'Hari ini',
                            `Presensi ${namaKelas(blmHadir[0])}`,
                            `Pertemuan ${p}, pukul ${F.jam(blmHadir[0].mulai)} WIB di ${blmHadir[0].ruang}.`,
                            'Isi presensi',
                            () => ke('kelas', { id: blmHadir[0].id, tab: 'presensi' }),
                        ]
                      : [
                            'sukses',
                            'Selesai',
                            'Presensi hari ini sudah lengkap',
                            'Semua kelas hari ini sudah tercatat.',
                            'Lihat kelas',
                            () => ke('kelas'),
                        ]
                  : belum.length
                    ? [
                          'awas',
                          'Tenggat dekat',
                          `Nilai ${belum.length} kelas belum dikirim`,
                          `Penilaian ditutup ${F.tgl(batas.nilai[1])}, ${SisaWaktu(batas.nilai[1])}.`,
                          'Lanjutkan nilai',
                          () => ke('kelas', { id: belum[0].id, tab: 'nilai' }),
                      ]
                    : [
                          'sukses',
                          'Selesai',
                          'Semua nilai sudah dikirim',
                          'Prodi akan memeriksa lalu mengunci nilai.',
                          'Lihat kelas',
                          () => ke('kelas'),
                      ];
        return html`<${Hero}
                sapa="Selamat bekerja, Bu Maya"
                teks=${`${F.hariTgl(Q.hariIni())}. ${kls.length} kelas dan ${bimbinganku().length} mahasiswa bimbingan semester ini.`}
            />
            <div class="sela">
                <section class="aksi-u">
                    <div>
                        <${Badge} t=${u[0]}>${u[1]}<//>
                        <h2>${u[2]}</h2>
                        <p>${u[3]}</p>
                    </div>
                    <div class="tomb"><${Btn} v="utama" onClick=${u[5]}>${u[4]}<//></div>
                </section>
                <div class="utama-sisi">
                    <${Card}
                        judul="Kelas yang diampu"
                        aksi=${html`<${Btn} v="polos" kecil onClick=${() => ke('kelas')}>Semua kelas<//>`}
                        ><ul class="daftar">
                            ${kls.map((k) => {
                                const g = progNilai(k);
                                return html`<li>
                                    <div class="isi">
                                        <b>${namaKelas(k)}</b><small>${F.waktu(k)}, ${k.ruang}</small>
                                    </div>
                                    ${S.fase === 'nilai' ? html`<div style=${{ width: '130px' }}><small class="mini-t">${g.isi} dari ${g.n} nilai</small><${Meter} v=${g.isi} max=${g.n} label="Nilai terisi" t=${g.isi === g.n ? 'sukses' : ''} /></div>` : html`<span class="kecil redup">${Q.isi(k)} mahasiswa</span>`}<${IBtn}
                                        n="kanan"
                                        label=${`Buka ${namaKelas(k)}`}
                                        onClick=${() => ke('kelas', { id: k.id })}
                                    />
                                </li>`;
                            })}
                        </ul><//
                    >
                    <div class="tumpukan">
                        <${Card} judul=${S.fase === 'kuliah' ? 'Mengajar hari ini' : 'Agenda akademik'}
                            >${S.fase === 'kuliah' ? html`<${UI.Agenda} kelas=${hariIni} kosong="Tidak ada jadwal mengajar hari ini." />` : html`<${UI.AcaraDekat} n=${3} />`}<//
                        >
                        <${Card} judul="Bimbingan yang perlu perhatian"
                            ><ul class="daftar">
                                ${bimbinganku()
                                    .filter((m) => m.ipk < 2.6 || Q.krsStatus(m) === 'belum')
                                    .slice(0, 4)
                                    .map(
                                        (m) =>
                                            html`<li>
                                                <${Ava} nama=${m.nama} />
                                                <div class="isi">
                                                    <b>${m.nama}</b
                                                    ><small
                                                        >${m.ipk < 2.6 ? `IPK ${F.ipk(m.ipk)}` : 'Belum mengisi KRS'}</small
                                                    >
                                                </div>
                                                <${IBtn}
                                                    n="kanan"
                                                    label=${`Buka ${m.nama}`}
                                                    onClick=${() => ke('bimbingan', { nim: m.nim })}
                                                />
                                            </li>`,
                                    )}
                            </ul><//
                        >
                    </div>
                </div>
            </div>`;
    };

    /* ---------- Persetujuan KRS ---------- */
    const Persetujuan = () => {
        const S = W.S,
            a = antrean(),
            [tab, setTab] = useState('antre'),
            [nim, setNim] = useState(null),
            [hpB, setHpB] = useState(false);
        const x = a.find((i) => i.m.nim === nim) || a[0];
        return html`<${Kepala}
                judul="Persetujuan KRS"
                ket=${`Urut dari yang paling lama menunggu. Batas ${F.tgl(S.periode.krs[1])}, ${SisaWaktu(S.periode.krs[1])}.`}
            />
            <${Tabs}
                label="Bagian persetujuan"
                value=${tab}
                onVal=${setTab}
                opsi=${[
                    ['antre', 'Menunggu', a.length],
                    ['belum', 'Belum mengajukan'],
                    ['riwayat', 'Riwayat keputusan'],
                ]}
            />
            <div style=${{ height: '16px' }}></div>
            ${
                tab === 'antre' &&
                (!a.length
                    ? html`<div class="card">
                          <${Kosong} ikon="setuju" judul="Tidak ada KRS yang menunggu"
                              >${S.fase === 'krs' ? 'Pengajuan baru dari mahasiswa bimbingan akan muncul di sini.' : 'Periode KRS semester ini sudah selesai.'}<//
                          >
                      </div>`
                    : html`<div class="kotak-m">
                          <nav class=${cx('card rapat', hpB && 'hanya-d')} aria-label="Antrean KRS">
                              <div class="antre">
                                  ${a.map(
                                      ({ m, sejak }) =>
                                          html`<button
                                              type="button"
                                              aria-current=${m === x.m ? 'true' : undefined}
                                              onClick=${() => {
                                                  setNim(m.nim);
                                                  setHpB(true);
                                              }}
                                          >
                                              <${Ava} nama=${m.nama} /><span
                                                  ><b>${m.nama}</b
                                                  ><small
                                                      >Semester ${m.sem}, ${Q.sks(Q.krsKelas(m))} SKS, IPK
                                                      ${F.ipk(m.ipk)}</small
                                                  ></span
                                              ><small>${sejak ? sejak + ' hari' : 'Baru'}</small>
                                          </button>`,
                                  )}
                              </div>
                          </nav>
                          <div class=${cx(!hpB && 'hanya-d')}>
                              ${hpB && html`<div class="hanya-hp" style=${{ marginBottom: '8px' }}><${Btn} v="polos" ikon="kiri" onClick=${() => setHpB(false)}>Kembali ke antrean<//></div>`}<${Periksa}
                                  key=${x.m.nim}
                                  m=${x.m}
                                  sejak=${x.sejak}
                                  selesai=${() => {
                                      setNim(null);
                                      setHpB(false);
                                  }}
                              />
                          </div>
                      </div>`)
            }
            ${
                tab === 'belum' &&
                html`<div class="card rapat">
                    <${Tabel}
                        label="Belum mengajukan"
                        data=${bimbinganku().filter((m) => ['belum', 'draf'].includes(Q.krsStatus(m)))}
                        kunci=${(m) => m.nim}
                        kosong=${html`<${Kosong} ikon="cek" judul="Semua bimbingan sudah mengajukan KRS" />`}
                        kolom=${[
                            { k: 'nama', t: 'Mahasiswa', r: (m) => html`<${Orang} nama=${m.nama} sub=${m.nim} />` },
                            { k: 'sem', t: 'Semester', num: 1 },
                            {
                                k: 's',
                                t: 'Status',
                                nilai: (m) => Q.krsStatus(m),
                                r: (m) => html`<${KrsBadge} s=${Q.krsStatus(m)} />`,
                            },
                            { k: 'aksi', t: '', urut: false, r: (m) => html`<${Ingatkan} m=${m} />` },
                        ]}
                    />
                </div>`
            }
            ${
                tab === 'riwayat' &&
                (S.putus.length
                    ? html`<div class="card rapat">
                          <${Tabel}
                              label="Riwayat keputusan"
                              data=${S.putus.map((p, i) => ({ ...p, id: i, nama: D.byNim[p.nim].nama }))}
                              kolom=${[
                                  {
                                      k: 'nama',
                                      t: 'Mahasiswa',
                                      r: (p) => html`<${Orang} nama=${p.nama} sub=${p.nim} />`,
                                  },
                                  { k: 'hasil', t: 'Keputusan', r: (p) => html`<${KrsBadge} s=${p.hasil} />` },
                                  {
                                      k: 'alasan',
                                      t: 'Catatan',
                                      r: (p) => p.alasan || html`<span class="redup">Tanpa catatan</span>`,
                                  },
                                  { k: 'waktu', t: 'Waktu', r: (p) => `${F.tgl(p.waktu)}, ${p.waktu.slice(11)} WIB` },
                              ]}
                          />
                      </div>`
                    : html`<div class="card"><${Kosong} judul="Belum ada keputusan" /></div>`)
            }`;
    };
    const Ingatkan = ({ m }) => {
        const s = (W.S.mhs[m.nim] || {}).ingat;
        return html`<${Btn}
            kecil
            ikon=${s ? 'cek' : 'lonceng'}
            disabled=${!!s}
            onClick=${() => {
                set((st) => {
                    A.ubahMhs(st, m.nim, { ingat: true });
                    if (m === D.RAKA)
                        A.kabar(
                            st,
                            'mhs',
                            'Dosen PA mengingatkan pengisian KRS',
                            `Ajukan sebelum ${F.tgl(st.periode.krs[1])}.`,
                            'krs',
                        );
                });
                W.toast(`Pengingat dikirim ke ${m.nama}`);
            }}
            >${s ? 'Sudah diingatkan' : 'Ingatkan'}<//
        >`;
    };
    const Periksa = ({ m, sejak, selesai }) => {
        const ids = Q.krsKelas(m),
            kelas = ids.map(Q.kelas).filter(Boolean),
            sks = Q.sks(ids),
            st = D.ringkasStudi(m.riwayat),
            batas = Q.batas(m),
            [balik, setBalik] = useState(false),
            [alasan, setAlasan] = useState(''),
            [g, setG] = useState('');
        const gagal = Object.values(st.best).filter((r) => !D.lulus(r.huruf)),
            blmDiulang = gagal.filter((r) => !ids.some((i) => i.startsWith(r.kode)));
        const [putus, sibuk, galat] = useTunda(async (hasil, ket) => {
            await W.server(null, 500);
            set((s) => {
                if (m === D.RAKA) {
                    s.krs.status = hasil;
                    s.krs.alasan = ket;
                    if (hasil === 'disetujui') s.krs.sah = null;
                    A.catatKRS(s, hasil === 'disetujui' ? 'Disetujui Dosen PA' : 'Dikembalikan Dosen PA');
                    A.kabar(
                        s,
                        'mhs',
                        hasil === 'disetujui' ? 'KRS Anda disetujui' : 'KRS Anda dikembalikan',
                        hasil === 'disetujui' ? 'Jadwal final sudah bisa dilihat.' : ket,
                        hasil === 'disetujui' ? 'jadwal' : 'krs',
                    );
                } else A.ubahMhs(s, m.nim, { krs: hasil });
                s.putus.unshift({ nim: m.nim, hasil, alasan: ket, waktu: A.cap() });
                A.audit(
                    s,
                    hasil === 'disetujui' ? 'Setujui KRS' : 'Kembalikan KRS',
                    m.nim,
                    'Status KRS',
                    'Diajukan',
                    hasil === 'disetujui' ? 'Disetujui' : 'Dikembalikan',
                    'krs',
                );
            });
            W.toast(hasil === 'disetujui' ? `KRS ${m.nama} disetujui` : `KRS ${m.nama} dikembalikan`);
            selesai();
        });
        const saran = [
            'Tambahkan mata kuliah yang perlu diulang semester ini.',
            'Beban SKS terlalu tinggi dibanding IPS terakhir.',
            'Pilih mata kuliah pilihan yang sesuai rencana tugas akhir.',
        ];
        return html`<article class="rinci tumpukan">
            <section class="card">
                <div class="baris antara" style=${{ marginBottom: '20px' }}>
                    <${Orang}
                        nama=${m.nama}
                        s=${48}
                        sub=${`${m.nim}, semester ${m.sem}. ${sejak ? `Menunggu ${sejak} hari` : 'Diajukan hari ini'}`}
                    />
                    <div class="baris">
                        <${Btn} ikon="balik" onClick=${() => setBalik(true)} disabled=${sibuk}>Kembalikan<//
                        ><${Btn} v="utama" ikon="cek" sibuk=${sibuk} onClick=${() => putus('disetujui', '')}
                            >Setujui KRS<//
                        >
                    </div>
                </div>
                ${galat && html`<${Pesan} t="bahaya" judul=${galat} />`}
                <div class="kunci-a">
                    <div><span>IPK</span><b>${F.ipk(m.ipk)}</b></div>
                    <div><span>IPS terakhir</span><b>${F.ipk(m.ips[m.ips.length - 1])}</b></div>
                    <div><span>Diajukan</span><b>${sks} dari ${batas} SKS</b></div>
                    <div><span>SKS lulus</span><b>${st.sksLulus}</b></div>
                    ${m.ips.length > 1 && html`<div><span>Tren IPS</span><${Spark} data=${m.ips} /></div>`}
                </div>
            </section>
            ${blmDiulang.length > 0 && html`<${Pesan} t="awas" judul=${`${blmDiulang.length} mata kuliah belum lulus dan tidak diambil ulang`}>${blmDiulang.map((r) => `${r.nama} (${r.huruf})`).join(', ')}<//>`}
            <div class="grid2">
                <${Card} judul="Mata kuliah yang diajukan"
                    ><ul class="krs-r">
                        ${kelas.map(
                            (k) =>
                                html`<li>
                                    <span><b>${namaKelas(k)}</b><br /><span class="redup">${F.waktu(k)}</span></span
                                    >${st.best[k.kode] ? html`<${Badge} t="awas" ikon="balik">Mengulang, ${st.best[k.kode].huruf}<//>` : html`<span>${D.MK[k.kode].sks} SKS</span>`}
                                </li>`,
                        )}
                    </ul><//
                ><${Card} judul="Jadwal mingguan"><${Minggu} mini kelas=${kelas} px=${0.42} /><//>
            </div>
            ${
                balik &&
                html`<${Dialog}
                    judul=${`Kembalikan KRS ${m.nama}?`}
                    onTutup=${() => setBalik(false)}
                    kaki=${(t) =>
                        html`<${Btn} onClick=${t}>Batal<//
                            ><${Btn}
                                v="utama"
                                onClick=${() => {
                                    if (alasan.trim().length < 10)
                                        return setG(
                                            'Tulis alasan minimal 10 karakter agar mahasiswa tahu apa yang harus diperbaiki.',
                                        );
                                    setBalik(false);
                                    putus('dikembalikan', alasan.trim());
                                }}
                                >Kembalikan KRS<//
                            >`}
                    ><${Input}
                        area
                        label="Alasan untuk mahasiswa"
                        value=${alasan}
                        onVal=${(v) => {
                            setAlasan(v);
                            setG('');
                        }}
                        galat=${g}
                        bantu="Wajib diisi. Mahasiswa melihat catatan ini apa adanya."
                    />
                    <div class="baris" style=${{ marginTop: '12px' }}>
                        ${saran.map(
                            (s) =>
                                html`<button
                                    type="button"
                                    class="chip"
                                    style=${{ textAlign: 'left', whiteSpace: 'normal', padding: '8px 12px' }}
                                    onClick=${() => {
                                        setAlasan(s);
                                        setG('');
                                    }}
                                >
                                    ${s}
                                </button>`,
                        )}
                    </div><//
                >`
            }
        </article>`;
    };

    /* ---------- Bimbingan ---------- */
    const Bimbingan = ({ param }) => {
        const [q, setQ] = useState(''),
            [buka, setBuka] = useState(param && param.nim),
            l = bimbinganku().filter((m) => (m.nama + m.nim).toLowerCase().includes(q.toLowerCase()));
        return html`<${Kepala} judul="Mahasiswa bimbingan" ket=${`${bimbinganku().length} mahasiswa S1 Informatika`} />
            <div class="card rapat">
                <div class="saring">
                    <${Cari} value=${q} onVal=${setQ} label="Cari mahasiswa" ph="Cari nama atau NIM" />
                </div>
                <${Tabel}
                    label="Mahasiswa bimbingan"
                    data=${l}
                    kunci=${(m) => m.nim}
                    onBaris=${(m) => setBuka(m.nim)}
                    per=${12}
                    kosong=${html`<${Kosong} judul="Mahasiswa tidak ditemukan">Periksa ejaan nama atau NIM.<//>`}
                    kolom=${[
                        { k: 'nama', t: 'Mahasiswa', r: (m) => html`<${Orang} nama=${m.nama} sub=${m.nim} />` },
                        { k: 'sem', t: 'Semester', num: 1 },
                        { k: 'ipk', t: 'IPK', num: 1, r: (m) => F.ipk(m.ipk) },
                        {
                            k: 't',
                            t: 'Tren IPS',
                            urut: false,
                            r: (m) =>
                                m.ips.length > 1
                                    ? html`<${Spark} data=${m.ips} />`
                                    : html`<span class="redup">Baru 1 semester</span>`,
                        },
                        { k: 'sks', t: 'SKS lulus', num: 1 },
                        {
                            k: 's',
                            t: 'KRS',
                            nilai: (m) => Q.krsStatus(m),
                            r: (m) => html`<${KrsBadge} s=${Q.krsStatus(m)} />`,
                        },
                    ]}
                />
            </div>
            ${buka && html`<${UI.DetailMhs} m=${D.byNim[buka]} onTutup=${() => setBuka(null)} />`}`;
    };

    /* ---------- Kelas saya ---------- */
    const Kelas = ({ ke, param }) => {
        const S = W.S,
            k = param && param.id && Q.kelas(param.id);
        if (k) return html`<${Detail} key=${k.id} k=${k} tab0=${param.tab} ke=${ke} />`;
        return html`<${Kepala}
                judul="Kelas saya"
                ket=${`Genap 2026/2027, ${kelasku().reduce((a, x) => a + D.MK[x.kode].sks, 0)} SKS`}
            />
            <div class="grid2">
                ${kelasku().map((x) => {
                    const g = progNilai(x),
                        n = Q.peserta(x);
                    const rata =
                        S.fase === 'krs' ? null : n.reduce((a, m) => a + UI.persenHadir(x, m).p, 0) / (n.length || 1);
                    return html`<section class="card">
                        <div class="baris antara" style=${{ marginBottom: '16px' }}>
                            <span class=${cx('kode-mk', UI.warnaMK(x.kode))} aria-hidden="true">${x.kode}</span
                            ><${NilaiBadge} s=${S.statusNilai[x.id]} />
                        </div>
                        <h2>${namaKelas(x)}</h2>
                        <p class="redup kecil" style=${{ margin: '4px 0 16px' }}>${F.waktu(x)}, ${x.ruang}</p>
                        <div class="kunci-a" style=${{ marginBottom: '20px' }}>
                            <div><span>Peserta</span><b>${n.length}</b></div>
                            <div>
                                <span>Rata-rata hadir</span
                                ><b class=${cx(rata == null && 'nanti')}
                                    >${rata == null ? 'Belum mulai' : F.pct(rata)}</b
                                >
                            </div>
                            <div>
                                <span>Nilai lengkap</span
                                ><b class=${cx(S.fase === 'krs' && 'nanti')}
                                    >${S.fase === 'krs' ? 'Belum mulai' : `${g.isi} dari ${g.n}`}</b
                                >
                            </div>
                        </div>
                        <div class="baris">
                            <${Btn} onClick=${() => ke('kelas', { id: x.id, tab: 'peserta' })}>Peserta<//
                            ><${Btn} onClick=${() => ke('kelas', { id: x.id, tab: 'presensi' })}>Presensi<//
                            ><${Btn} onClick=${() => ke('kelas', { id: x.id, tab: 'nilai' })}>Nilai<//>
                        </div>
                    </section>`;
                })}
            </div>`;
    };
    const Detail = ({ k, tab0, ke }) => {
        const [tab, setTab] = useState(tab0 || 'peserta'),
            p = useMemo(() => Q.peserta(k), [k.id, W.S.krs.status]),
            S = W.S;
        return html`<${Kepala}
                judul=${namaKelas(k)}
                ket=${`${k.kode}, ${D.MK[k.kode].sks} SKS. ${F.waktu(k)}, ${k.ruang}`}
                aksi=${html`<${Btn} ikon="kiri" onClick=${() => ke('kelas')}>Semua kelas<//>`}
            />
            <${Tabs}
                label="Bagian kelas"
                value=${tab}
                onVal=${setTab}
                opsi=${[
                    ['peserta', 'Peserta', p.length],
                    ['presensi', 'Presensi'],
                    ['nilai', 'Nilai'],
                ]}
            />
            <div style=${{ height: '16px' }}></div>
            ${tab === 'peserta' && html`<${Peserta} k=${k} p=${p} />`}
            ${tab === 'presensi' && (S.fase === 'krs' ? html`<div class="card"><${Kosong} ikon="jam" judul="Perkuliahan belum mulai">Presensi bisa diisi mulai ${F.tgl(S.periode.kuliah[0])}.<//></div>` : html`<${Presensi} k=${k} p=${p} />`)}
            ${tab === 'nilai' && (S.fase === 'krs' ? html`<div class="card"><${Kosong} ikon="jam" judul="Penilaian belum dibuka">Nilai bisa diisi mulai ${F.tgl(S.periode.kuliah[0])} dan dikirim pada masa penilaian.<//></div>` : html`<${Nilai} k=${k} p=${p} />`)}`;
    };
    const Peserta = ({ k, p }) => {
        const [q, setQ] = useState('');
        return html`<div class="card rapat">
            <div class="saring">
                <${Cari} value=${q} onVal=${setQ} label="Cari peserta" ph="Cari nama atau NIM" /><${Btn}
                    ikon="unduh"
                    onClick=${() => unduh(`peserta-${k.id}.csv`, [['NIM', 'Nama', 'Angkatan'], ...p.map((m) => [m.nim, m.nama, m.angkatan])])}
                    >Unduh daftar<//
                >
            </div>
            <${Tabel}
                label="Peserta kelas"
                data=${p.filter((m) => (m.nama + m.nim).toLowerCase().includes(q.toLowerCase()))}
                kunci=${(m) => m.nim}
                per=${15}
                kosong=${html`<${Kosong} judul="Peserta tidak ditemukan" />`}
                kolom=${[
                    { k: 'nama', t: 'Mahasiswa', r: (m) => html`<${Orang} nama=${m.nama} sub=${m.nim} />` },
                    { k: 'angkatan', t: 'Angkatan', num: 1 },
                    {
                        k: 'h',
                        t: 'Kehadiran',
                        num: 1,
                        nilai: (m) => UI.persenHadir(k, m).p,
                        r: (m) => {
                            if (W.S.fase === 'krs') return 'Belum mulai';
                            const x = UI.persenHadir(k, m).p;
                            return x < W.S.kebijakan.hadirMin
                                ? html`<${Badge} t="bahaya">${F.pct(x)}, di bawah ${W.S.kebijakan.hadirMin}%<//>`
                                : F.pct(x);
                        },
                    },
                ]}
            />
        </div>`;
    };

    const Presensi = ({ k, p }) => {
        const S = W.S,
            maks = Q.pertemuan(),
            [pt, setPt] = useState(maks),
            sudah = (S.absen[k.id] || {})[pt],
            baru = S.fase === 'kuliah' && pt === maks && !sudah,
            kunciK = JSON.stringify(sudah || 0) + pt;
        const muat = () =>
            Object.fromEntries(p.map((m) => [m.nim, (sudah || {})[m.nim] || (baru ? '' : Q.absen(k, pt, m))]));
        const [v, setV] = useState(muat),
            [alasan, setAlasan] = useState(''),
            [g, setG] = useState(''),
            [koreksi, setKoreksi] = useState(false);
        useEffect(() => {
            setV(muat());
            setKoreksi(false);
            setAlasan('');
            setG('');
        }, [kunciK]);
        const hitung = (h) => Object.values(v).filter((x) => x === h).length,
            kosong = p.filter((m) => !v[m.nim]).length,
            bisa = baru || koreksi;
        const [simpan, sibuk, galat] = useTunda(async () => {
            await W.server(null, 500);
            set((s) => {
                s.absen[k.id] = { ...s.absen[k.id], [pt]: { ...v } };
                A.audit(
                    s,
                    koreksi ? 'Koreksi presensi' : 'Simpan presensi',
                    k.id,
                    `Pertemuan ${pt}`,
                    koreksi ? 'Tersimpan' : 'Kosong',
                    koreksi ? alasan : `${hitung('H')} hadir`,
                    'presensi',
                );
            });
            W.toast(`Presensi pertemuan ${pt} tersimpan`);
        });
        return html`<div class="card rapat">
            <div class="saring antara">
                <${Select}
                    label="Pertemuan"
                    value=${pt}
                    onVal=${(x) => setPt(+x)}
                    opsi=${Array.from({ length: maks }, (_, i) => [maks - i, `Pertemuan ${maks - i}${maks - i === 8 ? ', UTS' : maks - i === 16 ? ', UAS' : ''}`])}
                />
                <div class="baris">
                    <${Badge} t="sukses">${hitung('H')} hadir<//
                    ><${Badge} t="awas">${hitung('I') + hitung('S')} izin atau sakit<//
                    ><${Badge} t="bahaya">${hitung('A')} alpa<//>
                </div>
                ${baru ? html`<${Btn} ikon="cek" onClick=${() => setV(Object.fromEntries(p.map((m) => [m.nim, v[m.nim] || 'H'])))}>Tandai sisanya hadir<//>` : !koreksi && html`<${Btn} ikon="ubah" onClick=${() => setKoreksi(true)}>Koreksi presensi<//>`}
            </div>
            ${
                koreksi &&
                html`<div style=${{ padding: '0 var(--tepi) 16px' }}>
                    <${Input}
                        label="Alasan koreksi"
                        value=${alasan}
                        onVal=${(x) => {
                            setAlasan(x);
                            setG('');
                        }}
                        galat=${g}
                        bantu="Wajib. Tercatat di audit log."
                    />
                </div>`
            }
            <ul>
                ${p.map(
                    (m) =>
                        html`<li
                            class="baris antara"
                            style=${{ padding: '8px var(--tepi)', borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}
                        >
                            <${Orang} nama=${m.nama} sub=${m.nim} />
                            <div
                                class="hadir"
                                role="radiogroup"
                                aria-label=${`Kehadiran ${m.nama}`}
                                onKeyDown=${(e) => {
                                    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
                                    if (d && bisa) {
                                        e.preventDefault();
                                        const o = ['H', 'I', 'S', 'A'],
                                            n = o[(o.indexOf(v[m.nim]) + d + 4) % 4];
                                        setV({ ...v, [m.nim]: n });
                                        e.currentTarget.children[o.indexOf(n)].focus();
                                    }
                                }}
                            >
                                ${[
                                    ['H', 'Hadir'],
                                    ['I', 'Izin'],
                                    ['S', 'Sakit'],
                                    ['A', 'Alpa'],
                                ].map(
                                    ([h, t], i) =>
                                        html`<button
                                            type="button"
                                            role="radio"
                                            class=${h}
                                            aria-checked=${v[m.nim] === h ? 'true' : 'false'}
                                            tabindex=${v[m.nim] === h || (!v[m.nim] && !i) ? 0 : -1}
                                            aria-label=${t}
                                            title=${t}
                                            disabled=${!bisa}
                                            onClick=${() => setV({ ...v, [m.nim]: h })}
                                        >
                                            ${h}
                                        </button>`,
                                )}
                            </div>
                        </li>`,
                )}
            </ul>
            ${galat && html`<div style=${{ padding: '12px var(--tepi)' }}><${Pesan} t="bahaya" judul=${galat} /></div>`}
            ${
                bisa &&
                html`<div
                    class="hal"
                    style=${{ position: 'sticky', bottom: 0, background: 'var(--surface)', padding: '12px var(--tepi)', gap: '12px', flexWrap: 'wrap' }}
                >
                    <span>${kosong ? `${kosong} mahasiswa belum ditandai` : 'Semua mahasiswa sudah ditandai'}</span>
                    <div class="baris">
                        ${
                            koreksi &&
                            html`<${Btn}
                                onClick=${() => {
                                    setKoreksi(false);
                                    setV(muat());
                                }}
                                >Batal<//
                            >`
                        }<${Btn}
                            v="utama"
                            sibuk=${sibuk}
                            disabled=${kosong > 0}
                            onClick=${() => {
                                if (koreksi && alasan.trim().length < 5)
                                    return setG('Tulis alasan koreksi, misalnya "Surat sakit menyusul".');
                                simpan();
                            }}
                            >${koreksi ? 'Simpan koreksi' : 'Simpan presensi'}<//
                        >
                    </div>
                </div>`
            }
        </div>`;
    };

    /* ---------- Nilai: lembar kerja dengan tempel, papan ketik, dan impor ---------- */
    const Nilai = ({ k, p }) => {
        const S = W.S,
            st = S.statusNilai[k.id],
            kunci = !!st,
            [pra, setPra] = useState(false),
            [kor, setKor] = useState(null),
            [pes, setPes] = useState(''),
            ref = useRef(),
            [simpan, setSimpan] = useState('');
        const kom = Q.komponen,
            baris = p.map((m) => {
                const s = Q.skor(k, m),
                    a = Q.akhir(s);
                return { m, s, a, h: a == null ? null : D.huruf(a) };
            });
        const buruk = (x) => x != null && x !== '' && (isNaN(+x) || +x < 0 || +x > 100),
            kosong = baris.filter((b) => b.a == null).length,
            salah = baris.reduce((n, b) => n + kom.filter(([c]) => buruk(b.s[c])).length, 0);
        const tulis = (l) => {
            set((s) => {
                const n = (s.nilai[k.id] = { ...s.nilai[k.id] });
                l.forEach(([nim, c, v]) => (n[nim] = { ...n[nim], [c]: v }));
            });
            setSimpan(S.sim.net === 'offline' ? '!' : W.jamKini());
        };
        const angka = (v) => {
            const t = String(v).trim().replace(',', '.');
            return t === '' ? null : isNaN(+t) ? t : +t;
        };
        const pindah = (r, c) => {
            const el = ref.current.querySelector(`[data-r="${r}"][data-c="${c}"]`);
            if (el) {
                el.focus();
                el.select();
            }
        };
        const tekan = (e, r, c) => {
            const g =
                { Enter: [1, 0], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key] ||
                (e.key === 'ArrowRight' && e.target.selectionEnd === e.target.value.length
                    ? [0, 1]
                    : e.key === 'ArrowLeft' && e.target.selectionStart === 0
                      ? [0, -1]
                      : null);
            if (g) {
                e.preventDefault();
                pindah(r + g[0], c + g[1]);
            }
        };
        const tempel = (e, r, c) => {
            const t = e.clipboardData.getData('text');
            if (!/[\n\t]/.test(t.trim())) return;
            e.preventDefault();
            const l = [];
            t.trimEnd()
                .split(/\r?\n/)
                .forEach((x, i) =>
                    x.split('\t').forEach((v, j) => {
                        if (baris[r + i] && kom[c + j]) l.push([baris[r + i].m.nim, kom[c + j][0], angka(v)]);
                    }),
                );
            tulis(l);
            W.toast(`${l.length} nilai ditempel`);
        };
        const impor = async (e) => {
            const f = e.target.files[0];
            e.target.value = '';
            if (!f) return;
            const t = await f.text(),
                l = [],
                tak = [];
            t.split(/\r?\n/)
                .slice(1)
                .filter(Boolean)
                .forEach((x) => {
                    const [nim, ...v] = x.split(/[;,\t]/).map((y) => y.replace(/"/g, '').trim());
                    if (!p.some((m) => m.nim === nim)) return tak.push(nim);
                    const w = v.length > 3 ? v.slice(-3) : v;
                    kom.forEach(([c], i) => w[i] !== undefined && w[i] !== '' && l.push([nim, c, angka(w[i])]));
                });
            if (!l.length)
                return setPes(
                    'Tidak ada nilai yang terbaca. Pakai berkas dari tombol Unduh lembar, lalu isi kolom nilainya.',
                );
            tulis(l);
            setPes(
                tak.length
                    ? `${tak.length} baris dilewati karena NIM bukan peserta kelas ini: ${tak.slice(0, 3).join(', ')}.`
                    : '',
            );
            W.toast(`${l.length} nilai diimpor`);
        };
        const seb = D.SKALA.map(([h]) => ({ t: h, v: baris.filter((b) => b.h === h).length })),
            rata = baris.filter((b) => b.a != null),
            mean = rata.reduce((a, b) => a + b.a, 0) / (rata.length || 1);
        const [kirim, sibuk, galat] = useTunda(async () => {
            await W.server(null, 800);
            set((s) => {
                s.statusNilai[k.id] = 'dikirim';
                A.audit(s, 'Kirim nilai', k.id, 'Status nilai', 'Draf', 'Menunggu pemeriksaan', 'nilai');
                A.kabar(s, 'operator', `Nilai ${k.id} masuk`, `${p.length} nilai menunggu pemeriksaan.`, 'nilai');
            });
            setPra(false);
            W.toast('Nilai dikirim ke prodi');
        });
        return html`<div class="tumpukan">
            ${kunci && html`<${Pesan} t=${st === 'terkunci' ? 'sukses' : 'info'} judul=${st === 'terkunci' ? 'Nilai kelas ini sudah terkunci' : 'Nilai sedang diperiksa prodi'}>${st === 'terkunci' ? 'Perubahan hanya lewat permintaan koreksi dengan alasan. Pilih mahasiswa pada kolom koreksi.' : 'Lembar ini tidak bisa diubah sampai prodi selesai memeriksa.'}<//>`}
            ${S.keberatan
                .filter((x) => x.kelas === k.id && x.status === 'baru')
                .map((x) => {
                    const b = baris.find((y) => y.m.nim === x.nim),
                        jawab = (st2, ket) =>
                            set((s) => {
                                const o = s.keberatan.find((y) => y.id === x.id);
                                o.status = st2;
                                A.audit(
                                    s,
                                    'Jawab keberatan nilai',
                                    `${k.id}, ${x.nim}`,
                                    'Keberatan',
                                    'Ditinjau dosen',
                                    ket,
                                    'nilai',
                                );
                                if (x.nim === D.RAKA.nim)
                                    A.kabar(s, 'mhs', `Keberatan nilai ${D.MK[k.kode].nama} dijawab`, ket, 'nilai');
                            });
                    return html`<${Pesan}
                        t="awas"
                        key=${x.id}
                        judul=${`${D.byNim[x.nim].nama} keberatan atas nilai ${x.huruf}`}
                        aksi=${html`<${Btn}
                                kecil
                                onClick=${() => setKor({ ...b, jawab: () => jawab('diterima', 'Dosen mengajukan koreksi ke Biro Akademik.') })}
                                >Ajukan koreksi<//
                            ><${Btn}
                                kecil
                                onClick=${() => {
                                    jawab('tetap', 'Dosen sudah meninjau. Nilai tidak berubah.');
                                    W.toast('Keberatan dijawab, nilai tetap');
                                }}
                                >Nilai tetap<//
                            >`}
                        >${x.alasan}<//
                    >`;
                })}
            ${S.fase === 'kuliah' && !kunci && html`<${Pesan} judul="Nilai bisa dicicil dari sekarang">Pengiriman dibuka ${F.tgl(S.periode.nilai[0])}.<//>`}
            <div class="card rapat">
                <div class="saring antara">
                    <div>
                        <h2>Lembar nilai</h2>
                        <p class="kecil redup">
                            Bobot dari RPS: ${kom.map((c) => `${c[1]} ${c[2]}%`).join(', ')}. Tempel dari Excel atau
                            pindah sel dengan tombol panah dan Enter.
                        </p>
                    </div>
                    <div class="baris">
                        ${simpan && html`<span class=${cx('simpan', simpan === '!' ? 'gagal' : 'ok')} role="status"><${Icon} n=${simpan === '!' ? 'awas' : 'cek'} s=${16} />${simpan === '!' ? 'Belum tersimpan, koneksi terputus' : `Tersimpan ${simpan} WIB`}</span>`}<${Btn}
                            ikon="unduh"
                            onClick=${() => unduh(`nilai-${k.id}.csv`, [['NIM', 'Nama', ...kom.map((c) => c[1])], ...baris.map((b) => [b.m.nim, b.m.nama, ...kom.map(([c]) => (b.s[c] == null ? '' : b.s[c]))])])}
                            >Unduh lembar<//
                        >${!kunci && html`<label class="btn b-sekunder" for="impor-n"><${Icon} n="unggah" s=${18} />Impor CSV<input id="impor-n" type="file" class="sr" accept=".csv,.txt" onChange=${impor} /></label>`}
                    </div>
                </div>
                ${pes && html`<div style=${{ padding: '0 var(--tepi) 16px' }}><${Pesan} t="awas" judul=${pes} /></div>`}
                <div class="lembar" ref=${ref} tabindex="0" role="region" aria-label="Lembar nilai">
                    <table>
                        <thead>
                            <tr>
                                <th class="hanya-d">NIM</th>
                                <th>Mahasiswa</th>
                                ${kom.map((c) => html`<th>${c[1]}</th>`)}
                                <th>Akhir</th>
                                <th>Huruf</th>
                                ${st === 'terkunci' && html`<th><span class="sr">Koreksi</span></th>`}
                            </tr>
                        </thead>
                        <tbody>
                            ${baris.map(
                                (b, r) =>
                                    html`<tr key=${b.m.nim}>
                                        <td class="redup hanya-d">${b.m.nim}</td>
                                        <td><b style=${{ fontWeight: 500 }}>${b.m.nama}</b></td>
                                        ${kom.map(([c, t], i) => {
                                            const v = b.s[c],
                                                s = buruk(v);
                                            return html`<td
                                                class=${cx('sel-n', s && 'salah', (v == null || v === '') && 'kosongan')}
                                            >
                                                ${kunci ? html`<span style=${{ padding: '0 16px' }}>${v}</span>` : html`<${Sel} r=${r} c=${i} label=${`${t} ${b.m.nama}`} v=${v} salah=${s} simpan=${(x) => tulis([[b.m.nim, c, angka(x)]])} tekan=${(e) => tekan(e, r, i)} tempel=${(e) => tempel(e, r, i)} />`}
                                            </td>`;
                                        })}
                                        <td>${b.a == null || salahBaris(b, kom, buruk) ? '' : F.des(b.a)}</td>
                                        <td class="huruf">${b.a == null || salahBaris(b, kom, buruk) ? '' : b.h}</td>
                                        ${st === 'terkunci' && html`<td>${S.koreksi.some((x) => x.kelas === k.id && x.nim === b.m.nim && x.status === 'menunggu') ? html`<${Badge} t="info" ikon="jam">Diajukan<//>` : html`<${Btn} v="polos" kecil onClick=${() => setKor(b)} aria-label=${`Ajukan koreksi ${b.m.nama}`}>Koreksi<//>`}</td>`}
                                    </tr>`,
                            )}
                        </tbody>
                    </table>
                </div>
                ${!kunci && html`<div class="hal" style=${{ padding: '12px var(--tepi)', flexWrap: 'wrap', gap: '12px' }}><span>${salah ? html`<span class="galat"><${Icon} n="awas" s=${14} />${salah} nilai di luar rentang 0 sampai 100</span>` : kosong ? `${kosong} mahasiswa belum lengkap` : 'Semua nilai lengkap'}</span><${Btn} v="utama" disabled=${salah > 0 || S.fase !== 'nilai'} onClick=${() => setPra(true)}>Pratinjau nilai<//></div>`}
            </div>
            ${
                pra &&
                html`<${Dialog}
                    judul=${`Pratinjau nilai ${namaKelas(k)}`}
                    lebar=${640}
                    onTutup=${() => setPra(false)}
                    kaki=${(t) => html`<${Btn} onClick=${t}>Kembali ke lembar<//><${Btn} v="utama" sibuk=${sibuk} disabled=${kosong > 0} onClick=${kirim}>Kirim nilai<//>`}
                    >${
                        kosong > 0 &&
                        html`<div style=${{ marginBottom: '16px' }}>
                            <${Pesan} t="awas" judul=${`${kosong} mahasiswa belum punya nilai lengkap`}
                                >${baris
                                    .filter((b) => b.a == null)
                                    .slice(0, 4)
                                    .map((b) => b.m.nama)
                                    .join(', ')}${kosong > 4 ? `, dan ${kosong - 4} lainnya` : ''}.
                                Lengkapi sebelum mengirim.<//
                            >
                        </div>`
                    }
                    <div class="kunci-a" style=${{ marginBottom: '20px' }}>
                        <div><span>Rata-rata</span><b>${F.des(mean)}</b></div>
                        <div><span>Lulus</span><b>${rata.filter((b) => D.lulus(b.h)).length} dari ${p.length}</b></div>
                    </div>
                    <h3 style=${{ marginBottom: '8px' }}>Sebaran nilai huruf</h3>
                    <${Kolom}
                        data=${seb}
                        label="Sebaran nilai"
                        satuan="mahasiswa"
                    />${galat && html`<${Pesan} t="bahaya" judul=${galat} />`}
                    <p class="bantu" style=${{ marginTop: '16px' }}>
                        Setelah dikirim, lembar dikunci sementara sampai prodi memeriksa.
                    </p><//
                >`
            }
            ${kor && html`<${Koreksi} b=${kor} k=${k} onTutup=${() => setKor(null)} />`}
        </div>`;
    };
    const salahBaris = (b, kom, f) => kom.some(([c]) => f(b.s[c]));
    const Koreksi = ({ b, k, onTutup }) => {
        const [ke, setKe] = useState(b.h),
            [al, setAl] = useState(''),
            [g, setG] = useState({});
        return html`<${Dialog}
            judul="Ajukan koreksi nilai"
            onTutup=${onTutup}
            kaki=${(t) =>
                html`<${Btn} onClick=${t}>Batal<//
                    ><${Btn}
                        v="utama"
                        onClick=${() => {
                            const x = {
                                ke: ke === b.h ? 'Pilih nilai yang berbeda dari nilai sekarang.' : '',
                                al: al.trim().length < 10 ? 'Jelaskan alasan minimal 10 karakter.' : '',
                            };
                            setG(x);
                            if (x.ke || x.al) return;
                            set((s) => {
                                s.koreksi.unshift({
                                    id: 'KN-0' + (s.koreksi.length + 1),
                                    kelas: k.id,
                                    nim: b.m.nim,
                                    dari: b.h,
                                    ke,
                                    alasan: al.trim(),
                                    oleh: W.PERAN.dosen.nama,
                                    waktu: A.cap(),
                                    status: 'menunggu',
                                });
                                A.audit(
                                    s,
                                    'Ajukan koreksi nilai',
                                    `${k.id}, ${b.m.nim}`,
                                    'Nilai',
                                    b.h,
                                    `${ke} (diajukan)`,
                                    'nilai',
                                );
                                A.kabar(
                                    s,
                                    'akademik',
                                    'Permintaan koreksi nilai baru',
                                    `${k.id}, ${b.m.nama}: ${b.h} menjadi ${ke}.`,
                                    'koreksi',
                                );
                            });
                            if (b.jawab) b.jawab();
                            W.toast('Permintaan koreksi dikirim ke Biro Akademik');
                            onTutup();
                        }}
                        >Ajukan koreksi<//
                    >`}
            ><div class="tumpukan">
                <${Orang} nama=${b.m.nama} sub=${`${b.m.nim}, nilai sekarang ${b.h}`} /><${Select}
                    label="Nilai seharusnya"
                    value=${ke}
                    onVal=${setKe}
                    galat=${g.ke}
                    opsi=${D.SKALA.map((s) => s[0])}
                /><${Input}
                    area
                    label="Alasan"
                    value=${al}
                    onVal=${setAl}
                    galat=${g.al}
                    bantu="Biro Akademik memutuskan berdasarkan alasan ini."
                /></div
        ><//>`;
    };

    const Jadwal = ({ ke }) => {
        const [rinci, setR] = useState(null);
        return html`<${Kepala} judul="Jadwal mengajar" ket="Genap 2026/2027. Semua waktu dalam WIB." />
            <div class="card hanya-d">
                <${Minggu} kelas=${kelasku()} hariAktif=${W.S.fase === 'kuliah' ? UI.hariKe() : 0} onKlik=${setR} />
            </div>
            <div class="hanya-hp tumpukan">
                ${[1, 2, 3, 4, 5].map((d) => html`<${Card} judul=${W.HARI[d]}><${UI.Agenda} kelas=${kelasku().filter((k) => k.hari === d)} kosong="Tidak mengajar." onKlik=${(k) => html`<${Btn} v="polos" kecil onClick=${() => ke('kelas', { id: k.id })}>Buka kelas<//>`} /><//>`)}
            </div>
            ${rinci && html`<${Dialog} judul=${namaKelas(rinci)} onTutup=${() => setR(null)} kaki=${html`<${Btn} v="utama" onClick=${() => ke('kelas', { id: rinci.id })}>Buka kelas<//>`}><${UI.InfoKelas} k=${rinci} /><//>`}`;
    };
    UI.antreanPA = antrean;
    UI.progNilai = progNilai;
    UI.namaKelas = namaKelas;
    HAL.dosen = { beranda: Beranda, jadwal: Jadwal, kelas: Kelas, persetujuan: Persetujuan, bimbingan: Bimbingan };
})();
