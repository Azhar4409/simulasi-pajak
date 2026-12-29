'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const G = require('../web/gl-pajak.js');
const sama = (o, r) => o.nama.toLowerCase() === String(r.nama || '').toLowerCase();
const ob = (id, m, dpp, x = {}) => ({ id, m, dpp, v: dpp, nama: 'PT ' + id, no: '', dij: 1, ...x });
const satu = (H, id) => H.hasil.find(h => h.id === id);

test('nomor bukti potong, nama dan nilai, dilaporkan di masa berikutnya', () => {
  const H = G.bagi([ob('A', 1, 5e6, { no: '25-001', nama: '' }), ob('B', 1, 3e6), ob('C', 1, 2e6), ob('D', 2, 1e6)], {
    1: { dpp: 8e6, rinci: [{ no: '25001', nama: 'X', v: 5e6, dpp: 5e6 }, { nama: 'pt b', v: 3e6, dpp: 3e6 }] }, 2: { dpp: 2e6, rinci: [{ nama: 'PT C', v: 2e6, dpp: 2e6 }] } }, sama);
  assert.deepEqual(H.hasil.map(h => [h.id, h.lap, h.belum, h.cara]), [['A', { 1: 5e6 }, 0, 'nomor'], ['B', { 1: 3e6 }, 0, 'nama'], ['C', { 2: 2e6 }, 0, 'nama'], ['D', {}, 1e6, '']]);
  assert.deepEqual(H.sisa, {});
});
test('hanya jumlah SPT: yang belum dijurnal tidak dianggap sudah dilaporkan', () => {
  const H = G.bagi([ob('A', 1, 5e6), ob('B', 1, 3e6, { dij: 0 }), ob('R', 1, -1e6)], { 1: { dpp: 4e6 } }, sama);
  assert.deepEqual([satu(H, 'A').belum, satu(H, 'B').belum, satu(H, 'R').belum], [0, 3e6, 0]); assert.equal(satu(H, 'A').cara, 'jumlah');
  /* selisihnya tepat satu transaksi: transaksi itulah yang belum dilaporkan */
  assert.deepEqual(G.bagi([ob('A', 1, 5e6), ob('B', 1, 3e6)], { 1: { dpp: 3e6 } }, sama).hasil.map(h => h.belum), [5e6, 0]);
});
test('SPT lebih besar dari GL, sebagian, dan SPT belum ada', () => {
  const H = G.bagi([ob('A', 1, 5e6), ob('B', 2, 4e6), ob('C', 3, 1e6)], { 1: { dpp: 7e6 }, 2: { dpp: 4e6, rinci: [{ nama: 'PT B', v: 1e6, dpp: 1e6 }, { nama: 'PT Lain', v: 3e6, dpp: 3e6 }] } }, sama);
  assert.deepEqual(H.sisa, { 1: 2e6, 2: 3e6 }); assert.deepEqual(satu(H, 'B').lap, { 2: 1e6 }); assert.equal(satu(H, 'B').belum, 3e6); assert.equal(satu(H, 'C').belum, 1e6);
});
test('jumlah sudah + belum selalu sama dengan DPP, dan sudah + sisa sama dengan SPT', () => {
  let s = 7; const acak = n => (s = (s * 1103515245 + 12345) % 2147483648) % n;
  for (let i = 0; i < 300; i++) {
    const O = Array.from({ length: 1 + acak(8) }, (_, k) => ob('N' + acak(4) + k, 1 + acak(3), (acak(9) ? 1 : -1) * (1 + acak(20)) * 1e5, { nama: 'PT ' + acak(4), dij: acak(3) ? 1 : 0 }));
    const SPT = {}; for (let m = 1; m <= 3; m++) if (acak(3)) { const rinci = Array.from({ length: acak(4) }, () => { const v = (1 + acak(20)) * 1e5; return { nama: 'PT ' + acak(4), v, dpp: v }; }); SPT[m] = { dpp: rinci.reduce((a, r) => a + r.dpp, 0) + (acak(2) ? acak(10) * 1e5 : 0), rinci }; }
    const H = G.bagi(O, SPT, sama);
    H.hasil.forEach((h, k) => assert.equal(h.sudah + h.belum, O[k].dpp));
    Object.keys(SPT).forEach(m => assert.equal(H.hasil.reduce((a, h) => a + (h.lap[m] || 0), 0) + (H.sisa[m] || 0), SPT[m].dpp, JSON.stringify([O, SPT, H])));
  }
});
test('hal yang perlu diperhatikan', () => {
  const x = { bulan: m => 'B' + m, adaSpt: true, perluNo: true };
  assert.deepEqual(G.isu({ m: 1, dij: 0 }, { lap: {}, belum: 5 }, { ...x, belumJurnal: 1500 }), ['Pajaknya belum dijurnal Rp1.500', 'Tidak ada di SPT']);
  assert.deepEqual(G.isu({ m: 1, dij: 1, no: '' }, { lap: { 2: 5 }, belum: 0 }, x), ['Dilaporkan di masa B2', 'Nomor bukti potong belum ada']);
  assert.deepEqual(G.isu({ m: 1, dij: 1, no: '9' }, { lap: { 1: 5 }, belum: 0 }, x), []);
});
test('Excel: sel gabungan, baris tetap, tombol saring, dan hasil mampat bisa dibuka lagi', async () => {
  const X = require('../web/excel-kertas.js').buat ? require('../web/excel-kertas.js') : globalThis.ExcelKertas, L = [{ nama: 'A', lebar: [10, 10], baris: [{ sel: [{ v: 'x', g: 'kepalaG' }, { v: '', g: 'kepalaG' }] }, { sel: [null, { v: 5, g: 'angka' }] }], satukan: ['A1:B1'], beku: { c: 1, r: 1 }, saring: 'A1:B2' }];
  const F = X.berkas(L), n = Object.keys(F).find(k => /sheet1\.xml$/.test(k)), s = F[n];
  assert.match(s, /<pane xSplit="1" ySplit="1" topLeftCell="B2"/); assert.ok(s.indexOf('<autoFilter ref="A1:B2"/>') < s.indexOf('<mergeCell ref="A1:B1"/>')); assert.ok(s.indexOf('</sheetData>') < s.indexOf('<autoFilter'));
  const b = Buffer.from(await X.buatPadat(L)), i = b.indexOf(n); assert.equal(b.readUInt16LE(i - 22), 8);
  assert.equal(require('node:zlib').inflateRawSync(b.subarray(i + n.length, i + n.length + b.readUInt32LE(i - 12))).toString(), s);
});
test('rincian melebihi SPT: faktur yang belum dilaporkan dilepas', () => {
  const O = [ob('A', 1, 5e6), ob('B', 1, 3e6)], r = (n, v) => ({ nama: 'PT ' + n, v, dpp: v });
  const H = G.bagi(O, { 1: { dpp: 3e6, rinci: [r('A', 5e6), r('B', 3e6)] } }, sama);
  assert.deepEqual([H.hasil.map(h => h.belum), H.sisa], [[5e6, 0], {}]);
  assert.deepEqual(G.bagi(O, { 1: { dpp: 4e6, rinci: [r('A', 5e6), r('B', 3e6)] } }, sama).hasil.map(h => h.cara), ['jumlah', '']);
});
