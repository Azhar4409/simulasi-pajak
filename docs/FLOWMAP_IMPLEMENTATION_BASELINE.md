# Flowmap Implementation — Baseline Revalidation & Batch Planning (`FLOWMAP_IMPLEMENTATION_BASELINE.md`)

**Workspace:** `D:\Dih\Simulasi Pembukuan Pajak`  
**Mode:** Read-Only Audit + Implementation Planning (tanpa perubahan kode, HTML/CSS, database, atau data simulasi)  
**Tanggal:** 23 Desember 2026

---

## 1. Executive Summary

Revalidasi baseline ini mengaudit ulang seluruh **39 proses** dari `Flowchart_Panduan_Developer.drawio` dan `Flowchart_Panduan_Developer.pdf` (Halaman `00`–`06`) terhadap implementasi aktual aplikasi modular (`index.html`, `src/core/*`, `engine.js`, `tax.js`, `app.js`, `akun.js`, `pajak.js`, `main.js`, `data.js`, `excel.js`, `ai.js`) serta baseline UI `Simulasi web akuntansi dan pajak (2).html`.

**Hasil Revalidasi Baseline (39 Proses):**
- **PASS:** **19** proses (terimplementasi penuh di aplikasi modular dan memiliki bukti pengujian lulus).
- **PARTIAL:** **9** proses (terimplementasi sebagian; termasuk `F04-07` yang dikoreksi dari laporan lama karena belum memiliki penyimpanan snapshot periode).
- **MISSING:** **9** proses (belum tersedia di aplikasi modular, sebagian besar tersedia di prototipe `(2).html`).
- **MISMATCH:** **2** proses (`F02-07` bypass kotak verifikasi/RBAC pada `saveTrx`, dan `F04-08` salah pemetaan permission `lkAjukan`).
- **BLOCKED:** **0** proses.

**Status Pengujian Aktual:** Seluruh 8 suite di `tests/*.test.js` lulus (**88/88 test PASS**, 0 fail, 0 skipped), dan tidak ada berkas sumber yang diubah.

---

## 2. Status Aktual Seluruh 39 Proses Flowmap

