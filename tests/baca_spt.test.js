'use strict';
/* PDF contoh dibuat dengan letak formulir resmi, dibaca memakai pustaka PDF yang sama dengan aplikasi. */
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const C = require('./contoh-spt.js');
require('../web/baca-spt.js');
const B = global.BacaSpt, NPWP = '0012345678901000', D = { npwp: NPWP, tahun: 2026 };
let pdfjs;
before(async () => {
  global.DOMMatrix ||= class { constructor() { this.a = 1; } };
  const catat = console.warn; console.warn = () => {};
  pdfjs = await import('../web/pdfjs/pdf.min.mjs');
  globalThis.pdfjsWorker = await import('../web/pdfjs/pdf.worker.min.mjs');
  console.warn = catat;
});
async function teks(...halaman) {
  const d = await pdfjs.getDocument({ data: C.pdf(halaman.flat()), isEvalSupported: false, useSystemFonts: false, verbosity: 0 }).promise, out = [];
  for (let p = 1; p <= d.numPages; p++) { const h = await d.getPage(p), t = await h.getTextContent(), H = h.view[3]; t.items.forEach(i => out.push({ p, x: i.transform[4], y: H - i.transform[5], w: i.width, s: i.str })); }
  return out;
}
const baca = async (...h) => B.baca(await teks(...h));
const A = [[1000000, 0, 0], [120000000, 110000000, 13200000], [0, 0, 0], [5000000, 0, 600000], [24000000, 22000000, 2640000], [10000000, 9166667, 1100000], [3000000, 2750000, 330000], [2000000, 1833333, 220000], [0, 0, 0]], M = [[0, 0, 0], [60000000, 55000000, 6600000], [2000000, 0, 240000], [0, 0, 0]];

test('SPT PPN: DPP, PPN keluaran, dan PPN masukan dibaca dari baris yang benar', async () => {
  const [h] = (await baca(C.ppn({ ...D, masa: 'Oktober', status: 'Normal', a: A, m: M, komp: 500000 }))).hasil;
  assert.deepEqual([h.jenis, h.masa, h.tahun, h.pb, h.npwp], ['SPT Masa PPN', 10, 2026, 0, NPWP]);
  assert.deepEqual(h.nilai, { dppK: 165000000, ppnK: 16440000, dppM: 62000000, ppnM: 6840000 });
  assert.equal(h.kb, 16440000 - 7340000);
  assert.ok(h.cek.length >= 3 && h.cek.every(c => c.ok), JSON.stringify(h.cek));
  assert.match(h.catatan.join(' '), /Rp5\.000\.000 yang mendapat fasilitas.*Kompensasi masa sebelumnya Rp500\.000/);
});

test('SPT PPN: angka yang tidak sesuai rumus formulir ditandai', async () => {
  const [h] = (await baca(C.ppn({ ...D, masa: 'Mei', status: 'Pembetulan ke-1', a: A, m: M, salah: 1000 }))).hasil;
  assert.equal(h.pb, 1);
  assert.deepEqual(h.cek.filter(c => !c.ok).map(c => c.nama), ['III.E = III.A - III.B - III.C - III.D']);
});

test('SPT PPN nihil: nol dibaca sebagai nol, bukan kosong', async () => {
  const nol = n => Array.from({ length: n }, () => [0, 0, 0]);
  const [h] = (await baca(C.ppn({ ...D, masa: 'Januari', status: 'Normal', a: nol(9), m: nol(4) }))).hasil;
  assert.deepEqual(h.nilai, { dppK: 0, ppnK: 0, dppM: 0, ppnM: 0 });
});

