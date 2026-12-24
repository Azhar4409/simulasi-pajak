/* Centralized Indonesian Tax Engine (Phase 5A–5F)
   Self-contained module loaded after data.js and before engine.js.
   Provides versioned, effective-date-aware tax rules, independent withholding
   calculators, corporate tax & fiscal rule catalog, Coretax XML validation,
   filing lifecycle state machine, and Tax-to-GL reconciliation. */
'use strict';

const _tR = x => Math.round(x || 0);
const _tFloor1000 = x => Math.floor(Math.max(0, x || 0) / 1000) * 1000;
const _tSum = (a, f) => a.reduce((s, x) => s + (f ? f(x) : x), 0);
const _tLastDay = (y, m) => new Date(y, m, 0).getDate();

/* ===== 1. CENTRALIZED TAX RULE REGISTRY (5A) ===== */
const TAX_RULES = [
  // PPN
  {
    id: 'PPN_STD_2010', taxType: 'PPN', objectCode: 'NL', objectName: 'PPN Tarif Umum 10%',
    taxpayerCategory: 'PKP', effectiveStart: '2010-04-01', effectiveEnd: '2022-03-31',
    version: '1.0', rate: 0.10, baseFactor: 1, kodeFaktur: '01',
    formula: '10% x Harga Jual / Penggantian', rounding: 'round',
    exemptions: ['Pasal 16B dibebaskan'], legalRef: 'UU No. 42 Tahun 2009', article: 'Pasal 7 ayat (1)',
    status: 'VERIFIED', notes: 'Berlaku sebelum UU HPP (1 April 2022).'
  },
  {
    id: 'PPN_STD_2022', taxType: 'PPN', objectCode: 'NL', objectName: 'PPN Tarif Umum 11%',
    taxpayerCategory: 'PKP', effectiveStart: '2022-04-01', effectiveEnd: '2024-12-31',
    version: '2.0', rate: 0.11, baseFactor: 1, kodeFaktur: '01',
    formula: '11% x Harga Jual / Penggantian', rounding: 'round',
    exemptions: ['Pasal 16B dibebaskan'], legalRef: 'UU No. 7 Tahun 2021 (HPP)', article: 'Pasal 7 ayat (1) huruf a',
    status: 'VERIFIED', notes: 'Kenaikan PPN menjadi 11% per 1 April 2022.'
  },
  {
    id: 'PPN_NL_2025', taxType: 'PPN', objectCode: 'NL', objectName: 'PPN 12% DPP Nilai Lain (11/12)',
    taxpayerCategory: 'PKP', effectiveStart: '2025-01-01', effectiveEnd: null,
    version: '3.0', rate: 0.12, baseFactor: 11 / 12, kodeFaktur: '04',
    formula: '12% x (11/12 x Harga Jual)', rounding: 'round',
    exemptions: ['Barang mewah tetap DPP 100%'], legalRef: 'UU 7/2021 & PMK No. 131 Tahun 2024', article: 'Pasal 3',
    status: 'VERIFIED', notes: 'Tarif efektif 11% untuk BKP/JKP non-mewah dengan kode faktur 04.'
  },
  {
    id: 'PPN_LUX_2025', taxType: 'PPN', objectCode: 'FULL', objectName: 'PPN 12% Barang Mewah (DPP 100%)',
    taxpayerCategory: 'PKP', effectiveStart: '2025-01-01', effectiveEnd: null,
    version: '3.0', rate: 0.12, baseFactor: 1, kodeFaktur: '01',
    formula: '12% x 100% Harga Jual', rounding: 'round',
    exemptions: [], legalRef: 'UU 7/2021 & PMK No. 131 Tahun 2024', article: 'Pasal 2',
    status: 'VERIFIED', notes: 'Khusus BKP yang tergolong mewah (objek PPnBM).'
  },
  {
    id: 'PPN_BEBAS', taxType: 'PPN', objectCode: 'BEBAS', objectName: 'PPN Dibebaskan (Pasal 16B)',
    taxpayerCategory: 'PKP', effectiveStart: '2010-04-01', effectiveEnd: null,
    version: '1.0', rate: 0, baseFactor: 1, kodeFaktur: '08', pmCreditable: false,
    formula: '0% x DPP (PPN dibebaskan; PM tidak dapat dikreditkan)', rounding: 'round',
    exemptions: ['Fasilitas Pasal 16B ayat (3) UU PPN'], legalRef: 'UU PPN', article: 'Pasal 16B ayat (3)',
    sourceUrl: 'https://pajak.go.id/', status: 'VERIFIED', notes: 'Penyerahan dibebaskan; PPN Masukan terkait tidak dapat dikreditkan.'
  },
  {
    id: 'PPN_TIDAK_DIPUNGUT', taxType: 'PPN', objectCode: 'TIDAK_DIPUNGUT', objectName: 'PPN Tidak Dipungut (Kode 07)',
    taxpayerCategory: 'PKP', effectiveStart: '2010-04-01', effectiveEnd: null,
    version: '1.0', rate: 0, baseFactor: 1, kodeFaktur: '07', pmCreditable: true,
    formula: '0% x DPP (PPN tidak dipungut; PM dapat dikreditkan)', rounding: 'round',
    exemptions: ['Fasilitas Kawasan Berikat / KEK / Pasal 16B(2)'], legalRef: 'UU PPN', article: 'Pasal 16B ayat (2)',
    sourceUrl: 'https://pajak.go.id/', status: 'VERIFIED', notes: 'Berbeda dengan dibebaskan (08): PPN Masukan tetap dapat dikreditkan.'
  },
  {
    id: 'PPN_BESARAN_1_1', taxType: 'PPN', objectCode: 'BESARAN_1_1', objectName: 'PPN Besaran Tertentu 1,1% (Kendaraan Bekas / Freight Forwarding)',
    taxpayerCategory: 'PKP Tertentu', effectiveStart: '2025-01-01', effectiveEnd: null,
    version: '1.0', rate: 0.12, baseFactor: 0.10 * (11 / 12), kodeFaktur: '05', pmCreditable: false,
    formula: '10% x (11/12) x 12% x Harga Jual/Penggantian (= 1,1% efektif)', rounding: 'round',
    exemptions: ['PM atas perolehan terkait tidak dapat dikreditkan (Ps 9A(2) UU PPN)'], legalRef: 'PMK No. 11 Tahun 2025 & UU PPN', article: 'Pasal 9A ayat (1)-(2) & PMK 11/2025',
    sourceUrl: 'https://jdih.kemenkeu.go.id/', status: 'VERIFIED', notes: 'Menggunakan kode faktur 05; PPN Masukan tidak dapat dikreditkan.'
  },
  {
    id: 'PPN_BESARAN_2_2', taxType: 'PPN', objectCode: 'BESARAN_2_2', objectName: 'PPN Besaran Tertentu 2,2% (Kegiatan Membangun Sendiri / KMS)',
    taxpayerCategory: 'OP/Badan KMS', effectiveStart: '2025-01-01', effectiveEnd: null,
    version: '1.0', rate: 0.12, baseFactor: 0.20 * (11 / 12), kodeFaktur: '05', pmCreditable: false,
    formula: '20% x (11/12) x 12% x Total Biaya KMS (= 2,2% efektif)', rounding: 'round',
    exemptions: ['PM atas perolehan bahan/jasa KMS tidak dapat dikreditkan'], legalRef: 'PMK No. 11 Tahun 2025 jo. PMK No. 53 Tahun 2025', article: 'Ketentuan KMS',
    sourceUrl: 'https://jdih.kemenkeu.go.id/', status: 'VERIFIED', notes: 'Disetor paling lambat tgl 15 bulan berikutnya (PMK 81/2024 Ps 94).'
  },
  {
    id: 'PPN_PEMAKAIAN_SENDIRI', taxType: 'PPN', objectCode: 'PEMAKAIAN_SENDIRI', objectName: 'Pemakaian Sendiri / Pemberian Cuma-Cuma (DPP Nilai Lain)',
    taxpayerCategory: 'PKP', effectiveStart: '2025-01-01', effectiveEnd: null,
    version: '1.0', rate: 0.12, baseFactor: 11 / 12, kodeFaktur: '04', pmCreditable: true,
    formula: '12% x (11/12) x (Harga Jual - Laba Kotor)', rounding: 'round',
    exemptions: [], legalRef: 'PMK No. 11 Tahun 2025 & PER-1/PJ/2025', article: 'DPP Nilai Lain Pemakaian Sendiri',
    sourceUrl: 'https://jdih.kemenkeu.go.id/', status: 'VERIFIED', notes: 'DPP menggunakan harga jual dikurangi laba kotor (harga pokok).'
  },
  {
    id: 'PPN_KRIPTO_PASCA_PMK53', taxType: 'PPN', objectCode: 'KRIPTO', objectName: 'Perdagangan Aset Kripto (Pasca PMK 53/2025)',
    taxpayerCategory: 'Pedagang/Penyelenggara Kripto', effectiveStart: '2025-08-01', effectiveEnd: null,
    version: '2.0', rate: 0, baseFactor: 0, kodeFaktur: '', pmCreditable: false,
    formula: 'Tidak dikenai PPN besaran tertentu sejak 1 Agustus 2025', rounding: 'round',
    exemptions: ['PMK 53/2025 menghapus PPN besaran tertentu aset kripto'], legalRef: 'PMK No. 53 Tahun 2025', article: 'Perubahan PMK 11/2025 (efektif 1 Agu 2025)',
    sourceUrl: 'https://jdih.kemenkeu.go.id/', status: 'VERIFIED', notes: 'Mengubah perlakuan PPN atas penyerahan aset kripto mulai 1 Agustus 2025.'
  },
  {
    id: 'PPN_NONE', taxType: 'PPN', objectCode: 'NONE', objectName: 'Non-PKP / Bukan Objek PPN',
    taxpayerCategory: 'Non-PKP', effectiveStart: '2010-04-01', effectiveEnd: null,
    version: '1.0', rate: 0, baseFactor: 0, kodeFaktur: '', pmCreditable: false,
    formula: 'Tidak dikenakan PPN', rounding: 'round',
    exemptions: [], legalRef: 'UU PPN', article: 'Pasal 3A & Pasal 4A',
    sourceUrl: 'https://pajak.go.id/', status: 'VERIFIED', notes: 'Transaksi tanpa PPN.'
  },

  // PPh 21
  {
    id: 'PPH21_LEGACY_PRE2022', taxType: 'PPh 21', objectCode: '21-100-01', objectName: 'PPh 21 Pegawai Tetap (Pasal 17 pra-HPP)',
    taxpayerCategory: 'Pegawai Tetap', effectiveStart: '2016-01-01', effectiveEnd: '2021-12-31',
    version: '1.0', rate: null, baseFactor: 1, kodeFaktur: '21-100-01',
    formula: 'Tarif Pasal 17 UU 36/2008 atas PKP disetahunkan / 12', rounding: 'floor',
    exemptions: ['PTKP PMK 101/2016'], legalRef: 'UU No. 36 Tahun 2008 & PMK 101/PMK.010/2016', article: 'Pasal 17 ayat (1) huruf a',
    status: 'VERIFIED', notes: 'Lapisan I s.d. Rp50 jt (5%), II 50–250 jt (15%), III 250–500 jt (25%), IV >500 jt (30%).'
  },
  {
    id: 'PPH21_LEGACY_2022', taxType: 'PPh 21', objectCode: '21-100-01', objectName: 'PPh 21 Pegawai Tetap (Pasal 17 UU HPP)',
    taxpayerCategory: 'Pegawai Tetap', effectiveStart: '2022-01-01', effectiveEnd: '2023-12-31',
    version: '2.0', rate: null, baseFactor: 1, kodeFaktur: '21-100-01',
    formula: 'Tarif Pasal 17 UU HPP atas PKP disetahunkan / 12', rounding: 'floor',
    exemptions: ['PTKP PMK 101/2016', 'Biaya Jabatan 5% maks 6 jt/th'], legalRef: 'UU No. 7 Tahun 2021 (HPP) & PER-16/PJ/2016', article: 'Pasal 17 ayat (1) huruf a',
    status: 'VERIFIED', notes: 'Lapisan I s.d. Rp60 jt (5%), s.d. 35% >Rp5 M.'
  },
  {
    id: 'PPH21_TER_2024', taxType: 'PPh 21', objectCode: '21-100-01', objectName: 'PPh 21 Pegawai Tetap (TER Bulanan + Masa Terakhir)',
    taxpayerCategory: 'Pegawai Tetap', effectiveStart: '2024-01-01', effectiveEnd: null,
    version: '3.0', rate: null, baseFactor: 1, kodeFaktur: '21-100-01',
    formula: 'Jan-Nov: TER (A/B/C) x Bruto Bulanan; Des: Pasal 17 Setahun - PPh Jan-Nov', rounding: 'floor',
    exemptions: ['Bruto dalam batas PTKP bulanan TER 0%'], legalRef: 'PP No. 58 Tahun 2023 & PMK No. 168 Tahun 2023', article: 'Pasal 2 ayat (2) & Pasal 15',
    status: 'VERIFIED', notes: 'Lapisan TER bawah-menengah terverifikasi; lapisan atas ditandai NEEDS_REVIEW.'
  },
  {
    id: 'PPH21_NONPEG_2024', taxType: 'PPh 21', objectCode: '21-100-07', objectName: 'PPh 21 Bukan Pegawai (50% Bruto x Pasal 17)',
    taxpayerCategory: 'Bukan Pegawai', effectiveStart: '2024-01-01', effectiveEnd: null,
    version: '1.0', rate: null, baseFactor: 0.5, kodeFaktur: '21-100-07',
    formula: 'Tarif Pasal 17 x (50% x Bruto) tanpa kumulatif (x120% jika non-NPWP)', rounding: 'floor',
    exemptions: [], legalRef: 'PMK No. 168 Tahun 2023', article: 'Pasal 11 ayat (3) & Pasal 16 ayat (2)',
    status: 'VERIFIED', notes: 'Penghitungan per pembayaran tanpa kumulatif.'
  },
  {
    id: 'PPH21_HARIAN_2024', taxType: 'PPh 21', objectCode: '21-100-03', objectName: 'PPh 21 Pegawai Tidak Tetap / Harian (TER Harian)',
    taxpayerCategory: 'Pegawai Tidak Tetap', effectiveStart: '2024-01-01', effectiveEnd: null,
    version: '1.0', rate: null, baseFactor: 1, kodeFaktur: '21-100-03',
    formula: '<=450rb: 0%; >450rb-2,5jt: 0,5% x Bruto; >2,5jt: Pasal 17 x (50% x Bruto)', rounding: 'floor',
    exemptions: ['Upah harian s.d. Rp450.000'], legalRef: 'PP No. 58 Tahun 2023 & PMK No. 168 Tahun 2023', article: 'Pasal 2 ayat (2) huruf b',
    sourceUrl: 'https://jdih.kemenkeu.go.id/', status: 'VERIFIED', notes: 'Berlaku untuk penghasilan harian/mingguan/satuan/borongan.'
  },
  {
    id: 'PPH21_KOMISARIS_2024', taxType: 'PPh 21', objectCode: '21-100-12', objectName: 'PPh 21 Dewan Komisaris / Pengawas (Tidak Teratur)',
    taxpayerCategory: 'Dewan Komisaris/Pengawas', effectiveStart: '2024-01-01', effectiveEnd: null,
    version: '1.0', rate: null, baseFactor: 1, kodeFaktur: '21-100-12',
    formula: 'TER Bulanan (A/B/C sesuai PTKP) x Penghasilan Bruto', rounding: 'floor',
    exemptions: [], legalRef: 'PMK No. 168 Tahun 2023', article: 'Pasal 16 ayat (3)',
    sourceUrl: 'https://jdih.kemenkeu.go.id/', status: 'VERIFIED', notes: 'Jika diterima tidak teratur, langsung memakai TER Bulanan tanpa rekonsiliasi Pasal 17 Desember.'
  },
  {
    id: 'PPH21_PESERTA_2024', taxType: 'PPh 21', objectCode: '21-100-13', objectName: 'PPh 21 Peserta Kegiatan',
    taxpayerCategory: 'Peserta Kegiatan', effectiveStart: '2024-01-01', effectiveEnd: null,
    version: '1.0', rate: null, baseFactor: 1, kodeFaktur: '21-100-13',
    formula: 'Tarif Pasal 17 ayat (1)(a) x Penghasilan Bruto utuh', rounding: 'floor',
    exemptions: [], legalRef: 'PMK No. 168 Tahun 2023', article: 'Pasal 16 ayat (4)',
    sourceUrl: 'https://jdih.kemenkeu.go.id/', status: 'VERIFIED', notes: 'Dihitung per pembayaran atas penghasilan bruto penuh.'
  },
  {
    id: 'PPH21_MANTAN_2024', taxType: 'PPh 21', objectCode: '21-100-10', objectName: 'PPh 21 Mantan Pegawai',
    taxpayerCategory: 'Mantan Pegawai', effectiveStart: '2024-01-01', effectiveEnd: null,
    version: '1.0', rate: null, baseFactor: 1, kodeFaktur: '21-100-10',
    formula: 'Tarif Pasal 17 ayat (1)(a) x Penghasilan Bruto', rounding: 'floor',
    exemptions: [], legalRef: 'PMK No. 168 Tahun 2023', article: 'Pasal 16 ayat (5)',
    sourceUrl: 'https://jdih.kemenkeu.go.id/', status: 'VERIFIED', notes: 'Jasa produksi, tantiem, gratifikasi, bonus untuk mantan pegawai.'
  },
  {
    id: 'PPH21_PENSIUN_2024', taxType: 'PPh 21', objectCode: '21-100-11', objectName: 'PPh 21 Penarikan Dana Pensiun oleh Pegawai',
    taxpayerCategory: 'Peserta Program Pensiun', effectiveStart: '2024-01-01', effectiveEnd: null,
    version: '1.0', rate: null, baseFactor: 1, kodeFaktur: '21-100-11',
    formula: 'Tarif Pasal 17 ayat (1)(a) x Penghasilan Bruto', rounding: 'floor',
    exemptions: [], legalRef: 'PMK No. 168 Tahun 2023', article: 'Pasal 16 ayat (6)',
    sourceUrl: 'https://jdih.kemenkeu.go.id/', status: 'VERIFIED', notes: 'Penarikan dana pensiun sebelum pensiun oleh pegawai aktif.'
  },

  // PPh 22
  {
    id: 'PPH22_GOV_BUMN', taxType: 'PPh 22', objectCode: 'GOV_BUMN', objectName: 'Pembelian Barang oleh Instansi Pemerintah / BUMN',
    taxpayerCategory: 'Badan/OP', effectiveStart: '2017-03-01', effectiveEnd: null,
    version: '1.0', rate: 0.015, baseFactor: 1, kodeFaktur: '22-100-08',
    formula: '1,5% x Harga Pembelian (tidak termasuk PPN)', rounding: 'round',
    exemptions: ['SKB PPh 22', 'Pembelian <= Rp2.000.000 bukan pemecahan'], legalRef: 'PMK 34/PMK.010/2017 jo. PMK 81/2024', article: 'Pasal 2 ayat (1) huruf b',
    status: 'VERIFIED', notes: 'Dapat dikreditkan sebagai kredit pajak PPh 22 (1423-04).'
  },
  {
    id: 'PPH22_IMPOR_API', taxType: 'PPh 22', objectCode: 'IMPOR_API', objectName: 'Impor Barang dengan API',
    taxpayerCategory: 'Importir API', effectiveStart: '2017-03-01', effectiveEnd: null,
    version: '1.0', rate: 0.025, baseFactor: 1, kodeFaktur: '22-100-01',
    formula: '2,5% x Nilai Impor', rounding: 'round',
    exemptions: ['SKB PPh 22'], legalRef: 'PMK 34/PMK.010/2017 jo. PMK 41/2022', article: 'Pasal 2 ayat (1) huruf a angka 2',
    status: 'VERIFIED', notes: 'Tarif umum impor dengan API.'
  },
  {
    id: 'PPH22_IMPOR_NONAPI', taxType: 'PPh 22', objectCode: 'IMPOR_NONAPI', objectName: 'Impor Barang Tanpa API',
    taxpayerCategory: 'Importir Non-API', effectiveStart: '2017-03-01', effectiveEnd: null,
    version: '1.0', rate: 0.075, baseFactor: 1, kodeFaktur: '22-100-02',
    formula: '7,5% x Nilai Impor', rounding: 'round',
    exemptions: ['SKB PPh 22'], legalRef: 'PMK 34/PMK.010/2017', article: 'Pasal 2 ayat (1) huruf a angka 3',
    status: 'VERIFIED', notes: 'Tarif impor tanpa Angka Pengenal Importir.'
  },
  {
    id: 'PPH22_IND_KERTAS', taxType: 'PPh 22', objectCode: 'IND_KERTAS', objectName: 'Penjualan Hasil Industri Kertas',
    taxpayerCategory: 'Distributor', effectiveStart: '2017-03-01', effectiveEnd: null,
    version: '1.0', rate: 0.001, baseFactor: 1, kodeFaktur: '22-100-04',
    formula: '0,1% x DPP PPN', rounding: 'round',
    exemptions: ['SKB PPh 22'], legalRef: 'PMK 34/PMK.010/2017', article: 'Pasal 2 ayat (1) huruf c',
    status: 'VERIFIED', notes: 'Pemungutan oleh badan usaha industri kertas.'
  },
  {
    id: 'PPH22_IND_SEMEN', taxType: 'PPh 22', objectCode: 'IND_SEMEN', objectName: 'Penjualan Hasil Industri Semen',
    taxpayerCategory: 'Distributor', effectiveStart: '2017-03-01', effectiveEnd: null,
    version: '1.0', rate: 0.0025, baseFactor: 1, kodeFaktur: '22-100-05',
    formula: '0,25% x DPP PPN', rounding: 'round',
    exemptions: ['SKB PPh 22'], legalRef: 'PMK 34/PMK.010/2017', article: 'Pasal 2 ayat (1) huruf c',
    status: 'VERIFIED', notes: ''
  },
  {
    id: 'PPH22_IND_BAJA', taxType: 'PPh 22', objectCode: 'IND_BAJA', objectName: 'Penjualan Hasil Industri Baja',
    taxpayerCategory: 'Distributor', effectiveStart: '2017-03-01', effectiveEnd: null,
    version: '1.0', rate: 0.003, baseFactor: 1, kodeFaktur: '22-100-06',
    formula: '0,3% x DPP PPN', rounding: 'round',
    exemptions: ['SKB PPh 22'], legalRef: 'PMK 34/PMK.010/2017', article: 'Pasal 2 ayat (1) huruf c',
    status: 'VERIFIED', notes: ''
  },
  {
    id: 'PPH22_IND_OTO', taxType: 'PPh 22', objectCode: 'IND_OTO', objectName: 'Penjualan Hasil Industri Otomotif',
    taxpayerCategory: 'Distributor', effectiveStart: '2017-03-01', effectiveEnd: null,
    version: '1.0', rate: 0.0045, baseFactor: 1, kodeFaktur: '22-100-07',
    formula: '0,45% x DPP PPN', rounding: 'round',
    exemptions: ['SKB PPh 22'], legalRef: 'PMK 34/PMK.010/2017', article: 'Pasal 2 ayat (1) huruf c',
    status: 'VERIFIED', notes: ''
  },

  // PPh 23
  {
    id: 'PPH23_JASA_SEWA', taxType: 'PPh 23', objectCode: 'JASA_SEWA', objectName: 'Jasa Teknik/Manajemen/Konsultan & Sewa Non-Tanah/Bangunan',
    taxpayerCategory: 'WPDN/BUT', effectiveStart: '2009-01-01', effectiveEnd: null,
    version: '1.0', rate: 0.02, baseFactor: 1, kodeFaktur: '24-104-01',
    formula: '2% x Jumlah Bruto (4% jika tanpa NPWP)', rounding: 'round',
    exemptions: ['SKB PPh 23', 'Surat Keterangan PP 55/2022 (UMKM)'], legalRef: 'UU PPh & PMK 141/PMK.03/2015', article: 'Pasal 23 ayat (1) huruf c',
    status: 'VERIFIED', notes: 'Tidak final; dapat dikreditkan oleh penerima penghasilan.'
  },
  {
    id: 'PPH23_MODAL', taxType: 'PPh 23', objectCode: 'MODAL', objectName: 'Dividen, Bunga, Royalti, Hadiah & Penghargaan',
    taxpayerCategory: 'WPDN/BUT', effectiveStart: '2009-01-01', effectiveEnd: null,
    version: '1.0', rate: 0.15, baseFactor: 1, kodeFaktur: '24-100-01',
    formula: '15% x Jumlah Bruto (30% jika tanpa NPWP)', rounding: 'round',
    exemptions: ['Dividen dikecualikan Pasal 4(3)(f) UU PPh (HPP)', 'SKB PPh 23'], legalRef: 'UU PPh', article: 'Pasal 23 ayat (1) huruf a-b',
    status: 'VERIFIED', notes: 'Tarif 15% atas jumlah bruto.'
  },

  // PPh Final 4(2)
  {
    id: 'PPH42_SEWA_TB', taxType: 'PPh 4(2)', objectCode: 'SEWA_TB', objectName: 'Sewa Tanah dan/atau Bangunan',
    taxpayerCategory: 'WPDN/BUT', effectiveStart: '2018-01-02', effectiveEnd: null,
    version: '1.0', rate: 0.10, baseFactor: 1, kodeFaktur: '28-403-01',
    formula: '10% x Jumlah Bruto Nilai Persewaan', rounding: 'round',
    exemptions: [], legalRef: 'PP No. 34 Tahun 2017', article: 'Pasal 4 ayat (1)',
    status: 'VERIFIED', notes: 'Bersifat final.'
  },
  {
    id: 'PPH42_UMKM_2022', taxType: 'PPh 4(2)', objectCode: 'UMKM', objectName: 'PPh Final UMKM 0,5% (PP 55/2022)',
    taxpayerCategory: 'UMKM <= Rp4,8M', effectiveStart: '2022-12-30', effectiveEnd: '2026-04-21',
    version: '1.0', rate: 0.005, baseFactor: 1, kodeFaktur: '28-423-01',
    formula: '0,5% x Peredaran Bruto (OP bebas s.d. Rp500 jt/th)', rounding: 'round',
    exemptions: ['OP peredaran bruto <= Rp500.000.000 kumulatif setahun'], legalRef: 'PP No. 55 Tahun 2022', article: 'Pasal 56-62',
    status: 'VERIFIED', notes: 'Jangka waktu: PT 3 th, CV/Firma/Koperasi/PT Perorangan 4 th, OP 7 th.'
  },
  {
    id: 'PPH42_UMKM_2026', taxType: 'PPh 4(2)', objectCode: 'UMKM', objectName: 'PPh Final UMKM 0,5% (PP 20/2026)',
    taxpayerCategory: 'OP / PT Perorangan / Koperasi', effectiveStart: '2026-04-22', effectiveEnd: null,
    version: '2.0', rate: 0.005, baseFactor: 1, kodeFaktur: '28-423-01',
    formula: '0,5% x Peredaran Bruto (OP bebas s.d. Rp500 jt/th)', rounding: 'round',
    exemptions: ['OP <= Rp500 jt/th'], legalRef: 'PP No. 20 Tahun 2026 (mengubah PP 55/2022)', article: 'Ketentuan UMKM 2026',
    status: 'VERIFIED', notes: 'PT biasa, CV, Firma, dan profesi pekerjaan bebas tidak berhak lagi kecuali sisa masa transisi.'
  },
  {
    id: 'PPH42_BUNGA_BANK', taxType: 'PPh 4(2)', objectCode: 'BUNGA_BANK', objectName: 'Bunga Deposito / Tabungan & Diskonto SBI',
    taxpayerCategory: 'WPDN/WPLN', effectiveStart: '2001-01-01', effectiveEnd: null,
    version: '1.0', rate: 0.20, baseFactor: 1, kodeFaktur: '28-404-01',
    formula: '20% x Jumlah Bruto Bunga', rounding: 'round',
    exemptions: ['Saldo <= Rp7.500.000'], legalRef: 'PP No. 131 Tahun 2000', article: 'Pasal 2',
    status: 'VERIFIED', notes: 'Dipotong oleh bank.'
  },
  {
    id: 'PPH42_ALIH_TB', taxType: 'PPh 4(2)', objectCode: 'ALIH_TB', objectName: 'Pengalihan Hak atas Tanah dan/atau Bangunan',
    taxpayerCategory: 'Penjual Tanah/Bangunan', effectiveStart: '2016-09-07', effectiveEnd: null,
    version: '1.0', rate: 0.025, baseFactor: 1, kodeFaktur: '28-402-01',
    formula: '2,5% x Nilai Pengalihan Bruto', rounding: 'round',
    exemptions: ['Rumah sederhana/susun 1%', 'Hibah/waris tertentu'], legalRef: 'PP No. 34 Tahun 2016', article: 'Pasal 2 ayat (1) huruf a',
    status: 'VERIFIED', notes: ''
  },
  {
    id: 'PPH42_KONST_KECIL', taxType: 'PPh 4(2)', objectCode: 'KONST_KECIL', objectName: 'Pekerjaan Konstruksi (SBU Kecil / Perseorangan)',
    taxpayerCategory: 'Penyedia Jasa Konstruksi', effectiveStart: '2022-02-21', effectiveEnd: null,
    version: '1.0', rate: 0.0175, baseFactor: 1, kodeFaktur: '28-409-10',
    formula: '1,75% x Nilai Pembayaran Bruto (tidak termasuk PPN)', rounding: 'round',
    exemptions: [], legalRef: 'PP No. 9 Tahun 2022', article: 'Pasal 3 ayat (1) huruf a',
    status: 'VERIFIED', notes: ''
  },
  {
    id: 'PPH42_KONST_BESAR', taxType: 'PPh 4(2)', objectCode: 'KONST_BESAR', objectName: 'Pekerjaan Konstruksi (SBU Menengah/Besar/Terintegrasi)',
    taxpayerCategory: 'Penyedia Jasa Konstruksi', effectiveStart: '2022-02-21', effectiveEnd: null,
    version: '1.0', rate: 0.0265, baseFactor: 1, kodeFaktur: '28-409-11',
    formula: '2,65% x Nilai Pembayaran Bruto', rounding: 'round',
    exemptions: [], legalRef: 'PP No. 9 Tahun 2022', article: 'Pasal 3 ayat (1) huruf c & d',
    status: 'VERIFIED', notes: ''
  },
  {
    id: 'PPH42_KONST_NON_SBU', taxType: 'PPh 4(2)', objectCode: 'KONST_NON_SBU', objectName: 'Pekerjaan Konstruksi (Tanpa SBU)',
    taxpayerCategory: 'Penyedia Jasa Konstruksi', effectiveStart: '2022-02-21', effectiveEnd: null,
    version: '1.0', rate: 0.04, baseFactor: 1, kodeFaktur: '28-409-12',
    formula: '4% x Nilai Pembayaran Bruto', rounding: 'round',
    exemptions: [], legalRef: 'PP No. 9 Tahun 2022', article: 'Pasal 3 ayat (1) huruf b & e',
    status: 'VERIFIED', notes: ''
  },
  {
    id: 'PPH42_KONSULTAN_SBU', taxType: 'PPh 4(2)', objectCode: 'KONSULTAN_SBU', objectName: 'Jasa Konsultansi Konstruksi (Memiliki SBU)',
    taxpayerCategory: 'Konsultan Konstruksi', effectiveStart: '2022-02-21', effectiveEnd: null,
    version: '1.0', rate: 0.035, baseFactor: 1, kodeFaktur: '28-409-13',
    formula: '3,5% x Nilai Pembayaran Bruto', rounding: 'round',
    exemptions: [], legalRef: 'PP No. 9 Tahun 2022', article: 'Pasal 3 ayat (1) huruf f',
    status: 'VERIFIED', notes: ''
  },
  {
    id: 'PPH42_KONSULTAN_NON', taxType: 'PPh 4(2)', objectCode: 'KONSULTAN_NON', objectName: 'Jasa Konsultansi Konstruksi (Tanpa SBU)',
    taxpayerCategory: 'Konsultan Konstruksi', effectiveStart: '2022-02-21', effectiveEnd: null,
    version: '1.0', rate: 0.06, baseFactor: 1, kodeFaktur: '28-409-14',
    formula: '6% x Nilai Pembayaran Bruto', rounding: 'round',
    exemptions: [], legalRef: 'PP No. 9 Tahun 2022', article: 'Pasal 3 ayat (1) huruf g',
    status: 'VERIFIED', notes: ''
  },

  // PPh 26
  {
    id: 'PPH26_STD', taxType: 'PPh 26', objectCode: 'STD', objectName: 'PPh 26 Wajib Pajak Luar Negeri (Tarif Umum)',
    taxpayerCategory: 'WPLN non-BUT', effectiveStart: '2009-01-01', effectiveEnd: null,
    version: '1.0', rate: 0.20, baseFactor: 1, kodeFaktur: '27-100-99',
    formula: '20% x Penghasilan Bruto', rounding: 'round',
    exemptions: ['P3B / Tax Treaty dengan Form DGT sah'], legalRef: 'UU PPh', article: 'Pasal 26 ayat (1)',
    status: 'VERIFIED', notes: 'Berlaku bila tidak ada SKD/Form DGT sah.'
  },
  {
    id: 'PPH26_P3B', taxType: 'PPh 26', objectCode: 'P3B', objectName: 'PPh 26 Tarif P3B / Tax Treaty',
    taxpayerCategory: 'WPLN Mitra P3B (SKD Valid)', effectiveStart: '2018-11-21', effectiveEnd: null,
    version: '1.0', rate: null, baseFactor: 1, kodeFaktur: '27-100-99',
    formula: 'Tarif P3B (0%-15%) x Penghasilan Bruto jika SKD/DGT valid', rounding: 'round',
    exemptions: [], legalRef: 'PER-25/PJ/2018 jo. PMK 81/2024', article: 'Pasal 2-6',
    status: 'VERIFIED', notes: 'Wajib didukung SKD / Form DGT yang masih berlaku dan uji PPT.'
  },

  // PPh Badan
  {
    id: 'PPH_BADAN_PRE2020', taxType: 'PPh Badan', objectCode: 'UMUM', objectName: 'PPh Badan Tarif 25% (pra-2020)',
    taxpayerCategory: 'WP Badan', effectiveStart: '2010-01-01', effectiveEnd: '2019-12-31',
    version: '1.0', rate: 0.25, baseFactor: 1, kodeFaktur: '',
    formula: '25% x PKP (dengan fasilitas Pasal 31E jika omzet <= 50M)', rounding: 'round',
    exemptions: ['Fasilitas 50% Pasal 31E'], legalRef: 'UU No. 36 Tahun 2008', article: 'Pasal 17 ayat (2a) & Pasal 31E',
    status: 'VERIFIED', notes: ''
  },
  {
    id: 'PPH_BADAN_2020', taxType: 'PPh Badan', objectCode: 'UMUM', objectName: 'PPh Badan Tarif 22% (UU 2/2020)',
    taxpayerCategory: 'WP Badan', effectiveStart: '2020-01-01', effectiveEnd: '2021-12-31',
    version: '2.0', rate: 0.22, baseFactor: 1, kodeFaktur: '',
    formula: '22% x PKP (dengan fasilitas Pasal 31E jika omzet <= 50M)', rounding: 'round',
    exemptions: ['Fasilitas 50% Pasal 31E'], legalRef: 'UU No. 2 Tahun 2020', article: 'Pasal 5 ayat (1) huruf a',
    status: 'VERIFIED', notes: ''
  },
  {
    id: 'PPH_BADAN_2022', taxType: 'PPh Badan', objectCode: 'UMUM', objectName: 'PPh Badan Tarif 22% (UU HPP)',
    taxpayerCategory: 'WP Badan', effectiveStart: '2022-01-01', effectiveEnd: null,
    version: '3.0', rate: 0.22, baseFactor: 1, kodeFaktur: '',
    formula: '22% x PKP (dengan fasilitas Pasal 31E: 11% untuk bagian 4,8M / omzet)', rounding: 'round',
    exemptions: ['Fasilitas 50% Pasal 31E untuk peredaran bruto s.d. Rp50 M'], legalRef: 'UU No. 7 Tahun 2021 (HPP) & UU PPh', article: 'Pasal 17 ayat (1) huruf b & Pasal 31E',
    status: 'VERIFIED', notes: ''
  },

  // Admin / Coretax (dipisahkan berdasarkan PMK 81/2024, UU KUP, UU PPN, dan PER-11/PJ/2025 — tanpa atribusi keliru ke PMK 1/2026)
  {
    id: 'ADMIN_CORETAX_2025', taxType: 'Admin', objectCode: 'CORETAX', objectName: 'Administrasi Penyetoran, Pelaporan SPT & Upload e-Faktur',
    taxpayerCategory: 'Semua WP', effectiveStart: '2025-01-01', effectiveEnd: null,
    version: '2.1', rate: null, baseFactor: 1, kodeFaktur: '',
    formula: 'Setor PPh tgl 15 (PMK 81/2024 Ps 94(2)); Lapor SPT PPh tgl 20 (UU KUP Ps 3(3)(a)); Upload e-Faktur tgl 20 (PER-11/PJ/2025 Ps 44(1)); PPN akhir bulan berikutnya (UU PPN Ps 15A)', rounding: 'round',
    exemptions: [], legalRef: 'PMK 81/2024, UU KUP, UU PPN & PER-11/PJ/2025', article: 'PMK 81/2024 Ps 94 & 168; PER-11/PJ/2025 Ps 44(1)',
    sourceUrl: 'https://pajak.go.id/', status: 'VERIFIED', notes: 'PMK 1/2026 adalah perubahan ke-4 PMK 81/2024 terkait nilai buku restrukturisasi/BUMN dan tidak mengatur ulang tenggat umum bulanan.'
  }
];

