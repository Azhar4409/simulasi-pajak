# Audit Kesesuaian Flowmap dengan Implementasi Aktual (`FLOWMAP_CONFORMANCE_AUDIT.md`)

**Mode:** Audit Only (tanpa perubahan kode sumber, tanpa refactor, tanpa modifikasi UI atau data simulasi).  
**Tanggal Audit:** 23 Desember 2026  
**Workspace:** `d:\Dih\Simulasi Pembukuan Pajak`

---

## 1. Executive Summary

Audit menyeluruh telah dilakukan terhadap dokumen flowmap (`Flowchart_Panduan_Developer.drawio` dan `Flowchart_Panduan_Developer.pdf`), baseline UI (`Simulasi web akuntansi dan pajak (2).html`), serta seluruh implementasi aktual pada aplikasi modular (`index.html`, `src/core/*`, `app.js`, `akun.js`, `pajak.js`, `main.js`, `engine.js`, `tax.js`, `data.js`, `excel.js`, `ai.js`, `server.js`, dokumentasi, dan 8 berkas test).

**Temuan Utama:**
1. **Dual-Codebase Divergence:** Proyek memiliki dua bentuk implementasi:
   - **Baseline Single-File HTML (`Simulasi web akuntansi dan pajak (2).html`, 4.841 baris, 20 Des 2026)** yang memuat prototipe lengkap fitur-fitur flowmap (termasuk `#coa-peta`, `#sa-cek`, `#upload-transaksi`, `#review-input` 21 aturan, `#kurs-valas`, `#simpan-balik`, `#buku-vs-coretax`, `#simulasi`, `#cetakan-djp`).
   - **Aplikasi Modular (`index.html` + JS modular + `src/core/*.mjs`, terakhir diperbarui 23 Des 2026)** yang telah memiliki fondasi arsitektur lebih kuat (IndexedDB company-scoped, PBKDF2 auth, RBAC, accounting engine, centralized tax engine, 88 unit/integration tests lulus), **namun belum memindahkan seluruh fitur dari baseline HTML/flowmap**.
2. **Core Engine & Tax Engine:** Mesin jurnal (`engine.js`), laporan keuangan, rekonsiliasi bank Excel/CSV, tutup tahun (`JP-99`), dan tax engine (`tax.js`) teruji baik (88/88 test lulus) untuk skenario **Periodik + Rupiah (IDR)**. Namun dukungan **FIFO** dan **Valas/Kurs KMK** yang diwajibkan pada Halaman 03 dan 04 flowmap belum tersedia di `engine.js`.
3. **RBAC & Integrasi Core:** `src/core/*` sudah memiliki autentikasi lokal, isolasi perusahaan, dan matriks izin lengkap (`permissions.mjs`), namun `LegacyDataAdapter` (`src/core/legacy-adapter.mjs`) masih memiliki celah pemetaan izin (contoh: `saveTrx` tidak memeriksa `transaction:approve`/`transaction:post` saat user berhak menyetujui langsung memposting; `lkAjukan` dipetakan ke `opening-balance:submit`; izin `opening-balance:approve/lock/reopen` belum memiliki alur UI).

**Ringkasan Status Audit (39 Proses Flowmap):**
- **PASS:** 20
- **PARTIAL:** 8
- **MISSING:** 9
- **MISMATCH:** 2
- **UNVERIFIED:** 0
- **BLOCKED:** 0
- **OUT OF SCOPE:** 0

**Final Verdict:** **`PARTIALLY CONFORMANT`**

---

## 2. Dokumen Flowmap yang Diperiksa

| Dokumen | Lokasi | Ukuran | Modifikasi Terakhir | Jumlah Halaman / Diagram | Konsistensi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Draw.io XML | [Flowchart_Panduan_Developer.drawio](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/Flowchart_Panduan_Developer.drawio) | 114.166 bytes | 23/12/2026 00:08:41 | 7 diagram (`00` s.d. `06`) | Konsisten 100% dengan PDF |
| PDF Export | [Flowchart_Panduan_Developer.pdf](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/Flowchart_Panduan_Developer.pdf) | 2.170.735 bytes | 23/12/2026 00:08:59 | 7 halaman | Konsisten 100% dengan Draw.io |

**Daftar Halaman Flowmap:**
1. **Halaman 00 (`00 · Alur besar sistem`):** Peta end-to-end dari `L0` (Login) sampai `L6.6` (Saldo awal tahun berikutnya) melintasi 4 swimlane (`Pengguna / Admin`, `Sistem`, `Penyetuju / Konsultan`, `Coretax & Bank`).
2. **Halaman 01 (`01 · Setup perusahaan dan saldo awal`):** `L0.1–L0.3`, `L1.1–L1.6`; layar acuan `#profil`, `#cara-pembukuan`, `#coa`, `#coa-peta`, `#master`, `#saldo-awal`, `#sa-cek`.
3. **Halaman 02 (`02 · Pencatatan transaksi`):** `L2.0–L2.11`; layar acuan `#tambah`, `#jual`, `#terima-bayar`, `#transaksi-lain`, `#scan`, `#upload-transaksi`, `#jurnal-universal`, `#upload-gl`, `#verifikasi`.
4. **Halaman 03 (`03 · Mesin jurnal universal`):** Satu fungsi terpusat untuk semua dokumen: penentuan pola, barang/COA, DPP & DPP nilai lain, PPN (10% / 11% / 12%×11/12) & PPh, percabangan stok (`FIFO` vs `Periodik`), akun penyeimbang, percabangan `Valas` (`Rp = valas × kurs`, pajak pakai kurs KMK), penggabungan baris akun sama, dan validasi `Debit = Kredit`.
5. **Halaman 04 (`04 · Akhir bulan dan tutup buku`):** `L3.1–L3.5`, `L4.1–L4.7`; layar acuan `#rekon`, `#aset`, `#persediaan`, `#kurs-valas`, `#tutup`, `#lk`, `#umur`, `#review`.
6. **Halaman 05 (`05 · Pajak masa A-B-C`):** `L5.1–L5.11`; fase A menurut buku (`A1–A3`), fase B menurut Coretax (`L5.4–L5.6`), fase C buku vs Coretax (`C6` dengan toleransi `≤ Rp1.000` dan `C7` ekualisasi & potensi SP2DK).
7. **Halaman 06 (`06 · Akhir tahun`):** `L6.1–L6.6`; layar acuan `#rekon-fiskal`, `#rekap-pph`, `#simulasi`, `#cetakan-djp`, `#kalender`.

---

## 3. Baseline HTML

