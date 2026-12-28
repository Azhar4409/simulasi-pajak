'use strict';
/* TAX-07: ekualisasi, potensi SP2DK, surat tanggapan, dan penjagaan core. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
require('node:vm').runInThisContext(fs.readFileSync(path.join(__dirname, '../tax.js'), 'utf8'), { filename: 'tax.js' });
require('../web/pajak-inti.js');
require('../web/cocok-coretax.js');
require('../web/sp2dk.js');
const { Sp2dk: SD, Eku, CocokCoretax: CC } = globalThis;

const sel = (k, m, b, s, st) => ({ k, m, b, s, d: s == null ? null : b - s, st: st || (s == null ? 'BELUM' : Math.abs(b - s) <= 1000 ? 'OK' : 'TELUSURI') });
const bahan = (x = {}) => ({ sel: [], lapor: [], bayar: [], per: 12, hari: '2026-12-14', bunga: 0.01, jatuh: (p, m) => `2026-${String(m + 1).padStart(2, '0')}-15`, ...x });
const O = { hari: '2026-12-20', oleh: 'Uji', waktu: 'kini', id: 1, tahun: 2026 };
const K = { no: 'S-123/KPP.01/2026', tgl: '2026-12-01', cara: 'Akun Coretax', mulai: '2026-12-01', kpp: 'KPP Pratama Uji', m1: 1, m2: 12 };
const poin = { judul: 'PPN Oktober 2026', jenis: 'Penjelasan', jawab: 'Selisih berasal dari faktur yang dibuat di masa berikutnya.', dok: 'Rekap faktur\n\nBukti setor' };
const siap = () => SD.ubah(SD.ubah(SD.baru(K, O), 'poin', poin, O), 'pj', { nama: 'Direktur Uji', jabatan: 'Direktur', kota: 'Bandung' }, O);
const setuju = () => SD.ubah(siap(), 'setuju', { ok: true }, O);
const kirim = { tgl: '2026-12-10', cara: 'Akun Coretax', bukti: 'BPS-001', ok: true };

/* ---------- ekualisasi ---------- */
test('tarif perkiraan diambil dari tax.js sesuai tanggal', () => {
  const t = Eku.tarif('2026-12-14');
  assert.deepEqual([+t.ppn.toFixed(4), t.pph21, t.badan], [0.11, 0.05, 0.22]);
  assert.equal(Eku.tarif('2019-06-30').badan, 0.25);
  assert.equal(+Eku.tarif('2019-06-30').ppn.toFixed(4), 0.1);
});

test('kas masuk dari jurnal bebas hanya penjualan dan pelunasan', () => {
  const j = (a, d, k) => ({ a, d, k }), L = J => [{ jenis: 'Lain', J }];
  assert.equal(Eku.kasJurnal(L([j('1101-02', 1110, 0), j('4002-01', 0, 1000), j('2191-01', 0, 110)])), 1110);
  assert.equal(Eku.kasJurnal(L([j('1101-02', 500, 0), j('1122-01', 0, 500)])), 500);
  assert.equal(Eku.kasJurnal(L([j('1101-02', 900, 0), j('2201-01', 0, 900)])), 0, 'pinjaman bukan penjualan');
  assert.equal(Eku.kasJurnal(L([j('5317-01', 900, 0), j('1101-02', 0, 900)])), 0);
  assert.equal(Eku.kasJurnal([{ jenis: 'Penjualan', J: [j('1101-02', 5, 0), j('4002-01', 0, 5)] }]), 0, 'form penjualan sudah dihitung sendiri');
});

/* ---------- indikasi ---------- */
test('selisih penjualan dan PPN pada masa yang sama menjadi satu indikasi', () => {
  const L = SD.indikasi(bahan({ sel: [sel('pered', 10, 120e6, 100e6), sel('ppnk', 10, 13.2e6, 11e6), sel('dppm', 10, 5e6, 5e6), sel('ppnm', 10, 1, 1)] }));
  assert.equal(L.length, 1);
  assert.deepEqual([L[0].risiko, L[0].pokok, L[0].bunga], ['Tinggi', 2.2e6, 22000]);
});

