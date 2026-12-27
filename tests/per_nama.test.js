'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { susun, mirip } = require('../web/per-nama.js');
const j = (mitra, a, d, k, x) => ({ tgl: '2024-02-01', vch: 'JU 1', ket: '', src: mitra == null ? null : { mitra }, a, d, k, ...x });
const P = L => Object.fromEntries(L.map(q => [q.nama, q.sisa]));

test('sisa per nama sama dengan buku besar; minus dan tanpa nama terpisah', () => {
  const J = [j(null, '1122-01', 500, 0, { vch: 'SA' }), j('PT Alfa', '1122-01', 1000, 0), j('pt alfa', '1122-01', 0, 400), j('CV Beta', '1122-01', 0, 300), j('–', '1122-01', 50, 0), j('CV Gama', '1122-01', 70, 0), j('CV Gama', '1122-01', 0, 70), j('PT Alfa', '4001-01', 0, 1000)];
  const H = susun(J, { akun: new Set(['1122-01']), sisi: 1 });
  assert.deepEqual(P(H.daftar), { 'PT Alfa': 600, 'CV Beta': -300, '': 550 });
  assert.equal(H.total, 850); assert.equal(H.lunas, 1); assert.deepEqual(H.minus.map(q => q.nama), ['CV Beta']); assert.equal(H.tanpa.sisa, 550);
});
test('utang bertanda positif dan rincian saldo awal dibagi ke nama', () => {
  const J = [j(null, '2102-01', 0, 500, { vch: 'SA' }), j('PT Alfa', '2102-01', 200, 0)];
  const H = susun(J, { akun: new Set(['2102-01']), sisi: -1, awal: [{ mitra: 'PT Alfa', no: 'A1', v: 300 }] });
  assert.deepEqual(P(H.daftar), { 'PT Alfa': 100, '': 200 }); assert.equal(H.total, 300);
  const L = susun(J, { akun: new Set(['2102-01']), sisi: -1, awal: [{ mitra: 'PT Alfa', no: 'A1', v: 600 }] });
  assert.equal(L.total, 300);
});
test('nama mirip', () => {
  assert.ok(mirip('Sinar', 'CV. Sinar Jaya Abadi')); assert.ok(mirip('PT. Alfa Beta', 'Alfa Beta'));
  assert.ok(!mirip('Sinar', 'Sinarmas Jaya')); assert.ok(!mirip('PT Alfa Jaya', 'PT Alfa Makmur')); assert.ok(!mirip('PT', 'CV Alfa'));
});
