'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function loadApp(initialLS = {}) {
  const storeLS = { ...initialLS };
  const elements = {};
  const makeEl = id => ({
    id, innerHTML: '', value: '', textContent: '', hidden: false, dataset: {}, style: {},
    classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, contains() { return false; },
    focus() {}, setSelectionRange() {}, remove() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
  });
  ['app', 'side', 'top', 'content', 'toast', 'modal', 'sres', 'calc', 'restoreTxt', 'askQ', 'q'].forEach(id => { elements[id] = makeEl(id); });
  let toastMsg = '';
  let modalHtml = '';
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
  vm.runInContext(`
    const _origModal = modal;
    modal = function(html) { globalThis.__lastModalHtml = html; return _origModal(html); };
    Object.assign(this, { S, R, LS_KEY, ROUTES, ACT, ACTC, LAIN, SECTORS, sidebar, go, trxDetail, resetForm, computeYear, baseCompany, saveLocal, loadLocal });
  `, ctx);
  return {
    ctx,
    elements,
    storeLS,
    getToast: () => toastMsg,
    getModal: () => ctx.__lastModalHtml || ''
  };
}

function makeSectorCo(ctx, sektor) {
  return ctx.baseCompany({
    id: 'co-' + sektor,
    nama: 'PT Uji ' + sektor,
    npwp: '0123456789012345',
    sektor,
    tahunMulai: 2026,
    saldoAwal: { '1101-01': 25000000, '1101-02': 100000000, '3102-01': -125000000 },
    barang: [{ nama: 'Item 1', tipe: 'A', kode: '100100', satuan: 'Pcs', stokAwal: 10, nilaiAwal: 1000000, kelas: sektor === 'manufaktur' ? 'jadi' : undefined }],
    lawan: [],
    param: { posisi: '2026-12-31', masaAwal: 1 }
  });
}

test('Phase 5I (1–4): Scan Nota completely separated from Kotak Verifikasi (Draft & Pengajuan only)', () => {
  const { ctx } = loadApp();
  const c = makeSectorCo(ctx, 'dagang');
  ctx.S.companies = [c];
  ctx.S.activeId = c.id;
  ctx.S.year = 2026;

  // Sidebar has separate scan and verifikasi entries
  const sideHtml = ctx.sidebar();
  assert.ok(sideHtml.includes('data-go="scan"'), 'Sidebar must include standalone Scan nota link');
  assert.ok(sideHtml.includes('data-go="verifikasi"'), 'Sidebar must include Kotak verifikasi link');

  // Tambah data card 2 points to scan, not verifikasi
  const tambahHtml = ctx.ROUTES.tambah.render();
  assert.ok(tambahHtml.includes('data-go="scan"'), 'Tambah data card 2 must navigate to scan');
  assert.ok(!tambahHtml.includes('data-go="verifikasi"'), 'Tambah data Scan card must not navigate to verifikasi');

  // Scan route renders upload, preview, manual fields, honest disabled AI button, and Riwayat hasil scan
  ctx.go('scan');
  const scanHtml = ctx.ROUTES.scan.render();
  assert.ok(scanHtml.includes('id="scanFile"'), 'Scan route must include #scanFile input');
  assert.ok(scanHtml.includes('data-act="scanSave"'), 'Scan route must include scanSave actions');
  assert.ok(scanHtml.includes('Riwayat hasil scan'), 'Scan route must include Riwayat hasil scan');
  assert.ok(scanHtml.includes('disabled'), 'OCR button must be disabled when S.aiReady is falsy');

  // Verifikasi route contains ONLY Draft and Pengajuan tabs and ZERO scan UI
  ctx.S.tab.ver = 'scan'; // even if stale tab value exists
  ctx.go('verifikasi');
  const verDraftHtml = ctx.ROUTES.verifikasi.render();
  assert.ok(verDraftHtml.includes('data-arg="ver:draft"'), 'Verifikasi must have Draft tab');
  assert.ok(verDraftHtml.includes('data-arg="ver:pengajuan"'), 'Verifikasi must have Pengajuan tab');
  assert.ok(!verDraftHtml.includes('ver:scan'), 'Verifikasi must NOT have Scan tab');
  assert.ok(!verDraftHtml.includes('id="scanFile"'), 'Verifikasi must NOT have #scanFile upload');
  assert.ok(!verDraftHtml.includes('scanAI'), 'Verifikasi must NOT have OCR/scanAI button');
  assert.ok(!verDraftHtml.includes('scanSave'), 'Verifikasi must NOT have scanSave button');

  ctx.ACT.tab('ver:pengajuan');
  const verPengHtml = ctx.ROUTES.verifikasi.render();
  assert.ok(verPengHtml.includes('Daftar Pengajuan'), 'Pengajuan tab must render Daftar Pengajuan');
  assert.ok(!verPengHtml.includes('id="scanFile"'), 'Pengajuan tab must NOT contain scan UI');
});

