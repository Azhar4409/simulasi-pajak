'use strict';
/* TAX-08: rekonsiliasi fiskal, penyusutan fiskal, keputusan, persetujuan, dan penjagaan core. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
require('node:vm').runInThisContext(`${fs.readFileSync(path.join(__dirname, '../tax.js'), 'utf8')}\nglobalThis.__kode=KODE_KOREKSI_FISKAL;`, { filename: 'tax.js' });
require('../web/rekon-fiskal.js');
const RF = globalThis.RekonFiskal;

const O = { oleh: 'Uji', waktu: 'kini', sampai: '2026-12-31' };
const T = { st: 'Diterima', kode: 'FPO-12', sifat: 'Beda tetap' };
const usul = (x = {}) => ({ id: 'kor:5321-01', a: '5321-01', n: 'Jamuan', v: 1000000, arah: 1, kode: 'FPO-12', ...x });
const desk = (trx, kata, x = {}) => usul({ id: `desk:${trx}:${kata}:5399-03`, a: '5399-03', baris: `${trx}:5399-03`, trx, ...x });
const satu = (u, putusan, o) => RF.terapkan([u], putusan, o)[0];

test('kode koreksi mengikuti PER-11/PJ/2025 dan arahnya', () => {
  assert.deepEqual(RF.KODE.map(k => k.kode).join(), 'FPO-01,FPO-02,FPO-04,FPO-05,FPO-06,FPO-07,FPO-08,FPO-09,FPO-10,FPO-11,FPO-12,FNE-01,FNE-02,FNE-03,FNE-04');
  assert.ok(RF.KODE.every(k => k.kode.startsWith(k.arah > 0 ? 'FPO' : 'FNE') && RF.SIFAT.includes(k.sifat) && k.dasar));
  assert.match(RF.kodeDari('FPO-08').nama, /Sanksi/);
  assert.match(RF.kodeDari('FPO-09').nama, /Penyusutan/);
});

/* ---------- penyusutan ---------- */
const garis = (a, y, m) => { const n = (y - +a.tgl.slice(0, 4)) * 12 + m - +a.tgl.slice(5, 7); return n >= 0 && n < a.u * 12 && !(a.sold && `${y}-${String(m).padStart(2, '0')}` >= a.sold.slice(0, 7)) ? a.h / a.u / 12 : 0; };
const aset = (x = {}) => ({ n: 'Laptop', ak: '1529-01', tgl: '2024-01-10', h: 48000000, u: 4, kel: 'Kelompok 1 (4 th)', ...x });
const hitung = (a, Y = 2026, metode = 'GL', bulan = 12) => RF.susut([a], { Y, bulan, dep: garis, metode: () => metode });
test('penyusutan garis lurus: umur pajak berbeda dari umur buku, dan berhenti saat umurnya habis', () => {
  assert.deepEqual([hitung(aset({ u: 2 }), 2025).kom, hitung(aset({ u: 2 }), 2025).fis], [24000000, 12000000]);
  assert.deepEqual([hitung(aset({ u: 2 }), 2026).kom, hitung(aset({ u: 2 }), 2026).fis], [0, 12000000]);
  assert.equal(hitung(aset(), 2028).fis, 0);
  assert.equal(hitung(aset({ tgl: '2026-07-20' })).fis, 6000000);
  assert.equal(hitung(aset({ tgl: '2026-07-20' }), 2026, 'GL', 6).fis, 0);
});
test('penyusutan saldo menurun menghabiskan sisa nilai buku di tahun terakhir', () => {
  const a = aset({ tgl: '2024-07-05', h: 100000000 }), per = [2024, 2025, 2026, 2027, 2028, 2029].map(y => hitung(a, y, 'SM').fis);
  assert.deepEqual(per.map(v => Math.round(v / 1000)), [25000, 37500, 18750, 9375, 9375, 0]);
  assert.ok(Math.abs(per.reduce((s, v) => s + v, 0) - a.h) < 50);
});
test('tanah tidak disusutkan, bangunan selalu garis lurus, golongan tidak dikenal memakai 16 tahun', () => {
  assert.equal(hitung(aset({ ak: '1521-01', kel: 'Tanah' })).fis, 0);
  assert.equal(hitung(aset({ ak: '1523-02', kel: 'Bangunan permanen (20 th)' }), 2026, 'SM').fis, 2400000);
  assert.equal(RF.umurFiskal({ u: 5 }), 16);
});
test('aset yang dijual berhenti disusutkan dan selisih nilai bukunya menjadi koreksi', () => {
  const r = hitung(aset({ u: 2, tgl: '2025-01-05', sold: '2026-07-10' }));
  assert.deepEqual([r.kom, r.fis], [12000000, 6000000]);
  /* akumulasi buku 36 juta, pajak 18 juta: laba penjualan di buku lebih besar 18 juta daripada menurut pajak */
  assert.equal(r.jual, -18000000);
  assert.equal(hitung(aset({ u: 2, tgl: '2025-01-05', sold: '2026-07-10' }), 2026, 'GL', 6).jual, 0);
});

