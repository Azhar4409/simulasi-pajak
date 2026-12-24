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
  vm.runInContext('Object.assign(this, { S, R, ROUTES, ACT, ACTC, LAIN, SECTORS, TAX_RULES, FISKAL_RULES, PPH_OBJECTS, PTKP_MAP, TER_TABLES, FILING_STATES, trxDetail, asetDetailModal, invDetailModal, stokDetailModal });', ctx);
  return { ctx, elements, getToast: () => toastMsg };
}

function makeFreshCo(ctx, id, sektor = 'dagang') {
  const c = ctx.baseCompany({
    id, nama: 'PT Test ' + id, npwp: '0123456789012345', sektor, tahunMulai: 2026,
    saldoAwal: { '1101-01': 20000000, '1101-02': 100000000, '1401-01': 10000000, '3102-01': -130000000 },
    barang: [
      { nama: 'Produk A', tipe: 'A', kode: '100100', satuan: 'Pcs', stokAwal: 100, nilaiAwal: 10000000 }
    ],
    lawan: [
      { nama: 'Pelanggan 1', peran: 'Pelanggan', jenisId: 'TIN', id: '1111', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 30 },
      { nama: 'Pemasok 1', peran: 'Pemasok', jenisId: 'TIN', id: '2222', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 30 }
    ],
    param: { posisi: '2026-12-31', masaAwal: 1 }
  });
  return c;
}

function assertInvariants(ctx, c, Y) {
  const r = ctx.computeYear(c, Y);
  const totD = r.entries.reduce((s, e) => s + e.d, 0);
  const totK = r.entries.reduce((s, e) => s + e.k, 0);
  assert.equal(totD, totK, 'GL total debit must equal total credit');
  assert.equal(r.ner.selisih, 0, 'Neraca must balance (aset === liab + ekuitas)');
  assert.equal(r.cf.selisih, 0, 'Cash Flow must reconcile with GL cash');
  assert.equal(r.eq.selisih, 0, 'Equity Changes must reconcile with Neraca equity');
  const tbSum = r.tb.reduce((s, x) => s + x.akhir, 0);
  assert.equal(tbSum, 0, 'Trial balance net ending balance must be 0');
  return r;
}

