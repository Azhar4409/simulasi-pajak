# DEPLOY-FINAL: Laporan Kesiapan Produksi

Tanggal: 24 Desember 2026. Cabang `main`, commit lokal. Belum ada push ke GitHub dan belum ada deploy ke Vercel.

## Kesimpulan

**Belum siap produksi.** Semua kekurangan P0 dan P1 di kode yang ditemukan audit sudah diperbaiki dan diuji. Yang tersisa butuh akun Anda: database PostgreSQL, push GitHub, deploy Preview, lalu uji langsung di Preview.

| Area | Status | Alasan |
|---|---|---|
| FRONTEND | PASS | Semua layar dibuka tanpa galat, lokal dan dari hasil build |
| BACKEND | PASS | Diuji lokal, dengan PostgreSQL asli, dan dari hasil `vercel build` |
| AI TEXT | PARTIAL | Gemini menjawab sungguhan dari lokal; belum diuji di Vercel Preview |
| AI VISION | PARTIAL | Nota dibaca sungguhan dari lokal; belum diuji di Vercel Preview |
| LOCALDB | PASS | Mode lokal tetap berjalan; IndexedDB tidak direset atau diubah |
| CENTRAL DATABASE | BLOCKED | Kode lulus di PostgreSQL lokal; database produksi belum dibuat |
| SECURITY | PASS | 18 butir audit diperiksa; batasannya ada di bawah |
| MULTI-USER | PASS | Dua pengguna bersamaan diuji di browser; belum diuji di internet |
| DATA INTEGRITY | PASS | Jurnal diperiksa di server; satu batasan pada saldo awal |
| VERCEL COMPATIBILITY | PARTIAL | Build lokal berhasil dan hasilnya jalan; runtime Vercel belum diuji |
| PRODUCTION READINESS | BLOCKED | Menunggu langkah manual di bawah |

## 1. Temuan dan perbaikan

| Tingkat | Temuan | Penyebab | Perbaikan |
|---|---|---|---|
| P0 | Server menerima jurnal tidak seimbang dari panggilan API langsung | Jurnal hanya dihitung di browser | Server menghitung ulang jurnal sebelum menyimpan dan menolak yang tidak sah |
| P0 | Semua peran menerima seluruh isi buku, termasuk NIK dan gaji | Izin hanya memeriksa penulisan | Tiga izin baca baru; data disamarkan di server sebelum dikirim |
| P1 | Bentrok simpan menghapus isian pengguna | Layar dimuat ulang saat ditolak | Isian ditahan di layar dan bisa digabung dengan data terbaru |
| P1 | Jaringan putus membatalkan isian | Gagal kirim dianggap ditolak | Isian ditahan dan dicoba lagi otomatis |
| P1 | Semua lampiran ikut di setiap penyimpanan | Foto tertanam di dalam buku | Lampiran dikirim satu per satu ke tabel sendiri |
| P1 | Nota tunai tercatat sebagai Bank | AI hanya ditanya lunas atau belum | Cara bayar dibaca khusus; yang tidak jelas wajib dipilih |
| P1 | Hasil scan langsung jadi jurnal bila persetujuan otomatis aktif | Tidak ada pengecualian | Scan selalu masuk Kotak verifikasi, juga dijaga server |
| P2 | Tanggal 05/11 di nota bisa terbaca 11 Mei | Urutan hari/bulan tidak disebut ke AI | Urutan tanggal Indonesia ditambahkan ke instruksi |

### Integritas jurnal

Server memakai mesin jurnal yang sama dengan layar. Teksnya diambil saat build dari sumber yang sama dan tarifnya dari `tax.js`, jadi tidak ada rumus kedua. Mesin yang dipakai tampilan sekarang berada di `web/app.js`; `engine.js` adalah mesin tampilan lama dan tidak diubah. Jurnal server dan layar dibandingkan baris demi baris: data contoh dengan tiga pengaturan persediaan dan PKP (333, 333, dan 322 jurnal) serta file jurnal Anda (27 jurnal) semuanya sama persis.

Yang ditolak server:

- debit dan kredit berbeda Rp 1 atau lebih, misalnya debit 10.000.000 dan kredit 8.000.000
- nilai negatif, bukan angka, jurnal kosong, atau jurnal bernilai nol
- akun yang tidak ada di perusahaan itu, tanggal tidak sah, atau tanggal di luar tahun buku
- transaksi yang sama persis, ID ganda, dan pelunasan yang melebihi tagihan atau menunjuk nota yang tidak ada
- perubahan pada periode terkunci dan penguncian saldo awal yang belum seimbang

Pemeriksaan berlaku untuk simpan, buat perusahaan, pulihkan cadangan, dan pemindahan. Semuanya berjalan dalam satu transaksi database. Transaksi lama yang sudah timpang tidak menghalangi penyimpanan lain, tetapi tidak bisa diubah tanpa diperbaiki. Waktu periksa untuk 10.000 transaksi sekitar 0,5 detik di komputer ini.

### Izin baca

| Peran | Nama dan rincian gaji | NPWP/NIK dan alamat lawan transaksi | Lampiran | Cadangan |
|---|---|---|---|---|
| Direktur, Admin | Ya | Ya | Ya | Unduh dan pulihkan |
| Manager Finance | Ya | Ya | Ya | Unduh |
| Staff Finance | Disamarkan | Ya | Ya | Tidak |
| Pihak lain | Disamarkan | Disamarkan | Tidak | Tidak |

Dasbor, pencarian, detail, dan ekspor dibuat dari data yang sudah disamarkan. Saat peran terbatas menyimpan, server mengembalikan isi aslinya dulu, jadi data tersamar tidak menimpa data asli. Peran "Akuntan" dan "Konsultan" tidak ada di aplikasi ini, dan tidak ada peran yang diubah.

### Lampiran

JPG, PNG, WebP, dan PDF, maksimal 3 MB per berkas. Jenisnya diperiksa dari isi berkas. Berkas disimpan di PostgreSQL, jadi tidak perlu layanan penyimpanan tambahan. Cadangan tetap memuat isi lampiran dan bisa dibuka di aplikasi lokal. Pemindahan yang terputus dilanjutkan dengan memilih file yang sama. Lampiran lama tidak pernah dihapus otomatis.

### Berkas

- Baru: `server/jurnal.mjs`, `server/mesin.js` (hasil build), `server/samaran.mjs`, `server/lampiran.mjs`, `web/gabung.mjs`, `tests/server_final.test.js`
- Diubah: `server/app-api.mjs`, `server/schema.sql`, `src/core/{web-book,core-api,permissions}.mjs`, `web/{bridge,server-core}.mjs`, `web/masuk.css`, `ai.js`, `server.js`, `tools/{build-ui.mjs,addon.js}`, `README.md`, `docs/CORE_ENGINE.md`
- Hasil build: `web/app.js`

## 2. Keamanan

| Butir | Hasil |
|---|---|
| Kata sandi polos, hash di jawaban API | Tidak ada; bcrypt cost 12 |
| Kunci API di frontend, rahasia di Git | Tidak ditemukan di `public/` maupun berkas repo |
| Cookie, keluar, masa sesi | HttpOnly, Secure, SameSite=Strict, 8 jam; sesi mati di server saat keluar |
| Batas percobaan masuk | Per akun dan alamat |
| Peran, isolasi perusahaan, izin baca, cadangan | Diperiksa di server; panggilan API langsung ditolak |
| Periode terkunci, jurnal timpang, posting ganda | Ditolak server |
| XSS dan SQL | 762 isian berbahaya di 55 layar, 0 yang berjalan; semua query berparameter |
| Unggahan berbahaya | HTML dan SVG ditolak, termasuk yang menyamar sebagai gambar |
| Paket pihak ketiga | `npm audit`: 0 kerentanan pada paket produksi |

## 3. AI

- **Teks:** Gemini menjawab 11% untuk PPN efektif barang bukan mewah, dengan rujukan aturan yang cocok.
- **Vision:** cara bayar pada nota uji tunai, transfer, QRIS, dan tanpa keterangan dikenali benar. Sesudah perbaikan tanggal, 5 dari 5 nota yang terjawab benar tanggalnya; satu permintaan ditolak Gemini karena batas pemakaian dan dilaporkan apa adanya.
- **Cara bayar:** tunai ke Kas, transfer ke Bank, tempo ke Utang. Kartu dan QRIS mengikuti pilihan di Pengaturan. Bila belum disetel atau tidak jelas, pengguna harus memilih.
- **Diuji dengan jawaban tiruan:** lambat, HTTP 503, jawaban rusak, kunci salah, tanpa login, batas per menit, batas harian, dan permintaan ganda.
- AI tidak bisa menulis ke buku. OpenRouter tetap mati bila kuncinya tidak diisi.

