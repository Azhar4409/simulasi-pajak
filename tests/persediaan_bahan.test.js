'use strict';
/* Persediaan bahan (barang.gol): penutupan periodik per golongan, retur, dan sambungan ke tahun berikutnya. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const room = vm.createContext({});
vm.runInContext('globalThis.window = globalThis;', room);
for (const f of ['tax.js', 'web/pajak-inti.js', 'web/pph-badan.js', 'web/cocok-coretax.js', 'web/tahun-buku.js', 'server/mesin.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), room);
}
const mesin = vm.runInContext('buatMesin()', room);
const hitung = (book, y = 2026) => mesin.hitung(JSON.parse(JSON.stringify(book)), y, v => {
  const e = v.engine(`${y}-12-31`);
  return JSON.parse(JSON.stringify({ bal: { ...e.bal }, L: e.L, gol: e.gol, aset: e.aset, liab: e.liab, ekuitas: e.ekuitas, J: e.J.map(j => [j.vch, j.a, j.d, j.k]) }));
});
const beli = (id, brg, qty, harga, extra) => ({ id, jenis: 'Pembelian', tgl: '2026-03-10', no: `B-${id}`, mitra: 'PT Pemasok', kat: '5001-01', cara: 'Bank', lines: [{ brg, qty, harga, ppn: false }], ...extra });
const buku = (extra = {}) => ({
  v: 1, pid: 'uji', setup: { nama: 'PT Uji', metode: 'Periodik', bentuk: 'PT', jenisUsaha: 'M', saTgl: '2025-12-31' },
  sa: { '1101-02': 100e6, '1401-01': 5e6, '1402-01': 10e6, '3102-01': -115e6 }, saInv: [], mitra: [], aset: [], spt: [], pegawai: [], drafts: [],
  barang: [{ n: 'Tepung', sat: 'kg', hb: 10000, hj: 0, awal: 1000, gol: 'baku' }, { n: 'Kardus', sat: 'pcs', hb: 1000, hj: 0, awal: 0, gol: 'kemasan' }, { n: 'Roti', sat: 'pcs', hb: 5000, hj: 9000, awal: 1000 }],
  docs: [beli(1, 'Tepung', 1000, 12000, { kat: '5022-01', jt: 'b1' }), beli(2, 'Kardus', 500, 1000, { kat: '5022-04', jt: 'b5' })],
  opname: { tgl: '2026-12-31', qty: { Tepung: 200, Kardus: 100, Roti: 1000 } }, ...extra
});
const polos = b => { const c = JSON.parse(JSON.stringify(b)); c.barang.forEach(x => delete x.gol); c.sa['1401-01'] += c.sa['1402-01'] || 0; delete c.sa['1402-01']; return c; };
const nol = v => Math.abs(v || 0) < 1;

test('bahan ditutup ke akun bahan, barang dagangan tetap ke akunnya', () => {
  const e = hitung(buku());
  /* rata-rata tepung 11.000: sisa 200 kg */
  assert.equal(e.bal['1402-01'], 2200000);
  assert.equal(e.bal['1402-03'], 100000);
  assert.equal(e.bal['1401-01'], 5e6);
  assert.equal(e.bal['5021-01'], 10e6);
  assert.equal(e.bal['5032-01'], -2300000);
  assert.equal(e.bal['5022-01'], 12e6);
  assert.equal(e.bal['5008-01'] + e.bal['5009-01'], 0);
  assert.deepEqual(e.gol.map(g => [g.a, g.awal, g.beli, g.akhir]), [['1401-01', 5e6, 0, 5e6], ['1402-01', 10e6, 12e6, 2200000], ['1402-03', 0, 500000, 100000]]);
  assert.ok(nol(e.aset - e.liab - e.ekuitas));
});

test('HPP, laba, dan total aset sama dengan sebelum barang diberi golongan', () => {
  const a = hitung(buku()), b = hitung(polos(buku()));
  assert.deepEqual(a.L, b.L);
  assert.equal(a.aset, b.aset);
  assert.equal(b.bal['1402-01'] || 0, 0);
});

test('saldo awal yang masih di 1401-01 dibagi menurut golongan', () => {
  const lama = buku({ sa: { '1101-02': 100e6, '1401-01': 15e6, '3102-01': -115e6 } });
  assert.deepEqual(hitung(lama).bal, hitung(buku()).bal);
});

test('saldo bahan yang diisi sendiri tanpa golongan barang tidak ikut ditutup', () => {
  const b = buku(); b.barang.forEach(x => delete x.gol);
  const e = hitung(b);
  assert.equal(e.bal['1402-01'], 10e6);
  assert.ok(!e.J.some(j => /^50(21|32)/.test(j[1])));
});

test('tahun berikutnya mulai dari sisa bahan tahun ini', () => {
  const e = hitung(buku({ docs: [...buku().docs, { id: 9, jenis: 'Biaya', tgl: '2027-01-05', mitra: 'PLN', kat: '5322-01', cara: 'Bank', lines: [{ brg: 'Listrik', qty: 1, harga: 1000 }] }] }), 2027);
  assert.equal(e.gol.find(g => g.a === '1402-01').awal, 2200000);
  assert.equal(e.bal['5021-01'], 2300000);
  assert.equal(e.bal['1402-01'], 2200000);
  assert.ok(nol(e.aset - e.liab - e.ekuitas));
});

test('retur mengikuti akun pembelian nota asalnya', () => {
  const retur = refId => ({ id: 20 + refId, jenis: 'Lain', sub: 'Retur pembelian', tgl: '2026-04-01', mitra: 'PT Pemasok', retur: { arah: 'B', refId, sel: 'Bank', lines: [{ brg: refId === 1 ? 'Tepung' : 'Roti', qty: 10, dpp: 100000, ppn: 0 }], dpp: 100000, ppn: 0 } });
  const e = hitung(buku({ docs: [...buku().docs, beli(3, 'Roti', 100, 10000), retur(1), retur(3)] }));
  assert.equal(e.bal['5029-01'], -100000);
  assert.equal(e.bal['5001-03'], -100000);
});

test('metode perpetual tidak berubah oleh golongan', () => {
  const p = b => { b.setup.metode = 'Average'; return b; };
  const satu = { sa: { '1101-02': 100e6, '1401-01': 15e6, '3102-01': -115e6 } };
  assert.deepEqual(hitung(p(buku(satu))).bal, hitung(p(polos(buku(satu)))).bal);
});
