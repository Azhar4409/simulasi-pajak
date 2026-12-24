# TAX-07: Ekualisasi dan SP2DK

**Status: PASS, dengan batasan.** Selisih buku dan SPT bisa ditelusuri dan dijelaskan, potensi SP2DK dihitung dari data, dan surat tanggapan bisa disusun, disetujui, diunduh, lalu dicatat pengirimannya. Aplikasi tidak mengirim surat ke kantor pajak. Susunan surat perlu dicocokkan dengan format resmi Lampiran II PMK 111/2025, karena teks lengkap lampirannya belum bisa diperoleh.

Tanggal: 24 Desember 2026.

## Syarat penerimaan

| Syarat | Hasil | Bukti |
|---|---|---|
| Selisih ditelusuri sampai transaksi | Terpenuhi bila datanya ada | Tanpa bukti, aplikasi menyatakan penyebabnya belum bisa ditunjukkan |
| Skor dan perkiraan pajak dari data | Terpenuhi | Ditampilkan sebagai perkiraan, bukan ketetapan |
| Tidak mengarang dasar hukum | Terpenuhi | Dasar hukum hanya diambil dari koleksi aturan aplikasi; ada tesnya |
| Tanggapan tidak dikirim tanpa persetujuan | Terpenuhi | Core menolak pencatatan kirim sebelum disetujui |
| AI tidak mengubah jurnal atau menetapkan kewajiban | Terpenuhi | AI hanya mengusulkan susunan kalimat; orang yang memilih memakainya |

## Yang selesai

- **KK ekualisasi:** setiap sel menampilkan penyebab dari daftar Coretax yang diunggah. Bila belum ada daftar, yang tampil hanya faktur yang belum dibuat, PPh yang belum dipotong, atau transaksi yang jumlahnya tepat sama dengan selisih.
- **Penjelasan selisih** menyimpan alasan, nilai, penulis, dan riwayat. Bila selisihnya berubah, statusnya kembali perlu ditelusuri.
- **Potensi SP2DK** memisahkan pajak dari bunga dan denda. Kurang lapor dan kurang setor untuk pajak yang sama dihitung sekali.
- **Surat SP2DK:** nomor, KPP, dan tanggal diisi dari surat asli. Batas jawaban dihitung 14 hari, dan perpanjangan 7 hari bisa dicatat. Batas yang dekat tampil di Beranda.
- **Draf jawaban** berisi angka dari pembukuan. Bagian yang belum diketahui ditandai `[Lengkapi: ...]`, dan surat tidak bisa disetujui selama tanda itu masih ada.
- **Setelah disetujui**, isi surat terkunci. Mengubahnya perlu membuka lagi surat dengan alasan. Bila pembukuan berubah, poin yang terkait diberi peringatan.
- **Unduhan:** surat Word dan data pendukung Excel (ekualisasi, transaksi, SPT, dan setoran).
- **Rapikan bahasa dengan AI** hanya muncul bila AI sudah dikonfigurasi, dan meminta persetujuan setiap kali dipakai. Nama yang tercatat di aplikasi dan nomor panjang disamarkan. Hasilnya ditolak bila angka berubah, atau bila ada dasar hukum maupun klaim baru yang terdeteksi.

## Akar masalah yang diperbaiki

| Masalah | Penyebab |
|---|---|
| Ekualisasi PPh 23 dan 4(2) serta ekualisasi per akun melewatkan Upload GL dan jurnal bebas | Hanya form jual, beli, dan biaya yang dibaca |
| Ekualisasi per akun di data contoh menunjukkan selisih PPN masukan Rp35,4 juta, seharusnya Rp59,4 juta | Pembelian aset Rp24 juta tidak ikut dihitung |
| Uji peredaran menganggap pelunasan dari jurnal bebas bukan kas masuk | Hanya form penerimaan yang dibaca |
| Transaksi yang tidak terkait tampil sebagai "perlu dicek" | Bila penyebab tidak ditemukan, delapan transaksi pertama ditampilkan |
| Penjelasan di KK ekualisasi tidak tersimpan, dan tombol unduh Word tidak berfungsi | Keduanya masih contoh tampilan |
| Surat memakai nomor dan tanggal SP2DK karangan | Ditulis langsung sebagai nilai bawaan |
| Denda SPT Tahunan Badan dihitung Rp100.000, dan SPT yang belum jatuh tempo ikut dihitung | Semua SPT selain PPN dianggap SPT masa, dan jatuh tempo tidak diperiksa |
| Tarif perkiraan tidak mengikuti aturan yang berlaku | Ditulis langsung di layar; sekarang diambil dari `tax.js` |

