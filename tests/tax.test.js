'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function loadApp() {
  const storeLS = {};
  const elements = {};
  const makeEl = id => ({
    id, innerHTML: '', value: '', textContent: '', hidden: false, dataset: {}, style: {},
    classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, contains() { return false; },
    focus() {}, setSelectionRange() {}, remove() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
  });
  ['app', 'side', 'top', 'content', 'toast', 'modal', 'sres', 'calc', 'restoreTxt', 'askQ', 'q'].forEach(id => { elements[id] = makeEl(id); });
  let toastMsg = '';
  const ctx = {
    console, Math, Date, Map, Set, Array, Object, String, Number, Boolean, RegExp, JSON, Error, Promise,
    setTimeout: () => 0, clearTimeout: () => {},
    CSS: { escape: s => String(s) },
    localStorage: {
      getItem: k => (k in storeLS ? storeLS[k] : null),
      setItem: (k, v) => { storeLS[k] = String(v); },
      removeItem: k => { delete storeLS[k]; }
    },
    navigator: { clipboard: { writeText: async () => {} } },
    location: { hash: '' },
    window: null,
    document: {
      title: '', body: { appendChild(el) { if (el && el.id) elements[el.id] = el; } }, activeElement: null,
      getElementById: id => {
        if (id === 'toast') {
          const el = elements.toast;
          return new Proxy(el, { set(t, p, v) { if (p === 'textContent') toastMsg = v; t[p] = v; return true; } });
        }
        return elements[id] || (elements[id] = makeEl(id));
      },
      querySelector: s => {
        if (s && s[0] === '#') { const id = s.slice(1); return elements[id] || (elements[id] = makeEl(id)); }
        return s === '.side' ? elements.side : null;
      },
      querySelectorAll: () => [],
      createElement: tag => makeEl(tag),
      addEventListener: () => {}
    }
  };
  ctx.window = ctx;
  ctx.window.addEventListener = () => {};
  ctx.window.scrollTo = () => {};
  vm.createContext(ctx);
  for (const f of ['data.js', 'tax.js', 'engine.js', 'sample.js', 'app.js', 'akun.js', 'pajak.js', 'main.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  vm.runInContext('Object.assign(this, { S, R, ROUTES, ACT, ACTC, SECTORS, TAX_RULES, FISKAL_RULES, PPH_OBJECTS, PPH_OBJECT_MATRIX, ADMIN_DEADLINES, PTKP_MAP, TER_TABLES, FILING_STATES });', ctx);
  return { ctx, elements, getToast: () => toastMsg };
}

function makeFreshCo(ctx, overrides = {}) {
  const c = ctx.baseCompany({
    id: 'test-co',
    nama: 'PT Uji Pajak Mandiri',
    npwp: '0123456789012345',
    bentuk: 'PT',
    sektor: 'dagang',
    tahunMulai: 2026,
    pkp: true,
    saldoAwal: { '1101-02': 500000000, '1401-01': 5000000, '3102-01': -505000000 },
    barang: [{ nama: 'Produk A', tipe: 'A', kode: '000100', satuan: 'Pcs', stokAwal: 100, nilaiAwal: 5000000 }],
    lawan: [
      { nama: 'PT Pelanggan', peran: 'Pelanggan', jenisId: 'TIN', id: '0987654321098765', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 30 },
      { nama: 'PT Pemasok', peran: 'Pemasok', jenisId: 'TIN', id: '1122334455667788', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 30 },
      { nama: 'Kas Negara', peran: 'Lainnya', jenisId: 'TIN', id: '', pkp: 'Tidak', pemungut: 'Bukan Pemungut', termin: 0 }
    ],
    param: { posisi: '2026-12-31', masaAwal: 1 },
    trx: []
  });
  Object.assign(c, overrides);
  c.pajak = c.pajak || {};
  for (const k of ['nsfp', 'fm', 'bupot', 'bpmp', 'lapor', 'kk', 'sp2dk', 'paraf', 'fkMeta']) c.pajak[k] = c.pajak[k] || {};
  c.pajak.koreksi = c.pajak.koreksi || [];
  return c;
}

/* 0. Centralized Tax Engine (5A) */
test('0. Centralized Tax Engine: rule resolution, missing rule rejection, explanation & rule history', () => {
  const { ctx } = loadApp();
  const r2026 = ctx.resolveTaxRule('PPN', { date: '2026-03-15', mode: 'NL' });
  assert.equal(r2026.ok, true);
  assert.equal(r2026.rule.id, 'PPN_NL_2025');
  assert.equal(r2026.rule.rate, 0.12);
  assert.equal(r2026.rule.kodeFaktur, '04');

  // Missing / unknown rule must NEVER silently return 0
  const missing = ctx.resolveTaxRule('PPh 99', { date: '2026-01-01' });
  assert.equal(missing.ok, false);
  assert.equal(missing.code, 'UNKNOWN_TAX_TYPE');

  const badDate = ctx.validateTaxPeriod('2026-02-30');
  assert.equal(badDate.ok, false);

  const hist = ctx.getTaxRuleHistory('PPN', 'NL');
  assert.equal(hist.length, 3);
  assert.equal(JSON.stringify(hist.map(h => h.id)), JSON.stringify(['PPN_STD_2010', 'PPN_STD_2022', 'PPN_NL_2025']));

  const calc = ctx.calculateTax({ taxType: 'PPN', date: '2026-03-15', mode: 'NL', amount: 12000000 });
  assert.equal(calc.ok, true);
  assert.equal(calc.taxBase, 12000000);
  assert.equal(calc.otherTaxBase, 11000000);
  assert.equal(calc.finalTax, 1320000);
  const exp = ctx.explainTaxCalculation(calc);
  assert.equal(exp.ok, true);
  assert.match(exp.legalBasis, /PMK No\. 131 Tahun 2024/);
});

/* 1. PPN Sales & Purchases (NL, NLI, FULL, BEBAS, NONE) */
test('1. PPN sales & purchases across NL, NLI, FULL, BEBAS, NONE', () => {
  const { ctx } = loadApp();
  // NL 2026: 10.000.000 -> DPP NL = 9.166.667, PPN = 1.100.000
  const nl = ctx.calculateTax({ taxType: 'PPN', date: '2026-05-01', mode: 'NL', amount: 10000000 });
  assert.equal(nl.otherTaxBase, 9166667);
  assert.equal(nl.finalTax, 1100000);

  // NLI 2026: 11.100.000 inclusive -> DPP = 10.000.000, PPN = 1.100.000
  const nli = ctx.calculateTax({ taxType: 'PPN', date: '2026-05-01', mode: 'NLI', amount: 11100000 });
  assert.equal(nli.taxBase, 10000000);
  assert.equal(nli.finalTax, 1100000);

  // FULL 2026 (luxury): 10.000.000 -> DPP 10.000.000, PPN 1.200.000, kode 01
  const full = ctx.calculateTax({ taxType: 'PPN', date: '2026-05-01', mode: 'FULL', amount: 10000000 });
  assert.equal(full.otherTaxBase, 10000000);
  assert.equal(full.finalTax, 1200000);
  assert.equal(full.kodeFaktur, '01');

  // BEBAS: 0 VAT, kode 08
  const bebas = ctx.calculateTax({ taxType: 'PPN', date: '2026-05-01', mode: 'BEBAS', amount: 10000000 });
  assert.equal(bebas.finalTax, 0);
  assert.equal(bebas.kodeFaktur, '08');

  // NONE: 0 VAT
  const none = ctx.calculateTax({ taxType: 'PPN', date: '2026-05-01', mode: 'NONE', amount: 10000000 });
  assert.equal(none.finalTax, 0);
});

/* 2. PPN Returns, Cancellation, Replacement & Coretax XML Validation */
test('2. PPN returns, cancellation (Batal), replacement (Pengganti), and Coretax XML validation', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx);
  assert.equal(ctx.postTransaction(c, { id: 't2-pb1', jenis: 'Pembelian Barang', tgl: '2026-02-01', no: 'PB-01', lawan: 'PT Pemasok', ppn: 'NONE', lines: [{ kat: 'Barang Dagangan', barang: 'Produk A', qty: 100, harga: 50000 }], bayar: 5000000, rek: '1101-02', status: 'disetujui' }).ok, true);
  assert.equal(ctx.postTransaction(c, { id: 't2-inv1', jenis: 'Penjualan', tgl: '2026-02-10', no: 'INV-01', lawan: 'PT Pelanggan', ppn: 'NL', lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 10, harga: 1000000 }], bayar: 11100000, rek: '1101-02', status: 'disetujui' }).ok, true);
  assert.equal(ctx.postTransaction(c, { id: 't2-inv2', jenis: 'Penjualan', tgl: '2026-02-15', no: 'INV-02', lawan: 'PT Pelanggan', ppn: 'NL', lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 5, harga: 1000000 }], bayar: 5550000, rek: '1101-02', status: 'disetujui' }).ok, true);

  // Cancel INV-02 -> excluded from active SPT PPN PK
  const canc = ctx.cancelFakturKeluaran(c, 'INV-02', 'Salah input pelanggan');
  assert.equal(canc.ok, true);
  const spFeb = ctx.sptPPN(c, 2026)[1];
  assert.equal(spFeb.pk, 1100000);
  assert.equal(spFeb.nBatal, 1);

  // Replace INV-01 -> TaxInvoiceOpt becomes Replacement
  const rep = ctx.replaceFakturKeluaran(c, 'INV-01', { reason: 'Koreksi nama barang' });
  assert.equal(rep.ok, true);
  const xmlRes = ctx.buildCoretaxFakturXML(c, 2026);
  assert.equal(xmlRes.ok, true);
  assert.equal(xmlRes.count, 1);
  assert.match(xmlRes.xml, /<TaxInvoiceOpt>Replacement<\/TaxInvoiceOpt>/);
  assert.equal(c.pajak.exports.length, 1);

  // Invalid seller NPWP rejected
  c.npwp = '123';
  const badXml = ctx.buildCoretaxFakturXML(c, 2026);
  assert.equal(badXml.ok, false);
  assert.match(badXml.errors[0], /NPWP penjual tidak valid/);
});

