# Demo NEXUS Academic

Situs statis untuk GitHub Pages: <https://zackreal.github.io/Nexus-Academy/>

- Berdiri sendiri, tidak memakai server Rust atau database. Semua data fiktif dan tersimpan di `localStorage` peramban.
- Preact dan HTM tanpa proses build. Satu berkas per peran di `js/`, data contoh di `js/data.js`, aturan dan keadaan di `js/store.js`.
- Terbit otomatis lewat `.github/workflows/demo.yml` setiap kali isi folder ini berubah di `main`.
- Langsung ke halaman tertentu: tambahkan `#peran-halaman`, misalnya `#mhs-krs`, `#operator-kurikulum`, atau `#pimpinan-beranda`.
- Mencoba di komputer: `npx serve demo`.
