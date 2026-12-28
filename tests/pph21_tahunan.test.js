'use strict';
/* PPh 21 Desember: pajak setahun dikurangi yang sudah dipotong. Semua data di sini fiktif. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ctx = vm.createContext({ console });
ctx.window = ctx;
for (const f of ['tax.js', 'web/pajak-inti.js', 'web/hak-wajib.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f });
const PI = ctx.PajakInti, N = s => s.toLowerCase(), salin = v => JSON.parse(JSON.stringify(v));
const baris = (n, ptkp, b, p, o = {}) => ({ v: b, pot: 0, cara: 'master', p, L: [{ n, ptkp, st: 'Tetap', b, p }], ...o });
/* gaji 11 bulan, THR di Maret; p = PPh TER sebulan */
const lalu = (n, k, b, p, thr) => Array.from({ length: 11 }, (_, i) => [i + 1, i === 2 ? [baris(n, k, b, thr / 2), baris(n, k, b, thr / 2)] : [baris(n, k, b, p)]]);

test('Desember: kurang potong, dan lebih potong menjadi minus', () => {
  const kasus = [['Andi', 'K/1', 10e6, 150000, 1600000, 50000], ['Rina', 'TK/0', 6e6, 45000, 480000, 75000], ['Dedi', 'K/3', 45e5, 0, 112500, -112500]];
  kasus.forEach(([n, k, b, p, thr, hasil]) => {
    const R = [baris(n, k, b, p)], q = PI.akhirTahun21(R, lalu(n, k, b, p, thr), N);
    assert.deepEqual([R[0].p, R[0].L[0].p, q.orang[0].bulan, q.orang[0].bruto], [hasil, hasil, 12, b * 13], n);
  });
});

test('biaya jabatan 5% paling banyak 500 ribu sebulan, dan lapisan Pasal 17', () => {
  const h = salin(PI.pph21Setahun({ bruto: 400e6, bulan: 12, ptkp: 'TK/0', sudah: 0 }));
  assert.deepEqual([h.jabatan, h.pkp, h.pajak], [6e6, 340e6, 3e6 + 285e5 + 225e5]);
  assert.equal(PI.pph21Setahun({ bruto: 100e6, bulan: 4, ptkp: 'TK/0', sudah: 0 }).jabatan, 2e6);
});

test('yang lebih dipotong di buku ikut dikurangkan, yang kurang memakai angka seharusnya', () => {
  const L = lalu('Andi', 'K/1', 10e6, 150000, 1600000), R = () => [baris('Andi', 'K/1', 10e6, 150000)];
  L[0][1][0].cara = 'buku'; L[0][1][0].pot = 170000;
  L[1][1][0].cara = 'buku'; L[1][1][0].pot = 100000;
  const a = R(); PI.akhirTahun21(a, L, N); assert.equal(a[0].p, 30000);
  const b = R(); b[0].cara = 'buku'; b[0].pot = 150000; PI.akhirTahun21(b, L, N); assert.equal(b[0].kurang, -120000);
});

test('rincian bulan lalu belum pasti: Desember tidak dihitung setahun', () => {
  const L = lalu('Andi', 'K/1', 10e6, 150000, 1600000), R = [baris('Andi', 'K/1', 10e6, 150000)];
  L[4][1][0].cara = 'anggapan'; L[7][1][0] = { v: 5e6, cara: 'kosong', p: null, L: [] };
  assert.deepEqual(salin(PI.akhirTahun21(R, L, N).ragu), [5, 8]); assert.equal(R[0].p, 150000);
});

