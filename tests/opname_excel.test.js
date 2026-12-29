'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const O = require('../web/opname.js');
const B = [{ n: 'Meja', kode: 'M-01', sat: 'Unit' }, { n: 'Kursi Lipat', sat: 'Unit' }, { n: 'Cat', kode: 'C-1', sat: 'Liter' }];

test('angka dan tanggal cara Indonesia', () => {
  assert.deepEqual(['1.250', '12,5', '1.250,5', '1,250,000', '7', 3.5, '', '-', null].map(O.angka), [1250, 12.5, 1250.5, 1250000, 7, 3.5, null, null, null]);
  for (const v of ['-3', -3, 'dua', '3 unit']) assert.ok(Number.isNaN(O.angka(v)), String(v));
  assert.deepEqual(['31/03/2026', '2026-03-31', 46112, '31/02/2026', 'Maret'].map(O.tanggal), ['2026-03-31', '2026-03-31', '2026-03-31', '', '']);
});
test('format yang diunduh terbaca lagi', () => {
  const F = O.format(B, 'PT Uji', 'Maret 2026', '2026-03-31'); F[5][3] = 48; F[7][3] = '12,5';
  const r = O.baca(F, B); assert.equal(r.tgl, '2026-03-31'); assert.deepEqual(r.q, { Meja: 48, Cat: 12.5 }); assert.equal(r.kosong, 1); assert.deepEqual([r.asing, r.salah, r.gabung], [[], [], []]);
});
test('file buatan klien: kode, dobel, nama asing, salah ketik, baris jumlah', () => {
  const r = O.baca([['No', 'Kode', 'Barang', 'Stok buku', 'Hitung fisik', 'Harga'], [1, 'M-01', 'Meja kayu', 50, 40, 1e6], [2, '', 'meja ', 50, 8, 1e6], [3, '', 'Kursi  lipat', 9, 'lima', 5], [4, '', 'Lemari', 2, 2, 5], ['', '', 'Total', 100, 55, '']], B);
  assert.deepEqual(r.q, { Meja: 48 }); assert.deepEqual(r.gabung, ['Meja']); assert.deepEqual(r.salah, [{ n: 'Kursi Lipat', baris: 4 }]); assert.deepEqual(r.asing, [{ n: 'Lemari', v: 2, baris: 5 }]);
  assert.deepEqual(O.baca([['Nama barang', 'Stok awal', 'Qty'], ['Cat', 9, 0]], B).q, { Cat: 0 });
  assert.equal(O.baca([['Tanggal', 'Keterangan'], ['x', 1]], B), null); assert.equal(O.baca([], B), null);
  const s = O.baca([['Barang', 'Qty'], ['Meja', 5], ['Meja', 'x']], B); assert.deepEqual(s.q, {});
});
