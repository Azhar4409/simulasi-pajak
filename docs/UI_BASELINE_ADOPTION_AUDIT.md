# Audit Adopsi Baseline UI & Rencana Migrasi (`UI_BASELINE_ADOPTION_AUDIT.md`)

**Mode:** Read-Only Audit & Implementation Planning (tanpa perubahan kode, HTML, CSS, database, atau data simulasi).  
**Tanggal Audit:** 23 Desember 2026  
**Workspace:** `d:\Dih\Simulasi Pembukuan Pajak`

---

## 1. Executive Summary

Audit ini memverifikasi apakah aplikasi modular ([index.html](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/index.html), [app.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/app.js), [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js), [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js), [main.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/main.js), [style.css](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/style.css)) benar-benar mempertahankan UI dan alur interaksi dari baseline utama [Simulasi web akuntansi dan pajak (2).html](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/Simulasi%20web%20akuntansi%20dan%20pajak%20(2).html).

**Kesimpulan Utama:**
1. **Desain Visual Dipertahankan, Tetapi Cakupan Fitur Belum Utuh:** Aplikasi modular mereplikasi sistem desain CSS dari baseline (tercantum eksplisit pada baris 1 [style.css](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/style.css): `Exact UI Replication of Simulasi web akuntansi dan pajak (2).html`), termasuk sidebar, topbar, mode `Ringkas`/`Lengkap`, `carabar`, `mtabs`, responsive drawer, dan tabel `.stack`. Namun secara fungsional, aplikasi modular baru mengimplementasikan **43 route**, sedangkan baseline `(2).html` memiliki **79 route (`PG`)** termasuk fitur-fitur krusial flowmap seperti `#coa-peta`, `#sa-cek`, `#upload-transaksi`, `#review-input` (21 aturan), `#kurs-valas`, `#simpan-balik`, `#buku-vs-coretax`, `#simulasi`, dan `#cetakan-djp`.
2. **Keunggulan Aplikasi Modular:** Di sisi lain, aplikasi modular memiliki fondasi yang tidak ada di `(2).html`: arsitektur `src/core/` (PBKDF2 Auth, 5 role RBAC, isolasi perusahaan di IndexedDB), mesin akuntansi & pajak yang terpisah dan teruji (**88/88 test PASS**), modul `Produksi & HPP` manufaktur, serta `excel.js` + `ai.js` + `server.js`.
3. **Koreksi Laporan Flowmap Sebelumnya:** Audit ini juga mengoreksi inkonsistensi pada `FLOWMAP_CONFORMANCE_AUDIT.md` (perbedaan hitungan 35 vs 39 proses serta status `PASS` pada proses yang UI/gate-nya belum lengkap seperti tutup bulan/snapshot).
4. **Rekomendasi Arsitektur:** **Opsi C (Hybrid Terstruktur)** — mempertahankan `index.html`, `src/core/`, `engine.js`, dan `tax.js` sebagai satu-satunya sumber data dan business logic, sambil memporting seluruh layar, form, validasi, dan alur interaksi yang masih hilang dari `(2).html` ke modul UI (`app.js`, `akun.js`, `pajak.js`, `excel.js`).

---

## 2. Kondisi Baseline UI (`Simulasi web akuntansi dan pajak (2).html`)