test('dua pembayaran di Desember dibagi, honor bukan pegawai tidak ikut, dan yang berhenti disebut', () => {
  const L = lalu('Andi', 'K/1', 10e6, 150000, 1600000), R = [baris('Andi', 'K/1', 7e6, 1), baris('Andi', 'K/1', 3e6, 1), baris('Budi', 'TK/0', 8e6, 200000)];
  R[2].L[0].st = 'Bukan pegawai'; L[1][1].push(baris('Sari', 'TK/0', 5e6, 0));
  const q = PI.akhirTahun21(R, L, N);
  assert.deepEqual([R[0].p + R[1].p, R[0].p, R[2].p], [50000, 35000, 200000]);
  assert.deepEqual(salin(q.berhenti), [{ n: 'Sari', bulan: 2 }]);
});

test('Hak & Kewajiban: lebih potong mengurangi kewajiban Desember', () => {
  const doc = (id, g, T = {}) => ({ id, tgl: '2026-12-25', vch: 'V' + id, nama: '', ket: 'Gaji', T, jurnal: true, g21: { '5311-01': g }, L: [{ key: '5311-01', kode: '5311-01', nm: 'Gaji', app: '5311-01', v: 45e5, ci: { a: '5311-01' } }] });
  const o = salin(ctx.HakWajib.ringkas(ctx.HakWajib.susun({ docs: [doc(1, 125000), doc(2, -112500)] }).rows))[0];
  assert.deepEqual([o.seh, o.belum], [12500, 12500]);
});

test('jurnal gaji Desember yang lebih potong mendebit utang PPh 21', () => {
  const app = fs.readFileSync(path.join(__dirname, '../web/app.js'), 'utf8');
  assert.match(app, /x\.pph<0\?\[PPH_AK\[x\.pphJ\],-x\.pph,0\]/);
  assert.match(app, /if\(a==='semua'\)[\s\S]{0,700}S\(\)\.docs\.find\(d=>d\.id===r\.id\)/);
});

test('berhenti di Juni: setahun dihitung di bulan itu, 6 bulan bekerja, pegawai lain tetap TER', () => {
  const L = lalu('Andi', 'K/1', 10e6, 150000, 1600000).slice(0, 5).map(([m, r]) => [m, [...r, baris('Rina', 'TK/0', 6e6, 45000)]]);
  const R = [baris('Andi', 'K/1', 10e6, 150000), baris('Rina', 'TK/0', 6e6, 45000)];
  const q = PI.akhirTahun21(R, L, N, 6, n => (N(n) === 'andi' ? 6 : 12));
  assert.deepEqual([R[0].p, R[1].p, q.orang.length], [-2000000, 45000, 1]);
  const o = q.orang[0]; assert.deepEqual([o.bulan, o.bruto, o.jabatan, o.pkp, o.pajak, o.sudah], [6, 70e6, 3e6, 4e6, 200000, 2200000]);
});

test('Desember: yang sudah berhenti di Juni tidak dihitung lagi', () => {
  const L = lalu('Andi', 'K/1', 10e6, 150000, 1600000).slice(0, 6), R = [baris('Rina', 'TK/0', 6e6, 45000)];
  const q = PI.akhirTahun21(R, L, N, 12, n => (N(n) === 'andi' ? 6 : 12));
  assert.deepEqual(salin([q.orang.map(o => o.n), q.berhenti.length]), [['Rina'], 0]);
});

