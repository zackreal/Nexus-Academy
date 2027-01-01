import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ConfirmIdentity } from '@/components/ConfirmIdentity';
import { MobileMenu } from '@/components/Dialog';
import { Icon, type IconName } from '@/components/Icon';
import { Toast } from '@/components/Toast';
import { Avatar, IconButton } from '@/components/ui';
import { classCode } from '@/lib/format';
import { setDark, useDark } from '@/lib/theme';
import type { ClassSection, Permission, Persona, SharedProps } from '@/types';

interface MenuItem {
    href: string;
    text: string;
    icon: IconName;
    permission?: Permission;
    persona?: Persona;
}

/** Cukup salah satu syarat: izin kerja, atau peran pribadi sebagai dosen atau mahasiswa. */
const allows = (auth: NonNullable<SharedProps['auth']>, { permission, persona }: MenuItem) =>
    (!permission && !persona) ||
    (permission !== undefined && auth.permissions.includes(permission)) ||
    (persona !== undefined && auth.personas.includes(persona));

const menu: { group: string; items: MenuItem[] }[] = [
    { group: '', items: [{ href: '/beranda', text: 'Beranda', icon: 'beranda' }] },
    {
        group: 'Akademik',
        items: [
            { href: '/krs', text: 'KRS', icon: 'setuju', persona: 'mahasiswa' },
            { href: '/kehadiran', text: 'Kehadiran', icon: 'hadir', persona: 'mahasiswa' },
            { href: '/hasil-studi', text: 'Hasil studi', icon: 'laporan', persona: 'mahasiswa' },
            { href: '/bimbingan', text: 'Mahasiswa bimbingan', icon: 'dosen', persona: 'dosen' },
            { href: '/mahasiswa', text: 'Mahasiswa', icon: 'mhs', permission: 'mahasiswa.lihat' },
            {
                href: '/kurikulum',
                text: 'Kurikulum',
                icon: 'kurikulum',
                permission: 'kurikulum.lihat',
                persona: 'mahasiswa',
            },
            { href: '/mata-kuliah', text: 'Mata kuliah', icon: 'buku', permission: 'kurikulum.lihat' },
            { href: '/penawaran-kelas', text: 'Kelas yang dibuka', icon: 'kelas', persona: 'mahasiswa' },
            { href: '/kebijakan', text: 'Kebijakan akademik', icon: 'atur', permission: 'kebijakan.lihat' },
        ],
    },
    {
        group: 'Perkuliahan',
        items: [
            { href: '/periode', text: 'Periode akademik', icon: 'jam', permission: 'kelas.lihat' },
            { href: '/kelas', text: 'Kelas', icon: 'kelas', permission: 'kelas.lihat' },
            { href: '/jadwal', text: 'Jadwal mingguan', icon: 'jadwal', permission: 'kelas.lihat' },
            { href: '/ruang', text: 'Ruang', icon: 'ruang', permission: 'kelas.lihat' },
            { href: '/jadwal-mengajar', text: 'Jadwal mengajar', icon: 'jadwal', persona: 'dosen' },
            { href: '/presensi', text: 'Presensi', icon: 'hadir', persona: 'dosen' },
            { href: '/nilai', text: 'Nilai kelas', icon: 'ubah', persona: 'dosen' },
            { href: '/pemantauan-krs', text: 'Pemantauan KRS', icon: 'setuju', permission: 'krs.pantau' },
            { href: '/pembayaran', text: 'Pembayaran', icon: 'cek', permission: 'biaya.kelola' },
            { href: '/rekap-presensi', text: 'Rekap presensi', icon: 'hadir', permission: 'kelas.lihat' },
            { href: '/pemeriksaan-nilai', text: 'Pemeriksaan nilai', icon: 'laporan', permission: 'nilai.kunci' },
            { href: '/koreksi-nilai', text: 'Koreksi nilai', icon: 'balik', permission: 'nilai.koreksi' },
        ],
    },
    {
        group: 'Sistem',
        items: [
            { href: '/pengguna', text: 'Pengguna dan peran', icon: 'akun', permission: 'pengguna.lihat' },
            { href: '/institusi', text: 'Institusi', icon: 'org', permission: 'institusi.kelola' },
            { href: '/audit', text: 'Catatan audit', icon: 'audit', permission: 'audit.lihat' },
        ],
    },
    { group: 'Akun', items: [{ href: '/keamanan', text: 'Keamanan akun', icon: 'aman' }] },
];

const items = menu.flatMap(({ items }) => items);
const matches = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** Lembar nilai dan presensi dibuka dari dua daftar. Yang bukan dosen datang dari daftar milik program studi. */
function activePath(path: string, auth: SharedProps['auth']) {
    if (auth?.personas.includes('dosen')) return path;
    if (matches(path, '/nilai')) return '/pemeriksaan-nilai';

    return matches(path, '/presensi') ? '/rekap-presensi' : path;
}

interface PageProps extends SharedProps {
    student?: { name: string };
    account?: { name: string };
    curriculum?: { name: string };
    section?: ClassSection;
}