/* 3. PPN Cross-Period Compensation & 3-Month Input Tax Window */
test('3. PPN cross-period compensation and 3-month input tax window (Pasal 9(9))', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx);
  // Jan: PM 2.200.000, PK 0 -> LB (2.200.000) carried to Feb
  const p1 = ctx.postTransaction(c, { id: 't3-p1', jenis: 'Pembelian Barang', tgl: '2026-01-10', no: 'PB-JAN', lawan: 'PT Pemasok', ppn: 'NL', lines: [{ kat: 'Barang Dagangan', barang: 'Produk A', qty: 20, harga: 1000000 }], bayar: 22200000, rek: '1101-02', status: 'disetujui' });
  assert.equal(p1.ok, true);
  c.pajak.fm[p1.trx.id] = { nomor: '010.001-26.00000001', kredit: true, masa: '2026-01' };
  // Feb: PK 3.300.000 - Komp 2.200.000 = KB 1.100.000
  assert.equal(ctx.postTransaction(c, { id: 't3-inv', jenis: 'Penjualan', tgl: '2026-02-10', no: 'INV-FEB', lawan: 'PT Pelanggan', ppn: 'NL', lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 10, harga: 3000000 }], bayar: 33300000, rek: '1101-02', status: 'disetujui' }).ok, true);
  // Jan PM credited in June (5 months later -> > 3 months)
  const pLate = ctx.postTransaction(c, { id: 't3-late', jenis: 'Biaya', tgl: '2026-01-20', no: 'BY-LATE', lawan: 'PT Pemasok', ppn: 'NL', lines: [{ kat: 'Jasa Profesional', qty: 1, harga: 5000000 }], bayar: 5550000, rek: '1101-02', status: 'disetujui' });
  assert.equal(pLate.ok, true);
  c.pajak.fm[pLate.trx.id] = { nomor: '010.001-26.00000002', kredit: true, masa: '2026-06' };

  const sp = ctx.sptPPN(c, 2026);
  assert.equal(sp[0].kb, -2200000);
  assert.equal(sp[1].komp, 2200000);
  assert.equal(sp[1].kb, 1100000);

  const uji = ctx.ujiPPN(c, 2026);
  assert.equal(uji.pmLewat3.length, 1);
  assert.equal(uji.pmLewat3Tot, 550000);
});