const V = { 42: [500000, 1000000], 23: [0, 400000], 22: [0, 0], 26: [0, 0] };
test('SPT Unifikasi: PPh per pasal dari induk, DPP dari DAFTAR-I bila cocok', async () => {
  const rinci = [['28-409-01', 10000000, 1000000], ['24-104-01', 15000000, 300000], ['24-104-02', 5000000, 100000], ['24-104-02', 9000000, 180000, 'DIBATALKAN']];
  const [h] = (await baca(C.unifikasi({ ...D, masa: '10', status: 'Normal', v: V, rinci }))).hasil;
  assert.deepEqual([h.jenis, h.masa, h.tahun, h.pb], ['SPT Masa PPh Unifikasi', 10, 2026, 0]);
  assert.deepEqual(h.nilai, { pph42: 1500000, pph22: 0, pph23: 400000, pph26: 0, dpp23: 20000000, dpp42: 10000000, dpp22: 0, dpp26: 0 });
  assert.equal(h.kb, 1900000);
  assert.ok(h.cek.every(c => c.ok));
});
test('SPT Unifikasi tanpa lampiran, atau lampirannya tidak cocok: DPP dibiarkan kosong', async () => {
  for (const rinci of [undefined, [['28-409-01', 10000000, 1000000], ['24-104-01', 15000000, 300000]]]) {
    const [h] = (await baca(C.unifikasi({ ...D, masa: '10', status: 'Normal', v: V, rinci }))).hasil;
    assert.equal(h.nilai.pph23, 400000);
    assert.equal('dpp23' in h.nilai, false);
    assert.match(h.catatan.join(' '), /tidak memuat DPP/);
  }
});

test('SPT PPh 21: PPh dari induk, bruto dari lampiran', async () => {
  const [h] = (await baca(C.pph21({ ...D, masa: 'Oktober', status: 'Normal', pot: 750000, lebih: 50000, bruto: 30000000 }))).hasil;
  assert.deepEqual([h.jenis, h.masa, h.tahun, h.npwp], ['SPT Masa PPh 21/26', 10, 2026, NPWP]);
  assert.deepEqual([h.nilai, h.kb], [{ pph: 750000, bruto: 30000000 }, 700000]);
  const [tanpa] = (await baca(C.pph21({ ...D, masa: 'Oktober', status: 'Normal', pot: 750000 }))).hasil;
  assert.deepEqual(tanpa.nilai, { pph: 750000 });
});

test('SPT Tahunan Badan: angka rumus di label tidak ikut terbaca', async () => {
  const [h] = (await baca(C.badan({ npwp: NPWP, tahun: 2025, neto: 500000000, rugi: 100000000, pph: 88000000 }))).hasil;
  assert.deepEqual([h.jenis, h.tahun, h.npwp, h.nilai], ['SPT Tahunan PPh Badan', 2025, NPWP, { pkp: 400000000, pph: 88000000 }]);
  assert.ok(h.cek.every(c => c.ok));
  const [rugi] = (await baca(C.badan({ npwp: NPWP, tahun: 2025, neto: -5000000, pph: 0 }))).hasil;
  assert.deepEqual(rugi.nilai, { pkp: -5000000, pph: 0 });
});

test('BPE dipasangkan dengan SPT-nya, dan yang bukan pasangannya tidak ikut', async () => {
  const b = { npwp: NPWP, tahun: 2026, status: 'Normal' };
  const L = [];
  const tambah = async (file, ...h) => L.push(...(await baca(...h)).hasil.map(x => ({ ...x, file })));
  await tambah('ppn.pdf', C.ppn({ ...D, masa: 'Oktober', status: 'Normal', a: A, m: M }));
  await tambah('bpe-lain.pdf', C.bpe({ ...b, nomor: 'BPE-00001/CT/KPP.0000/2026', jenis: 'SPT Masa PPN', masa: 'September', terima: '20 Oktober 2026' }));
  await tambah('bpe.pdf', C.bpe({ ...b, nomor: 'BPE-00002/CT/KPP.0000/2026', jenis: 'SPT Masa Pajak Pertambahan Nilai', masa: 'Oktober', terima: '25 November 2026' }));
  const P = B.pasangkan(L), okt = P.find(p => p.masa === 10), sep = P.find(p => p.masa === 9);
  assert.deepEqual([okt.bpe, okt.lapor, okt.files], ['BPE-00002/CT/KPP.0000/2026', '2026-11-25', ['ppn.pdf', 'bpe.pdf']]);
  assert.deepEqual([sep.dok, sep.nilai, sep.bpe], ['bpe', {}, 'BPE-00001/CT/KPP.0000/2026']);
});

