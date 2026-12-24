# BUGFIX-01 Report

## 1. Executive Summary
Status akhir: **PASS**

Tiga regresi diperbaiki tanpa mengubah AI, rumus akuntansi/pajak, permission, atau alur posting:
- BUG-01 impor Excel mutasi bank
- BUG-02 ubah nota/transaksi
- BUG-03 dashboard pajak

Sebelum perubahan: 91/91 test PASS.  
Sesudah perubahan: 94/94 test PASS.

## 2. Root Cause

### BUG-01 — Impor Excel Mutasi Bank
Root cause:
- Parser hanya mengenali nama header kanonik.
- Header yang mengandung variasi pemisah, kapitalisasi, atau alias umum seperti `Debit`, `Kredit`, `Jumlah`, atau `Nominal` tidak dinormalisasi ke kontrak parser.
- `Nilai` diperlakukan wajib meskipun dapat diturunkan aman dari nominal masuk/keluar dan kurs.

Dampak:
- File valid ditolak atau Nilai hilang dilaporkan meskipun data debit/kredit tersedia.
- Urutan kolom tetap dapat terdeteksi berdasarkan nama header.

### BUG-02 — Ubah Nota/Transaksi
Root cause:
- Edit lookup hanya menerima `id` persis pada record; data lama atau record dengan identitas alternatif dapat gagal ditemukan.
- Route edit mengasumsikan objek `jenis`, `lines`, dan objek nested seperti `pph` selalu tersedia.
- Record dengan `jenis` kosong atau tidak dikenali tetap bisa masuk ke lifecycle form dan menyebabkan dereferensi error.

Dampak:
- Opening atau mengubah nota lama dapat crash.
- Bentuk form lama tidak memiliki field wajib untuk route edit.

### BUG-03 — Dashboard Pajak
Root cause:
- Dashboard mengasumsikan selalu ada record kewajiban pajak yang cocok pada setiap kategori kepatuhan.
- Dashboard mengakses `lapor` dan `status` tanpa kontrak data pajak yang lengkap.
- `c.pajak` bisa kosong atau belum memiliki struktur lapor.

Dampak:
- Dashboard crash pada ekspresi `any.status` atau fungsi kewajiban saat data pajak kosong.

## 3. Files and Functions Changed

- `excel.js`
  - `_normHeader`
  - `BANK_EXCEL_HEADER_ALIASES`
  - `validateBankExcelSheet`
- `app.js`
  - `editTrx`
- `engine.js`
  - `obligations`
- `pajak.js`
  - `stBadge`
  - dashboard route `dpajak`
- `tests/bank_excel_import.test.js`
- `tests/accounting.test.js`

## 4. Solutions

### BUG-01
- Normalisasi Unicode/NFKC, pemisah `_ - /`, spasi ganda, dan kapitalisasi.
- Alias header:
  - `Debit/Debet` -> `Keluar`
  - `Kredit/Credit` -> `Masuk`
  - `Jumlah/Nominal/Amount/Nilai Transaksi` -> `Nilai`
- `Nilai` dapat diturunkan dari `Masuk/Keluar × Kurs` jika kolom Nilai tidak tersedia.
- Masuk dan keluar tetap dipisahkan; nilai negatif tetap dipakai untuk transaksi keluar.
- Validasi missing-header, tipe angka, nol, kurs, account, dan duplikasi tetap dijalankan.

### BUG-02
- Lookup transaksi mendukung `id`, `_id`, dan `trxId`.
- Record tidak ditemukan menghasilkan pesan empty-state dan tidak membuka form.
- `jenis` wajib dikenali berdasarkan registry `JENIS`; field kosong atau jenis tidak dikenal ditahan dengan pesan aman.
- Edit me-normalisasi `lines`, `pph`, `refs`, `pajak`, `jurnal`, dan data lain yang lazim hilang pada record lama.
- Penyimpanan perubahan tetap memakai ID transaksi lama, tidak membuat record baru.

### BUG-03
- `obligations` memastikan objek `c.pajak` dan `lapor` tersedia.
- Dashboard memilih record yang benar-benar ada dan menyediakan fallback `Belum ada data`.
- `stBadge` juga aman untuk status kosong dan tidak menyatakan kewajiban telah terpenuhi.
- Dashboard menampilkan empty-state PPN dan kepatuhan tanpa data transaksi.

## 5. Test Results

Baseline sebelum perubahan:
- 91 test PASS
- 0 fail

Sesudah perubahan:
- 94 test PASS
- 0 fail

Test baru:
- Alias header, kapitalisasi, spasi tambahan, Debit/Kredit, dan Nilai turunan.
- Edit transaksi valid, legacy `_id`, record tidak ditemukan, dan jenis kosong.
- Penyimpanan perubahan tidak membuat duplikasi.
- Dashboard pajak tanpa transaksi dan tanpa struktur pajak lengkap.

## 6. Status

- BUG-01: **PASS**
- BUG-02: **PASS**
- BUG-03: **PASS**

## 7. Risks
- Template Excel dari sumber eksternal yang menggunakan nama header sangat tidak standar mungkin masih memerlukan alias tambahan.
- Nilai cross-currency yang diturunkan harus tetap dikoreksi manual jika kurs atau Nilai asli berbeda dengan perhitungan nominal × kurs.
- Record lama dengan `jenis` hilang tidak dapat diedit otomatis karena jenis sumber tidak dapat disimpulkan tanpa risiko salah kelas transaksi.
