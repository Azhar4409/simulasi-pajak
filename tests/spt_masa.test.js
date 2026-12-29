'use strict';
/* TAX-05: tahap SPT Masa, nomor resmi, dan penjagaan core. */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
require('../web/spt-masa.js');
const SM = globalThis.SptMasa;

const PPN = 'SPT Masa PPN', UNI = 'SPT Masa PPh Unifikasi';
const NILAI = { dppK: 1000000, ppnK: 110000, dppM: 400000, ppnM: 44000 };
const BANTU = { npwp: '0123456789012345', akhirMasa: '2026-08-31', hariIni: '2026-12-14', dikunci: true, oleh: 'Uji', waktu: 'kini', bpeDipakai: () => false, billingDipakai: () => false };
/* satu SPT yang disimpan seperti di aplikasi */
function alat(isi = {}) {
  const s = { jenis: PPN, masa: 8, alur: {}, spt: null, nilai: { ...NILAI }, kb: 66000, disetor: 0, contoh: false, ...isi };
  const baca = () => SM.baca(s);
  const lakukan = (aksi, d, b) => {
    const h = SM.ubah(baca(), aksi, d || {}, { ...BANTU, ...b });
    s.alur = { ...s.alur, [h.kunci]: h.rec };
    if (h.spt !== undefined) s.spt = h.spt;
    return baca();
  };
  return { s, baca, lakukan };
}
const LAPOR = (bpe = 'BPE-0001/2026', x = {}) => ({ tgl: '2026-09-20', bpe, nilai: { ...NILAI }, konfirmasi: true, ...x });

test('tahap berurutan; XML atau pembayaran saja tidak membuat SPT dilaporkan', () => {
  const { s, baca, lakukan } = alat();
  assert.equal(baca().status, 'draft');
  assert.throws(() => lakukan('unggah', { tgl: '2026-09-10', konfirmasi: true }), /siap ekspor/);
  assert.throws(() => lakukan('lapor', LAPOR()), /diunggah/);
  assert.equal(lakukan('siap').status, 'siap');
  s.disetor = 66000;
  assert.deepEqual([baca().status, baca().lunas], ['siap', 'lunas'], 'sudah dibayar tetap belum diunggah');
  assert.throws(() => lakukan('unggah', { tgl: '2026-09-10' }), /diterima Coretax/);
  assert.equal(lakukan('unggah', { tgl: '2026-09-10', konfirmasi: true }).status, 'bayar');
  assert.throws(() => lakukan('lapor', LAPOR('')), /BPE/);
  assert.throws(() => lakukan('lapor', LAPOR('BPE-CONTOH-08')), /BPE/);
  assert.throws(() => lakukan('lapor', LAPOR(undefined, { konfirmasi: false })), /sudah dilaporkan/);
  assert.throws(() => lakukan('lapor', LAPOR(undefined, { tgl: '2026-09-09' })), /lebih awal/);
  assert.throws(() => lakukan('lapor', LAPOR(undefined, { tgl: '2027-01-01' })), /di depan/);
  assert.throws(() => lakukan('lapor', LAPOR(), { bpeDipakai: () => true }), /sudah dipakai/);
  const r = lakukan('lapor', LAPOR());
  assert.deepEqual([r.status, s.spt.lapor, s.spt.bpe, r.riwayat.map(h => h.ke)], ['lapor', '2026-09-20', 'BPE-0001/2026', ['siap', 'unggah', 'lapor']]);
});

test('SPT kurang bayar tidak bisa dicatat lapor tanpa setoran; kompensasi diperhitungkan', () => {
  const { s, lakukan } = alat();
  lakukan('siap'); lakukan('unggah', { tgl: '2026-09-10', konfirmasi: true });
  assert.throws(() => lakukan('lapor', LAPOR()), /kurang bayar Rp66\.000/);
  s.kompensasi = 66000; s.kb = 0;
  assert.equal(lakukan('lapor', LAPOR()).lunas, 'nihil');
});

