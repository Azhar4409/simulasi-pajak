'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../web/kkp.js');

const bln = o => Array.from({ length: 13 }, (_, m) => o[m] || null);
const JAN = { dppK: 72e6, ppnK: 7920e3, dppM: 53e6, ppnM: 5830e3 };

test('PPN: SPT sama dengan buku dan sudah disetor, koreksi dan sisa nol', () => {
  const r = K.ppn({ buku: bln({ 1: JAN }), spt: bln({ 1: JAN }), setor: [0, 2090e3], awal: 0 })[1];
  assert.equal(r.spt.kb, 2090e3); assert.equal(r.penelaah.sisa, 0); assert.equal(r.spt.sisa, 0);
  assert.equal(K.koreksi(r.spt.ppnK, r.penelaah.ppnK), 0);
});
test('koreksi plus berarti kurang dilaporkan, dan SPT yang tidak ada bukan nol', () => {
  assert.equal(K.koreksi(100, 150), 50);
  assert.equal(K.koreksi(150, 100), -50);
  assert.equal(K.koreksi(null, 150), null);
  assert.equal(K.koreksi(0, 150), 150);
});
test('PPN: lebih bayar dibawa ke masa berikutnya di kedua sisi secara terpisah', () => {
  const lb = { dppK: 0, ppnK: 0, dppM: 10, ppnM: 1000 }, feb = { dppK: 0, ppnK: 3000, dppM: 0, ppnM: 0 };
  const R = K.ppn({ buku: bln({ 1: lb, 2: feb }), spt: bln({ 1: { ...lb, ppnM: 400 }, 2: feb }), setor: [0, 0, 2000], awal: 0 });
  assert.equal(R[1].penelaah.kb, -1000); assert.equal(R[1].penelaah.sisa, 0);
  assert.equal(R[2].penelaah.komp, 1000); assert.equal(R[2].penelaah.sisa, 0);
  assert.equal(R[2].spt.komp, 400); assert.equal(R[2].spt.kb, 2600); assert.equal(R[2].spt.sisa, 600);
  assert.equal(R[2].kompDari, 'spt');
});
test('PPN: kompensasi SPT dari Induk menang; tanpa SPT sebelumnya dipakai kompensasi buku', () => {
  const lb = { ppnK: 0, ppnM: 1000 }, x = { ppnK: 3000, ppnM: 0 };
  assert.equal(K.ppn({ buku: bln({ 1: lb, 2: x }), spt: bln({ 1: lb, 2: { ...x, komp: 700 } }) })[2].spt.komp, 700);
  const r = K.ppn({ buku: bln({ 1: lb, 2: x }), spt: bln({ 2: x }) })[2];
  assert.equal(r.kompDari, 'buku'); assert.equal(r.spt.komp, 1000);
  assert.equal(K.ppn({ buku: bln({}), spt: bln({ 1: x }), awal: 500 })[1].spt.kb, 2500);
});
test('PPN: angka SPT yang belum diisi tetap kosong', () => {
  const r = K.ppn({ buku: bln({ 1: JAN }), spt: bln({ 1: { ppnK: null, ppnM: '', dppK: null } }), setor: [] })[1];
  assert.equal(r.spt.ppnK, null); assert.equal(r.spt.kb, null); assert.equal(r.spt.sisa, null);
});
test('ringkasan setahun: masa tanpa SPT tidak ikut koreksi, tetapi disebut', () => {
  const j = K.jumlah([{ m: 1, spt: 100, penelaah: 120 }, { m: 2, spt: null, penelaah: 50 }, { m: 3, spt: null, penelaah: 0 }]);
  assert.deepEqual(j, { spt: 100, penelaah: 120, koreksi: 20, belum: [2] });
  assert.deepEqual(K.jumlah([{ m: 1, spt: null, penelaah: 5 }, { m: 2, spt: null, penelaah: 7 }]), { spt: null, penelaah: 12, koreksi: null, belum: [1, 2] });
});
test('hasil: koreksi, belum bisa dibandingkan, sama, nihil', () => {
  const b = (spt, penelaah, belum = []) => ({ spt, penelaah, koreksi: K.koreksi(spt, penelaah), belum });
  assert.equal(K.hasil([b(0, 5000)], 1000), 'koreksi');
  assert.equal(K.hasil([b(0, 900)], 1000), 'sama');
  assert.equal(K.hasil([b(null, 5000)], 1000), 'belum');
  assert.equal(K.hasil([b(10, 10, [2])], 1000), 'belum');
  assert.equal(K.hasil([b(null, 0)], 1000), 'nihil');
});
test('ekualisasi: peredaran usaha dijembatani sampai DPP, jumlahnya selalu pas', () => {
  const D = [{ omzet: 100, dpp: 100 }, { omzet: 40, dpp: 0 }, { omzet: 0, dpp: 25 }, { omzet: 50, dpp: 60 }], e = K.ekualisasi(D, 185, 150);
  assert.equal(e.omzet, 190); assert.deepEqual(e.nilai, { luar: 25, tanpa: 40, beda: 10, lain: 0 });
  assert.equal(e.omzet + e.nilai.luar - e.nilai.tanpa + e.nilai.beda, 185); assert.equal(e.koreksi, 35);
  assert.equal(K.ekualisasi(D, 200, null).nilai.lain, 15); assert.equal(K.ekualisasi(D, 200, null).koreksi, null);
});
test('PPh 21 per orang: cocok lewat NIK, lalu nama; yang hanya ada di satu sisi tetap tampil', () => {
  const R = K.pegawai([{ n: 'Andi', id: '3273010101900001', st: 'Tetap', b: 8000, p: 120, t: 1.5 }, { n: 'Andi', id: '3273010101900001', st: 'Tetap', b: 2000, p: 30, t: 1.5 }, { n: 'Rina, S.E.', st: 'Tetap', b: 6000, p: 45 }, { n: 'Doni', st: 'Bukan pegawai', b: 1000, p: 25 }],
    [{ n: 'ANDI P', id: '3273010101900001', st: 'Tetap', b: 10000, p: 150 }, { n: 'RINA S.E', id: '32********0002', st: 'Tetap', b: 5000, p: 25 }, { n: 'Sari', st: 'Bukan pegawai', b: 700, p: 10 }]);
  assert.deepEqual(R.map(r => [r.n, r.buku, r.spt]), [['Andi', { b: 10000, p: 150 }, { b: 10000, p: 150 }], ['Rina, S.E.', { b: 6000, p: 45 }, { b: 5000, p: 25 }], ['Doni', { b: 1000, p: 25 }, null], ['Sari', null, { b: 700, p: 10 }]]);
});
test('PPh 21 per orang: dua orang bernama sama tidak dipasangkan lewat nama', () => {
  const R = K.pegawai([{ n: 'Budi', id: '3273010101900001', st: 'Tetap', b: 1, p: 1 }, { n: 'Budi', id: '3273010101900002', st: 'Tetap', b: 2, p: 2 }], [{ n: 'Budi', st: 'Tetap', b: 1, p: 1 }]);
  assert.equal(R.length, 3); assert.equal(R.filter(r => r.buku && r.spt).length, 0);
});
test('PPh Badan: Induk lengkap, SPT ringkas, dan SPT yang belum ada', () => {
  const P = { laba: 100000, pos: 20000, neg: 5000, fiskal: 115000, komp: 15000, pkp: 100000, pph: 11000, dipotong: 1000, pph25: 2000, kb: 8000 }, ambil = L => Object.fromEntries(L.map(b => [b.k, [b.spt, b.koreksi]]));
  const r = { 4: [null, 105000], 8: [1, 15000], 9: [null, 90500], 12: [null, 9900], 13: [1, 1000], 14: [null, 2000], 17: [], '17a': [null, 6900] }, a = ambil(K.badan({ r, nilai: { pkp: 90500, pph: 9900 }, l1: [100000, 1000, 4000, 95000, 10000, 0, null, 105000] }, P));
  assert.deepEqual(a.laba, [100000, 0]); assert.deepEqual(a.pos, [10000, 10000]); assert.deepEqual(a.neg, [5000, 0]); assert.deepEqual(a.fiskal, [105000, 10000]);
  assert.deepEqual(a.pkp, [90000, 10000]); assert.deepEqual(a.pph, [9900, 1100]); assert.deepEqual(a.kb, [6900, 1100]);
  const b = ambil(K.badan({ r: null, nilai: { pkp: 90000, pph: 9900 } }, P));
  assert.deepEqual(b.pkp, [90000, 10000]); assert.deepEqual(b.pph, [9900, 1100]); assert.deepEqual(b.laba, [null, null]); assert.deepEqual(b.kb, [null, null]); assert.deepEqual(b.dipotong, [null, null]);
  assert.ok(K.badan(null, P).every(x => x.spt === null && x.koreksi === null));
});

