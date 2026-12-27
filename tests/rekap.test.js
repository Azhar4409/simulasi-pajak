'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const RK = require('../web/rekap.js');
const { susun: minta } = require('../web/minta-data.js');
const BL = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const o = (x = {}) => ({ tahun: 2024, tgl: m => `2024-${String(m).padStart(2, '0')}-28`, akhir: '2024-12-31', saldo: null, ...x });
const jumlah = D => D.jurnal.map(j => j.jl.reduce((s, l) => s + l[1] - l[2], 0));
const saldo = (D, a) => D.jurnal.flatMap(j => j.jl).filter(l => l[0] === a).reduce((s, l) => s + l[1] - l[2], 0);

test('angka gaya Indonesia dan Inggris', () => {
  for (const [t, n] of [['1.250.000', 1250000], ['1.250.000,50', 1250000.5], ['1,250,000.50', 1250000.5], ['Rp 2.000', 2000], ['(500.000)', -500000], ['-500', -500], ['500-', -500], ['-', 0], ['12,5', 12.5], ['Kas', null], ['', null], ['01/02/2024', null]]) assert.equal(RK.angka(t), n, t);
});
test('nama bulan dikenali, kata lain tidak', () => {
  assert.deepEqual(['Januari', 'Feb 2024', 'Agt', 'Mei-24', 'Des', 'Maret'].map(RK.bulan), [0, 1, 7, 4, 11, 2]);
  assert.equal(RK.bulan(new Date(Date.UTC(2024, 2, 1))), 2);
  for (const s of ['Mesin', 'Kas', 'Total', 'Keterangan', '']) if (s !== 'Mesin') assert.equal(RK.bulan(s), -1, s);
});
test('rekap bulanan: judul kelompok dipakai, baris jumlah dan laba dilewati', () => {
  const s = RK.bacaSheet('LR', [['CV Contoh'], ['Uraian', ...BL.slice(0, 3), 'Total'], ['Pendapatan'], ['Penjualan', 100, 200, 300, 600], ['Total Pendapatan', 100, 200, 300, 600], ['Biaya Operasional'], ['Gaji', '10', '20', '30', '61'], ['Listrik', 0, 0, 0, 0], ['Laba Bersih', 90, 180, 270, 540], ['Laba (Rugi) Usaha', 1, 1, 1, 3]]);
  assert.equal(s.jenis, 'bulanan'); assert.equal(s.beda, 1);
  assert.deepEqual(s.baris.map(b => [b.nama, b.kel, b.m.slice(0, 3)]), [['Penjualan', '4', [100, 200, 300]], ['Gaji', '5', [10, 20, 30]]]);
});
test('rekap tanpa judul kolom nama, dan sheet yang bukan rekap', () => {
  assert.deepEqual(RK.bacaSheet('x', [['', 'Januari', 'Februari'], ['Penjualan', 5, 6]]).baris.map(b => b.nama), ['Penjualan']);
  assert.equal(RK.bacaSheet('x', [['Nama Aset', 'Tanggal Beli', 'Harga Beli'], ['Mobil', '1/1/2024', 5]]), null);
  assert.equal(RK.bacaSheet('x', []), null);
});
test('template permintaan data B terbaca, dan contohnya tidak ikut', () => {
  const T = Object.fromEntries(minta('B', 2024, '').map(s => [s.nama, s.baris]));
  assert.equal(RK.bacaSheet('Rekap bulanan', T['Rekap bulanan']), null, 'hanya berisi contoh');
  const b = RK.bacaSheet('Rekap bulanan', [...T['Rekap bulanan'], ['Penjualan', 'Pendapatan', ...BL.map(() => 10)]]);
  assert.deepEqual([b.jenis, b.baris.length, b.baris[0].kel], ['bulanan', 1, '4']);
  const n = RK.bacaSheet('Saldo awal akhir', [...T['Saldo awal akhir'], ['Bank BCA', 5, 7, '']]);
  assert.deepEqual([n.jenis, n.baris[0].awal, n.baris[0].akhir, n.baris[0].kel], ['saldo', 5, 7, '1']);
  for (const x of ['Daftar permintaan', 'Aset tetap', 'Daftar nominatif']) assert.equal(RK.bacaSheet(x, T[x]), null, x);
});
test('sheet yang isinya bisa dobel tidak dipilih sejak awal', () => {
  const s = (nama, jenis) => ({ nama, jenis, isi: /laba/i.test(nama) ? 'lr' : /neraca/i.test(nama) ? 'neraca' : '', baris: [] });
  assert.deepEqual([...RK.pilihAwal([s('LR Bulanan', 'bulanan'), s('Laba Rugi', 'nilai'), s('Neraca', 'nilai')])], ['LR Bulanan', 'Neraca']);
  assert.deepEqual([...RK.pilihAwal([s('Laba Rugi', 'nilai'), s('Neraca', 'nilai'), s('Lain', 'nilai')])], ['Laba Rugi', 'Neraca']);
  assert.deepEqual([...RK.pilihAwal([s('Sheet1', 'nilai'), s('Sheet2', 'nilai')])], ['Sheet1']);
});
const LENGKAP = [{ kode: '1', nama: 'Kas', a: '1101-01', awal: 1000, akhir: 1550 }, { kode: '2', nama: 'Akum. penyusutan', a: '1530-01', awal: -100, akhir: -150 }, { kode: '3', nama: 'Modal', a: '3102-01', awal: 900, akhir: 900 },
  { kode: '4', nama: 'Penjualan', a: '4002-01', m: [600, 400, ...Array(10).fill(0)] }, { kode: '5', nama: 'Gaji', a: '5311-01', m: [250, 250, ...Array(10).fill(0)] }];
