'use strict';
/* TAX-09: PPh Badan, kredit pajak, syarat PPh final 0,5%, angsuran PPh 25, dan penjagaan core. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
vm.runInThisContext(read('tax.js'), { filename: 'tax.js' });
require('../web/pph-badan.js');
const PB = globalThis.PphBadan;
const h = (x = {}) => PB.hitung({ tahun: 2026, skema: 'umum', fiskal: 100e6, omzet: 2e9, ...x });

/* ---------- tarif ---------- */
test('tarif dipilih menurut tahun pajak', () => {
  assert.deepEqual([2019, 2020, 2022, 2026].map(t => PB.aturan(t).tarif), [0.25, 0.22, 0.22, 0.22]);
  assert.equal(h({ tahun: 2019, omzet: 60e9 }).pph, 25e6);
  assert.equal(h({ omzet: 60e9 }).pph, 22e6);
  assert.equal(PB.aturan(2005), null);
});
test('fasilitas Pasal 31E: penuh sampai Rp4,8 M, sebagian sampai Rp50 M, tidak ada di atasnya', () => {
  assert.deepEqual([h().fas, h().pph], [100e6, 11e6]);
  assert.equal(h({ omzet: 4.8e9 }).pph, 11e6);
  const s = h({ fiskal: 3e9, omzet: 30e9 });
  assert.deepEqual([s.fas, s.pph], [480e6, 480e6 * 0.11 + 2520e6 * 0.22]);
  assert.equal(h({ omzet: 50e9 }).fas, 9.6e6);
  assert.equal(h({ omzet: 50e9 + 1 }).fas, 0);
});
test('batas Pasal 31E memakai seluruh penghasilan, bukan hanya penjualan', () => {
  assert.equal(h({ omzet: 4.5e9, bruto: 6e9 }).fas, 80e6);
  assert.equal(h({ omzet: 49e9, bruto: 51e9 }).fas, 0);
  assert.equal(h({ omzet: 2e9, bruto: 1e9 }).bruto, 2e9);
});
test('PKP dibulatkan ke bawah ke ribuan dan rugi menghasilkan pajak nihil', () => {
  assert.equal(h({ fiskal: 10000999 }).pkp, 10000000);
  assert.deepEqual([h({ fiskal: -5e6 }).pkp, h({ fiskal: -5e6 }).pph, h({ fiskal: -5e6, kredit: { pph25: 1e6 } }).p29], [0, 0, -1e6]);
});

/* ---------- rugi dan kredit ---------- */
test('rugi tertua dipakai dulu, yang lewat lima tahun hangus', () => {
  const r = h({ rugi: { 2020: 50e6, 2021: 30e6, 2024: 90e6 } });
  assert.equal(r.komp, 100e6);
  assert.deepEqual(r.rugi.rinci.map(x => [x.tahun, x.berlaku, x.dipakai, x.sisa]), [[2020, false, 0, 0], [2021, true, 30e6, 0], [2024, true, 70e6, 20e6]]);
  assert.deepEqual([r.rg, r.pph], [120e6, 0]);
  assert.equal(h({ rugi: { 2026: 5e6, 2027: 5e6 } }).komp, 0);
});
test('kredit pajak: PPh 25, 22, 23, dan potongan lain mengurangi pajak terutang', () => {
  const r = h({ kredit: { pph25: 3e6, pph22: 1e6, pph23: 2e6, lain: 5e5 } });
  assert.deepEqual([r.kredit, r.dipotong, r.p29], [6.5e6, 3.5e6, 4.5e6]);
  assert.equal(h({ kredit: { pph25: 15e6 } }).p29, -4e6);
});
test('angsuran PPh 25 tahun berikutnya tidak mengurangkan PPh 25 yang sudah dibayar', () => {
  assert.equal(PB.angsuran(h({ kredit: { pph25: 9e6, pph23: 5e6 } })), 5e5);
  assert.equal(PB.angsuran(h({ kredit: { pph23: 50e6 } })), 0);
  assert.equal(PB.angsuran(h({ skema: 'final' })), 0);
});

