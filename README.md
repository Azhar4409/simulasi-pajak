# simulasi-pajak

Simulasi pembukuan dan pajak untuk usaha di Indonesia: jurnal, laporan keuangan, SPT Masa, ekualisasi, rekonsiliasi fiskal, dan PPh Badan.

Hasil hitungannya perkiraan. Periksa lagi sebelum dipakai melapor pajak.

## Menjalankan di komputer sendiri

Butuh Node.js 22 atau lebih baru. Tidak ada paket yang perlu dipasang.

```bash
node server.js
```

Buka http://127.0.0.1:3000. Akun demo: `direktur` dengan sandi `Demo123!`.

Untuk memakai scan nota dan asisten AI, salin `.env.example` menjadi `.env`, lalu isi `GEMINI_API_KEY`. Jangan mengunggah `.env`.

## Data dan keamanan

- Pembukuan disimpan di IndexedDB pada browser masing-masing. Data tidak tersinkron antarperangkat atau antarpengguna, dan hilang bila data browser dihapus. Unduh cadangan secara rutin.
- Login dan hak akses diperiksa di browser. Aplikasi ini belum siap menjadi sistem banyak pengguna.
- Alamat yang diunggah ke internet bisa dibuka siapa saja, dan akun demonya tertulis di kode.

## Tes dan build

```bash
npm test            # semua tes
npm run build:ui    # membuat ulang index.html dan web/ dari berkas desain
npm run build       # menyalin berkas aplikasi ke public/ untuk hosting
```

## Deploy ke Vercel

Pengaturannya ada di `vercel.json`: halaman statis dari `public/`, dan AI sebagai fungsi di `api/ai/[action].js`. Isi variabel berikut di Vercel (Settings, Environment Variables), jangan di repo:

| Variabel | Perlu? | Kegunaan |
|---|---|---|
| `GEMINI_API_KEY` | Untuk fitur AI | Kunci Gemini, hanya dibaca server |
| `GEMINI_MODEL` | Tidak | Model Gemini |
| `OPENROUTER_API_KEY` | Tidak | Penyedia cadangan |
| `OPENROUTER_VISION_MODEL` | Tidak | Model OpenRouter |

`/api/ai/*` tidak memakai login server. Batasi pemakaian kuncinya di Google AI Studio sebelum dipasang.

## Dokumentasi

- [docs/CORE_ENGINE.md](docs/CORE_ENGINE.md): penyimpanan, izin, dan struktur modul
- [docs/ACCOUNTING_RULES.md](docs/ACCOUNTING_RULES.md): aturan akuntansi