export default function AppLayout({ children }: { children: ReactNode }) {
    const { props, url } = usePage<PageProps>();
    const path = url.split('?')[0];
    const [collapsed, setCollapsed] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const dark = useDark();
    const active = activePath(path, props.auth);
    const current = items.find(({ href }) => matches(active, href));
    const detail =
        props.student?.name ??
        props.account?.name ??
        props.curriculum?.name ??
        (props.section && classCode(props.section));

    useEffect(() => setCollapsed(localStorage.getItem('nexus.ciut') === '1'), []);
    useEffect(() => setMenuOpen(false), [path]);
    useEffect(() => {
        const update = () => setScrolled(window.scrollY > 12);
        window.addEventListener('scroll', update, { passive: true });

        return () => window.removeEventListener('scroll', update);
    }, []);

    if (!props.auth) return children;

    return (
        <>
            <a className="lewati" href="#isi">
                Lewati ke isi
            </a>
            <div className={collapsed ? 'app ciut' : 'app'}>
                <Sidebar path={active} auth={props.auth} collapsed={collapsed}>
                    <div className="samping-k">
                        <IconButton
                            icon={collapsed ? 'kanan' : 'kiri'}
                            label={collapsed ? 'Lebarkan menu' : 'Ciutkan menu'}
                            aria-expanded={!collapsed}
                            onClick={() => {
                                localStorage.setItem('nexus.ciut', collapsed ? '0' : '1');
                                setCollapsed(!collapsed);
                            }}
                        />
                    </div>
                </Sidebar>
                <div className="badan">
                    <header className={scrolled ? 'atas gulir' : 'atas'}>
                        <IconButton
                            icon="menu"
                            label="Buka menu"
                            className="hanya-hp"
                            onClick={() => setMenuOpen(true)}
                        />
                        <nav className="jejak" aria-label="Lokasi">
                            {path !== '/beranda' && (
                                <>
                                    <Link href="/beranda">Beranda</Link>
                                    <Icon name="kanan" size={14} />
                                </>
                            )}
                            {detail && current ? (
                                <>
                                    {allows(props.auth, current) ? (
                                        <Link href={current.href}>{current.text}</Link>
                                    ) : (
                                        <span>{current.text}</span>
                                    )}
                                    <Icon name="kanan" size={14} />
                                    <b>{detail}</b>
                                </>
                            ) : (
                                <b>{current?.text}</b>
                            )}
                        </nav>
                        <IconButton
                            icon={dark ? 'terang' : 'gelap'}
                            label={dark ? 'Pakai tema terang' : 'Pakai tema gelap'}
                            onClick={() => setDark(!dark)}
                        />
                        <IconButton icon="keluar" label="Keluar" onClick={() => router.post('/keluar')} />
                        <Link
                            href="/keamanan"
                            className="pro"
                            aria-label={`Keamanan akun ${props.auth.name}`}
                            title={props.auth.name}
                        >
                            <Avatar name={props.auth.name} />
                        </Link>
                    </header>
                    <main id="isi" tabIndex={-1} style={{ outline: 'none' }}>
                        <div className="masuk-hal" key={path}>
                            {children}
                        </div>
                    </main>
                    <footer className="kaki-app">NEXUS Academic{props.campus ? `, ${props.campus.name}` : ''}</footer>
                </div>
            </div>
            {menuOpen && (
                <MobileMenu onClose={() => setMenuOpen(false)}>
                    <Sidebar path={active} auth={props.auth} />
                </MobileMenu>
            )}
            <Toast />
            <ConfirmIdentity />
        </>
    );
}

interface SidebarProps {
    path: string;
    auth: NonNullable<SharedProps['auth']>;
    collapsed?: boolean;
    children?: ReactNode;
}

function Sidebar({ path, auth, collapsed = false, children }: SidebarProps) {
    const nav = useRef<HTMLElement>(null);
    const [top, setTop] = useState<number | null>(null);

    useLayoutEffect(() => {
        const element = nav.current;
        if (!element) return;

        const update = () => setTop(element.querySelector<HTMLElement>('[aria-current]')?.offsetTop ?? null);
        const observer = new ResizeObserver(update);
        update();
        observer.observe(element);

        return () => observer.disconnect();
    }, [path, collapsed]);

    return (
        <div className="samping">
            <div className="merek">
                <span>
                    N<span className="sisa">EXUS</span>
                </span>
                <small>Academic</small>
            </div>
            <nav className="menu" ref={nav} aria-label="Menu utama">
                {top !== null && <i className="ind" style={{ transform: `translateY(${top}px)` }} />}
                {menu.map(({ group, items }) => {
                    const allowed = items.filter((item) => allows(auth, item));

                    return (
                        allowed.length > 0 && (
                            <div key={group}>
                                {group && <div className="menu-g">{group}</div>}
                                {allowed.map((item) => (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        aria-current={matches(path, item.href) ? 'page' : undefined}
                                        aria-label={item.text}
                                        title={collapsed ? item.text : undefined}
                                    >
                                        <Icon name={item.icon} />
                                        <span>{item.text}</span>
                                    </Link>
                                ))}
                            </div>
                        )
                    );
                })}
            </nav>
            {children}
        </div>
    );
}