/* ===== 2. PERIOD & INPUT VALIDATION + RULE RESOLUTION (5A) ===== */
function validateTaxPeriod(dateOrPeriod) {
  const s = String(dateOrPeriod || '').trim();
  const errors = [];
  if (!s) return { ok: false, date: '', year: 0, month: 0, period: '', errors: ['Tanggal atau masa pajak wajib diisi.'] };
  let y = 0, m = 0, d = 1, normDate = '';
  if (/^\d{4}-\d{2}$/.test(s)) {
    y = +s.slice(0, 4); m = +s.slice(5, 7);
    normDate = `${s}-01`;
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    y = +s.slice(0, 4); m = +s.slice(5, 7); d = +s.slice(8, 10);
    normDate = s;
  } else {
    errors.push(`Format tanggal/masa pajak tidak valid: "${s}" (gunakan YYYY-MM-DD atau YYYY-MM).`);
    return { ok: false, date: '', year: 0, month: 0, period: '', errors };
  }
  if (y < 2000 || y > 2100) errors.push(`Tahun pajak di luar jangkauan wajar: ${y}`);
  if (m < 1 || m > 12) errors.push(`Bulan pajak tidak valid: ${m}`);
  const maxD = m >= 1 && m <= 12 ? _tLastDay(y, m) : 31;
  if (d < 1 || d > maxD) errors.push(`Hari tanggal pajak tidak valid: ${d} untuk ${y}-${String(m).padStart(2, '0')}`);
  return {
    ok: errors.length === 0,
    date: normDate,
    year: y,
    month: m,
    period: `${y}-${String(m).padStart(2, '0')}`,
    errors
  };
}

function validateTaxInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') return { ok: false, errors: ['Input perhitungan pajak harus berupa objek.'] };
  if (!input.taxType) errors.push('taxType wajib diisi.');
  const pv = validateTaxPeriod(input.date || input.period);
  if (!pv.ok) errors.push(...pv.errors);
  const amt = input.amount != null ? input.amount : input.gross;
  if (amt != null && (!Number.isFinite(+amt) || +amt < 0)) errors.push('Nilai dasar / bruto tidak boleh negatif atau NaN.');
  return { ok: errors.length === 0, errors, periodInfo: pv };
}

function resolveTaxRule(taxType, opts = {}) {
  const pv = validateTaxPeriod(opts.date || opts.period || '2026-01-01');
  if (!pv.ok) return { ok: false, code: 'INVALID_PERIOD', msg: pv.errors.join(' '), errors: pv.errors };
  const dt = pv.date;
  const obj = opts.objectCode || opts.mode || null;
  let candidates = TAX_RULES.filter(r => r.taxType === taxType);
  if (!candidates.length) {
    return { ok: false, code: 'UNKNOWN_TAX_TYPE', msg: `Jenis pajak tidak terdaftar di TAX_RULES: ${taxType}` };
  }
  if (obj) {
    const byObj = candidates.filter(r => r.objectCode === obj);
    if (!byObj.length) {
      return { ok: false, code: 'UNKNOWN_OBJECT_CODE', msg: `Objek/mode "${obj}" tidak terdaftar untuk ${taxType}.` };
    }
    candidates = byObj;
  }
  const active = candidates.filter(r => (!r.effectiveStart || dt >= r.effectiveStart) && (!r.effectiveEnd || dt <= r.effectiveEnd));
  if (!active.length) {
    return { ok: false, code: 'RULE_NOT_FOUND', msg: `Tidak ada aturan berlaku untuk ${taxType}${obj ? ' (' + obj + ')' : ''} pada tanggal ${dt}.` };
  }
  active.sort((a, b) => (b.effectiveStart || '').localeCompare(a.effectiveStart || ''));
  return { ok: true, rule: active[0], periodInfo: pv };
}

function getTaxRuleHistory(taxType, objectCode) {
  return TAX_RULES
    .filter(r => (!taxType || r.taxType === taxType) && (!objectCode || r.objectCode === objectCode))
    .slice()
    .sort((a, b) => (a.effectiveStart || '').localeCompare(b.effectiveStart || ''))
    .map(r => ({
      id: r.id, taxType: r.taxType, objectCode: r.objectCode, version: r.version,
      effectiveStart: r.effectiveStart, effectiveEnd: r.effectiveEnd,
      rate: r.rate, baseFactor: r.baseFactor, legalRef: r.legalRef, article: r.article, status: r.status
    }));
}

/* ===== 3. PPh 21 TER & PASAL 17 TABLES (5C) ===== */
const PTKP_MAP = {
  'TK/0': { ptkp: 54000000, cat: 'A' },
  'TK/1': { ptkp: 58500000, cat: 'A' },
  'K/0':  { ptkp: 58500000, cat: 'A' },
  'TK/2': { ptkp: 63000000, cat: 'B' },
  'TK/3': { ptkp: 67500000, cat: 'B' },
  'K/1':  { ptkp: 63000000, cat: 'B' },
  'K/2':  { ptkp: 67500000, cat: 'B' },
  'K/3':  { ptkp: 72000000, cat: 'C' }
};

