'use strict';
/* PDF contoh dibuat dengan letak formulir resmi, dibaca memakai pustaka PDF yang sama dengan aplikasi. */
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const C = require('./contoh-spt.js');
require('../web/form-spt.js');
require('../web/spt-badan.js');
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

const FK1 = [['PT LAWAN SATU', '0021911488424000', '04002600000000009', '05-10-2026', 120000000, 110000000, 13200000, 0, ''], [['PT NAMA PANJANG SEKALI', 'ABADI SENTOSA'], '0021911488424111', '01002600000000010', '11-10-2026', 5000000, 5000000, 600000, 0, '']];
const FK2 = [['CV TIGA', '0021911488424222', '02002600000000011', '12-10-2026', 10000000, 9166667, 1100000, 0, ''], ['CV EMPAT', '0021911488424333', '07002600000000012', '13-10-2026', 3000000, 2750000, 330000, 0, ''], ['CV LIMA', '0021911488424444', '08002600000000013', '14-10-2026', 2000000, 1833333, 220000, 0, '']];
test('SPT PPN: semua baris Induk halaman 1 dan 2 dibaca menurut nomor formulirnya', async () => {
  const [h] = (await baca(C.ppn({ ...D, masa: 'Oktober', status: 'Normal', a: A, m: M, komp: 500000 }), C.ppn2({ VIIIA: [7000000, 6416667, 770000, 0] }))).hasil;
  assert.deepEqual(h.rinci.IA1, [1000000, null, null, null]);
  assert.deepEqual(h.rinci.IA2, [120000000, 110000000, 13200000, 0]);
  assert.deepEqual(h.rinci.IA5.slice(0, 3), [24000000, 22000000, 2640000]);
  assert.deepEqual(h.rinci.IIB.slice(0, 3).filter((_, i) => i !== 1), [M[1][0], M[1][2]]);
  assert.equal(h.rinci.IIE[2], 500000);
  assert.deepEqual(h.rinci.VIIIA, [7000000, 6416667, 770000, 0]);
  assert.equal(h.rinci.VIA[3], 0);
  assert.deepEqual(global.FormSpt.rumus(h.rinci), []);
});
test('SPT PPN: lampiran A1, A2 (dua halaman), dan B1 dibaca per baris dan cocok dengan Induk', async () => {
  const [h] = (await baca(C.ppn({ ...D, masa: 'Oktober', status: 'Normal', a: A, m: M }), C.ppn2(), C.lampiran('A1', [['BUYER LTD', '010999#07010000000120261019000100', '19-10-2026', 1000000, '01-Ekspor BKP']]), C.lampiran('A2', FK1, { lanjut: true }), C.lampiran('A2', FK2, { mulai: 2, total: [...FK1, ...FK2] }), C.lampiran('B1', []))).hasil;
  assert.deepEqual(h.lamp.A1, [{ nama: 'BUYER LTD', no: '010999#07010000000120261019000100', tgl: '2026-10-19', dpp: 1000000, ket: '01-Ekspor BKP' }]);
  assert.equal(h.lamp.A2.length, 5);
  assert.deepEqual(h.lamp.A2.map(r => r.nfp), [...FK1, ...FK2].map(r => r[2]), 'judul kolom tidak ikut terbaca');
  assert.deepEqual(h.lamp.A2[1], { nama: 'PT NAMA PANJANG SEKALI ABADI SENTOSA', npwp: '0021911488424111', nfp: '01002600000000010', tgl: '2026-10-11', dpp: 5000000, nl: 5000000, ppn: 600000, bm: 0, ganti: '' });
  assert.equal(h.lamp.B1, undefined);
  const c = Object.fromEntries(global.FormSpt.cocokkan(h.rinci, h.lamp).map(x => [x.f, x.st]));
  assert.deepEqual([c.A1, c.A2, c.B1, c.B2], ['cocok', 'cocok', 'nihil', 'lampiran']);
});
test('SPT PPN: lampiran yang jumlahnya tidak pas tidak dipakai dan disebutkan', async () => {
  const [h] = (await baca(C.ppn({ ...D, masa: 'Oktober', status: 'Normal', a: A, m: M }), C.lampiran('A2', FK1, { salah: 1000 }))).hasil;
  assert.equal(h.lamp.A2, undefined);
  assert.match(h.catatan.join(' '), /Formulir A2 ada di PDF, tetapi jumlah barisnya tidak sama/);
});

const bp = (n, jenis, kop, dpp, tarif, pph, kjs, fas = 'Tanpa Fasilitas', status = 'NORMAL') => ['0021911488424000', `PT LAWAN ${n}`, `2600ABC${n}`, '15-10-2026', jenis, kop, 'Jasa', dpp, tarif, pph, fas, '', '0021911488424000000000', status, kjs];
const UK = { '42:411128-403': [0, 1000000], '42:411128-402': [500000, 0], '23:411124-100': [0, 240000], '26:411127-110': [0, 2000000], '22:411122-900': [0, 30000] };
const D1 = x => ['DAFTAR-I', { ...D, masa: '10' }, [{ judul: 'TABEL I. BPPU', awalan: 'A', rows: [bp(1, 'PPh Pasal 4 Ayat (2)', '28-403-02', 10000000, 10, 1000000, '411128-403'), bp(2, 'PPh Pasal 23', '24-104-01', 12000000, 2, 240000, '411124-100', 'Fasilitas PPh DTP'), bp(3, 'PPh Pasal 23', '24-104-01', 9999, 2, 200, '411124-100', '', 'BATAL'), bp(4, 'PPh Pasal 22', '22-900-01', 2000000, 1.5, 30000, '900')], akhir: [] },
  { judul: 'TABEL II. BPNR', awalan: 'B', rows: [bp(5, 'PPh Pasal 26', '27-100-01', 10000000, 20, 2000000, '411127-110')], akhir: [['JUMLAH PAJAK PENGHASILAN DTP DENGAN PEMBAYARAN LANGSUNG', 'T.1', 0], ['JUMLAH PAJAK PENGHASILAN DITANGGUNG PEMERINTAH', 'T.2', 240000], ['JUMLAH PAJAK PENGHASILAN DIBAYAR LANGSUNG', 'T.3', 0], ['JUMLAH PAJAK PENGHASILAN YANG HARUS DIBAYAR', 'T.4', 3030000 + x]] }]];