test('Phase 5I (1–9): Complete Scan → Draft / Pengajuan → Kotak Verifikasi → Approval → GL across Dagang, Manufaktur, and Jasa + Reload & Duplicate Prevention', () => {
  for (const sektor of ['dagang', 'manufaktur', 'jasa']) {
    const { ctx, storeLS, getToast, getModal } = loadApp();
    const c = makeSectorCo(ctx, sektor);
    ctx.S.companies = [c];
    ctx.S.activeId = c.id;
    ctx.S.year = 2026;
    ctx.S.role = 'sup'; // Even Supervisor must not auto-post from Scan Nota

    const baseGL = ctx.computeYear(c, 2026);
    const baseEntryCount = baseGL.entries.length;
    const baseKas = baseGL.bal['1101-01'] || 0;

    // 1. Scan Nota -> Simpan Draft (with attached photo data URL)
    ctx.go('scan');
    ctx.ROUTES.scan.render();
    const fakeImg = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    ctx.S.scanImg = fakeImg;
    ctx.S.scanName = `nota-${sektor}-draft.png`;
    ctx.S.form.no = `SCN-D-${sektor.toUpperCase()}`;
    ctx.S.form.lawan = 'Toko Alat Kantor';
    ctx.S.form.lines[0].harga = 350000;
    ctx.S.form.memo = `Beli ATK ${sektor}`;

    ctx.ACT.scanSave('draft');

    assert.equal(c.trx.length, 1, `[${sektor}] Draft scan must create 1 transaction`);
    const tDraft = c.trx[0];
    assert.equal(tDraft.status, 'draft', `[${sektor}] Saved scan draft must have status 'draft'`);
    assert.ok(tDraft.scanId, `[${sektor}] Transaction must link to scanId`);
    assert.equal(c.scans.length, 1, `[${sektor}] Scan history must record the scan`);
    assert.equal(c.scans[0].img, fakeImg, `[${sektor}] Scan image data URL must be stored`);
    assert.equal(ctx.S.route, 'verifikasi', `[${sektor}] After scanSave, user navigates to Kotak Verifikasi`);
    assert.equal(ctx.S.tab.ver, 'draft', `[${sektor}] Draft save opens Draft tab in Kotak Verifikasi`);

    // 3. Draft appears ONLY in Draft tab, NOT in Pengajuan tab
    ctx.S.tab.ver = 'draft';
    const draftTabHtml = ctx.ROUTES.verifikasi.render();
    assert.ok(draftTabHtml.includes(tDraft.no), `[${sektor}] Draft must appear in Draft tab`);
    ctx.S.tab.ver = 'pengajuan';
    const pengTabEmptyHtml = ctx.ROUTES.verifikasi.render();
    assert.ok(!pengTabEmptyHtml.includes(tDraft.no), `[${sektor}] Draft must NOT appear in Pengajuan tab`);

    // 6. Draft does NOT enter GL
    const afterDraftGL = ctx.computeYear(c, 2026);
    assert.equal(afterDraftGL.entries.length, baseEntryCount, `[${sektor}] Draft must NOT enter GL`);
    assert.equal(afterDraftGL.bal['1101-01'], baseKas, `[${sektor}] Draft must NOT change cash balance`);

    // 8a. Duplicate prevention: attempting to save same nota again as new scan is blocked
    ctx.go('scan');
    ctx.ROUTES.scan.render();
    ctx.S.form.no = `SCN-D-${sektor.toUpperCase()}`;
    ctx.S.form.lawan = 'Toko Alat Kantor';
    ctx.S.form.lines[0].harga = 350000;
    ctx.ACT.scanSave('draft');
    assert.equal(c.trx.length, 1, `[${sektor}] Duplicate scan save must be blocked`);
    assert.ok(getToast().toLowerCase().includes('duplikat'), `[${sektor}] Duplicate toast must inform user`);

    // 8b. Re-editing existing draft scan via scanEdit updates in place without creating duplicate
    const scanId = c.scans[0].id;
    ctx.ACT.scanEdit(scanId);
    assert.equal(ctx.S.route, 'scan');
    assert.equal(ctx.S.scanImg, fakeImg, `[${sektor}] scanEdit must restore original image`);
    ctx.S.form.lines[0].harga = 400000;
    ctx.ACT.scanSave('diajukan');
    assert.equal(c.trx.length, 1, `[${sektor}] scanEdit re-save must update existing transaction without duplicating`);
    assert.equal(c.scans.length, 1, `[${sektor}] scanEdit re-save must update existing scan record without duplicating`);
    assert.equal(c.trx[0].status, 'diajukan', `[${sektor}] Updated scan must now have status 'diajukan'`);
    assert.equal(c.trx[0].lines[0].harga, 400000);

    // 2. Scan Nota -> Ajukan (brand new second scan)
    ctx.go('scan');
    ctx.ROUTES.scan.render();
    ctx.S.scanImg = fakeImg;
    ctx.S.scanName = `nota-${sektor}-ajuan.png`;
    ctx.S.form.no = `SCN-A-${sektor.toUpperCase()}`;
    ctx.S.form.lawan = 'CV Service Cepat';
    ctx.S.form.lines[0].harga = 250000;
    ctx.ACT.scanSave('diajukan');
    assert.equal(c.trx.length, 2, `[${sektor}] Second distinct scan creates 2nd transaction`);
    const tAjuan = c.trx.find(x => x.no === `SCN-A-${sektor.toUpperCase()}`);
    assert.equal(tAjuan.status, 'diajukan', `[${sektor}] Scan Ajukan must never auto-post even for Supervisor`);

    // 4. Pengajuan appears ONLY in Pengajuan tab, NOT in Draft tab
    ctx.S.tab.ver = 'draft';
    const draftTabAfter = ctx.ROUTES.verifikasi.render();
    assert.ok(!draftTabAfter.includes(tAjuan.no), `[${sektor}] Pengajuan must NOT appear in Draft tab`);
    ctx.S.tab.ver = 'pengajuan';
    const pengTabAfter = ctx.ROUTES.verifikasi.render();
    assert.ok(pengTabAfter.includes(tAjuan.no), `[${sektor}] Pengajuan must appear in Pengajuan tab`);

    // 6. Unapproved Pengajuan does NOT enter GL
    const beforeApproveGL = ctx.computeYear(c, 2026);
    assert.equal(beforeApproveGL.entries.length, baseEntryCount, `[${sektor}] Unapproved Pengajuan must NOT enter GL`);
    assert.equal(beforeApproveGL.bal['1101-01'], baseKas, `[${sektor}] Unapproved Pengajuan must NOT change cash balance`);

    // 7. Simulated browser reload: persist to localStorage and boot fresh VM instance
    const reloaded = loadApp(storeLS);
    const cReload = reloaded.ctx.S.companies.find(x => x.id === c.id);
    assert.ok(cReload, `[${sektor}] Company must persist across reload`);
    assert.equal(cReload.scans.length, 2, `[${sektor}] Scan history must persist across reload`);
    const tAjuanReload = cReload.trx.find(x => x.no === `SCN-A-${sektor.toUpperCase()}`);
    assert.ok(tAjuanReload.scanId, `[${sektor}] scanId link must persist across reload`);

    // Verify trxDetail modal displays linked photo document after reload
    reloaded.ctx.trxDetail(tAjuanReload.id);
    const modalHtml = reloaded.getModal();
    assert.ok(modalHtml.includes('Dokumen asli'), `[${sektor}] trxDetail must show Dokumen asli section after reload`);
    assert.ok(modalHtml.includes(`nota-${sektor}-ajuan.png`), `[${sektor}] trxDetail must show scan file name after reload`);
    assert.ok(modalHtml.includes(fakeImg), `[${sektor}] trxDetail must render linked photo image after reload`);

    // 5. Approve Pengajuan -> posts to GL
    reloaded.ctx.ACT.approve(tAjuanReload.id);
    const tApproved = cReload.trx.find(x => x.id === tAjuanReload.id);
    assert.equal(tApproved.status, 'disetujui', `[${sektor}] Approved transaction must become disetujui`);
    const afterApproveGL = reloaded.ctx.computeYear(cReload, 2026);
    assert.equal(afterApproveGL.entries.length, baseEntryCount + 2, `[${sektor}] Approved scan must post 2 GL journal lines (debit expense, credit cash)`);
    assert.equal(afterApproveGL.bal['1101-01'], baseKas - 250000, `[${sektor}] Cash balance must decrease by 250,000 after approval`);
    assert.equal(afterApproveGL.ner.selisih, 0, `[${sektor}] Neraca must remain balanced after approval`);

    // 5b. Test submitDraft (Draft -> Pengajuan) via ACT.submitDraft
    reloaded.ctx.go('scan');
    reloaded.ctx.ROUTES.scan.render();
    reloaded.ctx.S.scanImg = fakeImg;
    reloaded.ctx.S.scanName = `nota-${sektor}-sub.png`;
    reloaded.ctx.S.form.no = `SCN-SUB-${sektor.toUpperCase()}`;
    reloaded.ctx.S.form.lawan = 'CV Maju Bersama';
    reloaded.ctx.S.form.lines[0].harga = 150000;
    reloaded.ctx.ACT.scanSave('draft');
    const tSubDraft = cReload.trx.find(x => x.no === `SCN-SUB-${sektor.toUpperCase()}`);
    assert.equal(tSubDraft.status, 'draft');
    reloaded.ctx.ACT.submitDraft(tSubDraft.id);
    const tSubPeng = cReload.trx.find(x => x.id === tSubDraft.id);
    assert.equal(tSubPeng.status, 'diajukan', `[${sektor}] submitDraft must transition draft -> diajukan`);
    assert.equal(reloaded.ctx.S.tab.ver, 'pengajuan', `[${sektor}] submitDraft must switch Kotak Verifikasi to Pengajuan tab`);
    const afterSubGL = reloaded.ctx.computeYear(cReload, 2026);
    assert.equal(afterSubGL.entries.length, baseEntryCount + 2, `[${sektor}] submitDraft must NOT post to GL before approval`);

    // Scan history on scan route shows live statuses (Pengajuan & Disetujui)
    reloaded.ctx.go('scan');
    const scanHistHtml = reloaded.ctx.ROUTES.scan.render();
    assert.ok(scanHistHtml.includes('Disetujui'), `[${sektor}] Scan history must reflect Disetujui status`);
    assert.ok(scanHistHtml.includes('Pengajuan'), `[${sektor}] Scan history must reflect Pengajuan status`);
  }
});

test('Phase 5I: All routes render cleanly without errors, NaN, or Infinity across all 3 sectors', () => {
  const { ctx } = loadApp();
  for (const c of [...ctx.S.companies, ...ctx.makeSamples()]) {
    ctx.S.activeId = c.id;
    ctx.S.year = +c.tahunMulai || 2026;
    for (const rId of Object.keys(ctx.ROUTES)) {
      ctx.resetForm();
      ctx.S.route = rId;
      ctx.S.params = {};
      const html = ctx.ROUTES[rId].render();
      assert.equal(typeof html, 'string', `Route ${rId} (${c.sektor}) must return string HTML`);
      assert.ok(!/\bNaN\b/.test(html), `Route ${rId} (${c.sektor}) must not render NaN`);
      assert.ok(!/\bInfinity\b/.test(html), `Route ${rId} (${c.sektor}) must not render Infinity`);
    }
  }
});