// PP 58/2023 Lampiran TER Bulanan (seluruh 125 lapisan Kategori A/B/C terverifikasi).
const TER_TABLES = {
  A: [
    [5400000, 0, true], [5650000, 0.0025, true], [5950000, 0.005, true], [6300000, 0.0075, true],
    [6750000, 0.01, true], [7500000, 0.0125, true], [8550000, 0.015, true], [9650000, 0.0175, true],
    [10050000, 0.02, true], [10350000, 0.0225, true], [10700000, 0.025, true], [11050000, 0.03, true],
    [11600000, 0.035, true], [12500000, 0.04, true], [13750000, 0.05, true], [15100000, 0.06, true],
    [16950000, 0.07, true], [19750000, 0.08, true], [24150000, 0.09, true], [26450000, 0.10, true],
    [28000000, 0.11, true], [30050000, 0.12, true], [32400000, 0.13, true], [35400000, 0.14, true],
    [39100000, 0.15, true], [43850000, 0.16, true], [47800000, 0.17, true], [51400000, 0.18, true],
    [56300000, 0.19, true], [62200000, 0.20, true], [68600000, 0.21, true], [77500000, 0.22, true],
    [89000000, 0.23, true], [103000000, 0.24, true], [125000000, 0.25, true], [157000000, 0.26, true],
    [206000000, 0.27, true], [337000000, 0.28, true], [454000000, 0.29, true], [550000000, 0.30, true],
    [695000000, 0.31, true], [910000000, 0.32, true], [1400000000, 0.33, true], [Infinity, 0.34, true]
  ],
  B: [
    [6200000, 0, true], [6500000, 0.0025, true], [6850000, 0.005, true], [7300000, 0.0075, true],
    [9200000, 0.01, true], [10750000, 0.015, true], [11250000, 0.02, true], [11600000, 0.025, true],
    [12600000, 0.03, true], [13600000, 0.04, true], [14950000, 0.05, true], [16400000, 0.06, true],
    [18450000, 0.07, true], [21850000, 0.08, true], [26000000, 0.09, true], [27700000, 0.10, true],
    [29350000, 0.11, true], [31450000, 0.12, true], [33950000, 0.13, true], [37100000, 0.14, true],
    [41100000, 0.15, true], [45800000, 0.16, true], [49500000, 0.17, true], [53800000, 0.18, true],
    [58500000, 0.19, true], [64000000, 0.20, true], [71000000, 0.21, true], [80000000, 0.22, true],
    [93000000, 0.23, true], [109000000, 0.24, true], [129000000, 0.25, true], [163000000, 0.26, true],
    [211000000, 0.27, true], [374000000, 0.28, true], [459000000, 0.29, true], [555000000, 0.30, true],
    [704000000, 0.31, true], [957000000, 0.32, true], [1405000000, 0.33, true], [Infinity, 0.34, true]
  ],
  C: [
    [6600000, 0, true], [6950000, 0.0025, true], [7350000, 0.005, true], [7800000, 0.0075, true],
    [8850000, 0.01, true], [9800000, 0.0125, true], [10950000, 0.015, true], [11200000, 0.0175, true],
    [12050000, 0.02, true], [12950000, 0.03, true], [14150000, 0.04, true], [15550000, 0.05, true],
    [17050000, 0.06, true], [19500000, 0.07, true], [22700000, 0.08, true], [26600000, 0.09, true],
    [28100000, 0.10, true], [30100000, 0.11, true], [32600000, 0.12, true], [35400000, 0.13, true],
    [38900000, 0.14, true], [43000000, 0.15, true], [47400000, 0.16, true], [51200000, 0.17, true],
    [55800000, 0.18, true], [60400000, 0.19, true], [66700000, 0.20, true], [74500000, 0.21, true],
    [83200000, 0.22, true], [95600000, 0.23, true], [110000000, 0.24, true], [134000000, 0.25, true],
    [169000000, 0.26, true], [221000000, 0.27, true], [390000000, 0.28, true], [463000000, 0.29, true],
    [561000000, 0.30, true], [709000000, 0.31, true], [965000000, 0.32, true], [1419000000, 0.33, true],
    [Infinity, 0.34, true]
  ]
};

function progressivePasal17(pkp, date = '2026-01-01') {
  const k = Math.max(0, _tFloor1000(pkp));
  if (!k) return 0;
  const brackets = date < '2022-01-01'
    ? [[50000000, 0.05], [250000000, 0.15], [500000000, 0.25], [Infinity, 0.30]]
    : [[60000000, 0.05], [250000000, 0.15], [500000000, 0.25], [5000000000, 0.30], [Infinity, 0.35]];
  let rem = k, prev = 0, tax = 0;
  for (const [cap, rate] of brackets) {
    const slice = Math.min(rem, cap - prev);
    if (slice > 0) { tax += slice * rate; rem -= slice; }
    prev = cap;
    if (rem <= 0) break;
  }
  return Math.floor(tax);
}

const PPH_OBJECTS = {
  'PPh 21': [
    { code: '21-100-01', name: 'Pegawai Tetap (TER / Pasal 17)', rate: 0.05, employeeType: 'pegawai_tetap' },
    { code: '21-100-07', name: 'Bukan Pegawai (50% Bruto x Ps 17)', rate: 0.025, employeeType: 'bukan_pegawai' },
    { code: '21-100-03', name: 'Pegawai Tidak Tetap / Harian', rate: 0.005, employeeType: 'pegawai_tidak_tetap' }
  ],
  'PPh 22': [
    { code: 'GOV_BUMN', name: 'Pembelian Instansi Pemerintah / BUMN (1,5%)', rate: 0.015 },
    { code: 'IMPOR_API', name: 'Impor dengan API (2,5%)', rate: 0.025 },
    { code: 'IMPOR_NONAPI', name: 'Impor tanpa API (7,5%)', rate: 0.075 },
    { code: 'IND_KERTAS', name: 'Industri Kertas (0,1%)', rate: 0.001 },
    { code: 'IND_SEMEN', name: 'Industri Semen (0,25%)', rate: 0.0025 },
    { code: 'IND_BAJA', name: 'Industri Baja (0,3%)', rate: 0.003 },
    { code: 'IND_OTO', name: 'Industri Otomotif (0,45%)', rate: 0.0045 }
  ],
  'PPh 23': [
    { code: 'JASA_SEWA', name: 'Jasa Teknik/Manajemen/Konsultan & Sewa Alat (2%)', rate: 0.02 },
    { code: 'MODAL', name: 'Dividen, Bunga, Royalti, Hadiah (15%)', rate: 0.15 }
  ],
  'PPh 4(2)': [
    { code: 'SEWA_TB', name: 'Sewa Tanah dan/atau Bangunan (10%)', rate: 0.10 },
    { code: 'UMKM', name: 'PPh Final UMKM (0,5%)', rate: 0.005 },
    { code: 'BUNGA_BANK', name: 'Bunga Deposito / Tabungan (20%)', rate: 0.20 },
    { code: 'ALIH_TB', name: 'Pengalihan Hak Tanah/Bangunan (2,5%)', rate: 0.025 },
    { code: 'KONST_KECIL', name: 'Konstruksi SBU Kecil (1,75%)', rate: 0.0175 },
    { code: 'KONST_BESAR', name: 'Konstruksi SBU Menengah/Besar (2,65%)', rate: 0.0265 },
    { code: 'KONST_NON_SBU', name: 'Konstruksi Tanpa SBU (4%)', rate: 0.04 },
    { code: 'KONSULTAN_SBU', name: 'Konsultansi Konstruksi SBU (3,5%)', rate: 0.035 },
    { code: 'KONSULTAN_NON', name: 'Konsultansi Konstruksi Tanpa SBU (6%)', rate: 0.06 }
  ],
  'PPh 26': [
    { code: 'STD', name: 'Tarif Umum WPLN (20%)', rate: 0.20 },
    { code: 'P3B', name: 'Tarif P3B / Tax Treaty (dengan SKD/DGT)', rate: 0.10 }
  ]
};

function resolveTaxpayerIdentity(params = {}) {
  if (params.identityStatus === 'VALID_NPWP' || params.identityStatus === 'VALID_NIK' || params.nikValid === true) {
    return { valid: true, mode: params.nikValid ? 'VALID_NIK' : (params.identityStatus || 'VALID_NPWP') };
  }
  if (params.identityStatus === 'UNVERIFIED_OR_NONE' || (params.hasNpwp === false && params.nikValid !== true)) {
    return { valid: false, mode: 'UNVERIFIED_OR_NONE' };
  }
  return { valid: true, mode: 'VALID_NPWP' };
}

const PPH_OBJECT_MATRIX = TAX_RULES
  .filter(r => ['PPh 22', 'PPh 23', 'PPh 4(2)', 'PPh 26'].includes(r.taxType))
  .map(r => ({
    id: r.id,
    taxType: r.taxType,
    objectCode: r.objectCode,
    transactionType: r.objectName,
    withholderSubject: r.taxpayerCategory,
    dpp: r.formula,
    rate: r.rate,
    nonNpwpMultiplier: r.taxType === 'PPh 22' || r.taxType === 'PPh 23' ? 2 : 1,
    exemptions: r.exemptions || [],
    requiredDocs: r.taxType === 'PPh 26' ? ['SKD / Form DGT (jika P3B)', 'Bukti Potong 26'] : ['SKB (jika dibebaskan)', 'Bukti Potong Unifikasi'],
    nature: r.taxType === 'PPh 4(2)' || r.taxType === 'PPh 26' ? 'Final' : 'Kredit Pajak',
    legalRef: r.legalRef,
    article: r.article,
    effectiveStart: r.effectiveStart,
    effectiveEnd: r.effectiveEnd,
    verificationStatus: r.status || 'VERIFIED',
    sourceUrl: r.sourceUrl || 'https://jdih.kemenkeu.go.id/'
  }));

const ADMIN_DEADLINES = {
  pembayaran: [
    { code: 'PPH_MASA', label: 'Penyetoran PPh Masa (21, 22 tertentu, 23, 4(2), 25, 26, UMKM)', dueRule: 'Tanggal 15 bulan berikutnya', legalRef: 'PMK No. 81 Tahun 2024', article: 'Pasal 94 ayat (2)', effectiveStart: '2025-01-01', sourceUrl: 'https://pajak.go.id/' },
    { code: 'PPN_MASA', label: 'Penyetoran PPN Masa PKP', dueRule: 'Akhir bulan berikutnya sebelum SPT Masa PPN disampaikan', legalRef: 'UU PPN & PMK No. 81 Tahun 2024', article: 'Pasal 15A ayat (1) UU PPN & Pasal 94 ayat (2) PMK 81/2024', effectiveStart: '2025-01-01', sourceUrl: 'https://pajak.go.id/' },
    { code: 'PPN_KMS', label: 'Penyetoran PPN Kegiatan Membangun Sendiri (KMS)', dueRule: 'Tanggal 15 bulan berikutnya', legalRef: 'PMK No. 81 Tahun 2024', article: 'Pasal 94 ayat (2)', effectiveStart: '2025-01-01', sourceUrl: 'https://jdih.kemenkeu.go.id/' },
    { code: 'PPH_29_BADAN', label: 'Pelunasan PPh Pasal 29 Badan', dueRule: 'Sebelum SPT Tahunan Badan disampaikan (paling lambat 30 April)', legalRef: 'UU PPh', article: 'Pasal 29', effectiveStart: '2009-01-01', sourceUrl: 'https://pajak.go.id/' }
  ],
  pelaporan: [
    { code: 'SPT_MASA_PPH', label: 'Pelaporan SPT Masa PPh (21/26 & Unifikasi)', dueRule: 'Tanggal 20 bulan berikutnya', legalRef: 'UU KUP & PMK No. 81 Tahun 2024', article: 'Pasal 3 ayat (3) huruf a UU KUP & Pasal 168 PMK 81/2024', effectiveStart: '2025-01-01', sourceUrl: 'https://pajak.go.id/' },
    { code: 'SPT_MASA_PPN', label: 'Pelaporan SPT Masa PPN', dueRule: 'Akhir bulan berikutnya', legalRef: 'UU PPN & PMK No. 81 Tahun 2024', article: 'Pasal 15A ayat (2) UU PPN & Pasal 168 PMK 81/2024', effectiveStart: '2025-01-01', sourceUrl: 'https://pajak.go.id/' },
    { code: 'SPT_TAHUNAN_OP', label: 'Pelaporan SPT Tahunan PPh Orang Pribadi', dueRule: '31 Maret tahun berikutnya', legalRef: 'UU KUP', article: 'Pasal 3 ayat (3) huruf b', effectiveStart: '2008-01-01', sourceUrl: 'https://pajak.go.id/' },
    { code: 'SPT_TAHUNAN_BADAN', label: 'Pelaporan SPT Tahunan PPh Badan', dueRule: '30 April tahun berikutnya', legalRef: 'UU KUP', article: 'Pasal 3 ayat (3) huruf c', effectiveStart: '2008-01-01', sourceUrl: 'https://pajak.go.id/' }
  ],
  uploadFaktur: [
    { code: 'EFAKTUR_UPLOAD', label: 'Batas Upload e-Faktur Keluaran ke Coretax', dueRule: 'Tanggal 20 bulan berikutnya setelah tanggal faktur', legalRef: 'PER-11/PJ/2025', article: 'Pasal 44 ayat (1)', effectiveStart: '2025-05-22', sourceUrl: 'https://pajak.go.id/' }
  ],
  penerbitanDokumen: [
    { code: 'FAKTUR_PAJAK', label: 'Saat Pembuatan Faktur Pajak', dueRule: 'Saat penyerahan BKP/JKP atau saat penerimaan pembayaran jika mendahului', legalRef: 'UU PPN', article: 'Pasal 13 ayat (1a)', effectiveStart: '2010-04-01', sourceUrl: 'https://pajak.go.id/' },
    { code: 'BUPOT_UNIFIKASI', label: 'Penerbitan Bukti Potong Unifikasi & PPh 21', dueRule: 'Akhir Masa Pajak saat pemotongan/pemungutan dilakukan', legalRef: 'PER-11/PJ/2025', article: 'Ketentuan e-Bupot Coretax', effectiveStart: '2025-05-22', sourceUrl: 'https://pajak.go.id/' }
  ],
  khususPemungut: [
    { code: 'PPH22_IMPOR', label: 'Penyetoran PPh 22 Impor', dueRule: 'Bersamaan dengan saat pembayaran Bea Masuk', legalRef: 'PMK No. 81 Tahun 2024', article: 'Pasal 94', effectiveStart: '2025-01-01', sourceUrl: 'https://jdih.kemenkeu.go.id/' },
    { code: 'PPN_PEMUNGUT_INSTANSI', label: 'Penyetoran PPN oleh Pemungut Instansi Pemerintah (Kode 02)', dueRule: 'Bersamaan dengan pembayaran/SP2D atau paling lambat tgl 7 bulan berikutnya', legalRef: 'PMK No. 59/PMK.03/2022 jo. PMK 81/2024', article: 'Pasal 18', effectiveStart: '2022-04-01', sourceUrl: 'https://jdih.kemenkeu.go.id/' }
  ]
};

function getAdminDeadline(category, code) {
  const list = ADMIN_DEADLINES[category] || [];
  return list.find(x => x.code === code) || null;
}

