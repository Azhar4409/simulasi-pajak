'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { baca } = require('../web/coa-klien.js');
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
