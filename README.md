# NEXUS Academic

Sistem informasi akademik kampus. Dibangun dengan Laravel Rust, Inertia, React, TypeScript, Tailwind, dan PostgreSQL.

> **Status: tahap awal.** Belum untuk dipakai kampus sungguhan. Semua mahasiswa, dosen, dan angka di data contoh adalah fiktif.

## Yang sudah ada

- Masuk, keluar, ganti kata sandi, verifikasi dua langkah, dan kode cadangan.
- Tujuh peran: Super Admin, Admin Akademik, Admin Fakultas, Operator Prodi, Dosen, Mahasiswa, dan Pimpinan.
- Hak akses per universitas, fakultas, dan program studi. Data di luar wewenang dijawab "tidak ditemukan".
- Data institusi, fakultas, program studi, mahasiswa, dosen, dan Dosen PA.
- Aturan nasional yang dikunci dan kebijakan kampus yang bisa diatur, dengan riwayat versi.
- Periode akademik (KRS, kuliah, nilai) dengan tahap disiapkan, berjalan, dan selesai.
- Mata kuliah dan kurikulum per angkatan, lengkap dengan peta prasyarat. Kurikulum yang sudah berlaku dikunci, dan perubahannya dibuat sebagai kurikulum baru.
- Ruang, kelas, dan jadwal mingguan. Bentrok ruang dan dosen ditolak, slot kosong disarankan, dan hanya kelas yang lengkap yang bisa terbit.
- Jadwal mengajar untuk dosen, serta kurikulum dan kelas yang dibuka untuk mahasiswa.
- KRS: pilih kelas dengan pemeriksaan bentrok, prasyarat, kursi, dan batas SKS; pengajuan ke Dosen PA; pengembalian dengan catatan; dan perubahan KRS yang sudah disetujui. Kursi dipesan saat KRS diajukan, dengan hasil per kelas: kelas yang penuh diganti kelas cadangan bila ada, dan tidak membatalkan kursi kelas lain.
- Pencatatan pembayaran atau keringanan sebagai syarat pengajuan KRS, dan pemantauan KRS untuk prodi.
- Presensi per pertemuan: pencatatan oleh dosen pengampu, koreksi dengan alasan dan riwayat, rekap untuk prodi, serta peringatan saat kehadiran mendekati atau di bawah batas minimal.
- Nilai: komponen dan bobot per kelas, lembar nilai yang bisa ditempel dari Excel, pengiriman ke prodi, penguncian, dan koreksi yang diputuskan Admin Akademik.
- Hasil studi: KHS per semester, IPS, IPK, dan SKS lulus.
- Pengaman: kata sandi diminta lagi sebelum mengubah nilai atau hak akses, permintaan KRS dibatasi 30 per menit untuk setiap akun, dan paket diperiksa otomatis setiap minggu.
- Catatan audit yang tidak bisa diubah atau dihapus, dijaga langsung di database.

## Yang belum ada

- Larangan ikut ujian otomatis karena kehadiran. Yang di bawah batas baru ditandai di rekap dan lembar nilai.
- Keberatan nilai dari mahasiswa, transkrip resmi, dan kelulusan.
- Membuat pengguna baru dan mengubah status mahasiswa lewat halaman.
- Atur ulang kata sandi lewat email, passkey, dan SSO.
- Cadangan database otomatis, pemantauan, uji beban, dan uji penetrasi.
- Pemberitahuan ke dosen dan mahasiswa, misalnya saat jadwal berubah atau KRS diputuskan.
- Migrasi dari SIAKAD lama dan pelaporan PDDikti.

## Menjalankan di komputer sendiri

Yang diperlukan: Rust 1.99 atau lebih baru, Node.js 24, dan PostgreSQL 16 atau lebih baru.

1. Buat database dan penggunanya:

   ```sql
   CREATE USER nexus WITH PASSWORD 'ganti-sandi-ini' CREATEDB;
   CREATE DATABASE nexus OWNER nexus;
   ```

2. Salin `.env.example` menjadi `.env`, lalu isi `DATABASE_URL`:

   ```
   DATABASE_URL=postgres://nexus:ganti-sandi-ini@127.0.0.1:5432/nexus
   ```

