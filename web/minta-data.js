/* Daftar permintaan data untuk klien: isi Excel per jenis klien. Layarnya di tools/addon-input.js. */
((root, make) => { if (typeof module === 'object' && module.exports) module.exports = make(); else root.MintaData = make(); })(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const JENIS = [
    { k: 'A', n: 'Jurnal atau buku besar', untuk: 'Klien sudah punya pembukuan sendiri, misalnya dari Accurate, Jurnal, Zahir, atau Excel.' },
    { k: 'B', n: 'Rekap atau laporan', untuk: 'Klien punya rekap bulanan atau laporan keuangan, tetapi tidak punya jurnal.' },
    { k: 'C', n: 'Rekening koran dan daftar transaksi', untuk: 'Klien belum punya pembukuan.' }];
  const WAJIB = 'Wajib', ADA = 'Bila ada';
  /* [data, periode, sifat, keterangan]; {Y} tahun buku, {L} tahun sebelumnya */
  const KHUSUS = {
    A: [['Jurnal umum atau buku besar', 'Januari-Desember {Y}', WAJIB, 'Satu baris per akun. Jumlah debit dan kredit tiap nomor bukti harus sama. Contoh di sheet Jurnal'],
      ['Daftar akun', 'Tahun {Y}', WAJIB, 'Kode dan nama semua akun. Satu kode untuk satu nama. Contoh di sheet Daftar akun'],
      ['Saldo awal per akun', '1 Januari {Y}', WAJIB, 'Total debit dan kredit harus sama. Contoh di sheet Saldo awal'],
      ['Neraca saldo atau laporan keuangan', '31 Desember {Y}', WAJIB, 'Untuk mencocokkan hasil setelah jurnal dimasukkan'],
      ['Jurnal penyesuaian', '31 Desember {Y}', WAJIB, 'Penyusutan, sewa terpakai, persediaan akhir. Jangan hanya diubah di laporan']],
    B: [['Rekap pendapatan dan biaya per bulan', 'Januari-Desember {Y}', WAJIB, 'Satu baris per akun, satu kolom per bulan. Contoh di sheet Rekap bulanan'],
      ['Saldo awal dan saldo akhir', '1 Januari dan 31 Desember {Y}', WAJIB, 'Kas, bank, piutang, persediaan, aset, utang, modal. Contoh di sheet Saldo awal akhir'],
      ['Laba rugi dan neraca', 'Tahun {Y}', WAJIB, 'Kirim satu versi yang dianggap benar. Kalau ada beberapa versi, jelaskan bedanya']],
    C: [['Daftar penjualan', 'Januari-Desember {Y}', WAJIB, 'Contoh di sheet Penjualan'],
      ['Daftar pembelian dan biaya', 'Januari-Desember {Y}', WAJIB, 'Contoh di sheet Pembelian dan biaya'],
      ['Buku kas', 'Januari-Desember {Y}', WAJIB, 'Uang tunai masuk dan keluar yang tidak lewat bank'],
      ['Daftar piutang dan utang', '1 Januari dan 31 Desember {Y}', WAJIB, 'Per nota. Contoh di sheet Piutang dan utang']] };
  const UMUM = [['Rekening koran semua rekening usaha', 'Januari-Desember {Y}', WAJIB, 'Excel atau CSV dari internet banking. Termasuk rekening pribadi yang dipakai untuk usaha'],
    ['Stok barang', '31 Desember {L} dan 31 Desember {Y}', WAJIB, 'Jumlah dan nilai tiap barang. Isi nihil kalau tidak ada stok'],
    ['Daftar aset tetap', 'Sampai 31 Desember {Y}', WAJIB, 'Nama, tanggal beli, harga beli, dan nama pemilik di dokumen. Contoh di sheet Aset tetap'],
    ['Daftar pinjaman dan cicilan', 'Tahun {Y}', ADA, 'Atas nama siapa, sisa pinjaman, serta bagian pokok dan bunganya'],
    ['Transaksi dengan pemilik', 'Tahun {Y}', ADA, 'Setoran modal, pengambilan uang, dan biaya pribadi. Pisahkan dari biaya usaha'],
    ['Rekap gaji, THR, dan bonus', 'Januari-Desember {Y}', WAJIB, 'Per karyawan per bulan, termasuk bonus dan amplop'],
    ['Daftar penerima jamuan dan promosi', 'Tahun {Y}', ADA, 'Tanpa daftar ini biayanya tidak boleh mengurangi pajak. Contoh di sheet Daftar nominatif'],
    ['Faktur pajak keluaran dan masukan', 'Januari-Desember {Y}', ADA, 'Hanya untuk perusahaan PKP. Unduhan dari Coretax'],
    ['Bukti potong dan bukti setor pajak', 'Tahun {Y}', ADA, 'PPh 22, PPh 23, angsuran PPh 25, dan pajak lain'],
    ['SPT Tahunan dan laporan keuangan tahun lalu', 'Tahun {L}', WAJIB, 'Termasuk pembetulannya'],
    ['Akta dan NPWP', 'Terbaru', WAJIB, 'Cukup sekali, kecuali ada perubahan']];
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const CONTOH = {
    Jurnal: [['Tanggal', 'No Bukti', 'Kode Akun', 'Nama Akun', 'Keterangan', 'Debit', 'Kredit', 'Partner'], ['05/01/{Y}', 'BKM-001', '1101', 'Kas', 'Contoh: penjualan tunai', 1000000, '', 'Toko Contoh'], ['05/01/{Y}', 'BKM-001', '4101', 'Penjualan', 'Contoh: penjualan tunai', '', 1000000, 'Toko Contoh']],
    'Daftar akun': [['Kode Akun', 'Nama Akun'], ['1101', 'Contoh: Kas'], ['4101', 'Contoh: Penjualan']],
    'Saldo awal': [['Kode Akun', 'Nama Akun', 'Debit', 'Kredit'], ['1101', 'Contoh: Kas', 5000000, ''], ['3101', 'Contoh: Modal', '', 5000000]],
    'Rekap bulanan': [['Nama Akun', 'Jenis (Pendapatan/Biaya)', ...BLN], ['Contoh: Penjualan', 'Pendapatan', ...BLN.map(() => 1000000)], ['Contoh: Gaji karyawan', 'Biaya', ...BLN.map(() => 400000)]],
    'Saldo awal akhir': [['Nama Akun', 'Saldo 1 Januari {Y}', 'Saldo 31 Desember {Y}', 'Keterangan'], ['Contoh: Bank BCA', 5000000, 7000000, 'Sama dengan rekening koran']],
    Penjualan: [['Tanggal', 'No Nota', 'Nama Pelanggan', 'Barang atau Jasa', 'Jumlah', 'Harga sebelum PPN', 'PPN', 'Total', 'Tanggal Dibayar', 'Dibayar ke (kas/bank)'], ['05/01/{Y}', 'INV-001', 'Contoh: Toko Maju', 'Meja', 2, 500000, 0, 1000000, '10/01/{Y}', 'Bank BCA']],
    'Pembelian dan biaya': [['Tanggal', 'No Nota', 'Nama Pemasok', 'Jenis (barang/bahan/biaya/aset)', 'Uraian', 'Harga sebelum PPN', 'PPN', 'Total', 'Tanggal Dibayar', 'Dibayar dari (kas/bank)'], ['06/01/{Y}', 'F-123', 'Contoh: PT Kayu', 'bahan', 'Kayu', 600000, 0, 600000, '06/01/{Y}', 'Kas']],
    'Piutang dan utang': [['Piutang atau Utang', 'Nama', 'No Nota', 'Tanggal Nota', 'Sisa 1 Januari {Y}', 'Sisa 31 Desember {Y}'], ['Piutang', 'Contoh: Toko Maju', 'INV-090', '20/12/{L}', 1500000, 0]],
    'Aset tetap': [['Nama Aset', 'Tanggal Beli', 'Harga Beli', 'Atas Nama', 'Masih Dipakai (ya/tidak)'], ['Contoh: Mobil box', '15/03/{Y}', 150000000, 'Perusahaan', 'ya']],
    'Daftar nominatif': [['Tanggal', 'Tempat', 'Bentuk', 'Nilai', 'Nama Penerima', 'Jabatan', 'Nama Perusahaan', 'Jenis Usaha'], ['10/01/{Y}', 'Contoh: RM Sederhana', 'Makan siang', 250000, 'Budi', 'Manajer', 'PT Contoh', 'Dagang']] };
  const SHEET = { A: ['Jurnal', 'Daftar akun', 'Saldo awal'], B: ['Rekap bulanan', 'Saldo awal akhir'], C: ['Penjualan', 'Pembelian dan biaya', 'Piutang dan utang'] };
  /* isi Excel: [{nama, baris, lebar}] */
  function susun(k, tahun, usaha) {
    const j = JENIS.find(x => x.k === k); if (!j) throw new Error('Jenis data tidak dikenal.');
    const isi = v => typeof v === 'string' ? v.replace(/\{Y\}/g, tahun).replace(/\{L\}/g, tahun - 1) : v;
    const data = [...KHUSUS[k], ...UMUM].map((r, i) => [i + 1, ...r.map(isi), '', '']);
    const daftar = [['Permintaan data ' + (usaha || '')], [`Tahun buku ${tahun}, jenis data: ${j.n}`], [], ['No', 'Data yang diminta', 'Periode', 'Sifat', 'Keterangan', 'Sudah dikirim (ya/belum)', 'Catatan klien'], ...data, [],
      ['Petunjuk'], ['1. Kirim dalam bentuk Excel atau CSV. Foto dan PDF hanya untuk bukti.'], ['2. Sheet lain di file ini berisi contoh susunan kolom. Hapus baris contohnya sebelum diisi.'], ['3. Kalau data Anda sudah ada dengan susunan sendiri, kirim apa adanya. Tidak perlu disalin ke contoh.'], ['4. Tulis tanggal sebagai hari/bulan/tahun dan nilai sebagai angka tanpa "Rp".']];
    return [{ nama: 'Daftar permintaan', baris: daftar, lebar: [5, 42, 34, 10, 80, 24, 30] },
      ...[...SHEET[k], 'Aset tetap', 'Daftar nominatif'].map(n => { const b = CONTOH[n].map(r => r.map(isi)); return { nama: n, baris: b, lebar: b[0].map(h => Math.max(12, Math.min(34, String(h).length + 4))) }; })];
  }
  const namaFile = (k, tahun, usaha) => `Permintaan data ${String(usaha || '').replace(/[^\w.-]+/g, ' ').trim()} ${tahun} (${k}).xlsx`.replace(/ {2,}/g, ' ');
  return Object.freeze({ JENIS, susun, namaFile });
});
