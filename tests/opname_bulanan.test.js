'use strict';
/* Stok opname per bulan (metode periodik): bentuk data, hitungan per bulan, dan sambungan ke tahun berikutnya. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const room = vm.createContext({});
vm.runInContext('globalThis.window = globalThis;', room);
for (const f of ['tax.js', 'web/pajak-inti.js', 'web/pph-badan.js', 'web/cocok-coretax.js', 'web/tahun-buku.js', 'server/mesin.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), room);
const mesin = vm.runInContext('buatMesin()', room), T = vm.runInContext('TahunBuku', room);
const sampai = (book, cut) => mesin.hitung(JSON.parse(JSON.stringify(book)), +cut.slice(0, 4), v => { const e = v.engine(cut); return JSON.parse(JSON.stringify({ hpp: e.L.hpp, akhir: e.akhir, aset: e.aset, liab: e.liab, ekuitas: e.ekuitas, items: e.items })); });
const dok = (id, jenis, tgl, qty, harga, x) => ({ id, jenis, tgl, no: 'N-' + id, mitra: 'PT Mitra', kat: jenis === 'Pembelian' ? '5001-01' : '4002-01', cara: 'Bank', lines: [{ brg: 'Meja', qty, harga, ppn: false }], ...x });
const buku = opname => ({
  v: 1, pid: 'uji', setup: { nama: 'PT Uji', metode: 'Periodik', bentuk: 'PT', saTgl: '2025-12-31' }, sa: { '1101-02': 100e6, '1401-01': 40e6, '3102-01': -140e6 }, saInv: [], mitra: [], aset: [], spt: [], pegawai: [], drafts: [],
  barang: [{ n: 'Meja', sat: 'Unit', hb: 1e6, hj: 2e6, awal: 40 }],
  docs: [dok(1, 'Pembelian', '2026-01-10', 50, 1e6), dok(2, 'Penjualan', '2026-01-20', 40, 2e6), dok(3, 'Pembelian', '2026-02-10', 20, 1e6), dok(4, 'Penjualan', '2026-02-20', 37, 2e6), dok(5, 'Pembelian', '2026-03-10', 30, 1e6), dok(6, 'Penjualan', '2026-03-20', 30, 2e6)], opname
});
const JAN = { tgl: '2026-01-31', qty: { Meja: 48 } }, FEB = { tgl: '2026-02-28', qty: { Meja: 30 } };

test('daftarOpname: bentuk baru, bentuk lama, dan kosong', () => {
  assert.deepEqual(Array.from(T.daftarOpname({ opname: { 2: FEB, 1: JAN } }), o => o.tgl), ['2026-01-31', '2026-02-28']);
  assert.deepEqual(Array.from(T.daftarOpname({ opname: JAN }), o => o.tgl), ['2026-01-31']);
  assert.equal(T.daftarOpname({ opname: null }).length, 0); assert.equal(T.daftarOpname({}).length, 0);
});
test('opname Februari tidak menghapus opname Januari', () => {
  const b = buku({ 1: JAN, 2: FEB }), j = sampai(b, '2026-01-31'), f = sampai(b, '2026-02-28'), m = sampai(b, '2026-03-31');
  assert.equal(j.items[0].qty, 48); assert.equal(j.hpp, 42e6);          /* 40 terjual + 2 hilang */
  assert.equal(f.items[0].qty, 30); assert.equal(f.hpp - j.hpp, 38e6);  /* 48 + 20 - 37 = 31, fisik 30 */
  assert.equal(m.items[0].qty, 30); assert.equal(m.hpp - f.hpp, 30e6);  /* Maret belum opname: 30 + 30 - 30 */
  for (const e of [j, f, m]) assert.ok(Math.abs(e.aset - e.liab - e.ekuitas) < 1);
});
test('bentuk lama menghasilkan angka yang sama dengan bentuk baru', () => {
  assert.deepEqual(sampai(buku(FEB), '2026-03-31'), sampai(buku({ 2: FEB }), '2026-03-31'));
});
test('barang yang tidak dihitung bulan ini memakai hitungan terakhirnya', () => {
  const b = buku({ 1: { tgl: '2026-01-31', qty: { Meja: 48, Kursi: 9 } }, 2: { tgl: '2026-02-28', qty: { Kursi: 7 } } });
  b.barang.push({ n: 'Kursi', sat: 'Unit', hb: 1e5, hj: 2e5, awal: 10 });
  const f = sampai(b, '2026-02-28'); assert.equal(f.items[0].qty, 31); assert.equal(f.items[1].qty, 7);
});
test('retur sesudah tanggal opname ikut dihitung', () => {
  const b = buku({ 1: { tgl: '2026-01-15', qty: { Meja: 90 } } });
  b.docs = b.docs.slice(0, 2); b.docs.push({ id: 9, jenis: 'Lain', sub: 'Retur penjualan', tgl: '2026-01-25', mitra: 'PT Mitra', ket: 'retur', retur: { arah: 'J', refId: 2, lines: [{ brg: 'Meja', qty: 5, harga: 2e6, dpp: 10e6, ppn: 0 }] }, jl: [['4003-01', 10e6, 0], ['1101-02', 0, 10e6]] });
  assert.equal(sampai(b, '2026-01-31').items[0].qty, 55);               /* 90 - 40 + 5 */
});
test('stok fisik akhir tahun menjadi stok awal tahun berikutnya', () => {
  const b = buku({ 1: JAN, 12: { tgl: '2026-12-31', qty: { Meja: 25 } } });
  assert.equal(sampai(b, '2027-01-31').items[0].awal, 25);
});
