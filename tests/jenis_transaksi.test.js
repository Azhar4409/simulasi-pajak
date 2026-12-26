'use strict';
/* Akun per jenis transaksi: akun pembelian dari dokumen dipakai mesin, dan pengaturannya hanya bisa diubah Direktur. */
const test = require('node:test');
const assert = require('node:assert/strict');

const setup = extra => ({ nama: 'PT Uji', npwp: '', metode: 'Periodik', bentuk: 'PT', jenisUsaha: 'M', saTgl: '2025-12-31', ...extra });
const barang = [{ n: 'Tepung', s: 'kg', hb: 10000, hj: 15000, awal: 0, ppn: true }];
const beli = extra => ({ id: 1, jenis: 'Pembelian', tgl: '2026-03-10', no: 'B-1', mitra: 'PT Pemasok', kat: '5001-01', cara: 'Kredit', termin: 30, lines: [{ brg: 'Tepung', qty: 100, harga: 10000, disc: 10, ppn: true }], ...extra });
const book = (docs, s) => ({ v: 1, setup: setup(s), sa: {}, mitra: [], barang, docs, drafts: [] });
const jurnal = async (doc, s) => {
  const { journalsOf } = await import('../server/jurnal.mjs');
  return journalsOf(book([doc], s), 2026).find(x => x.id === 1).J;
};
const nilai = (J, a) => J.filter(l => l[0] === a).reduce((t, l) => t + l[1] - l[2], 0);

test('pembelian lama dan pembelian tanpa jenis tetap memakai akun semula', async () => {
  const lama = await jurnal(beli());
  assert.ok(nilai(lama, '5001-01') > 0);
  /* akun di dokumen tanpa jenis (mis. rekap unggahan lama) tidak ikut berubah */
  assert.deepEqual(await jurnal(beli({ kat: '5022-01' })), lama);
});

test('pembelian dengan jenis memakai akunnya; nilai, PPN, dan utang sama', async () => {
  const lama = await jurnal(beli()), baru = await jurnal(beli({ kat: '5022-01', jt: 'b1', jtn: 'Bahan baku lokal' }));
  assert.equal(nilai(baru, '5001-01'), 0);
  assert.equal(nilai(baru, '5022-01'), nilai(lama, '5001-01'));
  assert.equal(nilai(baru, '5022-07'), nilai(lama, '5001-04'));
  for (const a of ['1423-01', '2102-01']) assert.equal(nilai(baru, a), nilai(lama, a));
  assert.ok(nilai(baru, '1423-01') > 0);
  assert.ok(Math.abs(baru.reduce((t, l) => t + l[1] - l[2], 0)) < 1);
});

test('akun di dokumen bertahan walau jenis usaha diganti', async () => {
  const doc = beli({ kat: '5022-01', jt: 'b1' });
  assert.deepEqual(await jurnal(doc, { jenisUsaha: 'D' }), await jurnal(doc));
});

test('metode perpetual tetap ke persediaan', async () => {
  assert.deepEqual(await jurnal(beli({ kat: '5022-01', jt: 'b1' }), { metode: 'FIFO' }), await jurnal(beli(), { metode: 'FIFO' }));
});

test('hanya Direktur yang boleh mengubah pengaturannya', async () => {
  const { requiredPermissions } = await import('../src/core/index.mjs');
  const { ROLES, roleHasPermission } = await import('../src/core/permissions.mjs');
  const need = requiredPermissions(book([]), { ...book([]), jenisTrx: { m: 'direktur', L: [{ id: 'b1', f: 'Pembelian', n: 'Bahan baku', a: '5022-01' }] } });
  assert.ok(need.includes('transaction-type:manage'));
  assert.deepEqual(Object.values(ROLES).filter(r => roleHasPermission(r, 'transaction-type:manage')), [ROLES.DIREKTUR]);
});

test('transaksi "Tidak yakin" tidak bisa disetujui sebelum jenisnya dipilih', async () => {
  const { requiredPermissions } = await import('../src/core/index.mjs');
  const ragu = beli({ jt: '?', jtn: 'Tidak yakin' });
  assert.doesNotThrow(() => requiredPermissions(book([]), { ...book([]), drafts: [ragu] }));
  assert.throws(() => requiredPermissions({ ...book([]), drafts: [ragu] }, book([ragu])), /belum ditentukan/);
});