const D2 = ['DAFTAR-II', { ...D, masa: '10' }, [{ judul: 'TABEL I. DAFTAR PPh YANG DIBAYAR DAN/ATAU DISETOR SENDIRI', awalan: 'A', rows: [['PPh Pasal 4 Ayat (2)', '28-402-01', 'Tanah', 20000000, 2.5, 500000, 'Tanpa Fasilitas', '0021911488424000000000', 'NORMAL', '411128-402']], akhir: [['JUMLAH PPh YANG DITANGGUNG PEMERINTAH', 'T.1', 0], ['JUMLAH PPh YANG HARUS DIBAYAR', 'T.2', 500000]] }, { judul: 'TABEL II. DAFTAR PPh YANG DISETOR SECARA DIGUNGGUNG', awalan: 'B', rows: [], akhir: [['JUMLAH PPh YANG HARUS DIBAYAR', 'T.3', 0]] }]];
test('SPT Unifikasi: Induk per KJS, DAFTAR-I (dua tabel), dan DAFTAR-II dibaca dan saling cocok', async () => {
  const [h] = (await baca(C.indukUni({ ...D, masa: '10', status: 'Normal', k: UK, dtp: { 23: 240000 } }), C.daftarUni(...D1(0)), C.daftarUni(...D2))).hasil, U = global.FormSpt.uni;
  assert.deepEqual(h.catatan.filter(t => /Rincian|susunan|jumlah barisnya/.test(t)), []);
  assert.deepEqual(h.rinci.P42, [500000, 1000000, 0, 1500000, 0, 0]);
  assert.deepEqual(h.rinci['K42:411128-402'], [500000, 0, null, 500000, 0, 0]);
  assert.deepEqual(h.rinci.P23, [0, 240000, 240000, 0, 0, 0]);
  assert.deepEqual(h.rinci.T, [500000, 3270000, 240000, 3530000, 0, null]);
  assert.deepEqual(U.rumus(h.rinci), []);
  assert.deepEqual(h.lamp.D1A.map(r => [r.no, r.jenis, r.kop, r.dpp, r.tarif, r.pph, r.kjs, r.tgl, r.nama]), [['2600ABC1', 'PPh 4(2)', '28-403-02', 10000000, 10, 1000000, '411128-403', '2026-10-15', 'PT LAWAN 1'], ['2600ABC2', 'PPh 23', '24-104-01', 12000000, 2, 240000, '411124-100', '2026-10-15', 'PT LAWAN 2'], ['2600ABC4', 'PPh 22', '22-900-01', 2000000, 1.5, 30000, '900', '2026-10-15', 'PT LAWAN 4']]);
  assert.equal(h.lamp.D1B[0].jenis, 'PPh 26');
  assert.deepEqual([h.lamp.D2A[0].dpp, h.lamp.D2A[0].pph, h.lamp.D2B], [20000000, 500000, undefined]);
  assert.deepEqual(U.cocokkan(h.rinci, h.lamp).map(x => x.st), ['cocok', 'nihil', 'cocok', 'cocok', 'cocok']);
});
test('SPT Unifikasi: daftar yang jumlahnya tidak sama dengan baris T tidak dipakai', async () => {
  const [h] = (await baca(C.indukUni({ ...D, masa: '10', status: 'Normal', k: UK }), C.daftarUni(...D1(777)))).hasil;
  assert.deepEqual(Object.keys(h.lamp), []);
  assert.match(h.catatan.join(' '), /Daftar-I BPPU ada di PDF, tetapi jumlah barisnya tidak sama/);
});
test('SPT Unifikasi: LAMPIRAN-I dokumen yang dipersamakan', async () => {
  const [h] = (await baca(C.indukUni({ ...D, masa: '10', status: 'Normal', k: { '42:411128-100': [0, 200000] } }), C.daftarUni('LAMPIRAN-I', { ...D, masa: '10' }, [{ judul: 'TABEL I. ATC', awalan: 'A', rows: [['0021911488424000', 'BUDI', '1234567890', '0012345678901000', 'BANK X', '014', '28-404-01', 'DOC01', '31-10-2026', 1000000, 20, 200000, 'Tanpa Fasilitas', '0012345678901000000000', 'NORMAL', '411128-404']], akhir: [['JUMLAH PPh YANG HARUS DIBAYAR', 'T.1', 200000]] }]))).hasil;
  assert.deepEqual([h.lamp.L1[0].nama, h.lamp.L1[0].akun, h.lamp.L1[0].namaB, h.lamp.L1[0].no, h.lamp.L1[0].pph], ['BUDI', '1234567890', 'BANK X', 'DOC01', 200000]);
});

const P21 = (n, bruto, tarif, pph, fas = 'Tanpa Fasilitas', status = 'NORMAL') => ['320101234567890' + n, `PEGAWAI ${n}`, `2600AAA${n}`, '31-10-2026', '21-100-01', bruto, tarif, pph, fas, 'IDN', '0021911488424000000000', '411121-100', status];
const M21 = { ...D, masa: 'Oktober', bln: '10', status: 'Normal' }, KK = (a, b, c, d) => [['JUMLAH PENGHASILAN BRUTO DAN PPh PASAL 21 DITANGGUNG PEMERINTAH', a, b], ['JUMLAH PENGHASILAN BRUTO DAN PPh PASAL 21 DILAKUKAN PEMOTONGAN', c, d], ['TOTAL TOTAL PENGHASILAN BRUTO, PPh DIPOTONG DAN PPh DITANGGUNG PEMERINTAH', a + c, b + d]];
const L3 = [['0021911488424000', 'ANDI', 'Pasal 21', '2600CCC1', '20-10-2026', '21-100-07', 'Jasa', 10000000, 250000, 'Tanpa Fasilitas', '0021911488424000000000', '411121-100', 'NORMAL'], ['0000000000000000', 'JOHN DOE', 'Pasal 26', '2600CCC2', '20-10-2026', '27-100-99', 'Imbalan', 5000000, 1000000, 'Tanpa Fasilitas', '0021911488424000000000', '411127-100', 'NORMAL']];
const K3 = [['JUMLAH PENGHASILAN BRUTO DAN PPh PASAL 21 DITANGGUNG PEMERINTAH', 0, 0], ['JUMLAH PENGHASILAN BRUTO DAN PPh PASAL 21 DILAKUKAN PEMOTONGAN', 10000000, 250000], ['JUMLAH PENGHASILAN BRUTO DAN PPh PASAL 26 DITANGGUNG PEMERINTAH', 0, 0], ['JUMLAH PENGHASILAN BRUTO DAN PPh PASAL 26 DILAKUKAN PEMOTONGAN', 5000000, 1000000], ['TOTAL PENGHASILAN BRUTO, PPh PASAL 21 DAN PASAL 26 DIPOTONG DAN PPh PASAL 21 DAN PASAL 26 DITANGGUNG PEMERINTAH', 15000000, 1250000]];
test('SPT PPh 21/26: Induk, L-IA dua halaman, L-IB dengan lebih potong, L-II, dan L-III dibaca dan cocok', async () => {
  const U = global.FormSpt.p21, B2 = r => [...r.slice(0, 6), r[7], ...r.slice(8)], C2 = r => [...r.slice(0, 6), r[7], '01-10/2026', 'IDN', r[10], 'NORMAL'];
  const [h] = (await baca(C.induk21({ ...M21, b: [1100000, 100000, 0, 1000000, 0, 0], c: [1000000, 0, 0, 1000000, 0, 0], dtp: [50000, 0] }),
    C.daftar21('L-IA', M21, [P21(1, 20000000, 4.5, 900000), P21(2, 5000000, 1, 50000, 'DTP')], []), C.daftar21('L-IA', M21, [P21(3, 5400000, 0.25, 13500), P21(4, 1, 1, 777, '', 'BATAL')], KK(5000000, 50000, 25400000, 913500), 3),
    C.daftar21('L-IB', M21, [B2(P21(5, 6000000, 0, -63500))], KK(0, 0, 6000000, -63500)), C.daftar21('L-II', M21, [C2(P21(5, 60000000, 0, 300000))], [['TOTAL', 60000000, 300000]]), C.daftar21('L-III', M21, L3, K3))).hasil;
  assert.deepEqual(h.catatan.filter(t => /Baris Induk|ada di PDF|tidak sama/.test(t)), []);
  assert.deepEqual(h.nilai, { pph: 2100000, bruto: 51400000 });
  assert.deepEqual(['B1', 'B2', 'B4', 'B5', 'BD', 'C1', 'C4', 'CD'].map(k => h.rinci[k][0]), [1100000, 100000, 1000000, 0, 50000, 1000000, 1000000, 0]);
  assert.deepEqual(h.lamp.L1A.map(r => [r.npwp, r.nama, r.no, r.tgl, r.kop, r.bruto, r.tarif, r.pph, r.fas, r.neg, r.kjs]), [['3201012345678901', 'PEGAWAI 1', '2600AAA1', '2026-10-31', '21-100-01', 20000000, 4.5, 900000, 'Tanpa Fasilitas', 'IDN', '411121-100'], ['3201012345678902', 'PEGAWAI 2', '2600AAA2', '2026-10-31', '21-100-01', 5000000, 1, 50000, 'DTP', 'IDN', '411121-100'], ['3201012345678903', 'PEGAWAI 3', '2600AAA3', '2026-10-31', '21-100-01', 5400000, 0.25, 13500, 'Tanpa Fasilitas', 'IDN', '411121-100']]);
  assert.equal(h.lamp.L1B[0].pph, -63500);
  assert.deepEqual([h.lamp.L2[0].masa, h.lamp.L2[0].bruto], ['01-10/2026', 60000000]);
  assert.deepEqual(h.lamp.L3.map(r => [r.jenis, r.nama, r.objek, r.pph]), [['PPh 21', 'ANDI', 'Jasa', 250000], ['PPh 26', 'JOHN DOE', 'Imbalan', 1000000]]);
  assert.deepEqual([U.cocokkan(h.rinci, h.lamp).map(x => x.st), U.rumus(h.rinci), U.bruto(h.lamp)], [['cocok', 'cocok', 'cocok', 'nihil'], [], 51400000]);
});
test('SPT PPh 21/26: daftar yang jumlahnya tidak sama dengan TOTAL tidak dipakai', async () => {
  const [h] = (await baca(C.induk21({ ...M21, b: [900000, 0, 0, 900000, 0, 0] }), C.daftar21('L-IA', M21, [P21(1, 20000000, 4.5, 900000)], KK(0, 0, 21000000, 900000)))).hasil;
  assert.deepEqual(h.lamp, {});
  assert.match(h.catatan.join(' '), /L-IA ada di PDF, tetapi jumlah barisnya tidak sama/);
});