/* 4. PPh 21 Employee, Non-Employee, Daily Worker & Annual Reconciliation */
test('4. PPh 21 TER A/B/C, December Pasal 17 reconciliation, non-employee 50% and daily worker', () => {
  const { ctx } = loadApp();
  // TER A: TK/0 gross 10.000.000 -> 2.00% = 200.000
  const terA = ctx.calcPPh21({ date: '2026-03-25', employeeType: 'pegawai_tetap', ptkp: 'TK/0', gross: 10000000 });
  assert.equal(terA.ok, true);
  assert.equal(terA.terCategory, 'A');
  assert.equal(terA.appliedRate, 0.02);
  assert.equal(terA.finalTax, 200000);

  // TER B: K/1 gross 10.000.000 -> 1.50% = 150.000
  const terB = ctx.calcPPh21({ date: '2026-03-25', employeeType: 'pegawai_tetap', ptkp: 'K/1', gross: 10000000 });
  assert.equal(terB.terCategory, 'B');
  assert.equal(terB.appliedRate, 0.015);
  assert.equal(terB.finalTax, 150000);

  // TER C: K/3 gross 10.000.000 -> 1.50% = 150.000
  const terC = ctx.calcPPh21({ date: '2026-03-25', employeeType: 'pegawai_tetap', ptkp: 'K/3', gross: 10000000 });
  assert.equal(terC.terCategory, 'C');
  assert.equal(terC.appliedRate, 0.015);
  assert.equal(terC.finalTax, 150000);

  // December Annual Reconciliation: TK/0, 10M/mo * 12 = 120M
  // Biaya Jabatan = 6M; Net = 114M; PTKP = 54M; PKP = 60M -> 5% * 60M = 3.000.000
  // YTD withheld Jan-Nov = 11 * 200.000 = 2.200.000 -> Dec = 800.000
  const dec = ctx.calcPPh21({ date: '2026-12-25', employeeType: 'pegawai_tetap', ptkp: 'TK/0', gross: 10000000, ytdGross: 110000000, ytdTaxWithheld: 2200000 });
  assert.equal(dec.annualTax, 3000000);
  assert.equal(dec.finalTax, 800000);

  // Non-employee: gross 20.000.000 -> DPP 50% = 10.000.000 -> 5% = 500.000 (600.000 if no NPWP)
  const nonPeg = ctx.calcPPh21({ date: '2026-04-10', employeeType: 'bukan_pegawai', gross: 20000000, hasNpwp: true });
  assert.equal(nonPeg.taxBase, 10000000);
  assert.equal(nonPeg.finalTax, 500000);
  const nonPegNoNpwp = ctx.calcPPh21({ date: '2026-04-10', employeeType: 'bukan_pegawai', gross: 20000000, hasNpwp: false });
  assert.equal(nonPegNoNpwp.finalTax, 600000);

  // Daily worker: <= 450k -> 0; 1M -> 0.5% = 5.000
  assert.equal(ctx.calcPPh21({ date: '2026-04-10', employeeType: 'pegawai_tidak_tetap', gross: 400000 }).finalTax, 0);
  assert.equal(ctx.calcPPh21({ date: '2026-04-10', employeeType: 'pegawai_tidak_tetap', gross: 1000000 }).finalTax, 5000);
});

/* 5. PPh 22 Collection Scenarios */
test('5. PPh 22 collection rates and SKB exemption', () => {
  const { ctx } = loadApp();
  assert.equal(ctx.calcPPh22({ date: '2026-03-01', objectCode: 'GOV_BUMN', gross: 100000000 }).finalTax, 1500000);
  assert.equal(ctx.calcPPh22({ date: '2026-03-01', objectCode: 'IMPOR_API', gross: 100000000 }).finalTax, 2500000);
  assert.equal(ctx.calcPPh22({ date: '2026-03-01', objectCode: 'IMPOR_NONAPI', gross: 100000000 }).finalTax, 7500000);
  const skb = ctx.calcPPh22({ date: '2026-03-01', objectCode: 'GOV_BUMN', gross: 100000000, skbNo: 'SKB-22/2026' });
  assert.equal(skb.finalTax, 0);
});

/* 6. PPh 23 Service & Capital Income Scenarios */
test('6. PPh 23 service 2%, royalty/dividend 15%, non-NPWP 200%, and SKB', () => {
  const { ctx } = loadApp();
  assert.equal(ctx.calcPPh23({ date: '2026-03-01', objectCode: 'JASA_SEWA', gross: 50000000 }).finalTax, 1000000);
  assert.equal(ctx.calcPPh23({ date: '2026-03-01', objectCode: 'MODAL', gross: 50000000 }).finalTax, 7500000);
  const noNpwp = ctx.calcPPh23({ date: '2026-03-01', objectCode: 'JASA_SEWA', gross: 50000000, hasNpwp: false });
  assert.equal(noNpwp.finalTax, 2000000);
  assert.equal(ctx.calcPPh23({ date: '2026-03-01', objectCode: 'JASA_SEWA', gross: 50000000, suketUmkm: 'SUKET-01' }).finalTax, 0);
});

