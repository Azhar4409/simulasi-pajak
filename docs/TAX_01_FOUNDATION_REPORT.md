# TAX-01: Foundation & Data Readiness

**Status: PASS.** Data transaksi terbaca mesin pajak dengan benar. Tanggal posisi mengikuti hari ini dan tahun buku bisa dipilih. Data contoh Toko Sinar Jaya sengaja tetap di 14 Desember 2026.

Tanggal: 24 Desember 2026. Kondisi awal ada di `TAX_IMPLEMENTATION_BASELINE.md`.

## Syarat penerimaan

| Syarat | Hasil | Bukti |
|---|---|---|
| Data sumber terpetakan ke pajak | Terpenuhi | Jual, beli, biaya, jurnal lengkap, Upload GL, jurnal manual dan koreksi masuk rekap |
| Identitas sumber bisa ditelusuri | Terpenuhi | Setiap angka membawa nomor transaksi, voucher, dan tautan ke jurnalnya |
| Tidak dihitung dua kali | Terpenuhi | PPN masukan yang sudah dipindahkan di file unggahan tidak dipindahkan lagi |
| Periode dapat dipilih | Terpenuhi | Bulan dan tahun buku bisa dipilih; diuji dengan tanggal 24 Desember 2026, 5 Januari 2027, dan 10 Februari 2027 |
| Data antarperusahaan tidak bercampur | Terpenuhi | Buku disimpan per perusahaan; tes core |
| Perubahan parameter punya riwayat | Terpenuhi | Tab Riwayat di Pengaturan pajak; tetap ada setelah cadangan dan pemulihan |
| Saldo dan jurnal lama tidak berubah | Terpenuhi | Potret angka data contoh sebelum dan sesudah sama, selain kolom baru `jln` yang bernilai 0 |

## Yang selesai

- Tarif PPN dan PPh diambil dari `tax.js` menurut tanggal transaksi.
- Pajak di jurnal bebas dan hasil Upload GL dibaca dari akun pajaknya. Bila tidak pasti, transaksi ditandai untuk dicek.
- Upload GL membawa nama partner, nomor faktur, nomor bukti potong, dan NTPN bila kolomnya ada.
- Layar Pengaturan pajak: kesiapan data (12 pemeriksaan), profil, tarif, akun dan objek, riwayat.
- Kunci periode diperiksa di `src/core`, bukan hanya di layar.
- NPWP disamarkan di riwayat dan pemeriksaan.
- Tahun buku: saldo awal tahun berikutnya dihitung dari saldo akhir, tidak disimpan terpisah, jadi tidak bisa berbeda atau tercatat dua kali.

## Akar masalah yang diperbaiki

| Masalah | Penyebab |
|---|---|
| Jurnal Upload GL tidak menghasilkan pajak | Mesin hanya membaca form jual, beli, dan biaya |
| Bukti potong PPh 22 dan 26 bernama PPh 4(2) | Semua jenis selain PPh 21 dan 23 disebut PPh 4(2) |
| Nomor bukti potong muncul tanpa pernah terbit | Nomor dibuat aplikasi. Sekarang hanya tersisa di data contoh |
| Kunci periode bisa dilewati | Pemeriksaan hanya ada di layar |
| Pemeriksaan menyebut "Siap" padahal nomor faktur kosong | Hanya form pembelian yang diperiksa; jurnal unggahan terlewat |

## Pengujian

Tes otomatis: **141 lulus, 0 gagal** (baseline 101; tidak ada tes lama yang dihapus). Angka ini termasuk 12 tes TAX-03.

| File | Baseline | Sekarang |
|---|---:|---:|
| accounting | 26 | 26 |
| tax | 25 | 25 |
| core | 17 | 17 |
| tax_web (baru) | – | 16 |
| tahun_buku (baru) | – | 9 |
| bukti_potong (baru, TAX-03) | – | 12 |
| ai | 13 | 13 |
| web_book | 5 | 8 |
| bank_excel_import | 6 | 6 |
| bank_ai_import | 3 | 3 |
| real_data_mode | 3 | 3 |
| scan_verifikasi | 3 | 3 |

Uji di browser:

- Staf tidak bisa menyetujui transaksi atau mengubah parameter pajak, termasuk lewat konsol browser.
- Dokumen di periode terkunci tidak bisa diubah lewat konsol; nomor bukti potongnya tetap bisa dilengkapi.
- Tahun 2027 dibuka dari buku 2026: kas, aset, liabilitas, dan ekuitas awal sama persis dengan saldo akhir 2026; transaksi 2027 tidak mengubah 2026.
- 60 layar dibuka pada data contoh, perusahaan kosong, dan perusahaan non-PKP tanpa error.

## Berkas

- **Baru:** `web/pajak-inti.js`, `web/tahun-buku.js`, `tools/addon-pajak.js`, `tools/teks-tahun.mjs`, `tests/tax_web.test.js`, `tests/tahun_buku.test.js`
- **Diubah:** `tools/build-ui.mjs`, `src/core/web-book.mjs`, `web/bridge.mjs`, `tests/web_book.test.js`, `docs/CORE_ENGINE.md`
- **Hasil build:** `index.html`, `web/app.js`, `web/style.css`
- **Tidak diubah:** `engine.js`, `tax.js`, `pajak.js`, `LegacyDataAdapter`

## Kekurangan dan risiko

1. **Pergantian tahun.** Saldo per akun terbawa ke tahun berikutnya, tetapi rincian nota lama tergabung di "Saldo awal". Halaman yang dibiarkan terbuka melewati tengah malam baru memakai tanggal baru setelah dimuat ulang.
2. **Belum ada validasi di server.** Izin dan kunci periode diperiksa di lapisan core dalam browser. Pengguna yang menguasai perangkatnya masih bisa mengubah penyimpanan browser langsung.
3. **Setoran di jurnal bebas** hanya diakui bila keterangannya menyebut masa, misalnya "masa Agustus 2026". Selain itu ditandai untuk dicek.
4. **Jurnal koreksi** dihitung di masa tanggal jurnalnya. Pembetulan SPT masa asal belum otomatis.
5. **Akun 2191-09** (PPN jasa luar negeri) belum dipetakan ke COA Coretax. Aplikasi menandainya bila akun itu dipakai.
6. **Isi aturan di `tax.js`** tidak diperiksa ulang ke naskah peraturan pada batch ini.

## Langkah berikutnya

Gate TAX-01 lolos. Lanjut ke TAX-02 dan TAX-03.