test('data yang wajib, masa berjalan, dan bukti potong draft menahan SPT', () => {
  const { lakukan } = alat({ jenis: UNI, nilai: { pph: 10000 }, kb: 10000 });
  assert.throws(() => lakukan('siap', {}, { bupotDraft: 2 }), /2 bukti potong masih draft/);
  assert.throws(() => lakukan('siap', {}, { npwp: '' }), /NPWP/);
  assert.throws(() => lakukan('siap', {}, { hariIni: '2026-08-31' }), /belum berakhir/);
  assert.equal(lakukan('siap', {}, { draf: 3, dikunci: false }).status, 'siap', 'yang hanya perlu dilihat tidak menahan');
});

test('ditolak harus beralasan dan bisa diajukan lagi', () => {
  const { lakukan } = alat({ kb: 0, nilai: { ...NILAI, ppnM: 110000 } });
  assert.throws(() => lakukan('tolak', { alasan: 'salah NPWP' }), /sudah diunggah/);
  lakukan('siap'); lakukan('unggah', { tgl: '2026-09-10', konfirmasi: true });
  assert.throws(() => lakukan('tolak', {}), /alasan/);
  assert.equal(lakukan('tolak', { alasan: 'NPWP pembeli tidak valid' }).status, 'tolak');
  assert.equal(lakukan('siap').status, 'siap');
});

test('pembetulan menyimpan versi lama dan tanggal lapor pertama; menghapusnya mengembalikan versi lama', () => {
  const { s, baca, lakukan } = alat({ disetor: 66000 });
  lakukan('siap'); lakukan('unggah', { tgl: '2026-09-10', konfirmasi: true }); lakukan('lapor', LAPOR());
  s.nilai = { ...NILAI, ppnK: 220000 };
  assert.deepEqual(baca().beda, ['ppnK']);
  assert.throws(() => lakukan('betul', {}), /alasan/);
  let r = lakukan('betul', { alasan: 'penjualan tertinggal' });
  assert.deepEqual([r.pb, r.status, s.spt.bpe], [1, 'draft', 'BPE-0001/2026'], 'SPT normal tetap tercatat dilaporkan');
  lakukan('siap'); lakukan('unggah', { tgl: '2026-11-01', konfirmasi: true });
  r = lakukan('lapor', LAPOR('BPE-0002/2026', { tgl: '2026-11-02', nilai: s.nilai }));
  assert.deepEqual([r.status, r.pb, s.spt.lapor, s.spt.tglPb, s.spt.lama.length, s.spt.lama[0].nilai.ppnK], ['lapor', 1, '2026-09-20', '2026-11-02', 1, 110000]);
  assert.throws(() => lakukan('hapus-lapor', {}), /alasan/);
  r = lakukan('hapus-lapor', { alasan: 'salah ketik' });
  assert.deepEqual([r.status, s.spt.bpe, s.spt.nilai.ppnK, s.spt.lama.length], ['draft', 'BPE-0001/2026', 110000, 0]);
});

test('catatan lama tanpa BPE atau dengan BPE karangan tidak disebut dilaporkan', () => {
  assert.equal(alat({ spt: { jenis: PPN, masa: 8, lapor: '2026-09-20', nilai: NILAI, bpe: '' } }).baca().status, 'nobpe');
  const palsu = alat({ spt: { jenis: PPN, masa: 8, lapor: '2026-09-20', nilai: NILAI, bpe: 'BPE-CONTOH-08' }, disetor: 66000 });
  assert.equal(palsu.baca().status, 'nobpe');
  assert.equal(palsu.lakukan('lapor', LAPOR()).status, 'lapor');
  assert.equal(palsu.s.spt.lama, undefined, 'nomor karangan tidak disimpan sebagai versi');
});