/* ---------- PPh final ---------- */
test('skema final: pajak dari omzet, rugi dan PPh 23 tidak mengurangi', () => {
  const r = h({ skema: 'final', rugi: { 2025: 9e6 }, kredit: { pph25: 1e6, pph23: 2e6 }, finalSetor: 4e6 });
  assert.deepEqual([r.pph, r.kredit, r.p29, r.komp, r.lebihPotong], [10e6, 4e6, 6e6, 0, 2e6]);
  assert.equal(h({ skema: 'final', fiskal: -1e6 }).pph, 10e6);
});
test('orang pribadi: bebas sampai Rp500 juta setahun, dan tarif umum progresif', () => {
  const omzet = Array(13).fill(100e6);
  assert.deepEqual(PB.finalBulan(2026, omzet, true).slice(1, 8), [0, 0, 0, 0, 0, 5e5, 5e5]);
  assert.equal(PB.finalBulan(2026, omzet, false)[1], 5e5);
  const lintas = []; lintas[1] = 450e6; lintas[2] = 100e6;
  assert.equal(PB.finalBulan(2026, lintas, true)[2], 250000);
  assert.equal(h({ op: true }).pph, 60e6 * 0.05 + 40e6 * 0.15);
  assert.equal(h({ op: true, omzet: 400e6 }).final, 0);
});
const L = x => PB.layakFinal({ tahun: 2026, bentuk: 'PT', daftar: '2024-02-01', omzetLalu: 2e9, ...x });
test('jangka waktu PPh final menurut PP 55/2022 Pasal 59', () => {
  assert.deepEqual([L().boleh, L().sampai], [true, 2026]);
  assert.deepEqual([L({ daftar: '2023-05-01' }).boleh, L({ daftar: '2023-05-01' }).sampai], [false, 2025]);
  assert.equal(L({ bentuk: 'CV', daftar: '2023-06-20' }).sampai, 2026);
  assert.equal(L({ bentuk: 'CV', daftar: '2023-06-20', tahun: 2027 }).boleh, false);
  /* contoh penjelasan Pasal 69: terdaftar 2016 dihitung sejak 2018; terdaftar 2019 sampai 2021 */
  assert.equal(L({ bentuk: 'CV', daftar: '2016-08-04', tahun: 2022 }).sampai, 2021);
  assert.equal(L({ daftar: '2019-01-24', tahun: 2022 }).sampai, 2021);
});
test('peralihan PP 20/2026', () => {
  for (const bentuk of ['PT', 'CV', 'Firma', 'BUMDes']) {
    assert.equal(L({ bentuk, daftar: '2026-04-22', omzetLalu: null }).boleh, false);
    assert.equal(L({ bentuk, daftar: '2026-04-21', omzetLalu: null }).boleh, true);
  }
  /* contoh penjelasan Pasal II huruf b: koperasi terdaftar 2023 tetap boleh sampai 2029 */
  const kop = t => L({ bentuk: 'Koperasi', daftar: '2023-06-16', tahun: t }).boleh;
  assert.deepEqual([2026, 2027, 2029, 2030].map(kop), [true, true, true, false]);
  assert.equal(L({ bentuk: 'Koperasi', daftar: '2018-06-16' }).boleh, false);
  assert.equal(L({ bentuk: 'Koperasi', daftar: '2028-06-16', tahun: 2031 }).sampai, 2031);
  assert.deepEqual([L({ bentuk: 'PT Perorangan', daftar: '' }).boleh, L({ bentuk: 'Orang pribadi', daftar: '' }).sampai], [true, null]);
});
test('syarat PPh final: omzet tahun lalu, pilihan tarif umum, dan data yang kurang', () => {
  assert.equal(L({ omzetLalu: 4.8e9 }).boleh, true);
  assert.equal(L({ omzetLalu: 4.8e9 + 1 }).boleh, false);
  assert.equal(L({ umumSejak: 2025 }).boleh, false);
  assert.equal(L({ umumSejak: 2027 }).boleh, true);
  assert.deepEqual([L({ daftar: '', omzetLalu: null }).boleh, L({ daftar: '', omzetLalu: null }).kurang], [null, ['tanggal terdaftar NPWP', 'omzet 2025']]);
  assert.equal(L({ daftar: '2027-01-01' }).boleh, null);
  assert.equal(L({ bentuk: 'Yayasan' }).boleh, false);
  assert.equal(L({ bentuk: '' }).boleh, null);
});
test('perbandingan skema setahun', () => {
  const a = PB.andai({ tahun: 2026, fiskal: 200e6, omzet: 2e9 });
  assert.deepEqual([a.umum.pph, a.final, a.pilih, a.hemat], [22e6, 10e6, 'final', 12e6]);
  assert.equal(PB.andai({ tahun: 2026, fiskal: 50e6, omzet: 2e9 }).pilih, 'umum');
});

