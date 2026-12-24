'use strict';
/* TAX-03: bukti potong dari transaksi memakai mesin sungguhan dari web/app.js, lalu penjagaan core. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const APP = read('web/app.js').replace(/\r\n/g, '\n');
const ENGINE = APP.slice(0, APP.indexOf('S=TahunBuku.sajikan(load()||')) + 'S=load()||Object.assign(genSeed(),{pid:"contoh"});rebuild();\n}';

const memory = {};
const ctx = { console, setTimeout: () => 0, clearTimeout() {}, toast() {} };
ctx.window = ctx;
ctx.CoreLS = { get: k => (k in memory ? memory[k] : null), set: (k, v) => { memory[k] = v; }, del: k => { delete memory[k]; }, akun: { peran: 'kons', nama: 'Uji' }, harus() {}, hapus() {} };
vm.createContext(ctx);
for (const file of ['tax.js', 'web/pajak-inti.js', 'web/bukti-potong.js', 'web/pph-badan.js', 'web/tahun-buku.js']) vm.runInContext(read(file), ctx, { filename: file });
vm.runInContext(ENGINE, ctx, { filename: 'web/app.js' });
const BP = ctx.BuktiPotong;
const plain = value => JSON.parse(JSON.stringify(value));

const NPWP = '0123456789012345', NIK = '3171234567890123';
const KOP = { '5317-01': '24-104-06', '5315-02': '28-403-02', '5069-01': '28-403-02 / 24-100-02', '5101-02': '24-104-xx' };
let id = 0;
const biaya = (kat, harga, pphJ, pphT, extra = {}) => ({ id: ++id, jenis: 'Biaya', kat, tgl: '2026-08-10', mitra: 'PT Jasa', no: `N-${id}`, cara: 'Bank', pphJ, pphT, lines: [{ brg: 'Jasa', qty: 1, harga, ppn: false }], ...extra });
const gl = (jl, extra = {}) => ({ id: ++id, jenis: 'Lain', sub: 'Jurnal manual', pre: 'JU', src: 'Upload GL', tgl: '2026-08-10', mitra: 'PT Jasa', no: `GL-${id}`, ket: '', jl, ...extra });
const CEK = { npwp: NPWP, hariIni: '2026-12-14' };

function buku(docs, extra = {}) {
  const S = ctx.SIM.S;
  Object.assign(S, { pid: 'uji', docs: [], drafts: [], spt: [], aset: [], sa: {}, mitra: [{ n: 'PT Jasa', id: NPWP, p: 'Pemasok' }], barang: [], bupot: {}, pegawai: [] }, extra);
  S.setup = { nama: 'PT Uji', npwp: NPWP, metode: 'Periodik', bentuk: 'PT', pkp: true, pph25: 0 };
  S.docs = docs;
  ctx.SIM.rebuild();
  const rows = () => BP.daftar({
    dokumen: ctx.SIM.docs.filter(x => !x.auto), catatan: S.bupot, mitra: n => S.mitra.find(m => m.n === n), pegawai: n => S.pegawai.find(p => p.n === n),
    gaji: x => (extra.gaji || {})[x.id] || [], teksKop: a => KOP[a] || ''
  });
  const lakukan = (r, aksi, d) => {
    const h = BP.ubah(r, aksi, d || {}, { ...CEK, oleh: 'Uji', waktu: 'kini', pemakai: (no, q) => BP.pemakai(rows(), S.bupot, no, q) });
    S.bupot = { ...S.bupot, [r.kunci]: h.rec };
    if (h.nbp !== undefined) S.docs.find(x => x.id === r.id).nbp = h.nbp;
    ctx.SIM.rebuild();
    return rows().find(z => z.kunci === r.kunci);
  };
  return { S, rows, lakukan };
}
const wajib = r => plain(BP.periksa(r, CEK).filter(p => p.berat === 'wajib').map(p => p.kunci));
const TERBIT = no => ({ no, tgl: '2026-08-31', konfirmasi: true });

test('bukti potong diambil dari form biaya dan jurnal, jumlahnya sama dengan rekap pajak', () => {
  const { rows } = buku([
    biaya('5317-01', 500000, 'PPh 23', 0.02), biaya('5315-02', 2000000, 'PPh 4(2)', 0.1),
    gl([['5317-01', 1000000, 0], ['2191-05', 0, 20000], ['1101-02', 0, 980000]]),
    { ...biaya('5317-01', 100000), pphJ: '' },
    gl([['2191-05', 20000, 0], ['1101-02', 0, 20000]], { ket: 'Setor PPh 23 masa Agustus' })
  ]);
  const L = rows(), T = ctx.SIM.TX;
  assert.deepEqual(plain(L.map(r => [r.bukti, r.jenis, r.kop, r.dpp, r.pph, r.status])), [
    ['BPPU', 'PPh 23', '24-104-06', 500000, 10000, 'draft'], ['BPPU', 'PPh 4(2)', '28-403-02', 2000000, 200000, 'draft'], ['BPPU', 'PPh 23', '24-104-06', 1000000, 20000, 'draft']]);
  assert.equal(L.reduce((s, r) => s + r.pph, 0), T.pph23[8] + T.pph42[8]);
  assert.ok(L.every(r => !wajib(r).length));
});

test('draf, transaksi luar tahun, dan biaya tanpa potongan tidak punya bukti potong', () => {
  const { S, rows } = buku([biaya('5317-01', 500000, 'PPh 23', 0.02, { tgl: '2025-08-10' })]);
  S.drafts = [biaya('5317-01', 500000, 'PPh 23', 0.02)];
  ctx.SIM.rebuild();
  assert.equal(rows().length, 0);
});

test('kode objek tidak ditebak: yang bercabang mengikuti pasal, yang tidak pasti harus dipilih', () => {
  const { rows, lakukan } = buku([biaya('5069-01', 100000, 'PPh 23', 0.02), biaya('5101-02', 100000, 'PPh 23', 0.02), biaya('5999-01', 100000, 'PPh 23', 0.02)]);
  const [a, b, c] = rows();
  assert.deepEqual([a.kop, b.kop, c.kop], ['24-100-02', '', '']);
  assert.deepEqual(wajib(b), ['kop']);
  assert.throws(() => lakukan(b, 'siap'), /Kode objek pajak/);
  assert.throws(() => lakukan(b, 'kop', { kop: '28-403-02' }), /24-xxx-xx/);
  const pilih = lakukan(b, 'kop', { kop: '24-104-33' });
  assert.deepEqual([pilih.kop, wajib(pilih).length], ['24-104-33', 0]);
  assert.deepEqual(wajib(lakukan(c, 'kop', { kop: '24-102-01' })), ['tarif'], 'objek bertarif 15% dipotong 2%');
});

test('data tidak lengkap atau tarif tidak berlaku tidak bisa ditandai siap', () => {
  const { rows, lakukan } = buku([biaya('5317-01', 500000, 'PPh 23', 0.02, { mitra: 'PT Baru' }), biaya('5317-01', 500000, 'PPh 23', 0.03), biaya('5317-01', 500000, 'PPh 23', 0.02, { mitra: '–' })]);
  const [a, b, c] = rows();
  assert.deepEqual([wajib(a), wajib(b), wajib(c)], [['identitas'], ['tarif'], ['nama']]);
  for (const r of [a, b, c]) assert.throws(() => lakukan(r, 'siap'), /Belum lengkap/);
  assert.deepEqual(plain(BP.periksa(a, { ...CEK, npwp: '' }).map(p => p.kunci)), ['pemotong', 'identitas']);
});

test('nomor hanya dicatat setelah siap dan dikonfirmasi; nomor kembar ditolak', () => {
  const { S, rows, lakukan } = buku([biaya('5317-01', 500000, 'PPh 23', 0.02), biaya('5317-01', 700000, 'PPh 23', 0.02)]);
  let [a, b] = rows();
  assert.throws(() => lakukan(a, 'terbit', TERBIT('2600ABC001')), /Tandai siap dulu/);
  a = lakukan(a, 'siap'); b = lakukan(b, 'siap');
  assert.equal(a.no, '', 'siap tidak membuat nomor');
  assert.throws(() => lakukan(a, 'terbit', { ...TERBIT('2600ABC001'), konfirmasi: false }), /Coretax/);
  assert.throws(() => lakukan(a, 'terbit', TERBIT('12')), /minimal 6/);
  assert.throws(() => lakukan(a, 'terbit', { ...TERBIT('2600ABC001'), tgl: '2026-08-01' }), /lebih awal/);
  assert.throws(() => lakukan(a, 'terbit', { ...TERBIT('2600ABC001'), tgl: '2027-01-01' }), /di depan/);
  a = lakukan(a, 'terbit', TERBIT('2600 abc001'));
  assert.deepEqual([a.status, a.no, S.docs[0].nbp], ['terbit', '2600ABC001', '2600ABC001']);
  assert.throws(() => lakukan(b, 'terbit', TERBIT('2600ABC001')), /sudah dipakai/);
});

test('nomor yang diisi dari layar lain tidak disebut terbit sebelum dikonfirmasi', () => {
  const { rows, lakukan } = buku([biaya('5317-01', 500000, 'PPh 23', 0.02, { nbp: '2600XYZ009' })]);
  const r = rows()[0];
  assert.equal(r.status, 'nomor');
  assert.equal(lakukan(r, 'terbit', TERBIT('2600XYZ009')).status, 'terbit');
});

test('pembatalan butuh alasan, nomornya tidak bisa dipakai lagi, penggantinya mulai dari draft', () => {
  const { S, rows, lakukan } = buku([biaya('5317-01', 500000, 'PPh 23', 0.02)]);
  let r = lakukan(lakukan(rows()[0], 'siap'), 'terbit', TERBIT('2600AAA001'));
  assert.throws(() => lakukan(r, 'batal', { konfirmasi: true }), /alasan/);
  assert.throws(() => lakukan(r, 'batal', { alasan: 'salah nama' }), /Coretax/);
  r = lakukan(r, 'batal', { alasan: 'salah nama', konfirmasi: true });
  assert.deepEqual([r.status, r.no, S.docs[0].nbp, ctx.SIM.TX.pph23[8]], ['batal', '', '', 10000], 'PPh di buku tidak ikut berubah');
  r = lakukan(lakukan(r, 'draft'), 'siap');
  assert.throws(() => lakukan(r, 'terbit', TERBIT('2600AAA001')), /dibatalkan/);
  r = lakukan(r, 'terbit', TERBIT('2600AAA002'));
  assert.deepEqual(plain(r.rec.riwayat.map(h => h.ke)), ['siap', 'terbit', 'batal', 'draft', 'siap', 'terbit']);
});

test('transaksi yang berubah atau hilang sesudah terbit ditandai', () => {
  const { S, rows, lakukan } = buku([biaya('5317-01', 500000, 'PPh 23', 0.02)]);
  lakukan(lakukan(rows()[0], 'siap'), 'terbit', TERBIT('2600BBB001'));
  S.docs[0].lines[0].harga = 600000;
  ctx.SIM.rebuild();
  assert.deepEqual(plain(rows()[0].berubah), ['dasar pajak', 'nilai PPh']);
  S.docs = [];
  ctx.SIM.rebuild();
  assert.deepEqual(plain(BP.yatim(rows(), S.bupot).map(z => z.no)), ['2600BBB001']);
});

test('PPh 21: satu bukti potong per pegawai, nomor masing-masing', () => {
  const gaji = biaya('5311-01', 20000000, 'PPh 21', 0.02, { mitra: 'Karyawan' });
  const { S, rows, lakukan } = buku([gaji], {
    gaji: { [gaji.id]: [{ n: 'Ana', st: 'Tetap', ptkp: 'TK/0', b: 12000000, p: 300000 }, { n: 'Budi', st: 'Tetap', ptkp: 'K/1', b: 8000000, p: 100000 }] },
    pegawai: [{ n: 'Ana', nik: NIK, ptkp: 'TK/0', st: 'Tetap' }]
  });
  let [ana, budi] = rows();
  assert.deepEqual(plain([ana, budi].map(r => [r.bukti, r.nama, r.kop, r.dpp, r.pph])), [['BPMP', 'Ana', '21-100-01', 12000000, 300000], ['BPMP', 'Budi', '21-100-01', 8000000, 100000]]);
  assert.deepEqual([wajib(ana).length, wajib(budi)], [0, ['identitas', 'pegawai']]);
  ana = lakukan(lakukan(ana, 'siap'), 'terbit', TERBIT('2100ANA001'));
  assert.deepEqual([ana.status, rows()[1].status, S.docs[0].nbp], ['terbit', 'draft', undefined], 'nomor Ana tidak menempel ke Budi');
  const beda = buku([gaji], { gaji: { [gaji.id]: [{ n: 'Ana', st: 'Tetap', b: 1, p: 1 }, { n: 'Budi', st: 'Tetap', b: 1, p: 1 }] } }).rows();
  assert.equal(beda.length, 1);
  assert.ok(wajib(beda[0]).includes('rincian'));
});

/* ---------- core ---------- */
async function core() {
  const url = file => require('node:url').pathToFileURL(path.join(ROOT, 'src/core', file)).href;
  const { createWebBookApi, requiredPermissions } = await import(url('web-book.mjs'));
  const rows = new Map(), user = { id: 'u1', username: 'uji', companyIds: ['c1', 'c2'] };
  let izin = () => true;
  const auth = { assertCompanyAccess: async (_c, p) => { if (!izin(p)) throw Object.assign(new Error('ditolak'), { code: 'PERMISSION_DENIED' }); return user; }, assertPermission: async () => user };
  const store = { get: async (_s, key) => rows.get(key), put: async (_s, row) => { rows.set(row.id, structuredClone(row)); }, list: async () => [...rows.values()] };
  const api = createWebBookApi({ store, auth, companies: { update: async () => {} }, clock: () => Date.parse('2026-12-14T05:00:00Z') });
  return { api, requiredPermissions, tolak: p => { izin = q => q !== p; } };
}
const isi = (docs, bupot, setup = {}) => ({ v: 1, docs, drafts: [], setup: { nama: 'PT Uji', ...setup }, ...(bupot ? { bupot } : {}) });
const T1 = { id: 1, jenis: 'Biaya', tgl: '2026-08-10', pphJ: 'PPh 23', mitra: 'PT Jasa' }, T2 = { ...T1, id: 2 };
const siap = { st: 'siap', riwayat: [{ ke: 'siap' }] };
const terbit = (no, dari = siap) => ({ st: 'terbit', no, tgl: '2026-08-31', konfirmasi: true, riwayat: [...dari.riwayat, { ke: 'terbit', no }] });
const K1 = '1|PPh 23', K2 = '2|PPh 23';