- **Bentuk & Ukuran:** Single-file HTML monolithic (4.841 baris, 924.217 bytes, dimodifikasi 20/12/2026).
- **Navigasi & Routing:** Router hash `#<route>` berbasis objek `PG` dengan **79 key route** dan konfigurasi sidebar `NAV`. Mendukung mode tampilan (`Ringkas` vs `Akuntan/Lengkap`) serta state `shut` pada grup sidebar.
- **Sistem Desain & Responsive:** CSS inline (baris 11–190) dengan palet `light-dark()`, grid responsif (`.g4`, `.g3`, `.g2`, `.g21`, `.dg`, `.g5`), bottom navigation mobile (`.bn`), drawer sidebar, tabel responsif `.stack` (via `MutationObserver` untuk `data-l`), serta drilldown drawer `#drw` dan box review `.revBox`.
- **Fitur Utama yang Hanya Ada di Baseline `(2).html`:**
  - `#cara-pembukuan` (pengaturan metode pembukuan & persediaan terpisah)
  - `#coa-peta` & `#coa-induk` (tambah sub-akun & pemetaan ke COA Coretax)
  - `#sa-cek` (`saCek()` — 11 cek kewajaran saldo awal + pembandingan SPT Tahunan tahun lalu + kunci saldo awal)
  - `#upload-transaksi` (impor Excel transaksi massal dengan template multi-sheet, rekap tanpa barang, dan valas)
  - `reviewInput(x, mode)` & `#review-input` (21 aturan review otomatis: duplikat nota, harga di bawah HPP, stok kurang, non-PKP, NPWP kosong, tarif PPh, kas minus, nilai besar, tanggal mundur, posisi D/K jurnal manual, deskripsi kosong)
  - `#jurnal-berulang` & `#bayar-banyak`
  - `#kurs-valas` (penyesuaian kurs valas akhir bulan & kurs KMK)
  - `#simpan-balik` (unggah balik nomor resmi faktur/bupot dari Coretax)
  - `#buku-vs-coretax` (perbandingan per pos per masa dengan ambang `≤ Rp1.000`)
  - `#simulasi` (simulasi proyeksi omzet & skema PPh Badan)
  - `#cetakan-djp` (cetakan lampiran SPT Tahunan L1, L9, L10A, L11A)
- **Kelemahan Teknis Baseline `(2).html`:** Seluruh business logic akuntansi, pajak, dan UI tercampur dalam satu IIFE global, menyimpan data operasional ke `localStorage`, tidak memiliki autentikasi/RBAC nyata, dan tidak tercakup oleh suite unit test `tests/*.test.js`.

---

## 3. Kondisi UI Modular (`index.html` & Modul JS)

