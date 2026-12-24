# TAX-06: Buku vs Coretax

**Status: PASS, dengan batasan.** Angka buku dan Coretax bisa dibandingkan, ditelusuri sampai transaksinya, dijelaskan, dan dikoreksi lewat persetujuan. Sisi Coretax berasal dari SPT yang dicatat pengguna dan daftar Excel atau CSV yang diunggah. Aplikasi tidak terhubung ke Coretax, dan format unduhan aslinya belum dipastikan.

Tanggal: 24 Desember 2026.

## Syarat penerimaan

| Syarat | Hasil | Bukti |
|---|---|---|
| Batas selisih Rp1.000 yang bisa diatur | Terpenuhi | Rp1 sampai Rp1.000.000 per perusahaan; perubahannya tercatat di Pengaturan pajak › Riwayat |
| Transaksi penyebab | Terpenuhi untuk PPN, PPh 22, 23, 4(2), 26, dan bukti potong pelanggan | Jumlah semua penyebab selalu sama dengan selisihnya |
| Rekomendasi | Terpenuhi | Setiap penyebab punya saran tindakan |
| Koreksi lewat persetujuan | Terpenuhi | Selalu masuk Kotak verifikasi, walaupun persetujuan otomatis aktif |
| Jurnal tidak berubah otomatis | Terpenuhi | Core menolak koreksi yang tidak melewati Kotak verifikasi |

## Yang selesai

- **Penyebab selisih** dipisah menjadi: nilai berbeda, beda masa, hanya ada di buku, hanya ada di Coretax, mungkin dobel di buku, nomor dobel di daftar, dan angka SPT yang tidak sama dengan daftarnya.
- **Tanpa daftar**, aplikasi hanya menyebut kemungkinan penyebab bila tepat satu kombinasi transaksi yang jumlahnya sama dengan selisih.
- **Usulan koreksi** mengisi jurnal koreksi dari transaksi asal. Pengguna memeriksa dan bisa mengubahnya sebelum dikirim. Tombolnya tidak muncul bila pasangan dokumennya belum pasti.
- **Bulan terkunci:** koreksi masuk ke bulan terbuka berikutnya setelah ada peringatan. Selisih bulan asal tetap tampil.
- **Penjelasan** menyimpan alasan, nilai selisih, penulis, waktu, dan riwayat. Bila selisihnya berubah, statusnya kembali "Beda".
- **Ekualisasi dan uji pajak** memakai batas selisih yang sama.

## Akar masalah yang diperbaiki

| Masalah | Penyebab |
|---|---|
| Transaksi dari Upload GL dan jurnal manual ikut di total, tetapi hilang saat ditelusuri | Penelusuran hanya membaca form jual, beli, dan biaya |
| Selisih yang sudah dijelaskan tidak pernah muncul lagi walaupun nilainya berubah | Penjelasan tidak menyimpan nilai selisih |
| Tagihan bulanan bernilai sama bisa dipasangkan dengan faktur bulan lain | Faktur pertama yang cocok langsung dipakai tanpa melihat masanya |
| Faktur dengan DPP nilai lain (11/12) dianggap berbeda walaupun PPN-nya sama | DPP dibandingkan langsung |
| Batas Rp1.000 tidak bisa diubah | Angkanya ditulis langsung di banyak tempat |

## Pengujian

Tes otomatis: **167 lulus, 0 gagal** (sebelumnya 153). Tambahannya 14 tes di `tests/cocok_coretax.test.js`.

Kasus negatif yang diuji: koreksi tanpa Kotak verifikasi, tanpa izin, periode terkunci, nomor dobel, pasangan meragukan, penjelasan tidak lengkap, riwayat diubah atau dihapus, dan batas selisih tidak valid.

Uji di browser:

- File `Jurnal_Umum_Seragam_14_Des_2026.xlsx`: 7 transaksi PPN keluaran dan 4 PPN masukan bulan Agustus sekarang bisa ditelusuri. Angka SPT dan daftar fakturnya dibuat untuk uji.
- Usulan koreksi PPN dan PPh 23 dari awal sampai disetujui, termasuk usulan yang diubah dulu dan bulan yang terkunci.
- Cadangan dan pemulihan mengembalikan daftar, penjelasan, dan batas selisih. Perusahaan lain tidak ikut berubah.
- Staf tidak melihat layar ini, dan perubahan lewat konsol browser ditolak.
- 63 layar data contoh dibuka tanpa error, dan layar ini pas di lebar ponsel 390 piksel.
- Angka data contoh sama dengan sebelum TAX-06, dan alur TAX-05 tetap berjalan.

## Berkas

- **Baru:** `web/cocok-coretax.js`, `tools/addon-cocok.js`, `tests/cocok_coretax.test.js`
- **Diubah:** `src/core/web-book.mjs`, `web/pajak-inti.js`, `web/bukti-potong.js`, `web/spt-masa.js`, `tools/build-ui.mjs`, `tools/addon-spt.js`, `tools/addon-pajak.js`, `docs/CORE_ENGINE.md`
- **Hasil build:** `index.html`, `web/app.js`, `web/style.css`
- **Tidak diubah:** `engine.js`, `tax.js`, `pajak.js`, `LegacyDataAdapter`

## Kekurangan dan risiko

1. **Format unduhan asli Coretax belum dipastikan.** Pembaca mengenali kolom nomor, tanggal, NPWP, nama, DPP, dan PPN atau PPh.
2. **PPh 21 dan PPh 25** hanya dibandingkan per total.
3. **Usulan koreksi otomatis** hanya untuk nilai yang berbeda. Transaksi yang belum ada di buku atau tercatat dua kali diperbaiki sendiri oleh pengguna.
4. **Akun lawan** diambil dari jurnal asal. Untuk transaksi tunai dipakai piutang atau utang usaha, karena uang yang sudah berpindah tidak berubah. Pengguna perlu memeriksanya.
5. **Faktur masukan yang dikreditkan melewati tahun buku** belum ditelusuri ke tahun berikutnya.
6. **Penjelasan lama** yang belum mencatat nilai selisih tampil sebagai "Beda" sampai disimpan ulang.
7. **Pembuat dan penyetuju koreksi** boleh orang yang sama bila perannya punya kedua izin, sama seperti transaksi lain.
8. Pemeriksaan core berjalan di browser, bukan di server.

## Langkah berikutnya

TAX-07 (ekualisasi dan SP2DK) bisa dimulai. TAX-04 masih menunggu contoh file dan spesifikasi resmi.
