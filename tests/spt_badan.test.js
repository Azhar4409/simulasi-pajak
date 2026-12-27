'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../web/form-spt.js');
require('../web/spt-badan.js');
require('../web/baca-spt.js');
const S = global.SptBadan;

test('Induk: contoh lengkap dari neto fiskal sampai kurang bayar', () => {
  const r = S.hitung({ 4: [null, 1000000999], 5: [0, 0], 8: [1, 100000000], 11: [1], 13: [1, 50000000], 14: [null, 60000000], 15: [null, 1000000] });
  assert.deepEqual(['7', '9', '12', '17a', '17c', '18b'].map(k => r[k][1]), [1000000999, 900000999, 198000000, 87000000, 87000000, null]);
  assert.deepEqual(S.nilai(r), { pkp: 900000999, pph: 198000000 });
  assert.deepEqual(S.rumus({ ...r, 9: [null, 900000000] }), [], 'angka 9 yang sudah dibulatkan diterima');
  assert.deepEqual(S.rumus({ ...r, '17a': [null, 1] }).map(x => x.k), ['17a']);
});
test('Induk: rugi, tarif fasilitas, tarif lainnya, dan pembetulan', () => {
  assert.deepEqual([S.hitung({ 4: [null, -5], 11: [1] })['9'][1], S.hitung({ 4: [null, -5], 11: [1] })['12'][1]], [0, 0]);
  assert.equal(S.hitung({ 4: [null, 1e8], 11: [2] })['12'][1], 19e6);
  assert.equal(S.hitung({ 4: [null, 1e8], 11: [4], '11p': [null, 25] })['12'][1], 25e6);
  const auto = r => S.bagian(r)[3 - 1].baris.find(b => b[0] === '12')[4];
  assert.deepEqual([[1], [2], [3], [4], []].map(x => auto({ 11: x })), [1, 1, 0, 1, 0], 'angka 12 diisi sendiri hanya untuk Pasal 31E');
  const e = { 4: [null, 1e8], 11: [3], 12: [null, 11e6] };
  assert.equal(S.hitung(e)['12'][1], 11e6, 'Pasal 31E: angka 12 diisi dari Lampiran 8');
  assert.deepEqual(S.rumus(S.hitung(e)), []);
  assert.equal(S.rumus(S.hitung({ ...e, 12: [null, 5e6] })).length, 1);
  const b = S.hitung({ 4: [null, 1e8], 11: [1], '18a': [null, 2e7] });
  assert.equal(b['18b'][1], 2e6);
  assert.ok(Object.values(S.hitung({})).flat().every(x => x === null));
});
test('Lampiran 1: koreksi positif menambah penghasilan dan mengurangi biaya', () => {
  const F = S.L1.C.LR, h = F.hitung({ 4002: [1000, 0, 0, null, 10, 0], 4011: [100], 5001: [500], 5008: [50], 5009: [80], 5321: [70, null, null, null, 70, 0, 'FPO-05'], 5314: [60, null, null, null, 0, 40], 4511: [30, 0, 30], 5409: [20, null, null, null, 20] });
  assert.deepEqual(['4004', '4020', '5020', '4300', '5400', '4500', '4600', '5500', '4700', '4800'].map(a => h[a][0]), [1000, 900, 470, 430, 130, 300, 30, 20, 10, 310]);
  assert.deepEqual(h['5321'], [70, null, null, 70, 70, 0, 'FPO-05', 0]);
  assert.equal(h['5314'][7], 100);
  assert.deepEqual(h['4800'], [310, 0, 30, 280, 100, 40, null, 340]);
  const minus = F.hitung({ 4002: [1000], 4011: [-100], 5001: [500], 5009: [-80] });
  assert.deepEqual([minus['4020'][0], minus['5020'][0]], [900, 420], 'pengurang yang ditulis minus hasilnya sama');
});
test('Lampiran 1B: harga pokok produksi sampai harga pokok penjualan', () => {
  const h = S.L1.B.LR.hitung({ 4002: [5000], 5021: [100], 5022: [1000], 5029: [50], 5032: [150], 5050: [300], 5051: [200], 5090: [40], 5099: [60], 5008: [500], 5009: [700] });
  assert.deepEqual(['5030', '5031', '5040', '5070', '5080', '5100', '5020', '4300'].map(a => h[a][0]), [950, 1050, 900, 200, 1400, 1380, 1180, 3820]);
});
test('Lampiran 1: neraca, akumulasi mengurangi aset, dan akun tiap sektor sama dengan yang dipakai aplikasi', () => {
  const h = S.L1.C.NR.hitung({ 1101: [100], 1523: [500], 1524: [200], 2102: [150], 3102: [300], 3200: [-50] });
  assert.deepEqual(['1500', '1699', '1700', '2229', '2999', '3299', '3300'].map(a => h[a][0]), [100, 300, 400, 150, 150, 250, 400]);
  assert.deepEqual(Object.keys(S.L1).map(s => [S.L1[s].LR.semua.length, S.L1[s].NR.semua.length]), [[42, 59], [57, 64], [42, 60], [31, 52]]);
});
test('Lampiran 1: format Excel dibaca balik, akun asing ditolak', () => {
  for (const s of Object.keys(S.L1)) for (const j of ['LR', 'NR']) {
    const F = S.L1[s][j], K = F.kolom, t = [['Kode akun', 'Nama akun', ...K], ...F.semua.map(a => [a, 'x', ...K.map((_, c) => (F.jenis[c] === 'teks' ? 'FPO-01' : 100 + c))])], h = S.dariTabel(s, j, t);
    assert.deepEqual([h.salah, Object.keys(h.isi).length], [[], F.akun.length]);
    assert.deepEqual(h.isi[F.akun[0]], K.map((_, c) => (F.jenis[c] === 'teks' ? 'FPO-01' : j === 'LR' && (c === 3 || c === 7) ? null : 100 + c)));
  }
  assert.match(S.dariTabel('C', 'NR', [['Kode akun', 'Nilai'], ['1101', 5], ['9999', 7]]).salah[0], /akun 9999 tidak ada di Lampiran 1C/);
  assert.match(S.dariTabel('C', 'NR', [['Kode akun', 'Nilai'], ['1101', 'abc']]).salah[0], /akun 1101, angka/);
});
test('Isi Induk dari Lampiran 1', () => {
  const l1 = { s: 'C', LR: { 4002: [1000, 0, 0], 4511: [30, 0, 30], 5311: [400] }, NR: { 1101: [5] } }, { rinci } = S.dariLampiran(l1);
  assert.deepEqual(rinci, { B1: [3, null], 4: [null, 600], C2: [1, 30], C3: [0, 0] });
  assert.deepEqual(S.cocokkan(S.hitung(rinci), l1).map(x => x.st), ['cocok', 'cocok', 'nihil', 'lampiran']);
});
test('Lampiran 1 tanpa penghasilan final dibaca nol, bukan belum diisi', () => {
  const l1 = { s: 'C', LR: { 4002: [1000] } };
  assert.deepEqual(S.cocokkan({ 4: [null, 1000], C2: [1, 70], C3: [0, 0] }, l1).slice(0, 3).map(x => x.st), ['cocok', 'beda', 'nihil']);
  assert.equal(S.cocokkan({ 4: [null, 1000] }, null)[0].st, 'lampiran');
});
