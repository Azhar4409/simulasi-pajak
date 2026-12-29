'use strict';
/* TAX-06: buku vs Coretax, penyebab selisih, penjelasan, usulan koreksi, dan penjagaan core. */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
require('../tax.js');
require('../web/pajak-inti.js');
require('../web/cocok-coretax.js');
const CC = globalThis.CocokCoretax, PI = globalThis.PajakInti;

const D = (id, m, mitra, v, x = {}) => ({ id, tgl: `2026-${String(m).padStart(2, '0')}-10`, m, mitra, no: '', v, ...x });
const R = (no, m, nama, v, x = {}) => ({ no, tgl: `2026-${String(m).padStart(2, '0')}-10`, m, nama, v, ...x });
const O = { no: d => d.no, rno: r => r.no, v: d => d.v, rv: r => r.v, sama: (d, r) => d.mitra === r.nama, tanpaNama: d => d.mitra === '–', md: d => d.m, mr: r => r.m };
/* penyebab satu masa; `luar` = pajak di buku yang tidak berdokumen, `spt` = angka SPT bila berbeda dari daftarnya */
function periksa(m, docs, rows, { luar = 0, spt, ambang = 1000 } = {}) {
  const h = CC.pasangkan(docs, rows, O), jml = L => L.filter(x => x.m === m).reduce((s, x) => s + x.v, 0);
  const buku = jml(docs) + luar, coretax = spt ?? jml(rows);
  const A = CC.sebab({ masa: m, buku, coretax, ambang, D: docs, R: rows, ...h, adaDaftar: rows.some(r => r.m === m) });
  assert.ok(Math.abs(A.sebab.reduce((s, x) => s + x.efek, 0) + A.sisa - (buku - coretax)) < 1e-6, 'jumlah penyebab harus sama dengan selisih');
  return A;
}
const jenis = A => A.sebab.map(s => [s.jenis, s.efek]);

test('dokumen yang sama persis tidak menjadi penyebab', () => {
  const A = periksa(8, [D(1, 8, 'A', 110000), D(2, 8, 'B', 220000, { no: '0400-26.11' })], [R('X1', 8, 'A', 110000), R('04002611', 8, 'Nama lain', 220000)]);
  assert.deepEqual([A.sebab, A.sama, A.sisa], [[], 2, 0]);
});

test('setiap penyebab dipisah dan jumlahnya sama dengan selisih', () => {
  const docs = [D(1, 8, 'A', 110000), D(2, 8, 'B', 500000), D(3, 8, 'C', 70000), D(4, 7, 'E', 90000), D(5, 8, 'F', 40000)];
  const rows = [R('1', 8, 'A', 165000), R('2', 8, 'D', 330000), R('3', 9, 'C', 70000, { tgl: '2026-09-02' }), R('4', 8, 'E', 90000), R('5', 8, 'F', 40000)];
  const A = periksa(8, docs, rows, { luar: 25000, spt: 640000 });
  assert.deepEqual(jenis(A), [['buku', 500000], ['coretax', -330000], ['masa', -90000], ['masa', 70000], ['nilai', -55000], ['induk', 10000]]);
  assert.equal(A.sama, 1);
  assert.deepEqual(A.sebab.filter(s => s.jenis === 'masa').map(s => s.lain), [7, 9]);
});

test('nomor dobel di daftar dan transaksi yang mirip di buku ditandai', () => {
  const A = periksa(8, [D(1, 8, 'A', 110000), D(2, 8, 'A', 110000)], [R('77', 8, 'A', 110000), R('99', 8, 'Z', 5000), R('9-9', 8, 'Z', 5000)]);
  assert.deepEqual(jenis(A), [['dobel-buku', 110000], ['dobel-coretax', -5000], ['dobel-coretax', -5000]]);
});

test('nomor berbeda dengan nilai sama hanya catatan, tidak mengubah selisih', () => {
  const A = periksa(8, [D(1, 8, 'A', 110000, { no: '111' })], [R('222', 8, 'A', 110000)]);
  assert.deepEqual(jenis(A), [['nomor', 0]]);
});

