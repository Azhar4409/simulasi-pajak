'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { baca, rekeningBank, indonesia } = require('../web/coa-klien.js');
const ringkas = rows => baca(rows).akun.map(a => [a.kode, a.nama]);

test('kolom dikenali dari judulnya, walau ada kop laporan di atasnya dan urutannya berbeda', () => {
  assert.deepEqual(ringkas([['PT Contoh'], ['Daftar Akun'], [], ['Tipe Akun', 'Nama Akun', 'Kode Akun', 'Saldo'], ['Kas/Bank', 'Kas  Besar ', '110-01', 5], ['Kas/Bank', 'Bank BCA', '111-02', 0]]),
    [['110-01', 'Kas Besar'], ['111-02', 'Bank BCA']]);
  assert.deepEqual(ringkas([['No. Perkiraan', 'Nama Perkiraan'], [1101, 'Kas'], [1102, 'Bank']]), [['1101', 'Kas'], ['1102', 'Bank']]);
  assert.deepEqual(ringkas([['Account No.', 'Account Name'], ['1-1000', 'Cash']]), [['1-1000', 'Cash']]);
});
test('file tanpa judul dan file dengan kode dan nama dalam satu kolom', () => {
  assert.deepEqual(ringkas([['110-01', 'Kas'], ['111-02', 'Bank BCA']]), [['110-01', 'Kas'], ['111-02', 'Bank BCA']]);
  assert.deepEqual(ringkas([['110-01 Kas Besar'], ['111-02 - Bank BCA']]), [['110-01', 'Kas Besar'], ['111-02', 'Bank BCA']]);
});
test('akun induk ditandai dari kolom tipe atau dari kode turunannya', () => {
  const induk = rows => baca(rows).akun.filter(a => a.induk).map(a => a.kode);
  assert.deepEqual(induk([['Kode', 'Nama', 'Tipe'], ['1000', 'Aset', 'Header'], ['1101', 'Kas', 'Detail']]), ['1000']);
  assert.deepEqual(induk([['Kode', 'Nama'], ['1.1', 'Kas dan Bank'], ['1.1.01', 'Kas'], ['1.10', 'Piutang']]), ['1.1']);
});
test('kode dobel, baris tidak lengkap, dan file yang bukan daftar akun', () => {
  const h = baca([['Kode', 'Nama'], ['110', 'Kas'], ['110', 'KAS'], ['111', 'Bank'], ['111', 'Giro'], ['', 'Total'], ['112', '']]);
  assert.deepEqual([h.akun.length, h.dobel, h.lewat], [2, ['111'], 2]);
  assert.deepEqual(baca([['Halo'], ['apa kabar']]).akun, []);
  assert.deepEqual(baca([]).akun, []);
});
test('judul kelompok bernomor bulat dilewati; akun biasa yang mirip hanya ditandai', () => {
  const L = baca([['Kode', 'Nama'], [1000, 'Assets'], [1100, 'Current Asset'], [1101, 'Kas Kecil'], [1102, 'BRI'], [4000, 'Pendapatan'], [4100, 'Penjualan Grosir'], [4101, 'Retur'], [4102, 'Potongan'], [6000, 'Beban Operasional'], [7000, 'Beban Lain-lain'], [7001, 'Denda']]).akun;
  assert.deepEqual(L.filter(a => a.induk).map(a => a.kode), ['1000', '1100', '4000', '7000'], '6000 tidak punya turunan, jadi dianggap akun biasa');
  assert.deepEqual(L.filter(a => a.ragu).map(a => a.kode), ['4100']);
});
test('rekening bank dikenali, utang dan biaya bank tidak', () => {
  for (const n of ['BRI 060101001159305 (IDR)', 'OCBC NISP (IDR) 1508-0000-3405', 'Bank Mandiri', 'CIMB Niaga USD']) assert.equal(rekeningBank('1104', n), true, n);
  for (const [k, n] of [['1101', 'Kas Kecil'], ['1105', 'Piutang Bank BRI'], ['2101', 'Bank BRI'], ['6101', 'Biaya Adm Bank'], ['1106', 'Utang Bank'], ['1107', 'Bunga Bank'], ['1108', 'Britania']]) assert.equal(rekeningBank(k, n), false, n);
});
test('istilah Inggris diterjemahkan, nama Indonesia tidak berubah', () => {
  assert.deepEqual(['Accounts Receivable', 'Inventory', 'Salaries Expense', 'Gaji Karyawan'].map(indonesia), ['piutang usaha', 'persediaan', 'gaji beban', 'Gaji Karyawan']);
});