const LB = s => { const F = global.SptBadan.L1[s], lr = Object.fromEntries(F.LR.akun.map((a, i) => [a, /^4/.test(a) && a !== '4013' && !['4011', '4012'].includes(a) ? [900000000 + i, 0, 0, null, 0, 0, null, null] : [1000000 + i, null, null, null, i % 5 ? 0 : 20000, i % 7 ? 0 : 3000, i % 5 ? null : 'FPO-05', null]]));
  lr['4511'] = [7000000, 0, 5000000, null, 0, 0, null, null]; lr['4599'] = [4000000, 1500000, 0, null, 100000, 0, 'FPO-13', null];
  const nr = Object.fromEntries(F.NR.akun.map((a, i) => [a, [1000000 * (i + 1)]])), t = F.NR.hitung(nr); nr['3200'] = [nr['3200'][0] + t['1700'][0] - t['3300'][0]]; return { F, lr: F.LR.hitung(lr), nr: F.NR.hitung(nr) }; };
for (const s of ['A', 'B', 'C', 'D']) test(`SPT Badan: Induk dua halaman dan Lampiran 1${s} dibaca lengkap`, async () => {
  const S = global.SptBadan, { F, lr, nr } = LB(s), n4 = lr['4800'][7], pkp = n4 - 50000000, pph = Math.round(Math.floor(pkp / 1000) * 1000 * 0.22);
  const v = { C2: 5000000, C3: 1500000, 4: n4, 5: 0, 6: 0, 7: n4, 8: 50000000, 9: pkp, 10: 0, 12: pph, 13: 12000000, 14: 24000000, 15: 0, 16: 0, '17a': pph - 36000000, '17b': 0, '17c': pph - 36000000, '18a': 0, '18b': 0, 20: 3000000, '21j': 0 };
  const [h] = (await baca(...C.indukBadan({ npwp: NPWP, tahun: 2025, sektor: S.SEKTOR.find(x => x[0] === s)[1], tarif: 'a', v, ya: ['C2', 'C3', '8', '13', '21e'] }), C.lampiran1(s, { npwp: NPWP }, F, lr, nr))).hasil;
  assert.deepEqual([h.jenis, h.tahun, h.npwp, h.catatan], ['SPT Tahunan PPh Badan', 2025, NPWP, []]);
  assert.deepEqual(h.nilai, { pkp, pph });
  assert.ok(h.cek.every(c => c.ok), JSON.stringify(h.cek));
  Object.entries(v).forEach(([k, x]) => assert.equal(h.rinci[k][1], x, `angka ${k}`));
  assert.deepEqual(['B1', '11', 'C1a', 'C1b', 'C2', '5', '8', '16', '17b', '21a', '21e'].map(k => h.rinci[k][0]), ['ABCD'.indexOf(s) + 1, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1]);
  assert.equal(h.rinci['11p'], undefined);
  F.LR.semua.forEach(a => assert.deepEqual(h.l1.LR[a], lr[a], `akun ${a}`));
  F.NR.semua.forEach(a => assert.deepEqual(F.NR.hitung(h.l1.NR)[a].map(Math.abs), nr[a].map(Math.abs), `akun ${a}`));
  assert.deepEqual(S.cocokkan(h.rinci, h.l1).map(x => x.st), ['cocok', 'cocok', 'cocok', 'cocok']);
});
test('SPT Badan: Lampiran 1 yang jumlahnya tidak cocok tidak dipakai, tarif lainnya dan rugi terbaca', async () => {
  const { F, lr, nr } = LB('C'); lr['5400'] = lr['5400'].map(x => (x == null ? x : x + 5000));
  const v = { 4: -70000000, 7: -70000000, 8: 0, 9: 0, 12: 0, 13: 0, 14: 1000000, 15: 0, 16: 0, '17a': -1000000, '17b': 0, '17c': -1000000 };
  const [h] = (await baca(...C.indukBadan({ npwp: NPWP, tahun: 2025, sektor: 'Dagang', tarif: 'd', persen: 25, v }), C.lampiran1('C', { npwp: NPWP }, F, lr, nr))).hasil;
  assert.deepEqual([h.l1.LR, !!h.l1.NR], [undefined, true]);
  assert.match(h.catatan.join(' '), /Lampiran 1C bagian laba rugi ada di PDF, tetapi jumlahnya tidak cocok/);
  assert.deepEqual([h.rinci['4'][1], h.rinci['11'][0], h.rinci['11p'][1], h.rinci['17a'][1], h.cek.every(c => c.ok)], [-70000000, 4, 25, -1000000, true]);
});

const L3A = [['ACME PTE LTD', 'Singapura', '15-06-2025', 'Jasa', 100000000, 10000000, 'SGD', 850, 10000000]], L3B = [['PT PELANGGAN SATU', '0098765432101000', 'PPh Pasal 23', 500000000, 10000000, '2500ABC01', '20-03-2025'], ['PT PELANGGAN DUA', '0098765432102000', 'PPh Pasal 22', 200000000, 3000000, '2500ABC02', '11-11-2025']];
const L9 = { IA: [['0402', 'Motor operasional', '07/2023', 24000000, 15000000, 'Garis Lurus', 'Garis Lurus', 6000000, 'Bagian gudang'], ['0708', 'Laptop', '03/2025', 12000000, 0, 'Garis Lurus', 'Garis Lurus', 2500000, '']], IB: [['0403', 'Mobil', '01/2024', 160000000, 120000000, 'Garis Lurus', 'Saldo Menurun', 30000000, '']], IIA: [['0503', 'Gudang', '01/2020', 1000000000, 750000000, 'Garis Lurus', 'Garis Lurus', 50000000, '']], IIIA: [['0603', 'Merek', '01/2025', 40000000, 0, 'Garis Lurus', 'Garis Lurus', 10000000, '']] };
const VB = { 4: 1000000, 7: 1000000, 8: 0, 9: 1000000, 12: 220000, 13: 20000000, 14: 0, 15: 0, 16: 0, '17a': -19780000, '17b': 0, '17c': -19780000 }, IND = v => C.indukBadan({ npwp: NPWP, tahun: 2025, sektor: 'Dagang', tarif: 'a', v: { ...VB, ...v } });
test('SPT Badan: Lampiran 3 dan Lampiran 9 terbaca lengkap', async () => {
  const S = global.SptBadan, j3 = { a: 10000000, kembali: 3000000, neto: 100000000, nilai: 10000000, dpp: 700000000, b: 13000000 }, j9 = { a: 88500000, b: 70000000, d: 10000000, e: 8000000 };
  const [h] = (await baca(...IND(), C.lampiran3({ npwp: NPWP }, L3A, L3B, j3), C.lampiran9({ npwp: NPWP }, L9, j9))).hasil;
  assert.deepEqual(h.catatan, []);
  assert.deepEqual(h.lb.L3, { kembali: 3000000, A: [{ nama: 'ACME PTE LTD', negara: 'Singapura', tgl: '2025-06-15', jenis: 'Jasa', neto: 100000000, nilai: 10000000, mata: 'SGD', valas: 850, kredit: 10000000 }],
    B: [{ nama: 'PT PELANGGAN SATU', npwp: '0098765432101000', jenis: 'PPh Pasal 23', dpp: 500000000, pph: 10000000, no: '2500ABC01', tgl: '2025-03-20' }, { nama: 'PT PELANGGAN DUA', npwp: '0098765432102000', jenis: 'PPh Pasal 22', dpp: 200000000, pph: 3000000, no: '2500ABC02', tgl: '2025-11-11' }] });
  assert.deepEqual([h.lb.L9.b, h.lb.L9.e, h.lb.L9.rows.map(r => r.kel + r.kode)], [70000000, 8000000, ['IA0402', 'IA0708', 'IB0403', 'IIA0503', 'IIIA0603']]);
  assert.deepEqual(h.lb.L9.rows[0], { harta: 'Motor operasional', peroleh: '2023-07', biaya: 24000000, sisa: 15000000, mk: 'Garis Lurus', mf: 'Garis Lurus', susut: 6000000, ket: 'Bagian gudang', kode: '0402', kel: 'IA' });
  assert.ok(h.lb.L9.rows.every(r => S.susutWajar(r, 2025) === r.susut), 'contoh memakai tarif umum');
  assert.equal(S.cocokkan(h.rinci, null, h.lb).find(x => x.nama === 'Kredit pajak').st, 'cocok');
});
test('SPT Badan: Lampiran 3 dan 9 kosong diabaikan, yang jumlahnya beda ditolak', async () => {
  const nol = { a: 0, kembali: 0, dpp: 0, b: 0 }, [k] = (await baca(...IND({ 13: 0, '17a': 220000, '17c': 220000 }), C.lampiran3({ npwp: NPWP }, [], [], nol), C.lampiran9({ npwp: NPWP }, {}, { a: 0, b: 0, d: 0, e: 0 }))).hasil;
  assert.deepEqual([k.lb, k.catatan], [undefined, []]);
  const [h] = (await baca(...IND(), C.lampiran3({ npwp: NPWP }, L3A, L3B.slice(1), { a: 10000000, kembali: 0, dpp: 0, b: 13000000 }), C.lampiran9({ npwp: NPWP }, L9, { a: 1, b: 0, d: 10000000, e: 0 }))).hasil;
  assert.equal(h.lb, undefined);
  assert.match(h.catatan.join(' '), /Lampiran 3 ada di PDF, tetapi jumlah barisnya.*Lampiran 9 ada di PDF, tetapi jumlah barisnya/);
});