test('tagihan bulanan yang nilainya sama dipasangkan di masanya sendiri', () => {
  const docs = [7, 8, 9].map(m => D(m, m, 'Sewa', 100000)), rows = [R('b', 8, 'Sewa', 100000), R('c', 9, 'Sewa', 100000)];
  const h = CC.pasangkan(docs, rows, O);
  assert.deepEqual(h.pairs.map(p => [p.d.m, p.r.m]), [[8, 8], [9, 9]]);
  assert.deepEqual(h.dU.map(d => d.m), [7]);
});

test('pasangan meragukan tidak dianggap pasti', () => {
  const dua = CC.pasangkan([D(1, 8, 'A', 100), D(2, 8, 'A', 200)], [R('1', 8, 'A', 900)], O).pairs[0];
  assert.deepEqual([dua.how, dua.yakin], ['mirip', false]);
  const jauh = CC.pasangkan([D(1, 8, 'A', 10000000)], [R('1', 8, 'A', 300000)], O).pairs[0];
  assert.equal(jauh.yakin, false, 'nilai yang jauh berbeda tidak bisa langsung dikoreksi');
  const tanpa = CC.pasangkan([D(1, 8, '–', 5000)], [R('1', 8, 'A', 5000)], O).pairs[0];
  assert.deepEqual([tanpa.how, tanpa.yakin], ['tanpa nama', false]);
  assert.equal(CC.pasangkan([D(1, 8, '–', 5000), D(2, 8, '–', 5000)], [R('1', 8, 'A', 5000)], O).pairs.length, 0);
});

test('tanpa daftar Coretax hanya menebak bila jawabannya satu', () => {
  const docs = [D(1, 8, 'A', 110000), D(2, 8, 'B', 220000), D(3, 8, 'C', 500000)];
  const cek = (L, spt) => CC.sebab({ masa: 8, buku: L.reduce((s, d) => s + d.v, 0), coretax: spt, ambang: 1000, D: L, R: [], pairs: [], dU: L, rU: [], adaDaftar: false });
  assert.deepEqual(cek(docs, 500000).mungkin.map(d => d.id), [1, 2]);
  const kembar = [...docs, D(4, 8, 'E', 110000)];
  assert.deepEqual(cek(kembar, 830000).mungkin, [], 'dua transaksi bernilai sama: tidak ditebak');
  assert.equal(cek(docs, 500000).sisa, 330000);
});

test('batas selisih bisa diatur dan divalidasi', () => {
  const r = { b: 101000, c: 100000 };
  assert.equal(CC.status(r, null, 1000).st, 'Sama');
  assert.equal(CC.status(r, null, 999).st, 'Beda');
  assert.equal(CC.ambang(undefined), 1000);
  assert.equal(CC.ambang(-5), 1000);
  assert.equal(CC.periksaAmbang('2500'), 2500);
  for (const x of ['', '0', '-1', '1,5', 'abc', '1000001']) assert.throws(() => CC.periksaAmbang(x), /batas selisih/);
  assert.equal(CC.status({ b: 5, c: null }, null, 1000).st, 'Belum lapor');
});

test('penjelasan hanya berlaku untuk selisih yang dijelaskan', () => {
  const d = { kat: 'Pembulatan', teks: 'Beda pembulatan faktur', selisih: 5000, oleh: 'Uji', waktu: 'kini' };
  assert.throws(() => CC.jelaskan(null, { ...d, kat: '' }), /alasan/);
  assert.throws(() => CC.jelaskan(null, { ...d, teks: 'ok' }), /minimal/);
  const p = CC.jelaskan('catatan lama', d);
  assert.equal(p.riwayat.length, 2);
  assert.equal(CC.status({ b: 105000, c: 100000 }, p, 1000).st, 'Dijelaskan');
  const berubah = CC.status({ b: 190000, c: 100000 }, p, 1000);
  assert.deepEqual([berubah.st, berubah.basi], ['Beda', true]);
  assert.equal(CC.status({ b: 105000, c: 100000 }, 'catatan lama', 1000).basi, true, 'catatan lama tanpa nilai harus ditinjau');
  const c = CC.cabut(p, { oleh: 'Uji' });
  assert.deepEqual([CC.status({ b: 105000, c: 100000 }, c, 1000).st, c.riwayat.length], ['Beda', 3]);
});

