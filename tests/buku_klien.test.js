'use strict';
/* Buku besar menurut akun klien: pembagian ulang jurnal aplikasi ke kode akun klien, totalnya tidak boleh berubah. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { susun, tutup, pindah } = require('../web/buku-klien.js');

const coa = { 1101: { n: 'Kas' }, 1110: { n: 'Piutang Usaha' }, 1111: { n: 'Piutang IDR' }, 1112: { n: 'Piutang USD' }, 1100: { n: 'Aset lancar', x: 1 }, 4100: { n: 'Penjualan' } };
const map = { 1101: '1101-01', 1110: '1122-01', 1111: '1122-01', 1112: '1122-01', 1100: '1101-01', 4100: '4002-01' };
const baris = (tgl, vch, src, L) => L.map(([a, d, k]) => ({ tgl, vch, ket: '', src, a, d, k }));
const saldo = H => Object.fromEntries(H.akun.filter(o => Math.abs(o.saldo) > 0.001).map(o => [o.kode, o.saldo]));
const cocok = (H, J) => {
  const app = {}, kl = {};
  J.forEach(j => { app[j.a] = (app[j.a] || 0) + j.d - j.k; });
  H.baris.forEach(b => { kl[b.app] = (kl[b.app] || 0) + b.d - b.k; });
  for (const a of new Set([...Object.keys(app), ...Object.keys(kl)])) assert.ok(Math.abs((app[a] || 0) - (kl[a] || 0)) < 0.01, a);
};
const SA = L => baris('2026-01-01', 'SA', null, L);

test('tanpa kode klien masuk ke akun utama, akun tanpa pasangan tetap tampil', () => {
  const x = { id: 1, tgl: '2026-02-01', vch: 'PJ 1' };
  const J = [...SA([['1122-01', 100, 0], ['3102-01', 0, 100]]), ...baris(x.tgl, x.vch, x, [['1122-01', 50, 0], ['4002-01', 0, 50]])];
  const H = susun({ J, ds: [x], coa, map });
  assert.deepEqual(saldo(H), { 1110: 150, 4100: -50, '3102-01': -100 });
  assert.equal(H.akun.find(o => o.kode === '3102-01').klien, false);
  assert.ok(!H.akun.some(o => o.kode === '1100'), 'judul kelompok tidak ikut');
  cocok(H, J);
  assert.deepEqual(saldo(susun({ J, ds: [x], coa: { ...coa, 1112: { n: 'USD', u: 1 } }, map })), { 1112: 150, 4100: -50, '3102-01': -100 });
});

test('kode klien dari Upload GL dipakai, selisihnya ke akun utama', () => {
  const x = { id: 1, tgl: '2026-02-01', vch: 'JU 1', kl: [['1111', '1122-01', 70], ['1112', '1122-01', -20], ['4100', '4002-01', -50]] };
  const J = baris(x.tgl, x.vch, x, [['1122-01', 60, 0], ['4002-01', 0, 60]]);
  const H = susun({ J, ds: [x], coa, map });
  assert.deepEqual(saldo(H), { 1110: 10, 1111: 70, 1112: -20, 4100: -60 });
  cocok(H, J);
});

test('pemindahan antar akun klien di satu akun aplikasi tetap terlihat', () => {
  const x = { id: 1, tgl: '2026-02-01', vch: 'JU 1', kl: [['1111', '1122-01', -30], ['1112', '1122-01', 30]] };
  const H = susun({ J: [], ds: [x], coa, map });
  assert.deepEqual(saldo(H), { 1111: -30, 1112: 30 });
  const basi = { ...x, kl: [['1111', '1122-01', -30]] };
  assert.equal(susun({ J: [], ds: [basi], coa, map }).baris.length, 0, 'sisa kode dari transaksi yang akunnya sudah diganti diabaikan');
});

test('saldo awal dibagi, sisanya ke akun utama, dan terbawa ke tahun berikutnya', () => {
  const x = { id: 1, tgl: '2026-03-01', vch: 'JU 1', kl: [['1112', '1122-01', 25]] };
  const J = [...SA([['1122-01', 100, 0], ['3102-01', 0, 100]]), ...baris(x.tgl, x.vch, x, [['1122-01', 25, 0], ['1101-01', 0, 25]])];
  const opsi = { J, ds: [x], coa, map, saKlien: { 1111: 40, 1112: 10 } };
  const H = susun(opsi);
  assert.deepEqual(saldo(H), { 1101: -25, 1110: 50, 1111: 40, 1112: 35, '3102-01': -100 });
  cocok(H, J);
  const lanjut = tutup(opsi);
  assert.deepEqual(lanjut, { 1110: 50, 1111: 40, 1112: 35 });
  const J2 = SA([['1122-01', 125, 0], ['1101-01', 0, 25], ['3102-01', 0, 100]]);
  assert.deepEqual(saldo(susun({ J: J2, coa, map, saKlien: lanjut })), saldo(H));
});

test('memindahkan transaksi ke akun klien lain', () => {
  const a = '1122-01';
  assert.deepEqual(pindah(undefined, { a, dari: '1110', ke: '1111', total: 50 }), [['1111', a, 50]]);
  const kl = [['1111', a, 30], ['1112', a, 20], ['4100', '4002-01', -60]];
  assert.deepEqual(pindah(kl, { a, dari: '1111', ke: '1112', total: 60, bagi: true }), [['1112', a, 50], ['4100', '4002-01', -60]]);
  assert.deepEqual(pindah(kl, { a, dari: '1110', ke: '1112', total: 60 }), [['1111', a, 30], ['1112', a, 30], ['4100', '4002-01', -60]]);
  assert.equal(kl[0][0], '1111', 'data asal tidak diubah');
});