test('PPN masukan yang dikreditkan terlalu besar adalah potensi, yang terlalu kecil bukan', () => {
  const f = (b, s) => SD.indikasi(bahan({ sel: [sel('ppnm', 5, b, s)] }))[0];
  assert.equal(f(1e6, 3e6).pokok, 2e6);
  assert.deepEqual([f(3e6, 1e6).pokok, f(3e6, 1e6).risiko], [0, 'Rendah']);
});

test('belum lapor atau belum setor yang belum lewat batas tidak dihitung', () => {
  const L = SD.indikasi(bahan({
    lapor: [{ jenis: 'SPT Masa PPN', masa: 11, due: '2026-12-31', st: 'Belum lapor' }, { jenis: 'SPT Tahunan PPh Badan 2025', masa: 0, due: '2026-04-30', st: 'Belum lapor', denda: 0 }, { jenis: 'SPT Masa PPN', masa: 8, due: '2026-09-30', st: 'Belum lapor' }],
    bayar: [{ pajak: 'PPh 23', masa: 11, v: 100, paid: 0, due: '2026-12-15', st: 'Kurang setor 100' }, { pajak: 'PPh 23', masa: 9, v: 100000, paid: 40000, due: '2026-10-15', st: 'Kurang setor 60.000', bunga: 0 }]
  }));
  assert.deepEqual(L.map(x => [x.id, x.pokok, x.bunga, x.denda]), [['bayar:PPh 23:9', 60000, 1200, 0], ['lapor:SPT Tahunan PPh Badan 2025:0', 0, 0, 1000000], ['lapor:SPT Masa PPN:8', 0, 0, 500000]]);
});

test('kurang lapor dan kurang setor untuk pajak yang sama dihitung sekali', () => {
  const L = SD.indikasi(bahan({ bunga: 0, sel: [sel('ppnk', 8, 11e6, 1e6)], bayar: [{ pajak: 'PPN', masa: 8, v: 11e6, paid: 1e6, due: '2026-09-30', st: 'Kurang setor' }] }));
  assert.equal(L.length, 2);
  assert.equal(SD.ringkas(L).potensi, 10e6);
});

test('selisih yang sudah dijelaskan tetap tampil dengan risiko paling tinggi Sedang', () => {
  const L = SD.indikasi(bahan({ sel: [sel('ppnk', 8, 90e6, 1e6, 'DIJELASKAN')] }));
  assert.deepEqual([L[0].risiko, L[0].jelas, SD.ringkas(L).potensi > 0], ['Sedang', true, true]);
});

test('dasar hukum hanya merujuk aturan yang ada di koleksi aplikasi', () => {
  const s = fs.readFileSync(path.join(__dirname, '../pajak.js'), 'utf8'), a = s.indexOf('const ATURAN = ['), ids = [...s.slice(a, s.indexOf('\n];', a)).matchAll(/\{ id: (\d+),/g)].map(m => +m[1]);
  const app = fs.readFileSync(path.join(__dirname, '../web/app.js'), 'utf8'), dh = app.slice(app.indexOf('const DHP={'), app.indexOf('window.__dhPajak=DHP'));
  const semua = [...SD.PASANG.flatMap(p => p.dh), 3, 4, 5];
  semua.forEach(k => assert.ok(typeof k === 'number' ? ids.includes(k) : dh.includes(`'${k}':`), `aturan ${k} tidak ada`));
  assert.ok(ids.includes(11));
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '../tools/addon-sp2dk.js'), 'utf8').replace(/PMK 111\/2025/g, ''), /\b(PMK|Pasal|UU|PP|PER)[ -]\d/);
});