test('core: izin pajak, urutan status, konfirmasi, dan riwayat dijaga tanpa bergantung layar', async () => {
  const { api, requiredPermissions, tolak } = await core();
  let rev = await api.save('c1', isi([T1, T2]), 0);
  assert.deepEqual(requiredPermissions(isi([T1]), isi([T1], { [K1]: siap })), ['company:write', 'tax:update']);
  const salah = (book, pesan) => assert.rejects(() => api.save('c1', book, rev), pesan);
  await salah(isi([T1, T2], { [K1]: terbit('2600AAA001', { riwayat: [] }) }), /ditandai siap/);
  await salah(isi([T1, T2], { '9|PPh 23': siap }), /sudah disetujui/);
  await salah(isi([T1, T2], { [K1]: { st: 'lapor', riwayat: [{}] } }), /tidak valid/);
  rev = await api.save('c1', isi([T1, T2], { [K1]: siap, [K2]: siap }), rev);
  await salah(isi([T1, T2], { [K1]: { ...terbit('2600AAA001'), konfirmasi: false }, [K2]: siap }), /dikonfirmasi/);
  await salah(isi([T1, T2], { [K1]: { ...terbit('2600AAA001'), riwayat: [{ ke: 'terbit' }, {}] }, [K2]: siap }), /Riwayat/);
  await salah(isi([T1, T2], { [K2]: siap }), /Riwayat/);
  const A = { ...T1, nbp: '2600AAA001' };
  rev = await api.save('c1', isi([A, T2], { [K1]: terbit('2600AAA001'), [K2]: siap }), rev);
  await salah(isi([A, T2], { [K1]: terbit('2600AAA001'), [K2]: terbit('2600aaa001') }), /sudah dipakai/);
  await salah(isi([A, { ...T2, nbp: '2600AAA001' }], { [K1]: terbit('2600AAA001'), [K2]: siap }), /sudah dipakai/);
  await salah(isi([T2], { [K1]: terbit('2600AAA001'), [K2]: siap }), /Batalkan bukti potongnya dulu/);
  tolak('tax:update');
  await assert.rejects(() => api.save('c1', isi([A, T2], { [K1]: terbit('2600AAA001'), [K2]: terbit('2600AAA002') }), rev), { code: 'PERMISSION_DENIED' });
});