## 4. Database

- Tabel baru: `attachments`. Kolom baru: `companies.mask_key`. `server/schema.sql` aman dijalankan ulang dan tidak menghapus data.
- Pemindahan data uji dari cadangan lokal ke PostgreSQL lokal cocok: isi, 27 transaksi, debit = kredit = 771.321.950, saldo per akun, persediaan, dan PPh.
- Data asli Anda tidak dipindahkan. Pemindahan hanya berjalan bila Anda memilih filenya di Pengaturan, dan data lokal tidak dihapus.

## 5. Tes

| Tes | Total | Lulus | Gagal | Dilewati |
|---|---|---|---|---|
| Semua (`node --test tests/*.test.js`) | 259 | 259 | 0 | 0 |
| Di antaranya tes lama | 245 | 245 | 0 | 0 |
| Di antaranya tes baru | 14 | 14 | 0 | 0 |
| Tes server diulang di PostgreSQL asli | 28 | 28 | 0 | 0 |

Satu hal pada tes lama: transaksi contoh di `tests/server_app.test.js` tidak punya baris jurnal, sehingga sekarang memang ditolak. Contohnya dilengkapi dengan akun, cara bayar, dan baris. Hasil yang diharapkan tidak diubah.

Diuji juga di browser, termasuk dari hasil `vercel build`: dua pengguna menyimpan bersamaan, jaringan putus, jawaban server hilang, dan sesi berakhir di tengah kerja. Keenam draf uji utuh dan tidak ada ID ganda.

## 6. Batasan yang masih ada

1. **Nominal gaji per transaksi tetap terlihat** oleh Staff dan Pihak lain, tanpa nama. Bila disembunyikan, buku besar mereka tidak seimbang. Di usaha dengan sedikit pegawai, orangnya mungkin masih bisa ditebak.
2. **Saldo awal boleh belum seimbang** selama masih diisi. Server baru menolaknya saat dikunci. Kunci saldo awal sebelum aplikasi dipakai sungguhan.
3. **Mode lokal** hanya diperiksa di browser. Jangan dipakai sebagai sistem bersama.
4. **Isian yang tertahan** disimpan sementara di tab browser sampai terkirim, dibuang, atau tab ditutup.
5. **Ekspor laporan** tidak punya izin sendiri, karena dibuat dari data yang sudah ada di layar pengguna.
6. **Cadangan database otomatis** belum ada. Aktifkan di penyedia database.
7. Satu buku dikirim utuh, maksimal sekitar 4,3 MB setelah dipadatkan, di luar lampiran. Buku berisi 10.000 transaksi berukuran 1,4 MB sebelum dipadatkan.

## 7. Langkah manual Anda

1. **GitHub:** masuk dengan akun pemilik repo, lalu push `main`.
2. **PostgreSQL:** buat dua database terpisah untuk Preview dan Production, lalu aktifkan cadangan otomatis.
3. **Tabel dan akun:** jalankan `node tools/siapkan-server.mjs` untuk tiap database. Kata sandi Direktur Anda buat sendiri di sana.
4. **Vercel:** impor repo dengan preset "Other", lalu isi variabel.
5. **Uji di Preview:** login, simpan, lampiran, satu pertanyaan AI, dan satu foto nota. Baru setelah itu AI bisa dinyatakan aktif.
6. **Pindahkan data:** unduh cadangan lengkap dari aplikasi lokal, pilih di Pengaturan aplikasi server, lalu cocokkan laporannya.
7. **Production:** lanjutkan hanya bila langkah 5 dan 6 cocok.

| Variabel | Wajib | Status |
|---|---|---|
| `DATABASE_URL` | Ya | Belum ada |
| `GEMINI_API_KEY` | Untuk AI | Ada di komputer lokal, belum di Vercel |
| `GEMINI_MODEL`, `AI_DAILY_LIMIT` | Tidak | Ada nilai bawaan |
| `OPENROUTER_API_KEY`, `OPENROUTER_VISION_MODEL` | Tidak | Mati bila kosong |