/* ---------- status dan hitungan ---------- */
test('usulan belum dihitung sebelum diputuskan, kecuali yang pasti', () => {
  assert.equal(satu(usul(), {}).ikut, false);
  assert.deepEqual([satu(usul({ pasti: true }), {}).ikut, satu(usul({ pasti: true }), {}).otomatis], [true, true]);
  const L = RF.terapkan([usul(), usul({ id: 'kor:5409-01', a: '5409-01', v: 500000, pasti: true }), usul({ id: 'kor:4511-01', a: '4511-01', v: 200000, arah: -1, kode: 'FNE-01', pasti: true })], {});
  assert.deepEqual(RF.ringkas(L), { pos: 500000, neg: 200000, tetap: 300000, waktu: 0, perlu: 1 });
  assert.equal(RF.ringkas(RF.andai(L)).pos, 1500000);
});
test('nilai yang berubah setelah diputuskan harus ditinjau lagi', () => {
  const sebagian = RF.putuskan({}, usul(), { ...T, st: 'Diubah', nilai: '400000', alasan: 'Daftar nominatif tidak lengkap' }, O), P = { 'kor:5321-01': sebagian };
  assert.deepEqual([satu(usul(), P).nilai, satu(usul(), P).basi], [400000, false]);
  const naik = satu(usul({ v: 2000000 }), P);
  assert.deepEqual([naik.nilai, naik.basi, RF.perlu([naik]).length], [400000, true, 1]);
  const semua = { 'kor:5321-01': RF.putuskan({}, usul(), T, O) };
  assert.deepEqual([satu(usul({ v: 2000000 }), semua).nilai, satu(usul({ v: 2000000 }), semua).basi], [2000000, false]);
  assert.equal(satu(usul({ v: 300000 }), P, { sebagian: true }).nilai, 300000);
});
test('satu biaya tidak dikoreksi dua kali', () => {
  const akun = usul({ id: 'kor:5399-03', a: '5399-03' }), terima = u => RF.putuskan({}, u, T, O);
  const a = desk(7, 'pribadi'), b = desk(7, 'hadiah'), c = desk(8, 'pribadi');
  assert.equal(RF.terapkan([a, b, c], {}).length, 2, 'satu transaksi cukup diputuskan sekali');
  const dua = RF.terapkan([a, b, c], { [a.id]: terima(a), [b.id]: terima(b) });
  assert.deepEqual(dua.map(u => u.ikut), [true, false, false]);
  const penuh = RF.terapkan([akun, a, c], { [akun.id]: terima(akun), [a.id]: terima(a) });
  assert.equal(RF.ringkas(penuh).pos, 1000000);
  assert.equal(RF.ringkas(penuh).perlu, 0);
});
test('saldo akun yang berbalik memakai kode yang sesuai arahnya', () => {
  assert.equal(satu(usul({ arah: -1, kode: 'FPO-08' }), {}).kode, 'FNE-04');
});
test('kertas kerja per akun menjumlah ke laba buku dan laba fiskal', () => {
  const bal = { '4002-01': -10000000, '4511-01': -200000, '5001-01': 6000000, '5321-01': 1000000, '1101-01': 5 };
  const L = RF.terapkan([usul({ pasti: true }), usul({ id: 'kor:4511-01', a: '4511-01', v: 200000, arah: -1, kode: 'FNE-01', pasti: true }), usul({ id: 'jual', a: '', v: 300000, pasti: true })], {});
  const k = RF.kertasKerja(bal, L, a => a), r = RF.ringkas(L);
  assert.deepEqual([k.laba, k.pos, k.neg, k.fiskal], [3200000, 1300000, 200000, 4300000]);
  assert.equal(k.fiskal, k.laba + r.pos - r.neg);
  assert.equal(k.baris.find(b => b.a === '4511-01').fiskal, 0);
});