test('usulan koreksi seimbang dan dibaca lagi oleh mesin pajak dengan nilai yang tepat', () => {
  const jual = { dpp: 1000000, pajak: 110000, J: [['1122-01', 1110000, 0], ['4002-01', 0, 1000000], ['2191-01', 0, 110000]] };
  const beli = { dpp: 1000000, pajak: 110000, J: [['5317-01', 1000000, 0], ['1423-01', 110000, 0], ['1101-02', 0, 1110000]] };
  const biaya = { dpp: 1000000, pajak: 20000, J: [['5317-01', 1000000, 0], ['2191-05', 0, 20000], ['1101-02', 0, 980000]] };
  const baca = jl => { assert.equal(jl.reduce((s, b) => s + b[1] - b[2], 0), 0); return PI.bacaDokumen({ jenis: 'Lain', sub: 'Jurnal koreksi', src: CC.SUMBER, tgl: '2026-08-10', jl }); };
  for (const f of [1.2, 0.8]) {
    const r = { dpp: 1000000 * f, pajak: 110000 * f }, dt = Math.round(110000 * (f - 1));
    assert.deepEqual(baca(CC.koreksi('ppnK', jual, r)).ppnK, { dpp: Math.round(1000000 * (f - 1)), ppn: dt });
    assert.deepEqual(baca(CC.koreksi('ppnM', beli, r)).ppnM, { dpp: Math.round(1000000 * (f - 1)), ppn: dt });
    const p = baca(CC.koreksi('pph', biaya, { dpp: 1000000, pajak: 20000 * f }, '23')).pph;
    assert.deepEqual(p.map(x => [x.jenis, x.pph]), [['PPh 23', Math.round(20000 * (f - 1))]]);
  }
  /* DPP nilai lain 11/12 di Coretax bukan perbedaan omzet */
  assert.equal(baca(CC.koreksi('ppnK', jual, { dpp: 1100000, pajak: 132000 })).ppnK.dpp, 200000);
  assert.throws(() => CC.koreksi('ppnK', jual, jual), /sudah sama/);
  assert.deepEqual(CC.koreksi('ppnM', beli, { dpp: 1000000, pajak: 100000 }).map(b => b[0]), ['1423-01', '2102-01'], 'kas tidak diubah oleh koreksi');
});

/* ---------- core ---------- */
async function core(isi = {}) {
  const { createWebBookApi } = await import(pathToFileURL(path.join(__dirname, '../src/core/web-book.mjs')).href);
  const rows = new Map(), user = { id: 'u1', username: 'uji', companyIds: ['c1'] };
  let larang = '';
  const auth = { assertCompanyAccess: async (_c, p) => { if (p === larang) throw Object.assign(new Error('ditolak'), { code: 'PERMISSION_DENIED' }); return user; }, assertPermission: async () => user };
  const store = { get: async (_s, key) => rows.get(key), put: async (_s, row) => { rows.set(row.id, structuredClone(row)); }, list: async () => [...rows.values()] };
  const api = createWebBookApi({ store, auth, companies: { update: async () => {} }, clock: () => Date.parse('2027-03-14T05:00:00Z') });
  let rev = 0;
  const simpan = async b => { rev = await api.save('c1', b, rev); };
  const buku = (x = {}) => ({ v: 1, docs: [{ id: 1, jenis: 'Penjualan', tgl: '2026-08-10' }], drafts: [], setup: { nama: 'PT Uji' }, ...isi, ...x });
  await simpan(buku());
  return { buku, simpan, salah: (b, pesan) => assert.rejects(() => api.save('c1', b, rev), pesan), tolak: p => { larang = p; }, api };
}

test('core: koreksi tidak bisa melewati kotak verifikasi dan butuh izin menyetujui', async () => {
  const c = await core(), K = { id: 2, jenis: 'Lain', sub: 'Jurnal koreksi', src: 'Buku vs Coretax', ref: 1, tgl: '2026-08-10', jl: [] }, asal = c.buku().docs[0];
  await c.salah(c.buku({ docs: [asal, K] }), /Kotak verifikasi/);
  await c.simpan(c.buku({ drafts: [K] }));
  c.tolak('transaction:approve');
  await c.salah(c.buku({ docs: [asal, K] }), { code: 'PERMISSION_DENIED' });
  c.tolak('');
  await c.simpan(c.buku({ docs: [asal, K] }));
  await c.simpan(c.buku({ docs: [asal, K], setup: { nama: 'PT Uji', npwp: '1' } }));
});