| ID | Halaman / Diagram Sumber | Nama Proses | Implementasi Aktual | File & Fungsi Terkait | Bukti & Test | Status | Kekurangan yang Harus Diperbaiki | Ketergantungan |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `F01-01` | 01 (`L0.1–L0.3`) | Login & pilih perusahaan | Auth PBKDF2 + session 8 jam + company scope | `auth.mjs#login`, `core.mjs#listCompanyData`, `main.js#showLogin` | `core.test.js` (13/13) | **PASS** | — | Fondasi |
| `F01-02` | 01 (`L1.1`) | Profil usaha & saring COA Lampiran 1 | Validasi profil + COA 3 sektor (L1-A/B/D) | `company.mjs#validateCompany`, `data.js#SECTORS`, `pajak.js#profil` | `core.test.js`, `accounting.test.js` | **PASS** | — | `F01-01` |
| `F01-03` | 01 (`L1.2`) | Atur cara pembukuan & parameter | `company.mjs` dukung `accrual/cash` & `periodic/fifo`, UI `#profil` kunci ke `Periodik` | `company.mjs`, `pajak.js#profil` | `core.test.js` | **PARTIAL** | Tambahkan opsi `FIFO` & basis `Kas/Akrual` di UI `#profil`/`#cara-pembukuan` + trigger hitung ulang | `F01-02` |
| `F01-04` | 01 (`L1.3`) | Tambah akun sendiri & petakan ke COA Coretax | Tab COA di `#master` hanya read-only | `pajak.js#master` (tab `coa`), `(2).html#coa-peta` | `accounting.test.js` (audit COA) | **MISSING** | Porting `#coa-peta` (tambah sub-akun + petakan ke COA induk Coretax) dengan guard `coa:manage` | `F01-02` |
| `F01-05` | 01 (`L1.4`) | Isi master data | `#master` memiliki 4 tab (`barang`, `lawan`, `coa`, `aturan`); baseline punya 6 tab | `pajak.js#master`, `(2).html#master` | `accounting.test.js` | **PARTIAL** | Lengkapi tab master data sesuai baseline/flowmap | `F01-02` |
| `F01-06` | 01 (`L1.5`) | Isi saldo awal & hitung neraca awal | `#saldo` input D/K, tapi selisih tidak otomatis ke `3200-01` | `pajak.js#saldo`, `engine.js#computeYear` | `accounting.test.js` | **PARTIAL** | Tambahkan sub-rincian & auto-penyeimbang selisih rincian ke Laba Ditahan | `F01-04`, `F01-05` |
| `F01-07` | 01 (`L1.6`) | 11 cek kewajaran, setujui & kunci saldo awal | Izin `opening-balance:approve/lock/reopen` ada di `permissions.mjs`, tapi tidak ada UI/logic | `permissions.mjs`, `(2).html#sa-cek` (`saCek()`) | — | **MISSING** | Implementasi 11 cek kewajaran (`saCek`), tombol kunci Direktur, & blokir edit `sa` jika terkunci | `F01-06` |
| `F02-01` | 02 (`L2.1–L2.2`) | Cara 1: Form transaksi | Form `jual`, `beli`, `biaya`, `terima`, `lain`, `produksi` aktif | `app.js#tradeForm`, `terima`, `lain`, `produksi` | `accounting.test.js` (24/24) | **PASS** | Catatan: `bayar-banyak` & `jurnal-berulang` dari `(2).html` belum dipindahkan | `F01-02`, `F01-05` |
| `F02-02` | 02 (`L2.3–L2.4`) | Cara 2: Scan nota (AI/manual) | Upload gambar, AI Vision/manual, audit forensik, SHA-256, simpan ke Draft/Pengajuan | `akun.js#scan`, `main.js#scanAI/scanSave`, `ai.js` | `scan_verifikasi.test.js` (3/3), `ai.test.js` (12/12) | **PASS** | — | `F02-01` |
| `F02-03` | 02 (`L2.5`) | Cara 3: Upload Excel transaksi | Tidak ada di modular (hanya ada Excel Mutasi Bank) | `(2).html#upload-transaksi`, `excel.js` | — | **MISSING** | Porting `#upload-transaksi` menggunakan parser `excel.js` ke `postBatch()` | `F01-05`, `F03-01` |
| `F02-04` | 02 (`L2.6`) | Cara 4: Jurnal manual / universal | `#jurnal` & `#penyesuaian` dengan validasi D=K | `akun.js#jurnalForm` | `accounting.test.js` | **PASS** | Samakan pintasan template `jurnal-universal` dari `(2).html` | `F01-02` |
| `F02-05` | 02 (`L2.7–L2.8`) | Cara 5: Upload GL / TB (CSV) | Impor CSV, saran COA, validasi seimbang/duplikat/periode terkunci, rollback atomik | `akun.js#uploadgl`, `engine.js#importGLBatch` | `accounting.test.js` | **PASS** | — | `F01-04` |
| `F02-06` | 02 (`L2.9`, `L1.2`) | Review otomatis 21 aturan & langsung setujui | Tidak ada di aplikasi modular | `(2).html#review-input` (`reviewInput()`) | — | **MISSING** | Porting 21 aturan `reviewInput` ke `engine.js` & tampilkan `.revBox` sebelum simpan/approve | `F02-01`..`F02-05` |
| `F02-07` | 02 (`L2.10`, `L4.2`) | Kotak verifikasi, approval & cek periode | `#verifikasi` ada, tetapi `saveTrx` langsung memposting `disetujui` bila `role().approve` true tanpa cek `transaction:approve`/`post` di `LegacyDataAdapter` | `akun.js#verifikasi`, `app.js#saveTrx`, `legacy-adapter.mjs#dispatchAction` | `scan_verifikasi.test.js`, `core.test.js` | **MISMATCH** | Perbaiki `ACTION_PERMISSIONS.saveTrx` & alur satu pintu agar posting langsung wajib melewati review & izin `transaction:approve`+`transaction:post` | `F02-06` |
| `F03-01` | 03 (`L2.11`) | Penentuan pola dokumen & akun master/COA | Satu fungsi `journalOf()` untuk semua jenis transaksi | `engine.js#journalOf`, `ruleOf`, `catOf` | `accounting.test.js` | **PASS** | — | `F01-02` |
| `F03-02` | 03 (`L2.11`) | Rumus DPP, DPP nilai lain, PPN & PPh | Terpusat di `ppnRate`/`resolveTaxRule` & `calcTrx` | `engine.js#calcTrx`, `tax.js#resolveTaxRule` | `tax.test.js` (25/25) | **PASS** | — | `F03-01` |
| `F03-03` | 03 (`L2.11`) | Pergerakan stok FIFO vs Periodik | Hanya Periodik (weighted average); FIFO tidak ada | `engine.js#computeInventoryAndAdjustments` | `accounting.test.js` | **MISSING** | Implementasi lapisan FIFO (`Dr 5001-05 Cr 1401-01`) bila metode perusahaan = `fifo` | `F01-03`, `F03-01` |
| `F03-04` | 03 (`L2.11`) | Penanganan Valas (`Rp = valas × kurs`, kurs KMK) | `calcTrx`/`journalOf` belum memproses field `cur`/`kurs`/`kursP` | `engine.js` | — | **MISSING** | Tambahkan konversi valas & kurs pajak KMK pada `calcTrx` & `journalOf` | `F03-01` |
| `F03-05` | 03 (`L2.11`) | Gabung baris, cek D=K, nomor voucher | Validasi seimbang + penomoran voucher otomatis | `engine.js#validateTransaction`, `voucherMap` | `accounting.test.js` | **PASS** | — | `F03-01` |
| `F04-01` | 04 (`L3.1`) | Rekon bank CSV/Excel, cocok nota & usulan | Impor CSV & Excel 10-kolom + AI klasifikasi + `bankNew` | `akun.js#bank`, `excel.js`, `main.js#bank*` | `bank_excel_import.test.js` (5/5), `bank_ai_import.test.js` (3/3) | **PASS** | — | `F02-07` |
| `F04-02` | 04 (`L3.2`) | Penyusutan aset tetap otomatis (`JP-01`) | Garis lurus bulanan, residu, revisi prospektif, pelepasan | `engine.js#penyusutan`, `asetList`, `reviseAssetEstimate` | `accounting.test.js` | **PASS** | — | `F03-01` |
| `F04-03` | 04 (`L3.3`) | Persediaan & stok opname (`JP-02..04`) | Opname fisik, NRV override, `JP-02/03/04` | `akun.js#opname`, `engine.js#computeInventoryAndAdjustments` | `accounting.test.js` | **PASS** | — | `F03-03` |
| `F04-04` | 04 (`L3.4`) | Kompensasi PPN otomatis | Kompensasi antar masa dihitung di `sptPPN`, tidak otomatis membentuk jurnal GL `2191-01` ↔ `1423-06` | `tax.js#sptPPN`, `pajak.js#sptppn` | `tax.test.js` | **PARTIAL** | Tambahkan opsi/otomatisasi jurnal penutup PPN bulanan ke `1423-06` | `F03-02` |
| `F04-05` | 04 (`L3.5`) | Penyesuaian kurs valas akhir bulan | Tidak ada di modular | `(2).html#kurs-valas` | — | **MISSING** | Porting `#kurs-valas` & generator jurnal selisih kurs (`4501-01`/`5421-01`) | `F03-04` |
| `F04-06` | 04 (`L4.1`) | Checklist tutup bulan | Checklist 8 butir tampil, tapi tidak memblokir `lockMonth` | `akun.js#tutup`, `akun.js#panelKontrol` | `accounting.test.js` | **PARTIAL** | Jadikan butir wajib sebagai hard-gate sebelum `lockMonth` | `F04-01`..`F04-05` |
| `F04-07` | 04 (`L4.2–L4.3`) | Tutup & kunci bulan + simpan snapshot | `lockMonth` mengunci periode di `c.closed`, namun **tidak menyimpan snapshot LK periode** | `main.js#ACT.lockMonth`, `engine.js#isPeriodClosed` | `accounting.test.js` | **PARTIAL** | Tambahkan penyimpanan snapshot LK bulanan saat `lockMonth` | `F04-06` |
| `F04-08` | 04 (`L4.3–L4.7`) | LK, BB, Umur, Review LK & Ajukan LK | Laporan lengkap, tetapi `lkAjukan` di `legacy-adapter.mjs` dipetakan ke `opening-balance:submit` | `akun.js#laporan`, `legacy-adapter.mjs#ACTION_PERMISSIONS.lkAjukan` | `accounting.test.js` | **MISMATCH** | Perbaiki pemetaan permission `lkAjukan` (bukan `opening-balance:submit`) | `F04-07` |
| `F05-01` | 05 (`L5.1`) | A1 Analisa buku sebelum lapor | Tersedia di `panelKontrol`, `#ringkasan`, `#health`, tapi bukan gate ekspor | `akun.js#panelKontrol`, `pajak.js#ringkasan` | `tax.test.js` | **PARTIAL** | Tambahkan indikator/gate kesiapan sebelum ekspor Coretax | `F04-08` |
| `F05-02` | 05 (`L5.2`) | A2 Potensi pajak (kewajiban & hak) | `#dpajak` menampilkan pajak terutang, kredit, tenggat, sanksi | `pajak.js#dpajak`, `tax.js` | `tax.test.js` | **PASS** | — | `F03-02` |
| `F05-03` | 05 (`L5.3`) | A3 Excel converter / XML Coretax | `buildCoretaxFakturXML` + validasi skema | `tax.js#buildCoretaxFakturXML`, `pajak.js#faktur` | `tax.test.js` | **PASS** | — | `F05-01`, `F05-02` |
| `F05-04` | 05 (`L5.5`) | B4 Unggah/catat SPT, NTPN, BPE | `#lapor` (wajib BPE/NTTE) & `#bayar` (NTPN, KAP-KJS) | `tax.js#transitionFilingStatus`, `pajak.js#lapor/bayar` | `tax.test.js` | **PASS** | — | `F05-03` |
| `F05-05` | 05 (`L5.6`) | B5 Simpan balik nomor resmi | Tidak ada di modular (hanya input manual per baris) | `(2).html#simpan-balik` | — | **MISSING** | Porting `#simpan-balik` untuk impor/pencocokan nomor resmi massal | `F05-04` |
| `F05-06` | 05 (`L5.7`) | C6 Buku vs Coretax (selisih ≤ Rp1.000) | Tersedia via `#ekualisasi`/`#ujippn`, tapi tanpa view khusus `#buku-vs-coretax` & ambang Rp1.000 | `pajak.js#ekualisasi`, `(2).html#buku-vs-coretax` | `tax.test.js` | **PARTIAL** | Porting `#buku-vs-coretax` dengan ambang default `≤ Rp1.000` | `F05-04` |
| `F05-07` | 05 (`L5.8–L5.11`) | C7 Ekualisasi, status setor/lapor, SP2DK | Heatmap 9×12, telusur, SP2DK skor & draft tanggapan | `pajak.js#ekualisasi/telusur/sp2dk`, `tax.js` | `tax.test.js` | **PASS** | — | `F05-06` |
| `F06-01` | 06 (`L6.1`) | Usulkan koreksi fiskal & terima/ubah/tolak | Koreksi otomatis FPO/FNE dari COA + manual + GL trace | `pajak.js#fiskal`, `tax.js` | `tax.test.js` | **PASS** | — | `F04-08` |
| `F06-02` | 06 (`L6.2`) | Laba fiskal → PPh Badan, kredit, PPh 29 | Pasal 17/31E, PP 55/2022 vs PP 20/2026, kompensasi rugi 5 th | `pajak.js#badan/rekap`, `tax.js` | `tax.test.js` | **PASS** | — | `F06-01` |
| `F06-03` | 06 (`L6.3`) | Simulasi skema & batas omzet | Komparasi ada di `#rekap`/`#badan`, tapi proyeksi penuh `#simulasi` belum ada | `pajak.js#rekap/badan`, `(2).html#simulasi` | `tax.test.js` | **PARTIAL** | Porting halaman proyeksi `#simulasi` dari `(2).html` | `F06-02` |
| `F06-04` | 06 (`L6.4`) | Cetakan lampiran SPT Tahunan (L1, L9, L10A, L11A) | Hanya checklist ringkas & salin teks di `#badan` | `(2).html#cetakan-djp`, `pajak.js#badan` | — | **MISSING** | Porting `#cetakan-djp` (L1, L9, L10A, L11A) ke `pajak.js` | `F06-02` |
| `F06-05` | 06 (`L6.5–L6.6`) | Posting jurnal penutup 31 Des (`JP-99`) & rollover | `closeFiscalYear` idempoten, kunci 12 bulan, rollover saldo & stok ke `Y+1` | `engine.js#computeYear`, `closeFiscalYear`, `akun.js#tutup` | `accounting.test.js` | **PASS** | — | `F04-07`, `F06-02` |

