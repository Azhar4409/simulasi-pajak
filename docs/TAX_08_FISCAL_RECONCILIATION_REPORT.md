# TAX-08: Rekonsiliasi fiskal

**Status: PASS, dengan batasan.** Laba di pembukuan bisa dibawa ke laba fiskal lewat koreksi yang diputuskan satu per satu, tertelusur sampai transaksi, dan dikunci dengan persetujuan. Kode koreksi mengikuti PER-11/PJ/2025 dari dua sumber sekunder yang isinya sama. Lampiran resminya belum dicocokkan langsung.

Tanggal: 24 Desember 2026.

## Yang selesai

- **Usulan koreksi** berasal dari jenis akun, kata di keterangan transaksi, selisih penyusutan, dan penjualan aset. Setiap usulan menampilkan nilai, dasar hukum, dan transaksinya.
- **Keputusan:** koreksi seluruhnya, sebagian, atau tidak dikoreksi. Koreksi sebagian dan yang ditolak wajib punya alasan. Penulis, waktu, dan riwayatnya tersimpan.
- **Otomatis dikoreksi:** sumbangan, PPh final yang dibebankan, sanksi pajak, dan bunga bank. Keputusannya tetap bisa diubah.
- **Koreksi tambahan** untuk hal yang tidak diusulkan aplikasi, misalnya amortisasi.
- **Kode dan sifat:** setiap koreksi punya kode FPO atau FNE dan ditandai beda tetap atau beda waktu.
- **Nilai yang berubah:** koreksi sebagian atau penolakan perlu ditinjau lagi bila nilai di buku berubah setelah diputuskan.
- **Persetujuan** mengunci semua koreksi. Membuka kembali perlu alasan. Bila pembukuan berubah setelah disetujui, muncul peringatan dengan angka lama dan baru.
- **PPh Badan** dan rugi yang dibawa ke tahun berikutnya memakai koreksi yang sama.
- **Unduhan Excel:** kertas kerja per akun, daftar koreksi, penyusutan, dan perhitungan.

## Akar masalah yang diperbaiki

| Masalah | Penyebab |
|---|---|
| Penyusutan pajak terus dihitung setelah umur aset habis atau aset dijual | Rumusnya hanya melihat bulan perolehan |
| Pilihan saldo menurun tidak berpengaruh | Pilihannya tersimpan, tetapi rumusnya selalu garis lurus |
| Satu biaya bisa dikoreksi dua kali | Koreksi per akun dan per kata kunci dijumlahkan begitu saja |
| PPh Badan di layar ini berbeda dari Rekap PPh Badan | Ada dua hitungan; yang di sini tidak memakai rugi tahun lalu |
| Saldo biaya yang berbalik ke kredit tetap menambah laba | Arah diambil dari jenis akun, bukan dari saldonya |
| Tidak diketahui siapa yang memutuskan dan alasannya | Hanya status dan nilai yang disimpan |
| Dasar hukum sewa yang sudah PPh final salah | Kata "PPh final" selalu dianggap pajak yang dibebankan |

`FISKAL_RULES` di `tax.js` memakai nomor kode yang berbeda dari PER-11/PJ/2025. Misalnya, FPO-08 di sana berarti penyusutan, padahal seharusnya sanksi. Daftar itu masih dipakai tampilan lama dan tesnya, jadi saya tidak mengubahnya dan menambahkan daftar baru `KODE_KOREKSI_FISKAL`.

## Pengujian

Tes otomatis: **205 lulus, 0 gagal** (sebelumnya 188). Tambahannya 17 tes di `tests/rekon_fiskal.test.js`.

Kasus negatif yang diuji: tanpa izin, tanpa alasan, nilai nol, negatif, atau melebihi nilai buku, kode yang tidak sesuai arah, riwayat diubah atau dihapus, dan koreksi diubah setelah disetujui, termasuk di tahun buku berikutnya.

Uji di browser:

- Perusahaan uji dengan jamuan, denda, biaya pribadi, sewa PPh final, aset dijual, dan rugi tahun lalu: dari usulan sampai disetujui, dimuat ulang, lalu dibuka kembali.
- Kertas kerja Excel dibuka. Jumlah per akunnya sama dengan laba buku dan laba fiskal di layar.
- Dua tahun buku: koreksi Rp3.000.000 di 2025 mengubah rugi yang dibawa ke 2026 dari Rp11.000.000 menjadi Rp8.000.000.
- `Jurnal_Umum_Seragam_14_Des_2026.xlsx` tidak menghasilkan usulan koreksi. Laba buku dan laba fiskalnya sama, Rp11.767.500.
- Admin bisa mengisi keputusan tetapi tidak bisa menyetujui, termasuk lewat konsol browser. Staf tidak melihat layar ini.
- 63 layar data contoh dibuka tanpa error, dan layar ini pas di lebar ponsel 390 piksel.
- Rekap pajak, SPT, setoran, ekualisasi, dan saldo data contoh sama dengan sebelum TAX-08.

## Berkas

- **Baru:** `web/rekon-fiskal.js`, `tools/addon-fiskal.js`, `tests/rekon_fiskal.test.js`
- **Diubah:** `tax.js` (daftar kode baru saja), `src/core/web-book.mjs`, `tools/build-ui.mjs`, `docs/CORE_ENGINE.md`
- **Hasil build:** `index.html`, `web/app.js`, `web/style.css`
- **Tidak diubah:** `engine.js`, `pajak.js`, `LegacyDataAdapter`

## Kekurangan dan risiko

1. **Kode koreksi** diambil dari Ortax dan Pajakku. FPO-03 tidak ada di kedua daftar itu, jadi tidak disediakan.
2. **Daftar nominatif** jamuan dan promosi belum bisa diisi di aplikasi. Pengguna menentukan sendiri bagian yang tidak punya daftar. Ini terkait L11A di TAX-10.
3. **Amortisasi** belum dihitung otomatis dan perlu ditambah sendiri.
4. **Biaya untuk penghasilan final** hanya diingatkan. Nilainya diisi pengguna.
5. **Kata kunci** bisa salah menebak atau melewatkan biaya yang keterangannya tidak jelas.
6. **Laba sebelum tanggal saldo awal** di tengah tahun belum punya usulan koreksi.
7. **Penyusutan dari Upload GL** hanya bisa dibandingkan bila daftar asetnya diisi. Aplikasi memberi peringatan bila jumlahnya tidak sama.
8. **Tarif PPh Badan** di layar masih tertulis tetap 22% dan 11%, bukan dari `tax.js`. Ini bagian TAX-09.
9. Pemeriksaan core berjalan di browser, bukan di server.

## Sumber

- [Ortax: kode penyesuaian fiskal di Coretax](https://ortax.org/catat-ini-kode-penyesuaian-untuk-rekonsiliasi-laporan-keuangan-di-coretax)
- [Pajakku: daftar kode koreksi fiskal](https://pajakku.com/artikel/daftar-kode-koreksi-fiskal-di-spt-tahunan-badan-coretax)
- [PMK 72 Tahun 2023 tentang penyusutan](https://peraturan.go.id/files/permenkeu-no-72-tahun-2023.pdf)

## Langkah berikutnya

TAX-09 (PPh Badan) bisa dimulai dan memakai laba fiskal dari sini.
