/* Data contoh fiktif: Toko Sinar Jaya (dagang/umum), PT Contoh Pangan Industri (manufaktur), PT Contoh Jasa Mandiri (jasa).
   Angka diambil dari sheet Input workbook simulasi Excel, Desember 2026. */
'use strict';
function L(kat, barang, qty, harga, diskon) { return { kat, barang: barang || '', qty, harga, diskon: diskon || 0 }; }
const LAWAN_STD = [
  { nama: 'CV Maju Bersama', peran: 'Pelanggan', jenisId: 'TIN', id: '0123456789012346', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 30 },
  { nama: 'Dinas Pendidikan Kota', peran: 'Pelanggan', jenisId: 'TIN', id: '0011223344556677', pkp: 'Tidak', pemungut: 'Instansi Pemerintah', termin: 45 },
  { nama: 'Pembeli Umum', peran: 'Pelanggan', jenisId: 'NIK', id: '3201010101900001', pkp: 'Tidak', pemungut: 'Bukan Pemungut', termin: 0 },
  { nama: 'CV Mitra Konsultindo', peran: 'Pemasok', jenisId: 'TIN', id: '0456789012345678', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 30 },
  { nama: 'PT Gudang Makmur', peran: 'Pemasok', jenisId: 'TIN', id: '0765432109876543', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 30 },
  { nama: 'Kas Negara', peran: 'Lainnya', jenisId: 'Other ID', id: 'DJP', pkp: 'Tidak', pemungut: 'Bukan Pemungut', termin: 0 }
];
function T(id, jenis, tgl, no, lawan, o) { return Object.assign({ id, jenis, tgl, no, lawan, status: 'disetujui', by: 'Dewi Wulandari', at: tgl + 'T09:00' }, o); }
function makeSamples() {
  const toko = baseCompany({
    id: 'toko-sinar-jaya', nama: 'Toko Sinar Jaya', npwp: '0123456789012345', sektor: 'dagang', tahunMulai: 2026, param: { posisi: '2027-02-15', masaAwal: 12 },
    saldoAwal: { '1101-01': 10000000, '1101-02': 150000000, '1401-01': 48400000, '3102-01': -208400000 },
    barang: [
      { nama: 'Beras Premium 5 kg', tipe: 'A', kode: '100630', satuan: 'Karung', stokAwal: 200, nilaiAwal: 11600000 },
      { nama: 'Minyak Goreng 2 L', tipe: 'A', kode: '151190', satuan: 'Karton', stokAwal: 100, nilaiAwal: 19000000 },
      { nama: 'Gula Pasir 1 kg', tipe: 'A', kode: '170199', satuan: 'Pcs', stokAwal: 800, nilaiAwal: 11200000 },
      { nama: 'Tepung Terigu 1 kg', tipe: 'A', kode: '110100', satuan: 'Pcs', stokAwal: 600, nilaiAwal: 6600000 }],
    lawan: [...LAWAN_STD, { nama: 'PT Sumber Pangan Nusantara', peran: 'Pemasok', jenisId: 'TIN', id: '0987654321098765', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 14 },
      { nama: 'Karyawan Toko', peran: 'Pemasok', jenisId: 'NIK', id: '3201010101900003', pkp: 'Tidak', pemungut: 'Bukan Pemungut', termin: 0 }],
    trx: [
      T('t1', 'Pembelian Barang', '2026-12-02', 'PB-0456', 'PT Sumber Pangan Nusantara', { ppn: 'NL', lines: [L('Barang Dagangan', 'Beras Premium 5 kg', 100, 60000), L('Barang Dagangan', 'Gula Pasir 1 kg', 200, 14500)], bayar: 0, rek: '1101-02', po: 'PO-2026-0007', sj: 'SJ/SPN/4410' }),
      T('t2', 'Penjualan', '2026-12-03', 'INV-2026-0001', 'CV Maju Bersama', { ppn: 'NL', lines: [L('Penjualan Domestik', 'Beras Premium 5 kg', 40, 72000), L('Penjualan Domestik', 'Minyak Goreng 2 L', 10, 210000, 100000)], bayar: 3000000, rek: '1101-02', po: 'PO-MB-112', sj: 'SJ-2026-0001', memo: 'Kirim ke gudang Cikarang' }),
      T('t3', 'Biaya', '2026-12-03', 'MK/INV/2026/88', 'CV Mitra Konsultindo', { ppn: 'NL', lines: [L('Jasa Profesional', '', 1, 5000000)], pph: { jenis: 'PPh 23', tarif: 0.02 }, bayar: 5450000, rek: '1101-02', memo: 'Jasa penyusunan laporan keuangan' }),
      T('t4', 'Penjualan', '2026-12-04', 'INV-2026-0002', 'Pembeli Umum', { ppn: 'NLI', lines: [L('Penjualan Eceran (Konsumen Akhir)', 'Gula Pasir 1 kg', 50, 18648)], bayar: 932400, rek: '1101-01', memo: 'Harga termasuk PPN' }),
      T('t5', 'Terima Pelunasan Penjualan', '2026-12-05', 'TRF-051226-01', 'CV Maju Bersama', { kat: 'Pelunasan', refs: [{ no: 'INV-2026-0001', bayar: 1000000, potongan: 0 }], rek: '1101-02', memo: 'Ref: BCA-REF 8812004' }),
      T('t6', 'Penjualan', '2026-12-06', 'INV-2026-0003', 'CV Maju Bersama', { ppn: 'BEBAS', lines: [L('Penjualan Domestik', 'Gula Pasir 1 kg', 100, 15500)], bayar: 1550000, rek: '1101-01', sj: 'SJ-2026-0002', memo: 'Gula konsumsi, dibebaskan PPN' }),
      T('t7', 'Biaya', '2026-12-07', 'GJ-2026-12', 'Karyawan Toko', { ppn: 'NONE', lines: [L('Gaji & Upah', '', 1, 4000000)], bayar: 4000000, rek: '1101-01', memo: 'Gaji Desember 3 karyawan, di bawah PTKP' }),
      T('t8', 'Jurnal Umum', '2026-12-31', 'JU-PPN-12', '', { memo: 'Kompensasi PPN lebih bayar Desember', by: 'Rina Lestari', jurnal: [{ akun: '2191-01', d: 629200, k: 0 }, { akun: '1423-06', d: 899800, k: 0 }, { akun: '1423-01', d: 0, k: 1529000 }] }),
      T('t9', 'Bayar Pajak', '2027-01-20', 'BPN-2701-01', 'Kas Negara', { pajak: { jenis: 'PPh 23', masa: '2026-12', kap: '411124-104', billing: '726012345678901', ntpn: 'A1B2C3D4E5F6G7H8' }, lines: [L('Setor PPh yang Dipotong/Dipungut', '', 1, 100000)], bayar: 100000, rek: '1101-02', memo: 'Setor PPh 23 CV Mitra Konsultindo' })
    ],
    opname: { 2026: { tgl: '2026-12-31', rows: {}, disetujui: true } }
  });
  toko.pajak.nsfp = { 'INV-2026-0001': '04002600000012345', 'INV-2026-0002': '04002600000012346' };
  toko.pajak.fm = { t1: { nomor: '04002600000987001', kredit: true, masa: '2026-12' }, t3: { nomor: '04002600000455012', kredit: true, masa: '2026-12' } };
  toko.pajak.bupot = { t3: 'BPPU-2026-0001' };
  toko.pajak.lapor = { 'PPN-2026-12': { tgl: '2027-02-03', bpe: 'BPE-PPN-202612-0001' }, 'UNI-2026-12': { tgl: '2027-01-18', bpe: 'BPE-UNI-202612-0007' } };
  toko.pajak.kk = { '1-2026-12': { status: 'Dijelaskan', jenis: 'Dibebaskan', catatan: 'INV-2026-0003 gula pasir 100 × 15.500 untuk CV Maju Bersama dibebaskan PPN, sehingga tidak difakturkan.' } };
  toko.pajak.paraf = { 'L-1': { dibuat: 'Dewi · 15/02', review: 'Rina · 16/02' }, 'S-1': { dibuat: 'Dewi · 15/02', review: 'Rina · 16/02' } };
  toko.audit = [{ at: '2027-02-15T09:10', by: 'Konsultan', act: 'Pengujian dijalankan' }, { at: '2027-02-03T14:22', by: 'Dewi Wulandari', act: 'SPT Masa PPN Desember dilaporkan (BPE-PPN-202612-0001)' }, { at: '2027-01-20T10:05', by: 'Dewi Wulandari', act: 'Setor PPh 23 Desember Rp 100.000' }, { at: '2027-01-18T16:40', by: 'Dewi Wulandari', act: 'SPT Masa PPh Unifikasi Desember dilaporkan' }];

  const pabrik = baseCompany({
    id: 'pt-contoh-pangan', nama: 'PT Contoh Pangan Industri', npwp: '0234567890123457', sektor: 'manufaktur', tahunMulai: 2026, param: { posisi: '2027-02-15', masaAwal: 12 },
    saldoAwal: { '1101-01': 10000000, '1101-02': 150000000, '1402-01': 27500000, '1402-02': 4000000, '1404-01': 6050000, '3102-01': -197550000 },
    barang: [
      { nama: 'Tepung Terigu 25 kg', tipe: 'A', kode: '110100', satuan: 'Sak', stokAwal: 40, nilaiAwal: 7000000, kelas: 'bahan' },
      { nama: 'Gula Pasir 50 kg', tipe: 'A', kode: '170199', satuan: 'Karung', stokAwal: 20, nilaiAwal: 16000000, kelas: 'bahan' },
      { nama: 'Margarin 15 kg', tipe: 'A', kode: '151710', satuan: 'Karton', stokAwal: 10, nilaiAwal: 4500000, kelas: 'bahan' },
      { nama: 'Ragi & Pengembang 1 kg', tipe: 'A', kode: '210210', satuan: 'Pcs', stokAwal: 50, nilaiAwal: 2500000, kelas: 'penolong' },
      { nama: 'Plastik Kemasan Roti (pak 100)', tipe: 'A', kode: '392321', satuan: 'Pak', stokAwal: 100, nilaiAwal: 1500000, kelas: 'penolong' },
      { nama: 'Roti Tawar 400 g', tipe: 'A', kode: '190590', satuan: 'Pcs', stokAwal: 500, nilaiAwal: 4250000, kelas: 'jadi', std: 9000 },
      { nama: 'Roti Manis Coklat', tipe: 'A', kode: '190590', satuan: 'Pcs', stokAwal: 400, nilaiAwal: 1800000, kelas: 'jadi', std: 5000 },
      { nama: 'Remahan Roti (sisa produksi)', tipe: 'A', kode: '230990', satuan: 'Kg', stokAwal: 0, nilaiAwal: 0, kelas: 'jadi', std: 100 }],
    lawan: [...LAWAN_STD, { nama: 'PT Sumber Pangan Nusantara', peran: 'Pemasok', jenisId: 'TIN', id: '0987654321098765', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 14 },
      { nama: 'Karyawan Pabrik', peran: 'Pemasok', jenisId: 'NIK', id: '3201010101900003', pkp: 'Tidak', pemungut: 'Bukan Pemungut', termin: 0 },
      { nama: 'Bengkel Mesin Jaya Teknik', peran: 'Pemasok', jenisId: 'TIN', id: '0234567890123456', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 30 }],
    trx: [
      T('m1', 'Pembelian Barang', '2026-12-02', 'PB-0456', 'PT Sumber Pangan Nusantara', { ppn: 'NL', lines: [L('Bahan Baku', 'Tepung Terigu 25 kg', 60, 180000), L('Bahan Baku', 'Margarin 15 kg', 10, 460000)], bayar: 0, rek: '1101-02' }),
      T('m2', 'Penjualan', '2026-12-03', 'INV-2026-0001', 'CV Maju Bersama', { ppn: 'NL', lines: [L('Penjualan Domestik', 'Roti Tawar 400 g', 1200, 12000), L('Penjualan Domestik', 'Roti Manis Coklat', 800, 7000, 100000)], bayar: 0, rek: '1101-02', memo: 'Kirim ke gudang Cikarang' }),
      T('m3', 'Biaya', '2026-12-03', 'MK/INV/2026/88', 'CV Mitra Konsultindo', { ppn: 'NL', lines: [L('Jasa Profesional', '', 1, 5000000)], pph: { jenis: 'PPh 23', tarif: 0.02 }, bayar: 5450000, rek: '1101-02', memo: 'Jasa penyusunan laporan keuangan' }),
      T('m4', 'Penjualan', '2026-12-04', 'INV-2026-0002', 'Pembeli Umum', { ppn: 'NLI', lines: [L('Penjualan Eceran (Konsumen Akhir)', 'Roti Tawar 400 g', 50, 13320)], bayar: 666000, rek: '1101-01' }),
      T('m5', 'Pembelian Barang', '2026-12-04', 'GM-INV-7781', 'PT Gudang Makmur', { ppn: 'NL', lines: [L('Bahan Penolong', 'Plastik Kemasan Roti (pak 100)', 50, 15000)], bayar: 832500, rek: '1101-02', memo: 'Plastik kemasan' }),
      T('m6', 'Terima Pelunasan Penjualan', '2026-12-05', 'TRF-051226-01', 'CV Maju Bersama', { kat: 'Pelunasan', refs: [{ no: 'INV-2026-0001', bayar: 1000000, potongan: 0 }], rek: '1101-02' }),
      T('m7', 'Penjualan', '2026-12-06', 'INV-2026-0003', 'CV Maju Bersama', { ppn: 'NL', lines: [L('Penjualan Sisa Produksi (Scrap)', 'Remahan Roti (sisa produksi)', 150, 5000)], bayar: 832500, rek: '1101-01', memo: 'Sisa adonan untuk pakan ternak' }),
      T('m8', 'Biaya', '2026-12-07', 'GJ-2026-12', 'Karyawan Pabrik', { ppn: 'NONE', lines: [L('Upah Tenaga Kerja Langsung (Produksi)', '', 1, 12000000)], bayar: 12000000, rek: '1101-02', memo: 'Upah operator produksi Desember' }),
      T('m9', 'Biaya', '2026-12-07', 'GJ-2026-12A', 'Karyawan Pabrik', { ppn: 'NONE', lines: [L('Gaji & Upah', '', 1, 4000000)], bayar: 4000000, rek: '1101-02', memo: 'Gaji staf administrasi Desember' }),
      T('m10', 'Produksi', '2026-12-08', 'PRD-2026-12-01', '', { memo: 'Batch Desember', lines: [
        { arah: 'pakai', barang: 'Tepung Terigu 25 kg', qty: 50 }, { arah: 'pakai', barang: 'Gula Pasir 50 kg', qty: 6 }, { arah: 'pakai', barang: 'Margarin 15 kg', qty: 8 },
        { arah: 'pakai', barang: 'Ragi & Pengembang 1 kg', qty: 30 }, { arah: 'pakai', barang: 'Plastik Kemasan Roti (pak 100)', qty: 60 },
        { arah: 'hasil', barang: 'Roti Tawar 400 g', qty: 3000 }, { arah: 'hasil', barang: 'Roti Manis Coklat', qty: 2500 }, { arah: 'hasil', barang: 'Remahan Roti (sisa produksi)', qty: 150 }] }),
      T('m11', 'Biaya', '2026-12-09', 'BMJ/INV/1207', 'Bengkel Mesin Jaya Teknik', { ppn: 'NL', lines: [L('Pemeliharaan & Perbaikan Mesin', '', 1, 1500000)], pph: { jenis: 'PPh 23', tarif: 0.02 }, bayar: 1635000, rek: '1101-02', memo: 'Servis mesin mixer & oven' })
    ],
    opname: { 2026: { tgl: '2026-12-31', rows: {}, wip: 2300000, disetujui: true } }
  });
  const jasa = baseCompany({
    id: 'pt-contoh-jasa', nama: 'PT Contoh Jasa Mandiri', npwp: '0345678901234568', sektor: 'jasa', tahunMulai: 2026, param: { posisi: '2027-02-15', masaAwal: 12 },
    saldoAwal: { '1101-01': 10000000, '1101-02': 150000000, '1401-01': 14500000, '3102-01': -174500000 },
    barang: [
      { nama: 'Jasa Konsultasi Sistem Informasi', tipe: 'B', kode: '000000', satuan: 'Jam' },
      { nama: 'Jasa Pemeliharaan Jaringan (bulanan)', tipe: 'B', kode: '000000', satuan: 'Bulan' },
      { nama: 'Jasa Instalasi Perangkat', tipe: 'B', kode: '000000', satuan: 'Paket' },
      { nama: 'Kabel & Konektor Jaringan', tipe: 'A', kode: '854442', satuan: 'Roll', stokAwal: 20, nilaiAwal: 6000000 },
      { nama: 'Perangkat Router', tipe: 'A', kode: '851762', satuan: 'Unit', stokAwal: 10, nilaiAwal: 8500000 }],
    lawan: [...LAWAN_STD, { nama: 'PT Sumber Teknik Nusantara', peran: 'Pemasok', jenisId: 'TIN', id: '0987654321098765', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 14 },
      { nama: 'Karyawan Teknisi', peran: 'Pemasok', jenisId: 'NIK', id: '3201010101900003', pkp: 'Tidak', pemungut: 'Bukan Pemungut', termin: 0 },
      { nama: 'CV Teknisi Andalan', peran: 'Pemasok', jenisId: 'TIN', id: '0234567890123456', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 30 }],
    trx: [
      T('j1', 'Pembelian Barang', '2026-12-02', 'PB-0456', 'PT Sumber Teknik Nusantara', { ppn: 'NL', lines: [L('Bahan & Perlengkapan Jasa', 'Kabel & Konektor Jaringan', 10, 300000), L('Bahan & Perlengkapan Jasa', 'Perangkat Router', 5, 850000)], bayar: 0, rek: '1101-02' }),
      T('j2', 'Penjualan', '2026-12-03', 'INV-2026-0001', 'CV Maju Bersama', { ppn: 'NL', lines: [L('Penjualan Domestik', 'Jasa Konsultasi Sistem Informasi', 40, 750000), L('Penjualan Domestik', 'Jasa Instalasi Perangkat', 1, 5000000, 100000)], bayar: 0, rek: '1101-02', memo: 'Konsultasi implementasi ERP' }),
      T('j3', 'Biaya', '2026-12-03', 'MK/INV/2026/88', 'CV Mitra Konsultindo', { ppn: 'NL', lines: [L('Jasa Profesional', '', 1, 5000000)], pph: { jenis: 'PPh 23', tarif: 0.02 }, bayar: 5450000, rek: '1101-02', memo: 'Jasa penyusunan laporan keuangan' }),
      T('j4', 'Penjualan', '2026-12-04', 'INV-2026-0002', 'Pembeli Umum', { ppn: 'NLI', lines: [L('Penjualan Eceran (Konsumen Akhir)', 'Jasa Pemeliharaan Jaringan (bulanan)', 1, 1665000)], bayar: 1665000, rek: '1101-01' }),
      T('j5', 'Terima Pelunasan Penjualan', '2026-12-05', 'TRF-051226-01', 'CV Maju Bersama', { kat: 'Pelunasan', refs: [{ no: 'INV-2026-0001', bayar: 1000000, potongan: 0 }], rek: '1101-02' }),
      T('j6', 'Penjualan', '2026-12-06', 'INV-2026-0003', 'CV Maju Bersama', { ppn: 'NL', lines: [L('Penjualan Domestik', 'Perangkat Router', 2, 1200000)], bayar: 2664000, rek: '1101-01', memo: 'Router untuk proyek pelanggan' }),
      T('j7', 'Biaya', '2026-12-07', 'GJ-2026-12', 'Karyawan Teknisi', { ppn: 'NONE', lines: [L('Upah Tenaga Pelaksana Jasa', '', 1, 4000000)], bayar: 4000000, rek: '1101-02', memo: 'Upah teknisi Desember (di bawah PTKP)' }),
      T('j8', 'Biaya', '2026-12-09', 'CTA/INV/1207', 'CV Teknisi Andalan', { ppn: 'NL', lines: [L('Jasa Subkontraktor/Tenaga Ahli', '', 1, 3000000)], pph: { jenis: 'PPh 23', tarif: 0.02 }, bayar: 3270000, rek: '1101-02', memo: 'Subkon pemasangan jaringan' })
    ],
    opname: { 2026: { tgl: '2026-12-31', rows: {}, disetujui: true } }
  });
  return [toko, pabrik, jasa];
}
