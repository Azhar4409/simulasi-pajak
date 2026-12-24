# Dokumentasi Aturan Akuntansi — Simulasi Pembukuan Pajak

Dokumen ini mendokumentasikan aturan akuntansi aktual yang diimplementasikan pada [engine.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/engine.js) dan [data.js](file:///d:/Dih/Simulasi%20Pembukuan%20Pajak/data.js) untuk ketiga sektor usaha (**Dagang/Umum L1-A**, **Manufaktur L1-B**, dan **Jasa L1-D**). Referensi standar akuntansi (SAK EMKM / PSAK yang relevan) hanya dicantumkan pada perlakuan yang secara langsung selaras dengan implementasi.

---

## 1. Pengakuan Pendapatan (`Penjualan`, `Pendapatan Lain`, `Terima Uang Muka`)
- **Kondisi transaksi:** Penjualan barang dagangan/barang jadi/jasa disetujui (`status === 'disetujui'`) secara tunai, sebagian, atau kredit; atau penerimaan uang muka pelanggan.
- **Akun yang terlibat:**
  - *Dagang & Manufaktur:* `4002-xx` (Penjualan Domestik), `4003-01` (Ekspor), `4012-01` (Potongan Penjualan), `1101-xx` (Kas/Bank), `1122-01` (Piutang Usaha), `2203-01` (Uang Muka Pelanggan).
  - *Jasa:* `4021-xx` (Pendapatan Jasa), `4013-03` (Potongan Pendapatan Jasa), `1101-xx`, `1122-01`, `2203-01`.
- **Jurnal debit-kredit:**
  - Penjualan dengan diskon faktur: `Dr Kas/Bank (dibayar)`, `Dr Piutang Usaha (sisa)`, `Dr Potongan Penjualan (diskon)` / `Cr Pendapatan (bruto)`.
  - Uang muka pelanggan: `Dr Kas/Bank` / `Cr 2203-01 Uang Muka Pelanggan`.
- **Dampak laporan:** Pendapatan bruto dan potongan tampil pada Laba Rugi; saldo piutang tampil pada Neraca & Subledger Piutang (`subledgerReport`); kas masuk tampil pada Arus Kas Aktivitas Operasi.
- **Referensi standar:** SAK EMKM Bab 14 (Pendapatan diakui saat penyerahan barang/jasa sebesar nilai wajar imbalan yang diterima/akan diterima; uang muka diakui sebagai liabilitas sampai penyerahan terjadi).

## 2. Pengakuan Beban (`Biaya`, `Pengeluaran Lain`)
- **Kondisi transaksi:** Beban usaha (gaji, sewa, jasa profesional, utilitas, ATK, administrasi bank, ongkos kirim penjualan, dll.) atau beban non-usaha dicatat saat terjadi (*accrual basis*).
- **Akun yang terlibat:** `5311-xx` s.d. `5399-xx` (Beban Usaha), `5405..5499` (Beban Non-Usaha), `5050..5069` (Tenaga Kerja & Overhead Pabrik pada Manufaktur), `1101-xx` (Kas/Bank), `2102-01` / `2228-01` (Utang).
- **Jurnal debit-kredit:** `Dr Akun Beban (neto)` / `Cr Kas/Bank (dibayar)` & `Cr Utang Usaha/Lainnya (sisa)`.
- **Dampak laporan:** Mengurangi Laba Usaha/Non-Usaha di Laba Rugi; porsi belum dibayar menambah Liabilitas Jangka Pendek; porsi dibayar masuk Arus Kas Aktivitas Operasi.
- **Referensi standar:** SAK EMKM Bab 2 & Bab 15 (Dasar akrual; beban diakui saat kewajiban timbul atau manfaat ekonomi berkurang).

## 3. Piutang dan Utang (`Terima Pelunasan Penjualan`, `Bayar Utang Pembelian`)
- **Kondisi transaksi:** Pelunasan penuh atau sebagian atas faktur terbuka (`openItems`), dengan validasi menolak *overpayment* melebihi sisa faktur.
- **Akun yang terlibat:** `1122-01` (Piutang Usaha), `2102-01` (Utang Usaha), `1101-xx` (Kas/Bank), `2203-01` / `1422-01` (Kompensasi Uang Muka).
- **Jurnal debit-kredit:**
  - Pelunasan piutang: `Dr Kas/Bank (dibayar)`, `Dr Potongan Pelunasan (jika ada)` / `Cr 1122-01 (dibayar + potongan)`.
  - Pelunasan utang: `Dr 2102-01 (dibayar + potongan)` / `Cr Kas/Bank (dibayar)`, `Cr Potongan Pembelian (jika ada)`.
- **Dampak laporan:** Menurunkan saldo piutang/utang di Neraca & Aging/Subledger (`diff = 0`); arus kas masuk/keluar masuk Aktivitas Operasi.

## 4. Persediaan dan HPP (`Pembelian Barang`, `Penyesuaian Persediaan`, `Stok Opname`)
- **Kondisi transaksi:** Metode pencatatan **Periodik** dengan penilaian **Rata-rata Tertimbang** (*weighted average*) per periode: `(nilaiAwal + beliV) / (qtyAwal + beliQ)` (atau NRV *override* bila diisi pada opname). Penambahan/pengurangan fisik non-transaksi dicatat via `Penyesuaian Persediaan` atau opname fisik akhir tahun.
- **Akun yang terlibat:**
  - *Dagang:* `1401-01` (Persediaan), `5001-01/02` (Pembelian), `5003-01` (Ongkos Angkut Pembelian), `5007-01/02` (Biaya Lain Pembelian), `5008-01` (Persediaan Awal), `5009-01` (Persediaan Akhir).
  - *Manufaktur:* `1402-01` (Bahan Baku), `1402-02` (Bahan Penolong), `1403-01` (WIP), `1404-01` (Barang Jadi), serta akun HPP/COGM `5021..5100` dan `5008/5009`.
  - *Jasa:* `1401-01` (Bahan & Perlengkapan Jasa), `5020-03..11`.
  - *Selisih/Kehilangan:* `5399-04` (Selisih/Kehilangan Persediaan).
- **Jurnal debit-kredit:**
  - Pembelian + biaya angkut: `Dr 5001-01 / 5003-01 / 5007-01` / `Cr Kas/Utang`.
  - Akhir periode otomatis (`JP-02` & `JP-03`): `Dr Persediaan Awal (HPP)` / `Cr Persediaan (Neraca)` dan `Dr Persediaan (Neraca)` / `Cr Persediaan Akhir (HPP)` sebesar `nilaiSebelumAdj`.
  - Selisih penyesuaian/opname (`JP-04`): jika rugi `Dr 5399-04` / `Cr Persediaan`; jika lebih `Dr Persediaan` / `Cr 5399-04`.
- **Dampak laporan:** HPP (`5020`) muncul di Laba Rugi & Laporan HPP; Persediaan akhir di Neraca sama dengan total Kartu Stok; selisih kerusakan/kehilangan terpisah di Beban Usaha `5399-04`.
- **Referensi standar:** SAK EMKM Bab 9 (Persediaan diukur pada biaya perolehan yang mencakup harga beli, bea masuk, biaya pengangkutan, dan biaya lain yang dapat diatribusikan langsung; rumus biaya rata-rata tertimbang).

## 5. Retur dan Potongan (`Retur Penjualan`, `Retur Pembelian`, Diskon)
- **Kondisi transaksi:** Pengembalian barang sebagian atau penuh, serta diskon faktur maupun potongan pelunasan.
- **Akun yang terlibat:** `4011-01` (Retur Penjualan), `4012-01` (Potongan Penjualan), `5001-03` / `5029-01` / `5020-05` (Retur Pembelian), `5001-04` / `5029-02` / `5020-06` (Potongan Pembelian).
- **Jurnal debit-kredit:**
  - Retur penjualan: `Dr 4011-01` / `Cr 1122-01` (atau `1101-xx` jika tunai).
  - Retur pembelian: `Dr 2102-01` (atau `1101-xx`) / `Cr 5001-03` (atau `5029-01`/`5020-05`).
- **Dampak laporan:** Mengurangi Penjualan Bersih atau Pembelian Bersih di Laba Rugi, serta memperbarui sisa faktur di `openItems` dan qty di Kartu Stok.

## 6. Aset Tetap dan Penyusutan (`Pembelian Aset`, `JP-01`, `Penjualan Aset`)
- **Kondisi transaksi:** Perolehan aset tetap (kapitalisasi pada harga perolehan neto), penyusutan garis lurus bulanan sejak bulan perolehan dengan dukungan nilai residu (`residu`) dan perubahan estimasi masa manfaat prospektif (`revisi`), serta pelepasan aset penuh atau sebagian unit.
- **Akun yang terlibat:** `1523..1529` / `1521` (Harga Perolehan Aset), `1524..1530` / `1522` (Akumulasi Penyusutan), `5314-01` (Penyusutan Kantor) / `5058-01` (Penyusutan Pabrik), `4503-01` (Laba Pelepasan Aset), `5405-01` (Rugi Pelepasan Aset).
- **Jurnal debit-kredit:**
  - Perolehan: `Dr Aset Tetap` / `Cr Kas atau Utang`.
  - Penyusutan (`JP-01`): `Dr 5314-01` (atau `5058-01`) / `Cr Akumulasi Penyusutan`.
  - Pelepasan sebagian/penuh (`dispQty` unit): `Dr Kas/Piutang (harga jual)`, `Dr Akumulasi Penyusutan (akum s.d. bulan sebelum jual)` / `Cr Aset Tetap (harga perolehan proporsional)` + `Cr 4503-01` (jika laba) atau `Dr 5405-01` (jika rugi).
- **Dampak laporan:** Nilai buku aset (`Harga Perolehan - Akumulasi`) pada Neraca konsisten dengan `fixedAssetReport()` (`diffAset = 0`, `diffAkum = 0`); kas masuk/keluar masuk Aktivitas Investasi.
- **Referensi standar:** SAK EMKM Bab 11 / PSAK 16 (Pengakuan biaya perolehan, penyusutan garis lurus, nilai residu, penghentian pengakuan laba/rugi saat pelepasan) & PSAK 25 (Perubahan estimasi akuntansi diterapkan secara prospektif).

## 7. Akrual, Prepaid, dan Koreksi Periode Sebelumnya (`Jurnal Penyesuaian`)
- **Kondisi transaksi:** Penyesuaian akhir/tengah periode untuk beban yang masih harus dibayar (*accrued expense*), amortisasi beban dibayar di muka (*prepaid*), pendapatan masih harus diterima (*accrued revenue*), pendapatan diterima di muka, serta koreksi kesalahan periode sebelumnya.
- **Akun yang terlibat:** `2195-01` (Beban YMH Dibayar), `1421-xx` (Beban Dibayar di Muka), `1124-01` (Piutang Lain-lain), `2203-01` (Pendapatan Diterima di Muka), `3200-01` (Laba Ditahan untuk koreksi periode lalu).
- **Jurnal debit-kredit:**
  - Akrual beban: `Dr Akun Beban` / `Cr 2195-01`.
  - Amortisasi prepaid: `Dr Akun Beban` / `Cr 1421-xx`.
  - Pendapatan akrual: `Dr 1124-01` / `Cr Akun Pendapatan`.
  - Koreksi periode lalu: `Dr/Cr 3200-01` / `Cr/Dr Akun Neraca terkait`.
- **Dampak laporan:** Akrual/prepaid memengaruhi Laba Rugi & Neraca periode berjalan; koreksi `3200-01` langsung menyesuaikan Laba Ditahan pada Laporan Perubahan Ekuitas tanpa mendistorsi Laba Rugi tahun berjalan.

## 8. Modal, Prive, dan Pinjaman (`Setoran Modal`, `Pengambilan Pribadi`, `Terima Pinjaman`, `Bayar Cicilan Pinjaman`)
- **Kondisi transaksi:** Setoran modal pemilik, pengambilan pribadi (prive), penerimaan pinjaman jangka pendek/panjang, serta pembayaran angsuran pokok + bunga pinjaman.
- **Akun yang terlibat:** `3102-01` / `3120-01` (Modal), `3298-01` (Prive, kontra ekuitas normal `D`), `2201-01` / `2301-01` / `2303-01` / `2304-01` (Utang Pinjaman), `5316-01` (Beban Bunga Pinjaman).
- **Jurnal debit-kredit:**
  - Modal: `Dr Kas/Bank` / `Cr 3102-01`.
  - Prive: `Dr 3298-01` / `Cr Kas/Bank`.
  - Pinjaman: `Dr Kas/Bank` / `Cr 2201-01` (atau `2301-01`).
  - Cicilan: `Dr Pokok Pinjaman`, `Dr 5316-01 Bunga` / `Cr Kas/Bank`.
- **Dampak laporan:** Modal dan prive tampil di Laporan Perubahan Ekuitas (`eq.selisih = 0`). Pada Arus Kas, setoran modal, prive, penerimaan pinjaman, dan pokok cicilan masuk **Aktivitas Pendanaan**, sedangkan bunga pinjaman masuk **Aktivitas Operasi**.

## 9. Produksi dan WIP (`Produksi` — Khusus Manufaktur)
- **Kondisi transaksi:** Pemakaian bahan baku/penolong dan hasil barang jadi dicatat secara kuantitas melalui transaksi `Produksi` (tanpa jurnal langsung). Pada akhir periode, Harga Pokok Produksi (`COGM / 5100`) dihitung dari pemakaian bahan baku, Tenaga Kerja Langsung (`5050`), Overhead Pabrik (`5051..5069`), serta WIP awal (`1403-01`) dikurangi WIP akhir.
- **Alokasi Biaya:** `COGM` dialokasikan ke masing-masing barang jadi berdasarkan bobot `qtyHasil × biayaStandar` (`s.alokasi`), menghasilkan biaya rata-rata unit barang jadi untuk menilai Persediaan Akhir Barang Jadi (`1404-01`) dan HPP (`5020`).
- **Dampak laporan:** Jadwal HPP Produksi (`Lampiran 1B`), Laba Rugi, Laporan HPP, dan Kartu Stok Barang Jadi saling terhubung (`teralokasi === hpprod`).

## 10. Penyesuaian & Penutupan Buku (`closeFiscalYear`, `JP-99`, `reverseTransaction`)
- **Kondisi transaksi:** Penutupan tahun buku (`JP-99`) menutup seluruh saldo akun nominal (`4xxx` & `5xxx`) ke `3200-01 Laba Ditahan`, mengunci seluruh 12 bulan (`Y-01..Y-12`), dan bersifat idempoten. Tahun berikutnya (`Y + 1`) memulai saldo awal dari saldo riil akhir tahun `Y` (`1xxx–3xxx` + laba ditahan baru) dan stok akhir tahun `Y`.
- **Pembalikan:** Transaksi berstatus `disetujui` pada periode terbuka dapat dibatalkan melalui `reverseTransaction()` yang membentuk `Jurnal Pembalik` dengan debit-kredit terbalik agar jejak audit buku besar tetap utuh (*immutable*).

---

## 11. Perbandingan Lintas Sektor (`Dagang`, `Manufaktur`, `Jasa`)

| Aspek | Dagang (`L1-A`) | Manufaktur (`L1-B`) | Jasa (`L1-D`) | Alasan Perbedaan |
| :--- | :--- | :--- | :--- | :--- |
| **Pendapatan Utama** | `4002` / `4003` | `4002` / `4003` (incl. `4002-05` Scrap) | `4021` Pendapatan Jasa | Struktur Lampiran 1 Coretax membedakan penjualan barang vs jasa. |
| **Persediaan (`140x`)** | `1401-01` Barang Dagangan | `1402-01` Bahan Baku, `1402-02` Penolong, `1403-01` WIP, `1404-01` Barang Jadi | `1401-01` Bahan & Perlengkapan Jasa | Manufaktur memproses bahan baku & WIP menjadi barang jadi. |
| **HPP / COGS (`5020`)** | `5001+5003+5007+5008-5009` | `COGM (5100) + 5008 - 5009` | `5020-xx` (Upah, Subkon, Bahan Jasa) | Manufaktur menghitung COGM (Bahan + TKL + Overhead + WIP); Jasa mengakui biaya pokok jasa langsung. |
| **Penyusutan Aset** | `5314-01` | `5058-01` (Pabrik) / `5314-01` (Kantor) | `5314-01` | Penyusutan mesin/bangunan pabrik merupakan unsur Overhead Pabrik (`5070`). |
| **Akun Potongan Beli** | `5001-04` (`K`) | `5029-02` (`K`) | `5020-06` (`K`) | Mengikuti struktur akun pembelian masing-masing sektor di Coretax. |
