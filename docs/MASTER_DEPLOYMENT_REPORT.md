# Laporan deployment full stack

Tanggal: 24 Desember 2026

**Hasil: kode selesai dan lulus uji di komputer, tetapi belum online.** Belum ada yang masuk GitHub atau Vercel, karena login keduanya dan database PostgreSQL harus disiapkan pemilik.

## Kesiapan akhir

| Bagian | Status | Alasan |
|---|---|---|
| FRONTEND | PARTIAL | Lulus pada hasil build Vercel yang dijalankan lokal; belum diuji di URL Vercel |
| BACKEND | PARTIAL | Sama seperti di atas |
| AI TEXT | PARTIAL | Gemini menjawab sungguhan dari komputer lokal; belum dari Vercel |
| AI VISION | PARTIAL | Gemini membaca foto nota uji dengan benar dari komputer lokal; belum dari Vercel |
| LOCALDB | PASS | IndexedDB, cadangan, dan data lama tidak berubah |
| CENTRAL DATABASE | BLOCKED | Kode lulus di PostgreSQL 19 uji; database sungguhan belum ada |
| SECURITY | PARTIAL | Uji keamanan lulus lokal; HTTPS dan log Vercel belum bisa diperiksa |
| MULTI-USER | PARTIAL | Lulus dengan dua pengguna di browser terpisah, di database uji |
| PRODUCTION | **NOT READY** | Menunggu langkah pemilik di bawah |

## Langkah yang harus dilakukan pemilik

1. **GitHub:** `git push -u origin main`, masuk sebagai `Azhar4409`.
2. **Database:** buat PostgreSQL (misalnya Neon atau Supabase), satu untuk preview dan satu untuk production.
3. **Tabel dan akun pertama:** `node tools/siapkan-server.mjs`, sekali untuk tiap database. Alamat database dan kata sandi tidak ditampilkan dan tidak disimpan.
4. **Vercel:** `vercel login`, impor repo dengan preset "Other", lalu isi variabel di bawah.

| Variabel | Perlu? | Status di Vercel |
|---|---|---|
| `DATABASE_URL` | Ya | Belum |
| `GEMINI_API_KEY` | Untuk AI | Belum |
| `GEMINI_MODEL`, `AI_DAILY_LIMIT` | Tidak | Belum |
| `OPENROUTER_API_KEY`, `OPENROUTER_VISION_MODEL` | Tidak | Belum; OpenRouter tetap mati |

Setelah itu: preview, periksa log, uji ulang, baru production.

## GitHub

- Repo: https://github.com/Azhar4409/simulasi-pajak (publik, masih kosong)
- Branch `main`, commit terakhir `7e012b7`, dua commit, keduanya baru ada di komputer
- Push: **gagal**. Percobaan pertama ditolak (403) karena Git memakai akun `bgazhar71-debug`; sekarang repo ini meminta login `Azhar4409`
- Seluruh riwayat sudah dipindai: tidak ada kunci API, alamat database, atau email pribadi
- Tidak diunggah: `.env`, cadangan, Excel, PDF, drawio, dua desain HTML lama, dan laporan kerja (sebagian memuat angka jurnal asli)

## Vercel

- URL proyek dan production: belum ada
- Build: `vercel build` berhasil di komputer lokal (Node.js 24, dua fungsi)
- Runtime di Vercel: belum diuji

## Backend

- **Aplikasi ini tidak memakai Express.** `server.js` memakai modul HTTP bawaan Node.js, jadi tidak perlu adapter. Kode yang sama dipakai lokal dan di Vercel.
- `/api/ai/*`: endpoint lama tetap ada, sekarang wajib login di hosting.
- `/api/app/*`: baru, untuk akun, pembukuan, cadangan, dan pemindahan data.
- Batas data sekali kirim 4,4 MB setelah dikompres (batas Vercel 4,5 MB).

## AI

- **Teks:** ditanya tarif PPN barang bukan mewah 2026, Asisten menjawab 11% dengan rujukan yang cocok. Tanpa kumpulan aturan aplikasi, model yang sama menjawab 12%. Jawaban AI tetap perlu diperiksa.
- **Vision:** nota uji berisi 3 barang, total Rp500.000, terbaca benar. Hasilnya hanya mengisi formulir; jumlah transaksi dan draf tidak berubah sampai pengguna menyimpan.
- Nota bertuliskan "tunai" diisi sebagai pembayaran Bank. Pengguna perlu memeriksa cara bayar.
- **OpenRouter:** mati tanpa kunci.
- Batas: 20 permintaan per menit per akun, 300 per hari untuk semua akun.

