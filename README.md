# simulasi-pajak

Simulasi pembukuan dan pajak untuk usaha di Indonesia: jurnal, laporan keuangan, SPT Masa, ekualisasi, rekonsiliasi fiskal, dan PPh Badan.

Hasil hitungannya perkiraan. Periksa lagi sebelum dipakai melapor pajak.

## Dua cara menjalankan

| | Lokal | Server |
|---|---|---|
| Aktif bila | `DATABASE_URL` tidak diisi | `DATABASE_URL` diisi |
| Data | IndexedDB di browser | PostgreSQL |
| Akun | Akun simulasi di browser | Akun server, kata sandi bcrypt, sesi di cookie HttpOnly |
| Untuk | Belajar dan mencoba sendiri | Beberapa pengguna dan perusahaan |

Di Vercel, aplikasi selalu memakai mode server. Tanpa database, aplikasi tidak bisa dibuka.

### Lokal

Butuh Node.js 22 atau lebih baru.

```bash
node server.js
```

Buka http://127.0.0.1:3000. Untuk scan nota dan asisten AI, salin `.env.example` menjadi `.env`, lalu isi `GEMINI_API_KEY`. Jangan mengunggah `.env`.

Akun simulasi lokal dibuat di `src/core/seed.mjs`. Akun itu hanya berlaku di browser sendiri dan tidak ikut ke hosting.

### Server

```bash
npm install
node tools/siapkan-server.mjs   # membuat tabel dan akun Direktur pertama
```

Alat ini menanyakan alamat database dan kata sandi tanpa menampilkannya. Akun lain ditambah dari Pengaturan di aplikasi.

Untuk memindahkan data lokal: di aplikasi lokal buka Pengaturan, unduh cadangan lengkap, lalu di aplikasi server buka Pengaturan dan pilih file itu di "Pindahkan dari aplikasi lokal". Isi di server dibandingkan dengan file, dan data lokal tidak berubah.

### Yang bisa dilihat tiap peran

Di mode server, bagian yang tidak boleh dilihat disamarkan sebelum dikirim ke browser. Angkanya tetap asli supaya jurnal dan laporan semua orang sama.

| Peran | Nama dan rincian gaji | NPWP/NIK dan alamat lawan transaksi | Foto nota dan lampiran | Cadangan |
|---|---|---|---|---|
| Direktur, Admin | Ya | Ya | Ya | Unduh dan pulihkan |
| Manager Finance | Ya | Ya | Ya | Unduh |
| Staff Finance | Disamarkan | Ya | Ya | Tidak |
| Pihak lain | Disamarkan | Disamarkan | Tidak | Tidak |

Lampiran berupa JPG, PNG, WebP, atau PDF, maksimal 3 MB per berkas.

## Deploy ke Vercel

1. Impor repo ini di Vercel dengan preset "Other". Perintah build dan folder hasil sudah ada di `vercel.json`.
2. Isi variabel di Settings, Environment Variables. Jangan menaruhnya di repo.
3. Jalankan `node tools/siapkan-server.mjs` untuk database tersebut. Jalankan lagi setiap kali `server/schema.sql` berubah; isinya tidak dihapus.

| Variabel | Perlu? | Kegunaan |
|---|---|---|
| `DATABASE_URL` | Ya | Alamat PostgreSQL. Pakai alamat "pooled" bila penyedianya punya |
| `GEMINI_API_KEY` | Untuk AI | Kunci Gemini, hanya dibaca server |
| `GEMINI_MODEL` | Tidak | Model Gemini |
| `OPENROUTER_API_KEY` | Tidak | Penyedia cadangan; mati bila kosong |
| `OPENROUTER_VISION_MODEL` | Tidak | Model OpenRouter |
| `AI_DAILY_LIMIT` | Tidak | Batas permintaan AI per hari untuk semua akun, bawaan 300 |

Pakai database terpisah untuk Preview dan Production.

## Tes dan build

```bash
npm test            # semua tes; tes server memakai PGlite, jadi tidak perlu memasang PostgreSQL
npm run build:ui    # membuat ulang index.html dan web/ dari berkas desain
npm run build       # menyalin berkas aplikasi ke public/ untuk hosting
```

## Dokumentasi

- [docs/CORE_ENGINE.md](docs/CORE_ENGINE.md): penyimpanan, izin, dan struktur modul
- [docs/ACCOUNTING_RULES.md](docs/ACCOUNTING_RULES.md): aturan akuntansi