## Pengujian

Tes otomatis: **188 lulus, 0 gagal** (sebelumnya 167). Tambahannya 21 tes di `tests/sp2dk.test.js`.

Kasus negatif yang diuji: tanpa izin, urutan tahap dilompati, isi diubah setelah disetujui, nomor dobel, tanggal tidak valid, perpanjangan terlambat, surat atau riwayat dihapus, dan hasil AI yang mengubah fakta.

Uji di browser:

- File `Jurnal_Umum_Seragam_14_Des_2026.xlsx`: PPh 23 (dasar Rp3.500.000), PPh 4(2) (dasar Rp5.000.000), dan uji kas sekarang sesuai dengan rekap pajak. Angka SPT-nya dibuat untuk uji.
- Alur surat dari dicatat sampai selesai, lalu halaman dimuat ulang.
- Surat Word dibuka di Microsoft Word, dan isi Excel diperiksa.
- Admin bisa menyusun surat tetapi tidak bisa menyetujui, termasuk lewat konsol browser. Staf tidak melihat layar ini.
- Surat tidak muncul di perusahaan lain, dan cadangan bisa dipulihkan.
- 63 layar data contoh dibuka tanpa error. Layar baru pas di lebar ponsel 390 piksel.
- Rekap pajak, SPT, setoran, dan saldo data contoh sama dengan sebelum TAX-07. Yang berubah hanya ekualisasi per akun, seperti dijelaskan di atas.

Fitur AI diuji dengan jawaban tiruan, belum dengan layanan AI sungguhan.

## Berkas

- **Baru:** `web/sp2dk.js`, `tools/addon-sp2dk.js`, `tests/sp2dk.test.js`
- **Diubah:** `src/core/web-book.mjs`, `web/cocok-coretax.js` (satu pilihan alasan), `tools/build-ui.mjs`, `docs/CORE_ENGINE.md`, `pajak.js` (satu aturan baru, PMK 111/2025)
- **Hasil build:** `index.html`, `web/app.js`, `web/style.css`
- **Tidak diubah:** `engine.js`, `tax.js`, `LegacyDataAdapter`

## Kekurangan dan risiko

1. **Isi PMK 111/2025** diambil dari abstrak JDIH Kemenkeu dan kutipan DDTC, Ortax, dan Pajakku, bukan dari teks lengkapnya.
2. **Bunga** memakai tarif contoh 1,05% per bulan. Tarif resminya berubah tiap bulan dan belum disimpan per bulan.
3. **Skor risiko** memakai bobot aplikasi, bukan penilaian DJP. Batas laba kotor 8% juga patokan aplikasi.
4. **Penyebab selisih PPh 21** belum bisa ditelusuri per bukti potong.
5. **Lampiran** disebut di surat, tetapi berkasnya dikumpulkan sendiri oleh pengguna.
6. **Penyamaran untuk AI** hanya mengenali nama yang tercatat di aplikasi dan nomor panjang. Nama lain yang diketik di jawaban bisa ikut terkirim.
7. **Penyusun dan penyetuju** boleh orang yang sama bila perannya punya kedua izin.
8. **Pemulihan cadangan** memeriksa izin, tetapi tidak memeriksa ulang urutan tahap surat.
9. Pemeriksaan core berjalan di browser, bukan di server.

## Sumber

- [Abstrak PMK 111/2025, JDIH Kemenkeu](https://jdih.kemenkeu.go.id/api/download/93715701-9b8d-48fe-8e75-ee77988900a9/111%20Tahun%202025.pdf)
- [DDTCNews: jangka waktu tanggapan SP2DK](https://news.ddtc.co.id/berita/nasional/1816392/pmk-baru-jangka-waktu-tanggapi-sp2dk-bisa-diperpanjang-7-hari)
- [Ortax: perpanjangan waktu tanggapan](https://ortax.org/waktu-tanggapan-sp2dk-bisa-diperpanjang-bagaimana-caranya)
- [Pajakku: format surat tanggapan](https://pajakku.com/artikel/format-surat-tanggapan-sp2dk-terbaru-sesuai-pmk-1112025)

## Langkah berikutnya

TAX-08 (rekonsiliasi fiskal) bisa dimulai. TAX-04 masih menunggu contoh file dan spesifikasi resmi.