test('Scenarios 1–7: Cash/Credit Sales, Customer Payment, Credit Purchases, Supplier Payment, Returns & AR/AP Subledger Reconciliation', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 's1-7', 'dagang');

  // 1. Cash sales (10 pcs @ 150,000 = 1,500,000, NONE PPN for clean cash check)
  assert.equal(ctx.postTransaction(c, {
    id: 't1', jenis: 'Penjualan', tgl: '2026-03-01', no: 'PJ-01', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 10, harga: 150000, diskon: 0 }],
    bayar: 1500000, rek: '1101-01', status: 'disetujui'
  }).ok, true);

  // 2. Credit sales (20 pcs @ 150,000 = 3,000,000, partial cash 500,000 -> AR 2,500,000)
  assert.equal(ctx.postTransaction(c, {
    id: 't2', jenis: 'Penjualan', tgl: '2026-03-05', no: 'PJ-02', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 20, harga: 150000, diskon: 0 }],
    bayar: 500000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // 6. Sales return (2 pcs @ 150,000 = 300,000 reducing PJ-02 AR -> 2,200,000)
  assert.equal(ctx.postTransaction(c, {
    id: 't3', jenis: 'Retur Penjualan', tgl: '2026-03-06', no: 'RJ-01', lawan: 'Pelanggan 1', ref: 'PJ-02', ppn: 'NONE',
    lines: [{ kat: 'Retur Barang Dagangan', barang: 'Produk A', qty: 2, harga: 150000, diskon: 0 }],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // 3. Customer payment (1,200,000 on PJ-02 -> remaining AR = 1,000,000)
  assert.equal(ctx.postTransaction(c, {
    id: 't4', jenis: 'Terima Pelunasan Penjualan', tgl: '2026-03-10', no: 'KM-01', lawan: 'Pelanggan 1', kat: 'Pelunasan',
    refs: [{ no: 'PJ-02', bayar: 1200000, potongan: 0 }], rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // 4. Credit purchase (50 pcs @ 100,000 = 5,000,000, unpaid -> AP 5,000,000)
  assert.equal(ctx.postTransaction(c, {
    id: 't5', jenis: 'Pembelian Barang', tgl: '2026-03-12', no: 'PB-01', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Barang Dagangan', barang: 'Produk A', qty: 50, harga: 100000, diskon: 0 }],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // 7. Purchase return (5 pcs @ 100,000 = 500,000 reducing PB-01 AP -> 4,500,000)
  assert.equal(ctx.postTransaction(c, {
    id: 't6', jenis: 'Retur Pembelian', tgl: '2026-03-14', no: 'RB-01', lawan: 'Pemasok 1', ref: 'PB-01', ppn: 'NONE',
    lines: [{ kat: 'Retur Barang Dagangan', barang: 'Produk A', qty: 5, harga: 100000, diskon: 0 }],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // 5. Supplier payment (2,500,000 on PB-01 -> remaining AP = 2,000,000)
  assert.equal(ctx.postTransaction(c, {
    id: 't7', jenis: 'Bayar Utang Pembelian', tgl: '2026-03-20', no: 'KK-01', lawan: 'Pemasok 1', kat: 'Pelunasan',
    refs: [{ no: 'PB-01', bayar: 2500000, potongan: 0 }], rek: '1101-02', status: 'disetujui'
  }).ok, true);

  const r = assertInvariants(ctx, c, 2026);
  const ar = ctx.subledgerReport(c, 2026, 'piutang');
  const ap = ctx.subledgerReport(c, 2026, 'utang');
  assert.equal(ar.totalSubledger, 1000000);
  assert.equal(ar.glBalance, 1000000);
  assert.equal(ar.diff, 0);
  assert.equal(ap.totalSubledger, 2000000);
  assert.equal(ap.glBalance, 2000000);
  assert.equal(ap.diff, 0);
  // Inventory: 100 + (50 - 5) - (10 + 20 - 2) = 117 pcs @ 100,000 = 11,700,000
  assert.equal(r.stock[0].qtyAkhir, 117);
  assert.equal(r.stock[0].nilaiAkhir, 11700000);
  assert.equal(r.bal['1401-01'], 11700000);
  // COGS: 28 pcs sold @ 100,000 = 2,800,000; Net Sales = 4,500,000 - 300,000 = 4,200,000; Gross Profit = 1,400,000
  assert.equal(r.cogs.total, 2800000);
  assert.equal(r.lr.penjualanBersih, 4200000);
  assert.equal(r.lr.laba, 1400000);
});

test('Scenarios 8–9: Inventory Adjustment & Stock Opname (JP-04)', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 's8-9', 'dagang');

  // 8. Inventory adjustment: -3 pcs damaged
  assert.equal(ctx.postTransaction(c, {
    id: 'adj1', jenis: 'Penyesuaian Persediaan', tgl: '2026-06-01', no: 'PS-01',
    lines: [{ arah: 'kurang', barang: 'Produk A', qty: 3 }], status: 'disetujui'
  }).ok, true);

  // 9. Stock opname physical count: 95 pcs (further 2 pcs shrinkage vs 97 book)
  c.opname[2026] = { tgl: '2026-12-31', rows: { 'Produk A': { fisik: 95 } }, disetujui: true };
  c._rev++;

  const r = assertInvariants(ctx, c, 2026);
  // Total shrinkage = 5 pcs @ 100,000 = 500,000 posted to 5399-04 via JP-04; ending inventory = 9,500,000
  assert.equal(r.stock[0].qtyBuku, 97);
  assert.equal(r.stock[0].qtyAkhir, 95);
  assert.equal(r.bal['1401-01'], 9500000);
  assert.equal(r.bal['5399-04'], 500000);
  // COGS stays 0 (all 500,000 shrinkage went to 5399-04, not COGS)
  assert.equal(r.cogs.total, 0);
});

test('Scenario 10: Manufacturing Production, Raw Materials, WIP, Overhead & COGM/COGS', () => {
  const { ctx } = loadApp();
  const co = ctx.makeSamples()[1]; // PT Contoh Pangan Industri (manufaktur)
  const r = assertInvariants(ctx, co, 2026);
  assert.equal(r.hp.hpprod, 30940000);
  assert.equal(r.cogs.total, 12276430);
  assert.equal(r.lr.v['5100'], 30940000);
  assert.equal(r.lr.v['5020'], 12276430);
});

test('Scenario 11: Bank Transfer (Pindah Dana) balances & zero net cash flow', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 's11', 'dagang');
  assert.equal(ctx.postTransaction(c, {
    id: 'pd1', jenis: 'Pindah Dana', tgl: '2026-04-01', no: 'PD-01',
    rek: '1101-02', rekTujuan: '1101-01', bayar: 15000000, status: 'disetujui'
  }).ok, true);
  const r = assertInvariants(ctx, c, 2026);
  assert.equal(r.bal['1101-01'], 35000000);
  assert.equal(r.bal['1101-02'], 85000000);
  assert.equal(r.cf.kenaikanKas, 0);
});

test('Scenarios 12–14: Asset Acquisition, Depreciation (JP-01), and Disposal (Gain & Loss)', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 's12-14', 'dagang');
  // 12. Acquire 2 assets in Jan 2026 (Kelompok 1 = 4 yrs = 48 mos)
  assert.equal(ctx.postTransaction(c, {
    id: 'a1', jenis: 'Pembelian Aset', tgl: '2026-01-10', no: 'AT-01', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Kelompok 1 (komputer, laptop, peralatan kantor, motor)', barang: 'Laptop 1', qty: 1, harga: 12000000, diskon: 0 }],
    bayar: 12000000, rek: '1101-02', status: 'disetujui'
  }).ok, true);
  assert.equal(ctx.postTransaction(c, {
    id: 'a2', jenis: 'Pembelian Aset', tgl: '2026-01-10', no: 'AT-02', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Kelompok 1 (komputer, laptop, peralatan kantor, motor)', barang: 'Laptop 2', qty: 1, harga: 12000000, diskon: 0 }],
    bayar: 12000000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // 14. Dispose Laptop 1 on Jul 10 (6 mos dep = 1,500,000, NB = 10,500,000) for 11,500,000 -> Gain 1,000,000
  assert.equal(ctx.postTransaction(c, {
    id: 'd1', jenis: 'Penjualan Aset', asetId: 'a1:0', tgl: '2026-07-10', no: 'JA-01', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Aset Tetap', barang: 'Laptop 1', qty: 1, harga: 11500000, diskon: 0 }],
    bayar: 11500000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  const r = assertInvariants(ctx, c, 2026);
  // 13. Laptop 1 dep = 1,500,000 (6 mos), Laptop 2 dep = 3,000,000 (12 mos) -> Total 5314-01 = 4,500,000
  assert.equal(r.bal['5314-01'], 4500000);
  // Asset 1529-01 = 12,000,000 (only Laptop 2 remains), Akum 1530-01 = -3,000,000
  assert.equal(r.bal['1529-01'], 12000000);
  assert.equal(r.bal['1530-01'], -3000000);
  assert.equal(-r.bal['4503-01'], 1000000);
  // Investing cash flow: -24,000,000 + 11,500,000 = -12,500,000
  assert.equal(r.cf.netInvestasi, -12500000);
});

test('Scenarios 15–16: Adjusting Entries (Accrued Expenses, Prepaid Expenses, Accrued Revenue)', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 's15-16', 'dagang');
  // Prepaid rent paid upfront
  assert.equal(ctx.postTransaction(c, {
    id: 'um1', jenis: 'Bayar Uang Muka', tgl: '2026-01-01', no: 'UM-01', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Sewa/Biaya Dibayar di Muka', qty: 1, harga: 12000000, diskon: 0 }],
    bayar: 12000000, rek: '1101-02', status: 'disetujui'
  }).ok, true);
  // Adjusting entries: Prepaid amortization (6,000,000), Accrued expense (1,000,000), Accrued revenue (2,000,000)
  assert.equal(ctx.postTransaction(c, {
    id: 'jp1', jenis: 'Jurnal Penyesuaian', tgl: '2026-12-31', no: 'JP-A1', memo: 'Amortisasi sewa',
    jurnal: [{ akun: '5315-02', d: 6000000, k: 0 }, { akun: '1421-01', d: 0, k: 6000000 }], status: 'disetujui'
  }).ok, true);
  assert.equal(ctx.postTransaction(c, {
    id: 'jp2', jenis: 'Jurnal Penyesuaian', tgl: '2026-12-31', no: 'JP-A2', memo: 'Akrual listrik',
    jurnal: [{ akun: '5322-01', d: 1000000, k: 0 }, { akun: '2195-01', d: 0, k: 1000000 }], status: 'disetujui'
  }).ok, true);
  assert.equal(ctx.postTransaction(c, {
    id: 'jp3', jenis: 'Jurnal Penyesuaian', tgl: '2026-12-31', no: 'JP-A3', memo: 'Pendapatan akrual',
    jurnal: [{ akun: '1124-01', d: 2000000, k: 0 }, { akun: '4199-02', d: 0, k: 2000000 }], status: 'disetujui'
  }).ok, true);

  const r = assertInvariants(ctx, c, 2026);
  // Profit = +2,000,000 - 6,000,000 - 1,000,000 = -5,000,000
  assert.equal(r.lr.laba, -5000000);
  assert.equal(r.bal['1421-01'], 6000000);
  assert.equal(-r.bal['2195-01'], 1000000);
  assert.equal(r.bal['1124-01'], 2000000);
});

test('Scenarios 17–18: Idempotent Period Closing, Retained Earnings Transfer, & Opening Balance Rollover', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 's17-18', 'dagang');
  assert.equal(ctx.postTransaction(c, {
    id: 's1', jenis: 'Penjualan', tgl: '2026-05-01', no: 'PJ-10', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 10, harga: 200000, diskon: 0 }],
    bayar: 2000000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  const cl1 = ctx.closeFiscalYear(c, 2026, { by: 'Rina' });
  assert.equal(cl1.ok, true);
  assert.equal(cl1.alreadyClosed, false);
  // Re-running closeFiscalYear must be idempotent (no duplicate closing entries)
  const cl2 = ctx.closeFiscalYear(c, 2026, { by: 'Rina' });
  assert.equal(cl2.ok, true);
  assert.equal(cl2.alreadyClosed, true);

  const r26 = assertInvariants(ctx, c, 2026);
  assert.equal(r26.closing.balanced, true);
  assert.equal(r26.closing.labaTransferred, r26.lr.laba);
  const r27 = assertInvariants(ctx, c, 2027);
  assert.equal(r27.ner.tot.asetAwal, r26.ner.tot.aset);
  assert.equal(r27.eq.ditahanAwal, r26.lr.laba);

  // Posting into closed 2026 must be rejected
  const blocked = ctx.postTransaction(c, {
    id: 's2', jenis: 'Penjualan', tgl: '2026-05-02', no: 'PJ-11', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 1, harga: 100000, diskon: 0 }],
    bayar: 100000, rek: '1101-02', status: 'disetujui'
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, 'LOCKED_PERIOD');
});

test('Edge Cases: Reversal, Duplicate, Overpayment, Insufficient Funds, Invalid Data/COA, & Atomic Rollback', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 'edge', 'dagang');

  // Sale + Reversal
  assert.equal(ctx.postTransaction(c, {
    id: 'e1', jenis: 'Penjualan', tgl: '2026-04-01', no: 'PJ-E1', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 10, harga: 100000, diskon: 0 }],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // Overpayment rejected
  const over = ctx.postTransaction(c, {
    id: 'e_over', jenis: 'Terima Pelunasan Penjualan', tgl: '2026-04-02', no: 'KM-OV', lawan: 'Pelanggan 1', kat: 'Pelunasan',
    refs: [{ no: 'PJ-E1', bayar: 1500000, potongan: 0 }], rek: '1101-02', status: 'disetujui'
  });
  assert.equal(over.ok, false);
  assert.equal(over.code, 'OVERPAYMENT');

  // Duplicate posting rejected
  const dup = ctx.postTransaction(c, {
    id: 'e1_dup', jenis: 'Penjualan', tgl: '2026-04-01', no: 'PJ-E1', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 1, harga: 100000, diskon: 0 }],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  });
  assert.equal(dup.ok, false);
  assert.equal(dup.code, 'DUPLICATE_POSTING');

  // Reverse e1 -> GL & AR & Stock return to initial state
  const rev = ctx.reverseTransaction(c, 'e1', { by: 'Rina' });
  assert.equal(rev.ok, true);
  const rAfterRev = assertInvariants(ctx, c, 2026);
  assert.equal(rAfterRev.bal['1122-01'] || 0, 0);
  assert.equal(rAfterRev.stock[0].qtyAkhir, 100);
  // Double reversal rejected
  assert.equal(ctx.reverseTransaction(c, 'e1').ok, false);

  // Insufficient cash/bank funds rejected
  const insuff = ctx.postTransaction(c, {
    id: 'e_ins', jenis: 'Biaya', tgl: '2026-04-05', no: 'BY-INS', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Biaya Lainnya', qty: 1, harga: 999000000, diskon: 0 }],
    bayar: 999000000, rek: '1101-01', status: 'disetujui'
  });
  assert.equal(insuff.ok, false);
  assert.equal(insuff.code, 'INSUFFICIENT_FUNDS');

  // Invalid COA & unbalanced manual journal rejected
  const badCoa = ctx.postTransaction(c, {
    id: 'e_coa', jenis: 'Jurnal Umum', tgl: '2026-04-05', no: 'JU-1', memo: 'Bad COA',
    jurnal: [{ akun: '9999-99', d: 1000, k: 0 }, { akun: '1101-01', d: 0, k: 1000 }], status: 'disetujui'
  });
  assert.equal(badCoa.ok, false);
  assert.equal(badCoa.code, 'INVALID_COA');

  const unbal = ctx.postTransaction(c, {
    id: 'e_unb', jenis: 'Jurnal Umum', tgl: '2026-04-05', no: 'JU-2', memo: 'Unbalanced',
    jurnal: [{ akun: '5322-01', d: 1000, k: 0 }, { akun: '1101-01', d: 0, k: 500 }], status: 'disetujui'
  });
  assert.equal(unbal.ok, false);
  assert.equal(unbal.code, 'UNBALANCED_JOURNAL');

  // Atomic rollback on mid-transaction storage failure
  const trxCountBefore = c.trx.length;
  const revBefore = c._rev;
  const failRes = ctx.postTransaction(c, {
    id: 'e_fail', jenis: 'Biaya', tgl: '2026-04-06', no: 'BY-FAIL', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Biaya Lainnya', qty: 1, harga: 50000, diskon: 0 }],
    bayar: 50000, rek: '1101-01', status: 'disetujui'
  }, {
    persist: () => { throw new Error('QuotaExceededError'); }
  });
  assert.equal(failRes.ok, false);
  assert.equal(failRes.code, 'PERSIST_FAILED');
  assert.equal(c.trx.length, trxCountBefore, 'Rollback must restore trx array');
  assert.equal(c._rev, revBefore, 'Rollback must restore _rev');
});

test('Period Filtering & All 12 Reports + All 43 Routes Regression across 3 Sectors', () => {
  const { ctx } = loadApp();
  const routeKeys = Object.keys(ctx.ROUTES);
  assert.equal(routeKeys.length, 44);

  for (const co of ctx.makeSamples()) {
    assertInvariants(ctx, co, 2026);
    // Period filter (e.g. Jan-Dec vs Dec-Dec)
    const pDec = ctx.computePeriod(co, 2026, 12, 12);
    assert.equal(pDec.ner.selisih, 0, 'Filtered period Neraca must balance');
    assert.equal(pDec.cf.selisih, 0, 'Filtered period Cash Flow must reconcile');
    assert.equal(pDec.eq.selisih, 0, 'Filtered period Equity Changes must reconcile');

    // Render all 14 tabs in Laporan & all 43 routes
    ctx.S.companies = [co];
    ctx.S.activeId = co.id;
    ctx.S.year = 2026;
    ctx.S.role = 'sup';
    for (const tab of ['lr', 'ner', 'cf', 'eq', 'hpp', 'tb', 'jur', 'bb', 'ar', 'ap', 'stok', 'aging', 'aset', 'review']) {
      ctx.S.tab.lap = tab;
      const html = ctx.ROUTES.laporan.render();
      assert(html.length > 0 && !/\bNaN\b/.test(html), `Laporan tab ${tab} failed for ${co.sektor}`);
    }
    for (const r of routeKeys) {
      ctx.S.route = r;
      ctx.S.params = r === 'telusur' ? { pos: 5, m: 12 } : {};
      ctx.resetForm();
      const html = ctx.ROUTES[r].render();
      assert(html.length > 0 && !/\bNaN\b/.test(html), `Route ${r} failed for ${co.sektor}`);
    }
  }
});

// ===== PHASE 2 TESTS: INTEGRITY, INDEPENDENT FIXTURES, CROSS-PERIOD & EDGE CASES =====

test('Phase 2 Task 1A: Atomic Bulk GL Import (valid, invalid unmapped/unbalanced/locked, and storage failure rollback)', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 'p2-gl', 'dagang');
  c.glmap = { '110-01': '1101-01', '612-05': '5322-03', '102-01': '1101-02', '690-01': '5321-01' };

  // Valid bulk import (2 dates)
  const validCSV = [
    'Tanggal,Akun,Nama,Debit,Kredit,Keterangan',
    '2026-05-10,110-01,Kas Tunai,,250000,Beli ATK',
    '2026-05-10,612-05,Biaya ATK,250000,,Beli ATK',
    '2026-05-11,690-01,Biaya Jamuan,600000,,Jamuan',
    '2026-05-11,102-01,Bank BCA,,600000,Jamuan'
  ].join('\n');
  const resOk = ctx.importGLBatch(c, validCSV, 'Accurate', { status: 'disetujui', by: 'Rina' });
  assert.equal(resOk.ok, true);
  assert.equal(resOk.count, 2);
  const r1 = assertInvariants(ctx, c, 2026);
  assert.equal(r1.bal['5322-03'], 250000);
  assert.equal(r1.bal['5321-01'], 600000);

  // Invalid bulk import: one date valid, second date unbalanced -> ZERO partial save
  const countBefore = c.trx.length;
  const badBalCSV = [
    'Tanggal,Akun,Nama,Debit,Kredit,Keterangan',
    '2026-06-01,110-01,Kas Tunai,,100000,Valid',
    '2026-06-01,612-05,Biaya ATK,100000,,Valid',
    '2026-06-02,690-01,Biaya Jamuan,500000,,Unbalanced',
    '2026-06-02,102-01,Bank BCA,,400000,Unbalanced'
  ].join('\n');
  const resBad = ctx.importGLBatch(c, badBalCSV, 'Excel', { status: 'disetujui', by: 'Rina' });
  assert.equal(resBad.ok, false);
  assert.equal(resBad.code, 'BATCH_INVALID');
  assert.equal(c.trx.length, countBefore, 'Invalid batch must leave zero partial entries');

  // Invalid bulk import: unmapped account
  const unmapCSV = '2026-06-03,999-99,Akun Misteri,100000,,X\n2026-06-03,110-01,Kas Tunai,,100000,X';
  const resUnmap = ctx.importGLBatch(c, unmapCSV, 'Excel');
  assert.equal(resUnmap.ok, false);
  assert.equal(resUnmap.code, 'INVALID_COA');

  // Invalid bulk import: locked month inside batch
  c.closed['2026-06'] = '2026-07-01';
  const lockedCSV = [
    '2026-05-20,110-01,Kas Tunai,,100000,Valid May',
    '2026-05-20,612-05,Biaya ATK,100000,,Valid May',
    '2026-06-15,110-01,Kas Tunai,,100000,Locked June',
    '2026-06-15,612-05,Biaya ATK,100000,,Locked June'
  ].join('\n');
  const resLock = ctx.importGLBatch(c, lockedCSV, 'Excel', { status: 'disetujui' });
  assert.equal(resLock.ok, false);
  assert.equal(resLock.code, 'BATCH_INVALID');
  assert.equal(c.trx.length, countBefore, 'Locked period in batch must reject entire batch');

  // Failed bulk persistence -> full rollback
  const revBefore = c._rev;
  const resFail = ctx.importGLBatch(c, '2026-05-25,110-01,Kas Tunai,,100000,Test\n2026-05-25,612-05,Biaya ATK,100000,,Test', 'Excel', {
    status: 'disetujui',
    persist: () => { throw new Error('QuotaExceededError'); }
  });
  assert.equal(resFail.ok, false);
  assert.equal(resFail.code, 'PERSIST_FAILED');
  assert.equal(c.trx.length, countBefore, 'Persist failure must rollback entire batch');
  assert.equal(c._rev, revBefore);
});

test('Phase 2 Task 1B: Sub-Period Accuracy (computePeriod H1 vs H2 without Dec opname leakage)', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 'p2-period', 'dagang');

  // H1 (Mar): Purchase 50 @ 100k, Sell 20 @ 150k -> H1 COGS = 2,000,000, Sales = 3,000,000, H1 Profit = 1,000,000
  assert.equal(ctx.postTransaction(c, {
    id: 'h1p', jenis: 'Pembelian Barang', tgl: '2026-03-01', no: 'PB-H1', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Barang Dagangan', barang: 'Produk A', qty: 50, harga: 100000, diskon: 0 }],
    bayar: 5000000, rek: '1101-02', status: 'disetujui'
  }).ok, true);
  assert.equal(ctx.postTransaction(c, {
    id: 'h1s', jenis: 'Penjualan', tgl: '2026-03-15', no: 'PJ-H1', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 20, harga: 150000, diskon: 0 }],
    bayar: 3000000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // H2 (Sep): Sell 10 @ 150k -> H2 COGS = 1,000,000, Sales = 1,500,000, H2 Profit = 500,000
  assert.equal(ctx.postTransaction(c, {
    id: 'h2s', jenis: 'Penjualan', tgl: '2026-09-10', no: 'PJ-H2', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 10, harga: 150000, diskon: 0 }],
    bayar: 1500000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // Year-end Dec 31 opname: physical count 118 (2 pcs shrinkage vs 120 book = 200,000 loss in H2)
  c.opname[2026] = { tgl: '2026-12-31', rows: { 'Produk A': { fisik: 118 } }, disetujui: true };
  c._rev++;

  const h1 = ctx.computePeriod(c, 2026, 1, 6);
  const h2 = ctx.computePeriod(c, 2026, 7, 12);
  const fy = ctx.computeYear(c, 2026);

  // H1 must NOT include Dec 31 opname shrinkage!
  assert.equal(h1.stock[0].qtyAkhir, 130); // 100 + 50 - 20
  assert.equal(h1.bal['5399-04'] || 0, 0);
  assert.equal(h1.lr.laba, 1000000);
  assert.equal(h1.ner.selisih, 0);
  assert.equal(h1.cf.selisih, 0);
  assert.equal(h1.eq.selisih, 0);

  // H2 starts from H1 ending stock (130), sells 10 -> 120 book, applies Dec 31 opname -> 118, shrinkage 200,000
  assert.equal(h2.stock[0].qtyAwal, 130);
  assert.equal(h2.stock[0].qtyAkhir, 118);
  assert.equal(h2.bal['5399-04'], 200000);
  assert.equal(h2.lr.laba, 300000); // 1,500,000 - 1,000,000 - 200,000
  assert.equal(h2.ner.selisih, 0);
  assert.equal(h2.cf.selisih, 0);
  assert.equal(h2.eq.selisih, 0);

  // H1 + H2 profit === Full Year profit (1,000,000 + 300,000 === 1,300,000)
  assert.equal(h1.lr.laba + h2.lr.laba, fy.lr.laba);
});

test('Phase 2 Task 2 & 4: Independent Pre-Computed Fixture (Weighted Avg, Multiple Payments, Loan Split, Drawings) & 8-Point Reconciliation', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 'p2-indep', 'dagang');
  // Opening: Cash 1101-01=20M, Bank 1101-02=100M, Inv 1401-01=10M (100 pcs @ 100k), Capital 3102-01=130M

  // 1. Purchase 100 pcs @ 120,000 on credit = 12,000,000 -> Weighted Avg = (10M + 12M) / 200 = 110,000/pc
  assert.equal(ctx.postTransaction(c, {
    id: 'f1', jenis: 'Pembelian Barang', tgl: '2026-02-01', no: 'PB-F1', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Barang Dagangan', barang: 'Produk A', qty: 100, harga: 120000, diskon: 0 }],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // 2. Multiple supplier payments: 4,000,000 + 5,000,000 -> AP remaining = 3,000,000
  assert.equal(ctx.postTransaction(c, {
    id: 'f2', jenis: 'Bayar Utang Pembelian', tgl: '2026-02-10', no: 'KK-F1', lawan: 'Pemasok 1', kat: 'Pelunasan',
    refs: [{ no: 'PB-F1', bayar: 4000000, potongan: 0 }], rek: '1101-02', status: 'disetujui'
  }).ok, true);
  assert.equal(ctx.postTransaction(c, {
    id: 'f3', jenis: 'Bayar Utang Pembelian', tgl: '2026-02-20', no: 'KK-F2', lawan: 'Pemasok 1', kat: 'Pelunasan',
    refs: [{ no: 'PB-F1', bayar: 5000000, potongan: 0 }], rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // 3. Credit sale 60 pcs @ 200,000 = 12,000,000 (paid 2,000,000 -> AR 10,000,000)
  assert.equal(ctx.postTransaction(c, {
    id: 'f4', jenis: 'Penjualan', tgl: '2026-03-01', no: 'PJ-F1', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 60, harga: 200000, diskon: 0 }],
    bayar: 2000000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // 4. Partial sales return 10 pcs @ 200,000 = 2,000,000 -> Net Sales = 10,000,000, AR = 8,000,000, Net Qty Sold = 50 pcs
  assert.equal(ctx.postTransaction(c, {
    id: 'f5', jenis: 'Retur Penjualan', tgl: '2026-03-05', no: 'RJ-F1', lawan: 'Pelanggan 1', ref: 'PJ-F1', ppn: 'NONE',
    lines: [{ kat: 'Retur Barang Dagangan', barang: 'Produk A', qty: 10, harga: 200000, diskon: 0 }],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // 5. Multiple customer payments: 3,000,000 + 2,500,000 -> AR remaining = 2,500,000
  assert.equal(ctx.postTransaction(c, {
    id: 'f6', jenis: 'Terima Pelunasan Penjualan', tgl: '2026-03-15', no: 'KM-F1', lawan: 'Pelanggan 1', kat: 'Pelunasan',
    refs: [{ no: 'PJ-F1', bayar: 3000000, potongan: 0 }], rek: '1101-02', status: 'disetujui'
  }).ok, true);
  assert.equal(ctx.postTransaction(c, {
    id: 'f7', jenis: 'Terima Pelunasan Penjualan', tgl: '2026-03-25', no: 'KM-F2', lawan: 'Pelanggan 1', kat: 'Pelunasan',
    refs: [{ no: 'PJ-F1', bayar: 2500000, potongan: 0 }], rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // 6. Receive loan 20,000,000 + pay installment (5,000,000 principal + 500,000 interest)
  assert.equal(ctx.postTransaction(c, {
    id: 'f8', jenis: 'Terima Pinjaman', tgl: '2026-04-01', no: 'KM-LN1', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Bank Jangka Pendek', qty: 1, harga: 20000000, diskon: 0 }],
    bayar: 20000000, rek: '1101-02', status: 'disetujui'
  }).ok, true);
  assert.equal(ctx.postTransaction(c, {
    id: 'f9', jenis: 'Bayar Cicilan Pinjaman', tgl: '2026-05-01', no: 'KK-LN1', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Pokok Pinjaman Bank Jangka Pendek', qty: 1, harga: 5000000, diskon: 0 }, { kat: 'Bunga Pinjaman', qty: 1, harga: 500000, diskon: 0 }],
    bayar: 5500000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // 7. Owner drawing (Prive) 1,000,000
  assert.equal(ctx.postTransaction(c, {
    id: 'f10', jenis: 'Pengambilan Pribadi', tgl: '2026-06-01', no: 'KK-PR1', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Prive', qty: 1, harga: 1000000, diskon: 0 }],
    bayar: 1000000, rek: '1101-01', status: 'disetujui'
  }).ok, true);

  const r = assertInvariants(ctx, c, 2026);
  const rec = ctx.reconcileAll(c, 2026);
  assert.equal(rec.allOk, true, 'All 8 independent reconciliations must pass: ' + JSON.stringify(rec));

  // Hand-calculated verification:
  // Ending Inventory: (200 - 50) = 150 pcs @ 110,000 = 16,500,000
  assert.equal(r.stock[0].avg, 110000);
  assert.equal(r.stock[0].nilaiAkhir, 16500000);
  // COGS: 50 pcs @ 110,000 = 5,500,000
  assert.equal(r.cogs.total, 5500000);
  // Net Profit: Sales 10,000,000 - COGS 5,500,000 - Interest 500,000 = 4,000,000
  assert.equal(r.lr.laba, 4000000);
  // AR = 2,500,000; AP = 3,000,000
  assert.equal(rec.arSubledgerVsGL.sub, 2500000);
  assert.equal(rec.apSubledgerVsGL.sub, 3000000);
  // Cash Flow:
  // Operating = +7,500,000 (cust) - 9,000,000 (supp) - 500,000 (interest) = -2,000,000
  // Financing = +20,000,000 (loan) - 5,000,000 (principal) - 1,000,000 (prive) = +14,000,000
  // Net Cash Increase = +12,000,000 -> Ending Cash = 120M + 12M = 132,000,000
  assert.equal(r.cf.netOperasi, -2000000);
  assert.equal(r.cf.netPendanaan, 14000000);
  assert.equal(r.cf.kasAkhir, 132000000);
  // Equity: 130M + 4M profit - 1M prive = 133,000,000
  assert.equal(r.eq.akhir, 133000000);
});

test('Phase 2 Task 3: Cross-Period Validation (Cross-Year AR/Return, Reversal After Closing, Reopen & Reclose)', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 'p2-cross', 'dagang');

  // Dec 2026 credit sale: 10 pcs @ 200k = 2,000,000 (COGS 1,000,000, 2026 profit = 1,000,000)
  assert.equal(ctx.postTransaction(c, {
    id: 'cp1', jenis: 'Penjualan', tgl: '2026-12-20', no: 'PJ-26', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 10, harga: 200000, diskon: 0 }],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // Close 2026
  assert.equal(ctx.closeFiscalYear(c, 2026, { by: 'Rina' }).ok, true);

  // Attempting reversal INSIDE closed 2026 must be blocked
  const rev26 = ctx.reverseTransaction(c, 'cp1', { tgl: '2026-12-31' });
  assert.equal(rev26.ok, false);
  assert.equal(rev26.code, 'LOCKED_PERIOD');

  // Cross-year partial payment in Jan 2027 (1,200,000) + partial return in Jan 2027 (2 pcs = 400,000) -> AR left = 400,000
  assert.equal(ctx.postTransaction(c, {
    id: 'cp2', jenis: 'Terima Pelunasan Penjualan', tgl: '2027-01-10', no: 'KM-27', lawan: 'Pelanggan 1', kat: 'Pelunasan',
    refs: [{ no: 'PJ-26', bayar: 1200000, potongan: 0 }], rek: '1101-02', status: 'disetujui'
  }).ok, true);
  assert.equal(ctx.postTransaction(c, {
    id: 'cp3', jenis: 'Retur Penjualan', tgl: '2027-01-15', no: 'RJ-27', lawan: 'Pelanggan 1', ref: 'PJ-26', ppn: 'NONE',
    lines: [{ kat: 'Retur Barang Dagangan', barang: 'Produk A', qty: 2, harga: 200000, diskon: 0 }],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  const r26 = assertInvariants(ctx, c, 2026);
  const r27 = assertInvariants(ctx, c, 2027);
  assert.equal(r26.lr.laba, 1000000);
  assert.equal(ctx.subledgerReport(c, 2026, 'piutang').totalSubledger, 2000000);
  assert.equal(ctx.subledgerReport(c, 2027, 'piutang').totalSubledger, 400000);
  assert.equal(ctx.subledgerReport(c, 2027, 'piutang').diff, 0);
  assert.equal(r27.stock[0].qtyAkhir, 92); // 90 opening + 2 returned

  // Reopen & re-close 2026 -> idempotent, balances intact
  ctx.reopenFiscalYear(c, 2026);
  assert.equal(ctx.closeFiscalYear(c, 2026, { by: 'Rina' }).ok, true);
  assert.equal(ctx.closeFiscalYear(c, 2026, { by: 'Rina' }).alreadyClosed, true);
  assert.equal(ctx.reconcileAll(c, 2026).allOk, true);
  assert.equal(ctx.reconcileAll(c, 2027).allOk, true);
});

test('Phase 2 Task 5: Negative Inventory Prevention, Multi-Product Manufacturing Allocation & Partial Asset Disposal', () => {
  const { ctx } = loadApp();

  // 1. Negative inventory prevention
  const cInv = makeFreshCo(ctx, 'p2-neginv', 'dagang'); // 100 pcs
  const overSell = ctx.postTransaction(cInv, {
    id: 'ns1', jenis: 'Penjualan', tgl: '2026-05-01', no: 'PJ-OVER', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 101, harga: 150000, diskon: 0 }],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  });
  assert.equal(overSell.ok, false);
  assert.equal(overSell.code, 'INSUFFICIENT_STOCK');

  const overAdj = ctx.postTransaction(cInv, {
    id: 'ns2', jenis: 'Penyesuaian Persediaan', tgl: '2026-05-01', no: 'PS-OVER',
    lines: [{ arah: 'kurang', barang: 'Produk A', qty: 150 }], status: 'disetujui'
  });
  assert.equal(overAdj.ok, false);
  assert.equal(overAdj.code, 'INSUFFICIENT_STOCK');

  // 2. Multi-product manufacturing cost allocation verification
  const mfg = ctx.makeSamples()[1];
  const rMfg = ctx.computeYear(mfg, 2026);
  // Sum of allocated finished goods cost must equal COGM (5100)
  assert.equal(rMfg.hp.teralokasi, rMfg.hp.hpprod);
  assert.equal(ctx.reconcileAll(mfg, 2026).allOk, true);

  // 3. Partial asset disposal (buy 5 units @ 12,000,000 = 60,000,000 in Jan 2026; sell 2 units in Jul 2026)
  const cAst = makeFreshCo(ctx, 'p2-partaset', 'dagang');
  assert.equal(ctx.postTransaction(cAst, {
    id: 'pa1', jenis: 'Pembelian Aset', tgl: '2026-01-10', no: 'AT-5', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Kelompok 1 (komputer, laptop, peralatan kantor, motor)', barang: 'PC Kantor', qty: 5, harga: 12000000, diskon: 0 }],
    bayar: 60000000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // Attempt to sell 6 units (> 5 owned) -> rejected
  const overDisp = ctx.postTransaction(cAst, {
    id: 'pa_over', jenis: 'Penjualan Aset', asetId: 'pa1:0', tgl: '2026-07-10', no: 'JA-OVER', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Aset Tetap', barang: 'PC Kantor', qty: 6, harga: 50000000, diskon: 0 }],
    bayar: 50000000, rek: '1101-02', status: 'disetujui'
  });
  assert.equal(overDisp.ok, false);
  assert.equal(overDisp.code, 'INVALID_DATA');

  // Sell 2 units on Jul 10:
  // Cost out = 24,000,000. 6 mos dep on 2 units = 2 * (12M/48 * 6) = 3,000,000. NB = 21,000,000. Sell for 23,000,000 -> Gain 2,000,000.
  // Remaining 3 units: 12 mos dep in 2026 = 3 * 3,000,000 = 9,000,000. Total 2026 JP-01 dep = 3M (2 units Jan-Jun) + 9M (3 units Jan-Dec) = 12,000,000.
  // Ending 1529-01 = 36,000,000; Ending 1530-01 = -9,000,000.
  assert.equal(ctx.postTransaction(cAst, {
    id: 'pa2', jenis: 'Penjualan Aset', asetId: 'pa1:0', tgl: '2026-07-10', no: 'JA-2', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Aset Tetap', barang: 'PC Kantor', qty: 2, harga: 11500000, diskon: 0 }],
    bayar: 23000000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  const rAst26 = assertInvariants(ctx, cAst, 2026);
  const fa26 = ctx.fixedAssetReport(cAst, 2026);
  assert.equal(rAst26.bal['1529-01'], 36000000);
  assert.equal(rAst26.bal['1530-01'], -9000000);
  assert.equal(rAst26.bal['5314-01'], 12000000);
  assert.equal(-rAst26.bal['4503-01'], 2000000);
  assert.equal(fa26.diffAset, 0);
  assert.equal(fa26.diffAkum, 0);
  assert.equal(fa26.rows[0].activeQty, 3);
  assert.equal(ctx.reconcileAll(cAst, 2026).allOk, true);

  // Year 2 (2027): remaining 3 units depreciate another 9,000,000 -> ending akum = -18,000,000
  const rAst27 = assertInvariants(ctx, cAst, 2027);
  const fa27 = ctx.fixedAssetReport(cAst, 2027);
  assert.equal(rAst27.bal['5314-01'], 9000000);
  assert.equal(rAst27.bal['1530-01'], -18000000);
  assert.equal(fa27.diffAset, 0);
  assert.equal(fa27.diffAkum, 0);
});

// ===== PHASE 3 TESTS: COA AUDIT, STANDARDS COVERAGE & CROSS-SECTOR CONSISTENCY =====

test('Phase 3 Task 1: Full COA Integrity Audit across Dagang, Manufaktur, and Jasa', () => {
  const { ctx } = loadApp();
  for (const sec of ['dagang', 'manufaktur', 'jasa']) {
    const res = ctx.auditCOA(sec);
    assert.equal(res.ok, true, `COA audit failed for ${sec}: ${res.errors.join('; ')}`);
    assert(res.count >= 140, `Expected full COA for ${sec}`);
  }
});

test('Phase 3 Task 3A: Discounts, Freight-In, Partial Returns, and Prior-Period Error Correction', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 'p3-disc', 'dagang');

  // Purchase 100 pcs @ 100,000 + Freight-In 500,000 -> Inventory avg = (10M + 10M)/200 = 100k; Freight 500k in 5003-01 (COGS)
  assert.equal(ctx.postTransaction(c, {
    id: 'p3_pb1', jenis: 'Pembelian Barang', tgl: '2026-02-01', no: 'PB-D1', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [
      { kat: 'Barang Dagangan', barang: 'Produk A', qty: 100, harga: 100000, diskon: 0 },
      { kat: 'Ongkos Angkut Pembelian', barang: '', qty: 1, harga: 500000, diskon: 0 }
    ],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // Supplier settlement with purchase discount (potongan 200,000 -> 5001-04)
  assert.equal(ctx.postTransaction(c, {
    id: 'p3_kk1', jenis: 'Bayar Utang Pembelian', tgl: '2026-02-10', no: 'KK-D1', lawan: 'Pemasok 1', kat: 'Pelunasan',
    refs: [{ no: 'PB-D1', bayar: 10300000, potongan: 200000 }], rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // Sales 50 pcs @ 200,000 with 500,000 invoice discount (4012-01) + Delivery expense 300,000 (5313-02)
  assert.equal(ctx.postTransaction(c, {
    id: 'p3_pj1', jenis: 'Penjualan', tgl: '2026-03-01', no: 'PJ-D1', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 50, harga: 200000, diskon: 500000 }],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  }).ok, true);
  assert.equal(ctx.postTransaction(c, {
    id: 'p3_by1', jenis: 'Biaya', tgl: '2026-03-01', no: 'BY-D1', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Ongkos Kirim Penjualan', qty: 1, harga: 300000, diskon: 0 }],
    bayar: 300000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // Customer settlement with settlement discount 100,000 -> 4012-01 total = 600,000; AR left = 9,500,000 - 4,500,000 = 5,000,000
  assert.equal(ctx.postTransaction(c, {
    id: 'p3_km1', jenis: 'Terima Pelunasan Penjualan', tgl: '2026-03-10', no: 'KM-D1', lawan: 'Pelanggan 1', kat: 'Pelunasan',
    refs: [{ no: 'PJ-D1', bayar: 4400000, potongan: 100000 }], rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // Prior-period error correction directly to Retained Earnings (3200-01): Dr 3200-01 2,000,000 / Cr 2195-01 2,000,000
  assert.equal(ctx.postTransaction(c, {
    id: 'p3_err', jenis: 'Jurnal Penyesuaian', tgl: '2026-03-15', no: 'JP-ERR', memo: 'Koreksi beban tahun lalu belum tercatat',
    jurnal: [{ akun: '3200-01', d: 2000000, k: 0 }, { akun: '2195-01', d: 0, k: 2000000 }], status: 'disetujui'
  }).ok, true);

  const r = assertInvariants(ctx, c, 2026);
  assert.equal(ctx.reconcileAll(c, 2026).allOk, true);
  // Sales = 10,000,000 - 600,000 (discounts) = 9,400,000
  assert.equal(r.lr.penjualanBersih, 9400000);
  // COGS = 5,000,000 (50 @ 100k) + 500,000 (freight) - 200,000 (purchase discount) = 5,300,000
  assert.equal(r.cogs.total, 5300000);
  // Pre-tax Profit = 9,400,000 - 5,300,000 - 300,000 (delivery) = 3,800,000 (prior-period error does NOT pollute current P&L!)
  assert.equal(r.lr.laba, 3800000);
  // Equity Changes: 130M + 3.8M profit - 2M prior-period error = 131.8M
  assert.equal(r.eq.lain, -2000000);
  assert.equal(r.eq.akhir, 131800000);
});

test('Phase 3 Task 3B: Asset with Residual Value & Prospective Useful-Life Estimate Revision', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 'p3-asetrev', 'dagang');

  // Acquire Kelompok 1 asset (4 yrs = 48 mos) in Jan 2026 for 14,000,000 with Residual Value = 2,000,000
  // Year 1 (2026): depreciable base = 12,000,000 / 48 mos = 250,000/mo -> 12 mos = 3,000,000. End 2026 NB = 11,000,000.
  // Prospective revision effective Jan 2027: remaining life revised to 18 months, residual unchanged (2,000,000).
  // Year 2 (2027) rate = (11,000,000 - 2,000,000) / 18 = 500,000/mo -> 12 mos = 6,000,000. End 2027 Akum = 9,000,000, NB = 5,000,000.
  // Year 3 (2028): 6 remaining months @ 500,000 = 3,000,000, then stops! End 2028 Akum = 12,000,000, NB = 2,000,000 (= residu!).
  assert.equal(ctx.postTransaction(c, {
    id: 'ar1', jenis: 'Pembelian Aset', tgl: '2026-01-10', no: 'AT-RES', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{
      kat: 'Kelompok 1 (komputer, laptop, peralatan kantor, motor)', barang: 'Mesin Uji', qty: 1, harga: 14000000, diskon: 0,
      residu: 2000000, revisi: [{ tgl: '2027-01-01', sisaBulan: 18 }]
    }],
    bayar: 14000000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  const r26 = assertInvariants(ctx, c, 2026);
  assert.equal(r26.bal['5314-01'], 3000000);
  assert.equal(r26.bal['1530-01'], -3000000);
  assert.equal(ctx.fixedAssetReport(c, 2026).diffAkum, 0);

  const r27 = assertInvariants(ctx, c, 2027);
  assert.equal(r27.bal['5314-01'], 6000000);
  assert.equal(r27.bal['1530-01'], -9000000);
  assert.equal(ctx.fixedAssetReport(c, 2027).diffAkum, 0);

  const r28 = assertInvariants(ctx, c, 2028);
  assert.equal(r28.bal['5314-01'], 3000000);
  assert.equal(r28.bal['1530-01'], -12000000);
  const fa28 = ctx.fixedAssetReport(c, 2028);
  assert.equal(fa28.rows[0].nilaiBuku, 2000000, 'Ending NB must stop at residual value');
  assert.equal(fa28.diffAkum, 0);

  // Year 4 (2029): 0 depreciation (already at residual value)
  const r29 = assertInvariants(ctx, c, 2029);
  assert.equal(r29.bal['5314-01'] || 0, 0);
  assert.equal(ctx.fixedAssetReport(c, 2029).diffAkum, 0);
});

test('Phase 3 Task 4: Cross-Sector Consistency (Dagang, Manufaktur, Jasa)', () => {
  const { ctx } = loadApp();
  const profits = {};
  for (const sec of ['dagang', 'manufaktur', 'jasa']) {
    const c = ctx.baseCompany({
      id: 'cs-' + sec, nama: 'PT ' + sec, sektor: sec, tahunMulai: 2026,
      saldoAwal: { '1101-02': 100000000, '3102-01': -100000000 },
      barang: [],
      lawan: [
        { nama: 'Cust', peran: 'Pelanggan', jenisId: 'TIN', id: '1', pkp: 'Tidak', pemungut: 'Bukan Pemungut', termin: 30 },
        { nama: 'Supp', peran: 'Pemasok', jenisId: 'TIN', id: '2', pkp: 'Tidak', pemungut: 'Bukan Pemungut', termin: 30 }
      ]
    });
    // Identical Cash Sale (5M), Credit Expense (1M), Cash Asset Purchase (12M, Kelompok 1 = 3M/yr dep), Drawings (500k)
    assert.equal(ctx.postTransaction(c, {
      id: 'cs_s', jenis: 'Penjualan', tgl: '2026-01-10', no: 'S-1', lawan: 'Cust', ppn: 'NONE',
      lines: [{ kat: ctx.catsOf(c, 'Penjualan')[0].kat, barang: '', qty: 1, harga: 5000000, diskon: 0 }],
      bayar: 5000000, rek: '1101-02', status: 'disetujui'
    }).ok, true);
    assert.equal(ctx.postTransaction(c, {
      id: 'cs_e', jenis: 'Biaya', tgl: '2026-01-15', no: 'B-1', lawan: 'Supp', ppn: 'NONE',
      lines: [{ kat: 'Listrik, Air, Telepon & Internet', qty: 1, harga: 1000000, diskon: 0 }],
      bayar: 0, rek: '1101-02', status: 'disetujui'
    }).ok, true);
    assert.equal(ctx.postTransaction(c, {
      id: 'cs_a', jenis: 'Pembelian Aset', tgl: '2026-01-15', no: 'A-1', lawan: 'Supp', ppn: 'NONE',
      lines: [{ kat: 'Kelompok 1 (komputer, laptop, peralatan kantor, motor)', barang: 'Laptop', qty: 1, harga: 12000000, diskon: 0 }],
      bayar: 12000000, rek: '1101-02', status: 'disetujui'
    }).ok, true);
    assert.equal(ctx.postTransaction(c, {
      id: 'cs_p', jenis: 'Pengambilan Pribadi', tgl: '2026-01-20', no: 'P-1', lawan: 'Cust', ppn: 'NONE',
      lines: [{ kat: 'Prive', qty: 1, harga: 500000, diskon: 0 }],
      bayar: 500000, rek: '1101-02', status: 'disetujui'
    }).ok, true);

    const r = assertInvariants(ctx, c, 2026);
    assert.equal(ctx.reconcileAll(c, 2026).allOk, true);
    // All 3 sectors yield identical Pre-Tax Profit = 5,000,000 - 1,000,000 - 3,000,000 = 1,000,000; Cash = 100M + 5M - 12M - 500k = 92.5M
    profits[sec] = r.lr.laba;
    assert.equal(r.lr.laba, 1000000);
    assert.equal(r.cf.kasAkhir, 92500000);
    assert.equal(r.eq.akhir, 100500000);
  }
  assert.deepEqual(profits, { dagang: 1000000, manufaktur: 1000000, jasa: 1000000 });
});

// ===== PHASE 4 TESTS: ACCOUNTING WORKFLOW & UI INTEGRATION =====

test('Phase 4.1 & 4.2: Fixed Asset Acquisition with Residual Value & Useful-Life Revision via UI Actions', () => {
  const { ctx, elements } = loadApp();
  const c = makeFreshCo(ctx, 'p4-fa', 'dagang');
  ctx.S.companies = [c];
  ctx.S.activeId = c.id;
  ctx.S.year = 2026;
  ctx.S.role = 'sup';

  // 1. Navigate via ACT.goAsetBuy(), fill residual & custom useful life (5 yrs = 60 mos), and submit via ACT.saveTrx()
  ctx.ACT.goAsetBuy();
  assert.equal(ctx.S.route, 'lain');
  assert.equal(ctx.S.form.jenis, 'Pembelian Aset');
  const formHtml = ctx.ROUTES.lain.render();
  assert(formHtml.includes('lines.0.residu') && formHtml.includes('lines.0.tahun'), 'Asset form must render residual & useful life inputs');

  Object.assign(ctx.S.form, {
    tgl: '2026-01-10', no: 'AT-UI-1', lawan: 'Pemasok 1', ppn: 'NONE', carabayar: 'tunai', rek: '1101-02',
    lines: [{ kat: 'Kelompok 1 (komputer, laptop, peralatan kantor, motor)', barang: 'Server Kantor', qty: 1, harga: 14000000, diskon: 0, residu: 2000000, tahun: 5 }]
  });
  ctx.ACT.saveTrx('ajukan');
  // 12,000,000 depreciable / 60 mos = 200,000/mo -> 2026 dep = 2,400,000; End 2026 NB = 11,600,000
  const fa26 = ctx.fixedAssetReport(c, 2026);
  assert.equal(fa26.rows.length, 1);
  assert.equal(fa26.rows[0].residu, 2000000);
  assert.equal(fa26.rows[0].tahun, 5);
  assert.equal(fa26.rows[0].akumEnd, 2400000);
  assert.equal(fa26.rows[0].nilaiBuku, 11600000);
  assert.equal(fa26.diffAset, 0);
  assert.equal(fa26.diffAkum, 0);

  // Render aset tab & open asetDetail modal
  ctx.S.tab.lap = 'aset';
  const asetTabHtml = ctx.ROUTES.laporan.render();
  assert(asetTabHtml.includes('Server Kantor') && asetTabHtml.includes('Detail / Revisi'));
  ctx.ACT.asetDetail(fa26.rows[0].id);
  assert(elements.modal.innerHTML.includes('Revisi estimasi masa manfaat'), 'asetDetailModal must render revision form');

  // 2. Revise useful life prospectively effective 2027-01-01 to 24 remaining months via ACT.asetRevise()
  ctx.S.year = 2027;
  elements.revTgl = { value: '2027-01-01' };
  elements.revBulan = { value: '24' };
  elements.revResidu = { value: '2000000' };
  ctx.ACT.asetRevise(fa26.rows[0].id);
  // (11,600,000 - 2,000,000) / 24 = 400,000/mo -> 2027 dep = 4,800,000; End 2027 Akum = 7,200,000, NB = 6,800,000
  const fa27 = ctx.fixedAssetReport(c, 2027);
  assert.equal(fa27.rows[0].akumEnd, 7200000);
  assert.equal(fa27.rows[0].nilaiBuku, 6800000);
  assert.equal(fa27.diffAkum, 0);
});

test('Phase 4.3: Partial & Full Asset Disposal through UI (ACT.asetSell -> saveTrx)', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 'p4-disp', 'dagang');
  ctx.S.companies = [c];
  ctx.S.activeId = c.id;
  ctx.S.year = 2026;
  ctx.S.role = 'sup';

  assert.equal(ctx.postTransaction(c, {
    id: 'fa_buy', jenis: 'Pembelian Aset', tgl: '2026-01-10', no: 'AT-2U', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Kelompok 1 (komputer, laptop, peralatan kantor, motor)', barang: 'Printer', qty: 2, harga: 12000000, diskon: 0 }],
    bayar: 24000000, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // Partial disposal (1 of 2 units) via ACT.asetSell
  ctx.ACT.asetSell('fa_buy:0');
  assert.equal(ctx.S.route, 'lain');
  assert.equal(ctx.S.form.jenis, 'Penjualan Aset');
  assert.equal(ctx.S.form.asetId, 'fa_buy:0');
  Object.assign(ctx.S.form, { tgl: '2026-07-10', no: 'JA-UI-1', lawan: 'Pelanggan 1', ppn: 'NONE', carabayar: 'tunai', rek: '1101-02' });
  ctx.S.form.lines[0].qty = 1;
  ctx.S.form.lines[0].harga = 11500000;
  ctx.ACT.saveTrx('ajukan');

  let fa = ctx.fixedAssetReport(c, 2026);
  assert.equal(fa.rows[0].activeQty, 1);
  assert.equal(fa.diffAset, 0);
  assert.equal(fa.diffAkum, 0);

  // Full disposal of remaining 1 unit via ACT.asetSell
  ctx.ACT.asetSell('fa_buy:0');
  Object.assign(ctx.S.form, { tgl: '2026-10-10', no: 'JA-UI-2', lawan: 'Pelanggan 1', ppn: 'NONE', carabayar: 'tunai', rek: '1101-02' });
  ctx.S.form.lines[0].qty = 1;
  ctx.S.form.lines[0].harga = 9000000;
  ctx.ACT.saveTrx('ajukan');

  fa = ctx.fixedAssetReport(c, 2026);
  assert.equal(fa.rows[0].activeQty, 0);
  assert.equal(fa.diffAset, 0);
  assert.equal(fa.diffAkum, 0);
  assert.equal(ctx.reconcileAll(c, 2026).allOk, true);
});

test('Phase 4.4: Journal Management UI, Reversal Links, Locked-Period & Immutability Guards', () => {
  const { ctx, elements, getToast } = loadApp();
  const c = makeFreshCo(ctx, 'p4-jur', 'dagang');
  ctx.S.companies = [c];
  ctx.S.activeId = c.id;
  ctx.S.year = 2026;
  ctx.S.role = 'sup';

  assert.equal(ctx.postTransaction(c, {
    id: 'j_t1', jenis: 'Biaya', tgl: '2026-03-10', no: 'BY-J1', lawan: 'Pemasok 1', ppn: 'NONE',
    lines: [{ kat: 'Biaya Lainnya', qty: 1, harga: 500000, diskon: 0 }],
    bayar: 500000, rek: '1101-01', status: 'disetujui'
  }).ok, true);

  // Render Journal tab
  ctx.S.tab.lap = 'jur';
  const jurHtml = ctx.ROUTES.laporan.render();
  assert(jurHtml.includes('BY-J1') || jurHtml.includes('Biaya Lainnya'));
  assert(jurHtml.includes('Posted'));

  // Locked month prevents reversal in that locked date
  c.closed['2026-03'] = '2026-04-01';
  ctx.trxDetail('j_t1');
  assert(elements.modal.innerHTML.includes('Periode terkunci'), 'Locked period should block edit/delete');
  elements.revDate = { value: '2026-03-10' };
  ctx.ACT.revTrx('j_t1'); // first click arms confirm2
  ctx.ACT.revTrx('j_t1'); // second click executes -> blocked by LOCKED_PERIOD
  assert(getToast().includes('dikunci'), 'Locked period reversal must be rejected');

  // Reversal in open April 2026 succeeds and links both transactions
  elements.revDate = { value: '2026-04-01' };
  ctx.ACT.revTrx('j_t1'); // confirm2 arm
  ctx.ACT.revTrx('j_t1'); // execute
  const orig = c.trx.find(x => x.id === 'j_t1');
  assert(orig.reversedBy, 'Original transaction must link reversedBy');
  ctx.trxDetail('j_t1');
  assert(elements.modal.innerHTML.includes('Sudah dibalik') && elements.modal.innerHTML.includes('Lihat jurnal pembalik'));
  // Edit/delete blocked on reversed transaction even after unlocking March
  delete c.closed['2026-03'];
  ctx.editTrx('j_t1');
  assert(getToast().includes('dibalik'), 'Reversed transaction cannot be edited');
});

test('Phase 4.5: Partial AR/AP Settlements through UI (ACT.settleInv -> saveTrx) & Invoice History Modal', () => {
  const { ctx, elements } = loadApp();
  const c = makeFreshCo(ctx, 'p4-sub', 'dagang');
  ctx.S.companies = [c];
  ctx.S.activeId = c.id;
  ctx.S.year = 2026;
  ctx.S.role = 'sup';

  assert.equal(ctx.postTransaction(c, {
    id: 'ar_s1', jenis: 'Penjualan', tgl: '2026-05-01', no: 'INV-UI-1', lawan: 'Pelanggan 1', ppn: 'NONE',
    lines: [{ kat: 'Penjualan Domestik', barang: 'Produk A', qty: 10, harga: 200000, diskon: 0 }],
    bayar: 0, rek: '1101-02', status: 'disetujui'
  }).ok, true);

  // Settle partial 750,000 via ACT.settleInv
  ctx.ACT.settleInv('piutang|Pelanggan 1|INV-UI-1');
  assert.equal(ctx.S.route, 'terima');
  assert.equal(ctx.S.form.lawan, 'Pelanggan 1');
  assert.equal(ctx.S.form.refs[0].no, 'INV-UI-1');
  ctx.S.form.no = 'KM-UI-1';
  ctx.S.form.tgl = '2026-05-10';
  ctx.S.form.refs[0].bayar = 750000;
  ctx.ACT.saveTrx('ajukan');

  // Verify AR tab, invDetailModal, and GL reconciliation
  ctx.S.tab.lap = 'ar';
  const arHtml = ctx.ROUTES.laporan.render();
  assert(arHtml.includes('INV-UI-1') && arHtml.includes('1.250.000'));
  ctx.ACT.invDetail('piutang|Pelanggan 1|INV-UI-1');
  assert(elements.modal.innerHTML.includes('KM-UI-1') && elements.modal.innerHTML.includes('Buka transaksi asal'));
  assert.equal(ctx.reconcileAll(c, 2026).allOk, true);
});

test('Phase 4.6 & 4.7: Inventory Adjustment, Stock Opname, Movement History, Negative Stock Block & Manufacturing UI', () => {
  const { ctx, elements, getToast } = loadApp();
  const c = makeFreshCo(ctx, 'p4-inv', 'dagang');
  ctx.S.companies = [c];
  ctx.S.activeId = c.id;
  ctx.S.year = 2026;
  ctx.S.role = 'sup';

  // Adjustment via ACT.goStokAdj -> saveTrx (-4 pcs)
  ctx.ACT.goStokAdj();
  assert.equal(ctx.S.route, 'lain');
  assert.equal(ctx.S.form.jenis, 'Penyesuaian Persediaan');
  ctx.S.form.tgl = '2026-06-01';
  ctx.S.form.lines[0] = { arah: 'kurang', barang: 'Produk A', qty: 4 };
  ctx.ACT.saveTrx('ajukan');

  // Negative stock rejected via UI saveTrx
  ctx.ACT.goStokAdj();
  ctx.S.form.tgl = '2026-06-02';
  ctx.S.form.lines[0] = { arah: 'kurang', barang: 'Produk A', qty: 200 };
  ctx.ACT.saveTrx('ajukan');
  assert(getToast().includes('tidak mencukupi'), 'Negative stock adjustment must be rejected');

  // Stock opname via ACT.opnameSave (94 vs 96 book -> extra 2 shrinkage)
  c.opname[2026] = { tgl: '2026-12-31', rows: { 'Produk A': { fisik: 94 } } };
  ctx.ACT.opnameSave();
  assert.equal(c.opname[2026].disetujui, true);

  // Stok tab renders JP-04 shrinkage & stokDetailModal renders movement history
  ctx.S.tab.lap = 'stok';
  const stokHtml = ctx.ROUTES.laporan.render();
  assert(stokHtml.includes('JP-04') && stokHtml.includes('5399-04'));
  ctx.ACT.stokDetail('Produk A');
  assert(elements.modal.innerHTML.includes('Penyesuaian Persediaan') && elements.modal.innerHTML.includes('Riwayat mutasi'));
  assert.equal(ctx.reconcileAll(c, 2026).allOk, true);

  // Manufacturing UI screens (produksi + hpp tab)
  const mfg = ctx.makeSamples()[1];
  ctx.S.companies = [mfg];
  ctx.S.activeId = mfg.id;
  ctx.S.route = 'produksi';
  ctx.resetForm();
  const prodHtml = ctx.ROUTES.produksi.render();
  assert(prodHtml.includes('Selisih/unit') && prodHtml.includes('HARGA POKOK PRODUKSI'));
  ctx.S.tab.lap = 'hpp';
  const hppHtml = ctx.ROUTES.laporan.render();
  assert(hppHtml.includes('Harga pokok produksi (COGM)') && hppHtml.includes('JP-02'));
});

test('BUGFIX-01: edit transaction lookup, missing jenis, legacy ID, and no duplicate save', () => {
  const { ctx, getToast } = loadApp();
  const c = makeFreshCo(ctx, 'bugfix-edit', 'dagang');
  c.trx = [
    { id: 'trx-valid', jenis: 'Biaya', tgl: '2026-06-10', no: 'BY-1', lawan: 'Pemasok 1', ppn: 'NONE',
      lines: [{ kat: 'Jasa Profesional', qty: 1, harga: 125000 }], rek: '1101-02', status: 'draft', statusBayar: 'Lunas', bayar: 125000 },
    { id: 'trx-no-jenis', tgl: '2026-06-11', no: 'NO-JENIS', lawan: 'Pemasok 1', lines: [], status: 'draft' },
    { _id: 'trx-legacy', jenis: 'Pembelian Barang', tgl: '2026-06-12', no: 'PB-OLD', lawan: 'Pemasok 1', ppn: 'NONE',
      lines: [{ kat: 'Pembelian Barang Dagangan', barang: 'Produk A', qty: 1, harga: 90000 }], rek: '1101-02', status: 'draft', statusBayar: 'Lunas', bayar: 90000 }
  ];
  ctx.S.companies = [c];
  ctx.S.activeId = c.id;
  ctx.S.year = 2026;

  ctx.ACT.editTrx('trx-valid');
  assert.equal(ctx.S.form.jenis, 'Biaya');
  assert.equal(ctx.S.form.no, 'BY-1');
  assert.equal(ctx.S.form.lines[0].harga, 125000);
  ctx.S.form.no = 'BY-1-EDIT';
  ctx.ACT.saveTrx('draft');
  assert.equal(c.trx.filter(t => t.id === 'trx-valid').length, 1);
  assert.equal(c.trx.find(t => t.id === 'trx-valid').no, 'BY-1-EDIT');

  ctx.ACT.editTrx('trx-legacy');
  assert.equal(ctx.S.form.jenis, 'Pembelian Barang');
  assert.equal(ctx.S.form.no, 'PB-OLD');

  ctx.ACT.editTrx('trx-missing');
  assert.match(getToast(), /tidak ditemukan/);

  ctx.ACT.editTrx('trx-no-jenis');
  assert.match(getToast(), /jenis transaksi|Jenis transaksi/i);
});

test('BUGFIX-01: dashboard pajak handles empty and missing tax data', () => {
  const { ctx } = loadApp();
  const c = makeFreshCo(ctx, 'bugfix-tax', 'dagang');
  c.pajak = {};
  c.trx = [];
  ctx.S.companies = [c];
  ctx.S.activeId = c.id;
  ctx.S.year = 2026;

  ctx.go('dpajak');
  const html = ctx.ROUTES.dpajak.render();
  assert.ok(html.includes('Kepatuhan pajak'));
  assert.ok(!html.includes('undefined'));
  assert.ok(!html.includes('Tepat waktu'));
  assert.ok(html.includes('Belum ada transaksi PPN'));
});

test('Phase 4.8: Financial Report Drill-Down Consistency (Neraca / TB -> Buku Besar -> Source Trx)', () => {
  const { ctx, elements } = loadApp();
  const co = ctx.makeSamples()[0];
  ctx.S.companies = [co];
  ctx.S.activeId = co.id;
  ctx.S.year = 2026;
  ctx.S.role = 'sup';

  // Drill down from Balance Sheet account 1101 to Buku Besar
  ctx.S.tab.lap = 'ner';
  const nerHtml = ctx.ROUTES.laporan.render();
  assert(nerHtml.includes('data-act="bbAkun4" data-arg="1101"'), 'Neraca rows must be clickable for GL drill-down');
  ctx.ACT.bbAkun4('1101');
  assert.equal(ctx.S.tab.lap, 'bb');
  assert.equal(ctx.S.params.akun4, '1101');
  const bbHtml = ctx.ROUTES.laporan.render();
  assert(bbHtml.includes('Sub-akun di 1101') && bbHtml.includes('INV-2026-0001') || bbHtml.includes('viewTrx'));

  // Open source transaction from GL entry
  ctx.ACT.viewTrx('t2');
  assert(elements.modal.innerHTML.includes('INV-2026-0001') && elements.modal.innerHTML.includes('Jurnal'));
});