## Database

- **IndexedDB:** tetap dipakai aplikasi lokal. Tidak ada data yang dihapus, direset, atau dipindah otomatis.
- **PostgreSQL:** tabel untuk akun, sesi, perusahaan, hak akses, buku, salinan sebelum pemulihan, riwayat, dan pembatas.
- **Bentuk penyimpanan:** satu buku utuh per perusahaan berisi transaksi, akun, master, saldo awal, persediaan, bank, SPT, bukti potong, dan kunci periode. Jurnal dan laporan dihitung dari transaksi oleh mesin yang sudah ada, supaya tidak ada dua sumber angka.
- **Pemindahan:** lewat file cadangan lengkap di Pengaturan. ID dan isi dipertahankan, dan perusahaan yang sudah ada di server tidak ditimpa. Riwayat pajak ikut pindah.

Rekonsiliasi pemindahan, memakai salinan uji dari file jurnal pemilik:

| | Lokal | Server |
|---|---|---|
| Transaksi | 27 | 27 |
| Baris jurnal | 68 | 68 |
| Total debit | Rp771.321.950 | Rp771.321.950 |
| Total kredit | Rp771.321.950 | Rp771.321.950 |
| Laba fiskal | Rp11.767.500 | Rp11.767.500 |
| Saldo tiap akun dan persediaan | | Sama persis |

Data asli pemilik di browser belum dipindahkan.

## Keamanan

| Uji | Hasil |
|---|---|
| Kata sandi dan sidiknya tidak ada di jawaban API | Lulus |
| Kata sandi disimpan dengan bcrypt | Lulus |
| Kunci API dan akun demo tidak ada di berkas browser | Lulus |
| Kunci API tidak ada di riwayat Git | Lulus |
| Token sesi di cookie HttpOnly, Secure, SameSite=Strict | Lulus |
| Perusahaan lain tidak bisa dibaca, diubah, atau dicadangkan | Lulus |
| Staf tidak bisa memakai fungsi admin, cadangan, atau persetujuan | Lulus |
| Pembatas login, keluar, dan kedaluwarsa (8 jam) | Lulus |
| Panggilan API langsung tidak melewati izin | Lulus |
| Skrip jahat di 709 isian teks tidak berjalan di 55 layar | Lulus |

- Akun pertama dibuat pemilik lewat terminal. Tidak ada kata sandi bawaan di server.
- Petunjuk akun demo dihapus dari layar login. Akun simulasi lokal masih ada di kode sumber dan tidak berlaku di server.
- Tanpa database, hosting menolak dibuka, bukan jatuh ke mode tanpa login.

## Pengujian

- Tes otomatis: **245 lulus, 0 gagal, 0 dilewati** (patokan 230)
- 14 tes server juga lulus di PostgreSQL 19 sungguhan
- Browser: 63 layar tanpa galat, di data contoh dan di perusahaan hasil pemindahan
- Angka PPh Badan contoh dan jurnal pemilik di aplikasi lokal sama seperti sebelumnya
- Uji di URL Vercel: **belum bisa dilakukan**

## Keterbatasan

1. **Server tidak menghitung ulang jurnal.** Server memeriksa izin, kunci periode, dan urutan status. Pengguna berizin yang memanggil API langsung masih bisa menyimpan jurnal manual yang tidak seimbang.
2. **Semua yang punya akses menerima isi buku utuh.** Peran membatasi perubahan, bukan apa yang bisa dibaca, termasuk data pegawai.
3. **Simpan bersamaan di perusahaan yang sama:** yang kedua diminta memuat ulang, dan perubahan terakhirnya harus diisi lagi.
4. **Lampiran foto dan PDF ikut di dalam buku.** Perusahaan dengan banyak lampiran bisa melewati batas kirim; aplikasi akan memberi tahu.
5. Belum ada verifikasi dua langkah, lupa kata sandi lewat email, dan cadangan database terjadwal. Aktifkan cadangan di penyedia database.
6. Tampilan lama (`index-lama.html`) hanya tersedia di aplikasi lokal.