3. Siapkan aplikasinya:

   ```
   npm ci
   npm run build
   cargo run -- key:generate
   cargo run -- migrate --seed
   cargo run
   ```

4. Buka <http://localhost:8000>.

Untuk mengembangkan, `npm run dev` menjalankan server dan memuat ulang perubahan secara otomatis.

### Memperbarui dari versi sebelumnya

Setelah mengambil kode terbaru, jalankan `npm ci`, `npm run build`, lalu `cargo run -- migrate:fresh --seed`. Perintah terakhir **menghapus seluruh isi database** dan membuat ulang data contoh, jadi pakai hanya di komputer sendiri.

### Akun contoh

Akun ini hanya dibuat saat `APP_ENV=local`. Kata sandi semuanya `contoh-nexus-2027`.

| Peran | Email |
| --- | --- |
| Super Admin | `superadmin@kampus.example` |
| Admin Akademik | `akademik@kampus.example` |
| Admin Fakultas | `fakultas@kampus.example` |
| Operator Prodi | `prodi@kampus.example` |
| Pimpinan | `pimpinan@kampus.example` |
| Dosen | `dosen@kampus.example` |
| Mahasiswa | `mahasiswa@kampus.example` |

Selain mahasiswa, semua peran wajib memasang aplikasi autentikator saat pertama masuk. Untuk mencoba tanpa itu di komputer sendiri, isi `LOCAL_SKIP_TWO_FACTOR=true` di `.env`. Pengaturan ini diabaikan di luar lingkungan lokal.

### Mencoba KRS, presensi, dan nilai

Data contoh dibuat untuk tanggal 28 Desember 2026 sampai 29 Januari 2027, saat KRS Genap 2026/2027 dan pengisian nilai Ganjil 2026/2027 sama-sama dibuka. Di luar tanggal itu, ubah jadwalnya di Periode akademik.

1. Masuk sebagai mahasiswa, pilih kelas di KRS, lalu ajukan.
2. Masuk sebagai dosen, setujui atau kembalikan di Mahasiswa bimbingan. Catat pertemuan 15 Interaksi Manusia dan Komputer di Presensi, lalu lengkapi nilai kelas yang sama di Nilai kelas dan kirim ke prodi. Setelah dikirim, presensinya ikut terkunci.
3. Masuk sebagai Operator Prodi, kunci nilainya di Pemeriksaan nilai.
4. Masuk sebagai Admin Akademik, putuskan permintaan di Koreksi nilai.

## Memeriksa perubahan

```
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
npm run types:check
npm run check
```

Tes memerlukan PostgreSQL yang berjalan. Hak `CREATEDB` di langkah 1 dipakai untuk membuat database tes.

## Aturan akademik

- Aturan nasional ada di `src/academics/national.rs`, mengikuti Permendiktisaintek Nomor 39 Tahun 2025 yang diubah dengan Nomor 10 Tahun 2026.
- Kebijakan kampus ada di `src/academics/policy.rs` dan diubah lewat halaman Kebijakan akademik. Angka awalnya hanya contoh sampai kampus menetapkan peraturannya.
- Pemeriksaan kurikulum ada di `src/academics/curriculum.rs`, dan pencarian bentrok serta slot kosong di `src/academics/timetable.rs`. Jam selesai kelas diisi otomatis dengan 50 menit per SKS, tetapi bisa diubah.
- Syarat KRS ada di `src/academics/study_plan.rs`, batas kehadiran di `src/academics/attendance.rs`, perhitungan nilai di `src/academics/grading.rs`, serta IPS dan IPK di `src/academics/results.rs`. Skala nilai dan nilai lulus termasuk kebijakan kampus.
- IPS dan IPK disimpan dalam perseratus: 300 berarti 3,00.

## Risiko yang perlu diketahui

Laravel Rust masih beta (versi 0.7.0). API-nya bisa berubah sebelum versi 1.0, jadi baca catatan rilis sebelum memperbarui, dan jangan dipakai untuk data kampus sungguhan sebelum versi stabil.

Kerangka awal berasal dari [laravel/rust](https://github.com/laravel/rust) dengan lisensi MIT, lihat `docs/LISENSI-LARAVEL.md`. Lisensi untuk NEXUS Academic sendiri belum ditentukan.