test('laporan klien: kalimat hasil, tugas, dan kesimpulan', () => {
  assert.equal(K.hasilKlien({ spt: null }, null, 1000, 'Maret'), 'SPT belum ada');
  assert.equal(K.hasilKlien({ spt: 1, koreksi: 500 }, null, 1000, 'Maret'), 'Sesuai. SPT Maret belum ada');
  assert.equal(K.hasilKlien({ spt: 1, koreksi: 0 }, { koreksi: 5e6 }, 1000, ''), 'Pajak sama, dasar pengenaannya berbeda');
  assert.equal(K.hasilKlien({ spt: 1, koreksi: -5e6 }, null, 1000, ''), 'Ada koreksi');
  assert.match(K.tugasKlien({ jalur: 'setor', st: 'lewat', bayar: 5 }), /kekurangannya/); assert.match(K.tugasKlien({ jalur: 'lapor', st: 'lewat' }), /BPE/);
  assert.match(K.tugasKlien({ jalur: 'lapor', st: 'telat', sanksi: 100000 }), /terlambat.*STP/); assert.equal(K.tugasKlien({ jalur: 'setor', st: 'tepat', sanksi: 0 }), ''); assert.equal(K.tugasKlien({ jalur: 'setor', st: 'nanti', sanksi: 0 }), '');
  const x = { masa: 'Maret 2026', ada: true, belum: [], koreksi: 0 };
  assert.match(K.simpulKlien(x)[0], /Tidak ada koreksi\. Angka SPT sesuai/); assert.match(K.simpulKlien({ ...x, ada: false })[0], /belum bisa disimpulkan/);
  assert.match(K.simpulKlien({ ...x, koreksi: 2, buka: 1, putus: 1, lewat: 3, sanksi: '100.000' })[0], /Ada 2 koreksi: 1 masih kami periksa, 1 sedang diperbaiki\..*3 kewajiban.*Rp100\.000/);
});

test('bulan berurutan diringkas', () => { assert.deepEqual(K.rentang([5, 3, 4, 8, 10, 11]), [[3, 5], [8, 8], [10, 10], [11, 11]]); assert.deepEqual(K.rentang([]), []); });
