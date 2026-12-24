# TAX-09: PPh Badan

**Status: PASS, dengan batasan.** PPh Badan dihitung dari laba fiskal dengan tarif menurut tahun pajaknya, dikurangi rugi tahun lalu dan pajak yang sudah dibayar atau dipotong. Semua layar memakai satu hitungan. PPh untuk usaha orang pribadi masih perkiraan kasar karena belum memakai PTKP.

Tanggal: 24 Desember 2026.

## Yang selesai

- **Tarif berversi** dari `tax.js`: 25% sampai 2019 dan 22% sejak 2020. Tarif separuh Pasal 31E ikut dihitung.
- **Kredit pajak:** PPh 25, PPh 22, PPh 23, dan potongan lain. Untuk PPh 22 dan PPh 23, layar menampilkan bagian yang sudah punya bukti potong.
- **Rugi tahun lalu:** yang tertua dipakai dulu, dan yang lewat 5 tahun tidak dipakai.
- **Skema PPh final 0,5%:** syaratnya diperiksa dari bentuk usaha, tanggal terdaftar NPWP, omzet tahun lalu, dan pilihan tarif umum. Aturan peralihan PP 20/2026 ikut diperiksa.
- **Setoran PPh final** muncul sebagai kewajiban bulanan dan bisa dicatat di Bayar pajak. Orang pribadi bebas sampai omzet Rp500 juta setahun.
- **Angsuran PPh 25 tahun berikutnya** diperkirakan dari hasil tahun ini.
- **Simulasi pajak:** tarif umum dibanding PPh final, batas omzet Rp4,8 miliar, dan angsuran. Omzet dan laba bisa diganti tanpa mengubah pembukuan.
- **Unduhan Excel:** perhitungan, koreksi, kredit pajak, rugi, dan dasar hukum.

## Akar masalah yang diperbaiki

| Masalah | Penyebab |
|---|---|
| Pajak kurang bayar terlalu besar bila pelanggan memotong PPh | Hanya setoran PPh 25 yang dikurangkan |
| PPh 25 Desember yang dibayar Januari hilang, sedangkan setoran Desember tahun sebelumnya ikut dihitung | Dipilih dari tanggal bayar, bukan masa pajaknya |
| Batas Pasal 31E hanya memakai penjualan | Seharusnya seluruh penghasilan, termasuk yang final dan di luar usaha |
| Skema PPh final tidak mengubah PPh Badan | Pilihannya hanya dipakai di jadwal setoran |
| Setoran PPh final tidak bisa dicatat | Jenis pajaknya tidak ada di form Bayar pajak |
| Rugi tahun PPh final terbawa ke tahun berikutnya | Skema tidak diperiksa saat tahun berganti |
| Kolom PPh 25 selalu Rp1.250.000 | Angka data contoh tertulis di layar |
| Simulasi memakai laba buku dan kesimpulan yang tetap | Punya rumus sendiri, terpisah dari PPh Badan |
| Tertulis PT boleh memakai PPh final 4 tahun | Seharusnya 3 tahun |

`evaluateUMKMEligibility` di `tax.js` menilai omzet tahun berjalan, sedangkan aturannya memakai omzet tahun sebelumnya. Fungsi itu masih dipakai `engine.js` dan tesnya, jadi tidak saya ubah. Tampilan aktif memakai `PphBadan.layakFinal`.

## Pengujian

Tes otomatis: **224 lulus, 0 gagal** (sebelumnya 205). Tambahannya 19 tes di `tests/pph_badan.test.js`. Pemuat di tiga berkas tes lama ditambah satu berkas karena mesin buku sekarang membutuhkannya. Isi tesnya tidak berubah.

Kasus negatif yang diuji: tanpa izin, skema tidak dikenal, tanggal terdaftar di masa depan, masa PPh final habis, tarif umum sudah pernah dipilih, omzet lewat batas, data belum lengkap, rugi kedaluwarsa, dan PPh 4(2) yang tidak boleh dikreditkan.

Contoh dalam penjelasan PP 55/2022 dan PP 20/2026 dipakai sebagai tes, misalnya koperasi yang terdaftar tahun 2023 tetap boleh sampai 2029.

Uji di browser:

- `Jurnal_Umum_Seragam_14_Des_2026.xlsx`: laba fiskal Rp11.767.500 dan PPh terutang Rp1.294.370. Belum ada kredit pajak.
- Data contoh: PPh terutang Rp6.652.690, kredit Rp13.750.000, dan lebih bayar Rp7.097.310.
- CV dengan PPh final: syarat ditolak dan diterima, setoran dicatat, lalu dimuat ulang. Perubahannya masuk ke riwayat pajak.
- Orang pribadi, dan PPh 23 pelanggan yang cocok dengan bukti potongnya.
- Admin bisa mengubah skema. Staf tidak melihat layar ini.
- 63 layar data contoh dibuka tanpa error. Layar PPh Badan dan Simulasi pas di lebar ponsel 390 piksel.
- Rekap pajak, SPT, setoran, ekualisasi, dan saldo data contoh sama dengan sebelum TAX-09.

## Berkas

- **Baru:** `web/pph-badan.js`, `tools/addon-badan.js`, `tests/pph_badan.test.js`
- **Diubah:** `src/core/web-book.mjs`, `tools/build-ui.mjs`, `tools/addon-fiskal.js`, `tools/addon-pajak.js`, `tools/addon-sp2dk.js`, `docs/CORE_ENGINE.md`, serta pemuat di `tests/tahun_buku.test.js`, `tests/tax_web.test.js`, dan `tests/bukti_potong.test.js`
- **Hasil build:** `index.html`, `web/app.js`, `web/style.css`
- **Tidak diubah:** `tax.js`, `engine.js`, `pajak.js`, `LegacyDataAdapter`

## Kekurangan dan risiko

1. **Orang pribadi dengan tarif umum** dihitung sebelum PTKP, jadi angkanya lebih besar dari yang seharusnya. Layar memberi tahu hal ini.
2. **Angsuran PPh 25** memakai rumus umum. Sisa rugi, penghasilan tidak rutin, bank, BUMN, dan perusahaan bursa punya cara hitung sendiri.
3. **PPh final 0,5% yang langsung dipotong pelanggan** belum dikurangkan otomatis dari setoran bulanan.
4. **PPh final** dihitung dari omzet setelah potongan penjualan, sedangkan aturannya sebelum potongan. Periksa bila ada diskon yang dicatat terpisah.
5. **Omzet pemilik dan PT perorangannya** harus digabung menurut PP 20/2026. Aplikasi belum menghitungnya.
6. **Omzet sebelum tanggal saldo awal** di tengah tahun belum masuk hitungan PPh final.
7. **Fasilitas lain,** misalnya tarif perusahaan terbuka atau pembebasan pajak, belum ada.
8. **Jurnal PPh terutang dan PPh 29** belum dibuat. Ini bagian TAX-11.
9. Syarat PPh final diperiksa di layar. Core hanya memeriksa izin dan bentuk datanya, dan pemeriksaannya berjalan di browser, bukan di server.

## Sumber

- PP 20/2026 dan PP 55/2022, teks lengkap dari [JDIH Kementerian Keuangan](https://jdih.kemenkeu.go.id)
- [SE-02/PJ/2015 tentang Pasal 31E](https://perpajakan.ddtc.co.id/sumber-hukum/peraturan-pusat/surat-edaran-direktur-jenderal-pajak-se-02pj2015)
- [Pajakku dan DJP: tanya jawab PP 20/2026](https://pajakku.com/artikel/rangkuman-tanya-jawab-webinar-pajakku-x-djp-ketentuan-baru-pph-umkm-pp-no-20-tahun-2026)
- [DDTC: angsuran PPh 25 nihil di tahun pertama beralih dari PPh final](https://news.ddtc.co.id/berita/nasional/1824789/ingat-angsuran-pph-25-nihil-di-tahun-pertama-beralih-dari-pph-final)
- [DDTC: penghitungan PPh 25 menurut PMK 81/2024](https://news.ddtc.co.id/berita/nasional/1810224/ada-penyesuaian-penghitungan-pph-pasal-25-apa-saja-yang-berubah)

## Langkah berikutnya

TAX-10 (SPT Tahunan dan lampirannya) bisa dimulai dan memakai hitungan ini.