/* 7. PPh Final 4(2) Scenarios */
test('7. PPh Final 4(2) rent, construction, bank interest & OP UMKM 500M threshold', () => {
  const { ctx } = loadApp();
  assert.equal(ctx.calcPPh42({ date: '2026-03-01', objectCode: 'SEWA_TB', gross: 120000000 }).finalTax, 12000000);
  assert.equal(ctx.calcPPh42({ date: '2026-03-01', objectCode: 'KONST_KECIL', gross: 100000000 }).finalTax, 1750000);
  assert.equal(ctx.calcPPh42({ date: '2026-03-01', objectCode: 'BUNGA_BANK', gross: 10000000 }).finalTax, 2000000);
  // OP UMKM with YTD 400M + current 250M -> 100M exempt, 150M * 0.5% = 750.000
  const umkmOp = ctx.calcPPh42({ date: '2026-05-01', objectCode: 'UMKM', gross: 250000000, taxpayerType: 'OP', ytdTurnover: 400000000 });
  assert.equal(umkmOp.taxBase, 150000000);
  assert.equal(umkmOp.finalTax, 750000);
});

/* 8. PPh 26 Cross-Border & Tax Treaty (P3B) */
test('8. PPh 26 20% standard vs P3B treaty rate with SKD/DGT validation', () => {
  const { ctx } = loadApp();
  assert.equal(ctx.calcPPh26({ date: '2026-06-01', gross: 100000000 }).finalTax, 20000000);
  const treatyOk = ctx.calcPPh26({ date: '2026-06-01', gross: 100000000, hasSKD: true, dgtFormNo: 'DGT-SG-2026-01', dgtValidUntil: '2026-12-31', treatyRate: 0.10 });
  assert.equal(treatyOk.finalTax, 10000000);
  assert.equal(treatyOk.appliedRate, 0.10);
  // Missing SKD falls back to 20%
  const treatyMissing = ctx.calcPPh26({ date: '2026-06-01', gross: 100000000, hasSKD: false, treatyRate: 0.10 });
  assert.equal(treatyMissing.finalTax, 20000000);
  assert.ok(treatyMissing.warnings.length > 0);
});

/* 9. Corporate Income Tax (Pasal 17, 31E & PP 55/2022 vs PP 20/2026 UMKM Eligibility) */
test('9. Corporate Income Tax Pasal 17/31E and PP 55/2022 vs PP 20/2026 UMKM eligibility', () => {
  const { ctx } = loadApp();
  // Turnover 10B, PKP 1B: fasil = 1B * 4.8/10 = 480M (11% = 52.8M) + non-fasil 520M (22% = 114.4M) = 167.2M
  const ct31e = ctx.calculateTax({ taxType: 'PPh Badan', date: '2026-12-31', pkp: 1000000000, peredaran: 10000000000 });
  assert.equal(ct31e.otherTaxBase, 480000000);
  assert.equal(ct31e.finalTax, 167200000);

  // UMKM Eligibility: PT started 2022 -> in 2026 is year 5 (> 3 yr PT limit) -> ineligible under PP 20/2026
  const ptExpired = ctx.evaluateUMKMEligibility({ bentuk: 'PT', tahunMulai: 2022 }, 2026, 2000000000);
  assert.equal(ptExpired.eligible, false);
  // PT Perorangan in 2026 with <= 4.8B -> eligible without year cap
  const ptPer = ctx.evaluateUMKMEligibility({ bentuk: 'PT Perorangan', tahunMulai: 2020 }, 2026, 2000000000);
  assert.equal(ptPer.eligible, true);
});

/* 10. Fiscal Reconciliation (Positive/Negative, Beda Tetap vs Beda Waktu, GL Traceable) */
test('10. Fiscal reconciliation classifies Beda Tetap vs Beda Waktu with legal refs and GL trace', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx);
  // Sumbangan (5499-01 -> FPO-05 Beda Tetap) & Bunga bank (4511-01 -> FNE-01 Beda Tetap)
  assert.equal(ctx.postTransaction(c, { id: 't10-jam', jenis: 'Pengeluaran Lain', tgl: '2026-03-10', no: 'KK-SMB', lawan: 'PT Pemasok', ppn: 'NONE', lines: [{ kat: 'Sumbangan', qty: 1, harga: 2000000 }], bayar: 2000000, rek: '1101-02', status: 'disetujui' }).ok, true);
  assert.equal(ctx.postTransaction(c, { id: 't10-bng', jenis: 'Pendapatan Lain', tgl: '2026-03-15', no: 'KM-BNG', lawan: 'Kas Negara', ppn: 'NONE', lines: [{ kat: 'Bunga Bank/Jasa Giro', qty: 1, harga: 500000 }], bayar: 500000, rek: '1101-02', status: 'disetujui' }).ok, true);
  c.pajak.koreksi.push({ tahun: 2026, uraian: 'Beda penyusutan fiskal', akun: '5314-01', kode: 'FPO-08', pos: 1000000, neg: 0 });

  const f = ctx.fiskal(c, 2026);
  // Commercial profit = 500.000 - 2.000.000 = -1.500.000; +2M (FPO-05) +1M (FPO-08) -500k (FNE-01) = +1.000.000
  assert.equal(f.komersial, -1500000);
  assert.equal(f.bedaTetapPos, 2000000);
  assert.equal(f.bedaWaktuPos, 1000000);
  assert.equal(f.bedaTetapNeg, 500000);
  assert.equal(f.fiskal, 1000000);
  assert.ok(f.rows.every(r => r.legalRef && r.treatment && r.traceableToGL));
});

/* 11. 5-Year Tax Loss Carryforward */
test('11. 5-year fiscal loss carryforward FIFO usage and expiry', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, {
    rugiFiskal: [
      { tahun: 2020, jumlah: 50000000 }, // expired in 2026 (2026 - 2020 = 6 > 5)
      { tahun: 2022, jumlah: 30000000 }, // valid (2026 - 2022 = 4 <= 5)
      { tahun: 2024, jumlah: 40000000 }  // valid
    ]
  });
  const res = ctx.applyLossCarryforward(c, 2026, 45000000);
  assert.equal(res.expired.length, 1);
  assert.equal(res.expired[0].tahun, 2020);
  assert.equal(res.totalUsed, 45000000);
  assert.equal(res.schedule.find(s => s.tahun === 2022).dipakai, 30000000);
  assert.equal(res.schedule.find(s => s.tahun === 2024).dipakai, 15000000);
});