test('core: bukti potong boleh dilengkapi saat periode terkunci, nomor sama di perusahaan lain tidak bentrok', async () => {
  const { api } = await core();
  const kunci = { kunci: '2026-08-31' };
  let rev = await api.save('c1', isi([T1], { [K1]: siap }), 0);
  rev = await api.save('c1', isi([T1], { [K1]: siap }, kunci), rev);
  rev = await api.save('c1', isi([{ ...T1, nbp: '2600AAA001' }], { [K1]: terbit('2600AAA001') }, kunci), rev);
  const lain = await api.save('c2', isi([T1], { [K1]: siap }), 0);
  await api.save('c2', isi([{ ...T1, nbp: '2600AAA001' }], { [K1]: terbit('2600AAA001') }), lain);
  const batal = { st: 'batal', riwayat: [...terbit('2600AAA001').riwayat, { ke: 'batal', no: '2600AAA001' }] };
  await assert.rejects(() => api.save('c1', isi([T1], { [K1]: batal }, kunci), rev), /Alasan/);
  batal.riwayat[2].alasan = 'salah nama';
  await api.save('c1', isi([T1], { [K1]: batal }, kunci), rev);
});

test('core: satu bukti potong bulanan boleh untuk beberapa pembayaran pegawai yang sama', async () => {
  const { api } = await core();
  const G = n => ({ id: n, jenis: 'Biaya', tgl: '2026-08-10', pphJ: 'PPh 21', mitra: 'Ana', nbp: '2100ANA001' });
  await api.save('c1', isi([G(1), G(2)]), 0);
  await assert.rejects(() => api.save('c1', isi([G(1), G(2), { ...G(3), mitra: 'Budi' }]), 1), /sudah dipakai/);
});