/* ===== 4. INDEPENDENT WITHHOLDING TAX STRATEGIES (5C) ===== */
function calcPPh21(params = {}) {
  const date = params.date || '2026-01-15';
  const pv = validateTaxPeriod(date);
  if (!pv.ok) return { ok: false, code: 'INVALID_PERIOD', status: 'NEEDS_REVIEW', finalTax: null, msg: pv.errors.join(' ') };
  const empType = params.employeeType || 'pegawai_tetap';
  const supported = ['pegawai_tetap', 'bukan_pegawai', 'pegawai_tidak_tetap', 'peserta_kegiatan', 'dewan_komisaris', 'mantan_pegawai', 'penarikan_dana_pensiun'];
  if (!supported.includes(empType)) {
    return { ok: false, code: 'UNSUPPORTED_EMPLOYEE_TYPE', status: 'NEEDS_REVIEW', finalTax: null, msg: `Kategori penerima penghasilan PPh 21 tidak dikenal: ${empType}` };
  }
  const gross = +params.gross || 0;
  if (!Number.isFinite(gross) || gross < 0) return { ok: false, code: 'INVALID_AMOUNT', status: 'NEEDS_REVIEW', finalTax: null, msg: 'Penghasilan bruto tidak valid.' };
  const ptkpCode = params.ptkp || 'TK/0';
  const ptkpInfo = PTKP_MAP[ptkpCode];
  if (!ptkpInfo) return { ok: false, code: 'INVALID_PTKP', status: 'NEEDS_REVIEW', finalTax: null, msg: `Status PTKP tidak valid: ${ptkpCode}` };
  const idInfo = resolveTaxpayerIdentity(params);
  const hasValidId = idInfo.valid;
  const warnings = [];
  const objMap = { bukan_pegawai: '21-100-07', pegawai_tidak_tetap: '21-100-03', dewan_komisaris: '21-100-12', peserta_kegiatan: '21-100-13', mantan_pegawai: '21-100-10', penarikan_dana_pensiun: '21-100-11' };
  const objCode = objMap[empType] || '21-100-01';
  const res = resolveTaxRule('PPh 21', { date: pv.date, objectCode: objCode });
  if (!res.ok) return { ...res, status: 'NEEDS_REVIEW', finalTax: null };
  const rule = res.rule;
  if (rule.status === 'NEEDS_REVIEW') {
    return { ok: false, code: 'NEEDS_REVIEW', status: 'NEEDS_REVIEW', finalTax: null, msg: `Aturan ${rule.id} berstatus NEEDS_REVIEW dan belum dapat digunakan untuk perhitungan final.` };
  }

  if (empType === 'bukan_pegawai') {
    const base = _tR(gross * 0.5);
    const baseTax = progressivePasal17(base, pv.date);
    const mult = hasValidId ? 1 : 1.2;
    const finalTax = Math.floor(baseTax * mult);
    if (!hasValidId) warnings.push('Tarif lebih tinggi 20% diterapkan karena tidak memiliki NPWP/NIK terpadan (Pasal 21(5a) UU PPh).');
    return {
      ok: true, taxType: 'PPh 21', employeeType: empType, identityMode: idInfo.mode, date: pv.date, period: pv.period,
      taxBase: base, otherTaxBase: 0, rule, appliedRate: gross ? finalTax / gross : 0,
      formula: `Pasal 17 x (50% x ${gross})${!hasValidId ? ' x 120%' : ''}`,
      adjustments: [{ label: 'DPP 50% Bruto (PMK 168/2023 Ps 11(3))', amount: base }],
      rawTax: baseTax * mult, finalTax,
      rounding: { method: 'floor', raw: baseTax * mult, rounded: finalTax, diff: finalTax - baseTax * mult },
      legalRef: rule.legalRef, article: rule.article, status: 'VERIFIED', warnings,
      kodeObjek: '21-100-07', glLiability: '2191-04', calculatedAt: new Date().toISOString()
    };
  }

  if (['peserta_kegiatan', 'mantan_pegawai', 'penarikan_dana_pensiun'].includes(empType)) {
    const baseTax = progressivePasal17(gross, pv.date);
    const mult = hasValidId ? 1 : 1.2;
    const finalTax = Math.floor(baseTax * mult);
    if (!hasValidId) warnings.push('Tarif lebih tinggi 20% diterapkan karena tidak memiliki NPWP/NIK terpadan.');
    return {
      ok: true, taxType: 'PPh 21', employeeType: empType, identityMode: idInfo.mode, date: pv.date, period: pv.period,
      taxBase: gross, otherTaxBase: 0, rule, appliedRate: gross ? finalTax / gross : 0,
      formula: `Pasal 17 x Bruto (${gross})${!hasValidId ? ' x 120%' : ''}`,
      adjustments: [], rawTax: baseTax * mult, finalTax,
      rounding: { method: 'floor', raw: baseTax * mult, rounded: finalTax, diff: finalTax - baseTax * mult },
      legalRef: rule.legalRef, article: rule.article, status: 'VERIFIED', warnings,
      kodeObjek: objCode, glLiability: '2191-04', calculatedAt: new Date().toISOString()
    };
  }

  if (empType === 'dewan_komisaris' && !params.isRegular) {
    const tiers = TER_TABLES[ptkpInfo.cat];
    const tier = tiers.find(([max]) => gross <= max) || tiers[tiers.length - 1];
    if (!tier[2]) {
      return { ok: false, code: 'NEEDS_REVIEW', status: 'NEEDS_REVIEW', finalTax: null, msg: 'Lapisan TER belum terverifikasi.' };
    }
    const terRate = tier[1], mult = hasValidId ? 1 : 1.2;
    const rawTax = gross * terRate * mult, finalTax = Math.floor(rawTax);
    if (!hasValidId) warnings.push('Tarif lebih tinggi 20% diterapkan karena tidak memiliki NPWP/NIK terpadan.');
    return {
      ok: true, taxType: 'PPh 21', employeeType: empType, identityMode: idInfo.mode, date: pv.date, period: pv.period,
      ptkp: ptkpCode, terCategory: ptkpInfo.cat, taxBase: gross, otherTaxBase: 0, rule, appliedRate: terRate * mult,
      formula: `TER ${ptkpInfo.cat} (${(terRate * 100).toFixed(2)}%) x Bruto${!hasValidId ? ' x 120%' : ''}`,
      adjustments: [], rawTax, finalTax, rounding: { method: 'floor', raw: rawTax, rounded: finalTax, diff: finalTax - rawTax },
      legalRef: rule.legalRef, article: rule.article, status: 'VERIFIED', warnings,
      kodeObjek: '21-100-12', glLiability: '2191-04', calculatedAt: new Date().toISOString()
    };
  }

  if (empType === 'pegawai_tidak_tetap') {
    let rawTax = 0, appliedRate = 0, formula = '', base = gross;
    if (gross <= 450000) {
      rawTax = 0; appliedRate = 0; formula = 'Bruto <= Rp450.000: 0%';
    } else if (gross <= 2500000) {
      appliedRate = 0.005; rawTax = gross * 0.005; formula = '0,5% x Bruto harian';
    } else {
      base = _tR(gross * 0.5); rawTax = progressivePasal17(base, pv.date);
      appliedRate = gross ? rawTax / gross : 0; formula = 'Pasal 17 x (50% x Bruto)';
    }
    const mult = hasValidId ? 1 : 1.2;
    const finalTax = Math.floor(rawTax * mult);
    if (!hasValidId && rawTax > 0) warnings.push('Tarif lebih tinggi 20% diterapkan karena tidak memiliki NPWP/NIK terpadan.');
    return {
      ok: true, taxType: 'PPh 21', employeeType: empType, identityMode: idInfo.mode, date: pv.date, period: pv.period,
      taxBase: base, otherTaxBase: 0, rule, appliedRate: appliedRate * mult, formula,
      adjustments: [], rawTax: rawTax * mult, finalTax,
      rounding: { method: 'floor', raw: rawTax * mult, rounded: finalTax, diff: finalTax - rawTax * mult },
      legalRef: rule.legalRef, article: rule.article, status: 'VERIFIED', warnings,
      kodeObjek: '21-100-03', glLiability: '2191-04', calculatedAt: new Date().toISOString()
    };
  }

  // Pegawai Tetap
  const isFinal = !!params.isFinalPeriod || pv.month === 12;
  if (pv.date >= '2024-01-01' && !isFinal) {
    const tiers = TER_TABLES[ptkpInfo.cat];
    const tier = tiers.find(([max]) => gross <= max) || tiers[tiers.length - 1];
    const terRate = tier[1], isVerified = tier[2];
    if (!isVerified) {
      return { ok: false, code: 'NEEDS_REVIEW', status: 'NEEDS_REVIEW', finalTax: null, msg: 'Lapisan TER PP 58/2023 belum terverifikasi dan diblokir.' };
    }
    const mult = hasValidId ? 1 : 1.2;
    const rawTax = gross * terRate * mult;
    const finalTax = Math.floor(rawTax);
    if (!hasValidId && terRate > 0) warnings.push('Tarif lebih tinggi 20% diterapkan karena tidak memiliki NPWP/NIK terpadan.');
    return {
      ok: true, taxType: 'PPh 21', employeeType: empType, identityMode: idInfo.mode, date: pv.date, period: pv.period,
      ptkp: ptkpCode, terCategory: ptkpInfo.cat,
      taxBase: gross, otherTaxBase: 0, rule, appliedRate: terRate * mult,
      formula: `TER ${ptkpInfo.cat} (${(terRate * 100).toFixed(2)}%) x Bruto Bulanan${!hasValidId ? ' x 120%' : ''}`,
      adjustments: [], rawTax, finalTax,
      rounding: { method: 'floor', raw: rawTax, rounded: finalTax, diff: finalTax - rawTax },
      legalRef: rule.legalRef, article: rule.article, status: 'VERIFIED', warnings,
      kodeObjek: '21-100-01', glLiability: '2191-04', calculatedAt: new Date().toISOString()
    };
  }

  if (pv.date >= '2024-01-01' && isFinal) {
    const monthsWorked = Math.min(12, Math.max(1, +params.monthsWorked || 12));
    const annualGross = (+params.ytdGross || 0) + gross;
    const biayaJabatan = Math.min(monthsWorked * 500000, _tR(annualGross * 0.05));
    const pension = +params.pensionContribution || 0;
    const zakat = +params.zakat || 0;
    const netAnnual = Math.max(0, annualGross - biayaJabatan - pension - zakat);
    const pkp = _tFloor1000(Math.max(0, netAnnual - ptkpInfo.ptkp));
    const annualTax = progressivePasal17(pkp, pv.date);
    const ytdWithheld = +params.ytdTaxWithheld || 0;
    const decTax = annualTax - ytdWithheld;
    return {
      ok: true, taxType: 'PPh 21', employeeType: empType, isFinalPeriod: true, identityMode: idInfo.mode, date: pv.date, period: pv.period,
      ptkp: ptkpCode, ptkpAmount: ptkpInfo.ptkp,
      taxBase: pkp, otherTaxBase: annualGross, rule, appliedRate: annualGross ? annualTax / annualGross : 0,
      formula: `Pasal 17(PKP ${pkp}) = ${annualTax} - YTD Terpotong (${ytdWithheld})`,
      adjustments: [
        { label: 'Penghasilan Bruto Setahun', amount: annualGross },
        { label: 'Biaya Jabatan (5%, maks 500rb/bln)', amount: -biayaJabatan },
        { label: 'Iuran Pensiun / Zakat', amount: -(pension + zakat) },
        { label: `PTKP (${ptkpCode})`, amount: -ptkpInfo.ptkp }
      ],
      annualTax, ytdWithheld, rawTax: decTax, finalTax: decTax,
      rounding: { method: 'floor_1000_pkp', raw: decTax, rounded: decTax, diff: 0 },
      legalRef: rule.legalRef, article: 'Pasal 15 PMK 168/2023 (Masa Terakhir)', status: 'VERIFIED', warnings,
      kodeObjek: '21-100-01', glLiability: '2191-04', calculatedAt: new Date().toISOString()
    };
  }

  // Historical < 2024-01-01 annualized monthly Pasal 17
  const biayaJab = Math.min(500000, _tR(gross * 0.05));
  const pensionM = +params.pensionContribution || 0;
  const netAnnual = Math.max(0, (gross - biayaJab - pensionM) * 12);
  const pkp = _tFloor1000(Math.max(0, netAnnual - ptkpInfo.ptkp));
  const annualTax = progressivePasal17(pkp, pv.date);
  const rawTax = annualTax / 12;
  const finalTax = Math.floor(rawTax);
  return {
    ok: true, taxType: 'PPh 21', employeeType: empType, identityMode: idInfo.mode, date: pv.date, period: pv.period,
    ptkp: ptkpCode, taxBase: pkp, otherTaxBase: netAnnual, rule, appliedRate: gross ? finalTax / gross : 0,
    formula: `Historis Pra-TER: Pasal 17(PKP ${pkp}) / 12`,
    adjustments: [{ label: 'Biaya Jabatan Bulanan', amount: -biayaJab }, { label: `PTKP (${ptkpCode})`, amount: -ptkpInfo.ptkp }],
    rawTax, finalTax, rounding: { method: 'floor', raw: rawTax, rounded: finalTax, diff: finalTax - rawTax },
    legalRef: rule.legalRef, article: rule.article, status: 'VERIFIED', warnings,
    kodeObjek: '21-100-01', glLiability: '2191-04', calculatedAt: new Date().toISOString()
  };
}

function calcPPh22(params = {}) {
  const date = params.date || '2026-01-15';
  const obj = params.objectCode || 'GOV_BUMN';
  const gross = +params.gross || 0;
  if (!Number.isFinite(gross) || gross < 0) return { ok: false, code: 'INVALID_AMOUNT', status: 'NEEDS_REVIEW', finalTax: null, msg: 'DPP PPh 22 tidak valid.' };
  const res = resolveTaxRule('PPh 22', { date, objectCode: obj });
  if (!res.ok) return res;
  const rule = res.rule, warnings = [];
  const exempt = !!params.skbNo;
  const idInfo = resolveTaxpayerIdentity(params);
  let rate = exempt ? 0 : rule.rate;
  if (!exempt && !idInfo.valid) {
    rate = rule.rate * 2;
    warnings.push('Tarif 100% lebih tinggi (Pasal 22 ayat (3) UU PPh) karena tidak memiliki NPWP/NIK terpadan.');
  }
  const rawTax = gross * rate;
  const finalTax = _tR(rawTax);
  if (exempt) warnings.push(`Dibebaskan berdasarkan SKB No. ${params.skbNo}.`);
  return {
    ok: true, taxType: 'PPh 22', identityMode: idInfo.mode, date: res.periodInfo.date, period: res.periodInfo.period,
    taxBase: gross, otherTaxBase: 0, rule, appliedRate: rate,
    formula: exempt ? `Dibebaskan (SKB ${params.skbNo})` : `${(rate * 100).toFixed(2)}% x ${gross}`,
    adjustments: exempt ? [{ label: `SKB ${params.skbNo}`, amount: -_tR(gross * rule.rate) }] : [],
    rawTax, finalTax, rounding: { method: 'round', raw: rawTax, rounded: finalTax, diff: finalTax - rawTax },
    legalRef: rule.legalRef, article: rule.article, status: rule.status, warnings,
    creditable: true, kodeObjek: rule.kodeFaktur, glCredit: '1423-04', glLiability: '2191-07',
    calculatedAt: new Date().toISOString()
  };
}

function calcPPh23(params = {}) {
  const date = params.date || '2026-01-15';
  const obj = params.objectCode || 'JASA_SEWA';
  const gross = +params.gross || 0;
  if (!Number.isFinite(gross) || gross < 0) return { ok: false, code: 'INVALID_AMOUNT', status: 'NEEDS_REVIEW', finalTax: null, msg: 'DPP PPh 23 tidak valid.' };
  const res = resolveTaxRule('PPh 23', { date, objectCode: obj });
  if (!res.ok) return res;
  const rule = res.rule, warnings = [];
  const idInfo = resolveTaxpayerIdentity(params);
  const exempt = !!(params.skbNo || params.suketUmkm);
  let rate = exempt ? 0 : rule.rate;
  if (!exempt && !idInfo.valid) {
    rate = rule.rate * 2;
    warnings.push('Tarif 100% lebih tinggi (Pasal 23 ayat (1a) UU PPh) karena penerima tidak memiliki NPWP/NIK terpadan.');
  }
  if (exempt) warnings.push(`Dikecualikan dari pemotongan (${params.skbNo || params.suketUmkm}).`);
  const rawTax = gross * rate;
  const finalTax = _tR(rawTax);
  return {
    ok: true, taxType: 'PPh 23', identityMode: idInfo.mode, date: res.periodInfo.date, period: res.periodInfo.period,
    taxBase: gross, otherTaxBase: 0, rule, appliedRate: rate,
    formula: exempt ? 'Dikecualikan (SKB/Suket UMKM)' : `${(rate * 100).toFixed(2)}% x ${gross}`,
    adjustments: [], rawTax, finalTax,
    rounding: { method: 'round', raw: rawTax, rounded: finalTax, diff: finalTax - rawTax },
    legalRef: rule.legalRef, article: rule.article, status: rule.status, warnings,
    creditable: true, kodeObjek: rule.kodeFaktur, glCredit: '1423-05', glLiability: '2191-05',
    calculatedAt: new Date().toISOString()
  };
}

