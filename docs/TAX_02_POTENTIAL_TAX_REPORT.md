# TAX-02: Potensi, Kewajiban, dan Hak Pajak

**Status: PASS.** Perhitungan, rincian, dan layar bekerja untuk tahun buku yang dipilih. Status jatuh tempo mengikuti tanggal hari ini.

Tanggal: 24 Desember 2026.

## Syarat penerimaan

| Syarat | Hasil | Bukti |
|---|---|---|
| Angka bisa ditelusuri | Terpenuhi | PPN di layar rincian sama dengan rekap mesin pada 12 masa data contoh |
| Filter periode berfungsi | Terpenuhi | Per masa, tahun berjalan, dan tahun buku |
| Draf dan yang batal tidak dihitung | Terpenuhi untuk draf | 27 draf menghasilkan PPN 0; baru dihitung setelah disetujui |
| Tidak dihitung ganda | Terpenuhi | Saldo semua akun utang pajak menjadi 0 setelah setoran di file uji |
| Konsisten dengan tes | Terpenuhi | 141 tes lulus |
| Dashboard jalan tanpa transaksi | Terpenuhi | Perusahaan kosong tampil tanpa error |

## Yang selesai

- **Dashboard pajak:** potensi PPN dan PPh, kewajiban, hak, sudah dan belum dibayar, belum dilaporkan, kesiapan data.
- **Rincian per transaksi:** akun, nomor, tanggal, lawan transaksi, dasar pajak, tarif, dasar hukum, perhitungan, dokumen, riwayat.
- **PPh menurut keadaan perusahaan:** jenis PPh hanya muncul bila ada objeknya. PPN tidak ditagih ke perusahaan non-PKP.
- **PPN jasa luar negeri** menjadi kewajiban sendiri dengan batas setor tanggal 15.
- **Pajak saya:** nominal, batas bayar, sudah dibayar, dan yang belum dilaporkan, dengan bahasa sehari-hari.

## Uji dengan file jurnal pengguna

`Jurnal_Umum_Seragam_14_Des_2026.xlsx`, masa Agustus 2026:

| Pajak | Hasil aplikasi | Setoran di file |
|---|---:|---:|
| PPN keluaran | 12.767.975 | |
| PPN masukan | 11.880.000 | |
| PPN disetor | 887.975 | 887.975 |
| PPh 23 | 70.000 | 70.000 |
| PPh 4(2) | 500.000 | 500.000 |

## Akar masalah yang diperbaiki

| Masalah | Penyebab |
|---|---|
| "Belum dilaporkan" selalu 0 | Status kosong dibandingkan dengan nilai yang salah |
| Masa sebelum perusahaan mulai ikut ditagih | Tidak dibatasi bulan transaksi pertama |
| Penjualan bebas PPN tertulis bertarif 12% | Tarif ditampilkan tanpa melihat nilai PPN-nya |
| PPN jasa luar negeri tidak pernah ditagih | Ada di rincian, tetapi tidak masuk daftar kewajiban |
| `Cannot read properties of undefined (reading 'status')` | Dashboard lama mengambil baris SPT PPN yang tidak dibuat untuk non-PKP. Sudah dijaga sejak BUGFIX-01; tampilan aktif tidak memakai kode itu |

## Berkas

Sama dengan TAX-01. Rincian layar ada di `tools/addon-pajak.js`.

## Kekurangan dan risiko

1. Pajak masa Desember dikerjakan di Januari, tetapi statusnya ada di tahun buku sebelumnya. Dashboard dan Pajak saya menampilkan pengingat dan tombol untuk membukanya di Januari dan Februari.
2. Alasan PPN 0 (dibebaskan atau bukan objek) tidak ditebak; pengguna diminta memastikannya.
3. PPN masukan tanpa nomor faktur tetap dihitung sebagai potensi, dengan tanda untuk dicek.
4. PPh Badan hanya ditampilkan status berlakunya. Hitungannya diperiksa di TAX-09.
5. Transaksi yang dibatalkan belum diuji dengan skenario tersendiri.

## Langkah berikutnya

Gate TAX-02 lolos. Lanjut ke TAX-03 (`TAX_03_WITHHOLDING_REPORT.md`).