test('kode billing 15 angka, tidak kembar, dan bisa dihapus dengan riwayat', () => {
  const { lakukan } = alat();
  assert.throws(() => lakukan('billing', { kode: '123', pajak: 'PPN', nilai: 1 }), /15 angka/);
  assert.throws(() => lakukan('billing', { kode: '123456789012345', pajak: 'PPN', nilai: 0 }), /nilai/);
  assert.throws(() => lakukan('billing', { kode: '123456789012345', pajak: 'PPN', nilai: 1 }, { billingDipakai: () => true }), /sudah dicatat/);
  let r = lakukan('billing', { kode: '1234 5678 9012 345', pajak: 'PPN', nilai: 66000 });
  assert.deepEqual([r.status, r.lunas, r.billing[0].kode], ['draft', 'belum', '123456789012345'], 'kode billing belum berarti dibayar');
  r = lakukan('hapus-billing', { i: 0 });
  assert.deepEqual([r.billing.length, r.riwayat.length], [0, 2]);
});

test('nomor dari Coretax hanya diisi bila pasangannya tidak meragukan', () => {
  const o = { no: d => d.nfp, rno: r => r.nfp, v: d => d.ppn, rv: r => r.ppn, pola: /^\d{17}$/ };
  const n = i => '0400260000000000' + i;
  const D = [{ id: 1, mitra: 'A', ppn: 100 }, { id: 2, mitra: 'B', ppn: 200 }, { id: 3, mitra: 'B', ppn: 200 }, { id: 4, mitra: 'C', ppn: 300, nfp: n(9) }, { id: 5, mitra: 'D', ppn: 400 }];
  const R = [{ nama: 'A', ppn: 100, nfp: n(1) }, { nama: 'B', ppn: 200, nfp: n(2) }, { nama: 'C', ppn: 300, nfp: n(3) }, { nama: 'D', ppn: 450, nfp: n(4) }];
  const h = SM.nomorPasti([{ d: D[0], r: R[0], st: 'Sama' }, { d: D[1], r: R[1], st: 'Sama' }, { d: D[3], r: R[2], st: 'Sama' }, { d: D[4], r: R[3], st: 'Beda nilai' }], D, R, o);
  assert.deepEqual([h.isi, h.ragu.map(d => d.id)], [[{ id: 1, no: n(1) }], [2, 5]]);
});

/* ---------- core ---------- */
async function core() {
  const { createWebBookApi } = await import(pathToFileURL(path.join(__dirname, '../src/core/web-book.mjs')).href);
  const rows = new Map(), user = { id: 'u1', username: 'uji', companyIds: ['c1'] };
  let larang = '';
  const auth = { assertCompanyAccess: async (_c, p) => { if (p === larang) throw Object.assign(new Error('ditolak'), { code: 'PERMISSION_DENIED' }); return user; }, assertPermission: async () => user };
  const store = { get: async (_s, key) => rows.get(key), put: async (_s, row) => { rows.set(row.id, structuredClone(row)); }, list: async () => [...rows.values()] };
  const api = createWebBookApi({ store, auth, companies: { update: async () => {} }, clock: () => Date.parse('2027-03-14T05:00:00Z') });
  let rev = 0;
  return { simpan: async b => { rev = await api.save('c1', b, rev); }, salah: (b, pesan) => assert.rejects(() => api.save('c1', b, rev), pesan), tolak: p => { larang = p; } };
}
const buku = (isi = {}) => ({ v: 1, docs: [], drafts: [], setup: { nama: 'PT Uji' }, ...isi });
const SPT = (x = {}) => ({ id: 1, jenis: PPN, masa: 8, lapor: '2026-09-20', nilai: NILAI, bpe: 'BPE-0001/2026', ...x });
const K = `${PPN}|8|0`;
const alur = (st, x = {}, n = 1) => ({ st, riwayat: Array.from({ length: n }, (_, i) => ({ ke: st, i })), ...x });

