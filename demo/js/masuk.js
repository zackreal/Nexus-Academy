/* Masuk, verifikasi dua langkah, lupa kata sandi, pemulihan akun. */
(function () {
    const { html, useState, useRef, useEffect, Btn, Input, Icon, Arus, Pesan, useTunda } = UI,
        W = STORE;
    /* Ombak dihitung per bingkai di SVG, jadi tetap bergerak tanpa WebGL. Matahari ikut naik turun. */
    const tinggi = (x, t) => 44 + 13 * Math.sin(x * 0.105 - t * 0.8) + 5 * Math.sin(x * 0.19 + t * 0.55),
        belakang = (x, t) => 46 + 13 * Math.sin(x * 0.085 + 2.1 + t * 0.6);
    const garis = (f, t) => {
        let d = '';
        for (let x = 0; x <= 100; x += 2) d += `${x ? 'L' : 'M'}${x} ${f(x, t).toFixed(2)}`;
        return d;
    };
    const LautGerak = ({ hidup }) => {
        const r = useRef(),
            on = useRef(hidup);
        on.current = hidup;
        useEffect(() => {
            const q = (s) => r.current.querySelector(s),
                [air2, air, dasar, isi, surya] = ['.g-air2', '.g-air', '.g-dasar', '.g-isi', '.kini-t'].map(q);
            let id,
                lalu = 0,
                t = 4;
            const gambar = () => {
                const d = garis(tinggi, t);
                dasar.setAttribute('d', d);
                isi.setAttribute('d', d);
                air.setAttribute('d', d + 'V130H0Z');
                air2.setAttribute('d', garis(belakang, t) + 'V130H0Z');
                surya.style.top = (tinggi(40, t) / 130) * 100 + '%';
            };
            const jalan = (n) => {
                id = requestAnimationFrame(jalan);
                const dt = Math.min(60, n - lalu);
                lalu = n;
                if (!on.current) return;
                t += dt / 1000;
                gambar();
            };
            gambar();
            id = requestAnimationFrame(jalan);
            return () => cancelAnimationFrame(id);
        }, []);
        return html`<div class="laut" ref=${r} aria-hidden="true">
            <div class="garis">
                <${UI.Laut} x=${40}><div class="kini-t" style=${{ left: '40%' }}></div><//>
            </div>
        </div>`;
    };
    /* [peran, ikon, yang bisa dicoba] */
    const COBA = [
        ['mhs', 'krs', 'Susun KRS, lihat jadwal dan nilai'],
        ['dosen', 'kelas', 'Setujui KRS, isi presensi dan nilai'],
        ['operator', 'kurikulum', 'Atur kurikulum, kelas, dan jadwal'],
        ['fakultas', 'org', 'Pantau prodi, ruang, dan laporan'],
        ['akademik', 'periode', 'Kelola periode, kebijakan, dan kelulusan'],
        ['super', 'aman', 'Atur pengguna, izin, dan audit'],
        ['pimpinan', 'laporan', 'Bandingkan kinerja antarfakultas'],
    ];
    const Masuk = ({ kePeran }) => {
        const [langkah, setL] = useState('pilih'),
            [peran, setP] = useState('mhs'),
            [email, setE] = useState(''),
            [sandi, setS] = useState(''),
            [lihat, setV] = useState(false),
            [g, setG] = useState({}),
            [gerak, setGerak] = useState(!UI.kurangiGerak());
        const [kode, setK] = useState(['', '', '', '', '', '']),
            refs = useRef([]),
            judul = useRef();
        const [info, setInfo] = useState('');
        useEffect(() => {
            if (judul.current && langkah !== 'pilih') judul.current.focus();
        }, [langkah]);
        const [kirim, sibuk, galat, setGalat] = useTunda(async (fn) => {
            await W.server(null, 600);
            fn();
        });
        const pindah = (l) => {
            setG({});
            setGalat('');
            setL(l);
        };
        const cekEmail = () =>
            !email.trim()
                ? 'Isi alamat email kampus Anda.'
                : !/^\S+@\S+\.\S+$/.test(email)
                  ? 'Format email belum benar. Contoh: nama@kampus.example.'
                  : '';
        const submitMasuk = (e) => {
            e.preventDefault();
            const x = { email: cekEmail(), sandi: sandi ? '' : 'Isi kata sandi.' };
            setG(x);
            if (x.email || x.sandi) return;
            const p = Object.keys(W.PERAN).find((k) => W.PERAN[k].email === email.trim().toLowerCase());
            if (!p) return setG({ email: 'Akun tidak ditemukan. Pilih salah satu akun contoh di bawah.' });
            kirim(() => {
                setP(p);
                if (W.PERAN[p].mfa && W.S.pengaturan.mfa) pindah('mfa');
                else kePeran(p);
            });
        };
        const isiKode = (i, v) => {
            const d = v.replace(/\D/g, '');
            if (!d && v) return;
            const n = [...kode];
            if (d.length > 1)
                d.slice(0, 6 - i)
                    .split('')
                    .forEach((c, j) => (n[i + j] = c));
            else n[i] = d;
            setK(n);
            const ke = Math.min(5, i + Math.max(1, d.length));
            if (d) refs.current[ke].focus();
        };
        const submitMfa = (e) => {
            e.preventDefault();
            if (kode.join('').length < 6)
                return setG({ kode: 'Kode terdiri dari 6 angka. Lengkapi kotak yang kosong.' });
            kirim(() => kePeran(peran));
        };
        const kembali = html`<${Btn} v="polos" ikon="kiri" onClick=${() => pindah('masuk')}
            >Kembali ke halaman masuk<//
        >`;
        return html`<div class="login">
            <${Arus} hidup=${gerak} mulai=${9} />
            <${LautGerak} hidup=${gerak} />
            <div class="login-k">
                <div class="baris antara">
                    <div class="merek">NEXUS <small>Academic</small></div>
                    <button
                        type="button"
                        class="ibtn b-kaca jeda"
                        onClick=${() => setGerak(!gerak)}
                        aria-label=${gerak ? 'Hentikan gerak latar' : 'Jalankan gerak latar'}
                        title=${gerak ? 'Hentikan gerak latar' : 'Jalankan gerak latar'}
                    >
                        <${Icon} n=${gerak ? 'jeda' : 'putar'} s=${18} />
                    </button>
                </div>
                <div>
                    <h1>Satu semester, satu alur.</h1>
                    <p>
                        Rencana studi, jadwal, presensi, dan nilai ada di tempat yang sama, dari hari pertama KRS sampai
                        KHS terbit.
                    </p>
                </div>
            </div>
            <p class="laut-k hanya-d">
                Semua nama dan angka fiktif.${' '}
                <a href="https://github.com/zackreal/Nexus-Academy">Kode sumber di GitHub</a>
            </p>
            <main class="login-f">
                ${
                    langkah === 'pilih' &&
                    html`<div class="kotak-f pilih-peran" key="pilih">
                        <div>
                            <h2>Coba sebagai</h2>
                            <p>Langsung masuk, tanpa akun dan kata sandi.</p>
                        </div>
                        <ul class="peran">
                            ${COBA.map(
                                ([k, ikon, isi]) =>
                                    html`<li key=${k}>
                                        <button type="button" onClick=${() => kePeran(k)}>
                                            <${Icon} n=${ikon} s=${24} /><span
                                                ><b>${W.PERAN[k].label}</b><small>${isi}</small></span
                                            ><${Icon} n="kanan" s=${18} />
                                        </button>
                                    </li>`,
                            )}
                        </ul>
                        <p class="kaki-demo">
                            Data fiktif, perubahan hanya tersimpan di peramban ini. Demo memuat rancangan lengkap, jadi
                            sebagian halamannya belum ada di aplikasi.${' '}
                            <span class="hanya-hp"
                                ><a href="https://github.com/zackreal/Nexus-Academy">Kode sumber di GitHub</a></span
                            >
                        </p>
                        <${Btn} onClick=${() => pindah('masuk')}>Lihat halaman masuk<//>
                    </div>`
                }
                ${
                    langkah === 'masuk' &&
                    html`<form key="masuk" onSubmit=${submitMasuk} novalidate>
                        <div>
                            <h2 tabindex="-1" ref=${judul}>Masuk ke akun Anda</h2>
                            <p>
                                Contoh halaman masuk. Jangan isi kata sandi sungguhan, pilih saja akun contoh di bawah.
                            </p>
                        </div>
                        <${Input}
                            label="Email kampus"
                            type="email"
                            autocomplete="username"
                            value=${email}
                            onVal=${(v) => {
                                setE(v);
                                setG({});
                            }}
                            galat=${g.email}
                            placeholder="nama@kampus.example"
                        />
                        <div class="sandi">
                            <${Input}
                                label="Kata sandi"
                                type=${lihat ? 'text' : 'password'}
                                autocomplete="current-password"
                                value=${sandi}
                                onVal=${(v) => {
                                    setS(v);
                                    setG({});
                                }}
                                galat=${g.sandi}
                            />${!g.sandi && html`<button type="button" class="ibtn" aria-pressed=${lihat ? 'true' : 'false'} onClick=${() => setV(!lihat)}>${lihat ? 'Sembunyikan' : 'Tampilkan'}</button>`}
                        </div>
                        ${galat && html`<${Pesan} t="bahaya" judul=${galat} />`}
                        <${Btn} v="utama" type="submit" sibuk=${sibuk}>Masuk<//>
                        <div class="baris antara">
                            <${Btn} v="polos" kecil onClick=${() => pindah('lupa')}>Lupa kata sandi<//
                            ><${Btn} v="polos" kecil onClick=${() => pindah('pulih')}>Tidak bisa mengakses akun<//>
                        </div>
                        <div class="akun-c">
                            <p class="kecil"><b>Akun contoh.</b> Pilih satu untuk mengisi formulir.</p>
                            <div>
                                ${Object.entries(W.PERAN).map(
                                    ([k, p]) =>
                                        html`<button
                                            type="button"
                                            class="chip"
                                            aria-pressed=${email === p.email ? 'true' : 'false'}
                                            onClick=${() => {
                                                setE(p.email);
                                                setS('contoh-sandi');
                                                setP(k);
                                                setG({});
                                            }}
                                        >
                                            ${p.label}
                                        </button>`,
                                )}
                            </div>
                        </div>
                        <${Btn} v="polos" ikon="kiri" onClick=${() => pindah('pilih')}>Kembali ke pilihan peran<//>
                    </form>`
                }
                ${
                    langkah === 'mfa' &&
                    html`<form key="mfa" onSubmit=${submitMfa} novalidate>
                        <div>
                            <h2 tabindex="-1" ref=${judul}>Verifikasi dua langkah</h2>
                            <p>Masukkan 6 angka dari aplikasi autentikator untuk ${W.PERAN[peran].email}.</p>
                        </div>
                        <fieldset class="kode">
                            <legend class="sr">Kode verifikasi 6 angka</legend>
                            ${kode.map((c, i) => html`<input ref=${(r) => (refs.current[i] = r)} inputmode="numeric" autocomplete=${i ? 'off' : 'one-time-code'} aria-label=${`Angka ke-${i + 1}`} value=${c} onInput=${(e) => isiKode(i, e.target.value)} onKeyDown=${(e) => e.key === 'Backspace' && !c && i && refs.current[i - 1].focus()} />`)}
                        </fieldset>
                        ${(g.kode || galat) && html`<p class="galat" role="alert"><${Icon} n="awas" s=${14} />${g.kode || galat}</p>`}
                        <p class="bantu">Di demo ini, enam angka apa saja diterima.</p>
                        <${Btn} v="utama" type="submit" sibuk=${sibuk}>Verifikasi dan masuk<//
                        ><${Btn} v="polos" onClick=${() => pindah('pulih')}>Ponsel autentikator hilang<//>${kembali}
                    </form>`
                }
                ${
                    langkah === 'lupa' &&
                    html`<form
                        key="lupa"
                        novalidate
                        onSubmit=${(e) => {
                            e.preventDefault();
                            const x = cekEmail();
                            setG({ email: x });
                            if (!x)
                                kirim(() => {
                                    setInfo(email);
                                    pindah('terkirim');
                                });
                        }}
                    >
                        <div>
                            <h2 tabindex="-1" ref=${judul}>Atur ulang kata sandi</h2>
                            <p>Tautan untuk membuat kata sandi baru dikirim ke email kampus dan berlaku 30 menit.</p>
                        </div>
                        <${Input}
                            label="Email kampus"
                            type="email"
                            value=${email}
                            onVal=${(v) => {
                                setE(v);
                                setG({});
                            }}
                            galat=${g.email}
                        />${galat && html`<${Pesan} t="bahaya" judul=${galat} />`}<${Btn}
                            v="utama"
                            type="submit"
                            sibuk=${sibuk}
                            >Kirim tautan<//
                        >${kembali}
                    </form>`
                }
                ${
                    langkah === 'terkirim' &&
                    html`<div class="kotak-f" key="terkirim">
                        <div>
                            <h2 tabindex="-1" ref=${judul}>Periksa email Anda</h2>
                            <p>Bila ${info} terdaftar, tautan sudah dikirim. Periksa juga folder spam.</p>
                        </div>
                        <${Btn} v="utama" onClick=${() => pindah('baru')}>Buka tautan (simulasi)<//>${kembali}
                    </div>`
                }
                ${
                    langkah === 'baru' &&
                    html`<${SandiBaru}
                        refJ=${judul}
                        selesai=${() => {
                            setS('');
                            pindah('masuk');
                            W.toast('Kata sandi baru tersimpan. Silakan masuk.');
                        }}
                    />`
                }
                ${
                    langkah === 'pulih' &&
                    html`<form
                        key="pulih"
                        novalidate
                        onSubmit=${(e) => {
                            e.preventDefault();
                            const x = cekEmail();
                            setG({ email: x });
                            if (!x) kirim(() => pindah('pulih2'));
                        }}
                    >
                        <div>
                            <h2 tabindex="-1" ref=${judul}>Pulihkan akses akun</h2>
                            <p>
                                Untuk ponsel autentikator yang hilang atau akun yang terkunci. Petugas Pusat Sistem
                                Informasi memeriksa identitas Anda sebelum akses dibuka.
                            </p>
                        </div>
                        <${Input}
                            label="Email kampus"
                            type="email"
                            value=${email}
                            onVal=${setE}
                            galat=${g.email}
                        /><${UI.Select}
                            label="Kendala"
                            value=${info || 'hp'}
                            onVal=${setInfo}
                            opsi=${[
                                ['hp', 'Ponsel autentikator hilang'],
                                ['kunci', 'Akun terkunci'],
                                ['email', 'Email kampus tidak bisa dibuka'],
                            ]}
                        />${galat && html`<${Pesan} t="bahaya" judul=${galat} />`}<${Btn}
                            v="utama"
                            type="submit"
                            sibuk=${sibuk}
                            >Ajukan pemulihan<//
                        >${kembali}
                    </form>`
                }
                ${
                    langkah === 'pulih2' &&
                    html`<div class="kotak-f" key="pulih2">
                        <div>
                            <h2 tabindex="-1" ref=${judul}>Permintaan diterima</h2>
                            <p>
                                Nomor permintaan PA-2027-014. Datang ke Pusat Sistem Informasi dengan kartu identitas,
                                atau tunggu telepon petugas pada jam kerja.
                            </p>
                        </div>
                        ${kembali}
                    </div>`
                }
            </main>
        </div>`;
    };
    const SandiBaru = ({ selesai, refJ }) => {
        const [a, setA] = useState(''),
            [b, setB] = useState(''),
            [g, setG] = useState({});
        const syarat = [
            ['Minimal 12 karakter', a.length >= 12],
            ['Ada huruf dan angka', /[a-z]/i.test(a) && /\d/.test(a)],
        ];
        const [kirim, sibuk, galat] = useTunda(async () => {
            await W.server(null, 600);
            selesai();
        });
        return html`<form
            novalidate
            onSubmit=${(e) => {
                e.preventDefault();
                const x = {
                    a: syarat.every((s) => s[1]) ? '' : 'Kata sandi belum memenuhi syarat di bawah.',
                    b: a === b ? '' : 'Kedua kata sandi belum sama.',
                };
                setG(x);
                if (!x.a && !x.b) kirim();
            }}
        >
            <div><h2 tabindex="-1" ref=${refJ}>Buat kata sandi baru</h2></div>
            <${Input}
                label="Kata sandi baru"
                type="password"
                autocomplete="new-password"
                value=${a}
                onVal=${setA}
                galat=${g.a}
            />
            <ul class="cek-l">
                ${syarat.map(([t, ok]) => html`<li class=${ok ? '' : 'no'}><${Icon} n=${ok ? 'cek' : 'kurang'} s=${18} />${t}<span class="sr">${ok ? 'terpenuhi' : 'belum terpenuhi'}</span></li>`)}
            </ul>
            <${Input}
                label="Ulangi kata sandi"
                type="password"
                autocomplete="new-password"
                value=${b}
                onVal=${setB}
                galat=${g.b}
            />${galat && html`<${Pesan} t="bahaya" judul=${galat} />`}<${Btn} v="utama" type="submit" sibuk=${sibuk}
                >Simpan kata sandi<//
            >
        </form>`;
    };
    UI.Masuk = Masuk;
    UI.SandiBaru = SandiBaru;
})();