test('core: periode terkunci tetap menolak koreksi', async () => {
  const setup = { nama: 'PT Uji', kunci: '2026-08-31' }, c = await core({ setup });
  const K = { id: 2, jenis: 'Lain', sub: 'Jurnal koreksi', src: 'Buku vs Coretax', ref: 1, tgl: '2026-08-10', jl: [] };
  await c.simpan(c.buku({ drafts: [K] }));
  await c.salah(c.buku({ docs: [c.buku().docs[0], K] }), /dikunci/);
});

test('core: penjelasan butuh izin, isinya lengkap, dan riwayatnya tidak bisa dihapus', async () => {
  const c = await core(), p1 = CC.jelaskan(null, { kat: 'Lainnya', teks: 'Penjelasan pertama', selisih: 5000 });
  const isi = q => c.buku({ cocok: { jelas: { '8|ppnK': q } } });
  await c.salah(isi({ teks: 'ok', selisih: 1, riwayat: [{}] }), /belum lengkap/);
  await c.salah(isi({ teks: 'tanpa nilai selisih', riwayat: [{ a: 1 }] }), /belum lengkap/);
  c.tolak('tax:update');
  await c.salah(isi(p1), { code: 'PERMISSION_DENIED' });
  c.tolak('');
  await c.simpan(isi(p1));
  await c.salah(isi({ ...p1, teks: 'Diganti diam-diam' }), /Riwayat/);
  await c.salah(c.buku({ cocok: {} }), /tidak boleh dihapus/);
  await c.simpan(isi(CC.jelaskan(p1, { kat: 'Lainnya', teks: 'Penjelasan kedua', selisih: 7000 })));
  await c.simpan(c.buku({ cocok: { jelas: { '8|ppnK': CC.cabut(CC.jelaskan(p1, { kat: 'Lainnya', teks: 'Penjelasan kedua', selisih: 7000 }), {}) } } }));
  const depan = { 2027: { cocok: { jelas: { '1|ppnK': { teks: 'x', selisih: 1, riwayat: [{ a: 1 }] } } } } };
  await c.salah(c.buku({ cocok: { jelas: { '8|ppnK': CC.cabut(CC.jelaskan(p1, { kat: 'Lainnya', teks: 'Penjelasan kedua', selisih: 7000 }), {}) } }, tahunBuku: depan }), /belum lengkap/);
});

test('core: batas selisih divalidasi, butuh izin pengaturan, dan perubahannya dicatat', async () => {
  const c = await core(), atur = v => c.buku({ setup: { nama: 'PT Uji', ambangPajak: v } });
  for (const v of [-1, 1.5, '1000', 2000000]) await c.salah(atur(v), /tidak valid/);
  c.tolak('company:update');
  await c.salah(atur(5000), { code: 'PERMISSION_DENIED' });
  c.tolak('');
  await c.simpan(atur(5000));
  assert.deepEqual((await c.api.taxHistory('c1'))[0].changes, [{ key: 'ambangPajak', from: '', to: 5000 }]);
});

test('uji kewajiban: tanpa angka Coretax tidak pernah disebut cocok', () => {
  const h = d => global.CocokCoretax.hasilUji({ b: 0, c: null, st: 'Tidak ada', perlu: false, berakhir: true, ...d });
  assert.deepEqual([h({ b: 5, st: 'Belum lapor' }), h({ perlu: true }), h({}), h({ b: 5, berakhir: false }), h({ b: 5, c: 5, st: 'Sama' }), h({ b: 5, c: 9000, st: 'Beda' }), h({ b: 5, c: 9000, st: 'Dijelaskan' }), h({ c: 0, st: 'Sama', perlu: true }), h({ c: 0, st: 'Sama' })],
    ['belum', 'belum', 'tidak', 'nanti', 'cocok', 'beda', 'jelas', 'cocok', 'tidak']);
});