test('core: dilaporkan wajib ber-BPE, masa tidak dobel, nomor BPE tidak kembar', async () => {
  const c = await core();
  await c.simpan(buku());
  await c.salah(buku({ spt: [SPT({ bpe: '' })] }), /tanpa nomor BPE/);
  await c.salah(buku({ sptAlur: { [K]: alur('lapor', { bpe: 'BPE-0001/2026' }) } }), /tanpa nomor BPE/);
  await c.salah(buku({ spt: [SPT({ lapor: '2026-08-31' })] }), /Tanggal lapor/);
  await c.salah(buku({ spt: [SPT({ lapor: '2027-04-01' })] }), /Tanggal lapor/);
  await c.salah(buku({ spt: [SPT(), SPT({ id: 2, bpe: 'BPE-0002/2026' })] }), /dua kali/);
  await c.salah(buku({ spt: [SPT(), SPT({ id: 2, masa: 7 })] }), /sudah dipakai/);
  await c.salah(buku({ spt: [SPT()], tahunBuku: { 2027: { spt: [SPT({ masa: 1, lapor: '2027-02-20' })] } } }), /sudah dipakai/);
  await c.simpan(buku({ spt: [SPT()], sptAlur: { [K]: alur('lapor', { bpe: 'BPE-0001/2026' }) } }));
  c.tolak('tax:update');
  await assert.rejects(() => c.simpan(buku({ spt: [], sptAlur: {} })), { code: 'PERMISSION_DENIED' });
});

test('core: angka SPT yang sudah dilaporkan hanya berubah lewat pembetulan', async () => {
  const c = await core(), baru = { ...NILAI, ppnK: 1 };
  await c.simpan(buku({ spt: [SPT()] }));
  await c.salah(buku({ spt: [SPT({ nilai: baru })] }), /pembetulan/);
  const pb = SPT({ nilai: baru, bpe: 'BPE-0002/2026', pb: 1, tglPb: '2026-11-02', lama: [{ pb: 0, bpe: 'BPE-0001/2026', lapor: '2026-09-20', nilai: NILAI }] });
  await c.simpan(buku({ spt: [pb] }));
  await c.simpan(buku({ spt: [SPT()] }));
});

test('core: urutan tahap, riwayat, dan kode billing dijaga, juga di tahun buku berikutnya', async () => {
  const c = await core(), kosong = globalThis.structuredClone(buku()), D = [{ id: 1, jenis: 'Penjualan', tgl: '2026-08-10' }];
  const buku2 = x => ({ ...kosong, docs: D, ...x });
  await c.simpan(buku2({ tahunBuku: { 2027: { sptAlur: { [`${PPN}|1|0`]: alur('siap') } } } }));
  await c.salah(buku2(), /Riwayat SPT/, 'tahun buku berikutnya tidak bisa dihilangkan');
  await c.simpan(buku());
  await c.salah(buku({ sptAlur: { [K]: alur('unggah') } }), /siap ekspor/);
  await c.simpan(buku({ sptAlur: { [K]: alur('siap') } }));
  await c.salah(buku2({ sptAlur: {} }), /Riwayat SPT/);
  await c.salah(buku({ sptAlur: { [K]: { st: 'unggah', riwayat: [{ ke: 'x' }, {}] } } }), /Riwayat SPT/);
  const b = kode => ({ billing: [{ kode, pajak: 'PPN', nilai: 1 }] });
  await c.salah(buku({ sptAlur: { [K]: alur('siap', b('123'), 2) } }), /billing/);
  const ok = alur('siap', { ...b('123456789012345'), riwayat: [{ ke: 'siap', i: 0 }, { ke: 'siap', i: 1 }] });
  await c.salah(buku({ sptAlur: { [K]: ok }, tahunBuku: { 2027: { sptAlur: { [`${PPN}|1|0`]: alur('draft', b('123456789012345')) } } } }), /sudah dicatat/);
  await c.simpan(buku({ sptAlur: { [K]: ok } }));
});