test('laba rugi komersial ke fiskal: tiap baris laba konsisten dengan koreksinya', () => {
  const bal = { '4002-01': -10000000, '5001-01': 6000000, '5311-01': 1500000, '5321-01': 1000000, '4511-01': -200000, '5409-01': 300000 };
  const L = RF.terapkan([usul({ pasti: true }), usul({ id: 'kor:5409-01', a: '5409-01', v: 300000, pasti: true }), usul({ id: 'kor:4511-01', a: '4511-01', v: 200000, arah: -1, kode: 'FNE-01', pasti: true }), usul({ id: 'jual', a: '', v: 50000, pasti: true })], {});
  const K = RF.kertasKerja(bal, L, a => a), B = RF.labaRugi(K), c = t => { const b = B.find(x => x.t === t); return [b.k, b.p, b.m, b.f]; };
  assert.deepEqual(c('Laba kotor'), [4000000, 0, 0, 4000000]);
  assert.deepEqual(c('Jumlah beban usaha'), [2500000, 1000000, 0, 1500000]);
  assert.deepEqual(c('5409-01'), [-300000, 300000, 0, 0]);
  assert.deepEqual(c('4511-01'), [200000, 0, 200000, 0]);
  assert.deepEqual(c('Laba (rugi) sebelum pajak'), [K.laba, K.pos, K.neg, K.fiskal]);
  for (const t of ['Laba kotor', 'Laba usaha', 'Laba (rugi) sebelum pajak']) { const [k, p, m, f] = c(t); assert.equal(f, k + p - m); }
});

test('laba rugi per baris lampiran: akun sebaris dijumlahkan, yang belum dipetakan tidak hilang', () => {
  const bal = { '4002-01': -9000, '4002-02': -1000, '5313-01': 700, '5313-02': 300, '5399-03': 50 };
  const K = RF.kertasKerja(bal, RF.terapkan([usul({ id: 'kor:5313-01', a: '5313-01', v: 700, pasti: true })], {}), a => 'Buku ' + a);
  const H = RF.perLampiran(K, a => a === '5399-03' ? null : { a: a.slice(0, 4), n: 'L1 ' + a.slice(0, 4) }), B = RF.labaRugi(H);
  assert.deepEqual(H.baris.map(b => [b.a, b.n, b.buku, b.pos, b.fiskal, b.dari.length, !!b.x]), [['4002', 'L1 4002', 10000, 0, 10000, 2, false], ['5313', 'L1 5313', 1000, 700, 300, 2, false], ['5399-03', 'Buku 5399-03', 50, 0, 50, 1, true]]);
  const akhir = B[B.length - 1]; assert.deepEqual([akhir.k, akhir.p, akhir.m, akhir.f], [K.laba, K.pos, K.neg, K.fiskal]);
});