test('SPT dan BPE dalam satu PDF, dokumen lain, dan hasil scan', async () => {
  const satu = await baca(C.bpe({ npwp: NPWP, tahun: 2026, status: 'Normal', nomor: 'BPE-9/CT/2026', jenis: 'SPT Masa PPh Pasal 21/26', masa: 'Oktober', terima: '10-11-2026' }), C.pph21({ ...D, masa: 'Oktober', status: 'Normal', pot: 1000 }));
  const [p] = B.pasangkan(satu.hasil);
  assert.deepEqual([p.bpe, p.lapor, p.nilai.pph], ['BPE-9/CT/2026', '2026-11-10', 1000]);
  assert.match((await baca({ w: 595, h: 842, t: [[50, 50, 'Laporan keuangan PT Contoh tahun 2026 dan catatan lainnya']] })).alasan, /Tidak dikenali/);
  assert.match((await baca({ w: 595, h: 842, t: [[50, 50, 'x']] })).alasan, /gambar/);
  assert.match((await baca(C.ppn({ ...D, judul: 'BAGI PEMUNGUT PPN', masa: 'Mei', status: 'Normal', a: A, m: M }))).alasan, /pemungut/);
});

test('angka, tanggal, dan NPWP lama 15 digit', () => {
  assert.deepEqual(['1.234.567', '1.234.567,00', '1,234,567.00', '(5.000)', '-7', '411121-100', '0'].map(B.angka), [1234567, 1234567, 1234567, -5000, -7, null, 0]);
  assert.deepEqual(['5 Agustus 2026', '05-08-2026', '2026-08-05 10:11', 'besok'].map(B.tanggal), ['2026-08-05', '2026-08-05', '2026-08-05', '']);
  assert.ok(B.samaNpwp('01.234.567.8-901.000', '0012345678901000') && !B.samaNpwp('01.234.567.8-901.000', '0012345678902000'));
});

test('SPT PPN formulir PER-12/PJ/2026: masa dan status dibaca di samping labelnya', async () => {
  const nilai = { dppK: 165000000, ppnK: 16440000, dppM: 62000000, ppnM: 6840000 };
  const [h] = (await baca(C.ppn({ ...D, baru: true, masa: '092026', status: 'Normal', a: A, m: M }))).hasil;
  assert.deepEqual([h.masa, h.tahun, h.pb, h.pbKira, h.npwp, h.nilai], [9, 2026, 0, false, NPWP, nilai]);
  const [p] = (await baca(C.ppn({ ...D, baru: true, masa: '102026', status: 'Pembetulan', a: A, m: M }))).hasil;
  assert.deepEqual([p.masa, p.pb, p.pbKira], [10, 1, true]);
});

test('pembetulan tanpa nomor: ikut nomor di BPE, dan tidak ditebak bila ada beberapa', async () => {
  const b = { npwp: NPWP, tahun: 2026, jenis: 'SPT Masa PPN', masa: 'Oktober', terima: '20 Desember 2026' };
  const spt = { ...(await baca(C.ppn({ ...D, baru: true, masa: '102026', status: 'Pembetulan', a: A, m: M }))).hasil[0], file: 0 };
  const bp = async (nomor, status, file) => ({ ...(await baca(C.bpe({ ...b, nomor, status }))).hasil[0], file });
  const normal = await bp('BPE-1/CT/2026', 'Normal', 1), dua = await bp('BPE-2/CT/2026', 'Pembetulan ke-2', 2), lain = await bp('BPE-3/CT/2026', 'Pembetulan ke-1', 3);
  const s = B.pasangkan([spt, normal, dua]).find(q => q.dok === 'spt');
  assert.deepEqual([s.bpe, s.pb, s.pbKira], ['BPE-2/CT/2026', 2, false]);
  const r = B.pasangkan([spt, dua, lain]).find(q => q.dok === 'spt');
  assert.deepEqual([r.bpe, r.pbKira], ['', true]);
  assert.match(r.catatan.join(' '), /tidak dipasangkan otomatis/);
});

test('SPT Tahunan Badan: nomor urut yang menempel di label NPWP tidak mengganggu', async () => {
  const [h] = (await baca(C.badan({ npwp: NPWP, label: '1. . NPWP', tahun: 2025, neto: 1000, pph: 0 }))).hasil;
  assert.equal(h.npwp, NPWP);
});