function calcPPh42(params = {}) {
  const date = params.date || '2026-01-15';
  const obj = params.objectCode || 'SEWA_TB';
  const gross = +params.gross || 0;
  if (!Number.isFinite(gross) || gross < 0) return { ok: false, code: 'INVALID_AMOUNT', msg: 'DPP PPh 4(2) tidak valid.' };
  const res = resolveTaxRule('PPh 4(2)', { date, objectCode: obj });
  if (!res.ok) return res;
  const rule = res.rule, warnings = [], adjustments = [];
  let taxBase = gross;
  if (obj === 'UMKM' && params.taxpayerType === 'OP') {
    const ytd = +params.ytdTurnover || 0;
    const remExempt = Math.max(0, 500000000 - ytd);
    const exemptPart = Math.min(gross, remExempt);
    if (exemptPart > 0) {
      taxBase = gross - exemptPart;
      adjustments.push({ label: 'Bagian omzet OP bebas pajak (<= Rp500 jt)', amount: -exemptPart });
    }
  }
  const rawTax = taxBase * rule.rate;
  const finalTax = _tR(rawTax);
  return {
    ok: true, taxType: 'PPh 4(2)', date: res.periodInfo.date, period: res.periodInfo.period,
    taxBase, otherTaxBase: gross, rule, appliedRate: rule.rate,
    formula: `${(rule.rate * 100).toFixed(2)}% x ${taxBase}`,
    adjustments, rawTax, finalTax,
    rounding: { method: 'round', raw: rawTax, rounded: finalTax, diff: finalTax - rawTax },
    legalRef: rule.legalRef, article: rule.article, status: rule.status, warnings,
    final: true, creditable: false, kodeObjek: rule.kodeFaktur, glExpense: '5399-02', glLiability: '2191-06',
    calculatedAt: new Date().toISOString()
  };
}

function calcPPh26(params = {}) {
  const date = params.date || '2026-01-15';
  const gross = +params.gross || 0;
  if (!Number.isFinite(gross) || gross < 0) return { ok: false, code: 'INVALID_AMOUNT', msg: 'DPP PPh 26 tidak valid.' };
  const hasValidSKD = params.hasSKD === true && !!String(params.dgtFormNo || '').trim() && (!params.dgtValidUntil || params.dgtValidUntil >= date);
  const wantTreaty = params.treatyRate != null && params.treatyRate !== '';
  const obj = hasValidSKD && wantTreaty ? 'P3B' : 'STD';
  const res = resolveTaxRule('PPh 26', { date, objectCode: obj });
  if (!res.ok) return res;
  const rule = res.rule, warnings = [];
  if (wantTreaty && !hasValidSKD) {
    warnings.push('Tarif P3B tidak dapat diterapkan tanpa SKD / Form DGT yang sah dan masih berlaku; menggunakan tarif umum 20%.');
  }
  const rate = obj === 'P3B' ? Math.max(0, Math.min(0.20, +params.treatyRate)) : rule.rate;
  const rawTax = gross * rate;
  const finalTax = _tR(rawTax);
  return {
    ok: true, taxType: 'PPh 26', date: res.periodInfo.date, period: res.periodInfo.period,
    taxBase: gross, otherTaxBase: 0, rule, appliedRate: rate,
    formula: obj === 'P3B' ? `Tarif P3B (${(rate * 100).toFixed(2)}%, DGT ${params.dgtFormNo}) x ${gross}` : `20% x ${gross}`,
    adjustments: [], rawTax, finalTax,
    rounding: { method: 'round', raw: rawTax, rounded: finalTax, diff: finalTax - rawTax },
    legalRef: rule.legalRef, article: rule.article, status: rule.status, warnings,
    hasValidSKD, kodeObjek: rule.kodeFaktur, glLiability: '2191-08',
    calculatedAt: new Date().toISOString()
  };
}

/* ===== 5. CENTRALIZED TAX ORCHESTRATOR & EXPLAINER (5A) ===== */
function calculateTaxBase(input, rule) {
  const amt = +(input.amount != null ? input.amount : input.gross || 0);
  if (input.taxType === 'PPN') {
    if (input.mode === 'PEMAKAIAN_SENDIRI') {
      const margin = Math.max(0, +input.margin || 0);
      const base = Math.max(0, amt - margin);
      return { gross: amt, deductions: margin, taxBase: base, otherTaxBase: _tR(base * rule.baseFactor), adjustments: [{ label: 'Dikurangi laba kotor (PMK 11/2025)', amount: -margin }], baseFormula: `DPP = (${amt} - ${margin}) x 11/12` };
    }
    if (input.mode === 'NLI') {
      const eff = rule.rate * rule.baseFactor;
      const net = _tR(amt / (1 + eff));
      return { gross: amt, deductions: amt - net, taxBase: net, otherTaxBase: _tR(net * rule.baseFactor), adjustments: [{ label: 'Ekstraksi PPN inklusif', amount: -(amt - net) }], baseFormula: `DPP = ${amt} / (1 + ${(eff * 100).toFixed(2)}%)` };
    }
    return { gross: amt, deductions: 0, taxBase: amt, otherTaxBase: _tR(amt * rule.baseFactor), adjustments: [], baseFormula: `DPP Nilai Lain = ${amt} x ${rule.baseFactor === 1 ? '1' : '11/12'}` };
  }
  return { gross: amt, deductions: 0, taxBase: amt, otherTaxBase: 0, adjustments: [], baseFormula: `DPP = ${amt}` };
}

function calculateTax(input) {
  const v = validateTaxInput(input);
  if (!v.ok) return { ok: false, code: 'VALIDATION_ERROR', msg: v.errors.join(' '), errors: v.errors };
  const t = input.taxType;
  if (t === 'PPh 21') return calcPPh21(input);
  if (t === 'PPh 22') return calcPPh22(input);
  if (t === 'PPh 23') return calcPPh23(input);
  if (t === 'PPh 4(2)') return calcPPh42(input);
  if (t === 'PPh 26') return calcPPh26(input);
  if (t === 'PPN') {
    const mode = input.mode || 'NL';
    const res = resolveTaxRule('PPN', { date: v.periodInfo.date, objectCode: mode === 'NLI' ? 'NL' : mode });
    if (!res.ok) return res;
    const rule = res.rule;
    if (rule.status === 'NEEDS_REVIEW') return { ok: false, code: 'NEEDS_REVIEW', status: 'NEEDS_REVIEW', finalTax: null, msg: `Aturan ${rule.id} berstatus NEEDS_REVIEW.` };
    const baseInfo = calculateTaxBase(input, rule);
    let rawTax = 0, finalTax = 0;
    if (mode === 'NLI') {
      rawTax = baseInfo.gross - baseInfo.taxBase;
      finalTax = rawTax;
    } else {
      rawTax = baseInfo.otherTaxBase * rule.rate;
      finalTax = _tR(rawTax);
    }
    return {
      ok: true, taxType: 'PPN', mode, date: v.periodInfo.date, period: v.periodInfo.period,
      taxBase: baseInfo.taxBase, otherTaxBase: baseInfo.otherTaxBase, rule,
      appliedRate: rule.rate, formula: rule.formula, adjustments: baseInfo.adjustments,
      rawTax, finalTax, rounding: { method: 'round', raw: rawTax, rounded: finalTax, diff: finalTax - rawTax },
      legalRef: rule.legalRef, article: rule.article, status: rule.status, warnings: [],
      pmCreditable: rule.pmCreditable !== false,
      kodeFaktur: mode === 'BEBAS' ? '08' : rule.kodeFaktur, calculatedAt: new Date().toISOString()
    };
  }
  if (t === 'PPh Badan') {
    const res = resolveTaxRule('PPh Badan', { date: v.periodInfo.date, objectCode: 'UMUM' });
    if (!res.ok) return res;
    const pkp = _tFloor1000(input.pkp != null ? input.pkp : input.amount);
    const omzet = +input.peredaran || 0;
    const rate = res.rule.rate;
    let fasil = 0, rawTax = 0;
    if (omzet > 0 && omzet <= 4.8e9) { fasil = pkp; rawTax = pkp * (rate * 0.5); }
    else if (omzet > 4.8e9 && omzet <= 50e9) { fasil = _tR(pkp * 4.8e9 / omzet); rawTax = fasil * (rate * 0.5) + (pkp - fasil) * rate; }
    else rawTax = pkp * rate;
    const finalTax = _tR(rawTax);
    return {
      ok: true, taxType: 'PPh Badan', date: v.periodInfo.date, period: v.periodInfo.period,
      taxBase: pkp, otherTaxBase: fasil, rule: res.rule, appliedRate: rate,
      formula: res.rule.formula, adjustments: fasil ? [{ label: 'Bagian PKP fasilitas 31E (50% tarif)', amount: fasil }] : [],
      rawTax, finalTax, rounding: { method: 'round', raw: rawTax, rounded: finalTax, diff: finalTax - rawTax },
      legalRef: res.rule.legalRef, article: res.rule.article, status: res.rule.status, warnings: [],
      calculatedAt: new Date().toISOString()
    };
  }
  return { ok: false, code: 'UNSUPPORTED_TAX_TYPE', msg: `Jenis pajak tidak didukung: ${t}` };
}

function explainTaxCalculation(result) {
  if (!result || !result.ok) {
    return {
      ok: false,
      summary: (result && result.msg) || 'Perhitungan pajak gagal atau aturan tidak ditemukan.',
      steps: [], formula: '', legalBasis: '', warnings: (result && result.errors) || []
    };
  }
  const steps = [
    `1. Jenis pajak: ${result.taxType} (Masa ${result.period}, tanggal ${result.date})`,
    `2. Aturan berlaku: ${result.rule ? result.rule.id + ' v' + result.rule.version : '-'}`,
    `3. Dasar Pengenaan Pajak (DPP): Rp ${Number(result.taxBase || 0).toLocaleString('id-ID')}${result.otherTaxBase ? ` (DPP Nilai Lain / Pembanding: Rp ${Number(result.otherTaxBase).toLocaleString('id-ID')})` : ''}`,
    `4. Tarif & Rumus: ${result.formula}`,
    `5. Hasil Pajak: Rp ${Number(result.finalTax || 0).toLocaleString('id-ID')} (Pembulatan: ${result.rounding ? result.rounding.method : 'round'})`
  ];
  return {
    ok: true,
    summary: `${result.taxType}: Rp ${Number(result.finalTax || 0).toLocaleString('id-ID')} (${result.legalRef} ${result.article})`,
    steps,
    formula: result.formula,
    legalBasis: `${result.legalRef} — ${result.article}`,
    warnings: result.warnings || []
  };
}

function recalculateCompanyTaxes(c, Y) {
  if (typeof _yc !== 'undefined' && _yc.clear) _yc.clear();
  c._rev = (c._rev || 1) + 1;
  c.pajak = c.pajak || {};
  c.pajak.calcHistory = c.pajak.calcHistory || [];
  const sp = typeof sptPPN === 'function' ? sptPPN(c, Y) : [];
  const pb = typeof pphBadan === 'function' ? pphBadan(c, Y) : {};
  const ru = typeof ringkasanUji === 'function' ? ringkasanUji(c, Y) : {};
  const recon = typeof taxToGLReconciliation === 'function' ? taxToGLReconciliation(c, Y) : { ok: true, rows: [] };
  const snap = {
    at: new Date().toISOString().slice(0, 19),
    year: Y,
    ppnPK: _tSum(sp, x => x.pk || 0),
    ppnPM: _tSum(sp, x => x.pm || 0),
    pphTerutangBadan: pb.terutang || 0,
    pph29: pb.kb || 0,
    ujiPeriksa: ru.periksa || 0,
    glReconciled: recon.ok
  };
  c.pajak.calcHistory.unshift(snap);
  if (c.pajak.calcHistory.length > 50) c.pajak.calcHistory.length = 50;
  return snap;
}

/* ===== 6. PPN CANCELLATION, REPLACEMENT & CORETAX XML VALIDATION (5B) ===== */
function _ensureFkMeta(c, no) {
  c.pajak = c.pajak || {};
  c.pajak.fkMeta = c.pajak.fkMeta || {};
  return (c.pajak.fkMeta[no] = c.pajak.fkMeta[no] || { state: 'Normal', rev: 0, nsfpPengganti: '', reason: '', updatedAt: '', history: [] });
}

function cancelFakturKeluaran(c, no, reason, opts = {}) {
  if (!no) return { ok: false, code: 'MISSING_NO', msg: 'Nomor invoice faktur wajib diisi.' };
  const exists = (c.trx || []).some(t => t.status === 'disetujui' && t.no === no && ['Penjualan', 'Penjualan Aset'].includes(t.jenis));
  if (!exists) return { ok: false, code: 'NOT_FOUND', msg: `Faktur untuk invoice ${no} tidak ditemukan.` };
  const meta = _ensureFkMeta(c, no);
  if (meta.state === 'Batal') return { ok: false, code: 'ALREADY_CANCELLED', msg: `Faktur ${no} sudah berstatus Batal.` };
  const at = new Date().toISOString().slice(0, 16);
  meta.history.push({ at, action: 'Batal', from: meta.state, to: 'Batal', reason: reason || 'Pembatalan faktur', by: opts.by || '' });
  meta.state = 'Batal';
  meta.reason = reason || 'Pembatalan faktur';
  meta.updatedAt = at;
  c._rev = (c._rev || 1) + 1;
  return { ok: true, no, meta };
}

function replaceFakturKeluaran(c, no, params = {}, opts = {}) {
  if (!no) return { ok: false, code: 'MISSING_NO', msg: 'Nomor invoice faktur wajib diisi.' };
  const exists = (c.trx || []).some(t => t.status === 'disetujui' && t.no === no && ['Penjualan', 'Penjualan Aset'].includes(t.jenis));
  if (!exists) return { ok: false, code: 'NOT_FOUND', msg: `Faktur untuk invoice ${no} tidak ditemukan.` };
  const meta = _ensureFkMeta(c, no);
  if (meta.state === 'Batal') return { ok: false, code: 'CANCELLED', msg: `Faktur ${no} sudah dibatalkan dan tidak dapat diganti.` };
  const at = new Date().toISOString().slice(0, 16);
  meta.rev = (meta.rev || 0) + 1;
  meta.history.push({ at, action: 'Pengganti', from: meta.state, to: 'Pengganti', rev: meta.rev, nsfpPengganti: params.nsfpPengganti || '', reason: params.reason || 'Faktur pengganti', by: opts.by || '' });
  meta.state = 'Pengganti';
  if (params.nsfpPengganti) meta.nsfpPengganti = params.nsfpPengganti;
  meta.reason = params.reason || 'Faktur pengganti';
  meta.updatedAt = at;
  c._rev = (c._rev || 1) + 1;
  return { ok: true, no, meta };
}

