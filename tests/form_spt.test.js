'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../web/form-spt.js');
require('../web/baca-spt.js');
require('../web/spt-masa.js');
const F = global.FormSpt;

test('Jumlah di Induk dihitung menurut rumus formulir', () => {
  const r = F.hitung({ IA1: [1000], IA2: [2000, 1800, 216, 10], IA4: [3000, 999, 360], IA6: [500, 450, 54], IB: [700], IIA: [100, null, 12], IIB: [200, 180, 22], IIE: [null, null, 5], IIH: [50, 45, 6], III: [25], IIIB: [null, null, 20], VIB: [null, null, null, 4] });
  assert.equal(r.IA4[1], null, 'sel abu-abu tidak diisi');
  assert.deepEqual(r.IAJ, [6500, null, 630, 10]);
  assert.equal(r.IC[0], 7200);
  assert.deepEqual(r.IIG, [300, null, 39, null]);
  assert.equal(r.IIJ[0], 375);
  assert.deepEqual([r.IIIA[2], r.IIIC[2], r.IIIE[2], r.IIIG[2]], [576, 39, 517, null]);
  assert.deepEqual([r.VIA[3], r.VIC[3]], [10, 6]);
  assert.deepEqual(F.nilai(r), { dppK: 7200, ppnK: 576, dppM: 300, ppnM: 34 });
});
test('Pembetulan: III.G = III.E - III.F, dan Induk kosong tetap kosong', () => {
  assert.equal(F.hitung({ IA4: [0, null, 100], IIIF: [null, null, 40] }).IIIG[2], 60);
  assert.ok(Object.values(F.hitung({})).flat().every(v => v === null));
});
test('Faktur dibagi ke baris Induk menurut kode transaksinya', () => {
  const b = (nfp, dpp, ppn, x = {}) => ({ nfp, dpp, nl: dpp, ppn, bm: 0, ...x });
  const { rinci, tanpa } = F.dariLampiran({ A2: [b('04002600000000001', 100, 11), b('05002600000000002', 100, 1), b('01002600000000003', 50, 6), b('03002600000000004', 10, 1), b('RET01240123456789', -20, -2, { ganti: '04002600000000001' }), b('', 7, 1)], B2: [b('10002600000000005', 30, 3)], B3: [b('08002600000000006', 9, 1)] });
  assert.deepEqual(rinci.IA2, [180, 180, 10, 0]);
  assert.deepEqual(rinci.IA4, [50, null, 6, 0]);
  assert.equal(rinci.IA6[2], 1);
  assert.equal(rinci.IIC[2], 3);
  assert.equal(rinci.IIH[0], 9);
  assert.deepEqual(tanpa, { A2: 1, B2: 0 });
});
test('Induk dan lampiran yang berbeda ditandai', () => {
  const st = Object.fromEntries(F.cocokkan({ IA4: [0, null, 500], IIC: [0, null, 300], IIH: [0, 0, 0] }, { A2: [{ ppn: 500 }], B2: [{ ppn: 200 }], C: [{ ppn: 1 }] }).map(x => [x.f, x.st]));
  assert.deepEqual(st, { A1: 'kosong', A2: 'cocok', B1: 'kosong', B2: 'beda', B3: 'nihil', C: 'induk' });
});
test('Lampiran Excel dibaca dari judul kolom formulir dan unduhan Coretax', () => {
  for (const f of Object.keys(F.LAMPIRAN)) {
    const K = F.LAMPIRAN[f].kolom, contoh = K.map(([k, , j]) => (j === 'rp' ? 100 : j === 'tgl' ? '05-10-2026' : k)), r = F.dariTabel(f, [['Judul'], ['No.', ...K.map(k => k[1])], [1, ...contoh], ['JUMLAH', ...K.map(k => (k[2] === 'rp' ? 100 : ''))]]);
    assert.deepEqual(r.salah, []);
    assert.deepEqual(r.rows, [Object.fromEntries(K.map(([k, , j]) => [k, j === 'rp' ? 100 : j === 'tgl' ? '2026-10-05' : k]))], f);
  }
  const r = F.dariTabel('A2', [['NPWP Pembeli', 'Nama Pembeli', 'Kode Transaksi', 'Nomor Faktur Pajak', 'Tanggal Faktur Pajak', 'Status Faktur', 'Harga Jual/Penggantian/DPP', 'DPP Nilai Lain/DPP', 'PPN', 'PPnBM'],
    ['0021911488424000', 'PT A', '04', '04002600000000009', new Date(2026, 9, 5), 'APPROVED', '1.200.000', 1100000, 132000, 0], ['0021911488424000', 'PT B', '04', '04002600000000010', 46300, 'CANCELED', 1, 1, 1, 0], ['', 'PT C', '04', 'x', '', 'APPROVED', 5, 5, 1, 0]]);
  assert.deepEqual(r.rows.map(x => [x.nfp, x.tgl, x.dpp, x.nl, x.ppn]), [['04002600000000009', '2026-10-05', 1200000, 1100000, 132000]]);
  assert.match(r.salah[0], /baris 4 \(tanggal\)/);
  assert.throws(() => F.dariTabel('A2', [['a', 'b'], [1, 2]]), /tidak dikenali/);
});