test('neraca per baris lampiran: seimbang, laba berjalan masuk Laba Ditahan, akun tanpa baris tetap tampil', () => {
  const kini = { '1101-01': 300, '1101-02': 200, '1523-02': 1000, '1524-01': -100, '1402-01': 50, '2102-01': -400, '2301-01': -500, '3102-01': -250, '3200-01': -100, '4002-01': -900, '5311-01': 700 };
  const lalu = { '1101-01': 350, '3102-01': -250, '3200-01': -100 };
  const B = RF.neracaLampiran({ kini, lalu, laba: 200, nama: a => 'Buku ' + a, baris: a => a === '1402-01' ? null : { a: a.slice(0, 4), n: 'L1 ' + a.slice(0, 4) } }), c = t => { const b = B.find(x => x.t === t); return [b.kini, b.lalu]; };
  assert.deepEqual(c('L1 1101'), [500, 350]); assert.deepEqual(c('L1 1524'), [-100, 0]); assert.deepEqual(c('L1 3200'), [300, 100]);
  assert.deepEqual([B.find(b => b.x).a, c('Buku 1402-01')], ['1402-01', [50, 0]]);
  assert.deepEqual(c('Jumlah aset'), [1450, 350]); assert.deepEqual(c('Jumlah liabilitas dan ekuitas'), [1450, 350]);
  assert.deepEqual(c('Jumlah aset lancar'), [550, 350]); assert.equal(B.filter(b => b.laba).length, 1);
});

/* ---------- keputusan ---------- */
test('keputusan butuh alasan, nilai wajar, dan kode yang sesuai arah', () => {
  const p = d => () => RF.putuskan({}, usul(), { ...T, ...d }, O);
  assert.throws(p({ st: 'Ditolak' }), /alasan/);
  assert.throws(p({ st: 'Diubah', nilai: 5, alasan: 'pendek' }), /alasan/);
  for (const nilai of ['', '0', '-5', '1.5', 'abc']) assert.throws(p({ st: 'Diubah', nilai, alasan: 'Alasan yang cukup' }), /angka bulat/);
  assert.throws(p({ st: 'Diubah', nilai: 1000001, alasan: 'Alasan yang cukup' }), /lebih besar/);
  assert.throws(p({ kode: 'FNE-01' }), /arahnya/);
  assert.throws(p({ kode: 'FPO-03' }), /kode/);
  assert.throws(p({ sifat: '' }), /sifat/);
  assert.throws(() => RF.putuskan({}, usul({ v: 0 }), T, O), /Belum ada nilai/);
});
test('riwayat bertambah di setiap keputusan, termasuk saat dibatalkan', () => {
  const u = usul(), a = RF.putuskan({}, u, T, O), b = RF.putuskan({ [u.id]: a }, u, { st: 'Ditolak', alasan: 'Daftar nominatif sudah lengkap' }, O), c = RF.putuskan({ [u.id]: b }, u, { st: 'Usulan' }, O);
  assert.deepEqual(c.riwayat.map(h => h.a), ['terima', 'tolak', 'batal']);
  assert.equal(satu(usul({ pasti: true }), { [u.id]: c }).st, 'Usulan');
});
test('koreksi tambahan divalidasi dan pembatalannya tetap tercatat', () => {
  const d = { nama: 'Amortisasi lisensi', arah: '1', nilai: '750000', kode: 'FPO-10', sifat: 'Beda waktu', akun: '', alasan: 'Umur di buku lebih pendek' };
  assert.throws(() => RF.manual({}, null, { ...d, arah: '-1' }, O), /arahnya/);
  assert.throws(() => RF.manual({}, null, { ...d, akun: '1101-01' }, O), /pendapatan atau biaya/);
  const f = RF.manual({}, null, d, O), P = { 'man:1': f };
  assert.equal(RF.ringkas(RF.terapkan(RF.daftarManual(P), P)).waktu, 750000);
  assert.equal(RF.idManual(P), 'man:2');
  const batal = { 'man:1': RF.manual(P, f, { batal: true, alasan: 'Ternyata tidak ada selisih' }, O) };
  assert.equal(RF.ringkas(RF.terapkan(RF.daftarManual(batal), batal)).pos, 0);
  assert.equal(batal['man:1'].riwayat.length, 2);
});
test('persetujuan menunggu semua keputusan, mengunci isi, dan mengenali angka yang berubah', () => {
  const u = usul(), kosong = RF.terapkan([u], {});
  assert.throws(() => RF.setujui({}, kosong, 5000000, O), /1 usulan/);
  const P = { [u.id]: RF.putuskan({}, u, T, O) }, L = RF.terapkan([u], P);
  P.sah = RF.setujui(P, L, 5000000, O);
  assert.deepEqual(P.sah.angka, { laba: 5000000, pos: 1000000, neg: 0, fiskal: 6000000 });
  assert.throws(() => RF.putuskan(P, u, T, O), /sudah disetujui/);
  assert.throws(() => RF.manual(P, null, {}, O), /sudah disetujui/);
  assert.equal(RF.berubah(P, L, 5000000), null);
  assert.equal(RF.berubah(P, L, 5400000).kini.fiskal, 6400000);
  assert.throws(() => RF.buka(P, 'x', O), /alasan/);
  assert.equal(RF.buka(P, 'Ada jurnal susulan', O).st, 'buka');
});