test('retur berpasangan dengan nota retur, uang muka mengurangi faktur pelunasan', () => {
  const x = (id, tgl, dpp, extra) => ({ id, tgl, mitra: 'PT A', jenis: 'Lain', no: '', dpp, ppn: dpp * .11, ...extra }), masa = d => +d.tgl.slice(5, 7);
  const L = [x(1, '2026-01-07', 5e6, { um: { arah: 'J' }, no: 'DP-1' }), x(2, '2026-01-10', 54e6, { jenis: 'Penjualan', no: 'INV-1' }), x(3, '2026-01-11', -5e6, { um: { arah: 'J', pakai: 1 }, potJ: 'Penjualan', potRef: 'INV-1' }), x(4, '2026-01-15', -4.5e6, { retur: { arah: 'J' }, no: 'RJ-1' }), x(5, '2026-02-02', -1e6, { um: { pakai: 1 }, potJ: 'Penjualan', potRef: 'INV-1' })];
  const D1 = CC.dokFaktur(L, masa);
  assert.deepEqual(D1.map(d => [d.id, Math.round(d.ppn)]), [[1, 550000], [2, 5390000], [4, -495000]]);
  assert.equal(Math.round(L[1].ppn), 5940000, 'transaksi asal tidak ikut berubah');
  const B = [['F1', '2026-01-07', 5e6], ['F2', '2026-01-10', 49e6], ['NR', '2026-01-15', -4.5e6]].map(([no, tgl, dpp]) => ({ no, tgl, nama: 'PT A', dpp, ppn: dpp * .11 }));
  const O2 = { no: d => d.nfp, rno: r => r.no, v: d => d.ppn, rv: r => r.ppn, sama: (d, r) => d.mitra === r.nama, tanpaNama: () => false, md: masa, mr: masa };
  assert.deepEqual(CC.pasangkan(D1, B, O2).pairs.map(p => [p.d.id, p.r.no]).sort(), [[1, 'F1'], [2, 'F2'], [4, 'NR']]);
  /* nilai minus tidak pernah dipasangkan dengan faktur biasa */
  assert.equal(CC.pasangkan([D1[2]], [B[0]], O2).pairs.length, 0);
  assert.match(CC.saran({ jenis: 'buku', efek: -1, d: { v: -1 } }, 'ppnM'), /nota retur/);
  assert.match(CC.saran({ jenis: 'coretax', efek: 1, r: { v: -1 } }, 'ppnK'), /retur penjualan/);
});

test('tindak lanjut: keputusan diperiksa, riwayat disimpan, status mengikuti selisih', () => {
  const d = { putusan: 'dua', sebab: 'Sewa Februari belum dipotong', siapa: 'Rina', batas: '2026-04-15', selisih: 500000, oleh: 'Uji', waktu: 'w1' };
  assert.throws(() => CC.putuskan(null, { ...d, putusan: '' }), /keputusan/); assert.throws(() => CC.putuskan(null, { ...d, putusan: 'toString' }), /keputusan/);
  assert.throws(() => CC.putuskan(null, { ...d, sebab: 'ok' }), /minimal/); assert.throws(() => CC.putuskan(null, { ...d, siapa: ' ' }), /mengerjakan/); assert.throws(() => CC.putuskan(null, { ...d, batas: '15/4' }), /Batas/);
  const a = CC.putuskan(null, d), s = (ada, v, r, h = '2026-04-01') => CC.statusTL(ada, v, r, h, 1000);
  assert.deepEqual([s(true, 5e5, null), s(true, 5e5, a), s(true, 5e5, a, '2026-04-16'), s(true, 7e5, a), s(false, 0, a), s(false, 0, null)], ['belum', 'proses', 'lewat', 'tinjau', 'selesai', '']);
  const b = CC.putuskan(a, { ...d, putusan: 'jelas', siapa: '' }); assert.equal(b.riwayat.length, 2); assert.equal(b.batas, ''); assert.equal(s(true, 5e5, b, '2027-01-01'), 'jelas');
  const c = CC.batalkan(b, { oleh: 'Uji', waktu: 'w2' }); assert.equal(c.riwayat.length, 3); assert.equal(s(true, 5e5, c), 'belum'); assert.equal(s(false, 0, c), '');
});