/* 12. Article 25 Installment, Article 28A Overpayment & Article 29 Underpayment */
test('12. Article 25 installment, Article 28A overpayment and Article 29 underpayment', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx);
  // Sales 100M (COGS 50k -> profit 99.95M -> PPh Badan 11% = 10.994.500), plus PPh 23 credit 15M -> PPh 28A overpayment 4.005.500
  assert.equal(ctx.postTransaction(c, { id: 't12-inv1', jenis: 'Penjualan', tgl: '2026-05-01', no: 'INV-BIG', lawan: 'PT Pelanggan', ppn: 'NONE', lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 1, harga: 100000000 }], pph: { jenis: 'PPh 23', tarif: 0.15 }, bayar: 85000000, rek: '1101-02', status: 'disetujui' }).ok, true);
  const pbLB = ctx.pphBadan(c, 2026);
  assert.equal(pbLB.terutang, 10994500);
  assert.equal(pbLB.kreditDetail.pph23, 15000000);
  assert.equal(pbLB.pph28a, 4005500);
  assert.equal(pbLB.pph29, 0);
  assert.match(pbLB.statusAkhir, /Pasal 28A/);

  // Another company with zero credits -> PPh 29 underpayment 10.994.500, PPh 25 = round(10.994.500 / 12) = 916.208
  const c2 = makeFreshCo(ctx, { id: 'test-co-2' });
  assert.equal(ctx.postTransaction(c2, { id: 't12-inv2', jenis: 'Penjualan', tgl: '2026-05-01', no: 'INV-KB', lawan: 'PT Pelanggan', ppn: 'NONE', lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 1, harga: 100000000 }], bayar: 100000000, rek: '1101-02', status: 'disetujui' }).ok, true);
  const pbKB = ctx.pphBadan(c2, 2026);
  assert.equal(pbKB.pph29, 10994500);
  assert.equal(pbKB.angsuranPPh25, 916208);
});

/* 13. Tax Equalization (Timing Diff vs Actual Diff & ujippn PPh 21 Fix) */
test('13. Tax equalization distinguishes timing diff from actual diff and ujippn has real PPh 21', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx);
  // PM in Jan credited in Feb -> timing diff in Pos 4
  const pJan = ctx.postTransaction(c, { id: 't13-p1', jenis: 'Pembelian Barang', tgl: '2026-01-15', no: 'PB-T1', lawan: 'PT Pemasok', ppn: 'NL', lines: [{ kat: 'Barang Dagangan', barang: 'Produk A', qty: 10, harga: 1000000 }], bayar: 11100000, rek: '1101-02', status: 'disetujui' });
  assert.equal(pJan.ok, true);
  c.pajak.fm[pJan.trx.id] = { nomor: '010.001-26.00000005', kredit: true, masa: '2026-02' };
  // Salary with PPh 21 withheld
  assert.equal(ctx.postTransaction(c, { id: 't13-gaji', jenis: 'Biaya', tgl: '2026-03-25', no: 'BY-GAJI', lawan: 'PT Pemasok', ppn: 'NONE', lines: [{ kat: 'Gaji & Upah', qty: 1, harga: 15000000 }], pph: { jenis: 'PPh 21', tarif: 0.05 }, bayar: 14250000, rek: '1101-02', status: 'disetujui' }).ok, true);

  const ek = ctx.ekualisasi(c, 2026);
  assert.equal(ek[3].timingDiff, 1100000);
  assert.equal(ek[4].buku, 15000000);
  assert.equal(ek[4].pajak, 15000000);

  // Render ujippn PPh tab -> must show 750.000 (not hardcoded 0)
  ctx.S.companies = [c]; ctx.S.activeId = c.id; ctx.S.year = 2026; ctx.S.tab.uji = 'pph';
  const html = ctx.ROUTES.ujippn.render();
  assert.match(html, /750\.000/);
});

/* 14. SP2DK Discrepancies & Non-Violation Framing */
test('14. SP2DK computes potential discrepancies cleanly without NaN and with non-violation disclaimer', () => {
  const { ctx } = loadApp();
  for (const c of ctx.makeSamples()) {
    const s = ctx.sp2dk(c, 2026);
    assert.ok(Number.isFinite(s.skor));
    assert.ok(Number.isFinite(s.pot));
    assert.match(s.disclaimer, /bukan penetapan pelanggaran pajak/);
    for (const item of s.L) {
      assert.ok(Number.isFinite(item.pot));
      assert.ok(!String(item.sel).includes('NaN'));
    }
  }
});

/* 15. Historical Tax Periods (2021, 2023, 2025, 2026) */
test('15. Historical tax periods retain statutory rules (2021, 2023, 2025, 2026)', () => {
  const { ctx } = loadApp();
  // 2021: PPN 10%, PPh 21 pre-HPP (5% up to 50M), PPh Badan 22% (UU 2/2020)
  assert.equal(ctx.calculateTax({ taxType: 'PPN', date: '2021-06-01', mode: 'NL', amount: 10000000 }).finalTax, 1000000);
  assert.equal(ctx.resolveTaxRule('PPh 21', { date: '2021-06-01', objectCode: '21-100-01' }).rule.id, 'PPH21_LEGACY_PRE2022');
  // 2023: PPN 11%, PPh 21 pre-TER (UU HPP)
  assert.equal(ctx.calculateTax({ taxType: 'PPN', date: '2023-06-01', mode: 'NL', amount: 10000000 }).finalTax, 1100000);
  assert.equal(ctx.resolveTaxRule('PPh 21', { date: '2023-06-01', objectCode: '21-100-01' }).rule.id, 'PPH21_LEGACY_2022');
  // 2025: PPN 12% x 11/12 (kode 04), PPh 21 TER, PP 55/2022
  assert.equal(ctx.calculateTax({ taxType: 'PPN', date: '2025-06-01', mode: 'NL', amount: 10000000 }).kodeFaktur, '04');
  assert.equal(ctx.resolveTaxRule('PPh 4(2)', { date: '2025-06-01', objectCode: 'UMKM' }).rule.id, 'PPH42_UMKM_2022');
  // 2026 >= Apr 22: PP 20/2026
  assert.equal(ctx.resolveTaxRule('PPh 4(2)', { date: '2026-05-01', objectCode: 'UMKM' }).rule.id, 'PPH42_UMKM_2026');
});

