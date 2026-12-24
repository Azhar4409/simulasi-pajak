# DEPLOY-02: Unggah ke GitHub dan deploy ke Vercel

Tanggal: 24 Desember 2026
Status: digantikan oleh MASTER_DEPLOYMENT_REPORT.md.

## Ringkasan status

| Hal | Status |
|---|---|
| Repository | https://github.com/Azhar4409/simulasi-pajak (publik, masih kosong) |
| Branch dan commit | `main`, `221795f90c2a4fff9287f522f955ee318b50ea03` (lokal) |
| Push | **Gagal, 403.** Git di komputer ini masuk sebagai `bgazhar71-debug`, yang tidak punya izin ke repo `Azhar4409` |
| Proyek Vercel | Belum dibuat. Vercel CLI 50.4.6 terpasang, belum login |
| URL preview dan production | Belum ada, jadi belum diuji |
| Frontend | Lulus uji lokal dengan susunan yang meniru Vercel |
| Backend AI | Lulus uji lokal sebagai fungsi `api/ai/[action].js` |
| Gemini | Menjawab satu permintaan sungguhan lewat fungsi itu, memakai kunci dari `.env` lokal |
| Database server | Tidak ada. Data tetap di IndexedDB pada browser |
| Tes regresi | 230 lulus, 0 gagal (sebelumnya 224 lulus; 6 tes baru) |

## Langkah yang tersisa

1. Login GitHub sebagai `Azhar4409`, lalu di folder proyek jalankan `git push -u origin main`. Repo ini sudah diatur meminta akun `Azhar4409`; login akun lain tidak dihapus.
2. Jalankan `vercel login`.
3. Buat proyek Vercel dari repo tersebut. Preset "Other"; perintah build dan folder hasil sudah ada di `vercel.json`.
4. Isi variabel di Vercel (tabel di bawah).
5. Deploy preview, periksa log, uji, baru production.

## Variabel lingkungan

| Variabel | Lokal | Vercel | Catatan |
|---|---|---|---|
| `GEMINI_API_KEY` | Terisi | **Belum** | Diisi pemilik sebagai variabel server. Tanpa ini aplikasi tetap jalan, tetapi fitur AI mati |
| `GEMINI_MODEL` | Terisi | Belum | Opsional; yang dipakai sekarang `gemini-2.5-flash` |
| `OPENROUTER_API_KEY` | Kosong | Belum | Opsional |
| `OPENROUTER_VISION_MODEL` | Terisi | Belum | Opsional |

`PORT` hanya dipakai di komputer sendiri.

## Perubahan untuk Vercel

- `api/ai/[action].js`: fungsi Vercel yang memakai penangan permintaan yang sama dengan `server.js`. Keempat endpoint tetap ada.
- `server.js`: penangan permintaan dipisah agar bisa dipakai keduanya. Di hosting, permintaan AI hanya diterima dari halaman aplikasi sendiri, dan batas permintaan dihitung per alamat pengunjung. `package.json` dan `vercel.json` kini ikut diblokir di server lokal.
- `tools/build-public.mjs`: menyalin hanya berkas browser ke `public/`.
- `vercel.json`, `package.json`, `.gitignore`, `.gitattributes`, `README.md`, `tests/deploy.test.js`: baru.

Perhitungan akuntansi dan pajak tidak diubah, dan tidak ada data pengguna yang diubah atau dihapus.

## Yang diuji di susunan tiruan Vercel

Diambil dari salinan bersih commit, tanpa `.env`:

- Halaman utama, halaman lama, dan 63 layar terbuka tanpa kesalahan aplikasi. Data tetap ada setelah halaman dimuat ulang.
- `/server.js`, `/.env`, `/package.json`, dan berkas tes menjawab 404.
- `/api/ai/status` tidak menampilkan kunci. Situs lain dan permintaan tanpa asal ditolak (403), JSON rusak 400, isi terlalu besar 413, permintaan berlebihan 429.

Tiruan ini bukan Vercel. Perilaku fungsi, header, batas waktu, dan log yang sebenarnya baru bisa dipastikan setelah preview.

## Audit keamanan sebelum commit

- Folder belum pernah memakai Git, dan repo tujuan tidak punya riwayat. Tidak ada kunci di riwayat Git.
- Kunci Gemini asli hanya ada di `.env`, yang tidak ikut commit. Nilainya sudah dicari di semua berkas commit dan tidak ditemukan.
- Tes memuat kunci palsu yang bisa memicu peringatan pemindai GitHub.
- Email commit memakai alamat noreply GitHub, bukan email pribadi.
- Karena repo publik, berkas berikut sengaja **tidak diunggah**: laporan kerja (sebagian memuat angka dari jurnal asli), tiga PDF, satu berkas drawio, dan dua versi desain HTML lama. Laporan ini juga tidak diunggah.

## Risiko dan keterbatasan

1. **Kuota Gemini bisa dipakai orang lain.** Endpoint AI tidak memakai login server. Pemeriksaan asal halaman bisa ditiru, dan batas permintaan di memori tidak andal di Vercel. Batasi kuota kunci di Google, atau aktifkan Deployment Protection di Vercel.
2. **Login aplikasi bukan pengaman internet.** Akun dan sandi demo ada di kode publik, dan hak akses diperiksa di browser.
3. **Belum multi-user.** Setiap browser punya data sendiri. Data di `127.0.0.1` juga tidak muncul di alamat Vercel; pindahkan lewat cadangan bila perlu.
4. **Batas unggahan.** Vercel membatasi isi permintaan 4,5 MB, sedangkan server lokal 7 MB. Aplikasi mengecilkan gambar sebelum mengirim, tetapi gambar yang masih besar akan ditolak Vercel.

## Kebutuhan bila ingin multi-user

- Database server (misalnya PostgreSQL) dengan data terpisah per perusahaan.
- Login server: sandi di-hash, sesi aman, tanpa akun demo.
- Pemeriksaan hak akses, periode terkunci, dan posting ganda di server.
- Jejak audit, cadangan terjadwal, dan perlindungan NPWP/NIK di server.
- Pemindahan data dari IndexedDB yang dijalankan pengguna sendiri dan sudah diuji, bukan otomatis.

Ini perubahan arsitektur besar dan tidak dikerjakan di DEPLOY-02.