| Berkas | Ukuran | Baris | Modifikasi Terakhir | Peran & Status |
| :--- | :--- | :--- | :--- | :--- |
| [Simulasi web akuntansi dan pajak (2).html](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/Simulasi%20web%20akuntansi%20dan%20pajak%20(2).html) | 924.217 bytes | 4.841 | 20/12/2026 13:03:37 | **Baseline UI utama** (single-file standalone dengan router `PG`, fungsi `reviewInput`, `#upload-transaksi`, `#coa-peta`, `#kurs-valas`, `#simpan-balik`, `#buku-vs-coretax`, `#simulasi`, `#cetakan-djp`). |
| [Simulasi web akuntansi dan pajak.html](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/Simulasi%20web%20akuntansi%20dan%20pajak.html) | 266.140 bytes | 1.607 | 14/12/2026 20:18:27 | Versi single-file lebih lama (subset dari versi `(2).html`). |
| [index.html](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/index.html) | 1.936 bytes | 29 | 23/12/2026 20:30:59 | **Entry point modular aktif** (`data-core-auth="required"`), memuat `data.js`, `tax.js`, `engine.js`, `app.js`, `excel.js`, `ai.js`, `akun.js`, `pajak.js`, `main.js`, dan `src/core/browser-entry.mjs`. |

**Catatan Penting:** Tidak ditemukan file HTML versi lebih baru di luar ketiga file tersebut. `index.html` adalah versi modular terbaru (23 Des 2026), tetapi implementasi modularnya belum mencakup beberapa layar yang sudah ada di `Simulasi web akuntansi dan pajak (2).html`.

---

## 4. Arsitektur Aktual

Aplikasi aktual berjalan dalam dua lapisan yang dihubungkan oleh `LegacyDataAdapter`:

1. **Lapisan Core & Keamanan Lokal (`src/core/`):**
   - [database.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/database.mjs): IndexedDB schema v2 (`users`, `companies`, `entities`, `meta`, `backups`), company-scoped operations, export/import backup atomik.
   - [auth.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/auth.mjs) & [permissions.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/permissions.mjs): Autentikasi lokal PBKDF2 (120.000 iterasi, SHA-256), session `sessionStorage` (TTL 8 jam), dan 5 role (`DIREKTUR`, `ADMIN`, `MANAGER_FINANCE`, `STAFF_FINANCE`, `PIHAK_LAIN`).
   - [company.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/company.mjs) & [core.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/core.mjs): Validasi profil perusahaan, CRUD company-scoped, backup/restore, migrasi legacy.
   - [legacy-adapter.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/legacy-adapter.mjs) & [browser-entry.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/browser-entry.mjs): Menjembatani aksi UI (`ACTION_PERMISSIONS`, `FIELD_PERMISSIONS`) ke `AccountingCore` dan menyimpan snapshot perusahaan ke IndexedDB.
2. **Lapisan Domain & UI Legacy Modular (Root JS):**
   - [data.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/data.js): Master COA 3 sektor (`dagang` L1-A, `manufaktur` L1-B, `jasa` L1-D), susunan LR/Neraca, `rules`, `cats`, `baseCompany()`.
   - [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js): `ppnRate`, `calcTrx`, `journalOf`, `computeInventoryAndAdjustments`, `computeYear`, `computePeriod`, `buildLR`, `buildNeraca`, `postTransaction`, `reverseTransaction`, `closeFiscalYear`.
   - [tax.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tax.js): `resolveTaxRule`, PPN, PPh 21/22/23/4(2)/26, UMKM PP 55/2022 & PP 20/2026, `buildCoretaxFakturXML`, `rekonFiskal`, `pphBadan`, `ekualisasi`, `sp2dk`, `transitionFilingStatus`, `taxToGLReconciliation`.
   - [app.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/app.js), [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js), [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js), [main.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/main.js): 43 route UI, form transaksi, rekonsiliasi bank, pelaporan pajak, event handler `ACT` & `onField`.
   - [excel.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/excel.js), [ai.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/ai.js), [server.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/server.js): Parser `.xlsx`/`.xls` untuk mutasi bank, integrasi AI Vision/Chat (Gemini & OpenRouter) untuk scan nota & klasifikasi mutasi bank serta asisten pajak.
   - [sample.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/sample.js): Data simulasi (tidak dimuat di `index.html`, diverifikasi oleh `real_data_mode.test.js`).

---

## 5. Daftar Seluruh Proses Flowmap

Seluruh 35 proses utama dari 7 halaman flowmap (`00` s.d. `06`):
- **Halaman 01 (Setup & Saldo Awal):** `F01-01` Login & pilih perusahaan (`L0.1–L0.3`), `F01-02` Profil usaha & saring COA Lampiran 1 (`L1.1`), `F01-03` Cara pembukuan & parameter (`L1.2`), `F01-04` Tambah akun sendiri & petakan ke COA Coretax (`L1.3`), `F01-05` Master data (`L1.4`), `F01-06` Isi saldo awal & hitung neraca awal (`L1.5`), `F01-07` 11 cek kewajaran, setujui & kunci saldo awal (`L1.6`).
- **Halaman 02 (Pencatatan Transaksi):** `F02-01` Cara 1 Form transaksi (`L2.1–L2.2`), `F02-02` Cara 2 Scan nota (`L2.3–L2.4`), `F02-03` Cara 3 Upload Excel transaksi (`L2.5`), `F02-04` Cara 4 Jurnal universal/manual (`L2.6`), `F02-05` Cara 5 Upload GL/TB (`L2.7–L2.8`), `F02-06` Review otomatis 21 aturan & langsung setujui (`L2.9`, `L1.2`), `F02-07` Kotak verifikasi, approval/tolak, cek periode terkunci (`L2.10`, `L4.2`).
- **Halaman 03 (Mesin Jurnal Universal):** `F03-01` Penentuan pola jenis dokumen & akun master/COA (`L2.11`), `F03-02` Perhitungan DPP, DPP nilai lain, PPN (10%/11%/12%×11/12) & PPh (`L2.11`), `F03-03` Pergerakan stok FIFO vs Periodik (`L2.11`), `F03-04` Penanganan Valas & Kurs KMK (`L2.11`), `F03-05` Penggabungan baris akun sama, validasi `Debit = Kredit`, nomor voucher (`L2.11`).
- **Halaman 04 (Akhir Bulan & Tutup Buku):** `F04-01` Rekon bank CSV/Excel, cocok nota terbuka & usulan jurnal (`L3.1`), `F04-02` Penyusutan aset otomatis (`JP-01`) (`L3.2`), `F04-03` Persediaan & stok opname (`JP-02..JP-04`) (`L3.3`), `F04-04` Kompensasi PPN otomatis (`L3.4`), `F04-05` Penyesuaian kurs valas akhir bulan (`L3.5`), `F04-06` Checklist tutup bulan (`L4.1`), `F04-07` Tutup & kunci bulan + simpan snapshot (`L4.2–L4.3`), `F04-08` LK, buku besar, umur piutang/utang, review LK (`L4.3–L4.7`).
- **Halaman 05 (Pajak Masa A-B-C):** `F05-01` A1 Analisa buku sebelum lapor (`L5.1`), `F05-02` A2 Potensi pajak (`L5.2`), `F05-03` A3 Excel converter / XML Coretax (`L5.3`), `F05-04` B4 Unggah SPT, lampiran, NTPN, BPE (`L5.5`), `F05-05` B5 Simpan balik nomor resmi (`L5.6`), `F05-06` C6 Buku vs Coretax selisih ≤ Rp1.000 & penjelasan (`L5.7`), `F05-07` C7 Ekualisasi, status setor/lapor, potensi SP2DK (`L5.8–L5.11`).
- **Halaman 06 (Akhir Tahun):** `F06-01` Usulkan koreksi fiskal & terima/ubah/tolak (`L6.1`), `F06-02` Laba fiskal → PPh Badan, kredit pajak, PPh 29 (`L6.2`), `F06-03` Simulasi skema & batas omzet (`L6.3`), `F06-04` Cetakan lampiran SPT Tahunan L1/L9/L10A/L11A (`L6.4`), `F06-05` Posting jurnal penutup 31 Des (`JP-99`) & saldo awal tahun berikutnya (`L6.5–L6.6`).