/* ---------- satu hitungan di aplikasi, diuji lewat mesin buku ---------- */
const APP = read('web/app.js').replace(/\r\n/g, '\n');
const MULAI = 'S=TahunBuku.sajikan(load()||';
const MESIN = `${APP.slice(0, APP.indexOf(MULAI))}window.__muat=b=>{S=TahunBuku.sajikan(b,Y,tutupTahun);rebuild()};\n}`;
const jurnal = (id, tgl, jl, x = {}) => ({ id, jenis: 'Lain', sub: 'Jurnal umum', pre: 'JU', tgl, no: `J${id}`, mitra: '–', ket: 'Uji', jl, ...x });
const setor = (id, tgl, masa, nilai, pajak = 'PPh 25', akun = '1423-03') => jurnal(id, tgl, [[akun, nilai, 0], ['1101-02', 0, nilai]], { sub: 'Bayar pajak', pajak, masa, ntpn: `NTPN${id}00000000` });
const bukuUji = (docs, setup = {}) => ({ v: 1, coaV: 2, pid: 'uji', setup: { nama: 'PT Uji', metode: 'Periodik', bentuk: 'PT', pkp: true, pph25: 0, saTgl: '2024-12-31', ...setup }, sa: {}, mitra: [], barang: [], aset: [], saInv: [], docs, drafts: [], spt: [], fiskal: {}, log: [] });
function mesin(book, pilih, sekarang = '2026-12-24') {
  const ctx = { console, setTimeout: () => 0, clearTimeout() {}, toast() {} };
  ctx.window = ctx;
  ctx.CoreLS = { get: () => null, set() {}, del() {}, akun: { peran: 'kons', nama: 'Uji' }, harus() {} };
  vm.createContext(ctx);
  for (const f of ['tax.js', 'web/pajak-inti.js', 'web/pph-badan.js', 'web/tahun-buku.js']) vm.runInContext(read(f), ctx, { filename: f });
  vm.runInContext(`TAHUN=TahunBuku.tanggal({pertama:2025,pilih:${pilih},sekarang:new Date('${sekarang}T09:00:00')})`, ctx);
  vm.runInContext(MESIN, ctx, { filename: 'web/app.js' });
  ctx.__muat(vm.runInContext(`(${JSON.stringify(book)})`, ctx));
  return ctx.SIM;
}
const jual = (id, tgl, v) => jurnal(id, tgl, [['1101-02', v, 0], ['4002-01', 0, v]]);
test('buku: potongan pelanggan ikut dikreditkan, setoran Desember tahun lalu tidak', () => {
  const S = mesin(bukuUji([jual(1, '2026-03-01', 100e6), setor(2, '2026-01-10', 0, 700000), setor(3, '2026-04-10', 3, 500000),
    jurnal(4, '2026-05-01', [['1101-02', 49e6, 0], ['1423-05', 1e6, 0], ['4002-01', 0, 50e6]]),
    jurnal(5, '2026-05-02', [['2191-03', 300000, 0], ['1423-05', 0, 300000]])]), 2026), B = S.badan(S.POS);
  assert.deepEqual([B.fiskal, B.kreditRinci.pph25, B.kreditRinci.pph23, B.pph, B.p29], [150e6, 500000, 1e6, 16.5e6, 15e6]);
});
test('buku: PPh 4(2) yang dipotong pihak lain bukan kredit PPh Badan', () => {
  const S = mesin(bukuUji([jurnal(1, '2026-05-01', [['1101-02', 45e6, 0], ['1423-02', 5e6, 0], ['4002-01', 0, 50e6]], { sub: 'Jurnal universal', jlm: [{}, { auto: 'PPh', side: 'dipot', pphJ: 'PPh 4(2)', pph: 5e6 }, {}] })]), 2026);
  assert.equal(S.badan(S.POS).kredit, 0);
});
test('buku: PPh 25 Desember yang dibayar Januari dikreditkan di tahun pajaknya', () => {
  const S = mesin(bukuUji([jual(1, '2025-03-01', 100e6), setor(2, '2026-01-10', 0, 700000)]), 2025);
  assert.equal(S.badan(S.POS).kredit, 700000);
  assert.equal(S.badan('2025-11-30').kredit, 0);
});
test('buku: skema final memakai omzet per bulan dan rugi tahun final tidak dibawa', () => {
  const docs = [jual(1, '2025-03-01', 100e6), jurnal(2, '2025-04-01', [['5321-01', 130e6, 0], ['1101-02', 0, 130e6]]), setor(3, '2025-04-10', 3, 500000, 'PPh final 0,5%', '5399-02'), jual(4, '2026-02-01', 80e6)];
  const F = mesin(bukuUji(docs, { skema: 'final' }), 2025), B = F.badan(F.POS);
  assert.deepEqual([B.skema, B.pph, B.kredit, B.p29], ['final', 500000, 500000, 0]);
  assert.equal(F.bayarRows().find(r => r.pajak === 'PPh final 0,5%' && r.masa === 3).v, 500000);
  const rugi = skema => { const S = mesin(bukuUji(docs, { skema }), 2026); return S.badan(S.POS).rg; };
  assert.deepEqual([rugi('final'), rugi('umum') > 0], [0, true]);
});
test('tidak ada lagi tarif PPh Badan yang ditulis langsung di layar', () => {
  assert.ok(!/fas\*0\.11|\?1250000:0|1250000\*12/.test(APP));
});

