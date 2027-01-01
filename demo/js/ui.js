/* Komponen dasar. Preact + htm, tanpa langkah build. */
(function () {
    const { h, html, Component, useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect } = window.htmPreact;
    const W = window.STORE,
        { F } = W;
    const cx = (...a) => a.filter(Boolean).join(' ');
    const kurangiGerak = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- Ikon dua nada milik NEXUS (kotak 20) ---------- */
    const I = {
        beranda: ['M3 9.5 10 3l7 6.5V16a1 1 0 0 1-1 1h-3.5v-5h-5v5H4a1 1 0 0 1-1-1z', 'M3 9.5 10 3l7 6.5'],
        krs: ['M4 3h9l3 3v11H4z', 'M7 8h4M7 11.5l1.6 1.6 3.4-3.6'],
        jadwal: ['M3 5h14v12H3z', 'M3 8.5h14M7 3v3M13 3v3'],
        nilai: ['M3 17V12h3.5v5zM8.2 17V8h3.6v9zM13.5 17V4H17v13z', ''],
        akun: ['M10 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3.5 17.5c.6-3.6 3-5.5 6.5-5.5s5.9 1.9 6.5 5.5z', ''],
        kelas: ['M3 4h14v9H3z', 'M10 13v4M6.5 17h7M6.5 7.5h5'],
        setuju: ['M10 2.5l6.5 2.4v4.6c0 4-2.7 6.7-6.5 8-3.8-1.3-6.5-4-6.5-8V4.900z', 'M7 10l2.200 2.200L13.200 8'],
        mhs: [
            'M7.500 9.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 16.500c.5-3.200 2.500-4.800 5.500-4.800s5 1.600 5.500 4.800z',
            'M13 4a2.800 2.800 0 0 1 0 5.300M14.800 12c1.900.600 2.900 2.100 3.200 4.500',
        ],
        dosen: ['M10 3 1.500 7 10 11l8.500-4z', 'M5 9v4.500c1.400 1.300 3 2 5 2s3.600-.700 5-2V9M18.500 7v5'],
        kurikulum: ['M2.500 3h5v4h-5zM12.500 3h5v4h-5zM7.500 13h5v4h-5z', 'M5 7c0 4 5 2 5 6M15 7c0 4-5 2-5 6'],
        periode: ['M10 17.500a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15z', 'M10 6v4.200l3 1.800'],
        laporan: ['M3 3h14v14H3z', 'M6 13l3-3.500 2.500 2L14.500 7'],
        audit: ['M4 3h12v14H4z', 'M7 7h6M7 10h6M7 13h3'],
        aman: ['M4.500 9h11v8h-11z', 'M7 9V6.500a3 3 0 0 1 6 0V9M10 12v2'],
        org: ['M7.500 3h5v4h-5zM2.500 13h5v4h-5zM12.500 13h5v4h-5z', 'M10 7v3M5 13v-3h10v3'],
        migrasi: ['M3 4h5v12H3zM12 4h5v12h-5z', 'M8 10h4M10.500 8.500 12 10l-1.500 1.500'],
        atur: [
            'M7 7.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM13 16.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
            'M9 5.500h8M3 5.500h2M3 14.500h8M15 14.500h2',
        ],
        lonceng: ['M5 14V9a5 5 0 0 1 10 0v5l1.500 1.500h-13z', 'M8.500 17.500h3'],
        cari: ['', 'M9 14.500a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11zM13 13l4 4'],
        menu: ['', 'M3 5.500h14M3 10h14M3 14.500h9'],
        tutup: ['', 'M5 5l10 10M15 5L5 15'],
        cek: ['', 'M4 10.500l4 4 8-9'],
        plus: ['', 'M10 4v12M4 10h12'],
        kurang: ['', 'M4 10h12'],
        kanan: ['', 'M8 4.500 13.500 10 8 15.500'],
        kiri: ['', 'M12 4.500 6.500 10 12 15.500'],
        bawah: ['', 'M4.500 8 10 13.500 15.500 8'],
        awas: ['M10 3 1.800 17h16.400z', 'M10 8v4M10 14.300v.200'],
        info: ['M10 17.500a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15z', 'M10 9v4.500M10 6.300v.200'],
        jam: ['M10 17.500a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15z', 'M10 6v4.200l3 1.800'],
        balik: ['', 'M7 4 3 8l4 4M3 8h8.500a4.500 4.500 0 0 1 0 9H8'],
        unduh: ['M3 13h14v4H3z', 'M10 3v8M6.500 8 10 11.500 13.500 8'],
        unggah: ['M3 13h14v4H3z', 'M10 11V3M6.500 6 10 2.800 13.500 6'],
        terang: [
            'M10 13.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
            'M10 2v1.500M10 16.500V18M2 10h1.500M16.500 10H18M4.300 4.300l1.100 1.100M14.600 14.600l1.100 1.100M15.700 4.300l-1.100 1.100M5.400 14.600l-1.100 1.100',
        ],
        gelap: ['M16.500 12A7 7 0 0 1 8 3.500a7 7 0 1 0 8.500 8.500z', ''],
        keluar: ['M3 3h8v14H3z', 'M8 10h9M14 7l3 3-3 3'],
        hapus: ['M5 6h10l-.800 11H5.800z', 'M3.500 6h13M8 6V3.500h4V6'],
        ubah: ['', 'M4 16l.8-3.800L13 4l3 3-8.200 8.200zM11 6l3 3'],
        simulasi: ['M8 3h4v5l4.500 7.500a1 1 0 0 1-.900 1.500H4.400a1 1 0 0 1-.900-1.500L8 8z', 'M7 3h6M6 12.500h8'],
        jeda: ['', 'M7 4.500v11M13 4.500v11'],
        putar: ['M6 4l10 6-10 6z', ''],
        ruang: [
            'M10 17.500s5.500-5 5.500-9a5.500 5.500 0 0 0-11 0c0 4 5.500 9 5.500 9z',
            'M10 10.200a1.800 1.800 0 1 0 0-3.600 1.800 1.800 0 0 0 0 3.600z',
        ],
        berkas: ['M5 2.500h7l3.500 3.500v11.500H5z', 'M12 2.500V6h3.500'],
        saring: ['', 'M3 5h14M5.500 10h9M8 15h4'],
        tukar: ['', 'M4 7h11M12 4l3 3-3 3M16 13H5M8 10l-3 3 3 3'],
    };
    const Icon = ({ n, s = 20, c }) =>
        html`<svg class=${cx('ic', c)} width=${s} height=${s} viewBox="0 0 20 20" fill="none" aria-hidden="true">
            ${I[n][0] && html`<path d=${I[n][0]} class="ic-a" />`}${I[n][1] && html`<path d=${I[n][1]} class="ic-b" />`}
        </svg>`;

    /* ---------- Tombol, badge, isian ---------- */
    const Btn = ({ v = 'sekunder', ikon, sibuk, children, kecil, c, type = 'button', ...p }) =>
        html`<button
            type=${type}
            class=${cx('btn', 'b-' + v, kecil && 'b-kecil', c)}
            aria-busy=${sibuk ? 'true' : undefined}
            disabled=${p.disabled || sibuk}
            ...${p}
        >
            ${sibuk ? html`<span class="putar" aria-hidden="true"></span>` : ikon && html`<${Icon} n=${ikon} s=${18} />`}<span
                >${children}</span
            >
        </button>`;
    const IBtn = ({ n, label, c, ...p }) =>
        html`<button type="button" class=${cx('ibtn', c)} aria-label=${label} title=${label} ...${p}>
            <${Icon} n=${n} />
        </button>`;
    const NADA = { sukses: 'cek', awas: 'awas', bahaya: 'tutup', info: 'info', netral: 'kurang', jam: 'jam' };
    const Badge = ({ t = 'netral', ikon, children }) =>
        html`<span class=${'badge t-' + (t === 'jam' ? 'info' : t)}
            ><${Icon} n=${ikon || NADA[t]} s=${14} />${children}</span
        >`;
    const KRS_ST = {
        draf: ['netral', 'Draf', 'ubah'],
        diajukan: ['info', 'Menunggu Dosen PA', 'jam'],
        disetujui: ['sukses', 'Disetujui', 'cek'],
        dikembalikan: ['awas', 'Dikembalikan', 'balik'],
        belum: ['netral', 'Belum mengisi', 'kurang'],
        tidak: ['netral', 'Tidak aktif', 'kurang'],
    };
    const KrsBadge = ({ s }) => html`<${Badge} t=${KRS_ST[s][0]} ikon=${KRS_ST[s][2]}>${KRS_ST[s][1]}<//>`;
    const MHS_ST = {
        Aktif: 'sukses',
        Cuti: 'awas',
        Nonaktif: 'bahaya',
        Lulus: 'info',
        'Mengundurkan diri': 'netral',
        Dikeluarkan: 'bahaya',
        Mutasi: 'netral',
        Wafat: 'netral',
    };
    const MhsBadge = ({ s }) => html`<${Badge} t=${MHS_ST[s]}>${s}<//>`;
    const NIL_ST = {
        belum: ['netral', 'Belum dikirim', 'ubah'],
        dikirim: ['info', 'Menunggu pemeriksaan', 'jam'],
        terkunci: ['sukses', 'Terkunci', 'aman'],
    };
    const NilaiBadge = ({ s = 'belum' }) => html`<${Badge} t=${NIL_ST[s][0]} ikon=${NIL_ST[s][2]}>${NIL_ST[s][1]}<//>`;

    let uid = 0;
    const useId = (p) => useMemo(() => p || 'f' + ++uid, []);
    const Field = ({ id, label, bantu, galat, children, c }) =>
        html`<div class=${cx('field', c)}>
            <label for=${id}>${label}</label
            >${children}${galat ? html`<p class="galat" id=${id + '-e'} role="alert"><${Icon} n="awas" s=${14} />${galat}</p>` : bantu && html`<p class="bantu" id=${id + '-e'}>${bantu}</p>`}
        </div>`;
    const Input = ({ label, bantu, galat, id, c, area, onVal, onInput, ...p }) => {
        const i = useId(id);
        return html`<${Field} id=${i} label=${label} bantu=${bantu} galat=${galat} c=${c}
            >${h(area ? 'textarea' : 'input', {
                id: i,
                'aria-invalid': galat ? 'true' : undefined,
                'aria-describedby': bantu || galat ? i + '-e' : undefined,
                onInput: (e) => {
                    if (onInput) onInput(e);
                    if (onVal) onVal(e.target.value);
                },
                ...p,
            })}<//
        >`;
    };
    const Select = ({ label, bantu, galat, id, c, opsi, value, onVal, ...p }) => {
        const i = useId(id);
        return html`<${Field} id=${i} label=${label} bantu=${bantu} galat=${galat} c=${c}
            ><span class="sel"
                ><select
                    id=${i}
                    value=${value}
                    onChange=${(e) => onVal(e.target.value)}
                    aria-describedby=${bantu || galat ? i + '-e' : undefined}
                    ...${p}
                >
                    ${opsi.map((o) => {
                        const [v, t] = Array.isArray(o) ? o : [o, o];
                        return html`<option value=${v} selected=${String(v) === String(value)}>${t}</option>`;
                    })}</select
                ><${Icon} n="bawah" s=${16} /></span
        ><//>`;
    };
    const Cari = ({ value, onVal, label = 'Cari', ph, id }) => {
        const i = useId(id);
        return html`<div class="cari">
            <label class="sr" for=${i}>${label}</label><${Icon} n="cari" s=${18} /><input
                id=${i}
                type="search"
                value=${value}
                placeholder=${ph}
                onInput=${(e) => onVal(e.target.value)}
            />${value && html`<${IBtn} n="tutup" label="Hapus pencarian" onClick=${() => onVal('')} />`}
        </div>`;
    };
    const Saklar = ({ label, bantu, on, onVal, disabled }) => {
        const i = useId();
        return html`<div class="saklar">
            <div><span id=${i}>${label}</span>${bantu && html`<p class="bantu">${bantu}</p>`}</div>
            <button
                type="button"
                role="switch"
                aria-checked=${on ? 'true' : 'false'}
                aria-labelledby=${i}
                disabled=${disabled}
                onClick=${() => onVal(!on)}
            >
                <i></i>
            </button>
        </div>`;
    };

    /* Tab dengan penanda yang bergeser. Dipakai juga sebagai pilihan segmen. */
    const Tabs = ({ opsi, value, onVal, label, seg }) => {
        const r = useRef(),
            [k, setK] = useState(null);
        useLayoutEffect(() => {
            const ukur = () => {
                const b = r.current && r.current.querySelector('[aria-selected=true]');
                if (b) setK({ x: b.offsetLeft, w: b.offsetWidth });
            };
            ukur();
            const o = new ResizeObserver(ukur);
            o.observe(r.current);
            return () => o.disconnect();
        }, [value, opsi.length]);
        const key = (e) => {
            const i = opsi.findIndex((o) => o[0] === value),
                d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (!d) return;
            e.preventDefault();
            const n = opsi[(i + d + opsi.length) % opsi.length][0];
            onVal(n);
            requestAnimationFrame(() => {
                const b = r.current.querySelector('[aria-selected=true]');
                if (b) b.focus();
            });
        };
        return html`<div class=${cx('tabs', seg && 'seg')} role="tablist" aria-label=${label} ref=${r} onKeyDown=${key}>
            ${k && html`<i class="tab-ind" style=${{ transform: `translateX(${k.x}px)`, width: k.w + 'px' }}></i>`}${opsi.map(([v, t, n]) => html`<button type="button" role="tab" aria-selected=${v === value ? 'true' : 'false'} tabindex=${v === value ? 0 : -1} onClick=${() => onVal(v)}>${t}${n != null && html`<b class="hit">${n}</b>`}</button>`)}
        </div>`;
    };

    /* ---------- Dialog bawaan peramban: fokus terkunci, Esc menutup ---------- */
    const Dialog = ({ judul, onTutup, children, kaki, jenis = 'modal', lebar }) => {
        const r = useRef(),
            i = useId(),
            asal = useRef(document.activeElement);
        useLayoutEffect(() => {
            const d = r.current;
            if (!d.open) d.showModal();
            return () => {
                if (d.open) d.close();
                const a = asal.current;
                if (a && a.isConnected) a.focus();
            };
        }, []);
        const tutup = () => {
            const d = r.current;
            if (kurangiGerak()) return onTutup();
            d.classList.add('pergi');
            setTimeout(() => onTutup(), 170);
        };
        return html`<dialog
            ref=${r}
            class=${'dlg ' + jenis}
            style=${lebar && { '--lebar': lebar + 'px' }}
            aria-labelledby=${i}
            onCancel=${(e) => {
                e.preventDefault();
                tutup();
            }}
            onMouseDown=${(e) => e.target === r.current && tutup()}
        >
            <div class="dlg-in">
                <header>
                    <h2 id=${i}>${judul}</h2>
                    <${IBtn} n="tutup" label="Tutup" onClick=${tutup} />
                </header>
                <div class="dlg-isi">${typeof children === 'function' ? children(tutup) : children}</div>
                ${kaki && html`<footer>${typeof kaki === 'function' ? kaki(tutup) : kaki}</footer>`}
            </div>
        </dialog>`;
    };

    const Toasts = () =>
        html`<div class="toasts" role="status" aria-live="polite">
            ${W.T.list.map(
                (t) =>
                    html`<div class="toast" key=${t.id}>
                        <${Icon} n="cek" s=${18} /><span>${t.teks}</span>${
                            t.urung &&
                            html`<button
                                type="button"
                                onClick=${() => {
                                    t.urung();
                                    W.tutupToast(t.id);
                                }}
                            >
                                Urungkan
                            </button>`
                        }<button type="button" class="x" aria-label="Tutup pesan" onClick=${() => W.tutupToast(t.id)}>
                            <${Icon} n="tutup" s=${16} />
                        </button>
                    </div>`,
            )}
        </div>`;
    const Pesan = ({ t = 'info', judul, children, aksi }) =>
        html`<div class=${'pesan t-' + t} role=${t === 'bahaya' ? 'alert' : undefined}>
            <${Icon} n=${NADA[t]} />
            <div><strong>${judul}</strong>${children && html`<div class="pesan-isi">${children}</div>`}</div>
            ${aksi && html`<div class="pesan-aksi">${aksi}</div>`}
        </div>`;
    const Kosong = ({ ikon = 'cari', judul, children, aksi }) =>
        html`<div class="kosong">
            <span class="kosong-ik"><${Icon} n=${ikon} s=${28} /></span
            ><strong>${judul}</strong>${children && html`<p>${children}</p>`}${aksi}
        </div>`;
    const Card = ({ judul, aksi, children, c, ket, rapat }) =>
        html`<section class=${cx('card', rapat && 'rapat', c)}>
            ${
                judul &&
                html`<header class="card-h">
                    <div>
                        <h2>${judul}</h2>
                        ${ket && html`<p>${ket}</p>`}
                    </div>
                    ${aksi}
                </header>`
            }${children}
        </section>`;
    const Kepala = ({ judul, ket, aksi }) =>
        html`<header class="kepala">
            <div>
                <h1 tabindex="-1">${judul}</h1>
                ${ket && html`<p>${ket}</p>`}
            </div>
            ${aksi && html`<div class="kepala-a">${aksi}</div>`}
        </header>`;
    const Ava = ({ nama, s = 36 }) =>
        html`<span
            class=${'ava a' + (window.DATA.hash(nama) % 4)}
            style=${{ width: s + 'px', height: s + 'px', fontSize: s * 0.36 + 'px' }}
            aria-hidden="true"
            >${F.inisial(nama)}</span
        >`;
    const Orang = ({ nama, sub, s }) =>
        html`<span class="orang"
            ><${Ava} nama=${nama} s=${s} /><span><b>${nama}</b>${sub && html`<small>${sub}</small>`}</span></span
        >`;
    const Meter = ({ v, max, label, t, batas }) => {
        const p = Math.min(100, (v / max) * 100);
        return html`<div
            class=${cx('meter', t && 'm-' + t)}
            role="meter"
            aria-valuenow=${v}
            aria-valuemin="0"
            aria-valuemax=${max}
            aria-label=${label}
        >
            <i style=${{ transform: `scaleX(${p / 100})` }}></i
            >${batas && html`<em style=${{ left: (batas / max) * 100 + '%' }}></em>`}
        </div>`;
    };

    /* ---------- Tabel: di HP menjadi daftar kartu ---------- */
    const Tabel = ({
        kolom,
        data,
        per = 10,
        urut: u0,
        kunci = (r) => r.id,
        onBaris,
        kosong,
        label,
        pilih,
        onPilih,
    }) => {
        const [urut, setU] = useState(u0 || null),
            [hal, setH] = useState(0);
        useEffect(() => setH(0), [data.length]);
        const rows = useMemo(() => {
            if (!urut) return data;
            const k = kolom.find((c) => c.k === urut[0]);
            const f = k.nilai || ((r) => r[k.k]);
            return [...data].sort((a, b) => {
                const x = f(a),
                    y = f(b);
                return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'id')) * urut[1];
            });
        }, [data, urut]);
        const n = Math.max(1, Math.ceil(rows.length / per)),
            h0 = Math.min(hal, n - 1),
            tampil = rows.slice(h0 * per, h0 * per + per);
        const semua = pilih && tampil.length > 0 && tampil.every((r) => pilih.has(kunci(r)));
        if (!data.length) return kosong || html`<${Kosong} judul="Belum ada data" />`;
        return html`<div class="tbl-w">
            <div class="tbl-s" tabindex="0" role="region" aria-label=${label}>
                <table class="tbl">
                    <thead>
                        <tr>
                            ${
                                pilih &&
                                html`<th class="c-cek">
                                    <label class="sentuh"
                                        ><input
                                            type="checkbox"
                                            aria-label="Pilih semua di halaman ini"
                                            checked=${semua}
                                            onChange=${() => {
                                                const s = new Set(pilih);
                                                tampil.forEach((r) => (semua ? s.delete(kunci(r)) : s.add(kunci(r))));
                                                onPilih(s);
                                            }}
                                    /></label>
                                </th>`
                            }
                            ${kolom.map((c) => html`<th class=${cx(c.num && 'num')} aria-sort=${urut && urut[0] === c.k ? (urut[1] > 0 ? 'ascending' : 'descending') : undefined} style=${c.w && { width: c.w }}>${c.urut === false ? c.t || html`<span class="sr">Aksi</span>` : html`<button type="button" onClick=${() => setU([c.k, urut && urut[0] === c.k ? -urut[1] : 1])}>${c.t}<i class=${cx('panah', urut && urut[0] === c.k && (urut[1] > 0 ? 'naik' : 'turun'))}></i></button>`}</th>`)}
                        </tr>
                    </thead>
                    <tbody>
                        ${tampil.map(
                            (r) =>
                                html`<tr
                                    key=${kunci(r)}
                                    class=${cx(onBaris && 'klik', pilih && pilih.has(kunci(r)) && 'pilih')}
                                    onClick=${onBaris && ((e) => !e.target.closest('button,a,input,select') && onBaris(r))}
                                >
                                    ${
                                        pilih &&
                                        html`<td class="c-cek">
                                            <label class="sentuh"
                                                ><input
                                                    type="checkbox"
                                                    aria-label=${'Pilih ' + (r.nama || kunci(r))}
                                                    checked=${pilih.has(kunci(r))}
                                                    onChange=${() => {
                                                        const s = new Set(pilih);
                                                        if (s.has(kunci(r))) s.delete(kunci(r));
                                                        else s.add(kunci(r));
                                                        onPilih(s);
                                                    }}
                                            /></label>
                                        </td>`
                                    }
                                    ${kolom.map((c, i) => html`<td data-l=${c.t || ''} class=${cx(c.num && 'num', i === 0 && 'utama', c.c)}>${i === 0 && onBaris ? html`<button type="button" class="tautan-baris" onClick=${() => onBaris(r)}>${c.r ? c.r(r) : r[c.k]}</button>` : c.r ? c.r(r) : r[c.k]}</td>`)}
                                </tr>`,
                        )}
                    </tbody>
                </table>
            </div>
            ${
                rows.length > per &&
                html`<nav class="hal" aria-label="Halaman">
                    <span
                        >${F.ang(h0 * per + 1)}–${F.ang(Math.min(rows.length, (h0 + 1) * per))} dari
                        ${F.ang(rows.length)}</span
                    >
                    <div>
                        <${IBtn}
                            n="kiri"
                            label="Halaman sebelumnya"
                            disabled=${h0 === 0}
                            onClick=${() => setH(h0 - 1)}
                        /><b>${h0 + 1} / ${n}</b
                        ><${IBtn}
                            n="kanan"
                            label="Halaman berikutnya"
                            disabled=${h0 >= n - 1}
                            onClick=${() => setH(h0 + 1)}
                        />
                    </div>
                </nav>`
            }
        </div>`;
    };

    /* ---------- Grafik ---------- */
    const useLebar = () => {
        const r = useRef(),
            [w, setW] = useState(0);
        useLayoutEffect(() => {
            const o = new ResizeObserver((e) => setW(Math.round(e[0].contentRect.width)));
            o.observe(r.current);
            setW(Math.round(r.current.clientWidth));
            return () => o.disconnect();
        }, []);
        return [r, w];
    };
    /* Kurva kubik monoton: halus tetapi tidak pernah melewati nilai data */
    const kurva = (P) => {
        const n = P.length;
        if (n < 3) return P.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join('');
        const d = P.slice(1).map((p, i) => (p[1] - P[i][1]) / (p[0] - P[i][0])),
            m = P.map((_, i) =>
                i === 0
                    ? d[0]
                    : i === n - 1
                      ? d[n - 2]
                      : d[i - 1] * d[i] <= 0
                        ? 0
                        : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]),
            );
        return (
            `M${P[0][0]},${P[0][1]}` +
            P.slice(1)
                .map((p, i) => {
                    const h = (p[0] - P[i][0]) / 3;
                    return `C${P[i][0] + h},${P[i][1] + m[i] * h} ${p[0] - h},${p[1] - m[i + 1] * h} ${p[0]},${p[1]}`;
                })
                .join('')
        );
    };
    const Garis = ({ seri, label, min, max, t = 200, fmt = F.ipk, langkah, acuan, pendek = (x) => x }) => {
        const [r, w] = useLebar(),
            [hv, setHv] = useState(null);
        const L = 40,
            R = 16,
            T = 14,
            B = 26,
            n = label.length,
            X = (i) => L + (n === 1 ? 0 : (i * (w - L - R)) / (n - 1)),
            Y = (v) => T + (1 - (v - min) / (max - min)) * (t - T - B);
        const tik = [];
        for (let v = min; v <= max + 1e-9; v += langkah) tik.push(v);
        const tiap = Math.max(1, Math.ceil((n * 64) / Math.max(1, w - L)));
        const gerak = (e) => {
            const b = e.currentTarget.getBoundingClientRect();
            setHv(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left - L) / (w - L - R)) * (n - 1)))));
        };
        return html`<div class="grafik" ref=${r}>
            ${seri.length > 1 && html`<div class="legenda">${seri.map((s) => html`<span><i style=${{ background: s.warna }}></i>${s.nama}</span>`)}</div>`}
            <div class="g-kotak" style=${{ height: t + 'px' }}>
                ${
                    w > 0 &&
                    html`<svg
                        width=${w}
                        height=${t}
                        role="img"
                        tabindex="0"
                        aria-label=${seri.map((s) => s.nama + ': ' + s.data.map((v, i) => label[i] + ' ' + fmt(v)).join(', ')).join('. ')}
                        onPointerMove=${gerak}
                        onPointerLeave=${() => setHv(null)}
                        onBlur=${() => setHv(null)}
                        onKeyDown=${(e) => {
                            const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
                            if (d) {
                                e.preventDefault();
                                setHv(Math.max(0, Math.min(n - 1, (hv == null ? n : hv) + d)));
                            }
                        }}
                    >
                        <defs>
                            <linearGradient id="isi-g" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0" stop-color="var(--g1)" stop-opacity=".28" />
                                <stop offset="1" stop-color="var(--g1)" stop-opacity="0" />
                            </linearGradient>
                        </defs>
                        ${tik.map((v) => html`<g><line class="grid" x1=${L} x2=${w - R} y1=${Y(v)} y2=${Y(v)} /><text class="ax" x=${L - 8} y=${Y(v) + 4} text-anchor="end">${fmt(v)}</text></g>`)}
                        ${label.map((l, i) => (n - 1 - i) % tiap === 0 && html`<text class="ax" x=${X(i)} y=${t - 6} text-anchor=${i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle'}>${pendek(l)}</text>`)}
                        ${acuan && html`<g><line class="acuan" x1=${L} x2=${w - R} y1=${Y(acuan[0])} y2=${Y(acuan[0])} /><text class="ax" x=${L + 4} y=${Y(acuan[0]) - 6}>${acuan[1]}</text></g>`}
                        ${hv != null && html`<line class="silang" x1=${X(hv)} x2=${X(hv)} y1=${T} y2=${t - B} />`}
                        ${seri.map((s) => {
                            const p = kurva(s.data.map((v, i) => [X(i), Y(v)]));
                            return html`<g
                                >${seri.length === 1 && html`<path d=${`${p}L${X(n - 1)},${Y(min)}L${X(0)},${Y(min)}Z`} fill="url(#isi-g)" />`}<path
                                    d=${p}
                                    fill="none"
                                    stroke=${s.warna}
                                    stroke-width="3"
                                    stroke-linejoin="round"
                                    stroke-linecap="round"
                                />${s.data.map((v, i) => (i === n - 1 || i === hv) && html`<circle cx=${X(i)} cy=${Y(v)} r="6" fill=${s.warna} class="cincin" />`)}</g
                            >`;
                        })}
                        ${seri.length === 1 && hv == null && html`<text class="nilai-ujung" x=${X(n - 1)} y=${Y(seri[0].data[n - 1]) - 12} text-anchor="end">${fmt(seri[0].data[n - 1])}</text>`}
                    </svg>`
                }
                ${hv != null && html`<div class="tip" style=${{ left: Math.min(Math.max(X(hv), 80), w - 90) + 'px' }}><small>${label[hv]}</small>${seri.map((s) => html`<span><i style=${{ background: s.warna }}></i>${seri.length > 1 && s.nama + ' '}<b>${fmt(s.data[hv])}</b></span>`)}</div>`}
            </div>
        </div>`;
    };
    /* Batang mendatar: nilai di ujung, tip berisi rincian */
    const Batang = ({ data, max, fmt = F.ang, warna = 'var(--g1)', onKlik }) => {
        const m = max || Math.max(...data.map((d) => d.v));
        return html`<div class="batang">
            ${data.map((d) => {
                const isi = html`<span class="bt-l">${d.t}</span
                    ><span class="bt-j"
                        ><i style=${{ width: (d.v / m) * 100 + '%', background: d.w || warna }}></i></span
                    ><b>${fmt(d.v)}</b>`;
                return onKlik
                    ? html`<button type="button" class="bt" title=${d.ket} onClick=${() => onKlik(d)}>${isi}</button>`
                    : html`<div class="bt" title=${d.ket}>${isi}</div>`;
            })}
        </div>`;
    };
    const Kolom = ({ data, t = 160, fmt = F.ang, label, satuan = '' }) => {
        const m = Math.max(...data.map((d) => d.v), 1);
        return html`<div
            class="kolom"
            role="img"
            aria-label=${label + ': ' + data.map((d) => d.t + ' ' + fmt(d.v)).join(', ')}
            style=${{ '--t': t + 'px' }}
        >
            ${data.map((d) => html`<div class="kl" title=${`${d.t}: ${fmt(d.v)} ${satuan}`}><b>${fmt(d.v)}</b><i style=${{ height: (d.v / m) * 100 + '%', background: d.w || 'var(--g1)' }}></i><span>${d.t}</span></div>`)}
        </div>`;
    };
    const Tumpuk = ({ data, label }) => {
        const tot = data.reduce((a, d) => a + d.v, 0) || 1;
        return html`<div>
            <div class="tumpuk" role="img" aria-label=${label + ': ' + data.map((d) => `${d.t} ${d.v}`).join(', ')}>
                ${data.filter((d) => d.v).map((d) => html`<i title=${`${d.t}: ${F.ang(d.v)} (${F.pct((d.v / tot) * 100)})`} style=${{ flexGrow: d.v, background: d.w }}></i>`)}
            </div>
            <ul class="tumpuk-l">
                ${data.map((d) => html`<li><i style=${{ background: d.w }}></i>${d.t}<b>${F.ang(d.v)}</b></li>`)}
            </ul>
        </div>`;
    };
    const Cincin = ({ v, max, label, children }) =>
        html`<div class="cincin-s" role="img" aria-label=${label}>
            <svg viewBox="0 0 168 168" aria-hidden="true">
                <circle cx="84" cy="84" r="74" stroke="var(--redup)" />
                <circle
                    cx="84"
                    cy="84"
                    r="74"
                    stroke="var(--g1)"
                    pathLength="100"
                    stroke-dasharray=${`${(v / max) * 100} 100`}
                />
            </svg>
            <div>${children}</div>
        </div>`;
    const Spark = ({ data, w = 88, t = 28 }) => {
        const a = Math.min(...data),
            b = Math.max(...data),
            X = (i) => 3 + (i * (w - 8)) / (data.length - 1),
            Y = (v) => 4 + (1 - (v - a) / (b - a || 1)) * (t - 8);
        return html`<svg width=${w} height=${t} aria-hidden="true">
            <path
                d=${kurva(data.map((v, i) => [X(i), Y(v)]))}
                fill="none"
                stroke="var(--g0)"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
            />
            <circle cx=${X(data.length - 1)} cy=${Y(data[data.length - 1])} r="3.500" fill="var(--g1)" />
        </svg>`;
    };

    /* ---------- Jadwal mingguan ---------- */
    const warnaMK = (kode) => 'mk' + ((window.DATA.KUR.findIndex((c) => c.kode === kode) * 3) % 4);
    const Minggu = ({
        kelas,
        bayang,
        onKlik,
        mulai = 420,
        akhir = 1110,
        px = 0.92,
        mini,
        hariAktif,
        sub,
        onJatuh,
        tandai,
    }) => {
        const jam = [];
        for (let m = Math.ceil(mulai / 60) * 60; m <= akhir; m += 60) jam.push(m);
        const H = (akhir - mulai) * px,
            [atas, setAtas] = useState(null),
            geser = useRef(null);
        /* Bagi kolom bila beberapa kelas berada di waktu yang sama */
        const susun = (list) => {
            const out = [];
            let grup = [],
                akhirG = -1;
            const tutup = () => {
                const lajur = [];
                grup.forEach((k) => {
                    let i = lajur.findIndex((e) => e <= k.mulai);
                    if (i < 0) i = lajur.push(0) - 1;
                    lajur[i] = k.selesai;
                    out.push([k, i]);
                    k._g = grup;
                });
                const n = lajur.length;
                out.forEach((o) => o[0]._g === grup && o.length === 2 && o.push(n));
                grup = [];
            };
            [...list]
                .sort((a, b) => a.mulai - b.mulai || a.id.localeCompare(b.id))
                .map((k) => ({ ...k }))
                .forEach((k) => {
                    if (k.mulai >= akhirG && grup.length) tutup();
                    if (!grup.length) akhirG = -1;
                    akhirG = Math.max(akhirG, k.selesai);
                    grup.push(k);
                });
            tutup();
            return out;
        };
        const blok = (k, i, n, b) => {
            const c = window.DATA.MK[k.kode],
                st = {
                    top: (k.mulai - mulai) * px + 'px',
                    height: (k.selesai - k.mulai) * px - 2 + 'px',
                    left: `calc(${(i / n) * 100}% + 1px)`,
                    width: `calc(${100 / n}% - 3px)`,
                },
                lab = `${c.nama}, kelas ${k.id.split('-')[1]}, ${F.waktu(k)}, ${k.ruang || 'ruang belum ada'}`;
            const isi = mini
                ? html`<b>${c.kode}</b>`
                : html`<b><span class="hanya-d">${c.nama}</span><span class="hanya-hp">${c.kode}</span></b
                      ><span class="wkt">${F.jam(k.mulai)}–${F.jam(k.selesai)}</span
                      ><span>${sub ? sub(k) : k.ruang}</span>`;
            return onKlik && !b
                ? html`<button
                      type="button"
                      key=${k.id}
                      class=${cx('blok', (k.selesai - k.mulai) * px < 84 && 'pendek', warnaMK(k.kode), n > 2 && 'sempit', tandai && tandai(k) && 'salah')}
                      style=${st}
                      aria-label=${lab}
                      title=${lab}
                      draggable=${!!onJatuh}
                      onDragStart=${(e) => {
                          geser.current = { id: k.id, y: e.offsetY };
                          e.dataTransfer.setData('text/plain', k.id);
                      }}
                      onClick=${() => onKlik(k)}
                  >
                      ${isi}
                  </button>`
                : html`<div
                      key=${(b ? 'b' : '') + k.id}
                      class=${cx('blok', (k.selesai - k.mulai) * px < 84 && 'pendek', b ? 'bayang' : warnaMK(k.kode), (b === 'salah' || (!b && tandai && tandai(k))) && 'salah')}
                      style=${st}
                      title=${lab}
                  >
                      ${isi}
                  </div>`;
        };
        return html`<div class=${cx('minggu', mini && 'mini')} style=${{ '--h': H + 'px' }}>
            <div class="mg-k">
                <span></span
                >${[1, 2, 3, 4, 5].map((d) => html`<span class=${cx(hariAktif === d && 'kini')}>${mini ? W.HARI[d].slice(0, 3) : W.HARI[d]}</span>`)}
            </div>
            <div class="mg-b">
                <div class="mg-jam">
                    ${jam.filter((m, i) => !mini || i % 3 === 1).map((m) => html`<span style=${{ top: (m - mulai) * px + 'px' }}>${mini ? m / 60 : F.jam(m)}</span>`)}
                </div>
                ${[1, 2, 3, 4, 5].map(
                    (d) =>
                        html`<div
                            class=${cx('mg-h', hariAktif === d && 'kini', atas === d && 'atas')}
                            style=${{ '--jam': 60 * px + 'px', '--off': (Math.ceil(mulai / 60) * 60 - mulai) * px + 'px' }}
                            onDragOver=${
                                onJatuh &&
                                ((e) => {
                                    e.preventDefault();
                                    setAtas(d);
                                })
                            }
                            onDragLeave=${onJatuh && (() => setAtas(null))}
                            onDrop=${
                                onJatuh &&
                                ((e) => {
                                    e.preventDefault();
                                    setAtas(null);
                                    const y =
                                        e.clientY -
                                        e.currentTarget.getBoundingClientRect().top -
                                        (geser.current ? geser.current.y : 0);
                                    onJatuh(
                                        e.dataTransfer.getData('text/plain'),
                                        d,
                                        Math.max(420, Math.round((y / px + mulai) / 10) * 10),
                                    );
                                })
                            }
                        >
                            ${susun(kelas.filter((k) => k.hari === d)).map(([k, i, n]) => blok(k, i, n))}${bayang && bayang.k.hari === d && blok(bayang.k, 0, 1, bayang.salah ? 'salah' : 'ya')}
                        </div>`,
                )}
            </div>
        </div>`;
    };

    /* ---------- Arus: gradasi cair WebGL, dengan gradasi CSS sebagai cadangan ---------- */
    const FS = `precision mediump float;uniform vec2 r;uniform float t;uniform vec3 c0,c1,c2;
  void main(){vec2 u=gl_FragCoord.xy/r;vec2 p=vec2(u.x*min(r.x/r.y,3.),u.y);
  p+=.22*vec2(sin(p.y*1.9+t*.23),sin(p.x*1.5-t*.19));p+=.13*vec2(sin(p.y*3.1-t*.17+1.7),sin(p.x*2.7+t*.21+.6));
  float a=smoothstep(.1,.9,.5+.5*sin(p.x*1.25+p.y*1.1+t*.1));float b=smoothstep(.35,1.,.5+.5*sin(p.x*1.05-p.y*1.9+2.2+t*.13));
  vec3 c=mix(c0,c1,a);c=mix(c,c2,b*smoothstep(.1,.8,u.x*.75+u.y*.4));gl_FragColor=vec4(c,1.);}`;
    const warnaVar = (n) => {
        const h = getComputedStyle(document.documentElement).getPropertyValue(n).trim();
        return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    };
    const Arus = ({ hidup, mulai = 4 }) => {
        const r = useRef(),
            st = useRef({ t: mulai, on: hidup });
        st.current.on = hidup;
        useEffect(() => {
            const c = r.current,
                gl = c.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
            if (!gl) return;
            const sh = (tp, s) => {
                const o = gl.createShader(tp);
                gl.shaderSource(o, s);
                gl.compileShader(o);
                return o;
            };
            const p = gl.createProgram();
            gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
            gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
            gl.linkProgram(p);
            if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
            gl.useProgram(p);
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
            const a = gl.getAttribLocation(p, 'a');
            gl.enableVertexAttribArray(a);
            gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
            const u = (n) => gl.getUniformLocation(p, n);
            let id,
                lalu = 0;
            const gambar = () => {
                const k = 0.5;
                const W2 = Math.max(2, Math.round(c.clientWidth * k)),
                    H2 = Math.max(2, Math.round(c.clientHeight * k));
                if (c.width !== W2 || c.height !== H2) {
                    c.width = W2;
                    c.height = H2;
                }
                gl.viewport(0, 0, W2, H2);
                gl.uniform2f(u('r'), W2, H2);
                gl.uniform1f(u('t'), st.current.t);
                ['c0', 'c1', 'c2'].forEach((c, i) => gl.uniform3fv(u(c), warnaVar('--h' + i)));
                gl.drawArrays(gl.TRIANGLES, 0, 3);
                c.classList.add('siap');
            };
            const jalan = (n) => {
                id = requestAnimationFrame(jalan);
                if (n - lalu < 30) return;
                const dt = lalu ? Math.min(60, n - lalu) : 0;
                lalu = n;
                if (!st.current.on || document.hidden) return;
                st.current.t += dt / 500;
                gambar();
            };
            gambar();
            const o = new ResizeObserver(gambar);
            o.observe(c);
            const tema = new MutationObserver(gambar);
            tema.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
            if (hidup !== undefined) id = requestAnimationFrame(jalan);
            return () => {
                cancelAnimationFrame(id);
                o.disconnect();
                tema.disconnect();
                const x = gl.getExtension('WEBGL_lose_context');
                if (x) x.loseContext();
            };
        }, []);
        return html`<canvas class="arus" ref=${r} aria-hidden="true"></canvas>`;
    };

    /* Unduhan CSV dibuat di peramban; bila ditolak, tampilkan isinya untuk disalin. */
    async function unduh(nama, baris) {
        const isi =
            '\ufeff' +
            baris
                .map((b) =>
                    b
                        .map((x) => {
                            const s = String(x == null ? '' : x);
                            return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
                        })
                        .join(';'),
                )
                .join('\r\n');
        try {
            const url = URL.createObjectURL(new Blob([isi], { type: 'text/csv;charset=utf-8' })),
                a = document.createElement('a');
            a.href = url;
            a.download = nama;
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
            return W.toast(`${nama} diunduh`);
        } catch (e) {
            console.error(e);
        }
        W.set((s) => (s._salin = { nama, isi: isi.slice(1) }));
    }

    const useTunda = (fn) => {
        const [sibuk, setS] = useState(false),
            [galat, setG] = useState(''),
            k = useRef(false);
        const jalan = async (...a) => {
            if (k.current) return;
            k.current = true;
            setS(true);
            setG('');
            try {
                return await fn(...a);
            } catch (e) {
                setG(e.message);
            } finally {
                k.current = false;
                setS(false);
            }
        };
        return [jalan, sibuk, galat, setG];
    };

    window.UI = {
        h,
        html,
        Component,
        useState,
        useEffect,
        useRef,
        useMemo,
        useCallback,
        useLayoutEffect,
        cx,
        kurangiGerak,
        Icon,
        Btn,
        IBtn,
        Badge,
        KrsBadge,
        MhsBadge,
        NilaiBadge,
        KRS_ST,
        Field,
        Input,
        Select,
        Cari,
        Saklar,
        Tabs,
        Dialog,
        Toasts,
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
        Cincin,
        Spark,
        Minggu,
        warnaMK,
        Arus,
        unduh,
        useTunda,
        useLebar,
    };
})();