---

## 3. Matriks Bukti Implementasi

| Lapisan | Berkas Utama | Bukti Pengujian | Cakupan Terverifikasi |
| :--- | :--- | :--- | :--- |
| **Core & RBAC** | `src/core/auth.mjs`, `permissions.mjs`, `company.mjs`, `core.mjs`, `database.mjs`, `legacy-adapter.mjs` | `tests/core.test.js` (**13/13 PASS**) | PBKDF2 login, session 8h, isolasi perusahaan, IndexedDB v1→v2, backup/restore, migrasi legacy, RBAC matrix dasar. |
| **Accounting Engine** | `engine.js`, `data.js`, `app.js`, `akun.js` | `tests/accounting.test.js` (**24/24 PASS**) | 3 sektor COA, AR/AP subledger, weighted avg inventory, manufaktur COGM, aset tetap/revisi/disposal, GL CSV import, `JP-99`, 43 route. |
| **Tax Engine** | `tax.js`, `pajak.js` | `tests/tax.test.js` (**25/25 PASS**) | PPN historis, PPh 21 TER 125-tier, PPh 22/23/4(2)/26, UMKM PP 55/2022 & PP 20/2026, fiskal, ekualisasi, SP2DK, XML Coretax, Tax-to-GL. |
| **Scan, Excel & AI** | `excel.js`, `ai.js`, `server.js`, `main.js` | `ai.test.js` (12), `bank_excel_import.test.js` (5), `bank_ai_import.test.js` (3), `scan_verifikasi.test.js` (3), `real_data_mode.test.js` (3) — **26/26 PASS** | Scan nota ke Draft/Pengajuan, Excel mutasi bank 10 kolom, klasifikasi AI, zero dummy data startup. |