/* ---------- draf jawaban ---------- */
test('draf jawaban hanya memuat fakta dan menandai yang belum diketahui', () => {
  const [x] = SD.indikasi(bahan({ sel: [sel('pered', 10, 120e6, 100e6), sel('ppnk', 10, 13.2e6, 11e6)] })), o = { masa: 'Oktober 2026', nama: { ppnk: 'PPN keluaran' } };
  const t = SD.jawab(x, o);
  assert.match(t, /PPN keluaran menurut pembukuan Rp13\.200\.000, sedangkan di SPT Masa PPN Rp11\.000\.000, selisih Rp2\.200\.000/);
  assert.match(t, /\[Lengkapi: penyebab/);
  assert.doesNotMatch(t, /telah|sudah|akan/);
  assert.match(SD.jawab(x, { ...o, penjelasan: 'faktur pengganti masa November' }), /Penyebab selisih: faktur pengganti masa November$/);
  const [b] = SD.indikasi(bahan({ bayar: [{ pajak: 'PPN', masa: 8, v: 500000, paid: 0, due: '2026-09-30', st: 'Belum setor' }] }));
  assert.match(SD.jawab(b, { masa: 'Agustus 2026' }), /Belum ada setoran yang tercatat.*\[Lengkapi: alasan dan rencana/s);
});

/* ---------- batas waktu ---------- */
test('batas jawaban 14 hari dan perpanjangan 7 hari', () => {
  const s = SD.baru(K, O), b = SD.batas(s, '2026-12-14');
  assert.deepEqual([b.normal, b.akhir, b.sisa, b.lewat, b.bisaPanjang], ['2026-12-15', '2026-12-15', 1, false, true]);
  assert.equal(SD.batas(s, '2026-12-16').lewat, true);
  const p = SD.ubah(s, 'panjang', { tgl: '2026-12-15', bukti: 'BPS-9' }, O);
  assert.equal(SD.batas(p, '2026-12-20').akhir, '2026-12-22');
  assert.throws(() => SD.ubah(p, 'panjang', { tgl: '2026-12-15', bukti: 'BPS-9' }, O), /tidak bisa dicatat lagi/);
  assert.throws(() => SD.ubah(s, 'panjang', { tgl: '2026-12-16', bukti: 'BPS-9' }, O), /sebelum batas 14 hari/);
  assert.throws(() => SD.ubah(s, 'panjang', { tgl: '2026-12-10', bukti: '' }, O), /bukti/);
  const lama = SD.baru({ ...K, tgl: '2025-12-20', mulai: '2025-12-20' }, O);
  assert.throws(() => SD.ubah(lama, 'panjang', { tgl: '2025-12-22', bukti: 'BPS-9' }, O), /sejak 1 Januari 2026/);
});

/* ---------- tahap surat ---------- */
test('data surat divalidasi dan nomor tidak boleh dobel', () => {
  const salah = (x, re, o = {}) => assert.throws(() => SD.baru({ ...K, ...x }, { ...O, ...o }), re);
  salah({ no: '12' }, /nomor/);
  salah({ tgl: '2026-12-21' }, /melewati hari ini/);
  salah({ tgl: '2026-02-30' }, /tidak valid/);
  salah({ mulai: '2026-11-30' }, /tidak boleh sebelum/);
  salah({ kpp: '' }, /KPP/);
  salah({ cara: 'WhatsApp' }, /cara/);
  salah({ m1: 5, m2: 3 }, /Rentang/);
  salah({}, /sudah dicatat/, { nomorLain: ['s-123/kpp.01/2026 '] });
});

test('surat harus lengkap dan disetujui sebelum dicatat terkirim', () => {
  const s = siap();
  assert.throws(() => SD.ubah(s, 'kirim', kirim, O), /disetujui dulu/);
  assert.throws(() => SD.ubah(s, 'setuju', {}, O), /Centang/);
  assert.throws(() => SD.ubah(SD.baru(K, O), 'setuju', { ok: true }, O), /Belum ada poin/);
  const belum = SD.ubah(s, 'poin', { ...poin, id: 1, jawab: 'Selisihnya karena [Lengkapi: penyebab]' }, O);
  assert.throws(() => SD.ubah(belum, 'setuju', { ok: true }, O), /\[Lengkapi\]/);
  const t = setuju();
  assert.equal(t.setuju.oleh, 'Uji');
  for (const a of ['poin', 'pj', 'kepala', 'poin-hapus']) assert.throws(() => SD.ubah(t, a, poin, O), /dibuka lagi/);
  assert.throws(() => SD.ubah(t, 'buka', { alasan: '' }, O), /alasan/);
  assert.deepEqual([SD.ubah(t, 'buka', { alasan: 'Tambah data' }, O).st, SD.ubah(t, 'buka', { alasan: 'Tambah data' }, O).setuju], ['draft', undefined]);
  assert.throws(() => SD.ubah(t, 'kirim', { ...kirim, bukti: '' }, O), /bukti/);
  assert.throws(() => SD.ubah(t, 'kirim', { ...kirim, tgl: '2026-12-25' }, O), /Tanggal/);
  assert.throws(() => SD.ubah(t, 'kirim', { ...kirim, ok: false }, O), /Centang/);
  const k = SD.ubah(t, 'kirim', kirim, O);
  assert.throws(() => SD.ubah(k, 'batal', { alasan: 'Salah catat' }, O), /tidak bisa dibatalkan/);
  assert.throws(() => SD.ubah(k, 'buka', { alasan: 'Salah catat' }, O), /belum dikirim/);
  assert.equal(SD.ubah(k, 'selesai', { tgl: '2026-12-18', teks: 'Penjelasan diterima' }, O).st, 'selesai');
  assert.equal(k.riwayat.length, t.riwayat.length + 1);
});

test('indikasi yang sama tidak bisa dimasukkan dua kali', () => {
  const s = SD.ubah(SD.baru(K, O), 'poin', { ...poin, ind: 'eq:K:10' }, O);
  assert.throws(() => SD.ubah(s, 'poin', { ...poin, ind: 'eq:K:10' }, O), /sudah ada/);
  assert.deepEqual(s.poin[0].dok, ['Rekap faktur', 'Bukti setor']);
});

/* ---------- AI ---------- */
test('nama dan nomor disamarkan sebelum dikirim ke AI, nilai rupiah tetap', () => {
  const asal = 'PT Rahasia Jaya NPWP 1234567890123456 menerima Rp12.500.000 dari CV Maju, NTPN 0A1B2C3D4E5F6G7H, NPWP lama 01.234.567.8-901.000.';
  const q = SD.samarkan(asal, ['PT Rahasia Jaya', 'CV Maju']);
  assert.doesNotMatch(q.teks, /Rahasia|Maju|1234567890123456|0A1B2C3D|01\.234/);
  assert.match(q.teks, /Rp12\.500\.000/);
  assert.equal(q.kembali(q.teks), asal);
});

test('hasil AI ditolak bila menambah angka, dasar hukum, atau pernyataan', () => {
  const asal = 'selisih Rp2.200.000 karena faktur {{A}} masuk masa berikutnya';
  const f = t => SD.periksaAi(asal, t);
  assert.equal(f('Selisih sebesar Rp2.200.000 terjadi karena faktur {{A}} masuk pada masa berikutnya.').ok, true);
  assert.match(f('Selisih sebesar Rp2.300.000 karena faktur {{A}}.').sebab, /angka/);
  assert.match(f('Selisih Rp2.200.000 karena faktur {{A}} sudah dilaporkan masa berikutnya.').sebab, /pernyataan/);
  assert.match(SD.periksaAi('selisih pada 9 faktur {{A}} masa lain', 'Sesuai Pasal 9 selisih faktur {{A}} wajar.').sebab, /dasar hukum/);
  assert.match(f('Selisih Rp2.200.000 karena faktur masuk masa berikutnya.').sebab, /nama atau nomor/);
  assert.equal(f('').ok, false);
});

/* ---------- surat dan berkas Word ---------- */
const wp = { nama: 'PT Uji & <Rekan>', npwp: '1234567890123456', alamat: 'Jalan Uji', telp: '', email: '', hari: '2026-12-20', rentang: 'masa pajak Januari sampai Desember 2026' };
test('surat memuat nomor SP2DK, jawaban, dan dokumen; draft diberi tanda', () => {
  const teks = s => SD.surat(s, wp, t => t).map(b => b.teks ?? b.baris.flat().join(' ')).join('\n');
  assert.match(teks(siap()), /DRAFT, BELUM DISETUJUI/);
  const t = teks(setuju());
  assert.doesNotMatch(t, /DRAFT/);
  for (const re of [/S-123\/KPP\.01\/2026/, /Yth\. Kepala KPP Pratama Uji/, /faktur yang dibuat di masa berikutnya/, /1\. Rekap faktur/, /Direktur Uji/]) assert.match(t, re);
});

test('berkas Word bisa dibaca dan isinya aman dari karakter khusus', () => {
  const b = Buffer.from(SD.docx(SD.surat(setuju(), wp, t => t)));
  assert.equal(b.readUInt32LE(0), 0x04034B50);
  const n = b.readUInt16LE(b.length - 12), zlib = require('node:zlib');
  let p = b.readUInt32LE(b.length - 6), isi = '';
  for (let i = 0; i < n; i++) {
    const panjang = b.readUInt32LE(p + 24), nama = b.toString('utf8', p + 46, p + 46 + b.readUInt16LE(p + 28)), o = b.readUInt32LE(p + 42);
    const mulai = o + 30 + b.readUInt16LE(o + 26), d = b.subarray(mulai, mulai + panjang);
    if (zlib.crc32) assert.equal(zlib.crc32(d), b.readUInt32LE(p + 16), nama);
    if (nama === 'word/document.xml') isi = d.toString('utf8');
    p += 46 + b.readUInt16LE(p + 28);
  }
  assert.equal(n, 5);
  assert.match(isi, /PT Uji &amp; &lt;Rekan&gt;/);
});

/* ---------- core ---------- */
async function core(isi = {}) {
  const { createWebBookApi } = await import(pathToFileURL(path.join(__dirname, '../src/core/web-book.mjs')).href);
  const rows = new Map(), user = { id: 'u1', username: 'uji', companyIds: ['c1'] };
  let larang = '';
  const auth = { assertCompanyAccess: async (_c, p) => { if (p === larang) throw Object.assign(new Error('ditolak'), { code: 'PERMISSION_DENIED' }); return user; }, assertPermission: async () => user };
  const store = { get: async (_s, key) => rows.get(key), put: async (_s, row) => { rows.set(row.id, structuredClone(row)); }, list: async () => [...rows.values()] };
  const api = createWebBookApi({ store, auth, companies: { update: async () => {} }, clock: () => Date.parse('2026-12-20T05:00:00Z') });
  let rev = 0;
  const simpan = async b => { rev = await api.save('c1', b, rev); };
  const buku = (x = {}) => ({ v: 1, docs: [{ id: 1, jenis: 'Penjualan', tgl: '2026-08-10' }], drafts: [], setup: { nama: 'PT Uji' }, ...isi, ...x });
  await simpan(buku());
  return { buku, simpan, salah: (b, pesan) => assert.rejects(() => api.save('c1', b, rev), pesan), tolak: p => { larang = p; } };
}

test('core: penjelasan ekualisasi butuh izin, nilai selisih, dan riwayat', async () => {
  const c = await core({ eqNote: { '4002-01': 'catatan lama' } }), isi = q => c.buku({ eqNote: { '4002-01': q } });
  await c.simpan(c.buku({ setup: { nama: 'PT Uji', npwp: '1' } }));
  await c.salah(isi('catatan lain'), /belum lengkap/);
  const p = CC.jelaskan('catatan lama', { kat: 'Lainnya', teks: 'Penjelasan yang lengkap', selisih: 5000 });
  c.tolak('tax:update');
  await c.salah(isi(p), { code: 'PERMISSION_DENIED' });
  c.tolak('');
  await c.simpan(isi(p));
  await c.salah(isi({ ...p, selisih: 9 }), /Riwayat/);
  await c.salah(c.buku({ eqNote: {} }), /tidak boleh dihapus/);
});

test('core: surat SP2DK mengikuti urutan dan persetujuannya butuh izin tersendiri', async () => {
  const c = await core(), isi = (...L) => c.buku({ sp2dk: L }), s = siap(), t = SD.ubah(s, 'setuju', { ok: true }, O), k = SD.ubah(t, 'kirim', kirim, O);
  await c.salah(isi(t), /Urutan/);
  c.tolak('tax:update');
  await c.salah(isi(s), { code: 'PERMISSION_DENIED' });
  c.tolak('');
  await c.simpan(isi(s));
  await c.salah(isi(k), /Urutan/);
  c.tolak('transaction:approve');
  await c.salah(isi(t), { code: 'PERMISSION_DENIED' });
  c.tolak('');
  await c.salah(isi({ ...t, poin: [{ ...t.poin[0], jawab: 'Isi diganti bersamaan dengan persetujuan.' }] }), /tidak bisa diubah/);
  await c.simpan(isi(t));
  await c.salah(isi({ ...t, poin: [], riwayat: [...t.riwayat, { a: 'x' }] }), /tidak bisa diubah/);
  await c.salah(isi({ ...k, kirim: { tgl: '2026-12-10', bukti: '' } }), /Bukti pengiriman/);
  await c.simpan(isi(k));
  await c.salah(isi({ ...k, st: 'draft', riwayat: [...k.riwayat, { a: 'buka' }] }), /Urutan/);
  await c.salah(isi({ ...k, kirim: { ...k.kirim, bukti: 'LAIN-1' }, riwayat: [...k.riwayat, { a: 'x' }] }), /tidak bisa diubah/);
  await c.simpan(isi(SD.ubah(k, 'selesai', { tgl: '2026-12-18', teks: 'Penjelasan diterima' }, O)));
});

test('core: surat tidak bisa dihapus, didobel, atau riwayatnya diubah', async () => {
  const c = await core(), isi = (...L) => c.buku({ sp2dk: L }), s = siap();
  await c.salah(isi(s, { ...s, id: 2, no: 's-123/kpp.01/2026' }), /sudah dicatat/);
  await c.simpan(isi(s));
  await c.salah(isi(), /tidak boleh dihapus/);
  await c.salah(c.buku(), /tidak boleh dihapus/);
  await c.salah(isi({ ...s, kpp: 'KPP Lain' }), /Riwayat/);
  await c.salah(isi({ ...s, riwayat: [...s.riwayat, { a: 'x' }], mulai: '2027-01-01' }), /tanggal/i);
  await c.salah(isi({ ...s, riwayat: [...s.riwayat, { a: 'x' }], panjang: { tgl: '2026-12-16', bukti: 'B-1' } }), /Perpanjangan/);
  const batal = SD.ubah(s, 'batal', { alasan: 'Salah catat' }, O);
  await c.simpan(isi(batal));
  await c.simpan(isi(batal, SD.baru(K, { ...O, id: 2 })));
});

test('core: surat yang tidak lengkap tidak bisa disetujui lewat jalan lain', async () => {
  const c = await core(), s = SD.ubah(siap(), 'poin', { ...poin, id: 1, jawab: 'Alasannya [Lengkapi: penyebab selisih]' }, O);
  await c.simpan(c.buku({ sp2dk: [s] }));
  await c.salah(c.buku({ sp2dk: [{ ...s, st: 'setuju', setuju: { oleh: 'x' }, riwayat: [...s.riwayat, { a: 'setuju' }] }] }), /belum lengkap/);
});

test('uang muka pelanggan dan retur yang uangnya dikembalikan ikut di arus kas peredaran', () => {
  const um = (dpp, ppn, pakai, arah = 'J') => ({ um: { arah, dpp, ppn, ...(pakai ? { pakai: 1 } : {}) } }), rt = (sel, arah = 'J') => ({ retur: { arah, sel, dpp: 100, ppn: 11 } });
  assert.equal(Eku.kasMuka([um(5000, 550), um(5000, 550, true), um(9000, 990, false, 'B')]), 5550);
  assert.equal(Eku.kasMuka([um(5000, 0)]), 0);
  assert.equal(Eku.kasMuka([um(5000, 0), um(5000, 0, true)]), 5000);
  assert.equal(Eku.kasMuka([rt('potong'), rt('Bank'), rt('Kas', 'B')]), -111);
});