/* ---------- core ---------- */
test('core: isian skema pajak diperiksa, butuh izin, dan tercatat di riwayat pajak', async () => {
  const { createWebBookApi } = await import(pathToFileURL(path.join(ROOT, 'src/core/web-book.mjs')).href);
  const rows = new Map(), store = { get: async (s, id) => rows.get(id), put: async (s, row) => { rows.set(row.id, structuredClone(row)); }, list: async () => [...rows.values()] };
  let larang = '';
  const boleh = async p => { if (p === larang) throw Object.assign(new Error('ditolak'), { code: 'PERMISSION_DENIED' }); return { id: 'u', username: 'u', companyIds: ['c1'] }; };
  const api = createWebBookApi({ store, auth: { assertCompanyAccess: (c, p) => boleh(p), assertPermission: boleh }, companies: { update: async () => {} }, clock: () => Date.parse('2026-12-24T05:00:00Z') });
  const buku = (setup, x = {}) => ({ v: 1, docs: [], drafts: [], setup: { nama: 'PT Uji', ...setup }, ...x });
  let rev = await api.save('c1', buku({}), 0);
  const salah = (b, pesan) => assert.rejects(() => api.save('c1', b, rev), pesan);
  await salah(buku({ skema: 'bebas' }), /Skema PPh/);
  await salah(buku({ wpTgl: '2027-01-01' }), /terdaftar/);
  await salah(buku({ wpTgl: '1 Jan' }), /terdaftar/);
  await salah(buku({ umumSejak: '2025' }), /Tahun mulai/);
  await salah(buku({}, { tahunBuku: { 2026: { setup: { skema: 'x' } } } }), /Skema PPh/);
  const sah = buku({ skema: 'final', wpTgl: '2024-01-02', umumSejak: 2027 });
  larang = 'company:update';
  await salah(sah, { code: 'PERMISSION_DENIED' });
  larang = '';
  rev = await api.save('c1', sah, rev);
  const riwayat = JSON.stringify([...rows.values()]);
  assert.ok(['wpTgl', 'umumSejak', 'skema'].every(k => riwayat.includes(`"key":"${k}"`)));
});