---

## 4. Daftar Gap dan Root Cause (Termasuk Revalidasi Temuan RBAC)

### Revalidasi Khusus Temuan RBAC Sebelumnya
1. **`ACTION_PERMISSIONS.saveTrx` & `app.js#saveTrx` (TERKONFIRMASI AKTIF):**
   - Pada `src/core/legacy-adapter.mjs` (baris 6, 277–279), `saveTrx` hanya memeriksa `['transaction:create', 'transaction:update']` dan `'transaction:submit'` (bila `argument !== 'draft'`).
   - Pada `app.js#saveTrx` (baris 363), jika `role().approve` bernilai `true`, status langsung ditetapkan menjadi `'disetujui'` tanpa melewati Kotak Verifikasi dan tanpa pemeriksaan `transaction:approve` + `transaction:post` di `LegacyDataAdapter` (berbeda dengan `glImport` di baris 280–284 yang sudah mengecek `transaction:approve` & `transaction:post`).
2. **`lkAjukan` (TERKONFIRMASI AKTIF):**
   - Pada `src/core/legacy-adapter.mjs` (baris 26), `lkAjukan: ['opening-balance:submit']`. Ini keliru karena `ACT.lkAjukan` (`main.js` baris 515) mengajukan Laporan Keuangan tahunan (`c.lk[S.year]`) di halaman `#tutup`, bukan saldo awal.