const L7 = [[2021, -200000000, 0, 50000000, 60000000, 40000000, 50000000, 0], [2023, -300000000, 0, 0, 0, 0, 250000000, 50000000], [2024, 120000000, 0, 0, 0, 0, 0, 0]];
test('SPT Badan: Lampiran 7 dan Lampiran 8 terbaca, termasuk rugi bertanda minus', async () => {
  const S = global.SptBadan, v = { 4: 1300000500, 7: 1300000500, 8: 300000000, 9: 1000000500, 12: 167200000, 13: 0, '17a': 167200000, '17c': 167200000 }, pdf = C.indukBadan({ npwp: NPWP, tahun: 2025, sektor: 'Dagang', tarif: 'c', v: { ...VB, ...v } });
  const [h] = (await baca(...pdf, C.lampiran7({ npwp: NPWP, tahun: 2025 }, L7, [300000000, 50000000]), C.lampiran8({ npwp: NPWP }, [9600000000, 500000000, 500000000, 55000000, 110000000, 165000000]))).hasil;
  assert.deepEqual(h.catatan, []);
  assert.deepEqual(h.lb.L7.rows.map(r => [r.tahun, r.nilai, r.k4, r.k3, r.k2, r.k1, r.k0, r.kb]), L7);
  assert.deepEqual(h.lb.L8, { bruto: 9600000000, pkp: 1000000000, a2: null });
  assert.deepEqual(S.cekRugi(h.lb.L7, 2025, 1300000500), []);
  const st = S.cocokkan(h.rinci, null, h.lb).slice(4).map(x => [x.nama, x.st]);
  assert.deepEqual(st.filter(x => /Kompensasi|31E|kena pajak|Kredit/.test(x[0])), [['Kredit pajak', 'nihil'], ['Kompensasi kerugian', 'cocok'], ['PPh terutang Pasal 31E', 'beda'], ['Penghasilan kena pajak', 'cocok']]);
});
test('SPT Badan: Lampiran 7 dan 8 yang tidak sesuai ditolak, yang kosong diabaikan', async () => {
  const d = { npwp: NPWP, tahun: 2025 }, [h] = (await baca(...IND(), C.lampiran7(d, L7, [1, 0]), C.lampiran8(d, [9600000000, 700000000, 300000000, 77000000, 66000000, 143000000]))).hasil;
  assert.equal(h.lb, undefined);
  assert.match(h.catatan.join(' '), /Lampiran 7 ada di PDF.*Lampiran 8 ada di PDF/);
  const [k] = (await baca(...IND(), C.lampiran7(d, [], [0, 0]), C.lampiran8(d, [0, 0, 0, 0, 0, 0]))).hasil;
  assert.deepEqual([k.lb, k.catatan], [undefined, []]);
  const [m] = (await baca(...IND(), C.lampiran8(d, [30000000000, 480000000, 2520000000, 52800000, 554400000, 607200000]))).hasil;
  assert.deepEqual(m.lb.L8, { bruto: 30000000000, pkp: 3000000000, a2: null });
});