/* ---------- core ---------- */
async function core(isi = {}) {
  const { createWebBookApi } = await import(pathToFileURL(path.join(__dirname, '../src/core/web-book.mjs')).href);
  const rows = new Map();
  const store = { get: async (s, id) => rows.get(id), put: async (s, row) => { rows.set(row.id, structuredClone(row)); }, list: async () => [...rows.values()] };
  let larang = '';
  const boleh = async p => { if (p === larang) throw Object.assign(new Error('ditolak'), { code: 'PERMISSION_DENIED' }); return { id: 'u', username: 'u', companyIds: ['c1'] }; };
  const auth = { assertCompanyAccess: (c, p) => boleh(p), assertPermission: boleh };
  const api = createWebBookApi({ store, auth, companies: { update: async () => {} }, clock: () => Date.parse('2026-12-20T05:00:00Z') });
  let rev = 0;
  const buku = (fiskal, x = {}) => ({ v: 1, docs: [{ id: 1, jenis: 'Penjualan', tgl: '2026-08-10' }], drafts: [], setup: { nama: 'PT Uji' }, fiskal, ...x });
  const simpan = async b => { rev = await api.save('c1', b, rev); };
  await simpan(buku(isi));
  return { buku, simpan, salah: (b, pesan) => assert.rejects(() => api.save('c1', b, rev), pesan), tolak: p => { larang = p; } };
}
const U = usul(), terima = RF.putuskan({}, U, T, O), putus = { [U.id]: terima };
const sah = (P = putus) => ({ ...P, sah: RF.setujui(P, RF.terapkan([U], P), 5000000, O) });

