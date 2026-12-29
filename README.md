# Jadwal Jaga Dokter

Aplikasi penyusunan jadwal jaga dokter telemedicine / DSO, dibangun di atas
**Isomorphic v7.6.2** (Next.js 15 + RizzUI + Tailwind) dengan **database lokal SQLite**.

## Menjalankan

```bash
pnpm install      # sekali saja
pnpm dev          # buka http://localhost:3000
```

Perintah lain: `pnpm build`, `pnpm start`, `pnpm type:check`.

## Database

Seluruh data tersimpan di berkas lokal **`data/jadwal.db`** (SQLite). Tidak ada
server database yang perlu dipasang.

- **Backup**: cukup salin folder `data/`.
- **Reset total**: hapus folder `data/`, lalu jalankan ulang `pnpm dev` — data
  contoh (15 dokter, 8 sesi, contoh permintaan Agustus 2026) akan dibuat ulang.
- Lokasi berkas bisa diganti lewat variabel lingkungan `DATABASE_FILE`.

## Struktur

```
src/
  db/            koneksi SQLite, skema tabel, data awal
  lib/           logika domain (tanggal, warna, aturan permintaan,
                 validasi konflik, penyusunan otomatis, ekspor CSV)
  server/
    queries.ts   pembacaan data untuk server component
    actions/     server action untuk semua perubahan data
  app/
    (dashboard)/ halaman dengan sidebar: beranda, jadwal, permintaan,
                 dokter, sesi, hari libur
    cetak/[id]/  tampilan cetak / PDF tanpa sidebar
    shared/      komponen per halaman
  layouts/       layout Isomorphic (hydrogen)
```

## Alur pemakaian

1. **Data Dokter** — daftar dokter, warna penanda, kuota shift minimal/maksimal.
2. **Sesi / Unit Jaga** — kolom jadwal (Pagi 1, Sore 2, Malam 1, Middle, Cuti…),
   jam, jumlah dokter per hari, dan warna latar tiap kolom.
3. **Hari Libur** — tanggal merah, ditandai pada grid dan dihitung terpisah.
4. **Permintaan Jaga** — permintaan bulanan tiap dokter. Empat jenis aturan
   (tidak bisa jaga / tidak bisa sesi X / hanya bisa sesi X / lebih memilih
   sesi X) dikombinasikan dengan empat cakupan (tanggal tertentu, rentang
   tanggal, hari dalam seminggu, sepanjang bulan).
5. **Jadwal Jaga** — buat jadwal per bulan, lalu susun di grid editor.

## Fitur grid editor

- **Drag & drop**: seret dokter dari panel kiri ke sel, dan seret antar sel
  untuk memindahkan. Grid ikut menggulir otomatis saat kursor mendekati
  tepinya, sehingga tanggal/sesi yang jauh tetap bisa dijangkau.
- **Tukar**: jatuhkan chip dokter tepat di atas chip dokter lain — keduanya
  bertukar tanggal/sesi. Menjatuhkan ke area kosong sel tetap berarti pindah.
- **Hapus**: arahkan kursor ke nama pada jadwal lalu klik tanda × yang muncul
  (atau lewat tombol “Hapus dari jadwal” di dialog detail).
- **Undo (Ctrl+Z)** — membatalkan perubahan terakhir, hingga 30 langkah ke
  belakang. Berlaku juga untuk Susun Otomatis, Sinkron Cuti, dan Bersihkan.
- **Klik sel kosong** menampilkan daftar dokter yang tersedia, diurutkan dari
  beban paling ringan, lengkap dengan alasan bila seseorang terhalang.
- **Klik nama** pada jadwal untuk menambahkan keterangan atau warna latar khusus.
- **Susun Otomatis** — membagi shift secara merata sambil mematuhi permintaan,
  menghindari jaga malam → pagi, dan opsional menghindari jaga beruntun.
- **Sinkron Cuti** — mengisi kolom cuti otomatis dari data permintaan.
- **Panel Konflik** — dobel shift, pelanggaran permintaan, bentrok cuti, waktu
  istirahat kurang, slot kosong, kuota terlampaui. Klik untuk melompat ke sel.
- **Panel Beban Jaga** — total shift per dokter, rincian per kelompok sesi,
  akhir pekan, hari libur, dan hari cuti.
- **Kalender per dokter** — unduh berkas `.ics` berisi jadwal seorang dokter,
  siap dibuka di Google Calendar / Kalender iPhone. Sesi malam yang melewati
  tengah malam otomatis berakhir di hari berikutnya, kolom cuti menjadi acara
  sepanjang hari.
- **Export CSV** (jadwal & rekap) dan **halaman cetak** siap A4 landscape.
- Perubahan tersimpan otomatis ke database setiap kali jadwal diubah.
