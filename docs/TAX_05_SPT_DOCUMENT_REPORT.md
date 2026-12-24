# TAX-05: SPT Masa dan Dokumen Resmi

**Status: PARTIAL.** Tahap SPT Masa, pembayaran, pelaporan, dan nomor resmi sudah bekerja dan diuji. Dua hal belum: SPT, BPE, dan bukti setor belum bisa dibaca langsung dari file Coretax, dan TAX-04 (converter dan XML) dilewati atas permintaan pengguna.

Tanggal: 24 Desember 2026.

## Syarat penerimaan

| Syarat | Hasil | Bukti |
|---|---|---|
| Impor nomor faktur dan bukti potong | Terpenuhi | Daftar Excel atau CSV dicocokkan, lalu nomornya diisi ke transaksi |
| SPT induk | Terpenuhi | Angka buku dan angka yang dilaporkan disandingkan per pos |
| Lampiran | **Sebagian** | Daftar faktur dan bukti potong dengan kolom sederhana; format asli Coretax belum dipastikan |
| Kode billing, NTPN, dan BPE | Terpenuhi | Diketik pengguna, formatnya diperiksa, nomor kembar ditolak |
| Tahap dibedakan | Terpenuhi | Draft, siap ekspor, diunggah, dibayar, dilaporkan, ditolak |
| Ekspor XML tidak dianggap lapor | Terpenuhi | "Dilaporkan" hanya bila ada nomor BPE dan konfirmasi |
| Tidak mengklaim terhubung ke Coretax | Terpenuhi | Dijelaskan di layar |

## Yang selesai

- **Layar SPT Masa:** ringkasan, filter masa dan tahap, rincian, pembayaran, nomor resmi, dan riwayat untuk PPN, PPh Unifikasi, dan PPh 21/26.
- **Dibayar** dihitung dari setoran di buku. Kode billing saja belum berarti dibayar.
- **SPT kurang bayar** tidak bisa dicatat lapor selama belum ada setoran sama sekali.
- **Ditolak** wajib beralasan, lalu bisa diajukan lagi.
- **Pembetulan** menyimpan versi yang pernah dilaporkan. Keterlambatan tetap dihitung dari tanggal lapor pertama.
- **Nomor dari Coretax** hanya diisi bila nama dan nilainya cocok dan tidak ada transaksi yang mirip. Bukti potong tetap menunggu konfirmasi sesuai TAX-03.

## Akar masalah yang diperbaiki

| Masalah | Penyebab |
|---|---|
| SPT bisa tercatat dilaporkan tanpa nomor BPE | Nomor BPE tidak wajib |
| Pembetulan menghapus SPT lama dan membuatnya tampak terlambat | Catatan lama ditimpa beserta tanggal lapornya |
| Nomor faktur, bukti potong, dan BPE karangan bisa masuk perusahaan sungguhan | Tombol isian contoh aktif di semua perusahaan. Sekarang hanya di Toko Sinar Jaya |
| Kotak unggah SPT tidak melakukan apa pun | Hanya gambar dari desain; sekarang dihapus |

## Pengujian

Tes otomatis: **153 lulus, 0 gagal**, termasuk 12 tes baru di `tests/spt_masa.test.js`.

Kasus negatif yang diuji: tahap dilompati, tanpa BPE, BPE karangan atau kembar, tanggal salah, kurang bayar tanpa setoran, bukti potong masih draft, NTPN dan kode billing kembar, riwayat diubah, tanpa izin, dan pasangan nomor yang meragukan.

Uji di browser:

- File `Jurnal_Umum_Seragam_14_Des_2026.xlsx`, masa Agustus: PPN 887.975 dan PPh Unifikasi 570.000, keduanya terbaca sudah dibayar.
- Alur draft sampai dilaporkan, lalu pembetulan, tetap tersimpan setelah halaman dimuat ulang.
- Impor daftar faktur dan bukti potong, kode billing, setoran, serta cadangan dan pemulihan.
- Staf tidak melihat layar ini, dan perubahan lewat konsol browser ditolak core.
- 63 layar dibuka tanpa error di data contoh dan perusahaan dari file jurnal.
- Angka data contoh sama dengan sebelum TAX-05.

Skenario browser TAX-01 sampai TAX-03 tidak diulang satu per satu. Tes otomatisnya diulang dan lulus.

## Berkas

- **Baru:** `web/spt-masa.js`, `tools/addon-spt.js`, `tests/spt_masa.test.js`
- **Diubah:** `src/core/web-book.mjs`, `web/tahun-buku.js`, `tools/build-ui.mjs`, `tools/addon-pajak.js`, `tools/addon-bupot.js`, `docs/CORE_ENGINE.md`
- **Hasil build:** `index.html`, `web/app.js`, `web/style.css`
- **Tidak diubah:** `engine.js`, `tax.js`, `pajak.js`, `LegacyDataAdapter`

## Kekurangan dan risiko

1. **File asli Coretax belum bisa dibaca.** Angka SPT, BPE, dan NTPN diketik pengguna. Dibutuhkan contoh file untuk membuat pembacanya.
2. **TAX-04 belum dikerjakan.** XML dan cetakan yang ada belum diverifikasi, jadi jangan dipakai untuk lapor. "Siap ekspor" berarti datanya lengkap, bukan XML-nya sudah benar.
3. **Format nomor BPE** tidak dicocokkan dengan pola resmi; hanya diperiksa panjang minimal dan kembarnya.
4. **Setoran sebagian** tidak menahan pencatatan lapor, karena angka di Coretax bisa berbeda dari buku. Sisanya tetap ditampilkan.
5. **Lampiran rincian PPh 21** belum dicocokkan per pegawai.
6. **SPT Tahunan** masih memakai form lama. Dikerjakan di TAX-10.
7. **Nomor faktur kembar** di dua penjualan belum ditolak, karena satu faktur bisa mencakup beberapa invoice. Impor otomatis tidak mengisi nomor yang sudah terpakai.
8. Pemeriksaan core berjalan di browser, bukan di server.

## Langkah berikutnya

TAX-06 (Buku vs Coretax) bisa dimulai. TAX-04 dan pembaca file Coretax menunggu contoh file resmi.