test('core: keputusan koreksi butuh izin, riwayat, dan isi yang lengkap', async () => {
  const c = await core({ [U.id]: { st: 'Diubah', nilai: 5 } });
  await c.salah(c.buku({ [U.id]: { st: 'Ditolak' } }), /Riwayat/);
  const P = { [U.id]: RF.putuskan({}, U, T, O) };
  c.tolak('tax:update');
  await c.salah(c.buku(P), { code: 'PERMISSION_DENIED' });
  c.tolak('');
  await c.simpan(c.buku(P));
  const h = [...terima.riwayat, { a: 'x' }], ubah = x => c.buku({ [U.id]: { ...terima, riwayat: h, ...x } });
  await c.salah(c.buku({ [U.id]: { ...terima, kode: 'FPO-05' } }), /Riwayat/);
  await c.salah(ubah({ st: 'Ditolak' }), /Alasan/);
  await c.salah(ubah({ kode: 'FNE-01' }), /arahnya/);
  await c.salah(ubah({ st: 'Diubah', alasan: 'Alasan yang cukup', nilai: -1 }), /Nilai/);
  await c.salah(ubah({ st: 'Lain' }), /Status/);
  await c.salah(c.buku({}), /tidak boleh dihapus/);
  await c.salah(c.buku(undefined), /tidak boleh dihapus/);
});
test('core: persetujuan butuh izin tersendiri lalu mengunci semua koreksi', async () => {
  const c = await core(putus), P = sah();
  c.tolak('transaction:approve');
  await c.salah(c.buku(P), { code: 'PERMISSION_DENIED' });
  c.tolak('');
  await c.salah(c.buku({ ...P, sah: { ...P.sah, angka: { ...P.sah.angka, fiskal: 1 } } }), /tidak valid/);
  await c.simpan(c.buku(P));
  const ubah = { ...P, [U.id]: RF.putuskan(putus, U, { st: 'Ditolak', alasan: 'Diubah setelah disetujui' }, O) };
  await c.salah(c.buku(ubah), /sudah disetujui/);
  await c.salah(c.buku({ ...P, 'man:1': RF.manual({}, null, { nama: 'Tambahan', arah: 1, nilai: 5, kode: 'FPO-12', sifat: 'Beda tetap', alasan: 'Alasan yang cukup' }, O) }), /sudah disetujui/);
  const buka = RF.buka(P, 'Ada jurnal susulan', O);
  await c.salah(c.buku({ ...ubah, sah: buka }), /sudah disetujui/, 'tidak bisa dibuka dan diubah sekaligus');
  c.tolak('transaction:approve');
  await c.salah(c.buku({ ...P, sah: buka }), { code: 'PERMISSION_DENIED' });
  c.tolak('');
  await c.salah(c.buku({ ...P, sah: { ...buka, alasan: '' } }), /tidak valid/);
  await c.simpan(c.buku({ ...P, sah: buka }));
  await c.simpan(c.buku({ ...ubah, sah: buka }));
});
test('core: koreksi tahun buku berikutnya dijaga dengan cara yang sama', async () => {
  const c = await core(), th = f => c.buku({}, { tahunBuku: { 2027: { fiskal: f } } });
  await c.simpan(th(sah()));
  await c.salah(th({ ...sah(), [U.id]: RF.putuskan(putus, U, { st: 'Ditolak', alasan: 'Diubah setelah disetujui' }, O) }), /sudah disetujui/);
  await c.salah(c.buku({}), /tidak boleh dihapus/);
});

test('putuskan sekaligus: kode masing-masing dipertahankan, dan gagal satu berarti tidak ada yang tersimpan', () => {
  const a = usul({ id: 'desk:1:sumbangan:5399-03', a: '5399-03', kode: 'FPO-05', sifat: T.sifat, st: 'Usulan', v: 100 }), b = usul({ id: 'desk:2:sanksi:5399-03', a: '5399-03', kode: 'FPO-12', sifat: T.sifat, st: 'Usulan', v: 50 });
  const N = RF.putuskanBanyak({}, [a, b, { ...a, id: 'x', dobel: 'Sudah' }, { ...a, id: 'man:1', manual: true }], { st: 'Diterima', alasan: '' }, O);
  assert.deepEqual(Object.entries(N).map(([k, v]) => [k, v.st, v.kode, v.riwayat.length]), [[a.id, 'Diterima', 'FPO-05', 1], [b.id, 'Diterima', 'FPO-12', 1]]);
  assert.throws(() => RF.putuskanBanyak({}, [a, b], { st: 'Ditolak', alasan: 'pendek' }, O), /10 huruf/);
  assert.throws(() => RF.putuskanBanyak({}, [a], { st: 'Usulan' }, O), /belum punya keputusan/);
  assert.throws(() => RF.putuskanBanyak({}, [a], { st: 'Diubah', nilai: 5 }, O), /Pilih keputusannya/);
  const batal = RF.putuskanBanyak(N, [{ ...a, st: 'Diterima', putusan: N[a.id] }], { st: 'Usulan' }, O);
  assert.deepEqual([batal[a.id].st, batal[a.id].riwayat.length], ['Usulan', 2]);
  assert.throws(() => RF.putuskanBanyak({ [RF.SAH]: { st: RF.SAH } }, [a], { st: 'Diterima' }, O), /sudah disetujui/);
});
