'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function loadProductionApp(initialLS = {}) {
  const storeLS = { ...initialLS };
  const elements = {};
  const makeEl = id => ({
    id, innerHTML: '', value: '', textContent: '', hidden: false, dataset: {}, style: {},
    classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } }, setAttribute() {}, contains() { return false; },
    focus() {}, setSelectionRange() {}, remove() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
  });
  ['app', 'side', 'top', 'content', 'toast', 'modal', 'sres', 'calc', 'restoreTxt', 'askQ', 'q', 'bn', 'scrim'].forEach(id => { elements[id] = makeEl(id); });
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
      title: '', documentElement: { dataset: {} }, body: { appendChild(el) { if (el && el.id) elements[el.id] = el; } }, activeElement: null,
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
  // Load ONLY production scripts (NO sample.js)
  for (const f of ['data.js', 'tax.js', 'engine.js', 'app.js', 'akun.js', 'pajak.js', 'main.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  vm.runInContext(`
    Object.assign(this, { S, LS_KEY, ROUTES, ACT, baseCompany, catsOf, computeYear, saveLocal, loadLocal, resetForm, go });
  `, ctx);
  return { ctx, elements, storeLS, getToast: () => toastMsg };
}

test('Phase 5I: Production app starts with zero dummy data and no sample.js', () => {
  const { ctx, storeLS } = loadProductionApp();
  assert.equal(typeof ctx.makeSamples, 'undefined', 'makeSamples must not exist in production runtime');
  assert.equal(ctx.S.companies.length, 1, 'Starts with a single clean operational company');
  const c = ctx.S.companies[0];
  assert.equal(c.nama, 'Perusahaan Saya');
  assert.equal(c.trx.length, 0, 'No dummy transactions on empty startup');
  assert.equal(Object.keys(c.saldoAwal || {}).length, 0, 'No dummy opening balances on empty startup');
  assert.equal((c.barang || []).length, 0, 'No dummy inventory items on empty startup');
  assert.equal((c.audit || []).length, 0, 'No dummy audit logs on empty startup');
  assert.equal(storeLS[ctx.LS_KEY], undefined, 'Empty startup must not prematurely pollute localStorage');
});

test('Phase 5I: Empty states across all 3 sectors (dagang, manufaktur, jasa) & real data roundtrip persistence', () => {
  const FORBIDDEN = ['Toko Sinar Jaya', 'PT Contoh Pangan', 'PT Contoh Jasa', 'Toko Listrik Terang', '3381', 'NOTA_CONTOH'];

  for (const sektor of ['dagang', 'manufaktur', 'jasa']) {
    const { ctx, storeLS } = loadProductionApp();
    const c = ctx.S.companies[0];
    c.sektor = sektor;
    c.nama = 'PT Nyata ' + sektor;
    c.tahunMulai = 2026;
    ctx.S.year = 2026;
    ctx.S.role = 'sup';

    // 1. Verify empty states across scoped screens
    for (const rId of ['beranda', 'daftar', 'opname', 'tutup', 'scan', 'bank', 'uploadgl', 'dpajak', 'faktur', 'bayar', 'audit', 'data']) {
      ctx.resetForm();
      ctx.S.route = rId;
      const html = ctx.ROUTES[rId].render();
      assert.ok(!/\bNaN\b|\bInfinity\b/.test(html), `[${sektor}] ${rId} must not contain NaN/Infinity`);
      for (const bad of FORBIDDEN) {
        assert.ok(!html.includes(bad), `[${sektor}] ${rId} must not contain dummy string "${bad}"`);
      }
    }
    assert.ok(ctx.ROUTES.daftar.render().includes('Belum ada transaksi.'));
    assert.ok(ctx.ROUTES.opname.render().includes('Belum ada data persediaan.'));
    assert.ok(ctx.ROUTES.tutup.render().includes('Belum ada aktivitas tutup buku'));
    assert.ok(ctx.ROUTES.scan.render().includes('Belum ada foto nota yang diunggah'));
    assert.ok(!ctx.ROUTES.data.render().includes('resetSample'));

    for (const tab of ['lr', 'ner', 'cf', 'eq', 'hpp', 'tb', 'jur', 'bb', 'ar', 'ap', 'stok', 'aging', 'aset', 'review']) {
      ctx.S.tab.lap = tab;
      const html = ctx.ROUTES.laporan.render();
      assert.ok(!/\bNaN\b|\bInfinity\b/.test(html), `[${sektor}] laporan:${tab} must not contain NaN/Infinity`);
      for (const bad of FORBIDDEN) {
        assert.ok(!html.includes(bad), `[${sektor}] laporan:${tab} must not contain dummy string "${bad}"`);
      }
    }

    // 2. Add operational master data & real transactions via UI actions
    c.saldoAwal = { '1101-01': 50000000, '1101-02': 100000000, '3102-01': -150000000 };
    c.barang = [{ nama: 'Barang Nyata', tipe: 'A', kode: '100100', satuan: 'Pcs', stokAwal: 10, nilaiAwal: 1000000, kelas: sektor === 'manufaktur' ? 'jadi' : undefined }];
    if (sektor === 'manufaktur') c.saldoAwal['1404-01'] = 1000000; else c.saldoAwal['1401-01'] = 1000000;
    c.saldoAwal['3102-01'] = -151000000;
    c.lawan.push({ nama: 'Pelanggan Nyata', peran: 'Pelanggan', jenisId: 'TIN', id: '0123456789012345', pkp: 'Ya', pemungut: 'Bukan Pemungut', termin: 30 });

    ctx.go('jual');
    ctx.S.form.tgl = '2026-06-15';
    ctx.S.form.no = 'INV-REAL-01';
    ctx.S.form.lawan = 'Pelanggan Nyata';
    ctx.S.form.ppn = 'NONE';
    ctx.S.form.statusBayar = 'Lunas';
    ctx.S.form.bayar = 1000000;
    ctx.S.form.memo = 'Penjualan nyata';
    ctx.S.form.rek = '1101-02';
    ctx.S.form.lines = [{ kat: ctx.catsOf(c, 'Penjualan')[0].kat, barang: 'Barang Nyata', qty: 2, harga: 500000, diskon: 0 }];
    ctx.ACT.saveTrx('ajukan');

    assert.equal(c.trx.length, 1, `[${sektor}] Real sale saved`);
    const yr = ctx.computeYear(c, 2026);
    assert.equal(yr.lr.penjualanBersih, 1000000, `[${sektor}] Laba rugi reflects real sale`);
    assert.equal(yr.ner.selisih, 0, `[${sektor}] Balance sheet remains balanced`);
    assert.ok(ctx.ROUTES.daftar.render().includes('INV-REAL-01'));
    ctx.S.tab.lap = 'lr';
    assert.ok(ctx.ROUTES.laporan.render().includes('1.000.000'));
    ctx.S.tab.lap = 'jur';
    const jurHtml = ctx.ROUTES.laporan.render();
    assert.ok(jurHtml.includes('Posted') && jurHtml.includes('1.000.000'));

    // 3. Reload VM from persisted localStorage and verify consistency & zero dummy leakage
    const rawLS = storeLS[ctx.LS_KEY];
    assert.ok(rawLS, `[${sektor}] localStorage persisted`);
    for (const bad of FORBIDDEN) {
      assert.ok(!rawLS.includes(bad), `[${sektor}] localStorage must not contain "${bad}"`);
    }
    const reloaded = loadProductionApp(storeLS);
    const cRel = reloaded.ctx.S.companies[0];
    assert.equal(cRel.trx.length, 1);
    assert.equal(cRel.trx[0].no, 'INV-REAL-01');
    assert.equal(reloaded.ctx.computeYear(cRel, 2026).lr.penjualanBersih, 1000000);
  }
});

test('Phase 5I: Existing user localStorage data is preserved untouched on startup', () => {
  const existing = {
    activeId: 'user-co-1',
    role: 'sup',
    year: 2026,
    touched: true,
    companies: [{
      id: 'user-co-1', nama: 'CV Abadi Milik Pengguna', npwp: '9988776655443322', sektor: 'dagang', tahunMulai: 2026,
      saldoAwal: { '1101-01': 25000000, '3102-01': -25000000 },
      barang: [], lawan: [], trx: [{ id: 'u1', jenis: 'Biaya', tgl: '2026-03-10', no: 'BY-USR-1', lawan: 'PLN', ppn: 'NONE', lines: [{ kat: 'Listrik, Air, Telepon & Internet', qty: 1, harga: 500000 }], bayar: 500000, rek: '1101-01', status: 'disetujui' }],
      pajak: { nsfp: {}, fm: {}, bupot: {}, bpmp: {}, lapor: {}, kk: {}, sp2dk: {}, paraf: {}, koreksi: [] },
      param: { posisi: '', masaAwal: 1 }, audit: []
    }]
  };
  const { ctx } = loadProductionApp({ 'pembukuan-pajak-sim-v1': JSON.stringify(existing) });
  assert.equal(ctx.S.companies.length, 1);
  assert.equal(ctx.S.companies[0].nama, 'CV Abadi Milik Pengguna');
  assert.equal(ctx.S.companies[0].trx[0].no, 'BY-USR-1');
  assert.equal(ctx.S.companies[0].saldoAwal['1101-01'], 25000000);
});