const D25 = { npwp: NPWP, tahun: 2025 }, L4A = [['0098765432101000', 'BANK CONTOH', '28-404-01', 'Bunga deposito', 50000000, 20, 10000000], ['0098765432102000', 'PT SEWA', '28-403-02', 'Sewa bangunan', 30000000, 0.5, 150000]], L4B = [['01', 'Dividen', 'PT ANAK', 20000000]];
test('SPT Badan: Lampiran 4 dan Lampiran 6 terbaca', async () => {
  const S = global.SptBadan, [h] = (await baca(...IND({ C2: 80000000, C3: 20000000, 20: 14500000 }), C.lampiran4(D25, L4A, L4B, [80000000, 10150000, 20000000]), C.lampiran6(D25, [1000000000, 100000000, 900000000, 198000000, 24000000, 174000000, 14500000]))).hasil;
  assert.deepEqual(h.catatan, []);
  assert.deepEqual(h.lb.L4.A.map(r => [r.npwp, r.nama, r.kop, r.objek, r.dpp, r.tarif, r.pph]), L4A);
  assert.deepEqual(h.lb.L4.B, [{ kjp: '01', jenis: 'Dividen', sumber: 'PT ANAK', bruto: 20000000 }]);
  assert.deepEqual(h.lb.L6, { dasar: 1000000000, rugi: 100000000, pph: 198000000, kredit: 24000000, bulan: 12 });
  assert.deepEqual(S.cekFinal(h.lb.L4), []);
  assert.deepEqual(S.cocokkan(h.rinci, null, h.lb).filter(x => /Rincian|Angsuran/.test(x.nama)).map(x => x.st), ['cocok', 'cocok', 'cocok']);
});
test('SPT Badan: Lampiran 4 dan 6 yang salah ditolak, yang kosong diabaikan', async () => {
  const [h] = (await baca(...IND(), C.lampiran4(D25, L4A, L4B, [1, 10150000, 20000000]), C.lampiran6(D25, [1000000000, 0, 1000000000, 220000000, 0, 220000000, 5]))).hasil;
  assert.equal(h.lb, undefined);
  assert.match(h.catatan.join(' '), /Lampiran 4 ada di PDF.*Lampiran 6 ada di PDF/);
  const [k] = (await baca(...IND(), C.lampiran4(D25, [], [], [0, 0, 0]), C.lampiran6(D25, [null, null, null, null, null, null, null]), C.lampiran11a(D25, {}))).hasil;
  assert.deepEqual([k.lb, k.catatan], [undefined, []]);
  const [m] = (await baca(...IND(), C.lampiran6(D25, [600000000, 0, 600000000, 132000000, 12000000, 120000000, 20000000], 6))).hasil;
  assert.equal(m.lb.L6.bulan, 6);
});
test('SPT Badan: Lampiran 11A terbaca per bagian', async () => {
  const x = { I: [['0098765432101000', 'PT IKLAN', 'Jl. A 1', '05-02-2025', 'Iklan', 25000000, 'Kontrak 7', 500000, '2500AAA01'], ['3201010101010001', 'BUDI', 'Jl. B 2', '06-03-2025', 'Pameran', 5000000]], II: [['10-04-2025', 'Resto Z', 'Jl. C 3', 'Jamuan', 3000000, 'ANDI', 'Direktur', 'PT RELASI', 'Dagang', 'Rapat'], ['11-05-2025', 'Resto Y', 'Jl. D 4', 'Jamuan', 2000000, 'SITI', 'Manajer', 'PT MITRA', 'Jasa']],
    III: [['0098765432103000', 'CV MACET', 'Jl. E 5', 50000000, 20000000, 'Beban langsung', 'Perjanjian']], A4: [['Mes pegawai', '2022', 400000000, 60000000, 20000000, 80000000]], B: { alamat: 'Pulau Contoh', no1: 'KEP-9', tgl1: '02-01-2024', a: 7000000, d: 1000000, jml: 8000000 }, V: [['0098765432104000', 'CV KREDIT', 'Jl. F 6', 9000000, 8000000, 700000, 'Macet']] };
  const [h] = (await baca(...IND(), C.lampiran11a(D25, x))).hasil, L = h.lb.L11;
  assert.deepEqual(h.catatan, ['Lampiran 11A tidak punya baris jumlah di formulirnya, jadi bandingkan isinya dengan PDF.']);
  assert.deepEqual(L.I, [{ id: '0098765432101000', nama: 'PT IKLAN', alamat: 'Jl. A 1', tgl: '2025-02-05', jenis: 'Iklan', nilai: 25000000, ket: 'Kontrak 7', pph: 500000, bupot: '2500AAA01' }, { id: '3201010101010001', nama: 'BUDI', alamat: 'Jl. B 2', tgl: '2025-03-06', jenis: 'Pameran', nilai: 5000000, ket: '', pph: 0, bupot: '' }]);
  assert.deepEqual(L.II.map(r => [r.tgl, r.tempat, r.nilai, r.nama, r.jabatan, r.usaha, r.bidang, r.ket]), [['2025-04-10', 'Resto Z', 3000000, 'ANDI', 'Direktur', 'PT RELASI', 'Dagang', 'Rapat'], ['2025-05-11', 'Resto Y', 2000000, 'SITI', 'Manajer', 'PT MITRA', 'Jasa', '']]);
  assert.deepEqual(L.III, [{ id: '0098765432103000', nama: 'CV MACET', alamat: 'Jl. E 5', plafon: 50000000, piutang: 20000000, metode: 'Beban langsung', dok: 'Perjanjian' }]);
  assert.deepEqual(L.A4, [{ harta: 'Mes pegawai', tahun: 2022, nilai: 400000000, lalu: 60000000, ini: 20000000, sd: 80000000 }]);
  assert.deepEqual(L.B, { alamat: 'Pulau Contoh', no1: 'KEP-9', tgl1: '2024-01-02', no2: '', tgl2: '', a: 7000000, d: 1000000 });
  assert.deepEqual(L.V, [{ id: '0098765432104000', nama: 'CV KREDIT', alamat: 'Jl. F 6', awal: 9000000, akhir: 8000000, bunga: 700000, kategori: 'Macet' }]);
});
const L2A = [['ANDI CONTOH', 'Jl. Satu No. 1', 'Indonesia', '3201010101010001', 'Direktur', 600000000, 60, 90000000], ['PT INDUK', 'Jl. Dua', 'Indonesia', '0098765432105000', 'Pemegang saham', 400000000, 40, 60000000], ['SITI CONTOH', 'Jl. Tiga', 'Indonesia', '3201010101010002', 'Komisaris']], L2B = [['PT INDUK', 'Indonesia', '0098765432105000', null, null, 250000000, 3, 6.5], ['PT ANAK', 'Indonesia', '0098765432106000', 100000000, 25, null, null, null, 80000000, 2, 5]];
test('SPT Badan: Lampiran 2 terbaca', async () => {
  const S = global.SptBadan, [h] = (await baca(...IND(), C.lampiran2(D25, L2A, L2B, [1000000000, 150000000, 250000000, 80000000]))).hasil;
  assert.deepEqual(h.catatan, ['Jumlah penyertaan modal di Lampiran 2 Bagian B tidak ada di formulirnya, jadi bandingkan kolom itu dengan PDF.']);
  assert.deepEqual(h.lb.L2.A.map(r => S.DAFTAR.L2A.kolom.map(k => r[k[0]])), [L2A[0], L2A[1], [...L2A[2], 0, 0, 0]]);
  assert.deepEqual(h.lb.L2.B.map(r => S.DAFTAR.L2B.kolom.map(k => r[k[0]])), L2B.map(r => Array.from({ length: 11 }, (_, i) => r[i] ?? 0)));
  assert.deepEqual(S.cekPemilik(h.lb.L2), []);
});
test('SPT Badan: Lampiran 2 dengan satu angka jumlah, kosong, dan salah', async () => {
  const [a] = (await baca(...IND(), C.lampiran2(D25, L2A.map(r => r.slice(0, 7)), [L2B[1].map((v, i) => (i === 3 || i === 4 ? null : v))], [1000000000, null, null, 80000000]))).hasil;
  assert.deepEqual([a.catatan, a.lb.L2.A.length, a.lb.L2.B[0].piutang], [[], 3, 80000000]);
  const [b] = (await baca(...IND(), C.lampiran2(D25, L2A, [], [1, 150000000, null, null]))).hasil;
  assert.equal(b.lb, undefined); assert.match(b.catatan.join(' '), /Lampiran 2 ada di PDF/);
  const [c] = (await baca(...IND(), C.lampiran2(D25, L2A, [], [null, 150000000, null, null]))).hasil;
  assert.equal(c.lb, undefined, 'jumlah modal tidak terbaca');
  const [d] = (await baca(...IND(), C.lampiran2(D25, [], [], [null, null, null, null]))).hasil;
  assert.deepEqual([d.lb, d.catatan], [undefined, []]);
});
const L10A = [['PT INDUK', '0098765432105000', 'Indonesia', ['Kepemilikan', 'saham/penyertaan'], 'Perdagangan besar', ['Penjualan barang', 'berwujud (bahan', 'baku, barang jadi)'], 9000000000, ['Comparable', 'Uncontrolled Price'], ['Ada pembanding', 'internal']], ['ABC LTD', 'T-99887', 'Hong Kong', ['Penguasaan'], 'Jasa', ['Biaya bunga'], 120000000, ['Metode Lainnya'], 'Suku bunga pasar']];
test('SPT Badan: Lampiran 10A sampai 10D terbaca', async () => {
  const b = { '1a': 1, '1b': 1, '1c': 0, '1d': 0, '2a': 1, '2b': 1, '2c': 1, '3a': 0, '3b': 1, '3c': 0, '3d': 0, '3e': 0, '4a': 1, '4b': 1, '4c': 0 }, dok = { m1: 1, m2: 1, m3: 1, m5: 1, k1: 1, k2: 1, k3: 1, k4: 1, k5: 1 };
  const [h] = (await baca(...IND(), C.lampiran10a(D25, L10A), C.lampiran10b(D25, b), C.lampiran10c(D25, [['ABC LTD', 'Biaya bunga', 'Hong Kong', 120000000]], 1), C.lampiran10d(D25, { ...dok, tgl1: '28042026', tgl2: '05052026' }))).hasil, L = h.lb.L10;
  assert.deepEqual(h.catatan, ['Lampiran 10A dan 10C tidak punya baris jumlah di formulirnya, jadi bandingkan isinya dengan PDF.']);
  assert.deepEqual(L.A, [{ nama: 'PT INDUK', npwp: '0098765432105000', negara: 'Indonesia', hub: 'Kepemilikan saham/penyertaan', usaha: 'Perdagangan besar', jenis: 'Penjualan barang berwujud', nilai: 9000000000, metode: 'Perbandingan harga antarpihak independen (CUP)', alasan: 'Ada pembanding internal' }, { nama: 'ABC LTD', npwp: 'T99887', negara: 'Hong Kong', hub: 'Penguasaan', usaha: 'Jasa', jenis: 'Biaya bunga', nilai: 120000000, metode: 'Metode lainnya', alasan: 'Suku bunga pasar' }]);
  assert.deepEqual(L.C, [{ nama: 'ABC LTD', jenis: 'Biaya bunga', negara: 'Hong Kong', nilai: 120000000 }]);
  assert.deepEqual(L.B, { ...b, h: 1, ...dok, tgl1: '2026-04-28', tgl2: '2026-05-05' });
});
test('SPT Badan: Lampiran 10 kosong diabaikan, centang yang tidak terbaca diberi catatan', async () => {
  const [k] = (await baca(...IND(), C.lampiran10a(D25, []), C.lampiran10b(D25, {}), C.lampiran10c(D25, [], null), C.lampiran10d(D25, {}))).hasil;
  assert.deepEqual([k.lb, k.catatan], [undefined, []]);
  const [h] = (await baca(...IND(), C.lampiran10a(D25, L10A), C.lampiran10b(D25, {}), C.lampiran10d(D25, {}))).hasil;
  assert.match(h.catatan.join(' '), /Kotak centang Lampiran 10B dan 10D tidak terbaca/);
});
const JT = 1e6, PMK = (() => {
  const X = [['PT ABC', 'Afiliasi', [800000, 750000, 750000, 750000, 740000, 740000, 740000, 740000, 725000, 725000, 725000, 725000], 96000], ['PT JKL', 'Independen', [900000, 900000, 900000, 900000, 900000, 900000, 660000, 660000, 660000, 660000, 660000, 660000], 20660], ['WWW CO LTD', 'Independen', [2500000, 2500000, 2500000, 2500000, 2500000, 2500000, 1970000, 1970000, 1970000, 1970000, 1970000, 1970000], 100575], ['UTANG DAGANG', 'Independen', [800000, 790000, 750000, 820000, 850000, 720000, 800000, 810000, 845000, 860000, 805000, 810000], 10765]];
  const M = [['Modal Saham', Array(12).fill(150000)], ['Agio Saham', Array(12).fill(110000)], ['Laba Ditahan', [425000, 425000, 575000, 300000, 300000, 600000, 400000, 400000, 700000, 400000, 400000, 475000]], ['Pinjaman Tanpa Bunga dari XXX Ltd', [50000, 50000, 50000, 50000, 70000, 70000, 70000, 30000, 30000, 30000, 50000, 50000]]];
  const s = L => Object.fromEntries(L.map((v, i) => ['s' + (i + 1), v * JT]));
  return { X, M, A: X.map(([nama, hb, L, b], i) => ({ id: '009876543210' + i + '000', nama, hb, ...s(L), bunga: b * JT })), MD: M.map(([jenis, L]) => ({ jenis, ...s(L) })) };
})();
const rata = L => L.reduce((a, b) => a + b, 0) / 12, jumlahKol = R => Array.from({ length: 13 }, (_, i) => R.reduce((n, r) => n + r[r.length - 13 + i], 0));
const U11 = (() => {
  const A = PMK.X.map(([n, h, L], i) => ['009876543210' + i + '000', n, h, ...L.map(v => v * JT), rata(L) * JT]), M = PMK.M.map(([n, L]) => [n, ...L.map(v => v * JT), rata(L) * JT]), III = [[64000, 32000], [13773, 6887], [67050, 33525], [7177, 3588]].map(([b, t], i) => [PMK.X[i][0], rata(PMK.X[i][2]) * JT, PMK.X[i][3] * JT, b * JT, t * JT]);
  return { e: [900000 * JT, 50000 * JT, 220000 * JT, 228000 * JT], A, M, III, jA: jumlahKol(A), jM: jumlahKol(M), j3: [1, 2, 3, 4].map(c => III.reduce((n, r) => n + r[c], 0)), ln: 1 };
})(), C11 = [['WWW CO LTD', 'Main St 1', 'Singapura', 'USD', 16500, 2500000 * JT, 0, 530000 * JT, 1970000 * JT, '01-07-2023', '30-06-2028', 4.5, 100000 * JT, 575 * JT, 'Modal kerja']], J11 = [2500000 * JT, 0, 530000 * JT, 1970000 * JT, 100000 * JT, 575 * JT];
test('SPT Badan: Lampiran 11B dan 11C terbaca (contoh PMK 169)', async () => {
  const S = global.SptBadan, [h] = (await baca(...IND(), C.lampiran11b(D25, U11), C.lampiran11c(D25, C11, J11))).hasil, L = h.lb.LU;
  assert.deepEqual(h.catatan, []);
  assert.deepEqual(L.A, PMK.A.map((r, i) => ({ ...r, boleh: U11.III[i][3] })));
  assert.deepEqual(L.M, PMK.MD);
  assert.deepEqual(L.B, { e1: 900000 * JT, e2: 50000 * JT, e3: 220000 * JT, e4: 228000 * JT, ln: 1 });
  assert.deepEqual(L.C, [{ nama: 'WWW CO LTD', alamat: 'Main St 1', negara: 'Singapura', mata: 'USD', kurs: 16500, awal: 2500000 * JT, tambah: 0, kurang: 530000 * JT, akhir: 1970000 * JT, mulai: '2023-07-01', tempo: '2028-06-30', persen: 4.5, bunga: 100000 * JT, biaya: 575 * JT, untuk: 'Modal kerja' }]);
  assert.doesNotMatch(S.cekLU(L).join(' '), /di SPT/, 'selisih karena PMK membulatkan DER menjadi 6 masih wajar');
});
test('SPT Badan: Lampiran 11B dan 11C kosong, salah, dan bagian tahun', async () => {
  const [k] = (await baca(...IND(), C.lampiran11b(D25, {}), C.lampiran11c(D25, []))).hasil;
  assert.deepEqual([k.lb, k.catatan], [undefined, []]);
  const [s] = (await baca(...IND(), C.lampiran11b(D25, { ...U11, jA: [...U11.jA.slice(0, 12), 5], j3: [1, 2, 3, 4] }), C.lampiran11c(D25, C11, [1, 0, 1, 1, 1, 1]))).hasil;
  assert.match(s.catatan.join(' '), /II\.A ada di PDF.*Lampiran 11C ada di PDF/); assert.deepEqual([s.lb.LU.A, s.lb.LU.C, s.lb.LU.M.length], [[], [], 4]);
  const [t] = (await baca(...IND(), C.lampiran11b(D25, { ...U11, j3: [1, 2, 3, 4] }))).hasil;
  assert.match(t.catatan.join(' '), /Bagian III tidak terbaca/); assert.ok(t.lb.LU.A.every(r => r.bunga === 0 && !('boleh' in r)));
  const enam = [['1', 'BANK', 'Independen', ...Array(6).fill(6e6), ...Array(6).fill(0), 6e6]], [b] = (await baca(...IND(), C.lampiran11b(D25, { A: enam, jA: enam[0].slice(3) }))).hasil;
  assert.deepEqual([b.lb.LU.B.bulan, b.lb.LU.A.length], [6, 1]);
});
const lima = ubah => {
  const j = L => [...L, L.reduce((a, b) => a + b, 0)], a = Array.from({ length: 12 }, (_, i) => 100e6 + i * 1e6), b = [...Array(6).fill(0), ...Array(6).fill(50e6)], bruto = a.map((v, i) => v + b[i]), terutang = bruto.map(v => v * 0.005), potong = bruto.map((_, i) => (i === 2 ? 100000 : 0)), setor = terutang.map((v, i) => v - potong[i] + (i === 4 ? 300000 : 0));
  return { A: [['0098765432100000000000', 'TOKO PUSAT', 'Jl. Mawar No. 10', 'Sukamaju', 'Cilodong', 'Kota Depok', 'Jawa Barat'], ['0098765432100000000001', 'TOKO CABANG', 'Jl. Melati 25', 'Beji', 'Beji', 'Kota Depok', 'Jawa Barat']], T: [['TOKO PUSAT', ...j(a)], ['TOKO CABANG', ...j(b)]], bruto: j(bruto), terutang: j(terutang), setor: j(setor), potong: j(potong), selisih: j(terutang.map((v, i) => v - setor[i] - potong[i])), ...ubah };
};
test('SPT Badan: Lampiran 5 terbaca', async () => {
  const S = global.SptBadan, x = lima(), [h] = (await baca(...IND(), C.lampiran5(D25, x))).hasil, L = h.lb.L5;
  assert.deepEqual(h.catatan, []);
  assert.deepEqual(L.A.map(r => Object.values(r)), x.A);
  assert.deepEqual(L.T.map(r => [r.nama, ...S.BULAN12.map(([k]) => r[k])]), x.T.map(r => r.slice(0, 13)));
  assert.deepEqual([L.P.length, L.P[2], L.B], [12, { bl: 'Maret', setor: 415000 - 5000 + 0, potong: 100000 }, {}].map((v, i) => (i === 1 ? { bl: 'Maret', setor: x.setor[2], potong: 100000 } : v)));
  assert.deepEqual([S.hitung5(L).selisih, S.hitung5(L).lebih], [-300000, 300000]);
  const [p] = (await baca(...IND(), C.lampiran5(D25, lima({ lalu: -100000, karena: -200000 })))).hasil;
  assert.deepEqual([p.lb.L5.B.lalu, S.hitung5(p.lb.L5).lebih], [-100000, 200000]);
});
test('SPT Badan: Lampiran 5 kosong, salah jumlah, dan tarif lain', async () => {
  const x = lima(), satu = async u => (await baca(...IND(), C.lampiran5(D25, u))).hasil[0];
  const k = await satu({}); assert.deepEqual([k.lb, k.catatan], [undefined, []]);
  const a = await satu(lima({ bruto: x.bruto.map((v, i) => (i === 3 ? v + 5000 : v)) })); assert.match(a.catatan.join(), /Bagian B ada di PDF/); assert.deepEqual([a.lb.L5.A.length, a.lb.L5.T.length], [2, 0]);
  const b = await satu(lima({ setor: x.setor.map((v, i) => (i === 3 ? v + 5000 : v)) })); assert.match(b.catatan.join(), /Isi PPh final/); assert.deepEqual([b.lb.L5.T.length, b.lb.L5.P.length], [2, 0]);
  const t = x.terutang.map(v => v * 2), c = await satu(lima({ terutang: t, setor: t, potong: Array(13).fill(0), selisih: Array(13).fill(0) })); assert.match(c.catatan.join(), /tidak sama dengan 0,5%/); assert.equal(c.lb.L5.P.length, 12);
});
const M13 = 1e6, A13 = [['KEP-1/KM.3/2022', '10-01-2022', 'KEP-2/KM.3/2024', '10-01-2024', null, null, 60000 * M13, 60000 * M13, 'Baru', '24101', ['Pengurangan', 'penghasilan neto;', 'penyusutan dipercepat'], 30, null, 60000 * M13, 60000 * M13, '01-02-2024', 2, 3000 * M13], ['KEP-9/KM.3/2023', '11-01-2023', 'KEP-8/KM.3/2025', '10-01-2025', 1000000, 16000 * M13, null, 16000 * M13, 'Perluasan', '10101', ['Pengurangan', 'penghasilan neto'], 60, 2, 12000 * M13, 12000 * M13, '15-03-2025', 1, 1200 * M13]];
const B13 = { A: [['PKS-01/2025', '05-01-2025', 'SMK CONTOH', 'Magang siswa'], ['PKS-02/2025', '06-02-2025', 'BLK KOTA', 'Pelatihan las']], b: [100, 50, 25, 20, 5, 200].map(v => v * M13), C: [['PROP-001', '2021', '2025', 900 * M13, '2025', 100, 900 * M13], ['PROP-002', '2022', '2025', 100 * M13, '2025', 150, 150 * M13]], jC: 1050 * M13, d: [1050, 50, 1000, 428, 428, 572].map(v => v * M13) };
const C13 = [['KEP-3/KM.3/2022', '10-01-2022', 'KEP-4/KM.3/2024', '10-01-2024', 5, 2, 50, 500 * M13, 110 * M13, 55 * M13]];
test('SPT Badan: Lampiran 13A, 13B, dan 13C terbaca', async () => {
  const S = global.SptBadan, [h] = (await baca(...IND(), C.lampiran13a(D25, A13, 4200 * M13), C.lampiran13b(D25, B13), C.lampiran13c(D25, C13, 55 * M13))).hasil, L = h.lb.L13;
  assert.deepEqual(h.catatan, []);
  assert.deepEqual(L.A.map(r => [r.no1, r.tgl1, r.no2, r.asing, r.ekui, r.rupiah, r.setuju, r.bentuk, r.bidang, r.fas, r.persen, r.tambah, r.real, r.mulai, r.ke, r.jumlah]), [['KEP-1/KM.3/2022', '2022-01-10', 'KEP-2/KM.3/2024', 0, 0, 60000 * M13, 60000 * M13, 'Baru', '24101', 'Pengurangan penghasilan neto; Penyusutan/amortisasi dipercepat', 30, 0, 60000 * M13, '2024-02-01', 2, 3000 * M13], ['KEP-9/KM.3/2023', '2023-01-11', 'KEP-8/KM.3/2025', 1000000, 16000 * M13, 0, 16000 * M13, 'Perluasan', '10101', 'Pengurangan penghasilan neto', 60, 2, 12000 * M13, '2025-03-15', 1, 1200 * M13]]);
  assert.deepEqual(L.P, [{ no1: 'PKS-01/2025', tgl1: '2025-01-05', mitra: 'SMK CONTOH', ket: 'Magang siswa' }, { no1: 'PKS-02/2025', tgl1: '2025-02-06', mitra: 'BLK KOTA', ket: 'Pelatihan las' }]);
  assert.deepEqual(L.R, [{ no1: 'PROP-001', dari: 2021, sampai: 2025, biaya: 900 * M13, haki: 2025, persen: 100, tambahan: 900 * M13 }, { no1: 'PROP-002', dari: 2022, sampai: 2025, biaya: 100 * M13, haki: 2025, persen: 150, tambahan: 150 * M13 }]);
  assert.deepEqual(L.C, [{ no1: 'KEP-3/KM.3/2022', tgl1: '2022-01-10', no2: 'KEP-4/KM.3/2024', tgl2: '2024-01-10', lama: 5, ke: 2, persen: 50, pkp: 500 * M13, pph: 110 * M13, fasil: 55 * M13 }]);
  const p = h.rinci['9'][1]; assert.deepEqual(L.B, { a: 100 * M13, b: 50 * M13, c: 25 * M13, d: 20 * M13, e: 5 * M13, lalu: 50 * M13, ...(Math.abs(p * 0.4 - 428 * M13) > 400 ? { d4: 428 * M13 } : {}) });
  const n = S.hitung13(L, h.rinci); assert.deepEqual([n.neto, n.vokasi, n.d1, n.d2, n.d3, n.d4, n.d5, n.d6, n.pph].map(v => v / M13), [4200, 200, 1050, 50, 1000, 428, 428, 572, 55]);
  assert.deepEqual(S.cek13({ ...L, C: [] }, null, 2025), []);
});
test('SPT Badan: Lampiran 13 kosong dan salah jumlah', async () => {
  const [k] = (await baca(...IND(), C.lampiran13a(D25, []), C.lampiran13b(D25, {}), C.lampiran13c(D25, []))).hasil;
  assert.deepEqual([k.lb, k.catatan], [undefined, []]);
  const [s] = (await baca(...IND(), C.lampiran13a(D25, A13, 5), C.lampiran13b(D25, { ...B13, b: [1, 2, 3, 4, 5, 99], jC: 7 }), C.lampiran13c(D25, C13, 5))).hasil;
  ['13A ada', '13B Bagian C ada', '13C ada', '13B Bagian B ada'].forEach(t => assert.match(s.catatan.join('|'), new RegExp('Lampiran ' + t)));
  assert.deepEqual([s.lb.L13.A, s.lb.L13.R, s.lb.L13.C, s.lb.L13.B, s.lb.L13.P.length], [[], [], [], {}, 2]);
});
const J14 = 1e6, R14 = [['2021', 500 * J14, ['Sarana dan prasarana yang', 'digunakan sendiri'], 0, 0, 200 * J14, 0, 0, 0, 0], ['', null, ['Ditanamkan dalam', 'dana abadi'], 0, 0, 200 * J14, 0, 400 * J14, 100 * J14, 100 * J14], ['2022', 600 * J14, ['Sarana dan prasarana untuk', 'fasilitas umum'], 0, 240 * J14, 0, 0, 240 * J14, 360 * J14, 0], ['2025', 100 * J14, [], null, null, null, null, 0, 100 * J14, 0]];
test('SPT Badan: Lampiran 14 terbaca', async () => {
  const S = global.SptBadan, [h] = (await baca(...IND(), C.lampiran14(D25, R14, [560 * J14, 100 * J14]))).hasil, L = h.lb.L14, t = { t1: 0, t2: 0, t3: 0, t4: 0, lewat: 0 };
  assert.deepEqual(h.catatan, []);
  assert.deepEqual(L.rows, [{ ...t, tahun: 2021, sedia: 500 * J14, bentuk: 'Sarana prasarana dipakai sendiri', t3: 200 * J14 }, { ...t, tahun: 2021, sedia: 0, bentuk: 'Dana abadi', t3: 200 * J14 }, { ...t, tahun: 2022, sedia: 600 * J14, bentuk: 'Sarana prasarana fasilitas umum', t2: 240 * J14 }, { ...t, tahun: 2025, sedia: 100 * J14, bentuk: '' }]);
  const n = S.hitung14(L, 2025); assert.deepEqual([n.sisa, n.lewat, n.dapat], [560 * J14, 100 * J14, 460 * J14]);
});
test('SPT Badan: Lampiran 14 kosong, salah jumlah, dan lewat waktu yang berbeda', async () => {
  const [k] = (await baca(...IND(), C.lampiran14(D25, [], [0, 0]))).hasil; assert.deepEqual([k.lb, k.catatan], [undefined, []]);
  const [s] = (await baca(...IND(), C.lampiran14(D25, R14, [5, 100 * J14]))).hasil; assert.match(s.catatan.join(), /Lampiran 14 ada di PDF/); assert.equal(s.lb, undefined);
  const Q = R14.map((r, i) => (i === 1 ? [...r.slice(0, 9), 70 * J14] : r)), [b] = (await baca(...IND(), C.lampiran14(D25, Q, [560 * J14, 70 * J14]))).hasil;
  assert.match(b.catatan.join(), /lewat 4 tahun di Lampiran 14 tidak sama/); assert.equal(b.lb.L14.rows[1].lewat, 70 * J14);
});