test('laba rugi dan neraca yang cocok berakhir tanpa selisih', () => {
  const D = RK.susun(LENGKAP, o());
  assert.deepEqual([D.pendapatan, D.biaya, D.laba, D.selisihAwal, D.selisih], [1000, 500, 500, 0, 0]);
  assert.ok(jumlah(D).every(x => x === 0)); assert.equal(saldo(D, RK.SELISIH), 0);
  assert.deepEqual([saldo(D, '1101-01'), saldo(D, '1530-01'), saldo(D, '3102-01')], [1550, -150, -900]);
});
test('rekap yang hanya laba rugi menyisakan selisih sebesar laba', () => {
  const D = RK.susun(LENGKAP.slice(3), o());
  assert.equal(D.selisih, 500); assert.equal(saldo(D, RK.SELISIH), 500); assert.ok(!D.adaNeraca && jumlah(D).every(x => x === 0));
});
test('saldo awal di aplikasi didahulukan dan saldo akhir tetap sama dengan rekap', () => {
  const S = { '1101-01': 1000, '1530-01': -100, '3102-01': -900 }, D = RK.susun(LENGKAP, o({ saldo: a => S[a] || 0 }));
  assert.ok(!D.jurnal.some(j => j.no === 'REKAP-AWAL')); assert.equal(D.selisih, 0);
  assert.equal(S['1101-01'] + saldo(D, '1101-01'), 1550);
});
test('akun pengurang benar walau ditulis positif atau negatif', () => {
  for (const x of [100, -100]) {
    assert.equal(RK.nilai({ a: '1530-01' }, x), -100); assert.equal(RK.nilai({ a: '4012-01' }, x), 100);
    assert.equal(RK.nilai({ a: '5009-01' }, x), -100); assert.equal(RK.nilai({ a: '3298-01' }, x), 100);
  }
  assert.equal(RK.nilai({ a: '3200-01' }, -50), 50, 'rugi ditahan'); assert.equal(RK.nilai({ a: '2102-01', dk: true }, -50), -50);
});
test('kode dibuat untuk akun tanpa kode dan tetap sama saat diunggah ulang', () => {
  const L = [{ nama: 'Kas', a: '1101-01' }, { nama: 'Gaji', a: '5311-01' }, { nama: 'Listrik', a: '5322-01', kode: '' }, { nama: 'Modal', kode: '310', a: '3102-01' }];
  const K = RK.beriKode(L, { 5001: { n: 'Lama' } });
  assert.deepEqual(K.map(b => b.kode), ['1001', '5002', '5003', '310']);
  const coa = Object.fromEntries(K.map(b => [b.kode, { n: b.nama }]));
  assert.deepEqual(RK.beriKode(L.slice().reverse(), coa).map(b => b.kode).sort(), ['1001', '310', '5002', '5003']);
});
test('daftar yang perlu dibenahi', () => {
  const P = RK.periksa([{ nama: 'Biaya Lain-lain', a: '5399-03', n: 50 }, { nama: 'Entertainment', a: '5321-01', n: 10 }, { nama: 'Ongkos borongan', a: '5311-01', n: 900 }, { nama: 'Piutang Pemegang Saham', a: '1125-01', n: 5 }, { nama: 'Listrik', a: '5322-01', n: 5 }]);
  assert.deepEqual(P.map(x => x.nama), ['Ongkos borongan', 'Biaya Lain-lain', 'Entertainment', 'Piutang Pemegang Saham']);
});
test('laporan tanpa judul kolom: subtotal dilewati, neraca dua sisi terbaca', () => {
  const lr = RK.bacaSheet('LR', [['LAPORAN LABA RUGI'], ['', 'Pendapatan Usaha', '', 1000, '', 1000, 'Pusat'], ['', 'Potongan Penjualan', '', -50, '', -50, 'Pusat'], ['', 'Pendapatan Bersih', '', 950, '', 950], ['', 'HPP'], ['', '', 'Pembelian Barang', 300], ['', '', 'HPP Barang', 300], ['', 'Biaya Umum'], ['', '', 'Gaji', 200], ['', 'Pendapatan Diluar Usaha'], ['', '', 'Beban Administrasi Bank', 10], ['', 'Total Laba', '', 440], ['', 'Laba Setelah Pajak', '', 400]]);
  assert.deepEqual(lr.baris.map(b => [b.nama, b.kel, b.akhir]), [['Pendapatan Usaha', '4', 1000], ['Potongan Penjualan', '4', -50], ['Pembelian Barang', '5', 300], ['Gaji', '5', 200], ['Beban Administrasi Bank', '5', 10]]);
  assert.deepEqual([lr.laba, lr.isi, lr.baris.some(b => b.banyak)], [440, 'lr', false]);
  const n = RK.bacaSheet('Neraca', [['Aktiva', '', 'Pasiva'], ['Aktiva Lancar', 900, 'Hutang', 300], ['Kas', 500, 'Hutang Dagang', 200], ['Piutang', 400, 'Hutang Bank', 100], ['Aktiva Tetap', 100, 'Ekuitas', 700], ['Mobil', 150, 'Modal', 260], ['Akum. Penyusutan', -50, 'Laba Tahun Ini', 440], ['Total Aktiva', 1000, 'Total Pasiva', 1000]]);
  assert.deepEqual(n.baris.map(b => [b.nama, b.kel, b.akhir]), [['Kas', '1', 500], ['Piutang', '1', 400], ['Mobil', '1', 150], ['Akum. Penyusutan', '1', -50], ['Hutang Dagang', '2', 200], ['Hutang Bank', '2', 100], ['Modal', '3', 260]]);
  assert.equal(n.laba, 440);
});
test('jurnal, neraca lajur, dan mutasi kas tidak dianggap rekap laba rugi', () => {
  assert.equal(RK.bacaSheet('Jurnal', [['Tanggal', 'Nama Akun', 'Debit', 'Kredit'], ['1/1/2024', 'Kas', 5, 0]]), null);
  assert.equal(RK.bacaSheet('Lajur', [['Nama Akun', 'Debit', 'Kredit', 'Debit', 'Kredit'], ['Kas', 5, 0, 6, 0]]), null);
  const k = RK.bacaSheet('Kas', [['Uraian', 'Jan', 'Feb'], ['Saldo awal', 5, 6], ['Gaji', 1, 1]]); assert.ok(k.kas);
  assert.deepEqual([...RK.pilihAwal([k, { nama: 'LABA RUGI', jenis: 'nilai', isi: 'lr', baris: [] }])], ['LABA RUGI']);
});
test('prive yang ditulis positif dan ikut dijumlah tidak menimbulkan selisih', () => {
  const L = p => [{ nama: 'Kas', a: '1101-01', akhir: 1000 + p }, { nama: 'Modal', a: '3102-01', akhir: 1000 }, { nama: 'Prive', a: '3298-01', akhir: 50 }];
  assert.equal(RK.susun(L(50), o()).selisih, 0); assert.equal(RK.susun(L(-50), o()).selisih, 0);
});
test('catatan di kanan neraca dua sisi tidak masuk ke akun yang kosong', () => {
  const s = RK.bacaSheet('Neraca', [['', 'Aktiva', '', '', 'Pasiva'], ['', 'Kas', 100, '', 'Hutang Dagang', '', 40], ['', 'Bank', 200, '', 'Hutang Pajak', '', '', '', '', '', '', 435], ['', 'Piutang Dagang', 50, '', 'Modal', '', 300], ['', 'Persediaan', 10, '', 'Laba Ditahan', '', 20]]);
  assert.ok(!s.baris.some(b => b.nama === 'Hutang Pajak')); assert.equal(s.baris.length, 7);
});
test('laba rugi dolar memakai kolom konversi, dan laba di file ikut terbaca', () => {
  const s = RK.bacaSheet('LABA RUGI', [['LAPORAN LABA RUGI'], ['', '', 'Jumlah', 'Kurs', 'Konversi'], ['SETORAN BUYER', '', 10, 15000, 150000], ['Biaya Operasional :'], ['Gaji', '', 40000], ['Listrik', '', 5000], ['Sewa', '', 5000], ['', '', '', '', 'LABA/RUGI USAHA', 100000]]);
  assert.deepEqual(s.baris.map(b => [b.kel, b.nama, b.akhir, !!b.banyak]), [['4', 'SETORAN BUYER', 150000, false], ['5', 'Gaji', 40000, false], ['5', 'Listrik', 5000, false], ['5', 'Sewa', 5000, false]]); assert.equal(s.laba, 100000);
});