3. **Opening Balance `approve` / `lock` / `reopen` (TERKONFIRMASI AKTIF):**
   - Pada `src/core/permissions.mjs` (baris 14–15), izin `opening-balance:approve`, `opening-balance:lock`, `opening-balance:reopen` hanya dimiliki `DIREKTUR`. Namun tidak ada satu pun aksi di `main.js`, `pajak.js`, atau `legacy-adapter.mjs` yang mengimplementasikan atau menegakkan izin tersebut; `FIELD_PERMISSIONS.sa` masih mengizinkan edit `c.saldoAwal` tanpa cek status kunci saldo awal.

### Root Cause Utama Lainnya
- **Divergensi Prototipe vs Modular:** Implementasi modular memisahkan UI dan engine dengan baik, tetapi porting dari `(2).html` berhenti di 43 route sebelum `#coa-peta`, `#sa-cek`, `#upload-transaksi`, `#review-input`, `#kurs-valas`, `#simpan-balik`, `#buku-vs-coretax`, `#simulasi`, dan `#cetakan-djp` dipindahkan.
- **Keterbatasan `engine.js`:** Dibangun dengan asumsi awal Periodik + IDR, sehingga cabang FIFO dan Valas/Kurs KMK dari Halaman 03–04 flowmap belum ditangani.