function restoreFakturKeluaran(c, no, reason, opts = {}) {
  const meta = c.pajak && c.pajak.fkMeta && c.pajak.fkMeta[no];
  if (!meta || meta.state !== 'Batal') return { ok: false, code: 'NOT_CANCELLED', msg: 'Faktur tidak dalam status Batal.' };
  const at = new Date().toISOString().slice(0, 16);
  meta.history.push({ at, action: 'Pulihkan', from: 'Batal', to: 'Normal', reason: reason || 'Pemulihan', by: opts.by || '' });
  meta.state = 'Normal';
  meta.reason = reason || '';
  meta.updatedAt = at;
  c._rev = (c._rev || 1) + 1;
  return { ok: true, no, meta };
}

function validateCoretaxXML(c, Y, list) {
  const errors = [], warnings = [];
  const tin = String(c.npwp || '').replace(/\D/g, '');
  if (![15, 16].includes(tin.length)) {
    errors.push(`NPWP penjual tidak valid (${c.npwp || 'kosong'}): wajib 15 atau 16 digit untuk XML Coretax.`);
  }
  if (!Array.isArray(list) || !list.length) {
    errors.push('Tidak ada faktur keluaran yang siap diekspor ke XML.');
    return { ok: false, errors, warnings };
  }
  for (const f of list) {
    const pv = validateTaxPeriod(f.tgl);
    if (!pv.ok) errors.push(`Faktur ${f.no}: tanggal tidak valid (${f.tgl}).`);
    if (!f.kode || !/^\d{2}$/.test(String(f.kode))) errors.push(`Faktur ${f.no}: kode transaksi tidak valid (${f.kode}).`);
    if (!String(f.pembeli || '').trim()) errors.push(`Faktur ${f.no}: nama pembeli wajib diisi.`);
    const buyerTin = String(f.npwp || '').replace(/\D/g, '');
    if (!buyerTin) warnings.push(`Faktur ${f.no}: BuyerTin kosong (pastikan NIK/TIN pembeli tersedia di Master Lawan).`);
    if (!Array.isArray(f.items) || !f.items.length) errors.push(`Faktur ${f.no}: rincian barang/jasa kosong.`);
    for (const b of (f.items || [])) {
      const expVat = _tR((+b.dppNL || 0) * ((+b.rate || f.rate || 12) / 100));
      if (Math.abs(expVat - (+b.ppn || 0)) > 5) {
        errors.push(`Faktur ${f.no} (${b.nama}): selisih perhitungan PPN (${b.ppn} vs ${expVat}).`);
      }
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

function buildCoretaxFakturXML(c, Y, opts = {}) {
  const all = typeof fakturKeluaran === 'function' ? fakturKeluaran(c, Y) : [];
  const list = all.filter(f => !f.retur && f.fkState !== 'Batal' && (opts.includeAll || f.status === 'Siap unggah' || f.fkState === 'Pengganti'));
  const val = validateCoretaxXML(c, Y, list);
  const escXml = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  c.pajak = c.pajak || {};
  c.pajak.exports = c.pajak.exports || [];
  const version = c.pajak.exports.filter(e => e.type === 'FakturKeluaranXML' && e.year === Y).length + 1;
  if (!val.ok) {
    c.pajak.exports.unshift({ id: 'EXP-' + Date.now(), at: new Date().toISOString().slice(0, 16), type: 'FakturKeluaranXML', year: Y, version, count: list.length, ok: false, errors: val.errors, warnings: val.warnings });
    return { ok: false, errors: val.errors, warnings: val.warnings, xml: '', count: list.length, version };
  }
  const xml = `<?xml version="1.0" encoding="utf-8"?>\n<TaxInvoiceBulk>\n  <TIN>${escXml(String(c.npwp || '').replace(/\D/g, ''))}</TIN>\n  <ListOfTaxInvoice>\n${list.map(f => `    <TaxInvoice>\n      <TaxInvoiceDate>${f.tgl}</TaxInvoiceDate>\n      <TaxInvoiceOpt>${f.fkState === 'Pengganti' ? 'Replacement' : 'Normal'}</TaxInvoiceOpt>\n      <TrxCode>${f.kode}</TrxCode>\n      <RefDesc>${escXml(f.no)}</RefDesc>\n      <BuyerTin>${escXml(String(f.npwp || '').replace(/\D/g, '') || '0000000000000000')}</BuyerTin>\n      <BuyerName>${escXml(f.pembeli)}</BuyerName>\n      <ListOfGoodService>\n${(f.items || []).map(b => `        <GoodService>\n          <Opt>${escXml(b.tipe || 'A')}</Opt>\n          <Code>${escXml(b.kode || '000000')}</Code>\n          <Name>${escXml(b.nama)}</Name>\n          <Price>${b.harga}</Price>\n          <Qty>${b.qty}</Qty>\n          <TotalDiscount>${b.diskon || 0}</TotalDiscount>\n          <TaxBase>${b.dpp}</TaxBase>\n          <OtherTaxBase>${b.dppNL}</OtherTaxBase>\n          <VATRate>${b.rate || f.rate || 12}</VATRate>\n          <VAT>${b.ppn}</VAT>\n        </GoodService>`).join('\n')}\n      </ListOfGoodService>\n    </TaxInvoice>`).join('\n')}\n  </ListOfTaxInvoice>\n</TaxInvoiceBulk>`;
  c.pajak.exports.unshift({ id: 'EXP-' + Date.now(), at: new Date().toISOString().slice(0, 16), type: 'FakturKeluaranXML', year: Y, version, count: list.length, ok: true, errors: [], warnings: val.warnings });
  if (c.pajak.exports.length > 30) c.pajak.exports.length = 30;
  c._rev = (c._rev || 1) + 1;
  return { ok: true, xml, count: list.length, version, errors: [], warnings: val.warnings };
}

/* ===== 7. CORPORATE TAX, FISCAL RULES & LOSS CARRYFORWARD (5D) ===== */
const FISKAL_RULES = {
  'FPO-01': { kode: 'FPO-01', direction: 'Positif', treatment: 'Beda Tetap', legalRef: 'UU PPh Ps 9(1)(b)', explanation: 'Biaya yang dibebankan untuk kepentingan pribadi pemegang saham/sekutu/anggota.' },
  'FPO-02': { kode: 'FPO-02', direction: 'Positif', treatment: 'Beda Waktu', legalRef: 'UU PPh Ps 9(1)(c)', explanation: 'Pembentukan dana cadangan selain yang diperkenankan secara fiskal.' },
  'FPO-03': { kode: 'FPO-03', direction: 'Positif', treatment: 'Beda Tetap', legalRef: 'UU PPh Ps 9(1)(e) & PMK 66/2023', explanation: 'Natura/kenikmatan yang tidak memenuhi syarat pengecualian sebagai biaya.' },
  'FPO-04': { kode: 'FPO-04', direction: 'Positif', treatment: 'Beda Tetap', legalRef: 'UU PPh Ps 9(1)(f)', explanation: 'Jumlah yang melebihi kewajaran yang dibayarkan kepada pihak berelasi.' },
  'FPO-05': { kode: 'FPO-05', direction: 'Positif', treatment: 'Beda Tetap', legalRef: 'UU PPh Ps 9(1)(g) & PMK 02/2010', explanation: 'Sumbangan/jamuan/promosi tanpa daftar nominatif yang dipersyaratkan.' },
  'FPO-06': { kode: 'FPO-06', direction: 'Positif', treatment: 'Beda Tetap', legalRef: 'UU PPh Ps 9(1)(h)', explanation: 'Pajak Penghasilan (termasuk PPh Final 4(2) & UMKM) tidak dapat dikurangkan.' },
  'FPO-07': { kode: 'FPO-07', direction: 'Positif', treatment: 'Beda Tetap', legalRef: 'UU PPh Ps 9(1)(i)', explanation: 'Gaji yang dibayarkan kepada anggota persekutuan, firma, atau CV yang modalnya tidak terbagi atas saham.' },
  'FPO-08': { kode: 'FPO-08', direction: 'Positif', treatment: 'Beda Waktu', legalRef: 'UU PPh Ps 11 & PMK 72/2023', explanation: 'Selisih penyusutan/amortisasi komersial lebih besar daripada penyusutan fiskal.' },
  'FPO-09': { kode: 'FPO-09', direction: 'Positif', treatment: 'Beda Tetap', legalRef: 'UU PPh Ps 9(1)(k)', explanation: 'Sanksi administrasi berupa bunga, denda, dan kenaikan serta sanksi pidana perpajakan.' },
  'FPO-10': { kode: 'FPO-10', direction: 'Positif', treatment: 'Beda Tetap', legalRef: 'PP 94/2010 Ps 13', explanation: 'Biaya untuk mendapatkan, menagih, dan memelihara penghasilan yang dikenakan PPh Final / bukan objek.' },
  'FPO-11': { kode: 'FPO-11', direction: 'Positif', treatment: 'Beda Tetap', legalRef: 'UU PPh Ps 6 & Ps 9', explanation: 'Koreksi fiskal positif lainnya yang bersifat beda tetap.' },
  'FPO-12': { kode: 'FPO-12', direction: 'Positif', treatment: 'Beda Waktu', legalRef: 'UU PPh', explanation: 'Koreksi fiskal positif yang bersifat beda waktu (temporer).' },
  'FPO-13': { kode: 'FPO-13', direction: 'Positif', treatment: 'Beda Tetap', legalRef: 'PP No. 20 Tahun 2026 & UU PPh Ps 9(1)', explanation: 'Biaya suap, pemerasan, gratifikasi, dan pemberian tertentu yang dilarang tidak dapat dikurangkan dari penghasilan bruto.' },
  'FNE-01': { kode: 'FNE-01', direction: 'Negatif', treatment: 'Beda Tetap', legalRef: 'UU PPh Ps 4(2)', explanation: 'Penghasilan yang telah dikenakan PPh bersifat final.' },
  'FNE-02': { kode: 'FNE-02', direction: 'Negatif', treatment: 'Beda Tetap', legalRef: 'UU PPh Ps 4(3)', explanation: 'Penghasilan yang bukan merupakan objek pajak.' },
  'FNE-03': { kode: 'FNE-03', direction: 'Negatif', treatment: 'Beda Waktu', legalRef: 'UU PPh Ps 11 & PMK 72/2023', explanation: 'Selisih penyusutan/beda waktu negatif (penyusutan fiskal > komersial).' }
};

/* Kode koreksi fiskal di Lampiran 1 SPT Tahunan PPh Badan, menurut PER-11/PJ/2025. Dipakai tampilan baru.
   FISKAL_RULES di atas adalah kode tampilan lama dan nomornya berbeda, jangan dicampur. */
const KODE_KOREKSI_FISKAL = Object.freeze({ versi: 'PER-11/PJ/2025', daftar: [
  { kode: 'FPO-01', arah: 1, sifat: 'Beda tetap', nama: 'Biaya untuk kepentingan pribadi', dasar: 'UU PPh Pasal 9 ayat (1) huruf b dan huruf i' },
  { kode: 'FPO-02', arah: 1, sifat: 'Beda tetap', nama: 'Premi asuransi yang dibayar wajib pajak', dasar: 'UU PPh Pasal 9 ayat (1) huruf d' },
  { kode: 'FPO-04', arah: 1, sifat: 'Beda tetap', nama: 'Pembayaran di atas kewajaran ke pihak berhubungan istimewa', dasar: 'UU PPh Pasal 9 ayat (1) huruf f' },
  { kode: 'FPO-05', arah: 1, sifat: 'Beda tetap', nama: 'Hibah, bantuan, atau sumbangan', dasar: 'UU PPh Pasal 9 ayat (1) huruf g' },
  { kode: 'FPO-06', arah: 1, sifat: 'Beda tetap', nama: 'Pajak Penghasilan', dasar: 'UU PPh Pasal 9 ayat (1) huruf h' },
  { kode: 'FPO-07', arah: 1, sifat: 'Beda tetap', nama: 'Gaji untuk pemilik atau tanggungannya', dasar: 'UU PPh Pasal 9 ayat (1) huruf i dan huruf j' },
  { kode: 'FPO-08', arah: 1, sifat: 'Beda tetap', nama: 'Sanksi pajak', dasar: 'UU PPh Pasal 9 ayat (1) huruf k' },
  { kode: 'FPO-09', arah: 1, sifat: 'Beda waktu', nama: 'Penyusutan di buku lebih besar dari penyusutan fiskal', dasar: 'UU PPh Pasal 11 dan PMK 72/2023' },
  { kode: 'FPO-10', arah: 1, sifat: 'Beda waktu', nama: 'Amortisasi di buku lebih besar dari amortisasi fiskal', dasar: 'UU PPh Pasal 11A dan PMK 72/2023' },
  { kode: 'FPO-11', arah: 1, sifat: 'Beda tetap', nama: 'Biaya untuk penghasilan PPh final atau bukan objek pajak', dasar: 'PP 94/2010 Pasal 13' },
  { kode: 'FPO-12', arah: 1, sifat: 'Beda tetap', nama: 'Koreksi positif lainnya', dasar: 'UU PPh Pasal 6 dan Pasal 9' },
  { kode: 'FNE-01', arah: -1, sifat: 'Beda tetap', nama: 'Penghasilan PPh final atau bukan objek pajak', dasar: 'UU PPh Pasal 4 ayat (2) dan ayat (3)' },
  { kode: 'FNE-02', arah: -1, sifat: 'Beda waktu', nama: 'Penyusutan di buku lebih kecil dari penyusutan fiskal', dasar: 'UU PPh Pasal 11 dan PMK 72/2023' },
  { kode: 'FNE-03', arah: -1, sifat: 'Beda waktu', nama: 'Amortisasi di buku lebih kecil dari amortisasi fiskal', dasar: 'UU PPh Pasal 11A dan PMK 72/2023' },
  { kode: 'FNE-04', arah: -1, sifat: 'Beda tetap', nama: 'Koreksi negatif lainnya', dasar: 'UU PPh Pasal 6' }
] });

function evaluateUMKMEligibility(c, Y, peredaran, opts = {}) {
  const bentuk = c.bentuk || 'PT';
  const startY = +c.umkmStartYear || +c.tahunMulai || Y;
  const yearsUsed = Math.max(1, Y - startY + 1);
  const regDate = opts.tglTerdaftar || c.tglTerdaftar || `${startY}-01-01`;
  const related = Array.isArray(c.omzetTerkait) ? c.omzetTerkait : (Array.isArray(opts.relatedTurnovers) ? opts.relatedTurnovers : []);
  const aggregatedTurnover = _tR((+peredaran || 0) + _tSum(related, x => +x.omzet || +x || 0));
  const warnings = [];
  const isFreeProf = !!(c.pekerjaanBebas || opts.pekerjaanBebas);

  if (isFreeProf) {
    return { eligible: false, ownTurnover: peredaran, aggregatedTurnover, thresholdExceeded: aggregatedTurnover > 4.8e9, reason: 'Penghasilan dari jasa sehubungan dengan pekerjaan bebas dikecualikan dari PPh Final UMKM.', legalRef: 'PP 55/2022 Ps 56 & PP 20/2026', maxYears: 0, yearsUsed, regDate, warnings };
  }
  if (aggregatedTurnover > 4.8e9) {
    return { eligible: false, ownTurnover: peredaran, aggregatedTurnover, thresholdExceeded: true, reason: `Akumulasi peredaran bruto teragregasi (${aggregatedTurnover.toLocaleString('id-ID')}) melebihi batas Rp4,8 miliar.`, legalRef: 'PP 55/2022 & PP 20/2026', maxYears: 0, yearsUsed, regDate, warnings };
  }

  const maxPP55 = bentuk === 'PT' ? 3 : ['CV', 'Firma', 'Koperasi', 'PT Perorangan', 'BUMDes', 'BUMDesma'].includes(bentuk) ? 4 : 7;
  const isPostPP20 = Y > 2026 || (Y === 2026 && (opts.date || `${Y}-05-01`) >= '2026-04-22');

  if (isPostPP20) {
    if (bentuk === 'OP' || bentuk === 'PT Perorangan') {
      return { eligible: true, ownTurnover: peredaran, aggregatedTurnover, thresholdExceeded: false, reason: `${bentuk} berhak atas PPh Final 0,5% tanpa batasan jangka waktu selama akumulasi omzet teragregasi <= Rp4,8 miliar.`, legalRef: 'PP No. 20 Tahun 2026', maxYears: null, yearsUsed, regDate, warnings };
    }
    if (bentuk === 'Koperasi') {
      const registeredBeforePP20 = regDate < '2026-04-22';
      if (registeredBeforePP20 && Y >= 2025 && Y <= 2029) {
        return { eligible: true, transitional: true, ownTurnover: peredaran, aggregatedTurnover, thresholdExceeded: false, reason: `Koperasi terdaftar sebelum PP 20/2026 tetap berhak atas PPh Final UMKM 0,5% untuk Tahun Pajak 2025–2029 berdasarkan ketentuan peralihan.`, legalRef: 'PP No. 20 Tahun 2026 (Ketentuan Peralihan)', maxYears: 4, yearsUsed, regDate, warnings };
      }
      const ok = yearsUsed <= 4;
      return { eligible: ok, ownTurnover: peredaran, aggregatedTurnover, thresholdExceeded: false, reason: ok ? `Koperasi berhak atas PPh Final 0,5% (tahun ke-${yearsUsed} dari maks 4 tahun).` : 'Koperasi telah melewati batas 4 tahun pajak.', legalRef: 'PP No. 20 Tahun 2026', maxYears: 4, yearsUsed, regDate, warnings };
    }
    if (['PT', 'CV', 'Firma', 'BUMDes', 'BUMDesma'].includes(bentuk)) {
      if (regDate >= '2026-04-22') {
        return { eligible: false, ownTurnover: peredaran, aggregatedTurnover, thresholdExceeded: false, reason: `${bentuk} yang terdaftar sejak 22 April 2026 tidak lagi berhak atas PPh Final UMKM 0,5% dan wajib menggunakan tarif umum Pasal 17/31E.`, legalRef: 'PP No. 20 Tahun 2026', maxYears: 0, yearsUsed, regDate, warnings };
      }
      if (!c.tglTerdaftar && !opts.tglTerdaftar && startY >= 2026) {
        warnings.push('Tanggal pendaftaran wajib pajak belum diisi; dievaluasi sebagai WP terdaftar sebelum 22 April 2026 untuk masa transisi.');
      }
      if (yearsUsed <= maxPP55) {
        return { eligible: true, transitional: true, ownTurnover: peredaran, aggregatedTurnover, thresholdExceeded: false, reason: `Ketentuan peralihan PP 20/2026: ${bentuk} terdaftar ${regDate} menyelesaikan sisa kuota PP 55/2022 (tahun ke-${yearsUsed} dari maks ${maxPP55} tahun); tidak dapat diperpanjang.`, legalRef: 'PP No. 55/2022 jo. Pasal II PP No. 20 Tahun 2026', maxYears: maxPP55, yearsUsed, regDate, warnings };
      }
      return { eligible: false, ownTurnover: peredaran, aggregatedTurnover, thresholdExceeded: false, reason: `${bentuk} telah melewati sisa kuota ${maxPP55} tahun PP 55/2022 dan wajib beralih ke tarif umum (PP 20/2026).`, legalRef: 'PP No. 20 Tahun 2026', maxYears: maxPP55, yearsUsed, regDate, warnings };
    }
  }

  const ok = yearsUsed <= maxPP55;
  return { eligible: ok, ownTurnover: peredaran, aggregatedTurnover, thresholdExceeded: false, reason: ok ? `Memenuhi syarat PP 55/2022 (tahun ke-${yearsUsed} dari maks ${maxPP55} tahun untuk ${bentuk}).` : `Melebihi jangka waktu ${maxPP55} tahun untuk ${bentuk} (PP 55/2022).`, legalRef: 'PP No. 55 Tahun 2022', maxYears: maxPP55, yearsUsed, regDate, warnings };
}

function applyLossCarryforward(c, Y, labaFiskal) {
  const list = Array.isArray(c.rugiFiskal) ? c.rugiFiskal : null;
  if (!list || !list.length) {
    const used = Math.min(Math.max(labaFiskal, 0), +c.kompensasi || 0);
    return { totalUsed: used, expired: [], schedule: used ? [{ tahun: Y - 1, awal: +c.kompensasi || 0, dipakai: used, sisa: Math.max(0, (+c.kompensasi || 0) - used), status: 'Dipakai' }] : [] };
  }
  let remProfit = Math.max(0, labaFiskal);
  const expired = [], schedule = [];
  let totalUsed = 0;
  const sorted = list.slice().sort((a, b) => (+a.tahun) - (+b.tahun));
  for (const item of sorted) {
    const ly = +item.tahun, amt = Math.max(0, +item.jumlah || 0);
    if (ly >= Y || !amt) continue;
    if (Y - ly > 5) {
      expired.push({ tahun: ly, jumlah: amt });
      schedule.push({ tahun: ly, awal: amt, dipakai: 0, sisa: 0, status: 'Kedaluwarsa (>5 th)' });
      continue;
    }
    const used = Math.min(remProfit, amt);
    remProfit -= used;
    totalUsed += used;
    schedule.push({ tahun: ly, awal: amt, dipakai: used, sisa: amt - used, status: used ? 'Dipakai' : 'Belum terpakai' });
  }
  return { totalUsed, expired, schedule };
}

/* ===== 8. TAX FILING LIFECYCLE STATE MACHINE & TAX-TO-GL RECONCILIATION (5F) ===== */
const FILING_STATES = ['Draft', 'Validated', 'Ready', 'Submitted', 'Accepted', 'Rejected'];

function getFilingRecord(c, key) {
  const raw = (c.pajak && c.pajak.lapor && c.pajak.lapor[key]) || null;
  if (!raw) return { status: 'Draft', pembetulan: 0, tgl: '', bpe: '', history: [] };
  return {
    ...raw,
    status: raw.status || (raw.bpe ? 'Submitted' : raw.tgl ? 'Submitted' : 'Draft'),
    pembetulan: +raw.pembetulan || 0,
    history: Array.isArray(raw.history) ? raw.history : []
  };
}

function validateFilingRecord(c, Y, key) {
  const errors = [], warnings = [];
  if (typeof computeYear === 'function') {
    const r = computeYear(c, Y);
    if (r.ner.selisih !== 0) errors.push(`Neraca tahun ${Y} belum seimbang (selisih ${r.ner.selisih}).`);
  }
  if (String(key).startsWith('PPN-') && typeof fakturKeluaran === 'function') {
    const ms = key.slice(4);
    const m = +ms.slice(5, 7);
    const fk = fakturKeluaran(c, Y).filter(f => f.m === m && f.fkState !== 'Batal');
    const unuploaded = fk.filter(f => f.status === 'Siap unggah');
    if (unuploaded.length) warnings.push(`Masih ada ${unuploaded.length} faktur keluaran berstatus Siap unggah pada masa ${ms}.`);
  }
  if (String(key).startsWith('BDN-') && typeof pphBadan === 'function') {
    const pb = pphBadan(c, Y);
    if (!Number.isFinite(pb.terutang) || !Number.isFinite(pb.kb)) errors.push('Perhitungan PPh Badan menghasilkan nilai tidak valid.');
  }
  return { ok: errors.length === 0, errors, warnings };
}

function transitionFilingStatus(c, Y, key, nextStatus, evidence = {}) {
  if (!FILING_STATES.includes(nextStatus)) {
    return { ok: false, code: 'INVALID_STATUS', msg: `Status pelaporan tidak valid: ${nextStatus}` };
  }
  c.pajak = c.pajak || {};
  c.pajak.lapor = c.pajak.lapor || {};
  const cur = getFilingRecord(c, key);
  if (nextStatus === 'Validated' || nextStatus === 'Ready') {
    const v = validateFilingRecord(c, Y, key);
    if (!v.ok) return { ok: false, code: 'VALIDATION_FAILED', msg: v.errors.join(' '), errors: v.errors };
  }
  if (nextStatus === 'Submitted') {
    if (!evidence.tgl || !String(evidence.bpe || '').trim()) {
      return { ok: false, code: 'MISSING_BPE', msg: 'Tanggal lapor dan nomor BPE/NTTE wajib diisi sebagai bukti penyampaian ke Coretax.' };
    }
  }
  if (nextStatus === 'Accepted') {
    if (cur.status !== 'Submitted') return { ok: false, code: 'NOT_SUBMITTED', msg: 'SPT harus berstatus Submitted sebelum Accepted.' };
    if (!evidence.confirmRef && !cur.bpe) return { ok: false, code: 'MISSING_CONFIRM', msg: 'Nomor bukti penerimaan (BPE/NTTE) diperlukan.' };
  }
  if (nextStatus === 'Rejected' && !String(evidence.reason || '').trim()) {
    return { ok: false, code: 'MISSING_REASON', msg: 'Alasan penolakan SPT wajib diisi.' };
  }
  const at = new Date().toISOString().slice(0, 16);
  const next = {
    ...cur,
    status: nextStatus,
    tgl: evidence.tgl != null ? evidence.tgl : cur.tgl,
    bpe: evidence.bpe != null ? evidence.bpe : cur.bpe,
    reason: evidence.reason != null ? evidence.reason : cur.reason,
    updatedAt: at,
    history: [...cur.history, { at, from: cur.status, to: nextStatus, bpe: evidence.bpe || cur.bpe || '', reason: evidence.reason || '', by: evidence.by || '' }]
  };
  c.pajak.lapor[key] = next;
  c._rev = (c._rev || 1) + 1;
  return { ok: true, record: next };
}

function createFilingAmendment(c, key, reason, by = '') {
  c.pajak = c.pajak || {};
  c.pajak.lapor = c.pajak.lapor || {};
  const cur = getFilingRecord(c, key);
  if (!['Submitted', 'Accepted', 'Rejected'].includes(cur.status)) {
    return { ok: false, code: 'CANNOT_AMEND', msg: 'Pembetulan hanya dapat dibuat untuk SPT yang sudah disampaikan.' };
  }
  const at = new Date().toISOString().slice(0, 16);
  const archived = { at, action: 'Pembetulan', pembetulanKe: cur.pembetulan, status: cur.status, tgl: cur.tgl, bpe: cur.bpe, reason: reason || 'Pembetulan SPT', by };
  const next = {
    status: 'Draft',
    pembetulan: cur.pembetulan + 1,
    tgl: '',
    bpe: '',
    reason: reason || 'Pembetulan SPT',
    updatedAt: at,
    history: [...cur.history, archived]
  };
  c.pajak.lapor[key] = next;
  c._rev = (c._rev || 1) + 1;
  return { ok: true, record: next };
}

function taxToGLReconciliation(c, Y) {
  if (typeof computeYear !== 'function') return { ok: true, rows: [] };
  const r = computeYear(c, Y), tol = typeof param === 'function' ? param(c).tol : 1000;
  const sp = typeof sptPPN === 'function' ? sptPPN(c, Y) : [];
  const bd = typeof bupotDibuat === 'function' ? bupotDibuat(c, Y) : [];
  const bt = typeof bupotDiterima === 'function' ? bupotDiterima(c, Y) : [];
  const st = typeof setoran === 'function' ? setoran(c, Y) : [];
  const bal = k => _tR(r.bal[k] || 0);
  const mutY = (akun, fn) => _tSum(r.entries.filter(e => !e.auto && e.akun === akun && e.jenis !== 'Bayar Pajak' && e.jenis !== 'Jurnal Umum' && e.jenis !== 'Jurnal Penyesuaian'), fn);

  const rows = [
    {
      akun: '2191-01', nama: 'PPN Keluaran (Mutasi Tahun)',
      glBalance: mutY('2191-01', e => e.k - e.d),
      taxSubledger: _tSum(sp, x => x.pk),
      note: 'Mutasi PPN keluaran transaksi tahun berjalan vs SPT Masa PPN'
    },
    {
      akun: '1423-01', nama: 'PPN Masukan (Mutasi Tahun)',
      glBalance: mutY('1423-01', e => e.d - e.k),
      taxSubledger: _tSum(typeof fakturMasukan === 'function' ? fakturMasukan(c, Y) : [], f => f.ppn),
      note: 'Mutasi PPN masukan transaksi tahun berjalan vs Faktur Masukan'
    },
    {
      akun: '2191-04..08', nama: 'Utang PPh Potput (Terutang Tahun)',
      glBalance: _tSum(['2191-04', '2191-05', '2191-06', '2191-07', '2191-08'], k => mutY(k, e => e.k - e.d)),
      taxSubledger: _tSum(bd, b => b.pph),
      note: 'Kredit akun utang PPh 21/22/23/4(2)/26 vs Bukti Potong Dibuat'
    },
    {
      akun: '1423-02,04,05', nama: 'Kredit Pajak PPh 21/22/23 (Mutasi Tahun)',
      glBalance: _tSum(['1423-02', '1423-04', '1423-05'], k => mutY(k, e => e.d - e.k)),
      taxSubledger: _tSum(bt.filter(b => !b.final), b => b.pph),
      note: 'Kredit PPh dipotong pihak lain vs Bukti Potong Diterima non-final'
    },
    {
      akun: '5399-02', nama: 'Beban PPh Final 4(2) / UMKM',
      glBalance: bal('5399-02'),
      taxSubledger: _tSum(bt.filter(b => b.final), b => b.pph) + _tSum(st.filter(s => s.jenis === 'PPh Final UMKM'), s => s.disetor),
      note: 'Beban pajak final di LR vs Bupot Final & Setoran UMKM'
    }
  ].map(x => {
    const diff = _tR(x.glBalance - x.taxSubledger);
    return { ...x, glBalance: _tR(x.glBalance), taxSubledger: _tR(x.taxSubledger), diff, ok: Math.abs(diff) <= tol };
  });
  return { ok: rows.every(x => x.ok), rows };
}
