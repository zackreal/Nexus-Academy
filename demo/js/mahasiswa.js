/* Layar mahasiswa: beranda, KRS, jadwal, nilai, akun. */
(function () {
    const {
        html,
        useState,
        cx,
        Icon,
        Btn,
        IBtn,
        Badge,
        KrsBadge,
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
        Ava,
        Meter,
        Tabel,
        Garis,
        Cincin,
        Minggu,
        Arus,
        unduh,
        useTunda,
    } = UI;
    const W = STORE,
        { F, Q, A, set } = W,
        D = DATA,
        RK = D.RAKA;

    /* ---------- Hero dengan arus semester, dipakai semua peran ---------- */
    const JALUR = 'M0 62C10 62 12 20 26 24S42 66 54 60S76 6 100 26';
    const titik = (p) => {
        /* posisi di kurva pada fraksi x */
        const seg = [
            [
                [0, 62],
                [10, 62],
                [12, 20],
                [26, 24],
            ],
            [
                [26, 24],
                [40, 28],
                [42, 66],
                [54, 60],
            ],
            [
                [54, 60],
                [66, 54],
                [76, 6],
                [100, 26],
            ],
        ];
        for (const s of seg)
            if (p <= s[3][0] + 0.01) {
                let a = 0,
                    b = 1;
                for (let i = 0; i < 24; i++) {
                    const t = (a + b) / 2,
                        x =
                            (1 - t) ** 3 * s[0][0] +
                            3 * (1 - t) ** 2 * t * s[1][0] +
                            3 * (1 - t) * t * t * s[2][0] +
                            t ** 3 * s[3][0];
                    if (x < p) a = t;
                    else b = t;
                }
                const t = a;
                return (
                    (1 - t) ** 3 * s[0][1] +
                    3 * (1 - t) ** 2 * t * s[1][1] +
                    3 * (1 - t) * t * t * s[2][1] +
                    t ** 3 * s[3][1]
                );
            }
        return 26;
    };
    /* Laut semester: garis tahap di puncak ombak, matahari menandai hari ini */
    const Laut = ({ x, children }) => {
        const vb = '0 0 100 130';
        return html`<svg viewBox=${vb} preserveAspectRatio="none" aria-hidden="true">
                <defs>
                    <linearGradient id="air" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="var(--ombak)" stop-opacity=".42" />
                        <stop offset="1" stop-color="var(--ombak)" stop-opacity=".12" />
                    </linearGradient>
                </defs>
                <path class="g-air2" d="M0 30C14 8 28 66 46 44S78 74 100 48V130H0Z" />
                <path class="g-air" d=${JALUR + 'V130H0Z'} />
                <path class="g-dasar" d=${JALUR} /></svg
            ><svg
                viewBox=${vb}
                preserveAspectRatio="none"
                class="g-klip"
                style=${{ clipPath: `inset(-20px ${100 - x}% -20px -20px)` }}
                aria-hidden="true"
            >
                <path class="g-isi" d=${JALUR} /></svg
            >${children}`;
    };
    const Hero = ({ sapa, teks, aksi }) => {
        const S = W.S,
            p = S.periode,
            X = { krs: [5, 26], kuliah: [31, 66], nilai: [71, 95] },
            [a, b] = p[S.fase],
            hari = Q.hariIni(),
            y = (v) => (titik(v) / 130) * 100 + '%';
        const fr = Math.min(1, Math.max(0, F.sisa(a, hari) / Math.max(1, F.sisa(a, b)))),
            x = X[S.fase][0] + (X[S.fase][1] - X[S.fase][0]) * fr,
            urut = ['krs', 'kuliah', 'nilai'],
            ke = urut.indexOf(S.fase);
        return html`<section class="hero" aria-label="Ringkasan">
            <${Arus} mulai=${{ krs: 9, kuliah: 23, nilai: 41 }[S.fase]} key=${S.fase} />
            <div class="hero-in">
                <div class="hero-t">
                    <div>
                        <h1 tabindex="-1">${sapa}</h1>
                        <p>${teks}</p>
                    </div>
                    ${aksi}
                </div>
                <div
                    class="garis"
                    role="img"
                    aria-label=${`Tahap semester: ${W.FASE[ke][1]} sedang berjalan, ${F.hariTgl(hari)}`}
                >
                    <${Laut} x=${x}>
                        ${urut.map(
                            (k, i) =>
                                html`<div
                                    class=${cx('simpul', i <= ke && 'lewat')}
                                    style=${{ left: X[k][0] + '%', top: y(X[k][0]) }}
                                    aria-hidden="true"
                                >
                                    <i></i
                                    ><span
                                        ><b>${W.FASE[i][1]}</b
                                        ><small>${F.tglP(p[k][0])} – ${F.tglP(p[k][1])}</small></span
                                    >
                                </div>`,
                        )}
                        <div class="kini-t" style=${{ left: x + '%', top: y(x) }} aria-hidden="true">
                            <span
                                style=${x < 14 ? { left: '-6px', transform: 'none' } : x > 88 ? { left: 'auto', right: '-6px', transform: 'none' } : {}}
                                >${F.tglP(hari)}</span
                            >
                        </div><//
                    >
                </div>
            </div>
        </section>`;
    };
    UI.Laut = Laut;
    UI.titikLaut = (v) => (titik(v) / 130) * 100 + '%';
    UI.Hero = Hero;

    const SisaWaktu = (akhir) => {
        const n = F.sisa(Q.hariIni(), akhir);
        return n > 1 ? `${n} hari lagi` : n === 1 ? 'besok' : n === 0 ? 'hari ini' : 'sudah lewat';
    };
    const hariKe = () => W.tgl(Q.hariIni()).getDay();
    const Agenda = ({ kelas, kosong, onKlik }) => {
        const l = [...kelas].sort((a, b) => a.mulai - b.mulai);
        return l.length
            ? html`<ol class="agenda">
                  ${l.map(
                      (k, i) =>
                          html`<li class=${i === 0 && 'kini'}>
                              <time>${F.jam(k.mulai)}<small>${F.jam(k.selesai)}</small></time
                              ><i></i>
                              <div>
                                  <b>${D.MK[k.kode].nama}</b>
                                  <p>${k.ruang || 'Ruang belum ada'}, kelas ${k.id.split('-')[1]}</p>
                                  ${onKlik && onKlik(k)}
                              </div>
                          </li>`,
                  )}
              </ol>`
            : html`<p class="redup">${kosong}</p>`;
    };
    const AcaraDekat = ({ n = 4 }) => {
        const h = Q.hariIni(),
            l = W.S.acara
                .filter((a) => a.selesai >= h && a.jenis !== 'libur')
                .sort((a, b) => (a.mulai < h ? a.selesai : a.mulai).localeCompare(b.mulai < h ? b.selesai : b.mulai))
                .slice(0, n);
        return html`<ul class="daftar">
            ${l.map(
                (a) =>
                    html`<li>
                        <span
                            class=${cx('ik-b', a.jenis === 'kuliah' && 't', a.jenis === 'ujian' && 'm', a.jenis === 'nilai' && 'k')}
                            ><${Icon} n="jadwal"
                        /></span>
                        <div class="isi"><b>${a.nama}</b><small>${F.rentang(a.mulai, a.selesai)}</small></div>
                        ${a.mulai <= h ? html`<${Badge} t="info" ikon="jam">Berjalan<//>` : ''}
                    </li>`,
            )}
        </ul>`;
    };
    Object.assign(UI, { Agenda, AcaraDekat, SisaWaktu, hariKe });

    /* ---------- Beranda ---------- */
    const Beranda = ({ ke }) => {
        const S = W.S,
            k = S.krs,
            sks = Q.sks(k.kelas),
            st = D.ringkasStudi(RK.riwayat),
            kelas = (S.fase === 'krs' ? k.kelas : Q.krsSah()).map(Q.kelas).filter(Boolean),
            hariIni = kelas.filter((x) => x.hari === hariKe());
        const batas = S.periode.krs[1],
            aktif = Q.status(RK) === 'Aktif',
            ulang = Object.values(st.best).filter((r) => !D.lulus(r.huruf)),
            khs = (S.acara.find((a) => a.nama.startsWith('KHS')) || {}).mulai;
        const kartu =
            S.fase === 'krs'
                ? {
                      draf: [
                          'Lanjutkan pengisian KRS',
                          `${sks} dari ${Q.batas(RK)} SKS sudah dipilih. Ajukan sebelum ${F.hariTgl(batas)}, ${SisaWaktu(batas)}.`,
                          'Lanjutkan KRS',
                      ],
                      diajukan: [
                          'KRS menunggu Dosen PA',
                          `${sks} SKS sudah diajukan ke Dr. Maya Kusumawardani, M.Kom. Kursi Anda sudah dipesan.`,
                          'Lihat KRS',
                      ],
                      dikembalikan: ['KRS perlu diperbaiki', k.alasan, 'Perbaiki KRS'],
                      disetujui: [
                          'KRS sudah disetujui',
                          `${sks} SKS masuk ke jadwal final. Perkuliahan mulai ${F.tgl(S.periode.kuliah[0])}.`,
                          'Lihat jadwal',
                          'jadwal',
                      ],
                  }[k.status]
                : S.fase === 'kuliah'
                  ? [
                        'Presensi Anda aman',
                        'Kehadiran terendah ada di atas batas ujian. Lihat rincian per mata kuliah bila ada yang keliru.',
                        'Lihat presensi',
                        'jadwal',
                    ]
                  : [
                        'Nilai semester ini mulai masuk',
                        `Nilai muncul setelah dosen mengirim dan prodi menguncinya. ${khs ? `KHS terbit ${F.tgl(khs)}.` : ''}`,
                        'Lihat nilai',
                        'nilai',
                    ];
        if (!aktif)
            kartu.splice(
                0,
                4,
                `Status Anda semester ini ${Q.status(RK)}`,
                'KRS, presensi, dan nilai tidak berjalan selama status ini berlaku. Ajukan aktif kembali sebelum semester berikutnya.',
                'Lihat status studi',
                'akun',
                { tab: 'studi' },
            );
        else if (S.fase === 'krs' && k.status !== 'disetujui' && Q.ukt(RK) === 'Belum lunas') {
            kartu[0] = 'Lunasi UKT untuk mengajukan KRS';
            kartu[1] = `Pilihan kelas tetap tersimpan. KRS baru bisa diajukan setelah pembayaran tercatat, paling lambat ${F.tgl(batas)}.`;
        } else if (S.fase === 'kuliah' && kelas.length) {
            const min = Math.min(...kelas.map((c) => persenHadir(c).p));
            if (min < S.kebijakan.hadirMin + 5) {
                kartu[0] = 'Kehadiran Anda mendekati batas';
                kartu[1] = `Ada mata kuliah dengan kehadiran ${F.pct(min)}. Batas mengikuti ujian ${S.kebijakan.hadirMin}%.`;
            }
        }
        return html`<${Hero} sapa="Halo, Raka" teks=${`${F.hariTgl(Q.hariIni())}. Semester 6, S1 Informatika.`} />
            <div class="sela">
                <section class="aksi-u">
                    <div>
                        ${!aktif ? html`<${UI.MhsBadge} s=${Q.status(RK)} />` : S.fase === 'krs' ? html`<${KrsBadge} s=${k.status} />` : html`<${Badge} t="info" ikon="jam">${W.FASE.find((f) => f[0] === S.fase)[1]} berjalan<//>`}
                        <h2>${kartu[0]}</h2>
                        <p>${kartu[1]}</p>
                        ${aktif && S.fase === 'krs' && k.status === 'draf' && html`<${Meter} v=${sks} max=${Q.batas(RK)} label="SKS dipilih" />`}
                    </div>
                    <div class="tomb">
                        <${Btn} v="utama" onClick=${() => ke(kartu[3] || 'krs', kartu[4])}>${kartu[2]}<//>
                    </div>
                </section>
                <div class="utama-sisi">
                    <div class="tumpukan">
                        <${Card}
                            judul=${S.fase === 'krs' ? 'Agenda akademik' : 'Kuliah hari ini'}
                            aksi=${html`<${Btn} v="polos" kecil onClick=${() => ke('jadwal')}>Buka jadwal<//>`}
                            >${S.fase === 'krs' ? html`<${AcaraDekat} />` : html`<${Agenda} kelas=${S.fase === 'kuliah' ? hariIni : []} kosong=${S.fase === 'nilai' ? 'Perkuliahan semester ini sudah selesai.' : 'Tidak ada kuliah hari ini.'} />`}<//
                        >
                        <${Card} judul="Perjalanan IPS" ket="Semester 1 sampai 5"
                            ><${Garis}
                                seri=${[{ nama: 'IPS', data: RK.ips, warna: 'var(--g1)' }]}
                                label=${RK.ips.map((_, i) => 'Semester ' + (i + 1))}
                                pendek=${(l) => l.replace('Semester', 'Sem')}
                                min=${2}
                                max=${4}
                                langkah=${0.5}
                                t=${190}
                        /><//>
                    </div>
                    <div class="tumpukan">
                        <${Card} judul="Kemajuan studi"
                            ><${Cincin} v=${st.sksLulus} max=${144} label=${`${st.sksLulus} dari 144 SKS lulus`}
                                ><p class="angka">${F.ipk(st.ipk)}</p>
                                <small>IPK</small><//
                            >
                            <p class="kecil" style=${{ textAlign: 'center' }}>
                                <b>${st.sksLulus} dari 144 SKS</b>
                                <span class="redup">sudah lulus. Sisa ${144 - st.sksLulus} SKS.</span><br /><span
                                    class="redup"
                                    >Semester ${RK.sem}, batas masa studi semester ${D.NAS.maksSem}.</span
                                >
                            </p>
                            ${S.fase === 'krs' && ulang.length > 0 && html`<div style=${{ marginTop: '16px' }}><${Pesan} t="awas" judul=${`${ulang.length} mata kuliah perlu diulang`}>${ulang.map((r) => `${r.nama} (${r.huruf})`).join(' dan ')}.<//></div>`}<//
                        >
                        <${Card} c="pa-k" judul="Dosen pembimbing akademik"
                            ><span class="orang"
                                ><${Ava} nama="Dr. Maya Kusumawardani, M.Kom." s=${44} /><span
                                    ><b>Dr. Maya Kusumawardani, M.Kom.</b><small>maya.k@kampus.example</small></span
                                ></span
                            ><//
                        >
                    </div>
                </div>
            </div>`;
    };

    /* ---------- KRS ---------- */
    const Simpan = () => {
        const k = W.S.krs;
        return html`<span class=${cx('simpan', k.belum ? 'gagal' : 'ok')} role="status"
            ><${Icon}
                n=${k.belum ? 'awas' : 'cek'}
                s=${16}
            />${k.belum ? 'Belum tersimpan, menunggu koneksi' : `Draf tersimpan ${k.simpan} WIB`}</span
        >`;
    };
    const KRS = ({ ke }) => {
        const S = W.S,
            k = S.krs,
            [lihat, setLihat] = useState(null),
            [q, setQ] = useState(''),
            [hari, setHari] = useState(''),
            [saring, setSaring] = useState('semua'),
            [tinjau, setTinjau] = useState(false),
            [hp, setHp] = useState(false),
            [revisi, setRevisi] = useState(false);
        const batas = Q.batas(RK),
            sks = Q.sks(k.kelas),
            pilihan = k.kelas.map(Q.kelas).filter(Boolean);
        if (Q.status(RK) !== 'Aktif')
            return html`<${Kepala} judul="KRS" />
                <div class="card">
                    <${Kosong}
                        ikon="krs"
                        judul=${`Status Anda ${Q.status(RK)}`}
                        aksi=${html`<${Btn} v="utama" onClick=${() => ke('akun', { tab: 'studi' })}>Lihat status studi<//>`}
                        >KRS hanya bisa diisi mahasiswa berstatus Aktif. Kursi yang sempat dipesan sudah dilepas.<//
                    >
                </div>`;
        if (S.fase !== 'krs' && k.otomatis) return html`<${StatusKRS} ke=${ke} />`;
        if (S.fase !== 'krs' && k.status === 'disetujui') return html`<${StatusKRS} ke=${ke} />`;
        if (S.fase !== 'krs')
            return html`<${Kepala} judul="KRS" /><${Kosong} ikon="jam" judul="Periode KRS sudah ditutup"
                    >Pengisian berakhir ${F.tgl(S.periode.krs[1])}. Hubungi Operator Program Studi bila ada mata kuliah
                    yang harus diubah.<//
                >`;
        if (k.status !== 'draf' && !(k.status === 'dikembalikan' && revisi) && !tinjau)
            return html`<${StatusKRS} ke=${ke} perbaiki=${() => setRevisi(true)} />`;
        if (tinjau) return html`<${Tinjau} kembali=${() => setTinjau(false)} ke=${ke} />`;
        const st = D.ringkasStudi(RK.riwayat);
        const katalog = S.kelas
            .filter((c) => {
                const m = D.MK[c.kode],
                    b = st.best[c.kode];
                return m.sem >= 3 || !b;
            })
            .map((c) => ({
                c,
                m: D.MK[c.kode],
                p: k.kelas.includes(c.id) ? null : W.periksa(c, k.kelas),
                b: st.best[c.kode],
            }))
            .filter(
                ({ c, m, p }) =>
                    (!q || (m.nama + m.kode + Q.dosen(c.dosen).nama).toLowerCase().includes(q.toLowerCase())) &&
                    (!hari || c.hari === +hari) &&
                    (saring === 'semua'
                        ? !(p && p.jenis === 'lulus')
                        : saring === 'bisa'
                          ? !p
                          : saring === 'ulang'
                            ? D.ringkasStudi(RK.riwayat).best[m.kode] &&
                              !D.lulus(D.ringkasStudi(RK.riwayat).best[m.kode].huruf)
                            : m.jenis === 'Pilihan'),
            );
        const grup = Object.values(
            katalog.reduce((a, x) => {
                (a[x.m.kode] = a[x.m.kode] || { m: x.m, b: x.b, l: [] }).l.push(x);
                return a;
            }, {}),
        ).sort(
            (a, b) =>
                (a.b ? 0 : 1) - (b.b ? 0 : 1) || (b.m.sem === 6) - (a.m.sem === 6) || a.m.kode.localeCompare(b.m.kode),
        );
        const tambah = (id) => {
            A.krs((x) => x.kelas.push(id));
            setLihat(null);
        };
        const hapus = (id) => {
            const lama = [...k.kelas];
            A.krs((x) => (x.kelas = x.kelas.filter((i) => i !== id)));
            W.toast(`${Q.mk(id).nama} dihapus dari KRS`, () => A.krs((x) => (x.kelas = lama)));
        };
        const tukar = (dari, kePilih) => {
            A.krs((x) => (x.kelas = x.kelas.map((i) => (i === dari ? kePilih : i))));
            W.toast(`Pindah ke kelas ${kePilih.split('-')[1]}`);
        };
        const panel = html`<${Ringkas} pilihan=${pilihan} lihat=${lihat} sks=${sks} batas=${batas} hapus=${hapus} />`;
        return html`<${Kepala}
                judul="Isi KRS"
                ket=${`Genap 2026/2027. Ajukan sebelum ${F.tgl(S.periode.krs[1])}, ${SisaWaktu(S.periode.krs[1])}. Batas Anda ${batas} SKS. ${Q.batasKet(RK)}.`}
                aksi=${html`<${Simpan} />`}
            />
            ${k.status === 'dikembalikan' && html`<div style=${{ marginBottom: 'var(--sela)' }}><${Pesan} t="awas" judul="Catatan Dosen PA">${k.alasan}<//></div>`}
            ${
                k.sah &&
                html`<div style=${{ marginBottom: 'var(--sela)' }}>
                    <${Pesan}
                        judul="Anda sedang mengubah KRS yang sudah disetujui"
                        aksi=${html`<${Btn}
                            kecil
                            onClick=${() => {
                                set((s) => {
                                    s.krs.kelas = s.krs.sah;
                                    s.krs.sah = null;
                                    s.krs.status = 'disetujui';
                                    s.krs.alasan = '';
                                    A.catatKRS(s, 'Perubahan dibatalkan');
                                });
                                W.toast('Perubahan dibatalkan. KRS yang disetujui tetap berlaku.');
                            }}
                            >Batalkan perubahan<//
                        >`}
                        >Versi yang disetujui tetap berlaku dan kursinya aman sampai Dosen PA menyetujui perubahan
                        ini.<//
                    >
                </div>`
            }
            ${Q.ukt(RK) === 'Belum lunas' && html`<div style=${{ marginBottom: 'var(--sela)' }}><${Pesan} t="awas" judul="UKT semester genap belum tercatat lunas">Anda tetap bisa memilih kelas dan menyimpan draf. Pengajuan terbuka setelah pembayaran atau keringanan tercatat di Bagian Keuangan.<//></div>`}
            ${
                S.sim.konflik &&
                html`<div style=${{ marginBottom: 'var(--sela)' }}>
                    <${Pesan}
                        t="awas"
                        judul="KRS ini diubah dari perangkat lain"
                        aksi=${html`<${Btn}
                                kecil
                                onClick=${() => {
                                    set((s) => {
                                        s.sim.konflik = false;
                                    });
                                    A.krs((x) => {
                                        if (!x.kelas.includes('IF311-B') && !W.periksa(Q.kelas('IF311-B'), x.kelas))
                                            x.kelas.push('IF311-B');
                                    });
                                    W.toast('Versi terbaru dimuat');
                                }}
                                >Muat versi terbaru<//
                            ><${Btn}
                                kecil
                                v="polos"
                                onClick=${() =>
                                    set((s) => {
                                        s.sim.konflik = false;
                                    })}
                                >Pakai versi ini<//
                            >`}
                        >Pukul 09.52 WIB, Proyek Perangkat Lunak kelas B ditambahkan lewat ponsel. Pilih versi yang
                        dipakai.<//
                    >
                </div>`
            }
            <div class="krs">
                <div class="card rapat">
                    <div class="saring">
                        <${Cari}
                            value=${q}
                            onVal=${setQ}
                            label="Cari mata kuliah atau dosen"
                            ph="Cari mata kuliah atau dosen"
                        /><${Select}
                            label="Hari"
                            value=${hari}
                            onVal=${setHari}
                            opsi=${[['', 'Semua hari'], ...[1, 2, 3, 4, 5].map((d) => [d, W.HARI[d]])]}
                        />
                    </div>
                    <div style=${{ padding: '0 var(--tepi) 16px' }}>
                        <${Tabs}
                            seg
                            label="Saring kelas"
                            value=${saring}
                            onVal=${setSaring}
                            opsi=${[
                                ['semua', 'Semua'],
                                ['bisa', 'Bisa diambil'],
                                ['ulang', 'Mengulang'],
                                ['pilihan', 'Pilihan'],
                            ]}
                        />
                    </div>
                    ${
                        grup.length
                            ? grup.map(
                                  ({ m, l, b }) =>
                                      html`<section class="mk-g" key=${m.kode}>
                                          <div class="mk-h">
                                              <h3>${m.nama}</h3>
                                              <span
                                                  >${m.kode}, ${m.sks} SKS, ${m.jenis.toLowerCase()}, semester
                                                  ${m.sem}</span
                                              >${b && !D.lulus(b.huruf) && html`<${Badge} t="awas" ikon="balik">Nilai sebelumnya ${b.huruf}<//>`}
                                          </div>
                                          ${l.map(({ c, p }) => {
                                              const ya = k.kelas.includes(c.id),
                                                  sisa = c.kap - Q.isi(c);
                                              return html`<div
                                                  class=${cx('kls', ya && 'ya')}
                                                  key=${c.id}
                                                  onPointerEnter=${(e) => e.pointerType === 'mouse' && !ya && setLihat(c)}
                                                  onPointerLeave=${() => setLihat(null)}
                                              >
                                                  <span class="hrf"
                                                      ><span class="sr">Kelas </span>${c.id.split('-')[1]}</span
                                                  >
                                                  <div>
                                                      <b
                                                          >${c.hari ? `${W.HARI[c.hari]}, ${F.jam(c.mulai)}–${F.jam(c.selesai)}` : 'Bimbingan perorangan'}</b
                                                      ><small
                                                          >${Q.dosen(c.dosen).nama},
                                                          ${c.ruang || 'Ruang menyusul'}</small
                                                      >
                                                  </div>
                                                  <div class="kursi">
                                                      ${sisa <= 0 ? 'Kursi habis' : `Sisa ${sisa} dari ${c.kap} kursi`}<${Meter}
                                                          v=${Q.isi(c)}
                                                          max=${c.kap}
                                                          label="Kursi terisi"
                                                          t=${sisa <= 0 ? 'bahaya' : sisa <= 5 ? 'awas' : ''}
                                                      />
                                                  </div>
                                                  ${
                                                      ya
                                                          ? html`<${Btn}
                                                                kecil
                                                                onClick=${() => hapus(c.id)}
                                                                aria-label=${`Hapus ${m.nama} kelas ${c.id.split('-')[1]}`}
                                                                >Hapus<//
                                                            >`
                                                          : p &&
                                                              p.tukar &&
                                                              Q.isi(c) < c.kap &&
                                                              !W.periksa(
                                                                  c,
                                                                  k.kelas.filter((i) => i !== p.tukar),
                                                              )
                                                            ? html`<${Btn}
                                                                  kecil
                                                                  ikon="tukar"
                                                                  onFocus=${() => setLihat(c)}
                                                                  onBlur=${() => setLihat(null)}
                                                                  onClick=${() => tukar(p.tukar, c.id)}
                                                                  aria-label=${`Tukar ke ${m.nama} kelas ${c.id.split('-')[1]}`}
                                                                  >Tukar<//
                                                              >`
                                                            : html`<${Btn}
                                                                  kecil
                                                                  disabled=${!!p}
                                                                  onFocus=${() => setLihat(c)}
                                                                  onBlur=${() => setLihat(null)}
                                                                  onClick=${() => tambah(c.id)}
                                                                  aria-label=${`Pilih ${m.nama} kelas ${c.id.split('-')[1]}`}
                                                                  >Pilih<//
                                                              >`
                                                  }
                                                  ${p && !p.tukar && html`<p class="alasan"><${Icon} n="info" s=${16} /><span>${p.teks}</span></p>`}
                                              </div>`;
                                          })}
                                      </section>`,
                              )
                            : html`<${Kosong}
                                  judul="Tidak ada kelas yang cocok"
                                  aksi=${html`<${Btn}
                                      onClick=${() => {
                                          setQ('');
                                          setHari('');
                                          setSaring('semua');
                                      }}
                                      >Hapus semua saringan<//
                                  >`}
                                  >Coba kata kunci lain atau pilih hari yang berbeda.<//
                              >`
                    }
                </div>
                <aside class="krs-p" aria-label="Ringkasan KRS">
                    ${panel}<${Btn} v="utama" c="lebar" disabled=${!pilihan.length} onClick=${() => setTinjau(true)}
                        >Tinjau KRS<//
                    >${!pilihan.length && html`<p class="bantu">Pilih minimal satu kelas untuk meninjau.</p>`}
                </aside>
            </div>
            <div class="lengket">
                <button
                    type="button"
                    onClick=${() => setHp(true)}
                    aria-label=${`Lihat ringkasan, ${sks} dari ${batas} SKS`}
                >
                    <b>${sks} dari ${batas} SKS</b> <span class="kecil redup">${pilihan.length} kelas</span
                    ><${Meter} v=${sks} max=${batas} label="SKS dipilih" /></button
                ><${Btn} v="utama" disabled=${!pilihan.length} onClick=${() => setTinjau(true)}>Tinjau KRS<//>
            </div>
            ${hp && html`<${Dialog} judul="Ringkasan KRS" onTutup=${() => setHp(false)}>${panel}<//>`}`;
    };
    const Ringkas = ({ pilihan, lihat, sks, batas, hapus }) => {
        const p = lihat && W.periksa(lihat, W.S.krs.kelas),
            t = lihat && !(p && p.jenis === 'paralel') ? D.MK[lihat.kode].sks : 0;
        return html`<div class="card" style=${{ padding: '16px' }}>
            <div class="baris antara">
                <b class="angka" style=${{ fontSize: '1.75rem' }}>${sks}<small>dari ${batas} SKS</small></b
                >${t > 0 && !p && html`<${Badge} t="info" ikon="plus">${t} SKS<//>`}
            </div>
            <div style=${{ margin: '12px 0 8px' }}>
                <${Meter} v=${sks} max=${batas} label="SKS dipilih" t=${sks > batas ? 'bahaya' : ''} />
            </div>
            <${Minggu} mini kelas=${pilihan} bayang=${lihat && { k: lihat, salah: !!p }} px=${0.3} />
            <ul class="krs-r" style=${{ marginTop: '12px' }}>
                ${pilihan.map(
                    (c) =>
                        html`<li key=${c.id}>
                            <span
                                ><b>${D.MK[c.kode].nama}</b>
                                <span class="redup">${c.id.split('-')[1]}, ${D.MK[c.kode].sks} SKS</span></span
                            ><${IBtn} n="tutup" label=${`Hapus ${D.MK[c.kode].nama}`} onClick=${() => hapus(c.id)} />
                        </li>`,
                )}${!pilihan.length && html`<li class="redup">Belum ada kelas. Pilih dari daftar.</li>`}
            </ul>
        </div>`;
    };
    const Tinjau = ({ kembali }) => {
        const S = W.S,
            k = S.krs,
            kelas = k.kelas.map(Q.kelas).filter(Boolean),
            sks = Q.sks(k.kelas),
            [penuh, setPenuh] = useState(null),
            [yakin, setYakin] = useState(false);
        const cek = [
                [
                    'Prasyarat semua mata kuliah terpenuhi',
                    kelas.every(
                        (c) => !(W.periksa(c, k.kelas) || {}).jenis || W.periksa(c, k.kelas).jenis !== 'prasyarat',
                    ),
                ],
                ['Tidak ada jadwal yang bentrok', kelas.every((c) => !Q.bentrok(c, kelas).length)],
                [`Total ${sks} SKS, batas ${Q.batas(RK)} SKS`, sks <= Q.batas(RK)],
                ['Semua kelas masih punya kursi', kelas.every((c) => Q.isi(c) < c.kap || Q.krsSah().includes(c.id))],
                ['UKT semester genap lunas atau mendapat keringanan', Q.ukt(RK) !== 'Belum lunas'],
            ],
            ok = cek.every((c) => c[1]);
        const [ajukan, sibuk, galat] = useTunda(async () => {
            await W.server(null, 900);
            if (S.sim.penuh) {
                const id = k.kelas.includes('IF308-A') ? 'IF308-A' : k.kelas[k.kelas.length - 1];
                set((s) => {
                    s.sim.penuh = false;
                    const c = s.kelas.find((x) => x.id === id);
                    c.tambah = c.kap - Q.peserta(c).length;
                });
                setPenuh(id);
                scrollTo({ top: 0, behavior: 'auto' });
                return;
            }
            set((s) => {
                s.krs.status = 'diajukan';
                s.krs.alasan = '';
                A.catatKRS(s, `Diajukan, ${sks} SKS`);
                A.audit(s, 'Ajukan KRS', RK.nim, 'Status KRS', 'Draf', 'Diajukan', 'krs');
                A.kabar(
                    s,
                    'dosen',
                    'Raka Adiputra mengajukan KRS',
                    `${sks} SKS, ${kelas.length} kelas.`,
                    'persetujuan',
                );
            });
            W.toast('KRS diajukan ke Dosen PA');
            kembali();
            scrollTo(0, 0);
        });
        const alt =
            penuh &&
            S.kelas.find(
                (c) =>
                    c.kode === penuh.split('-')[0] &&
                    c.id !== penuh &&
                    Q.isi(c) < c.kap &&
                    !W.periksa(
                        c,
                        k.kelas.filter((i) => i !== penuh),
                    ),
            );
        return html`<${Kepala}
                judul="Tinjau KRS"
                ket="Periksa jadwal sekali lagi sebelum diajukan. Kursi dipesan saat KRS diajukan."
                aksi=${html`<${Btn} ikon="kiri" onClick=${kembali}>Kembali memilih<//>`}
            />
            ${
                penuh &&
                html`<div style=${{ marginBottom: 'var(--sela)' }}>
                    <${Pesan}
                        t="bahaya"
                        judul=${`${Q.mk(penuh).nama} kelas ${penuh.split('-')[1]} baru saja penuh`}
                        aksi=${html`${
                                alt &&
                                html`<${Btn}
                                    kecil
                                    onClick=${() => {
                                        A.krs((x) => (x.kelas = x.kelas.map((i) => (i === penuh ? alt.id : i))));
                                        setPenuh(null);
                                    }}
                                    >Pindah ke kelas ${alt.id.split('-')[1]}<//
                                >`
                            }<${Btn}
                                kecil
                                onClick=${() => {
                                    A.krs((x) => (x.kelas = x.kelas.filter((i) => i !== penuh)));
                                    setPenuh(null);
                                }}
                                >Hapus kelas ini<//
                            >`}
                        >KRS belum terkirim dan pilihan lain tetap tersimpan.
                        ${alt ? `Kelas ${alt.id.split('-')[1]} masih punya ${alt.kap - Q.isi(alt)} kursi, ${F.waktu(alt)}.` : 'Belum ada kelas paralel yang cocok dengan jadwal Anda.'}<//
                    >
                </div>`
            }
            <div class="utama-sisi">
                <${Card} judul="Jadwal mingguan"
                    ><${Minggu} kelas=${kelas} px=${0.72} tandai=${(c) => c.id === penuh}
                /><//>
                <div class="tumpukan">
                    <${Card} judul="Pemeriksaan aturan"
                        ><ul class="cek-l">
                            ${cek.map(([t, v]) => html`<li class=${!v && 'no'}><${Icon} n=${v ? 'cek' : 'tutup'} />${t}<span class="sr">${v ? ', sesuai' : ', belum sesuai'}</span></li>`)}
                        </ul>
                        <p class="bantu" style=${{ marginTop: '8px' }}>
                            Server memeriksa ulang semua aturan saat KRS diajukan.
                        </p><//
                    >
                    <${Card} judul=${`${kelas.length} kelas, ${sks} SKS`}
                        ><ul class="krs-r">
                            ${kelas.map(
                                (c) =>
                                    html`<li>
                                        <span
                                            ><b>${D.MK[c.kode].nama}</b><br /><span class="redup"
                                                >${F.waktu(c)}</span
                                            ></span
                                        ><span>${D.MK[c.kode].sks} SKS</span>
                                    </li>`,
                            )}
                        </ul>
                        ${galat && html`<div style=${{ marginTop: '12px' }}><${Pesan} t="bahaya" judul=${galat} /></div>`}
                        <div style=${{ marginTop: '16px' }} class="tumpukan t8">
                            <${Btn}
                                v="utama"
                                c="lebar"
                                sibuk=${sibuk}
                                disabled=${!ok || !kelas.length}
                                onClick=${() => setYakin(true)}
                                >${sibuk ? 'Mengajukan KRS' : 'Ajukan KRS'}<//
                            >${!ok && html`<p class="galat"><${Icon} n="awas" s=${14} />Perbaiki bagian yang belum sesuai sebelum mengajukan.</p>`}
                        </div><//
                    >
                </div>
            </div>
            ${
                yakin &&
                html`<${Dialog}
                    judul="Ajukan KRS?"
                    onTutup=${() => setYakin(false)}
                    kaki=${(t) =>
                        html`<${Btn} onClick=${t}>Periksa lagi<//
                            ><${Btn}
                                v="utama"
                                onClick=${() => {
                                    setYakin(false);
                                    ajukan();
                                }}
                                >Ajukan KRS<//
                            >`}
                    ><p>
                        ${kelas.length} kelas dengan total ${sks} SKS dikirim ke Dr. Maya Kusumawardani, M.Kom. Selama
                        menunggu, Anda bisa menarik pengajuan ini kapan saja.
                    </p><//
                >`
            }`;
    };
    const StatusKRS = ({ perbaiki }) => {
        const S = W.S,
            k = S.krs,
            kelas = k.kelas.map(Q.kelas).filter(Boolean),
            sks = Q.sks(k.kelas),
            [tarik, setTarik] = useState(false),
            bisaUbah = S.fase === 'krs' && k.status === 'disetujui' && Q.hariIni() <= S.periode.krs[1];
        const T = [
            ['Draf disusun', 'ok', `${kelas.length} kelas, ${sks} SKS`],
            ['Diajukan ke Dosen PA', 'ok', 'Kursi dipesan'],
            k.status === 'dikembalikan'
                ? ['Dikembalikan untuk diperbaiki', 'kini', k.alasan]
                : [
                      'Diperiksa Dr. Maya Kusumawardani, M.Kom.',
                      k.status === 'disetujui' ? 'ok' : 'kini',
                      k.status === 'disetujui' ? 'Disetujui' : `Batas pemeriksaan ${F.tgl(S.periode.krs[1])}`,
                  ],
            [
                'Jadwal final',
                k.status === 'disetujui' ? 'ok' : '',
                k.status === 'disetujui'
                    ? S.fase === 'krs'
                        ? `Masih bisa diubah sampai ${F.tgl(S.periode.krs[1])}`
                        : 'Periode perubahan sudah ditutup'
                    : 'Terbit setelah KRS disetujui',
            ],
        ];
        return html`<${Kepala} judul="KRS" ket="Genap 2026/2027" aksi=${html`<${KrsBadge} s=${k.status} />`} />
            ${k.status === 'dikembalikan' && html`<div style=${{ marginBottom: 'var(--sela)' }}><${Pesan} t="awas" judul="Dosen PA mengembalikan KRS Anda" aksi=${html`<${Btn} v="utama" kecil onClick=${perbaiki}>Perbaiki KRS<//>`}>${k.alasan}<//></div>`}
            <div class="utama-sisi">
                <${Card}
                    judul=${k.status === 'disetujui' ? 'Jadwal final' : 'Jadwal yang diajukan'}
                    aksi=${html`<${Btn} v="polos" kecil ikon="unduh" onClick=${() => unduh('krs-genap-2026-2027.csv', [['Kode', 'Mata kuliah', 'Kelas', 'SKS', 'Waktu', 'Ruang', 'Dosen'], ...kelas.map((c) => [c.kode, D.MK[c.kode].nama, c.id.split('-')[1], D.MK[c.kode].sks, F.waktu(c), c.ruang, Q.dosen(c.dosen).nama])])}>Unduh KRS<//>`}
                    ><${Minggu} kelas=${kelas} px=${0.72}
                /><//>
                <div class="tumpukan">
                    <${Card} judul="Perjalanan KRS"
                        ><ol class="tahap">
                            ${T.map(
                                ([t, s, d]) =>
                                    html`<li class=${s}>
                                        <i
                                            ><${Icon} n=${s === 'ok' ? 'cek' : s === 'kini' ? 'jam' : 'kurang'} s=${16}
                                        /></i>
                                        <div>
                                            <b>${t}</b>
                                            <p>${d}</p>
                                        </div>
                                    </li>`,
                            )}
                        </ol>
                        ${k.status === 'diajukan' && html`<div style=${{ marginTop: '16px' }}><${Btn} c="lebar" onClick=${() => setTarik(true)}>Tarik pengajuan<//></div>`}${
                            bisaUbah &&
                            html`<div style=${{ marginTop: '16px' }}>
                                <${Btn}
                                    c="lebar"
                                    ikon="ubah"
                                    onClick=${() => {
                                        set((s) => {
                                            s.krs.sah = [...s.krs.kelas];
                                            s.krs.status = 'draf';
                                            A.catatKRS(s, 'KRS dibuka untuk diubah');
                                            A.audit(
                                                s,
                                                'Buka perubahan KRS',
                                                RK.nim,
                                                'Status KRS',
                                                'Disetujui',
                                                'Draf',
                                                'krs',
                                            );
                                        });
                                        scrollTo(0, 0);
                                    }}
                                    >Ubah KRS<//
                                >
                                <p class="bantu" style=${{ marginTop: '8px' }}>
                                    Perubahan perlu disetujui Dosen PA lagi. Versi ini tetap berlaku sampai saat itu.
                                </p>
                            </div>`
                        }<//
                    >
                    ${
                        k.log.length > 0 &&
                        html`<${Card} judul="Riwayat"
                            ><ul class="daftar">
                                ${k.log.map(
                                    (l) =>
                                        html`<li>
                                            <div class="isi"><b>${l.teks}</b><small>${l.waktu}</small></div>
                                        </li>`,
                                )}
                            </ul><//
                        >`
                    }
                </div>
            </div>
            ${
                tarik &&
                html`<${Dialog}
                    judul="Tarik pengajuan KRS?"
                    onTutup=${() => setTarik(false)}
                    kaki=${(t) =>
                        html`<${Btn} onClick=${t}>Biarkan diajukan<//
                            ><${Btn}
                                v="bahaya"
                                onClick=${() => {
                                    set((s) => {
                                        s.krs.status = 'draf';
                                        A.catatKRS(s, 'Pengajuan ditarik');
                                        A.audit(
                                            s,
                                            'Tarik pengajuan KRS',
                                            RK.nim,
                                            'Status KRS',
                                            'Diajukan',
                                            'Draf',
                                            'krs',
                                        );
                                    });
                                    setTarik(false);
                                    W.toast('Pengajuan ditarik. KRS kembali menjadi draf.');
                                }}
                                >Tarik pengajuan<//
                            >`}
                    ><p>
                        ${k.sah ? 'Perubahan kembali menjadi draf. KRS yang sudah disetujui sebelumnya tetap berlaku.' : 'KRS kembali menjadi draf dan semua kursi yang dipesan dilepas. Kursi bisa terisi mahasiswa lain.'}
                    </p><//
                >`
            }`;
    };

    /* ---------- Jadwal, presensi, kalender ---------- */
    function persenHadir(k, m = RK) {
        const n = Q.pertemuan() - (W.S.fase === 'kuliah' ? 1 : 0),
            l = Array.from({ length: 16 }, (_, i) =>
                i < n || ((W.S.absen[k.id] || {})[i + 1] || {})[m.nim] ? Q.absen(k, i + 1, m) : '',
            ),
            isi = l.filter(Boolean);
        return {
            l,
            p: isi.length ? (isi.filter((x) => x === 'H').length / isi.length) * 100 : 100,
            n: isi.length,
            h: isi.filter((x) => x === 'H').length,
        };
    }
    UI.persenHadir = persenHadir;
    const Jadwal = ({ ke }) => {
        const S = W.S,
            [tab, setTab] = useState('minggu'),
            kelas = Q.krsSah().map(Q.kelas).filter(Boolean),
            [hari, setHari] = useState(Math.min(5, Math.max(1, hariKe()))),
            [rinci, setRinci] = useState(null);
        const kosong = html`<div class="card">
            <${Kosong}
                ikon="jadwal"
                judul="Jadwal belum terbit"
                aksi=${html`<${Btn} v="utama" onClick=${() => ke('krs')}>Buka KRS<//>`}
                >Jadwal kuliah muncul setelah Dosen PA menyetujui KRS Anda.<//
            >
        </div>`;
        return html`<${Kepala} judul="Jadwal" ket="Genap 2026/2027. Semua waktu dalam WIB." />
            <${Tabs}
                label="Bagian jadwal"
                value=${tab}
                onVal=${setTab}
                opsi=${[
                    ['minggu', 'Kuliah'],
                    ['presensi', 'Presensi'],
                    ['kalender', 'Kalender akademik'],
                ]}
            />
            <div style=${{ height: '16px' }}></div>
            ${
                tab === 'minggu' &&
                (!kelas.length
                    ? kosong
                    : html`<div class="card hanya-d">
                              <${Minggu}
                                  kelas=${kelas}
                                  hariAktif=${S.fase === 'kuliah' ? hariKe() : 0}
                                  onKlik=${setRinci}
                              />
                          </div>
                          <div class="hanya-hp">
                              <${Tabs}
                                  seg
                                  label="Hari"
                                  value=${hari}
                                  onVal=${setHari}
                                  opsi=${[1, 2, 3, 4, 5].map((d) => [d, W.HARI[d].slice(0, 3)])}
                              />
                              <div class="card" style=${{ marginTop: 'var(--sela)' }}>
                                  <${Agenda}
                                      kelas=${kelas.filter((k) => k.hari === hari)}
                                      kosong=${`Tidak ada kuliah hari ${W.HARI[hari]}.`}
                                      onKlik=${(k) => html`<${Btn} v="polos" kecil onClick=${() => setRinci(k)}>Lihat kelas<//>`}
                                  />
                              </div>
                          </div>`)
            }
            ${
                tab === 'presensi' &&
                (!kelas.length
                    ? kosong
                    : S.fase === 'krs'
                      ? html`<div class="card">
                            <${Kosong} ikon="jam" judul="Perkuliahan belum mulai"
                                >Presensi tercatat mulai ${F.tgl(S.periode.kuliah[0])}.<//
                            >
                        </div>`
                      : html`<div class="tumpukan">
                            ${kelas.map((k) => {
                                const x = persenHadir(k),
                                    t =
                                        x.p < S.kebijakan.hadirMin
                                            ? 'bahaya'
                                            : x.p < S.kebijakan.hadirMin + 5
                                              ? 'awas'
                                              : 'sukses';
                                return html`<section class="card">
                                    <div class="baris antara" style=${{ marginBottom: '12px' }}>
                                        <div>
                                            <h2 style=${{ fontSize: '1rem' }}>${D.MK[k.kode].nama}</h2>
                                            <p class="kecil redup">Hadir ${x.h} dari ${x.n} pertemuan</p>
                                        </div>
                                        <${Badge} t=${t}>${F.pct(x.p)} kehadiran<//>
                                    </div>
                                    <div
                                        class="pert"
                                        role="img"
                                        aria-label=${x.l
                                            .map((v, i) => v && `Pertemuan ${i + 1} ${v}`)
                                            .filter(Boolean)
                                            .join(', ')}
                                    >
                                        ${x.l.map((v, i) => html`<span class=${v} title=${`Pertemuan ${i + 1}: ${{ H: 'Hadir', I: 'Izin', S: 'Sakit', A: 'Alpa', '': 'Belum berlangsung' }[v]}`}>${v || i + 1}</span>`)}
                                    </div>
                                </section>`;
                            })}
                            <p class="kecil redup">
                                H hadir, I izin, S sakit, A alpa. Kehadiran minimal ${S.kebijakan.hadirMin}% untuk
                                mengikuti ujian. Bila ada yang keliru, minta koreksi ke dosen pengampu.
                            </p>
                        </div>`)
            }
            ${tab === 'kalender' && html`<${UI.Kalender} />`}
            ${rinci && html`<${Dialog} judul=${D.MK[rinci.kode].nama} onTutup=${() => setRinci(null)}><${UI.InfoKelas} k=${rinci} /><//>`}`;
    };
    UI.InfoKelas = ({ k }) =>
        html`<dl class="dl">
            <dt>Kelas</dt>
            <dd>${k.id}, ${D.MK[k.kode].sks} SKS</dd>
            <dt>Waktu</dt>
            <dd>${F.waktu(k)}</dd>
            <dt>Ruang</dt>
            <dd>${k.ruang || 'Belum ditentukan'}</dd>
            <dt>Dosen</dt>
            <dd>${Q.dosen(k.dosen).nama}</dd>
            <dt>Peserta</dt>
            <dd>${Q.isi(k)} dari ${k.kap} kursi</dd>
        </dl>`;
    UI.Kalender = ({ kelola }) => {
        const h = Q.hariIni(),
            [bl, setBl] = useState(() => [W.tgl(h).getFullYear(), W.tgl(h).getMonth()]),
            [ac, setAc] = useState(null),
            [y, m] = bl,
            awal = new Date(y, m, 1),
            geser = (awal.getDay() + 6) % 7,
            n = new Date(y, m + 1, 0).getDate(),
            sel = Array.from({ length: Math.ceil((geser + n) / 7) * 7 }, (_, i) => new Date(y, m, 1 - geser + i));
        const pindah = (d) => {
            const x = new Date(y, m + d, 1);
            setBl([x.getFullYear(), x.getMonth()]);
        };
        const list = W.S.acara
            .filter((a) => a.mulai <= W.iso(new Date(y, m + 1, 0)) && a.selesai >= W.iso(awal))
            .sort((a, b) => a.mulai.localeCompare(b.mulai));
        /* Satu kegiatan menjadi satu batang per pekan; lajur mencegah batang bertumpuk */
        const pekan = Array.from({ length: sel.length / 7 }, (_, w) => {
            const hr = sel.slice(w * 7, w * 7 + 7).map(W.iso),
                lajur = [],
                bar = [];
            W.S.acara
                .flatMap((e) =>
                    e.jenis === 'kuliah'
                        ? [
                              { e, x: e.mulai, y: e.mulai, m: 1 },
                              { e, x: e.selesai, y: e.selesai },
                          ]
                        : [{ e, x: e.mulai, y: e.selesai }],
                )
                .filter((o) => o.x <= hr[6] && o.y >= hr[0])
                .sort((p, q) => p.x.localeCompare(q.x))
                .forEach((o) => {
                    const a = Math.max(0, hr.indexOf(o.x)),
                        b = hr.indexOf(o.y) < 0 ? 6 : hr.indexOf(o.y);
                    let l = lajur.findIndex((z) => z < a);
                    if (l < 0) l = lajur.length;
                    lajur[l] = b;
                    bar.push({
                        e: o.e,
                        a,
                        b,
                        l,
                        awal: o.e.jenis === 'kuliah' ? !!o.m : o.x >= hr[0],
                        akhir: o.y <= hr[6],
                    });
                });
            return { bar, n: lajur.length };
        });
        return html`<div class="utama-sisi">
            <${Card}
                ><div class="baris antara" style=${{ marginBottom: '12px' }}>
                    <h2 aria-live="polite">${W.BLN[m]} ${y}</h2>
                    <div class="baris" style=${{ gap: 0 }}>
                        <${IBtn} n="kiri" label="Bulan sebelumnya" onClick=${() => pindah(-1)} /><${IBtn}
                            n="kanan"
                            label="Bulan berikutnya"
                            onClick=${() => pindah(1)}
                        />
                    </div>
                </div>
                <div class="kal">
                    ${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => html`<span>${d}</span>`)}${sel.map(
                        (d, i) => {
                            const s = W.iso(d),
                                pk = pekan[Math.floor(i / 7)];
                            return html`<div
                                class=${cx(d.getMonth() !== m && 'luar', s === h && 'kini')}
                                style=${{ '--n': pk.n }}
                            >
                                <b>${d.getDate()}</b
                                >${pk.bar.filter((x) => x.a === i % 7).map((x) => html`<button type="button" class=${cx('acr j-' + x.e.jenis, x.awal && 'awal', x.akhir && 'akhir')} style=${{ '--l': x.l, '--s': x.b - x.a + 1 }} aria-label=${`${x.e.nama}, ${F.rentang(x.e.mulai, x.e.selesai)}`} onClick=${() => setAc(x.e)}>${x.e.jenis === 'kuliah' ? (x.awal ? 'Kuliah mulai' : 'Kuliah selesai') : x.e.nama}</button>`)}
                            </div>`;
                        },
                    )}
                </div><//
            >
            <${Card} judul="Kegiatan bulan ini"
                >${
                    list.length
                        ? html`<ul class="daftar">
                              ${list.map(
                                  (a) =>
                                      html`<li>
                                          <span
                                              class=${cx('ik-b', a.jenis === 'kuliah' && 't', a.jenis === 'ujian' && 'm', a.jenis === 'nilai' && 'k')}
                                              ><${Icon} n="jadwal"
                                          /></span>
                                          <div class="isi">
                                              <b>${a.nama}</b><small>${F.rentang(a.mulai, a.selesai)}</small>
                                          </div>
                                          ${kelola && html`<${IBtn} n="ubah" label=${`Ubah ${a.nama}`} onClick=${() => kelola(a)} />`}
                                      </li>`,
                              )}
                          </ul>`
                        : html`<p class="redup">Tidak ada kegiatan akademik pada bulan ini.</p>`
                }<//
            >
            ${ac && html`<${Dialog} judul=${ac.nama} onTutup=${() => setAc(null)}><p>${F.rentang(ac.mulai, ac.selesai)}</p><//>`}
        </div>`;
    };

    /* ---------- Nilai ---------- */
    const Nilai = () => {
        const S = W.S,
            [tab, setTab] = useState('khs'),
            [sem, setSem] = useState(S.fase === 'nilai' && Q.krsSah().length ? '6' : '5'),
            st = D.ringkasStudi(RK.riwayat);
        const [kb, setKb] = useState(null),
            [al, setAl] = useState(''),
            [g, setG] = useState('');
        const kini = Q.krsSah().length
            ? Q.krsSah()
                  .map(Q.kelas)
                  .filter(Boolean)
                  .map((k) => {
                      const kunci = S.statusNilai[k.id] === 'terkunci',
                          a = kunci && Q.akhir(Q.skor(k, RK));
                      return {
                          id: k.id,
                          kode: k.kode,
                          nama: D.MK[k.kode].nama,
                          sks: D.MK[k.kode].sks,
                          huruf: a != null && kunci ? D.huruf(a) : null,
                          status: S.statusNilai[k.id],
                      };
                  })
            : [];
        const rows = sem === '6' ? kini : RK.riwayat.filter((r) => r.sem === +sem),
            final = rows.filter((r) => r.huruf),
            ips = D.hitungIPS(final),
            nSks = final.reduce((a, r) => a + r.sks, 0),
            mutu = final.reduce((a, r) => a + r.sks * D.BOBOT[r.huruf], 0);
        const kol = [
            { k: 'nama', t: 'Mata kuliah', r: (r) => html`<b>${r.nama}</b><br /><span class="redup">${r.kode}</span>` },
            { k: 'sks', t: 'SKS', num: 1 },
            {
                k: 'huruf',
                t: 'Nilai',
                num: 1,
                r: (r) =>
                    r.huruf
                        ? html`<b>${r.huruf}</b>`
                        : html`<span class="redup"
                              >${r.status === 'dikirim' ? 'Diperiksa prodi' : 'Belum masuk'}</span
                          >`,
            },
            {
                k: 'b',
                t: 'Bobot',
                num: 1,
                nilai: (r) => (r.huruf ? D.BOBOT[r.huruf] : -1),
                r: (r) => (r.huruf ? F.des(D.BOBOT[r.huruf]) : ''),
            },
            {
                k: 'm',
                t: 'Mutu',
                num: 1,
                nilai: (r) => (r.huruf ? D.BOBOT[r.huruf] * r.sks : -1),
                r: (r) => (r.huruf ? F.des(D.BOBOT[r.huruf] * r.sks) : ''),
            },
            ...(sem === '6' && S.fase === 'nilai' && final.length
                ? [
                      {
                          k: 'kb',
                          t: '',
                          urut: false,
                          r: (r) => {
                              const x = r.huruf && S.keberatan.find((o) => o.kelas === r.id);
                              return !r.huruf
                                  ? ''
                                  : x
                                    ? html`<${Badge}
                                          t=${x.status === 'baru' ? 'info' : x.status === 'diterima' ? 'sukses' : 'netral'}
                                          ikon=${x.status === 'baru' ? 'jam' : undefined}
                                          >${x.status === 'baru' ? 'Ditinjau dosen' : x.status === 'diterima' ? 'Koreksi diajukan' : 'Nilai tetap'}<//
                                      >`
                                    : html`<${Btn}
                                          v="polos"
                                          kecil
                                          onClick=${() => {
                                              setKb(r);
                                              setAl('');
                                              setG('');
                                          }}
                                          aria-label=${`Ajukan keberatan nilai ${r.nama}`}
                                          >Keberatan<//
                                      >`;
                          },
                      },
                  ]
                : []),
        ];
        const csv = (l) => [
            ['Semester', 'Kode', 'Mata kuliah', 'SKS', 'Nilai', 'Bobot'],
            ...l.map((r) => [r.sem || 6, r.kode, r.nama, r.sks, r.huruf || '', r.huruf ? F.des(D.BOBOT[r.huruf]) : '']),
        ];
        return html`<${Kepala} judul="Nilai" ket="Hanya nilai yang sudah dikunci prodi yang dihitung ke IPS dan IPK." />
            <div class="pintas" style=${{ marginBottom: 'var(--sela)' }}>
                <div><span>IPK</span><b>${F.ipk(st.ipk)}</b></div>
                <div><span>IPS terakhir</span><b>${F.ipk(RK.ips[4])}</b><small>${D.namaPeriode(2024, 5)}</small></div>
                <div><span>SKS lulus</span><b>${st.sksLulus}</b><small>dari 144 SKS</small></div>
                <div>
                    <span>Perlu diulang</span><b>${Object.values(st.best).filter((r) => !D.lulus(r.huruf)).length}</b
                    ><small>nilai D atau E</small>
                </div>
            </div>
            <${Tabs}
                label="Bagian nilai"
                value=${tab}
                onVal=${setTab}
                opsi=${[
                    ['khs', 'KHS per semester'],
                    ['transkrip', 'Transkrip'],
                    ['hitung', 'Cara IPK dihitung'],
                ]}
            />
            <div style=${{ height: '16px' }}></div>
            ${
                tab === 'khs' &&
                html`<div class="card rapat">
                    <div class="saring antara">
                        <${Select}
                            label="Semester"
                            value=${sem}
                            onVal=${setSem}
                            opsi=${[6, 5, 4, 3, 2, 1].map((i) => [String(i), `Semester ${i}, ${D.namaPeriode(2024, i)}`])}
                            c="lebar-s"
                        /><${Btn}
                            ikon="unduh"
                            disabled=${!final.length}
                            onClick=${() => unduh(`khs-semester-${sem}.csv`, csv(rows))}
                            >Unduh KHS<//
                        >
                    </div>
                    <${Tabel}
                        key=${sem}
                        label="Kartu hasil studi"
                        kolom=${kol}
                        data=${rows}
                        kunci=${(r) => r.kode}
                        per=${12}
                        kosong=${html`<${Kosong} ikon="nilai" judul="Belum ada nilai semester ini">Nilai muncul setelah KRS disetujui, perkuliahan selesai, dan prodi mengunci nilai.<//>`}
                    />
                    ${final.length > 0 && html`<div class="hal"><span>${F.des(mutu)} mutu dibagi ${nSks} SKS${final.length < rows.length ? `, ${rows.length - final.length} nilai belum masuk` : ''}</span><b>IPS ${sem === '6' && final.length < rows.length ? 'sementara ' : ''}${F.ipk(ips)}</b></div>`}
                </div>`
            }
            ${
                tab === 'transkrip' &&
                html`<div class="tumpukan">
                    <${Pesan}
                        judul="Transkrip sementara"
                        aksi=${html`<${Btn} kecil ikon="unduh" onClick=${() => unduh('transkrip-sementara.csv', csv(RK.riwayat))}>Unduh transkrip<//>`}
                        >Transkrip akhir terbit setelah yudisium.<//
                    >
                    <div class="grid2">
                        ${[1, 2, 3, 4, 5].map((s) => {
                            const l = RK.riwayat.filter((r) => r.sem === s);
                            return html`<${Card}
                                judul=${`Semester ${s}`}
                                ket=${D.namaPeriode(2024, s)}
                                aksi=${html`<b>IPS ${F.ipk(D.hitungIPS(l))}</b>`}
                                ><ul class="krs-r">
                                    ${l.map(
                                        (r) =>
                                            html`<li>
                                                <span>${r.nama} <span class="redup">${r.sks} SKS</span></span
                                                >${D.lulus(r.huruf) ? html`<b>${r.huruf}</b>` : html`<${Badge} t="awas" ikon="balik">${r.huruf}, ulang<//>`}
                                            </li>`,
                                    )}
                                </ul><//
                            >`;
                        })}
                    </div>
                </div>`
            }
            ${
                tab === 'hitung' &&
                html`<div class="grid2">
                    <${Card} judul="Rumus"
                        ><p>IPK adalah total mutu dibagi total SKS. Mutu didapat dari bobot nilai dikali SKS.</p>
                        <p style=${{ marginTop: '12px' }}>
                            <b
                                >${F.des(Object.values(st.best).reduce((a, r) => a + r.sks * D.BOBOT[r.huruf], 0))} ÷
                                ${st.sksTempuh} = ${F.ipk(st.ipk)}</b
                            >
                        </p>
                        <p class="kecil redup" style=${{ marginTop: '12px' }}>
                            Bila mata kuliah diulang, nilai ${S.kebijakan.ulang === 'terbaik' ? 'terbaik' : 'terakhir'}
                            yang dipakai.
                        </p>
                        <p class="kecil redup" style=${{ marginTop: '12px' }}>
                            Bobot A 4, B 3, C 2, D 1, dan E 0 berlaku nasional. Nilai antara, skor minimal, dan nilai
                            saat mengulang ditetapkan kampus.
                        </p><//
                    ><${Card} judul="Skala nilai"
                        ><table class="tbl tetap">
                            <thead>
                                <tr>
                                    <th>Huruf</th>
                                    <th class="num">Bobot</th>
                                    <th class="num">Skor minimal</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${D.SKALA.map(
                                    ([h, b, m]) =>
                                        html`<tr>
                                            <td><b>${h}</b></td>
                                            <td class="num">${F.des(b)}</td>
                                            <td class="num">${m}</td>
                                        </tr>`,
                                )}
                            </tbody>
                        </table><//
                    >
                </div>`
            }
            ${
                kb &&
                html`<${Dialog}
                    judul=${`Keberatan nilai ${kb.nama}`}
                    onTutup=${() => setKb(null)}
                    kaki=${(t) =>
                        html`<${Btn} onClick=${t}>Batal<//
                            ><${Btn}
                                v="utama"
                                onClick=${() => {
                                    if (al.trim().length < 10)
                                        return setG('Jelaskan bagian yang menurut Anda keliru, minimal 10 karakter.');
                                    const kls = Q.kelas(kb.id);
                                    set((s) => {
                                        s.keberatan.unshift({
                                            id: Date.now(),
                                            kelas: kb.id,
                                            nim: RK.nim,
                                            huruf: kb.huruf,
                                            alasan: al.trim(),
                                            status: 'baru',
                                        });
                                        A.audit(
                                            s,
                                            'Ajukan keberatan nilai',
                                            `${kb.id}, ${RK.nim}`,
                                            'Nilai',
                                            kb.huruf,
                                            'Ditinjau dosen',
                                            'nilai',
                                        );
                                        if (kls.dosen === 'D1')
                                            A.kabar(
                                                s,
                                                'dosen',
                                                'Keberatan nilai baru',
                                                `${kb.id}, ${RK.nama}: ${al.trim()}`,
                                                'kelas',
                                            );
                                    });
                                    setKb(null);
                                    W.toast('Keberatan dikirim ke dosen pengampu');
                                }}
                                >Kirim keberatan<//
                            >`}
                    ><div class="tumpukan">
                        <p>
                            Nilai sekarang <b>${kb.huruf}</b>. ${Q.dosen(Q.kelas(kb.id).dosen).nama} meninjau dulu. Bila
                            ada kekeliruan, dosen mengajukan koreksi ke Biro Akademik.
                        </p>
                        <${Input}
                            area
                            label="Alasan keberatan"
                            value=${al}
                            onVal=${(v) => {
                                setAl(v);
                                setG('');
                            }}
                            galat=${g}
                        /></div
                ><//>`
            }`;
    };

    /* ---------- Status studi dan cuti ---------- */
    const StatusStudi = () => {
        const S = W.S,
            c = Q.cuti(RK),
            st = Q.status(RK),
            log = (S.mhs[RK.nim] || {}).log || [],
            [form, setForm] = useState(false),
            [al, setAl] = useState(''),
            [g, setG] = useState(''),
            buka = S.fase === 'krs' && st === 'Aktif' && c.status !== 'diajukan';
        const kirim = () => {
            if (al.trim().length < 10) return setG('Tulis alasan minimal 10 karakter untuk pertimbangan fakultas.');
            set((s) => {
                s.cuti = [
                    { nim: RK.nim, status: 'diajukan', alasan: al.trim(), ket: '', waktu: A.cap() },
                    ...s.cuti.filter((x) => x.nim !== RK.nim),
                ];
                A.audit(s, 'Ajukan cuti akademik', RK.nim, 'Cuti', c.status || 'Tidak ada', 'Diajukan', 'mhs');
                A.kabar(s, 'fakultas', 'Pengajuan cuti baru', `${RK.nama}, ${RK.nim}.`, 'beranda');
            });
            setForm(false);
            setAl('');
            W.toast('Pengajuan cuti dikirim ke fakultas');
        };
        return html`<div class="grid2">
                <${Card} judul="Status semester ini" aksi=${html`<${UI.MhsBadge} s=${st} />`}
                    ><dl class="dl">
                        <dt>Semester</dt>
                        <dd>${RK.sem}, paling lama ${D.NAS.maksSem}</dd>
                        <dt>UKT semester genap</dt>
                        <dd>${Q.ukt(RK)}</dd>
                        <dt>Semester cuti terpakai</dt>
                        <dd>${st === 'Cuti' ? 1 : 0} dari ${S.kebijakan.cutiMaks}</dd>
                    </dl>
                    ${
                        log.length > 0 &&
                        html`<h3 style=${{ margin: '20px 0 8px' }}>Riwayat status</h3>
                            <ul class="daftar">
                                ${log.map(
                                    (l) =>
                                        html`<li>
                                            <div class="isi">
                                                <b>${l.dari} menjadi ${l.ke}</b
                                                ><small>${l.alasan}. ${F.tgl(l.waktu)}</small>
                                            </div>
                                        </li>`,
                                )}
                            </ul>`
                    }<//
                >
                <${Card} judul="Cuti akademik" ket="Berlaku satu semester dan diputuskan fakultas"
                    >${
                        c.status === 'diajukan'
                            ? html`<${Pesan}
                                  t="info"
                                  judul="Pengajuan menunggu keputusan fakultas"
                                  aksi=${html`<${Btn}
                                      kecil
                                      onClick=${() => {
                                          set((s) => {
                                              s.cuti = s.cuti.filter((x) => x.nim !== RK.nim);
                                              A.audit(
                                                  s,
                                                  'Tarik pengajuan cuti',
                                                  RK.nim,
                                                  'Cuti',
                                                  'Diajukan',
                                                  'Ditarik',
                                                  'mhs',
                                              );
                                          });
                                          W.toast('Pengajuan cuti ditarik');
                                      }}
                                      >Tarik pengajuan<//
                                  >`}
                                  >${c.alasan}<//
                              >`
                            : c.status === 'disetujui' && st === 'Cuti'
                              ? html`<${Pesan} t="sukses" judul="Cuti disetujui untuk semester genap 2026/2027"
                                    >Ajukan aktif kembali dan isi KRS pada semester berikutnya.<//
                                >`
                              : html`${c.status === 'ditolak' && html`<div style=${{ marginBottom: '16px' }}><${Pesan} t="awas" judul="Pengajuan cuti ditolak">${c.ket}<//></div>`}
                                    <p>
                                        Selama cuti Anda tidak mengisi KRS. Bila KRS sudah diajukan, kursinya dilepas
                                        setelah cuti disetujui.
                                    </p>
                                    <div style=${{ marginTop: '16px' }}>
                                        <${Btn} disabled=${!buka} onClick=${() => setForm(true)}>Ajukan cuti<//>
                                    </div>
                                    ${!buka && html`<p class="bantu" style=${{ marginTop: '8px' }}>${st === 'Aktif' ? `Pengajuan hanya dibuka selama periode KRS, sampai ${F.tgl(S.periode.krs[1])}.` : `Status Anda sekarang ${st}.`}</p>`}`
                    }<//
                >
            </div>
            ${
                form &&
                html`<${Dialog}
                    judul="Ajukan cuti akademik"
                    onTutup=${() => setForm(false)}
                    kaki=${(t) => html`<${Btn} onClick=${t}>Batal<//><${Btn} v="utama" onClick=${kirim}>Kirim pengajuan<//>`}
                    ><div class="tumpukan">
                        <p>
                            Cuti berlaku untuk semester genap 2026/2027. Tanpa cuti dan tanpa KRS, status Anda menjadi
                            Nonaktif.
                        </p>
                        <${Input}
                            area
                            label="Alasan cuti"
                            value=${al}
                            onVal=${(v) => {
                                setAl(v);
                                setG('');
                            }}
                            galat=${g}
                        /></div
                ><//>`
            }`;
    };

    /* ---------- Akun: dipakai semua peran ---------- */
    const Akun = ({ keluar, param }) => {
        const S = W.S,
            P = W.PERAN[S.peran],
            mhs = S.peran === 'mhs',
            [tab, setTab] = useState((param && param.tab) || 'profil'),
            [sandi, setSandi] = useState(false),
            [galatF, setGalatF] = useState('');
        const dok = S.dokumen.mhs,
            unggah = (e) => {
                const f = e.target.files[0];
                e.target.value = '';
                if (!f) return;
                if (!/\.(pdf|jpe?g|png)$/i.test(f.name))
                    return setGalatF(`${f.name} tidak bisa diunggah. Gunakan PDF, JPG, atau PNG.`);
                if (f.size > 5e6) return setGalatF(`${f.name} lebih dari 5 MB. Perkecil berkas lalu unggah lagi.`);
                setGalatF('');
                set((s) =>
                    s.dokumen.mhs.unshift([
                        f.name,
                        'Unggahan',
                        F.tgl(Q.hariIni()),
                        Math.max(1, Math.round(f.size / 1024)),
                    ]),
                );
                W.toast(`${f.name} ditambahkan`);
            };
        return html`<${Kepala} judul="Akun" />
            <section class="card baris antara" style=${{ marginBottom: 'var(--sela)' }}>
                <span class="orang"
                    ><${Ava} nama=${P.nama} s=${64} /><span
                        ><b style=${{ fontSize: '1.125rem' }}>${P.nama}</b><small>${P.label}, ${P.unit}</small></span
                    ></span
                ><${Btn} ikon="keluar" onClick=${keluar}>Keluar<//>
            </section>
            <${Tabs}
                label="Bagian akun"
                value=${tab}
                onVal=${setTab}
                opsi=${[
                    ['profil', 'Profil'],
                    ...(mhs
                        ? [
                              ['studi', 'Status studi'],
                              ['dokumen', 'Dokumen'],
                          ]
                        : []),
                    ['notif', 'Notifikasi'],
                    ['keamanan', 'Keamanan'],
                    ['tampilan', 'Tampilan'],
                ]}
            />
            <div style=${{ height: '16px' }}></div>
            ${
                tab === 'profil' &&
                html`<${Card}
                    judul="Data diri"
                    ket=${mhs ? 'Hubungi Operator Program Studi untuk mengubah data yang keliru.' : 'Data dikelola oleh Pusat Sistem Informasi.'}
                    ><dl class="dl">
                        ${
                            mhs
                                ? html`<dt>NIM</dt>
                                      <dd>${RK.nim}</dd>
                                      <dt>Program studi</dt>
                                      <dd>S1 Informatika, Fakultas Teknik</dd>
                                      <dt>Angkatan</dt>
                                      <dd>2024</dd>
                                      <dt>Status</dt>
                                      <dd>${Q.status(RK)}</dd>
                                      <dt>Dosen PA</dt>
                                      <dd>${Q.dosen(Q.pa(RK)).nama}</dd>`
                                : html`<dt>Peran</dt>
                                      <dd>${P.label}</dd>
                                      <dt>Unit</dt>
                                      <dd>${P.unit}</dd>`
                        }
                        <dt>Email kampus</dt>
                        <dd>${P.email}</dd>
                    </dl><//
                >`
            }
            ${tab === 'studi' && html`<${StatusStudi} />`}
            ${
                tab === 'dokumen' &&
                html`<${Card}
                    judul="Dokumen"
                    ket="PDF, JPG, atau PNG, maksimal 5 MB"
                    aksi=${html`<label class="btn b-sekunder" for="unggah-dok"><${Icon} n="unggah" s=${18} />Unggah dokumen<input id="unggah-dok" class="sr" type="file" accept=".pdf,.jpg,.jpeg,.png" onChange=${unggah} /></label>`}
                    >${galatF && html`<${Pesan} t="bahaya" judul=${galatF} />`}
                    <ul class="daftar" style=${{ marginTop: '12px' }}>
                        ${dok.map(
                            (d) =>
                                html`<li>
                                    <span class="ik-b t"><${Icon} n="berkas" /></span>
                                    <div class="isi">
                                        <b style=${{ overflowWrap: 'anywhere' }}>${d[0]}</b
                                        ><small>${d[1]}, ${d[2]}, ${F.ang(d[3])} KB</small>
                                    </div>
                                    <${IBtn}
                                        n="hapus"
                                        label=${`Hapus ${d[0]}`}
                                        onClick=${() => {
                                            const lama = [...S.dokumen.mhs];
                                            set((s) => (s.dokumen.mhs = s.dokumen.mhs.filter((x) => x !== d)));
                                            W.toast(`${d[0]} dihapus`, () => set((s) => (s.dokumen.mhs = lama)));
                                        }}
                                    />
                                </li>`,
                        )}
                    </ul>
                    ${!dok.length && html`<${Kosong} ikon="berkas" judul="Belum ada dokumen">Unggah dokumen yang diminta prodi.<//>`}<//
                >`
            }
            ${
                tab === 'notif' &&
                html`<${Card} judul="Notifikasi email" ket="Notifikasi di dalam aplikasi selalu aktif."
                    >${[
                        ['krs', 'Status KRS', 'Saat KRS diajukan, disetujui, atau dikembalikan'],
                        ['jadwal', 'Perubahan jadwal', 'Saat waktu atau ruang kelas berubah'],
                        ['nilai', 'Nilai', 'Saat nilai atau KHS terbit'],
                        ['pengumuman', 'Pengumuman umum', 'Info kegiatan kampus'],
                    ].map(
                        ([k, t, d]) =>
                            html`<${Saklar}
                                label=${t}
                                bantu=${d}
                                on=${S.prefNotif[k]}
                                onVal=${(v) => set((s) => (s.prefNotif[k] = v))}
                            />`,
                    )}<//
                >`
            }
            ${
                tab === 'keamanan' &&
                html`<div class="grid2">
                    <${Card} judul="Kata sandi"
                        ><p class="redup" style=${{ marginBottom: '16px' }}>
                            Ganti kata sandi bila Anda memakainya di layanan lain.
                        </p>
                        <${Btn} onClick=${() => setSandi(true)}>Ganti kata sandi<//><//
                    ><${Card} judul="Perangkat aktif"
                        ><ul class="daftar">
                            <li>
                                <div class="isi"><b>Perangkat ini</b><small>Sedang dipakai</small></div>
                                <${Badge} t="sukses">Aktif<//>
                            </li>
                        </ul><//
                    >
                </div>`
            }
            ${
                tab === 'tampilan' &&
                html`<${Card} judul="Tema"
                    ><${Tabs}
                        seg
                        label="Tema"
                        value=${S.tema || 'sistem'}
                        onVal=${(v) => set((s) => (s.tema = v === 'sistem' ? null : v))}
                        opsi=${[
                            ['sistem', 'Ikuti perangkat'],
                            ['terang', 'Terang'],
                            ['gelap', 'Gelap'],
                        ]}
                /><//>`
            }
            ${
                sandi &&
                html`<${Dialog} judul="Ganti kata sandi" onTutup=${() => setSandi(false)}
                    ><div class="kotak-f sandi-d">
                        <${UI.SandiBaru}
                            selesai=${() => {
                                setSandi(false);
                                W.toast('Kata sandi diganti');
                            }}
                        /></div
                ><//>`
            }`;
    };
    window.HAL = { mhs: { beranda: Beranda, krs: KRS, jadwal: Jadwal, nilai: Nilai }, umum: { akun: Akun } };
})();