---

## 5. Daftar Blocker dan Dependency

- **Blocker Saat Ini:** Tidak ada blocker eksternal (`BLOCKED = 0`). Seluruh dokumen flowmap, baseline HTML, kode modular, dan test runner tersedia dan dapat diverifikasi.
- **Dependency Kritis Antar-Batch:**
  1. `Batch 1` (RBAC & Guard) harus mendahului semua batch UI agar setiap fitur baru langsung dilindungi kontrak permission yang benar.
  2. `Batch 2` (`#coa-peta`, `#sa-cek`, mode FIFO di `#profil`) menjadi prasyarat bagi `Batch 3` & `Batch 4` (karena upload transaksi & mesin jurnal bergantung pada pemetaan COA dan metode persediaan).
  3. **Catatan Urutan Batch 3 vs Batch 4:** Pada flowmap Halaman 02 & `(2).html`, `#upload-transaksi` (Batch 3) mendukung kolom **Valas** (`Mata uang`, `Kurs`) dan memeriksa **FIFO**. Oleh karena itu, skema field Valas (`cur`, `kurs`, `kursP`) dan flag metode persediaan pada `engine.js` harus disepakati/disiapkan kontraknya sebelum atau bersama dengan porting `#upload-transaksi`, lalu logika penuh kalkulasi FIFO & revaluasi `#kurs-valas` diselesaikan di Batch 4.

---

## 6. Prioritas Berdasarkan Risiko