/* 16. Tax Payments & Filing Lifecycle State Machine */
test('16. Filing lifecycle enforces BPE evidence, blocks fake submission, and supports Pembetulan', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx);
  const key = 'PPN-2026-03';
  assert.equal(ctx.transitionFilingStatus(c, 2026, key, 'Validated').ok, true);
  assert.equal(ctx.transitionFilingStatus(c, 2026, key, 'Ready').ok, true);
  // Cannot mark Submitted without BPE & date
  const fakeSubmit = ctx.transitionFilingStatus(c, 2026, key, 'Submitted', { tgl: '2026-04-25', bpe: '' });
  assert.equal(fakeSubmit.ok, false);
  assert.equal(fakeSubmit.code, 'MISSING_BPE');
  // Valid submit & accept
  assert.equal(ctx.transitionFilingStatus(c, 2026, key, 'Submitted', { tgl: '2026-04-25', bpe: 'BPE-001' }).ok, true);
  assert.equal(ctx.transitionFilingStatus(c, 2026, key, 'Accepted', { confirmRef: 'BPE-001' }).ok, true);
  // Create Pembetulan ke-1 -> resets to Draft, archives prior BPE in history
  const amd = ctx.createFilingAmendment(c, key, 'Koreksi faktur masukan');
  assert.equal(amd.ok, true);
  assert.equal(amd.record.pembetulan, 1);
  assert.equal(amd.record.status, 'Draft');
  assert.equal(amd.record.history.length, 5);
});

/* 17. Tax-to-GL Reconciliation */
test('17. Tax-to-GL reconciliation matches GL accounts to tax subledgers', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx);
  assert.equal(ctx.postTransaction(c, { id: 't17-pb', jenis: 'Pembelian Barang', tgl: '2026-03-01', no: 'PB-10', lawan: 'PT Pemasok', ppn: 'NL', lines: [{ kat: 'Barang Dagangan', barang: 'Produk A', qty: 10, harga: 1000000 }], bayar: 11100000, rek: '1101-02', status: 'disetujui' }).ok, true);
  assert.equal(ctx.postTransaction(c, { id: 't17-inv', jenis: 'Penjualan', tgl: '2026-03-10', no: 'INV-10', lawan: 'PT Pelanggan', ppn: 'NL', lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 5, harga: 3000000 }], bayar: 16650000, rek: '1101-02', status: 'disetujui' }).ok, true);
  assert.equal(ctx.postTransaction(c, { id: 't17-by', jenis: 'Biaya', tgl: '2026-03-15', no: 'BY-10', lawan: 'PT Pemasok', ppn: 'NONE', lines: [{ kat: 'Jasa Profesional', qty: 1, harga: 10000000 }], pph: { jenis: 'PPh 23', tarif: 0.02 }, bayar: 9800000, rek: '1101-02', status: 'disetujui' }).ok, true);

  const rec = ctx.taxToGLReconciliation(c, 2026);
  assert.equal(rec.ok, true);
  assert.equal(rec.rows.length, 5);
  assert.ok(rec.rows.every(r => r.ok && r.diff === 0));
});

/* 18. All 3 Business Sectors x All 43 Routes Render Zero Errors, Zero NaN/Infinity */
test('18. All 3 business sectors x all 43 routes render without errors, NaN, or Infinity', () => {
  const { ctx } = loadApp();
  const routeIds = Object.keys(ctx.ROUTES);
  assert.ok(routeIds.length >= 43);
  for (const co of [...ctx.S.companies, ...ctx.makeSamples()]) {
    ctx.S.activeId = co.id;
    ctx.S.year = 2026;
    for (const id of routeIds) {
      ctx.S.route = id;
      const html = ctx.ROUTES[id].render();
      assert.equal(typeof html, 'string', `${co.sektor}:${id} did not return string`);
      assert.ok(!/\bNaN\b/.test(html), `NaN found in ${co.sektor}:${id}`);
      assert.ok(!/\bInfinity\b/.test(html), `Infinity found in ${co.sektor}:${id}`);
    }
  }
});