test('kelebihan PPh 21 dikompensasikan ke masa berikutnya sampai habis', () => {
  const k = salin(PI.kompensasi21([0, 100, -250, 80, 90, 100, 50, 0, 0, 0, 0, 0, -20]));
  assert.deepEqual(k.bayar.slice(1), [100, 0, 0, 0, 20, 50, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(k.sisa.slice(1, 6), [0, 250, 170, 80, 0]); assert.equal(k.sisa[12], 20);
});

/* ---------- file BPA1 ---------- */
const NIK = '1234567890123456', PEG = [{ n: 'Andi', nik: NIK, ptkp: 'K/1', st: 'Tetap', pos: 'Gudang & Kirim', kop: '21-100-01' }];
const gaji = (m, b, ket, a = '5311-01') => baris('Andi', 'K/1', b, 0, { a, x: { ket, tgl: `2026-${String(m).padStart(2, '0')}-25` } });
const bpa1 = (akhir, o = {}, sisip = []) => {
  const L = Array.from({ length: akhir - 1 }, (_, i) => [i + 1, [gaji(i + 1, 10e6, 'Gaji'), ...sisip.filter(s => s[0] === i + 1).map(s => gaji(...s))]]);
  const q = PI.akhirTahun21([gaji(akhir, 10e6, 'Gaji')], L, N, akhir, () => akhir, () => o.iur || { j: '' }, 2026);
  return salin(PI.bpa1({ orang: q.orang, cari: n => PEG.find(p => p.n === n), npwp: '0012345678901234', tahun: 2026, ...o }));
};

test('BPA1: berhenti Juni, THR dan lembur masuk kolomnya, jumlah kolom sama dengan bruto', () => {
  const h = bpa1(6, {}, [[3, 10e6, 'THR Idulfitri', '5311-02'], [4, 5e5, 'Lembur April', '5311-02'], [5, 1e6, '', '5311-02']]), v = h.baris[0].v;
  assert.deepEqual(h.galat, []); assert.equal(h.catatan.length, 1); assert.match(h.catatan[0], /tanpa keterangan.*Mei/);
  assert.deepEqual([v.TaxPeriodMonthStart, v.TaxPeriodMonthEnd, v.StatusOfWithholding, v.NumberOfMonths, v.WithholdingDate], [1, 6, 'PartialYear', 0, '2026-06-25']);
  assert.deepEqual([v.SalaryPensionJhtTht, v.TantiemBonusThr, v.OtherBenefit, h.baris[0].bruto], [60e6, 11e6, 5e5, 715e5]);
  assert.equal(v.Article21IncomeTax, 0); assert.equal(v.IDPlaceOfBusinessActivity, '0012345678901234000000');
});

test('BPA1: urutan elemen XML mengikuti skema A1Bulk DJP, setahun penuh memakai FullYear', () => {
  const x = bpa1(12).xml, el = [...x.slice(x.indexOf('<A1>') + 4).matchAll(/<([A-Za-z0-9]+)[ >]/g)].map(m => m[1]);
  assert.deepEqual(el, 'WorkForSecondEmployer TaxPeriodMonthStart TaxPeriodMonthEnd TaxPeriodYear CounterpartOpt CounterpartPassport CounterpartTin TaxExemptOpt StatusOfWithholding CounterpartPosition TaxObjectCode NumberOfMonths SalaryPensionJhtTht GrossUpOpt IncomeTaxBenefit OtherBenefit Honorarium InsurancePaidByEmployer Natura TantiemBonusThr PensionContributionJhtThtFee Zakat PrevWhTaxSlip TaxCertificate Article21IncomeTax IDPlaceOfBusinessActivity WithholdingDate'.split(' '));
  assert.match(x, /<StatusOfWithholding>FullYear</); assert.match(x, /<TIN>0012345678901234<\/TIN>/); assert.match(x, /Gudang &amp; Kirim/);
});

test('BPA1: XML ditolak bila NIK, data pegawai, atau NPWP belum lengkap; tidak tetap tidak ikut', () => {
  const g = o => { const h = bpa1(6, o); assert.equal(h.xml, ''); return h.galat.join(); };
  assert.match(g({ cari: () => ({ ...PEG[0], nik: '123' }) }), /NIK belum 16 digit/);
  assert.match(g({ cari: () => null }), /belum ada di Pihak lain/);
  assert.match(g({ npwp: '' }), /NPWP perusahaan/);
  const t = bpa1(6, { cari: () => ({ ...PEG[0], st: 'Tidak tetap' }) }); assert.deepEqual([t.baris.length, t.xml], [0, '']); assert.match(t.catatan[0], /BP21/);
});

/* ---------- iuran JHT dan pensiun ---------- */
test('iuran pegawai: JHT 2%, pensiun 1% dengan batas upah yang berubah di Maret', () => {
  const G = new Map(Array.from({ length: 12 }, (_, i) => [i + 1, 20e6])), f = (o, t = 2026) => PI.iuran21(o, G, t);
  assert.equal(f({ j: 'jht' }), 48e5); assert.equal(f({ j: 'jp' }), 48e5 + 2 * 105474 + 10 * 110863);
  assert.equal(f({ j: 'jp', dasar: 5e6 }), 18e5); assert.equal(f({ j: 'isi', isi: { 2026: 777 } }), 777);
  assert.deepEqual([f({ j: 'isi', isi: { 2025: 777 } }), f({ j: '' }), f(null)], [0, 0, 0]);
});

test('iuran mengurangi penghasilan kena pajak, THR tidak ikut dasar iuran, dan masuk kolom BPA1', () => {
  const h = bpa1(6, { iur: { j: 'jp' } }, [[3, 10e6, 'THR Idulfitri', '5311-02']]);
  assert.equal(h.baris[0].v.PensionContributionJhtThtFee, 18e5); assert.deepEqual(h.catatan, []);
  const L = lalu('Andi', 'K/1', 10e6, 150000, 1600000).slice(0, 5).map(([m, r]) => [m, r.map((x, i) => ({ ...x, a: i ? '5311-02' : '5311-01', x: { ket: i ? 'THR' : 'Gaji' } }))]);
  const o = PI.akhirTahun21([baris('Andi', 'K/1', 10e6, 0)], L, N, 6, () => 6, () => ({ j: 'jp' }), 2026).orang[0];
  assert.deepEqual([o.iuran, o.neto, o.pkp, o.pajak, o.kurang], [18e5, 652e5, 22e5, 110000, -2090000]);
});

/* ---------- premi JKK, JKM, dan BPJS Kesehatan dari perusahaan ---------- */
test('premi perusahaan: JKK sesuai tarif, JKM 0,3%, Kesehatan 4% paling banyak dari Rp12 juta', () => {
  assert.equal(PI.premi21({ tk: 1, kes: 1 }, 10e6, '0.54'), 54000 + 30000 + 400000);
  assert.equal(PI.premi21({ kes: 1 }, 20e6, ''), 480000);
  assert.equal(PI.premi21({ tk: 1, dasar: 5e6 }, 20e6, '0.24'), 12000 + 15000);
  assert.deepEqual([PI.premi21({}, 10e6, '0.54'), PI.premi21(undefined, 10e6, '0.54')], [0, 0]);
});

test('premi menambah bruto setahun, masuk kolom Asuransi di BPA1, dan bukan dasar iuran', () => {
  const g = m => gaji(m, 10e6, 'Gaji'), beri = r => { r.L[0].b += 484000; r.L[0].pr = 484000; return r; };
  const L = Array.from({ length: 5 }, (_, i) => [i + 1, [beri(g(i + 1))]]);
  const o = PI.akhirTahun21([beri(g(6))], L, N, 6, () => 6, () => ({ j: 'jp' }), 2026).orang;
  assert.deepEqual([o[0].bruto, o[0].iuran], [62904000, 18e5]);
  const h = salin(PI.bpa1({ orang: o, cari: () => PEG[0], npwp: '0012345678901234', tahun: 2026 })), v = h.baris[0].v;
  assert.deepEqual([v.SalaryPensionJhtTht, v.InsurancePaidByEmployer, h.baris[0].bruto, h.galat.length], [60e6, 2904000, 62904000, 0]);
});

test('Betulkan semua mengubah transaksi asli dan melewati periode terkunci', () => {
  const app = fs.readFileSync(path.join(__dirname, '../web/app.js'), 'utf8');
  assert.match(app, /const siapBetul=[^\n]*!locked\(r\.x\.tgl\)/);
  assert.match(app, /if\(a==='betulsemua'\)[\s\S]{0,1100}S\(\)\.docs\.find\(d=>d\.id===r\.id\)/);
});