| Prioritas | Kode | Deskripsi Risiko |
| :--- | :--- | :--- |
| **P0** *(Security, Data Integrity, Approval Bypass)* | `P0-1` | `ACTION_PERMISSIONS.saveTrx` & `app.js#saveTrx` memungkinkan posting langsung `disetujui` tanpa pemeriksaan `transaction:approve` + `transaction:post` di adapter serta melewati Kotak Verifikasi. |
| **P0** | `P0-2` | `ACTION_PERMISSIONS.lkAjukan` salah dipetakan ke `opening-balance:submit`. |
| **P0** | `P0-3` | Tidak ada guard `opening-balance:approve/lock/reopen` dan 11 cek kewajaran (`#sa-cek`), sehingga saldo awal bisa diubah kapan saja tanpa otorisasi Direktur/jejak audit. |
| **P1** *(Perhitungan Akuntansi & Pajak)* | `P1-1` | `engine.js` belum mendukung metode persediaan **FIFO** (`Dr 5001-05 Cr 1401-01`). |
| **P1** | `P1-2` | `engine.js` belum mendukung transaksi **Valas** (`valas × kurs`, kurs KMK pajak) dan revaluasi `#kurs-valas`. |
| **P1** | `P1-3` | Kompensasi PPN (`L3.4`) dan checklist tutup bulan (`L4.1`) belum otomatis membentuk jurnal reklasifikasi PPN / memblokir `lockMonth` + menyimpan snapshot periode. |
| **P2** *(Proses Bisnis Belum Lengkap)* | `P2-1` | Tidak ada **Review otomatis 21 aturan** (`reviewInput`) sebelum masuk Kotak Verifikasi / posting. |
| **P2** | `P2-2` | Tidak ada **Upload Excel Transaksi** (`#upload-transaksi`). |
| **P2** | `P2-3` | Tidak ada **Tambah/Peta COA Coretax** (`#coa-peta`), **Simpan Balik Coretax** (`#simpan-balik`), dan **Buku vs Coretax ≤ Rp1.000** (`#buku-vs-coretax`). |
| **P3** *(UI & Usability)* | `P3-1` | `#simulasi` penuh, `#cetakan-djp` (L1/L9/L10A/L11A), `#bayar-banyak`, `#jurnal-berulang`, dan kelengkapan 6 tab `#master`. |
| **P3** | `P3-2` | Pembaruan dokumentasi `docs/CORE_ENGINE.md` & `docs/ACCOUNTING_RULES.md`. |

---

## 7. Rencana Implementasi Setiap Batch & 10. Kompleksitas Relatif

| Batch | Fokus | Ruang Lingkup & Berkas Target | Dependensi | Kompleksitas |
| :--- | :--- | :--- | :--- | :--- |
| **Batch 1** | Security, RBAC & Data Integrity | Perbaiki `saveTrx` (wajib cek `transaction:approve`+`post` atau paksa lewat verifikasi), perbaiki `lkAjukan` (tambah/gunakan permission laporan), tambahkan guard lock saldo awal di `legacy-adapter.mjs`, `permissions.mjs`, `app.js`, `main.js`. | — | **MEDIUM** |
| **Batch 2** | Company Setup, COA, Master Data & Opening Balance | Porting `#cara-pembukuan` (basis Kas/Akrual & Periodik/FIFO), `#coa-peta` (tambah & petakan sub-akun), 6 tab `#master`, auto-penyeimbang selisih saldo awal ke `3200-01`, dan `#sa-cek` (11 cek kewajaran + approve/lock/reopen oleh Direktur) ke `pajak.js` & `engine.js`. | Batch 1 | **MEDIUM** |
| **Batch 3** | Transaction Input, Import, Review & Approval | Porting `reviewInput` (21 aturan) + `.revBox` ke `engine.js`/`app.js`/`akun.js`; porting `#upload-transaksi` ke `excel.js`/`akun.js` menuju `postBatch()`; porting `#bayar-banyak` & `#jurnal-berulang`; pastikan semua jalur input melewati satu pintu review & verifikasi. | Batch 2 | **HIGH** |
| **Batch 4** | Accounting Engine, Inventory, Fixed Assets, FX & Closing | Implementasi lapisan **FIFO** & konversi **Valas/Kurs KMK** di `engine.js`; porting `#kurs-valas`; tambahkan hard-gate checklist `#tutup`, penyimpanan snapshot periode bulanan, dan reklasifikasi kompensasi PPN. | Batch 3 | **HIGH** |
| **Batch 5** | Tax Workflow, Coretax, Reconciliation & SPT | Porting `#simpan-balik`, `#buku-vs-coretax` (ambang `≤ Rp1.000`), `#simulasi` penuh, dan `#cetakan-djp` (L1, L9, L10A, L11A) ke `pajak.js` & `tax.js`; tambahkan gate analisa buku (`A1`) sebelum ekspor XML. | Batch 4 | **MEDIUM** |
| **Batch 6** | End-to-End Verification & Final Conformance Audit | Uji integrasi lintas 10 alur flowmap (setup → transaksi → closing → Coretax → tutup tahun), pembaruan `docs/CORE_ENGINE.md` & `docs/ACCOUNTING_RULES.md`, serta re-audit kesesuaian 39 proses hingga 0 P0/P1. | Batch 1–5 | **LOW** |