/* ===== PHASE 5G INDEPENDENT VALIDATION TESTS (19–24) ===== */
test('19. Phase 5G Priority 1: PP 20/2026 UMKM eligibility matrix, turnover aggregation, BUMDes, Koperasi transition & FPO-13', () => {
  const { ctx } = loadApp();
  // Post-2026-04-22 newly registered PT, CV, Firma, BUMDes, BUMDesma -> INELIGIBLE
  for (const b of ['PT', 'CV', 'Firma', 'BUMDes', 'BUMDesma']) {
    const res = ctx.evaluateUMKMEligibility({ bentuk: b, tahunMulai: 2026, tglTerdaftar: '2026-05-01' }, 2026, 1500000000);
    assert.equal(res.eligible, false, `${b} registered post-2026-04-22 must be ineligible`);
  }
  // Pre-2026-04-22 transitional PT (max 3 yrs) & CV/BUMDes (max 4 yrs)
  const ptTransOk = ctx.evaluateUMKMEligibility({ bentuk: 'PT', tahunMulai: 2024, tglTerdaftar: '2024-02-01' }, 2026, 2000000000);
  assert.equal(ptTransOk.eligible, true);
  assert.equal(ptTransOk.transitional, true);
  const ptTransExp = ctx.evaluateUMKMEligibility({ bentuk: 'PT', tahunMulai: 2023, tglTerdaftar: '2023-02-01' }, 2026, 2000000000);
  assert.equal(ptTransExp.eligible, false);
  const bumdesTrans = ctx.evaluateUMKMEligibility({ bentuk: 'BUMDes', tahunMulai: 2024, tglTerdaftar: '2024-03-01' }, 2026, 1000000000);
  assert.equal(bumdesTrans.eligible, true);

  // Koperasi transitional 2025-2029
  const kop = ctx.evaluateUMKMEligibility({ bentuk: 'Koperasi', tahunMulai: 2021, tglTerdaftar: '2021-06-01' }, 2027, 3000000000);
  assert.equal(kop.eligible, true);
  assert.equal(kop.transitional, true);

  // OP & PT Perorangan turnover aggregation crossing 4.8B threshold -> INELIGIBLE
  const aggFail = ctx.evaluateUMKMEligibility({ bentuk: 'PT Perorangan', tahunMulai: 2022, tglTerdaftar: '2022-01-01', omzetTerkait: [{ nama: 'OP Owner', omzet: 3000000000 }] }, 2026, 2000000000);
  assert.equal(aggFail.aggregatedTurnover, 5000000000);
  assert.equal(aggFail.thresholdExceeded, true);
  assert.equal(aggFail.eligible, false);

  // Free profession excluded
  assert.equal(ctx.evaluateUMKMEligibility({ bentuk: 'OP', pekerjaanBebas: true, tahunMulai: 2024 }, 2026, 1000000000).eligible, false);

  // FPO-13 Bribery / Gratification non-deductible expense in fiskal()
  const c = makeFreshCo(ctx);
  c.pajak.koreksi.push({ tahun: 2026, uraian: 'Pemberian gratifikasi', akun: '5399-01', kode: 'FPO-13', pos: 25000000, neg: 0 });
  const f = ctx.fiskal(c, 2026);
  const fpo13 = f.rows.find(r => r.kode === 'FPO-13');
  assert.ok(fpo13);
  assert.equal(fpo13.treatment, 'Beda Tetap');
  assert.match(fpo13.legalRef, /PP No\. 20 Tahun 2026/);
});

test('20. Phase 5G Priority 2: TER A/B/C full 125-tier integrity, exact boundaries, PMK 168/2023 categories & strict blocking', () => {
  const { ctx } = loadApp();
  // Verify all 125 TER tiers are strictly monotonic and verified:true
  assert.equal(ctx.TER_TABLES.A.length, 44);
  assert.equal(ctx.TER_TABLES.B.length, 40);
  assert.equal(ctx.TER_TABLES.C.length, 41);
  for (const cat of ['A', 'B', 'C']) {
    let prevMax = 0, prevRate = -1;
    for (const [max, rate, ver] of ctx.TER_TABLES[cat]) {
      assert.ok(max > prevMax, `TER ${cat} non-monotonic bound ${max}`);
      assert.ok(rate >= prevRate, `TER ${cat} rate decreased at ${max}`);
      assert.equal(ver, true, `TER ${cat} bound ${max} must be verified`);
      prevMax = max; prevRate = rate;
    }
  }

  // Exact boundary transitions (inclusive upper bound vs +1 rupiah)
  assert.equal(ctx.calcPPh21({ date: '2026-03-01', ptkp: 'TK/0', gross: 5400000 }).appliedRate, 0);
  assert.equal(ctx.calcPPh21({ date: '2026-03-01', ptkp: 'TK/0', gross: 5400001 }).appliedRate, 0.0025);
  assert.equal(ctx.calcPPh21({ date: '2026-03-01', ptkp: 'K/1', gross: 6200000 }).appliedRate, 0);
  assert.equal(ctx.calcPPh21({ date: '2026-03-01', ptkp: 'K/1', gross: 6200001 }).appliedRate, 0.0025);
  assert.equal(ctx.calcPPh21({ date: '2026-03-01', ptkp: 'K/3', gross: 6600000 }).appliedRate, 0);
  assert.equal(ctx.calcPPh21({ date: '2026-03-01', ptkp: 'K/3', gross: 6600001 }).appliedRate, 0.0025);
  assert.equal(ctx.calcPPh21({ date: '2026-03-01', ptkp: 'TK/0', gross: 1400000000 }).appliedRate, 0.33);
  assert.equal(ctx.calcPPh21({ date: '2026-03-01', ptkp: 'TK/0', gross: 1400000001 }).appliedRate, 0.34);

  // PMK 168/2023 other categories: peserta_kegiatan (full gross x Ps 17: 70M -> 60M*5% + 10M*15% = 4.5M)
  const pk = ctx.calcPPh21({ date: '2026-04-01', employeeType: 'peserta_kegiatan', gross: 70000000 });
  assert.equal(pk.ok, true);
  assert.equal(pk.finalTax, 4500000);
  // Dewan komisaris irregular uses TER directly (K/0 20M -> TER A 9% = 1.8M)
  const dk = ctx.calcPPh21({ date: '2026-04-01', employeeType: 'dewan_komisaris', ptkp: 'K/0', gross: 20000000 });
  assert.equal(dk.finalTax, 1800000);
  // Mantan pegawai & penarikan dana pensiun
  assert.equal(ctx.calcPPh21({ date: '2026-04-01', employeeType: 'mantan_pegawai', gross: 30000000 }).finalTax, 1500000);
  assert.equal(ctx.calcPPh21({ date: '2026-04-01', employeeType: 'penarikan_dana_pensiun', gross: 30000000 }).finalTax, 1500000);

  // Unknown employeeType MUST block with NEEDS_REVIEW & finalTax: null
  const blocked = ctx.calcPPh21({ date: '2026-04-01', employeeType: 'kategori_tidak_sah', gross: 10000000 });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.status, 'NEEDS_REVIEW');
  assert.equal(blocked.finalTax, null);
});