test('PDF yang terunggah dua kali jadi satu kartu, normal dan pembetulan tetap dua', () => {
  const B = globalThis.BacaSpt, k = (x = {}) => ({ jenis: 'PPh 21', masa: 3, tahun: 2026, pb: 0, bpe: 'BPE-1', nilai: { bruto: 100, pph: 5 }, ...x });
  assert.equal(B.tanpaDobel([k(), k()]).length, 1);
  assert.deepEqual(B.tanpaDobel([k({ bpe: '' }), k()]).map(p => p.bpe), ['BPE-1']);
  assert.deepEqual(B.tanpaDobel([k({ nilai: {} }), k()]).map(p => p.nilai.pph), [5]);
  assert.equal(B.tanpaDobel([k(), k({ pb: 1, bpe: 'BPE-2' })]).length, 2);
  assert.equal(B.tanpaDobel([k(), k({ nilai: { bruto: 100, pph: 6 } })]).length, 2);
  assert.equal(B.tanpaDobel([k(), k({ masa: 4 })]).length, 2);
  assert.equal(B.tanpaDobel([k({ nilai: {}, bpe: '' }), k({ nilai: {}, bpe: '' })]).length, 2);
});

/* bukti setor: susunan tiap bank berbeda, jadi diuji dengan beberapa bentuk */
const kata = L => L.flatMap((r, i) => r.map(([x, s]) => ({ p: 1, x, y: 40 + i * 20, w: s.length * 5, s })));
test('Bukti setor: label di kiri, isi di kanan', () => {
  const h = B.bacaSetor(kata([[[40, 'BUKTI PENERIMAAN NEGARA']], [[40, 'NTPN'], [200, ': 1A2B3C4D5E6F7G8H']], [[40, 'NTB'], [200, ': 000000123456']], [[40, 'Kode Billing'], [200, ': 126021234567890']], [[40, 'Tanggal dan Jam Bayar'], [200, ': 10-03-2026 09:15:00']],
    [[40, 'NPWP'], [200, ': ' + NPWP]], [[40, 'Kode Akun Pajak'], [200, ': 411121']], [[40, 'Kode Jenis Setoran'], [200, ': 100']], [[40, 'Masa Pajak'], [200, ': 02022026']], [[40, 'Jumlah Setoran'], [200, ': Rp 165.000,00']]]));
  assert.deepEqual([h.ada, h.npwp, h.ntpn, h.tgl], [true, NPWP, '1A2B3C4D5E6F7G8H', '2026-03-10']);
  assert.deepEqual(h.rows, [{ kap: '411121', kjs: '100', nilai: 165000, masa: 2, tahun: 2026, pajak: 'PPh 21' }]);
});
test('Bukti setor: beberapa kode akun pajak dalam satu NTPN', () => {
  const h = B.bacaSetor(kata([[[40, 'NPWP : ' + NPWP]], [[40, 'NTPN']], [[40, 'ABCD1234EFGH5678']], [[40, 'Tanggal Pembayaran : 26 Maret 2026']], [[40, 'KAP'], [120, 'KJS'], [200, 'Masa Pajak'], [300, 'Nilai']],
    [[40, '411124'], [120, '100'], [200, '02022026'], [300, '40.000']], [[40, '411128'], [120, '403'], [200, 'Februari 2026'], [300, '500.000']], [[40, 'Total'], [300, '540.000']]]));
  assert.equal(h.ntpn, 'ABCD1234EFGH5678');
  assert.deepEqual(h.rows.map(r => [r.pajak, r.masa, r.tahun, r.nilai]), [['PPh 23', 2, 2026, 40000], ['PPh 4(2)', 2, 2026, 500000]]);
});
test('Bukti setor: yang tidak terbaca dibiarkan kosong, dan kode yang bukan setoran masa ditandai', () => {
  const h = B.bacaSetor(kata([[[40, 'Kode Billing : 126021234567890']], [[40, 'NPWP : ' + NPWP]], [[40, 'Akun 411211-300']]]));
  assert.deepEqual([h.ntpn, h.tgl, h.rows], ['', '', [{ kap: '411211', kjs: '300', nilai: null, masa: 0, tahun: 0, pajak: null }]]);
  assert.deepEqual(B.bacaSetor([]), { ada: false, npwp: '', ntpn: '', tgl: '', rows: [] });
  assert.deepEqual([['411126', '100'], ['411126', '200'], ['411128', '420'], ['411128', '403'], ['411211', '100'], ['411211', '102'], ['411211', '900'], ['411122', '900'], ['411618', '100']].map(k => B.pajakDariKap(...k)), ['PPh 25', 'PPh 29', 'PPh final 0,5%', 'PPh 4(2)', 'PPN', 'PPN JLN', null, 'PPh 22', null]);
  const th = B.bacaSetor(kata([[[40, 'KAP-KJS : 411126-200']], [[40, 'Masa Pajak : 01122025']], [[40, 'Nominal : 5.000.000']]])).rows[0];
  assert.deepEqual([th.pajak, th.masa, th.tahun, th.nilai], ['PPh 29', 0, 2025, 5000000]);
});
