# TAX-03: Pemotongan dan Bukti Potong

**Status: PASS.** Setiap PPh yang dipotong di transaksi yang disetujui punya bukti potong dengan data, status, dan riwayat sendiri. Nomor resminya hanya berasal dari Coretax dan harus dikonfirmasi pengguna.

Tanggal: 24 Desember 2026.

## Syarat penerimaan

| Syarat | Hasil | Bukti |
|---|---|---|
| Identitas, objek, dasar pajak, tarif, nominal, nomor, dan tanggal | Terpenuhi | Rincian di layar Pemotongan & bukti potong |
| Status draft, siap, diterbitkan, dibatalkan | Terpenuhi | Urutan status dijaga di layar dan di core |
| Terhubung ke transaksi dan jurnal | Terpenuhi | Jumlah PPh sama dengan rekap mesin; tombol Buka jurnalnya |
| Validasi | Terpenuhi | Data wajib harus lengkap sebelum bisa ditandai siap |
| Nomor kembar dicegah | Terpenuhi | Ditolak di layar dan di core; nomor yang dibatalkan tidak bisa dipakai lagi |
| Tidak mengklaim terbit tanpa konfirmasi | Terpenuhi | Nomor yang diisi dari layar lain berstatus "Nomor belum dikonfirmasi" |

## Yang selesai

- **Layar Pemotongan & bukti potong:** ringkasan, filter masa, jenis, dan status, pencarian, rincian, serta PPh yang dipotong pihak lain.
- **Sumber data:** form Biaya, jurnal lengkap, jurnal manual, dan Upload GL. Draf tidak dihitung.
- **PPh 21:** satu bukti potong per pegawai bila rincian pegawainya diisi dan jumlahnya sama dengan potongan di buku.
- **Pemeriksaan:** NPWP perusahaan dan penerima, kode objek, kecocokan kode dengan pasal dan tarif, dasar pajak, dan tanggal.
- **Pembatalan:** wajib beralasan. PPh di buku tidak ikut berubah. Penggantinya mulai lagi dari draft.
- **Transaksi yang berubah** setelah bukti potong terbit ditandai. Menghapus transaksinya ditolak sampai bukti potong dibatalkan.
- **Periode terkunci:** bukti potong tetap bisa dilengkapi, nilai transaksinya tidak bisa diubah.

## Akar masalah yang diperbaiki

| Masalah | Penyebab |
|---|---|
| Bukti potong tidak punya status | Hanya ada satu kolom nomor di transaksi |
| Kode objek yang belum pasti diisi "jasa konsultan" | Ada kode bawaan. Di layar ini pengguna harus memilih, dan pilihannya dipakai di cetakan dan XML BPPU |
| Satu nomor bisa dipakai beberapa transaksi | Tidak pernah diperiksa |
| Beberapa pegawai berbagi satu nomor | Nomor menempel di transaksi, bukan di bukti potongnya |

## Pengujian

Tes otomatis: **141 lulus, 0 gagal**, termasuk 12 tes baru di `tests/bukti_potong.test.js`.

Kasus negatif yang diuji: draf, transaksi luar tahun, data kurang, tarif tidak berlaku, kode objek salah pasal, nomor kembar, nomor terlalu pendek, tanggal salah, tanpa konfirmasi, tanpa izin, riwayat diubah, dan periode terkunci.

Uji di browser:

- File `Jurnal_Umum_Seragam_14_Des_2026.xlsx`: dua bukti potong, PPh 23 sebesar 70.000 dan PPh 4(2) sebesar 500.000, sama dengan rekap.
- Alur draft, siap, terbit, lalu batal tetap tersimpan setelah halaman dimuat ulang.
- Staf tidak melihat layar ini, dan perubahan lewat konsol browser ditolak core.
- Cadangan dan pemulihan mengembalikan bukti potong dan data tahun buku yang sama.
- 62 layar dibuka tanpa error. Layar ponsel 390 piksel tidak melebar.
- Angka data contoh sama dengan sebelum perubahan.

## Berkas

- **Baru:** `web/bukti-potong.js`, `tools/addon-bupot.js`, `tests/bukti_potong.test.js`
- **Diubah:** `src/core/web-book.mjs`, `tools/build-ui.mjs`, `tools/addon-pajak.js`, `docs/CORE_ENGINE.md`
- **Hasil build:** `index.html`, `web/app.js`, `web/style.css`
- **Tidak diubah:** `engine.js`, `tax.js`, `pajak.js`, `LegacyDataAdapter`

## Kekurangan dan risiko

1. **Daftar kode objek** berasal dari COA di aplikasi dan belum dicocokkan dengan daftar resmi DJP. Pastikan kodenya di Coretax sebelum menerbitkan.
2. **Cetakan dan XML BPPU** masih memakai kode bawaan bila kode objeknya belum dipilih, dan belum membatasi isinya pada bukti potong yang siap. Dikerjakan di TAX-04.
3. **NPWP 15 angka** di cetakan dan XML dilengkapi nol di belakang. Aturannya perlu diperiksa di TAX-04. Layar bukti potong meminta 16 angka.
4. **Gaji yang dibayar beberapa kali sebulan** tampil per pembayaran, dengan peringatan. Satu nomor BPMP boleh dipakai untuk pegawai dan masa yang sama.
5. **Buku vs Coretax** baru mencocokkan bukti potong dari form Biaya, belum dari jurnal. Dikerjakan di TAX-06.
6. **Pemulihan cadangan** memeriksa izin dan bentuk data, tetapi tidak memeriksa ulang urutan status bukti potong.
7. Pemeriksaan core berjalan di browser, bukan di server.
8. Di perusahaan contoh, pembatasan izin bukti potong sengaja longgar seperti data contoh lainnya.

## Langkah berikutnya

TAX-04: cetakan Excel converter dan XML, mulai dari nomor 2 dan 3 di atas. Spesifikasi resmi DJP perlu dipastikan lebih dulu.