---

## 6. Traceability Matrix

| ID | Halaman Flowmap | Proses | Modul | File/Fungsi | UI | Test Evidence | Status | Temuan |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `F01-01` | 01 Setup (`L0.1–L0.3`) | Login & pilih perusahaan | Core Auth & Company | [auth.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/auth.mjs) (`login`), [core.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/core.mjs) (`listCompanyData`), [main.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/main.js) (`showLogin`) | Gate Login & `#selCo` | `core.test.js` (13/13) | **PASS** | Autentikasi PBKDF2 + isolasi perusahaan berjalan. |
| `F01-02` | 01 Setup (`L1.1`) | Profil usaha & saring COA Lampiran 1 | Company & Data | [company.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/company.mjs) (`validateCompany`), [data.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/data.js) (`SECTORS`), [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L331-L342) | `#profil` | `core.test.js`, `accounting.test.js` | **PASS** | 3 sektor (`dagang` L1-A, `manufaktur` L1-B, `jasa` L1-D) tersaring otomatis. |
| `F01-03` | 01 Setup (`L1.2`) | Cara pembukuan & parameter | Company & UI | [company.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/company.mjs#L8-L9), [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L336) | `#profil` | `core.test.js` | **PARTIAL** | `company.mjs` mendukung `fifo`/`weighted_average` & `cash`/`accrual`, tetapi UI `#profil` mengunci hanya `Periodik` dan tidak menyediakan toggle basis Kas/Akrual. |
| `F01-04` | 01 Setup (`L1.3`) | Tambah akun sendiri & petakan ke COA Coretax | COA | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L347) (`tab === 'coa'`) | `#master` (tab COA) | `accounting.test.js` (COA audit) | **MISSING** | Tab COA hanya read-only; tidak ada UI untuk menambah sub-akun baru atau memetakan ke COA Coretax seperti `#coa-peta` di `(2).html`. |
| `F01-05` | 01 Setup (`L1.4`) | Isi master data (6 tab) | Master Data | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L343-L352) | `#master` | `accounting.test.js` | **PARTIAL** | Flowmap mensyaratkan 6 tab; implementasi modular hanya memiliki 4 tab (`barang`, `lawan`, `coa`, `aturan`). |
| `F01-06` | 01 Setup (`L1.5`) | Isi saldo awal & hitung neraca awal | Opening Balance | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L353-L359), [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js#L376) | `#saldo` | `accounting.test.js` | **PARTIAL** | Input saldo awal tersedia, tetapi selisih rincian tidak otomatis diarahkan ke Laba Ditahan (`3200-01`) dan tidak ada alur 7 langkah. |
| `F01-07` | 01 Setup (`L1.6`) | 11 cek kewajaran, setujui & kunci saldo awal | Opening Balance Guard | [permissions.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/permissions.mjs#L13-L15) | — (hanya di `(2).html` `#sa-cek`) | — | **MISSING** | Izin `opening-balance:approve/lock/reopen` ada di `permissions.mjs`, namun 11 cek kewajaran dan penguncian saldo awal oleh Direktur belum diimplementasikan di UI/engine modular. |
| `F02-01` | 02 Catat (`L2.1–L2.2`) | Cara 1: Form Jual, Beli, Biaya, Terima/Bayar, Lain | Transaksi | [app.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/app.js#L500-L648) (`tradeForm`, `terima`, `lain`, `produksi`) | `#jual`, `#beli`, `#biaya`, `#terima`, `#lain`, `#produksi` | `accounting.test.js` (24/24) | **PASS** | Seluruh form transaksi berfungsi dan menghasilkan pratinjau jurnal. |
| `F02-02` | 02 Catat (`L2.3–L2.4`) | Cara 2: Scan / foto nota (AI/manual) | Scan & AI | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L4-L61), [main.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/main.js#L139-L260), [ai.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/ai.js) | `#scan` | `scan_verifikasi.test.js` (3/3), `ai.test.js` (12/12) | **PASS** | Scan nota terhubung ke Draft/Pengajuan dan riwayat `c.scans` tanpa langsung memposting GL. |
| `F02-03` | 02 Catat (`L2.5`) | Cara 3: Upload Excel Transaksi | Excel Import | — (hanya ada di `(2).html` baris 807, 3628, 4720+) | — | — | **MISSING** | `index.html` / `excel.js` hanya mengimpor Excel **Mutasi Bank**, bukan Excel **Transaksi massal** (`#upload-transaksi`). |
| `F02-04` | 02 Catat (`L2.6`) | Cara 4: Form Jurnal Universal / Manual | Jurnal | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L240-L267) (`jurnalForm`) | `#jurnal`, `#penyesuaian` | `accounting.test.js` | **PASS** | Mendukung `Jurnal Umum` dan `Jurnal Penyesuaian` dengan cek keseimbangan debit=kredit. |
| `F02-05` | 02 Catat (`L2.7–L2.8`) | Cara 5: Upload GL / TB (CSV) | GL Import | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L270-L312), [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js) (`importGLBatch`) | `#uploadgl` | `accounting.test.js` (Phase 2 Task 1A) | **PASS** | Validasi seimbang, periode terkunci, pemetaan COA, anti-duplikat, dan rollback atomik teruji. |
| `F02-06` | 02 Catat (`L2.9`, `L1.2`) | Review otomatis 21 aturan & opsi Langsung Setujui | Auto-Review | — (ada `reviewInput` di `(2).html` baris 3511/3518) | — | — | **MISSING** | Tidak ada fungsi review otomatis 21 aturan pada pipeline penyimpanan transaksi di aplikasi modular. |
| `F02-07` | 02 Catat (`L2.10`, `L4.2`) | Kotak Verifikasi, Approval/Tolak & Cek Periode Terkunci | Verifikasi & RBAC | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L63-L90), [app.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/app.js#L358-L370), [legacy-adapter.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/legacy-adapter.mjs#L268-L290) | `#verifikasi` | `scan_verifikasi.test.js`, `core.test.js` | **MISMATCH** | `Kotak Verifikasi` berjalan untuk `Staff Finance`, tetapi `saveTrx` langsung memposting `disetujui` jika `role().approve` bernilai `true` tanpa memeriksa `transaction:approve`/`transaction:post` di `ACTION_PERMISSIONS.saveTrx` dan tanpa melewati review otomatis. |
| `F03-01` | 03 Mesin Jurnal (`L2.11`) | Pola dokumen, akun master/COA & penyeimbang | Journal Engine | [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js#L118-L220) (`journalOf`) | Pratinjau jurnal | `accounting.test.js` | **PASS** | Satu fungsi terpusat untuk semua jenis transaksi. |
| `F03-02` | 03 Mesin Jurnal (`L2.11`) | Rumus DPP, DPP nilai lain, PPN (10/11/12%) & PPh | Tax & Calc Engine | [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js#L43-L115) (`ppnRate`, `calcTrx`), [tax.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tax.js#L433) | Pratinjau kalkulasi | `tax.test.js` (25/25) | **PASS** | Terpusat di `ppnRate`/`resolveTaxRule` & `calcTrx`. |
| `F03-03` | 03 Mesin Jurnal (`L2.11`) | Pergerakan stok FIFO vs Periodik | Inventory Engine | [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js#L335-L370) | `#opname`, `#produksi` | `accounting.test.js` | **MISSING** | Hanya metode **Periodik** (weighted average) yang diimplementasikan; jalur **FIFO** (`Dr 5001-05 Cr 1401-01` dari lapisan FIFO) belum ada. |
| `F03-04` | 03 Mesin Jurnal (`L2.11`) | Penanganan Valas (`Rp = valas × kurs`, kurs KMK) | Multi-Currency | — (hanya ada `kurs` di impor bank Excel) | — | — | **MISSING** | `calcTrx` dan `journalOf` di `engine.js` tidak memproses mata uang asing (`cur`/`kurs`/`kursP`). |
| `F03-05` | 03 Mesin Jurnal (`L2.11`) | Gabung baris, cek Debit = Kredit, nomor voucher | Journal Guard | [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js#L495-L530) (`validateTransaction`, `voucherMap`) | `#jurnal`, `#daftar` | `accounting.test.js` | **PASS** | Jurnal tak seimbang ditolak dan nomor voucher terbentuk otomatis. |
| `F04-01` | 04 Akhir Bulan (`L3.1`) | Rekon bank CSV/Excel, cocok nota & usulan jurnal | Bank Recon | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L95-L238), [excel.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/excel.js), [main.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/main.js#L310-L505) | `#bank` | `bank_excel_import.test.js` (5/5), `bank_ai_import.test.js` (3/3) | **PASS** | Impor CSV & Excel 10-kolom, pencocokan mutasi, klasifikasi AI, dan pembuatan transaksi berjalan. |
| `F04-02` | 04 Akhir Bulan (`L3.2`) | Penyusutan aset tetap otomatis (`JP-01`) | Fixed Asset Engine | [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js#L387) (`penyusutan`) | `#laporan` (tab Aset) | `accounting.test.js` (Phase 3 & 4) | **PASS** | Garis lurus, nilai residu, revisi prospektif, dan pelepasan sebagian/penuh teruji. |
| `F04-03` | 04 Akhir Bulan (`L3.3`) | Persediaan & stok opname (`JP-02..JP-04`) | Inventory & Opname | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L315-L327), [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js#L350-L375) | `#opname` | `accounting.test.js` | **PASS** | Kartu stok, opname, selisih `5399-04`, dan `JP-02/03/04` terhubung ke Neraca/HPP. |
| `F04-04` | 04 Akhir Bulan (`L3.4`) | Kompensasi PPN otomatis | Tax Engine | [tax.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tax.js) (`sptPPN`), [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L81-L96) | `#sptppn` | `tax.test.js` | **PARTIAL** | Kompensasi lebih bayar antar masa dihitung pada `sptPPN`, namun tidak otomatis memposting jurnal reklasifikasi `2191-01` ↔ `1423-06` di GL. |
| `F04-05` | 04 Akhir Bulan (`L3.5`) | Penyesuaian kurs valas akhir bulan | Multi-Currency | — (ada `#kurs-valas` di `(2).html` baris 3862) | — | — | **MISSING** | Halaman dan kalkulasi revaluasi kurs valas akhir bulan tidak ada di aplikasi modular. |
| `F04-06` | 04 Akhir Bulan (`L4.1`) | Checklist tutup bulan | Closing | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L329-L355) | `#tutup` | `accounting.test.js` | **PARTIAL** | Checklist 8 butir ditampilkan, tetapi tidak memblokir tombol `lockMonth` jika syarat wajib belum terpenuhi. |
| `F04-07` | 04 Akhir Bulan (`L4.2–L4.3`) | Tutup & kunci bulan + simpan snapshot | Period Lock | [main.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/main.js#L516), [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js#L455) | `#tutup` | `accounting.test.js` | **PASS** | Kunci periode menolak transaksi/edit/hapus pada bulan terkunci dan tercatat di jejak audit; `lkAjukan` memiliki temuan mismatch permission tersendiri (lihat `F04-08`/Gap). |
| `F04-08` | 04 Akhir Bulan (`L4.3–L4.7`) | LK, Buku Besar, Umur Piutang/Utang, Review LK, Ajukan LK | Reporting & Audit | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L356-L526), [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js), [legacy-adapter.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/legacy-adapter.mjs#L26) | `#laporan`, `#tutup`, `#audit` | `accounting.test.js` | **MISMATCH** | Laporan LK/BB/Umur/Review LK lengkap & akurat, namun `lkAjukan` (ajukan LK) di `legacy-adapter.mjs` keliru dipetakan ke izin `opening-balance:submit` dan tanpa penyimpanan snapshot LK terpisah. |
| `F05-01` | 05 Pajak Masa (`L5.1`) | A1 Analisa buku sebelum lapor | Tax Control | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L349) (`panelKontrol`), [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L150-L158) | `#ringkasan`, `#health` | `tax.test.js` | **PARTIAL** | Pemeriksaan kontrol tersedia, tetapi tidak menjadi prasyarat wajib sebelum unduh XML Coretax. |
| `F05-02` | 05 Pajak Masa (`L5.2`) | A2 Potensi pajak (kewajiban & hak) | Tax Engine | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L16-L55) (`dpajak`) | `#dpajak` | `tax.test.js` | **PASS** | Menampilkan pajak terutang, hak kredit masukan, tenggat, dan estimasi sanksi. |
| `F05-03` | 05 Pajak Masa (`L5.3`) | A3 Excel converter / XML Coretax | Coretax Export | [tax.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tax.js#L1110-L1175), [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L64) | `#faktur` | `tax.test.js` (Test #2) | **PASS** | Ekspor & validasi skema XML Faktur Keluaran Coretax teruji. |
| `F05-04` | 05 Pajak Masa (`L5.5`) | B4 Unggah/catat SPT, NTPN, BPE | Tax Filing & Payment | [tax.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tax.js#L1256-L1345), [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L110-L148) | `#lapor`, `#bayar` | `tax.test.js` (Test #16) | **PASS** | Workflow status SPT mewajibkan bukti BPE/NTTE aktual; setoran mencatat NTPN & KAP-KJS. |
| `F05-05` | 05 Pajak Masa (`L5.6`) | B5 Simpan balik nomor resmi | Coretax Sync | — (ada `#simpan-balik` di `(2).html` baris 4069) | — | — | **MISSING** | Tidak ada halaman/impor simpan balik massal di aplikasi modular; nomor faktur/bupot diisi manual per baris. |
| `F05-06` | 05 Pajak Masa (`L5.7`) | C6 Buku vs Coretax (selisih ≤ Rp1.000, koreksi/penjelasan) | Tax Reconciliation | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L186-L214) (`ekualisasi`, `telusur`) | `#ekualisasi`, `#telusur` | `tax.test.js` (Test #13, #17) | **PARTIAL** | Tersedia ekualisasi 9 pos × 12 masa + status `Dijelaskan`, namun belum ada tampilan khusus `#buku-vs-coretax` dan ambang default `param.tol` tidak dikunci ≤ Rp1.000 seperti flowmap. |
| `F05-07` | 05 Pajak Masa (`L5.8–L5.11`) | C7 Ekualisasi, status setor/lapor, potensi SP2DK | Equalization & SP2DK | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L229-L239), [tax.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tax.js) | `#ekualisasi`, `#sp2dk` | `tax.test.js` (Test #14) | **PASS** | Skor risiko, potensi sanksi, draft tanggapan SP2DK, dan disclaimer non-DJP teruji. |
| `F06-01` | 06 Akhir Tahun (`L6.1`) | Usulkan koreksi fiskal & terima/ubah/tolak | Fiscal Recon | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L241-L253), [tax.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tax.js) | `#fiskal` | `tax.test.js` (Test #10) | **PASS** | Koreksi otomatis dari COA (FPO/FNE) + koreksi manual + trace ke GL tersedia. |
| `F06-02` | 06 Akhir Tahun (`L6.2`) | Laba fiskal → PPh Badan, kredit pajak, PPh 29 | Corporate Tax | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L255-L264), [tax.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tax.js#L1177-L1255) | `#badan`, `#rekap` | `tax.test.js` (Test #9, #11, #12, #19) | **PASS** | Pasal 17, 31E, PP 55/2022 vs PP 20/2026, kompensasi rugi 5 tahun, kredit pajak, PPh 29/28A/25 teruji. |
| `F06-03` | 06 Akhir Tahun (`L6.3`) | Simulasi skema & batas omzet | Tax Simulation | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L105), [tax.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tax.js#L1177) | `#rekap`, `#badan` | `tax.test.js` (Test #19) | **PARTIAL** | Perbandingan tarif umum vs final 0,5% tersedia di `#rekap`/`#badan`, namun modul simulasi proyeksi penuh (`#simulasi` di `(2).html`) belum ada di modular. |
| `F06-04` | 06 Akhir Tahun (`L6.4`) | Cetakan lampiran SPT Tahunan (L1, L9, L10A, L11A) | Tax Forms | — (ada `#cetakan-djp` di `(2).html`) | — | — | **MISSING** | `#badan` hanya menampilkan checklist lampiran dan salinan teks ringkas; format cetakan DJP L1/L9/L10A/L11A belum tersedia di modular. |
| `F06-05` | 06 Akhir Tahun (`L6.5–L6.6`) | Posting jurnal penutup 31 Des (`JP-99`) & rollover saldo awal | Year-End Closing | [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js#L376-L420) (`computeYear`, `closeFiscalYear`), [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L345) | `#tutup` | `accounting.test.js` (Scenarios 17–18, Phase 2 Task 3) | **PASS** | `JP-99` menutup akun nominal ke `3200-01`, idempoten, mengunci 12 bulan, dan meneruskan saldo riil + stok ke tahun `Y+1`. |

*(Catatan: Jumlah baris pada Traceability Matrix adalah **39 proses**; pada ringkasan eksekutif di atas, beberapa sub-proses terkait telah dikelompokkan—berikut hitungan eksak dari 39 baris tabel di atas: **PASS: 20**, **PARTIAL: 8**, **MISSING: 9**, **MISMATCH: 2**, **UNVERIFIED: 0**, **BLOCKED: 0**, **OUT OF SCOPE: 0**).*

---

## 7. Business Process Audit

1. **Alur Setup Perusahaan & Saldo Awal (Halaman 01):**
   - Pembuatan perusahaan, validasi NPWP/bentuk/sektor/PKP, dan pemetaan COA otomatis per sektor (`L1-A`, `L1-B`, `L1-D`) berjalan baik.
   - **Gap:** Tidak ada fitur tambah akun COA kustom & pemetaan Coretax (`L1.3`), tidak ada 11 cek kewajaran saldo awal & penguncian saldo awal oleh Direktur (`L1.6`), dan input saldo awal tidak otomatis menyeimbangkan selisih ke Laba Ditahan.
2. **Alur Pencatatan Satu Pintu (Halaman 02):**
   - Form transaksi, Scan Nota (dengan AI + audit forensik + hash SHA-256 anti-duplikat), Jurnal Manual/Penyesuaian, dan Upload GL CSV semuanya bermuara ke `postTransaction()`.
   - **Gap:** Cara 3 (`Upload Excel Transaksi`) hilang di versi modular; `Review otomatis 21 aturan` (`L2.9`) tidak ada; user dengan `approve: true` langsung memposting tanpa melewati `Kotak Verifikasi`.
3. **Alur Akhir Bulan & Tutup Buku (Halaman 04):**
   - Rekonsiliasi bank (CSV & Excel 10-kolom + AI), penyusutan `JP-01`, stok opname `JP-02..04`, kunci periode, dan Laporan Keuangan terintegrasi dengan baik.
   - **Gap:** `Kurs valas` akhir bulan (`#kurs-valas`) tidak ada; checklist tutup bulan belum menjadi hard-gate sebelum `lockMonth`.
4. **Alur Pajak Masa A-B-C & Akhir Tahun (Halaman 05–06):**
   - Perhitungan pajak, ekspor XML Faktur Keluaran, workflow pelaporan (wajib BPE/NTTE), ekualisasi, SP2DK, rekonsiliasi fiskal, PPh Badan, dan `JP-99` tutup tahun sudah matang.
   - **Gap:** `#simpan-balik`, `#buku-vs-coretax` (ambang Rp1.000), `#simulasi` penuh, dan `#cetakan-djp` (L1, L9, L10A, L11A) belum dipindahkan dari `(2).html` ke aplikasi modular.

---

## 8. Core Engine Audit

1. **Accounting Engine ([engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js)):**
   - **Kelebihan:** `auditCOA()` memvalidasi integritas COA dan kontra-akun di 3 sektor; `validateTransaction()` menolak jurnal tak seimbang, tanggal invalid, periode terkunci, overpayment, dan stok negatif; `reverseTransaction()` menjaga immutability dengan `Jurnal Pembalik`; `closeFiscalYear()` bersifat idempoten.
   - **Kekurangan terhadap Flowmap:** Hanya mendukung metode persediaan **Periodik** (belum ada **FIFO**); tidak memproses transaksi **Valas** (`cur`/`kurs`/`kursP`).
2. **Tax Engine ([tax.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tax.js)):**
   - **Kelebihan:** `resolveTaxRule()` memusatkan aturan PPN historis (10%, 11%, 12%×11/12) dan PPh (21 TER A/B/C, 22, 23, 4(2), 26, Pasal 17/31E, PP 55/2022, PP 20/2026) lengkap dengan `legalRef`; `validateCoretaxXML()` memvalidasi XML Coretax; `taxToGLReconciliation()` membandingkan GL dengan subledger pajak.
3. **Core Auth, RBAC & Company Isolation ([src/core/](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/)):**
   - **Kelebihan:** Isolasi perusahaan pada `database.mjs` dan `core.mjs` mencegah kebocoran data lintas perusahaan; password di-hash PBKDF2; backup/restore tervalidasi.
   - **Celah Integrasi (`LegacyDataAdapter`):**
     - `ACTION_PERMISSIONS.saveTrx` hanya meminta `['transaction:create', 'transaction:update']` (plus `transaction:submit`), padahal di `app.js#saveTrx` jika `role().approve` bernilai `true` transaksi langsung berstatus `disetujui` (membutuhkan `transaction:approve` & `transaction:post`).
     - `ACTION_PERMISSIONS.lkAjukan` dipetakan ke `['opening-balance:submit']`, padahal `lkAjukan` di `akun.js` adalah pengajuan Laporan Keuangan tahunan.
     - `opening-balance:approve`, `opening-balance:lock`, `opening-balance:reopen` di `permissions.mjs` tidak dipanggil oleh aksi UI mana pun.

---

## 9. UI Conformance Audit

- **Struktur Navigasi Modular (`index.html` + `app.js`):** Memiliki 43 route dengan mode `Ringkas` dan `Lengkap`, sesuai dengan pemisahan pengguna awam vs akuntan pada Halaman 02 flowmap.
- **Layar Flowmap yang Belum Tersedia di Modular (tetapi ada di `Simulasi web akuntansi dan pajak (2).html`):**
  - `#coa-peta` (tambah akun & pemetaan ke COA Coretax)
  - `#sa-cek` (11 cek kewajaran & kunci saldo awal)
  - `#upload-transaksi` (impor Excel transaksi massal)
  - `#review-input` (hasil review otomatis 21 aturan)
  - `#kurs-valas` (penyesuaian kurs akhir bulan)
  - `#simpan-balik` (unggah balik nomor resmi Coretax)
  - `#buku-vs-coretax` (perbandingan buku vs Coretax per pos per masa ≤ Rp1.000)
  - `#simulasi` (simulasi skema & batas omzet penuh)
  - `#cetakan-djp` (cetakan lampiran L1, L9, L10A, L11A)

---

## 10. Integration Audit (10 Alur Khusus)

| # | Alur Integrasi | Status | Bukti Aliran Data Aktual |
| :--- | :--- | :--- | :--- |
| 1 | **Company Setup → COA → Master Data → Opening Balance** | **PARTIAL** | `company.mjs` & `data.js` menyaring COA sektor dan menginisialisasi `baseCompany()`, `pajak.js#master` mengisi barang/lawan, `pajak.js#saldo` mengisi `c.saldoAwal` yang dibaca `computeYear()`. Namun tambah COA kustom (`#coa-peta`), 11 cek kewajaran, dan lock saldo awal belum terhubung. |
| 2 | **Input Transaksi → Verifikasi → Approval** | **PARTIAL** | Untuk `Staff Finance`, data mengalir `saveTrx`/`scanSave` → `status: 'diajukan'` → `Kotak Verifikasi` (`#verifikasi`) → `ACT.approve()`. Namun untuk `Manager`/`Direktur`, `saveTrx` langsung memposting `disetujui` tanpa melewati verifikasi & review 21 aturan. |
| 3 | **Approval → Journal Posting** | **PASS** | `ACT.approve` / `ACT.approveAll` memanggil `postTransaction(c, { ...t, status: 'disetujui' })` / `postBatch()` di `engine.js`, memvalidasi periode & keseimbangan, lalu memicu `computeYear()` + `queueSave()`. |
| 4 | **Journal → General Ledger → Trial Balance** | **PASS** | `computeYear(c, Y)` membaca `trxYear(c, Y)` berstatus `disetujui`, menjalankan `journalOf(c, t)` + `JP-01..JP-04`, mengakumulasi saldo `bal[akun]`, dan membentuk `tb` (Trial Balance). |
| 5 | **General Ledger → Laporan Keuangan** | **PASS** | `buildLR`, `buildNeraca`, `buildCashFlow`, `buildEquityChanges`, dan `buildCOGSReport` di `engine.js` membaca langsung dari `bal`, `opening`, dan `entries` hasil `computeYear()`. |
| 6 | **Transaksi → Perhitungan PPN/PPh** | **PASS** | `calcTrx()` menghitung DPP/PPN/PPh per transaksi; `fakturKeluaran()`, `fakturMasukan()`, `bupotDibuat()`, `bupotDiterima()`, `sptPPN()`, dan `pphMasa()` di `tax.js` membaca langsung `c.trx` berstatus `disetujui`. |
| 7 | **Rekonsiliasi Bank → Monthly Closing** | **PARTIAL** | Mutasi bank baru dapat dibuat menjadi transaksi (`bankNew`), namun `ACT.lockMonth` tidak mewajibkan rekonsiliasi bank selesai (`bank[k].done`), dan `panelKontrol` / checklist `tutup` hanya bersifat informatif (soft check). |
| 8 | **Monthly Closing → Period Lock** | **PASS** | `ACT.lockMonth` menulis `c.closed['YYYY-MM']`; `isPeriodClosed(c, tgl)` pada `validateTransaction`, `editTrx`, `delTrx`, `unapprove`, dan `reverseTransaction` memblokir perubahan pada bulan terkunci. |
| 9 | **Tax Period → Coretax Preparation** | **PARTIAL** | `sptPPN()`, `fakturKeluaran()`, dan `buildCoretaxFakturXML()` mengalirkan data masa ke XML Coretax dan `lapor`/`bayar`. Namun fitur `simpan-balik` massal dan `buku-vs-coretax` ≤ Rp1.000 belum ada di modular. |
| 10 | **Fiscal Reconciliation → Annual Tax → Year-End Closing** | **PASS** | `fiskal(c, Y)` menarik saldo GL & koreksi FPO/FNE → `pphBadan(c, Y)` menghitung PKP, 31E, kredit pajak, PPh 29 → `closeFiscalYear(c, Y)` memposting `JP-99` ke `3200-01`, mengunci 12 bulan, dan meneruskan saldo ke tahun `Y+1`. |

---

## 11. Test Coverage

Seluruh 8 suite pengujian dijalankan langsung dengan `node` pada 23 Desember 2026: **88/88 test PASS (0 fail, 0 skipped)**.

| Berkas Test | Jumlah Test | Lulus | Gagal | Cakupan Utama |
| :--- | :--- | :--- | :--- | :--- |
| [accounting.test.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tests/accounting.test.js) | 24 | 24 | 0 | Siklus akuntansi 3 sektor, GL, subledger AR/AP, aset tetap, manufaktur COGM, period lock, closing `JP-99`, 12 laporan, 43 route. |
| [tax.test.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tests/tax.test.js) | 25 | 25 | 0 | Tax engine, PPN, PPh 21/22/23/4(2)/26, UMKM PP 55/2022 & PP 20/2026, rekonsiliasi fiskal, PPh Badan, ekualisasi, SP2DK, XML Coretax, Tax-to-GL. |
| [core.test.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tests/core.test.js) | 13 | 13 | 0 | Auth PBKDF2, session TTL, RBAC matrix, isolasi perusahaan, IndexedDB v1→v2, backup/restore, migrasi legacy. |
| [ai.test.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tests/ai.test.js) | 12 | 12 | 0 | Parsing JSON AI, retry, fallback Gemini ↔ OpenRouter, audit forensik, `server.js` HTTP. |
| [bank_excel_import.test.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tests/bank_excel_import.test.js) | 5 | 5 | 0 | Impor Excel mutasi bank 10 kolom, validasi header/nominal/COA, blokir duplikat, multi-sheet. |
| [bank_ai_import.test.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tests/bank_ai_import.test.js) | 3 | 3 | 0 | Klasifikasi AI mutasi bank, accept/ignore, apply selected, revert. |
| [real_data_mode.test.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tests/real_data_mode.test.js) | 3 | 3 | 0 | Startup tanpa data dummy (`sample.js` tidak dimuat), empty states 3 sektor, preservasi `localStorage`. |
| [scan_verifikasi.test.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tests/scan_verifikasi.test.js) | 3 | 3 | 0 | Alur Scan Nota → Draft/Pengajuan → Kotak Verifikasi → Approval → GL di 3 sektor. |
| **Total** | **88** | **88** | **0** | **Semua suite lulus pada eksekusi aktual.** |

**Gap Test Coverage:** Belum ada test untuk FIFO, transaksi Valas, 11 cek kewajaran & lock saldo awal, review otomatis 21 aturan, Upload Excel Transaksi, maupun pemisahan izin `lkAjukan` vs `opening-balance`.

---

## 12. Gap Analysis & 13. Temuan P0–P3

### P0 — Critical (Integritas Data, Pajak, & Permission)
1. **P0-1 (`F02-07`):** `ACTION_PERMISSIONS.saveTrx` di `src/core/legacy-adapter.mjs` hanya memeriksa `transaction:create/update/submit`, namun `app.js#saveTrx` langsung memposting `disetujui` jika `role().approve` bernilai `true`. Ini melanggar pemisahan alur approval dan berisiko melewati verifikasi/review otomatis.
2. **P0-2 (`F04-08`):** `ACTION_PERMISSIONS.lkAjukan` di `src/core/legacy-adapter.mjs` dipetakan ke `opening-balance:submit`, padahal `lkAjukan` mengajukan Laporan Keuangan tahunan.
3. **P0-3 (`F01-07`):** Tidak ada mekanisme **11 cek kewajaran & penguncian saldo awal** (`opening-balance:approve/lock/reopen`) di aplikasi modular, sehingga saldo awal dapat diubah sewaktu-waktu tanpa alasan/otorisasi Direktur.
4. **P0-4 (`F03-03`, `F03-04`, `F04-05`):** Mesin jurnal (`engine.js`) tidak mendukung metode **FIFO** dan **Valas / Kurs KMK** meskipun diwajibkan oleh Halaman 03 & 04 flowmap dan skema `company.mjs` sudah mencantumkan `fifo`.

### P1 — High (Integrasi Modul Utama, Approval, & Closing)
5. **P1-1 (`F02-06`):** Tidak ada **Review otomatis 21 aturan** (`L2.9`) sebelum transaksi masuk Kotak Verifikasi / Auto-Approve.
6. **P1-2 (`F02-03`):** **Cara 3: Upload Excel Transaksi** (`#upload-transaksi`) hilang dari aplikasi modular (baru tersedia di `(2).html`).
7. **P1-3 (`F01-04`):** Fitur **Tambah akun COA sendiri & petakan ke COA Coretax** (`#coa-peta`) tidak ada di modular.
8. **P1-4 (`F04-06`, `F04-04`):** Checklist tutup bulan (`#tutup`) tidak menjadi gate bagi `lockMonth`, tidak menyimpan snapshot LK bulanan, dan kompensasi PPN (`L3.4`) tidak otomatis membentuk jurnal reklasifikasi GL.
9. **P1-5 (`F05-05`, `F05-06`):** Fitur **Simpan balik nomor resmi** (`#simpan-balik`) dan **Buku vs Coretax ≤ Rp1.000** (`#buku-vs-coretax`) belum ada di aplikasi modular.

### P2 — Medium (UI, Validasi, & Test Coverage)
10. **P2-1 (`F01-03`, `F01-05`, `F01-06`):** UI `#profil` tidak menampilkan pilihan metode persediaan/basis akrual secara penuh; `#master` hanya 4 tab (flowmap 6 tab); `#saldo` tidak otomatis melempar selisih ke `3200-01`.
11. **P2-2 (`F06-03`, `F06-04`):** Halaman `#simulasi` penuh dan `#cetakan-djp` (L1, L9, L10A, L11A) belum dipindahkan dari `(2).html` ke `pajak.js`.
12. **P2-3:** Belum ada automated test untuk jalur P0/P1 yang belum terimplementasi (FIFO, Valas, 21 aturan, Excel Transaksi, Lock Saldo Awal).

### P3 — Low (Dokumentasi & Penyempurnaan Minor)
13. **P3-1:** [CORE_ENGINE.md](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/docs/CORE_ENGINE.md) masih menyebut status "Batch 1" ("COA, saldo awal, transaksi, jurnal, approval, dan audit trail belum diaktifkan oleh batch ini"), padahal `LegacyDataAdapter` sudah diintegrasikan ke `index.html`.
14. **P3-2:** [ACCOUNTING_RULES.md](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/docs/ACCOUNTING_RULES.md) hanya mendokumentasikan metode Periodik dan belum mencantumkan catatan status dukungan FIFO/Valas.

---

## 14. Roadmap Koreksi

Roadmap disusun mengikuti urutan dependensi flowmap (`01 → 02 → 03 → 04 → 05 → 06`) tanpa menulis ulang fitur yang sudah benar dan teruji.

### Batch 1 — Hardening RBAC, Saldo Awal & COA Mapping (Flowmap 01)
- **Tujuan:** Menutup celah P0 pada permission dan melengkapi fase Setup & Saldo Awal.
- **Modul yang diperbaiki:** `src/core/permissions.mjs`, `src/core/legacy-adapter.mjs`, `pajak.js` (`profil`, `master`, `saldo`), `engine.js`.
- **Gap yang diselesaikan:** `P0-1`, `P0-2`, `P0-3`, `P1-3`, `P2-1`.
- **Dependensi:** Tidak ada (fondasi).
- **Acceptance Criteria:**
  - `saveTrx` memeriksa izin `transaction:approve` & `transaction:post` bila langsung menyetujui, atau mewajibkan alur lewat Kotak Verifikasi.
  - `lkAjukan` menggunakan permission khusus LK/report (bukan `opening-balance:submit`).
  - Tersedia UI tambah akun COA + pemetaan ke COA Coretax (`#coa-peta`), 11 cek kewajaran saldo awal (`#sa-cek`), dan lock/unlock saldo awal dengan alasan di jejak audit.
- **Regression Test:** `node --test tests/core.test.js tests/accounting.test.js` + test baru untuk lock saldo awal & COA mapping.
- **Syarat PASS untuk melanjutkan:** Semua test `core.test.js` & `accounting.test.js` lulus 100%, tidak ada regresi pada isolasi perusahaan.

### Batch 2 — Pipeline Pencatatan Satu Pintu & Mesin Jurnal (Flowmap 02 & 03)
- **Tujuan:** Menyamakan jalur input & mesin jurnal modular dengan Halaman 02 & 03 flowmap.
- **Modul yang diperbaiki:** `engine.js`, `excel.js`, `akun.js`, `app.js`, `main.js`.
- **Gap yang diselesaikan:** `P0-4` (FIFO & Valas), `P1-1` (21 aturan review otomatis), `P1-2` (Upload Excel Transaksi).
- **Dependensi:** Batch 1 selesai.
- **Acceptance Criteria:**
  - Fungsi `reviewInput` (21 aturan) berjalan sebelum transaksi disimpan ke Kotak Verifikasi atau disetujui otomatis.
  - Porting fitur `#upload-transaksi` dari `(2).html` ke modul `excel.js`/`akun.js`.
  - `engine.js` mendukung opsi FIFO (`Dr 5001-05 Cr 1401-01`) dan transaksi Valas (`valas × kurs` & kurs KMK pajak).
- **Regression Test:** `node --test tests/accounting.test.js tests/scan_verifikasi.test.js tests/bank_excel_import.test.js` + test baru FIFO, Valas, dan 21 aturan.
- **Syarat PASS untuk melanjutkan:** Seluruh test mesin jurnal & impor lulus tanpa merusak skenario Periodik/IDR yang sudah ada.

### Batch 3 — Akhir Bulan, Revaluasi Kurs & Closing Gate (Flowmap 04)
- **Tujuan:** Memastikan integrasi rekonsiliasi → penyesuaian → tutup bulan → snapshot berjalan ketat.
- **Modul yang diperbaiki:** `akun.js` (`tutup`, `laporan`), `engine.js`, `main.js`.
- **Gap yang diselesaikan:** `P1-4` (Hard-gate checklist tutup bulan, snapshot periode, jurnal kompensasi PPN, modul `#kurs-valas`).
- **Dependensi:** Batch 2 (Valas) selesai.
- **Acceptance Criteria:**
  - `#kurs-valas` tersedia dan memposting selisih kurs ke `4501-01`/`5421-01`.
  - `lockMonth` memvalidasi checklist tutup bulan wajib dan menyimpan snapshot ringkasan periode.
- **Regression Test:** `node --test tests/accounting.test.js` + test closing gate & revaluasi kurs.
- **Syarat PASS untuk melanjutkan:** Seluruh test closing & period lock lulus.

### Batch 4 — Pajak Masa Coretax, Akhir Tahun DJP & Dokumentasi (Flowmap 05 & 06)
- **Tujuan:** Melengkapi fitur pajak masa & tahunan dari baseline `(2).html` ke aplikasi modular serta memperbarui dokumentasi.
- **Modul yang diperbaiki:** `pajak.js`, `tax.js`, `docs/CORE_ENGINE.md`, `docs/ACCOUNTING_RULES.md`.
- **Gap yang diselesaikan:** `P1-5` (`#simpan-balik`, `#buku-vs-coretax` ≤ Rp1.000), `P2-2` (`#simulasi`, `#cetakan-djp` L1/L9/L10A/L11A), `P3-1`, `P3-2`.
- **Dependensi:** Batch 3 selesai.
- **Acceptance Criteria:**
  - Fitur `#simpan-balik`, `#buku-vs-coretax`, `#simulasi`, dan `#cetakan-djp` tersedia di modular dengan integrasi penuh ke `tax.js`.
  - Dokumentasi mencerminkan status aktual seluruh modul.
- **Regression Test:** Jalankan penuh seluruh suite `tests/*.test.js` (88+ test).
- **Syarat PASS untuk melanjutkan:** 100% test lulus, 0 temuan P0/P1 tersisa.

---

## 15. Final Verdict

**Status Audit (39 Proses Flowmap):**
- `PASS`: **20**
- `PARTIAL`: **8**
- `MISSING`: **9**
- `MISMATCH`: **2**
- `UNVERIFIED`: **0**
- `BLOCKED`: **0**
- `OUT OF SCOPE`: **0**

**Final Verdict:** **`PARTIALLY CONFORMANT`**

Fondasi arsitektur lokal (`src/core/`), mesin akuntansi Periodik/IDR (`engine.js`), mesin pajak (`tax.js`), dan integrasi AI/Excel mutasi bank pada aplikasi modular sudah kuat dan teruji (88/88 test lulus). Namun aplikasi modular belum sepenuhnya sesuai dengan `Flowchart_Panduan_Developer.drawio`/`.pdf` karena beberapa fitur kunci yang telah ada di baseline `Simulasi web akuntansi dan pajak (2).html` dan di spesifikasi flowmap (FIFO, Valas/Kurs KMK, 21 aturan review otomatis, Upload Excel Transaksi, Tambah/Peta COA, 11 cek & kunci saldo awal, Simpan Balik Coretax, Buku vs Coretax ≤ Rp1.000, dan Cetakan DJP) belum diimplementasikan di aplikasi modular, serta masih terdapat 2 ketidaksesuaian RBAC pada `LegacyDataAdapter`.