test('21. Phase 5G Priority 3: PPN special regimes (PMK 11/2025, PMK 53/2025, Tidak Dipungut 07 vs Dibebaskan 08)', () => {
  const { ctx } = loadApp();
  // Besaran Tertentu 1.1% (kendaraan bekas / freight forwarding) -> kode 05, PM non-creditable
  const b11 = ctx.calculateTax({ taxType: 'PPN', date: '2026-05-01', mode: 'BESARAN_1_1', amount: 100000000 });
  assert.equal(b11.finalTax, 1100000);
  assert.equal(b11.kodeFaktur, '05');
  assert.equal(b11.pmCreditable, false);

  // Besaran Tertentu 2.2% (KMS) -> kode 05, PM non-creditable
  const b22 = ctx.calculateTax({ taxType: 'PPN', date: '2026-05-01', mode: 'BESARAN_2_2', amount: 100000000 });
  assert.equal(b22.finalTax, 2200000);
  assert.equal(b22.kodeFaktur, '05');
  assert.equal(b22.pmCreditable, false);

  // Pemakaian sendiri: Harga Jual 12M - Laba Kotor 2M = 10M -> DPP NL 9.166.667 -> PPN 1.100.000, kode 04
  const ps = ctx.calculateTax({ taxType: 'PPN', date: '2026-05-01', mode: 'PEMAKAIAN_SENDIRI', amount: 12000000, margin: 2000000 });
  assert.equal(ps.taxBase, 10000000);
  assert.equal(ps.finalTax, 1100000);
  assert.equal(ps.kodeFaktur, '04');

  // Tidak Dipungut (07, PM creditable) vs Dibebaskan (08, PM non-creditable)
  const td = ctx.calculateTax({ taxType: 'PPN', date: '2026-05-01', mode: 'TIDAK_DIPUNGUT', amount: 10000000 });
  assert.equal(td.kodeFaktur, '07');
  assert.equal(td.pmCreditable, true);
  const bb = ctx.calculateTax({ taxType: 'PPN', date: '2026-05-01', mode: 'BEBAS', amount: 10000000 });
  assert.equal(bb.kodeFaktur, '08');
  assert.equal(bb.pmCreditable, false);

  // Crypto post PMK 53/2025 (effective 2025-08-01) -> 0 PPN besaran tertentu
  const kr = ctx.calculateTax({ taxType: 'PPN', date: '2025-09-01', mode: 'KRIPTO', amount: 50000000 });
  assert.equal(kr.finalTax, 0);
});

test('22. Phase 5G Priority 4: PPh Object Matrix completeness and NIK=NPWP identity rule', () => {
  const { ctx } = loadApp();
  assert.ok(ctx.PPH_OBJECT_MATRIX.length >= 16);
  for (const row of ctx.PPH_OBJECT_MATRIX) {
    assert.ok(row.legalRef && row.article && row.sourceUrl && row.nature);
  }
  // Valid NIK (nikValid: true, hasNpwp: false) must NOT trigger surcharge in PPh 21, 22, 23
  assert.equal(ctx.calcPPh21({ date: '2026-04-01', employeeType: 'bukan_pegawai', gross: 20000000, hasNpwp: false, nikValid: true }).finalTax, 500000);
  assert.equal(ctx.calcPPh22({ date: '2026-04-01', objectCode: 'GOV_BUMN', gross: 100000000, hasNpwp: false, nikValid: true }).finalTax, 1500000);
  assert.equal(ctx.calcPPh23({ date: '2026-04-01', objectCode: 'JASA_SEWA', gross: 50000000, hasNpwp: false, nikValid: true }).finalTax, 1000000);

  // Unverified identity triggers +20% (PPh 21) and +100% (PPh 22 & 23), never on PPh 4(2)
  assert.equal(ctx.calcPPh21({ date: '2026-04-01', employeeType: 'bukan_pegawai', gross: 20000000, identityStatus: 'UNVERIFIED_OR_NONE' }).finalTax, 600000);
  assert.equal(ctx.calcPPh22({ date: '2026-04-01', objectCode: 'GOV_BUMN', gross: 100000000, identityStatus: 'UNVERIFIED_OR_NONE' }).finalTax, 3000000);
  assert.equal(ctx.calcPPh23({ date: '2026-04-01', objectCode: 'JASA_SEWA', gross: 50000000, identityStatus: 'UNVERIFIED_OR_NONE' }).finalTax, 2000000);
  assert.equal(ctx.calcPPh42({ date: '2026-04-01', objectCode: 'SEWA_TB', gross: 50000000, identityStatus: 'UNVERIFIED_OR_NONE' }).finalTax, 5000000);
});

test('23. Phase 5G Priority 5: Admin & Coretax deadlines separated with exact articles (no blanket PMK 1/2026)', () => {
  const { ctx } = loadApp();
  for (const cat of ['pembayaran', 'pelaporan', 'uploadFaktur', 'penerbitanDokumen', 'khususPemungut']) {
    assert.ok(Array.isArray(ctx.ADMIN_DEADLINES[cat]) && ctx.ADMIN_DEADLINES[cat].length >= 1);
    for (const d of ctx.ADMIN_DEADLINES[cat]) {
      assert.ok(d.legalRef && d.article && d.sourceUrl);
      assert.ok(!/PMK 1\/2026/.test(d.legalRef), `PMK 1/2026 should not be cited as deadline authority in ${d.code}`);
    }
  }
  const ef = ctx.getAdminDeadline('uploadFaktur', 'EFAKTUR_UPLOAD');
  assert.match(ef.legalRef, /PER-11\/PJ\/2025/);
  assert.match(ef.article, /Pasal 44/);
});

test('24. Phase 5G Priority 6: Cross-sector (Dagang, Manufaktur, Jasa) Tax-to-GL and Accounting reconciliation', () => {
  const { ctx } = loadApp();
  for (const co of ctx.makeSamples()) {
    const rec = ctx.taxToGLReconciliation(co, 2026);
    assert.equal(rec.rows.length, 5);
    assert.equal(rec.ok, true, `${co.sektor} Tax-to-GL failed: ${JSON.stringify(rec.rows)}`);
    const acct = ctx.reconcileAll(co, 2026);
    assert.equal(acct.allOk, true, `${co.sektor} reconcileAll failed`);
  }
});