- **Bentuk & Ukuran:** Entry point [index.html](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/index.html) (29 baris, dimodifikasi 23/12/2026) memuat `style.css`, 9 script legacy modular (`data.js`, `tax.js`, `engine.js`, `app.js`, `excel.js`, `ai.js`, `akun.js`, `pajak.js`, `main.js`), dan `src/core/browser-entry.mjs`.
- **Navigasi & Routing:** Router hash berbasis `ROUTES` dengan **43 route** (`beranda`, `profil`, `master`, `saldo`, `tambah`, `scan`, `jurnal`, `verifikasi`, `daftar`, `bank`, `opname`, `produksi`, `laporan`, `tutup`, `dpajak`, `faktur`, `sptppn`, `bayar`, `lapor`, `ekualisasi`, `ujippn`, `peredaran`, `ringkasan`, `health`, `sp2dk`, `fiskal`, `rekap`, `badan`, `kk`, `kalender`, `asisten`, `data`, dll.).
- **Fitur yang Hanya Ada di Aplikasi Modular:**
  - Autentikasi lokal PBKDF2, session 8 jam, isolasi perusahaan, dan IndexedDB (`src/core/*`).
  - Modul `Produksi & HPP` (`#produksi`) dengan alokasi COGM Manufaktur ([app.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/app.js#L634), [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js)).
  - Impor Excel Mutasi Bank 10-kolom ([excel.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/excel.js)) & klasifikasi mutasi AI + Scan Nota AI Gemini/OpenRouter ([ai.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/ai.js), [server.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/server.js)).
  - Tax Engine terpusat ([tax.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tax.js)): PP 20/2026, TER 125-tier PMK 168/2023, `validateCoretaxXML()`, `taxToGLReconciliation()`.
  - Halaman `#health` (Tax Health Check), `#ringkasan`, dan `#telusur`.

---

## 4. UI Traceability Matrix

Status: `PRESERVED`, `PARTIAL`, `MISSING`, `CHANGED`, `UNVERIFIED`.

| ID | Fitur Baseline | Elemen UI Baseline (`(2).html`) | Implementasi Modular | Status | Gap | Dampak |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UI-01` | Profil perusahaan | `PG.profil` (identitas, NPWP, sektor, PKP, rekening) | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L331) (`route('profil')`) | **PRESERVED** | Pengaturan cara pembukuan digabung ke halaman ini. | Konsistensi visual & fungsi profil terjaga. |
| `UI-02` | Cara pembukuan & parameter | `PG['cara-pembukuan']` (basis, metode persediaan, penyusutan, skema PPh) | Digabung sebagian di `#profil`, `#badan`, `#kalender` | **CHANGED** | Halaman khusus `#cara-pembukuan` tidak ada; pilihan persediaan di `#profil` dikunci ke `Periodik` saja dan tidak ada toggle Kas/Akrual. | Pengguna tidak bisa memilih FIFO atau basis Kas dari UI. |
| `UI-03` | COA & pemetaan COA Coretax | `PG.coa`, `PG['coa-peta']`, `PG['coa-induk']` | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L347) (`#master` tab `coa` read-only) | **PARTIAL** | Tidak ada UI tambah akun kustom dan tidak ada `#coa-peta` ke COA Coretax. | Pengguna tidak dapat menambah/memetakan akun sendiri. |
| `UI-04` | Master data | `PG.master` hub + `identitas-lt`, `pihak-lain`, `data-pajak-master` | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L343) (`#master`: 4 tab) | **PARTIAL** | Modular hanya punya 4 tab (`barang`, `lawan`, `coa`, `aturan`); tab rincian lain & pihak lain disederhanakan. | Pengisian master data pajak kurang rinci dibanding baseline. |
| `UI-05` | Saldo awal | `PG['saldo-awal']`, `PG['sa-rincian']`, `PG['sa-pajak']` | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L353) (`#saldo`) | **PARTIAL** | Tidak ada sub-layar rincian/pajak saldo awal dan selisih tidak otomatis diarahkan ke `3200-01`. | Risiko saldo awal tidak selaras dengan subledger/pajak. |
| `UI-06` | 11 cek kewajaran saldo awal | `PG['sa-cek']` & `saCek()` (11 cek + banding SPT tahun lalu + kunci) | Tidak ada | **MISSING** | Belum diimplementasikan di modular meski permission `opening-balance:approve/lock` ada di `permissions.mjs`. | Saldo awal tidak tervalidasi dan tidak terkunci oleh Direktur. |
| `UI-07` | Seluruh form transaksi | `PG.jual`, `terima-bayar`, `transaksi-lain`, `bayar-banyak`, `jurnal-berulang` | [app.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/app.js#L500-L648) (`jual`, `beli`, `biaya`, `terima`, `lain`, `produksi`) | **PARTIAL** | Form utama dipertahankan dengan `carabar`, tetapi `bayar-banyak` & `jurnal-berulang` tidak ada di modular. | Transaksi berulang & pelunasan massal harus diinput satu per satu. |
| `UI-08` | Scan nota | `PG.scan` | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L4-L61) (`#scan`) + AI Vision | **PRESERVED** | Modular justru lebih lengkap (integrasi Gemini/OpenRouter + audit forensik + hash SHA-256). | Alur scan ke draft/pengajuan terjaga dan teruji. |
| `UI-09` | Upload Excel transaksi | `PG['upload-transaksi']` (template 3 sheet, rekap, valas) | Tidak ada (hanya Excel Mutasi Bank) | **MISSING** | Belum dipindahkan ke modular (`excel.js` baru melayani mutasi bank). | Pengguna tidak bisa mengimpor transaksi massal via Excel. |
| `UI-10` | Jurnal universal | `PG['jurnal-universal']` & `PG.jurnal` | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L240-L267) (`#jurnal`, `#penyesuaian`) | **CHANGED** | Form `#jurnal` & `#penyesuaian` ada, namun `jurnal-universal` multi-tipe dengan tab khusus di baseline belum disamakan penuh. | Akuntan kehilangan beberapa pintasan template universal. |
| `UI-11` | Upload GL/TB | `PG['upload-gl']` | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L270-L312) (`#uploadgl`) | **PRESERVED** | Impor CSV GL dengan saran pemetaan COA & validasi keseimbangan terjaga dan teruji atomik. | Alur migrasi pembukuan klien berjalan baik. |
| `UI-12` | Review otomatis 21 aturan | `reviewInput()` & `PG['review-input']` + `.revBox` | Tidak ada | **MISSING** | Tidak ada mesin review 21 aturan pada form maupun kotak verifikasi di modular. | Kesalahan input (harga rugi, kas minus, non-PKP, dll.) tidak terdeteksi otomatis. |
| `UI-13` | Kotak verifikasi dan approval | `PG.verifikasi` (filter, preview, approve/reject) | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L63-L90), [app.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/app.js#L363) | **CHANGED** | Kotak verifikasi ada, tetapi `saveTrx` langsung memposting `disetujui` bila `role().approve` true tanpa lewat verifikasi. | Melanggar prinsip satu pintu kotak verifikasi. |
| `UI-14` | Rekonsiliasi bank | `PG.rekon` + aturan mutasi bank (`rk-all`, `rk-lunas`) | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L95-L238) (`#bank`) | **PRESERVED** | Modular mendukung CSV + Excel 10-kolom + AI klasifikasi, namun pencocokan otomatis nota terbuka (`__rkSug`) berbeda dari baseline. | Fungsi utama rekon bank terjaga. |
| `UI-15` | Aset tetap | `PG.aset` (halaman khusus daftar & penyusutan aset) | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L452) (tab di `#laporan`) | **CHANGED** | Dipindah menjadi sub-tab di `#laporan`, lengkap dengan modal revisi estimasi & pelepasan sebagian/penuh. | Fungsi lengkap dan teruji, hanya lokasi navigasinya berubah. |
| `UI-16` | Persediaan | `PG.persediaan` | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L315) (`#opname`) & `#laporan` | **PARTIAL** | Metode Periodik (weighted average) & stok opname lengkap; metode FIFO dari baseline/flowmap belum ada. | Sektor yang butuh FIFO belum terlayani. |
| `UI-17` | Kurs valas | `PG['kurs-valas']` (revaluasi akhir bulan & kurs KMK) | Tidak ada | **MISSING** | `engine.js` dan UI modular tidak memiliki penanganan transaksi & revaluasi valas. | Transaksi mata uang asing belum didukung di modular. |
| `UI-18` | Tutup bulan | `PG.tutup` (checklist + kunci periode) | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L329) (`#tutup`) | **PARTIAL** | Checklist & `lockMonth` ada, tetapi checklist tidak memblokir `lockMonth` dan tidak menyimpan snapshot LK bulanan. | Periode dapat dikunci meski checklist belum beres. |
| `UI-19` | Laporan keuangan | `PG.lk`, `PG['neraca-lajur']`, `PG['arus-kas']` | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L452) (`#laporan`) | **PRESERVED** | LR, Neraca, Arus Kas, Perubahan Ekuitas, HPP/COGM, dan drilldown ke BB tersedia dan teruji. | Pelaporan keuangan akurat untuk 3 sektor. |
| `UI-20` | Buku besar & umur piutang/utang | `PG['buku-besar']`, `PG['jurnal-umum']`, `PG.umur`, `PG.review` | Sub-tab di `#laporan` & `#daftar` | **PRESERVED** | Seluruh tabel Neraca Saldo, Buku Besar, Umur Piutang/Utang, dan Review LK tersedia di `#laporan`. | Drilldown dan rekonsiliasi subledger berjalan (`diff = 0`). |
| `UI-21` | Pajak masa | `PG.pajak`, `data-spt`, `faktur-masukan`, `bupot-pelanggan`, `buat-xml`, `lapor`, `bayar` | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L16-L148) (`dpajak`, `faktur`, `sptppn`, `bayar`, `lapor`) | **PRESERVED** | Alur A/B/C terstruktur dengan `pajakBar()`, validasi XML Coretax, dan workflow BPE/NTTE. | Pengelolaan pajak masa lebih teruji di modular. |
| `UI-22` | Simpan balik Coretax | `PG['simpan-balik']` (impor balik nomor resmi massal) | Tidak ada | **MISSING** | Nomor NSFP/bupot/BPE di `#faktur`/`#lapor` diisi manual satu per satu. | Kurang efisien untuk volume faktur/bupot besar. |
| `UI-23` | Buku vs Coretax | `PG['buku-vs-coretax']` (per pos per masa ≤ Rp1.000) | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L186) (`#ekualisasi`, `#ujippn`) | **PARTIAL** | Ekualisasi 9 pos × 12 masa ada, namun tampilan khusus `#buku-vs-coretax` dan ambang default ≤ Rp1.000 tidak ada. | Toleransi selisih tidak otomatis mengacu ambang Rp1.000. |
| `UI-24` | Rekonsiliasi fiskal | `PG['rekon-fiskal']` | [pajak.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/pajak.js#L241) (`#fiskal`) | **PRESERVED** | Koreksi otomatis FPO/FNE dari COA + input manual + dasar hukum + trace ke GL. | Rekonsiliasi fiskal berjalan utuh. |
| `UI-25` | Simulasi pajak | `PG.simulasi` (proyeksi tahunan & batas omzet 4,8M) | Ringkasan komparasi di `#rekap` & `#badan` | **PARTIAL** | Komparasi tarif umum vs final 0,5% ada, tetapi halaman simulasi proyeksi terpisah belum dipindahkan. | Fitur simulasi perencanaan pajak lebih terbatas. |
| `UI-26` | Cetakan DJP | `PG['cetakan-djp']` (L1, L9, L10A, L11A) | Checklist ringkas & salin teks di `#badan` | **MISSING** | Belum ada generator tampilan/cetakan lampiran DJP L1, L9, L10A, L11A di modular. | Pengguna tidak mendapat format lampiran SPT Tahunan DJP. |
| `UI-27` | Tutup tahun | `PG.tutup` & `PG.audit` | [akun.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/akun.js#L345) (`#tutup` + `closeFiscalYear`) | **PRESERVED** | `JP-99` menutup akun nominal ke `3200-01`, idempoten, mengunci 12 bulan, dan meneruskan saldo ke tahun `Y+1`. | Tutup tahun teruji penuh. |

**Rekapitulasi UI Traceability Matrix (27 Fitur Utama):**
- `PRESERVED`: **8** (`UI-01`, `UI-08`, `UI-11`, `UI-14`, `UI-19`, `UI-20`, `UI-21`, `UI-24`, `UI-27` → **9** fitur! Mari hitung ulang: 1, 8, 11, 14, 19, 20, 21, 24, 27 = **9**)
- `PARTIAL`: **8** (`UI-03`, `UI-04`, `UI-05`, `UI-07`, `UI-16`, `UI-18`, `UI-23`, `UI-25`)
- `MISSING`: **6** (`UI-06`, `UI-09`, `UI-12`, `UI-17`, `UI-22`, `UI-26`)
- `CHANGED`: **4** (`UI-02`, `UI-10`, `UI-13`, `UI-15`)
- `UNVERIFIED`: **0**

---

## 5. Audit Integrasi UI dengan Core

| Aspek Integrasi | Status | Bukti Aktual pada Kode |
| :--- | :--- | :--- |
| **UI bebas business logic akuntansi/pajak** | **PASS (Modular)** / **FAIL (Baseline)** | Di modular, perhitungan jurnal, laporan, dan pajak dijalankan oleh [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js) & [tax.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/tax.js). Sebaliknya `(2).html` menanamkan logika akuntansi/pajak sendiri di dalam file HTML. |
| **Penyimpanan data operasional (`IndexedDB` vs `localStorage`)** | **PASS (dengan catatan)** | Saat `data-core-auth="required"` aktif di [index.html](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/index.html), `saveLocal()` di [app.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/app.js#L133-L137) **hanya** menyimpan preferensi UI (`activeId`, `year`, `per`, `uiMode`, `shut`, `theme`) ke `localStorage`. Data operasional perusahaan (`trx`, `saldoAwal`, `barang`, `lawan`, `bank`, `pajak`, `opname`, `closed`, `audit`) disimpan ke **IndexedDB** (`STORES.companies`) via `LegacyDataAdapter.persistCompany()`. *(Catatan: `ai.js` masih menyimpan konfigurasi/API key browser di `localStorage` bila mode browser dipakai; fallback `S.coreRequired === false` masih menulis `companies` ke `localStorage` jika `index.html` diubah).* |
| **Sumber identitas & role dari Core** | **PASS** | `S.coreUser` diisi dari `core.auth` ([legacy-adapter.mjs](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/src/core/legacy-adapter.mjs#L131)); `setRole` & `toggleRoleMenu` diblokir oleh `LegacyDataAdapter.dispatchAction()` dan `main.js`. |
| **Validasi permission di Core (bukan sekadar UI)** | **PARTIAL / MISMATCH** | Sebagian besar aksi dicek di `ACTION_PERMISSIONS` & `FIELD_PERMISSIONS`, **tetapi**: (1) `saveTrx` hanya mengecek `transaction:create/update/submit` padahal `app.js#saveTrx` langsung memposting `disetujui` jika `role().approve` true; (2) `lkAjukan` dipetakan ke `opening-balance:submit`; (3) `opening-balance:approve/lock/reopen` belum terhubung ke aksi UI mana pun. |
| **Company scope tidak dapat dimanipulasi via UI** | **PASS** | `core.listCompanyData()`, `readCompanyData()`, dan `saveCompanyData()` memvalidasi `user.companyIds` dan `data.id === companyId` melalui `assertCompanyAccess()`. |
| **Tidak ada dua implementasi fungsi yang berbeda hasil** | **PARTIAL** | Di dalam aplikasi modular sendiri tidak ada duplikasi, **tetapi** keberadaan `(2).html` yang aktif sebagai baseline menciptakan dua mesin akuntansi & pajak yang berbeda (mis. PPN di `(2).html` vs `tax.js` `resolveTaxRule()`). |

---

## 6. Perbandingan Opsi Arsitektur

| Kriteria Penilaian | Opsi A: Baseline `(2).html` sebagai UI Utama | Opsi B: Modular UI (`index.html`) sebagai UI Utama | Opsi C: Hybrid (UI Baseline + Arsitektur Modular & Core) |
| :--- | :--- | :--- | :--- |
| **Kesetiaan terhadap baseline** | Sangat Tinggi (100% identik) | Sedang–Tinggi (desain sama, tapi 10+ fitur/layar hilang) | **Tinggi** (mengadopsi komponen & alur `(2).html` ke struktur modular) |
| **Risiko kehilangan fitur** | Rendah untuk fitur lama, Tinggi untuk fitur baru (`src/core`, AI, Manufaktur) | Tinggi jika tidak ada rencana porting sistematis | **Rendah** (seluruh fitur baseline dipetakan untuk dipindahkan) |
| **Risiko duplikasi business logic** | **Sangat Tinggi** (sulit membuang mesin internal di IIFE 4.841 baris) | Rendah (satu engine di `engine.js` & `tax.js`) | **Rendah** (aturan ketat: UI hanya memanggil `engine.js` & `tax.js`) |
| **Kompleksitas migrasi** | Tinggi (membedah IIFE monolithic untuk disambung ke async IndexedDB/Core) | Sedang | **Sedang** (porting bertahap per modul ke `app.js`/`akun.js`/`pajak.js`) |
| **Kemudahan pemeliharaan** | Rendah (1 file 4.841 baris sulit di-debug/test) | Tinggi | **Tinggi** (pemisahan tanggung jawab jelas + 88 test tetap jalan) |
| **Kompatibilitas dengan flowmap** | Tinggi di UI, Rendah di RBAC/Company Isolation/Core | Tinggi di Core/Tax, Kurang di kelengkapan layar | **Sangat Tinggi** (memenuhi flowmap UI + Core + Engine sekaligus) |
| **Kemudahan pembaruan UI masa depan** | Rendah | Tinggi | **Tinggi** |

---

## 7. Rekomendasi Arsitektur Final

**Pilihan Direkomendasikan: Opsi C — Hybrid Terstruktur** (mempertahankan kerangka modular `index.html` + `style.css` + `src/core/` + `engine.js` + `tax.js`, dan mengadopsi secara penuh layar, form, validasi 21 aturan, serta alur interaksi yang belum dipindahkan dari `Simulasi web akuntansi dan pajak (2).html`).

**Alasan Berbasis Kondisi Kode Aktual:**
1. `style.css` dan `app.js`/`akun.js`/`pajak.js` sudah mereplikasi 100% bahasa visual `(2).html` dan sudah terhubung ke `LegacyDataAdapter` (`IndexedDB` + `Auth` + `RBAC`) serta dilindungi oleh **88 automated tests** (`tests/*.test.js`). Membuang arsitektur modular untuk kembali ke file tunggal `(2).html` (Opsi A) akan merusak seluruh test suite, menghilangkan modul `Produksi & HPP`, `AI SmartProcure`, dan `src/core/`.
2. Sebaliknya, membiarkan UI modular seperti kondisi saat ini (Opsi B tanpa adopsi penuh) akan meninggalkan 6 fitur `MISSING` dan 8 fitur `PARTIAL` yang diwajibkan oleh baseline `(2).html` dan flowmap.
3. Dengan Opsi C, `(2).html` diperlakukan sebagai **spesifikasi referensi UI & interaksi** yang fitur-fiturnya dipindahkan secara modular ke `app.js`/`akun.js`/`pajak.js`/`excel.js`, sementara **hanya ada satu sumber business logic** (`engine.js` & `tax.js`) dan **satu sumber data/auth** (`src/core/`).

---

## 8. Migration Plan

### Pembagian Sumber Tunggal (Single Source of Truth)
- **File Dipertahankan:** `index.html`, `style.css`, `src/core/*.mjs`, `data.js`, `engine.js`, `tax.js`, `excel.js`, `ai.js`, `server.js`, `tests/*.test.js`. *(File `Simulasi web akuntansi dan pajak (2).html` dipertahankan sebagai arsip referensi read-only selama migrasi hingga seluruh fitur selesai dipindahkan).*
- **Sumber UI:** `index.html`, `style.css`, `app.js`, `akun.js`, `pajak.js`, `main.js`.
- **Sumber Business Logic:** `engine.js` (akuntansi, jurnal, stok, aset, laporan) dan `tax.js` (PPN, PPh, rekonsiliasi fiskal, PPh Badan, Coretax XML, ekualisasi, SP2DK).
- **Sumber Data & Auth:** `src/core/core.mjs`, `src/core/database.mjs` (IndexedDB), `src/core/auth.mjs`, `src/core/permissions.mjs`, `src/core/legacy-adapter.mjs`.
- **Kontrak Komunikasi UI ↔ Core:** Semua aksi mutasi wajib melalui `LegacyDataAdapter.dispatchAction()` / `dispatchField()`, dan setiap fungsi baru wajib memiliki entri permission eksplisit di `ACTION_PERMISSIONS` / `FIELD_PERMISSIONS`.

### Urutan Implementasi & Fitur yang Dipindahkan/Diperbaiki

1. **Fase 1 — Perbaikan Kontrak Core & RBAC (Prasyarat):**
   - Perbaiki `ACTION_PERMISSIONS.saveTrx` agar memblokir posting langsung `disetujui` tanpa `transaction:approve` + `transaction:post` (atau arahkan semua input lewat Kotak Verifikasi sesuai opsi `Langsung setujui`).
   - Perbaiki `ACTION_PERMISSIONS.lkAjukan` agar tidak memakai `opening-balance:submit` (gunakan `report:read`/`period:lock` atau permission khusus `report:submit`).
   - Hubungkan `opening-balance:approve`, `opening-balance:lock`, `opening-balance:reopen` ke alur `#sa-cek`.
2. **Fase 2 — Adopsi Setup, COA, & Saldo Awal (`#cara-pembukuan`, `#coa-peta`, `#sa-cek`):**
   - Porting `#coa-peta` (tambah akun kustom & pemetaan ke COA Coretax) ke `#master`.
   - Porting `saCek()` (11 cek kewajaran saldo awal + pembandingan SPT tahun lalu + lock saldo awal) dari `(2).html` ke `#saldo`.
   - Buka pilihan metode persediaan (`Periodik` / `FIFO`) & basis pembukuan (`Akrual` / `Kas`) di `#profil` / `#cara-pembukuan` sesuai `company.mjs`.
3. **Fase 3 — Adopsi Pencatatan Satu Pintu & Review 21 Aturan (`#upload-transaksi`, `#review-input`):**
   - Porting `reviewInput(x, mode)` (21 aturan review otomatis) dari `(2).html` ke `engine.js` dan tampilkan `.revBox` pada form transaksi serta `#verifikasi`.
   - Porting `#upload-transaksi` (impor Excel transaksi massal) menggunakan parser `excel.js` yang diarahkan ke `postBatch()` di `engine.js` (bukan mesin duplikat).
   - Porting fitur `#bayar-banyak` dan `#jurnal-berulang` ke `app.js`/`akun.js`.
4. **Fase 4 — Adopsi Mesin Jurnal FIFO, Valas, & Closing Gate (`#kurs-valas`, `#tutup`):**
   - Tambahkan dukungan lapisan **FIFO** dan konversi **Valas/Kurs KMK** di `engine.js` (`calcTrx`, `journalOf`).
   - Porting halaman `#kurs-valas` untuk revaluasi akhir bulan.
   - Jadikan checklist wajib `#tutup` sebagai gate sebelum `lockMonth` dan tambahkan penyimpanan snapshot periode bulanan.
5. **Fase 5 — Adopsi Fitur Pajak Lanjutan (`#simpan-balik`, `#buku-vs-coretax`, `#simulasi`, `#cetakan-djp`):**
   - Porting `#simpan-balik` dan `#buku-vs-coretax` (ambang `≤ Rp1.000`) ke `pajak.js` menggunakan data `tax.js`.
   - Porting `#simulasi` penuh dan `#cetakan-djp` (L1, L9, L10A, L11A) ke `pajak.js`.

---

## 9. Koreksi Laporan Flowmap Sebelumnya (`FLOWMAP_CONFORMANCE_AUDIT.md`)

Audit ulang ini menemukan beberapa hal yang perlu dikoreksi dari laporan `FLOWMAP_CONFORMANCE_AUDIT.md`:
1. **Inkonsistensi Jumlah Proses (35 vs 39):** Laporan sebelumnya menyebut "35 Proses Flowmap" di Bagian 1 dan 5, tetapi tabel di Bagian 6 berisi 39 baris. Hitungan yang konsisten adalah **39 baris proses** (dan penyebutan "35 proses" harus dihapus/diseragamkan).
2. **Status `PASS` yang Terlalu Longgar:**
   - `F04-07` (*Tutup & kunci bulan + simpan snapshot*): sebelumnya diberi status `PASS`, seharusnya **`PARTIAL`** karena `c.closed[ym]` sudah mengunci transaksi, tetapi **penyimpanan snapshot periode (`L4.3`) belum ada** dan checklist tutup bulan (`F04-06`) belum menjadi hard-gate.
   - `F02-01` (*Form transaksi*): sebelumnya `PASS`, jika dibandingkan dengan baseline `(2).html` yang memiliki `bayar-banyak` & `jurnal-berulang`, lebih tepat dicatat sebagai `PASS` untuk form inti (`jual/beli/biaya/terima/lain/produksi`) dengan catatan fitur tambahan baseline belum dipindahkan.
3. **Klasifikasi P0–P3:** `P0-1` (`saveTrx` RBAC bypass), `P0-2` (`lkAjukan` permission mismatch), `P0-3` (tidak adanya lock/cek saldo awal), dan `P0-4` (tidak adanya FIFO & Valas di `engine.js`) tetap valid sebagai **P0**. Seluruh fitur UI baseline yang belum dipindahkan (`#upload-transaksi`, `#review-input`, `#coa-peta`, `#simpan-balik`, `#buku-vs-coretax`, `#kurs-valas`) tepat berada di **P1**, sedangkan `#simulasi` & `#cetakan-djp` di **P2**.

---

## 10. Risiko, Dependency, dan Acceptance Criteria

### Risiko & Dependency
- **Risiko Duplikasi Logic saat Porting:** Memindahkan kode dari `(2).html` berisiko membawa serta fungsi kalkulasi/jurnal lama (`EM`, `TX`, `SA`). **Mitigasi:** Hanya ambil template HTML/interaksi dari `(2).html`; seluruh kalkulasi wajib memanggil `engine.js` & `tax.js`.
- **Risiko Regresi pada 88 Test Eksisting:** Perubahan pada `saveTrx` dan `engine.js` (FIFO/Valas) berisiko memengaruhi test `accounting.test.js` dan `scan_verifikasi.test.js`. **Mitigasi:** Jalankan penuh `tests/*.test.js` di setiap akhir fase.

### Acceptance Criteria untuk Implementasi
1. Seluruh fitur pada UI Traceability Matrix (`UI-01` s.d. `UI-27`) berstatus `PRESERVED` di aplikasi modular `index.html`.
2. Tidak ada data operasional (`trx`, `saldoAwal`, `barang`, `lawan`, `bank`, `pajak`) yang disimpan di `localStorage` pada mode `data-core-auth="required"`.
3. Seluruh aksi mutasi divalidasi di `LegacyDataAdapter` + `src/core/auth.mjs` sesuai matriks `permissions.mjs` (termasuk `saveTrx`, `lkAjukan`, dan `opening-balance:approve/lock`).
4. Tidak ada dua implementasi aktif untuk mesin jurnal atau mesin pajak yang sama.
5. Seluruh 88 test eksisting + test baru (11 cek saldo awal, 21 aturan review, Upload Excel Transaksi, FIFO, Valas, dan RBAC guard) lulus 100%.