test('core: NTPN tidak dipakai dua setoran, tetapi satu setoran boleh memuat beberapa pajak', async () => {
  const c = await core();
  const S = (id, x) => ({ id, jenis: 'Lain', sub: 'Bayar pajak', pajak: 'PPh 23', masa: 8, tgl: '2026-09-10', ntpn: 'A1B2C3D4E5F6G7H8', ...x });
  await c.simpan(buku({ docs: [S(1), S(2, { pajak: 'PPh 4(2)' })] }));
  await c.salah(buku({ docs: [S(1), S(2, { pajak: 'PPh 4(2)' }), S(3)] }), /NTPN/);
  await c.salah(buku({ docs: [S(1), S(2, { pajak: 'PPh 4(2)' }), S(3, { masa: 7, tgl: '2026-10-10' })] }), /NTPN/);
});

test('kelengkapan dokumen: yang diminta hanya yang ada kewajibannya, berkas saja belum berarti lengkap', () => {
  const st = d => global.SptMasa.statusDokumen({ mulai: '2026-06-30', due: '2026-07-20', hariIni: '2026-07-10', ...d }).st;
  assert.equal(st({ perlu: false }), 'tidak');
  assert.equal(st({ perlu: true }), 'belum');
  assert.equal(st({ perlu: true, hariIni: '2026-07-21' }), 'lewat');
  assert.equal(st({ perlu: true, hariIni: '2026-06-30' }), 'tunggu');
  assert.equal(st({ perlu: true, berkas: true, hariIni: '2026-07-21' }), 'catat');
  assert.equal(st({ perlu: true, kurang: 'Kurang BPE' }), 'kurang');
  assert.equal(st({ perlu: true, ada: true, berkas: true }), 'lengkap');
});

test('lampiran Excel diterima hanya bila isinya memang buku kerja Excel', async () => {
  const { readFile, XLSX } = await import('../server/lampiran.mjs');
  const data = isi => `data:${XLSX};base64,${Buffer.from(isi, 'latin1').toString('base64')}`;
  assert.equal(readFile(data('PK\x03\x04....xl/workbook.xml')).mime, XLSX);
  assert.throws(() => readFile(data('PK\x03\x04....word/document.xml')), /tidak sesuai/);
  assert.throws(() => readFile(data('<html>')), /tidak sesuai/);
});

test('monitoring: warna mengikuti batas waktu, dan masa yang belum berakhir belum ditagih', () => {
  const st = d => global.SptMasa.statusMonitor({ tgl: '', akhir: '2026-06-30', due: '2026-07-20', hariIni: '2026-07-10', ...d });
  assert.deepEqual([st({ hariIni: '2026-06-30' }), st({}), st({ hariIni: '2026-07-20' }), st({ hariIni: '2026-07-21' }), st({ tgl: '2026-07-20' }), st({ tgl: '2026-07-21' })], ['nanti', 'segera', 'segera', 'lewat', 'tepat', 'telat']);
});

test('buktiSetor: kekurangan yang sudah ada di SPT ber-BPE tinggal dicatat buktinya', () => {
  const b = x => { const h = SM.buktiSetor({ bpe: 'BPE-1', lapor: '2026-03-18', normal: 0, pembetulan: null, wajib: 500000, k9: 0, k8: 0, ...x }); return [h.b9, h.b8]; };
  assert.deepEqual(b({ normal: 165000, wajib: 165000, k9: 165000 }), [165000, 0]);
  assert.deepEqual(b({ k8: 500000 }), [0, 0], 'tidak ada di SPT');
  assert.deepEqual(b({ k8: 500000, pembetulan: 500000 }), [0, 500000], 'ada di pembetulan');
  assert.deepEqual(b({ k8: 500000, pembetulan: 200000 }), [0, 0], 'pembetulan masih kurang');
  assert.deepEqual([b({ k9: 9, normal: 9, bpe: ' ' }), b({ k9: 9, normal: 9, lapor: '' }), b({ k9: 9, normal: null })], [[0, 0], [0, 0], [0, 0]]);
});
