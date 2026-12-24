# TAX MODULE: Baseline Implementasi

Tanggal audit: 24 Desember 2026. Kondisi **sebelum** kode pajak diubah.

## 1. Kesimpulan audit

1. Modul pajak tidak perlu dibangun dari nol. Hampir semua layar L5.1–L5.11 pada flowchart sudah ada di tampilan aktif.
2. Yang kurang adalah sambungannya: aturan tarif, jurnal hasil upload, nomor dokumen, dan penguncian periode.
3. Ada lima celah yang harus dibereskan di TAX-01 sebelum angka TAX-02 bisa dipercaya (bagian 5).

## 2. Baseline test

`node --test` per file, dijalankan sebelum perubahan:

| File | Lulus | Gagal |
|---|---:|---:|
| accounting | 26 | 0 |
| tax | 25 | 0 |
| core | 17 | 0 |
| ai | 13 | 0 |
| bank_excel_import | 6 | 0 |
| web_book | 5 | 0 |
| bank_ai_import | 3 | 0 |
| real_data_mode | 3 | 0 |
| scan_verifikasi | 3 | 0 |
| **Jumlah** | **101** | **0** |

## 3. Arsitektur yang ditemukan

Ada dua tampilan di workspace ini:

| | Tampilan aktif | Tampilan lama |
|---|---|---|
| Berkas | `index.html`, `web/app.js`, `web/bridge.mjs` | `index-lama.html` |
| Mesin akuntansi | mesin di `web/app.js` | `engine.js` |
| Mesin pajak | mesin di `web/app.js` | `tax.js`, `pajak.js` |
| Penyimpanan | `src/core/web-book.mjs` → IndexedDB `accounting-core-local` | `LegacyDataAdapter` → IndexedDB yang sama |

Prompt meminta dua hal yang bertabrakan: `engine.js`/`pajak.js` sebagai basis, dan desain UI aktif sebagai basis. Sejak tampilan baru dipasang, UI aktif tidak memakai kedua berkas itu.

**Keputusan:** modul dikerjakan di tampilan aktif.

- Flowchart (halaman 00 dan 05) memakai langkah, nama layar, dan peran yang sama dengan tampilan aktif.
- `tax.js` menjadi sumber aturan dan tarif untuk kedua tampilan, jadi tarif tidak ditulis dua kali.
- Tidak ada database, mesin jurnal, atau penyimpanan baru. Data tetap lewat `src/core`.
- `engine.js`, `pajak.js`, dan `LegacyDataAdapter` tidak diubah dan tetap melayani `index-lama.html`.
- `LegacyDataAdapter.dispatchAction()` tidak dipakai di tampilan aktif. Padanannya adalah `core.webBook.save()`, yang memeriksa izin dari selisih isi buku.

## 4. Peta fitur

Keterangan: **Bekerja** = dihitung dari transaksi; **Sebagian** = ada tetapi belum lengkap; **Belum** = tidak ditemukan.

| Batch | Fitur di tampilan aktif | Status awal |
|---|---|---|
| TAX-01 | Profil, NPWP, PKP, KLU, skema, PPh 25 | Bekerja, tanpa riwayat perubahan parameter |
| TAX-01 | COA dan pemetaan ke COA Coretax | Bekerja |
| TAX-01 | Data pajak barang, aset, partner, pegawai | Bekerja |
| TAX-01 | Tarif menurut tanggal | Sebagian: PPN ditulis langsung di layar, PPh tidak diperiksa |
| TAX-01 | Jual, Beli, Biaya, Terima, Bayar, form jurnal lengkap → pajak | Bekerja |
| TAX-01 | Upload GL, jurnal manual, jurnal koreksi → pajak | **Tidak terbaca** |
| TAX-02 | Dashboard pajak | Sebagian: ada catatan contoh yang tampil untuk semua perusahaan |
| TAX-02 | Kewajiban & hak per akun, saldo akun pajak | Bekerja |
| TAX-02 | Rincian transaksi: tarif, dasar hukum, rumus per transaksi | Belum |
| TAX-02 | Pajak Saya | Sebagian: belum ada status lapor dan dokumen |
| TAX-03 | Draf bukti potong | Sebagian: nomor dikarang aplikasi |
| TAX-04 | Excel converter dan XML | Ada, belum diuji terhadap spesifikasi resmi |
| TAX-05 | SPT induk, lampiran, NTPN, simpan balik | Ada, belum diverifikasi |
| TAX-06 | Buku vs Coretax, toleransi Rp1.000 | Ada, toleransi belum bisa diatur |
| TAX-07 | Ekualisasi, potensi SP2DK, draf tanggapan | Ada, belum diverifikasi |
| TAX-08 | Rekonsiliasi fiskal | Ada, belum diverifikasi |
| TAX-09 | PPh Badan dan simulasi | Ada, belum diverifikasi |
| TAX-10 | SPT Tahunan dan lampiran | Sebagian, belum diverifikasi |
| TAX-11 | Tutup bulan ada; tutup tahun | Sebagian: jurnal penutup baru pratinjau |

"Ada, belum diverifikasi" berarti layarnya ditemukan. Itu bukan pernyataan bahwa fiturnya benar; pemeriksaannya dilakukan pada batch masing-masing.

## 5. Celah yang terbukti

| # | Celah | Bukti |
|---|---|---|
| 1 | Jurnal Upload GL tidak dibaca mesin pajak | Jurnal penjualan 1.000.000 + PPN 110.000: saldo akun 2191-01 naik 110.000, rekap pajak tetap 0. Biaya dengan PPh 23 20.000: rekap tetap 0 |
| 2 | Bukti potong PPh 22 dan PPh 26 diberi nama PPh 4(2) | Biaya PPh 22 sebesar 15.000 muncul sebagai "BPPU (PPh 4(2))" |
| 3 | Nomor bukti potong dikarang aplikasi | Biaya baru langsung mendapat nomor `260801115000`-an tanpa pernah terbit di Coretax |
| 4 | Tarif PPh tidak diperiksa | PPh 23 jasa dengan tarif 5% diterima tanpa peringatan |
| 5 | Kunci periode hanya dijaga layar | `requiredPermissions()` di core tidak memeriksa `setup.kunci` |

Ditemukan kemudian saat TAX-02: PPN jasa luar negeri (akun 2191-09) tidak masuk daftar kewajiban. Perbaikannya ada di `TAX_02_POTENTIAL_TAX_REPORT.md`.

## 6. Error `Cannot read properties of undefined (reading 'status')`

- **Lokasi:** dashboard pajak tampilan lama, `pajak.js` route `dpajak`.
- **Akar:** `obligations()` di `engine.js` hanya membuat baris "SPT Masa PPN" bila perusahaan PKP. Dashboard mengambil baris itu untuk semua perusahaan.
- **Bukti:** dijalankan pada data yang sama, PKP menghasilkan 12 baris dan non-PKP menghasilkan 0 baris.
- **Status:** sudah tidak crash sejak BUGFIX-01, yang menampilkan "Belum ada data". Tampilan aktif tidak memakai kode ini.

## 7. Batasan yang sudah ada

- Tanggal di tampilan aktif dikunci desain pada 14 Desember 2026 dan tahun buku 2026. Transaksi setelah tanggal itu tidak dihitung.
- Tidak ada server database. Pemeriksaan izin berjalan di lapisan core di browser, jadi belum setara validasi server.
- Folder ini bukan repositori git, sehingga tidak ada riwayat versi berkas.