---

## 8. Acceptance Criteria Setiap Batch

- **Batch 1:** `core.test.js` memverifikasi bahwa: (a) non-approver maupun aksi `saveTrx` tanpa `transaction:approve`+`transaction:post` tidak dapat memposting `disetujui`; (b) `lkAjukan` memakai permission khusus laporan; (c) `sa` tidak dapat diubah saat saldo awal terkunci kecuali dibuka dengan alasan oleh `DIREKTUR`.
- **Batch 2:** User dapat menambah sub-akun COA & memetakannya ke COA Coretax; 11 cek kewajaran (`saCek`) berjalan akurat; saldo awal terkunci menolak mutasi saldo awal; opsi `FIFO`/`Periodik` dan `Kas`/`Akrual` tersimpan ke `company.mjs`.
- **Batch 3:** 21 aturan review otomatis aktif pada form & kotak verifikasi; impor Excel transaksi massal memvalidasi kolom, memblokir duplikat, dan masuk kotak verifikasi/posting via `postBatch()`; `scan_verifikasi.test.js` & `accounting.test.js` lulus.
- **Batch 4:** Skenario FIFO dan transaksi Valas menghasilkan jurnal & HPP/selisih kurs yang seimbang; `lockMonth` memblokir jika checklist wajib belum OK dan menyimpan snapshot periode; seluruh test Periodik/IDR lama tetap lulus 100%.
- **Batch 5:** `#simpan-balik`, `#buku-vs-coretax` (≤ Rp1.000), `#simulasi`, dan `#cetakan-djp` terhubung ke `tax.js` tanpa duplikasi rumus pajak; `tax.test.js` lulus 100%.
- **Batch 6:** Seluruh 39 proses flowmap berstatus `PASS`, 0 temuan P0/P1/P2 terbuka, dan seluruh suite `tests/*.test.js` lulus 100%.

---

## 9. Test Plan dan Regression Plan

- **Regression Baseline (Wajib Lulus di Setiap Akhir Batch):**
  - `node --test tests/*.test.js` (saat ini **88 test** di 8 berkas).
- **Penambahan Test Baru per Batch:**
  - **Batch 1:** Unit test RBAC `saveTrx` posting guard, `lkAjukan` permission, dan `opening-balance:approve/lock/reopen` di `tests/core.test.js`.
  - **Batch 2:** Test 11 cek kewajaran saldo awal & custom COA mapping di `tests/accounting.test.js`.
  - **Batch 3:** Test 21 aturan `reviewInput` dan impor Excel transaksi (`#upload-transaksi`) di `tests/accounting.test.js` / suite impor baru.
  - **Batch 4:** Test lapisan FIFO, transaksi Valas + Kurs KMK + revaluasi `#kurs-valas`, dan closing snapshot/gate di `tests/accounting.test.js`.
  - **Batch 5:** Test `#simpan-balik`, `#buku-vs-coretax` (batas Rp1.000), dan `#cetakan-djp` di `tests/tax.test.js`.
  - **Batch 6:** Full end-to-end walkthrough across 3 sektor (`dagang`, `manufaktur`, `jasa`) dari Setup Perusahaan sampai Tutup Tahun `JP-99` & Rollover `Y+1`.
