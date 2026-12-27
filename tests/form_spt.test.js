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

const N = global.FormSpt.uni;
test('Unifikasi: jumlah per pasal, total, DTP, dan pembetulan', () => {
  const r = N.hitung({ 'K23:411124-100': [null, 100, null, null, 70], P23: [null, null, 30], 'K42:411128-100': [10, 0], 'K42:411128-404': [null, 5], 'K22:411122-100': [null, 8], 'K22:411122-900': [null, 2], P22: [null, null, 1] });
  assert.deepEqual(r['K23:411124-100'], [null, 100, null, 70, 70, 0]);
  assert.deepEqual(r.P23, [null, 100, 30, 70, 70, 0]);
  assert.deepEqual(r.P42, [10, 5, null, 15, null, null], 'KJS di luar daftar formulir tetap dihitung');
  assert.equal(r['K22:411122-100'][3], null, 'DTP di antara beberapa KJS tidak ditebak');
  assert.equal(r.P22[3], 9);
  assert.deepEqual(r.T, [10, 115, 31, 94, 70, null]);
  assert.deepEqual(N.nilai(r), { pph23: 70, pph42: 15, pph22: 9, pph26: 0 });
  assert.ok(Object.values(N.hitung({})).flat().every(v => v === null));
});
test('Unifikasi: bukti potong masuk ke pasal dan kode jenis setorannya', () => {
  assert.deepEqual(['28-403-02', '28-410-01', '29-101-01', '22-100-01', '24-104-01', '27-100-01'].map(k => N.pasalDari(k, 'PPh 23')), ['42', '15', '15', '22', '23', '26']);
  assert.deepEqual(['PPh Pasal 4 ayat (2)', 'PPh 4(2)', 'PPh Pasal 15', 'PPh Pasal 22', 'PPh 23', 'x'].map(j => N.pasalDari('', j)), ['42', '42', '15', '22', '23', '']);
  const { rinci, tebak } = N.dariLampiran({ D1A: [{ jenis: 'PPh 23', pph: 100, kjs: '411124-100', fas: 'PPh Ditanggung Pemerintah' }, { kop: '28-403-02', pph: 50 }], D1B: [{ kop: '27-100-01', pph: 20, kjs: '110' }], D2A: [{ kop: '28-402-01', pph: 7, kjs: '411128402' }] });
  assert.equal(tebak, 1);
  assert.deepEqual([rinci['K23:411124-100'][1], rinci.P23[2], rinci['K42:411128-403'][1], rinci['K26:411127-110'][1], rinci['K42:411128-402'][0]], [100, 100, 50, 20, 7]);
});
test('Unifikasi: semua format Excel dibaca balik, dan baris tanpa jenis pajak ditolak', () => {
  for (const f of Object.keys(N.LAMPIRAN)) {
    const K = N.LAMPIRAN[f].kolom, isi = k => (k[2] === 'rp' ? 100 : k[2] === 'pct' ? 2 : k[2] === 'tgl' ? '05-10-2026' : { kop: '24-104-01', jenis: 'PPh Pasal 23', kjs: '411124-100', status: 'NORMAL' }[k[0]] || k[0]), r = N.dariTabel(f, [K.map(k => k[1]), K.map(isi)]);
    assert.deepEqual(r.salah, []);
    assert.deepEqual(r.rows, [{ ...(f === 'L1' ? { jenis: 'PPh 23' } : {}), ...Object.fromEntries(K.map(k => [k[0], k[2] === 'tgl' ? '2026-10-05' : k[0] === 'jenis' ? 'PPh 23' : isi(k)])) }], f);
  }
  const r = N.dariTabel('D1A', [['Nomor Bukti Potong', 'Tanggal', 'NPWP Pemotong', 'Nama Pemotong', 'Jenis PPh', 'DPP', 'PPh Dipotong'], ['A1', '2026-10-05', '1', 'PT', 'PPh 23', 1000, 20], ['A2', '2026-10-05', '1', 'PT', '', 1000, 20]]);
  assert.deepEqual([r.rows.length, r.rows[0].pph, r.rows[0].no], [1, 20, 'A1']);
  assert.match(r.salah[0], /baris 3 \(jenis pajak/);
});
test('Unifikasi: SPT normal tidak punya angka karena pembetulan, walau kolom telah disetor tertulis 0', () => {
  const r = N.hitung({ 'K42:411128-100': [0, 0, null, 0, 0, 0], 'K42:411128-403': [null, 100, null, null, null, null] });
  assert.equal(r.P42[5], null);
  assert.equal(r['K42:411128-100'][5], null);
  const b = N.hitung({ 'K42:411128-403': [null, 100, null, null, 0], 'K23:411124-100': [null, 50, null, null, 20] });
  assert.deepEqual([b.P42[5], b.P23[5]], [100, 30], 'pembetulan: pasal yang dulu 0 tetap dihitung');
});
test('PPN: SPT normal tidak punya angka karena pembetulan, walau PPN sebelumnya tertulis 0', () => {
  const F = global.FormSpt;
  assert.equal(F.hitung({ IA4: [null, null, 700], IIIF: [null, null, 0] }).IIIG[2], null);
  assert.equal(F.hitung({ IA4: [null, null, 700], IIIF: [null, null, 200] }).IIIG[2], 500);
});

const G = global.FormSpt.p21;
test('PPh 21/26: rumus Induk, pembetulan, dan angka utama', () => {
  const r = G.hitung({ B1: [900], B2: [1000], C1: [50], B5: [0] });
  assert.deepEqual([r.B4[0], r.C4[0], r.B6[0], r.BD[0]], [-100, 50, null, null]);
  assert.deepEqual(G.nilai(r), { pph: 950 });
  assert.equal(G.hitung({ B1: [900], B5: [700] }).B6[0], 200);
  assert.deepEqual(G.rumus({ B1: [900], B2: [0], B3: [0], B4: [800] }).map(x => [x.k, x.tertulis, x.seharusnya]), [['B4', 800, 900]]);
  assert.ok(Object.values(G.hitung({})).flat().every(v => v === null));
});
test('PPh 21/26: L-II tidak ikut dijumlahkan, DTP dipisah, L-III dibagi per pasal', () => {
  const lamp = { L1A: [{ bruto: 100, pph: 5 }, { bruto: 40, pph: 2, fas: 'DTP' }], L1B: [{ bruto: 60, pph: -1 }], L2: [{ bruto: 999, pph: 99 }], L3: [{ kop: '27-100-99', bruto: 10, pph: 2 }, { jenis: 'PPh Pasal 21', bruto: 20, pph: 1 }] };
  assert.deepEqual(G.dariLampiran(lamp).rinci, { B1: [5], BD: [2], C1: [2] });
  assert.equal(G.bruto(lamp), 230);
  assert.equal(G.bruto({ L2: lamp.L2 }), null);
});
test('PPh 21/26: semua format Excel dibaca balik', () => {
  for (const f of Object.keys(G.LAMPIRAN)) {
    const K = G.LAMPIRAN[f].kolom, isi = k => (k[2] === 'rp' ? 100 : k[2] === 'pct' ? 2 : k[2] === 'tgl' ? '31-10-2026' : { kop: '21-100-07', jenis: 'PPh 21', status: 'NORMAL' }[k[0]] || k[0]), r = G.dariTabel(f, [K.map(k => k[1]), K.map(isi)]);
    assert.deepEqual(r, { salah: [], rows: [Object.fromEntries(K.map(k => [k[0], k[2] === 'tgl' ? '2026-10-31' : isi(k)]))] }, f);
  }
});
