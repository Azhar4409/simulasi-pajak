'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');

const ROOT = path.resolve(__dirname, '..');
const AIMod = require(path.join(ROOT, 'ai.js'));
const { createAppServer } = require(path.join(ROOT, 'server.js'));

function buildXlsxBuffer(sheets) {
  const xmlEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const colLetters = idx => {
    let s = '', n = idx + 1;
    while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
    return s;
  };
  const sst = [], sstMap = new Map();
  const intern = s => { const k = String(s); if (!sstMap.has(k)) { sstMap.set(k, sst.length); sst.push(k); } return sstMap.get(k); };
  const sheetEntries = [], wbSheets = [], rels = [];
  sheets.forEach((sh, i) => {
    const idx = i + 1;
    const rowsXml = sh.rows.map((row, rIdx) => {
      const cells = (row || []).map((val, cIdx) => {
        if (val === undefined || val === null || val === '') return '';
        const ref = colLetters(cIdx) + (rIdx + 1);
        if (typeof val === 'number' && isFinite(val)) return `<c r="${ref}"><v>${val}</v></c>`;
        return `<c r="${ref}" t="s"><v>${intern(val)}</v></c>`;
      }).filter(Boolean).join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    }).join('');
    sheetEntries.push([`xl/worksheets/sheet${idx}.xml`, `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml}</sheetData></worksheet>`]);
    wbSheets.push(`<sheet name="${xmlEsc(sh.name)}" sheetId="${idx}" r:id="rId${idx}"/>`);
    rels.push(`<Relationship Id="rId${idx}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx}.xml"/>`);
  });
  const entries = [
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${wbSheets.join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`],
    ['xl/sharedStrings.xml', `<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sst.length}" uniqueCount="${sst.length}">${sst.map(s => `<si><t>${xmlEsc(s)}</t></si>`).join('')}</sst>`],
    ...sheetEntries
  ];
  const localParts = [], cdParts = [];
  let offset = 0;
  for (const [name, content] of entries) {
    const raw = Buffer.from(content, 'utf8'), nameBuf = Buffer.from(name, 'utf8'), data = zlib.deflateRawSync(raw);
    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0); lfh.writeUInt16LE(20, 4); lfh.writeUInt16LE(8, 8);
    lfh.writeUInt32LE(data.length, 18); lfh.writeUInt32LE(raw.length, 22); lfh.writeUInt16LE(nameBuf.length, 26);
    localParts.push(lfh, nameBuf, data);
    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0); cdh.writeUInt16LE(20, 4); cdh.writeUInt16LE(20, 6); cdh.writeUInt16LE(8, 10);
    cdh.writeUInt32LE(data.length, 20); cdh.writeUInt32LE(raw.length, 24); cdh.writeUInt16LE(nameBuf.length, 28); cdh.writeUInt32LE(offset, 42);
    cdParts.push(cdh, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12); eocd.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...localParts, cdBuf, eocd])).buffer;
}

function loadAppWithBankAI(initialLS = {}, mockFetch) {
  const storeLS = { ...initialLS };
  const elements = {};
  const makeEl = id => ({
    id, innerHTML: '', value: '', textContent: '', hidden: false, dataset: {}, style: {}, checked: false,
    classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
    setAttribute() {}, contains() { return false; }, focus() {}, setSelectionRange() {}, remove() {},
    addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
  });
  ['app', 'side', 'top', 'content', 'toast', 'modal', 'sres', 'calc', 'restoreTxt', 'askQ', 'q', 'bn', 'scrim'].forEach(id => {
    elements[id] = makeEl(id);
  });
  let toastMsg = '';
  const ctx = {
    console, Math, Date, Map, Set, Array, Object, String, Number, Boolean, RegExp, JSON, Error, Promise,
    Uint8Array, Int32Array, DataView, ArrayBuffer,
    setTimeout, clearTimeout,
    crypto: globalThis.crypto,
    atob: b64 => Buffer.from(b64, 'base64').toString('binary'),
    fetch: mockFetch || (async () => ({ ok: false, status: 404, text: async () => '{}' })),
    CSS: { escape: s => String(s) },
    localStorage: {
      getItem: k => (k in storeLS ? storeLS[k] : null),
      setItem: (k, v) => { storeLS[k] = String(v); },
      removeItem: k => { delete storeLS[k]; }
    },
    navigator: { clipboard: { writeText: async () => {} } },
    location: { hash: '#bank', protocol: 'http:', origin: 'http://127.0.0.1:3000' },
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
      querySelector: s => (s && s[0] === '#' ? (elements[s.slice(1)] || (elements[s.slice(1)] = makeEl(s.slice(1)))) : s === '.side' ? elements.side : null),
      querySelectorAll: () => [],
      createElement: tag => makeEl(tag),
      addEventListener: () => {}
    }
  };
  ctx.window = ctx;
  ctx.window.addEventListener = () => {};
  ctx.window.scrollTo = () => {};
  vm.createContext(ctx);
  for (const f of ['data.js', 'tax.js', 'engine.js', 'excel.js', 'ai.js', 'app.js', 'akun.js', 'pajak.js', 'main.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  vm.runInContext('Object.assign(this, { S, ACT, ACTC, AIMod, co, computeYear, loadBankExcelBuffer, getBankCoaCatalog, onField });', ctx);
  return { ctx, storeLS, elements, getToast: () => toastMsg };
}

const HEADERS = ['No', 'Sumber', 'Bulan', 'Keterangan', 'Masuk', 'Keluar', 'Kurs', 'Nilai', 'Akun LK', 'Rincian Akun'];

test('1–8. Classification & accounting integrity guards: customer receipt, supplier payment, opex, transfer guard, capital/loan, bank fee, ambiguous, invalid COA', () => {
  const { ctx } = loadAppWithBankAI();
  const coa = ctx.getBankCoaCatalog(ctx.co());
  const coaMap = {};
  for (const a of coa) coaMap[a.code.toLowerCase()] = a;

  const fixture = [
    // 1. Penerimaan pelanggan
    {
      row: { row_id: 'r-1', keterangan: 'TRF MASUK PT MAJU JAYA INV 001', masuk: 15000000, keluar: 0 },
      raw: { row_id: 'r-1', normalized_description: 'Pembayaran penjualan dari PT Maju Jaya (INV 001)', transaction_type: 'Penerimaan pelanggan', recommended_account_code: '4002-01', counterparty: 'PT Maju Jaya', confidence: 0.94, reason: 'Uang masuk sesuai invoice penjualan', needs_review: false, warnings: [] },
      expectCode: '4002-01', expectReview: false
    },
    // 2. Pembayaran supplier
    {
      row: { row_id: 'r-2', keterangan: 'BYR SUPPLIER CV SUMBER BARANG', masuk: 0, keluar: 8500000 },
      raw: { row_id: 'r-2', normalized_description: 'Pembayaran ke supplier CV Sumber Barang', transaction_type: 'Pembayaran supplier', recommended_account_code: '2102-01', counterparty: 'CV Sumber Barang', confidence: 0.91, reason: 'Pembayaran utang pemasok', needs_review: false, warnings: [] },
      expectCode: '2102-01', expectReview: false
    },
    // 3. Beban operasional
    {
      row: { row_id: 'r-3', keterangan: 'PLN TAGIHAN LISTRIK KANTOR', masuk: 0, keluar: 1200000 },
      raw: { row_id: 'r-3', normalized_description: 'Tagihan listrik kantor PLN', transaction_type: 'Beban operasional', recommended_account_code: '5322-01', counterparty: 'PLN', confidence: 0.96, reason: 'Beban listrik operasional', needs_review: false, warnings: [] },
      expectCode: '5322-01', expectReview: false
    },
    // 4a. Transfer antar rekening valid (1101-*)
    {
      row: { row_id: 'r-4a', keterangan: 'PINDAH DANA KE MANDIRI', masuk: 0, keluar: 5000000 },
      raw: { row_id: 'r-4a', normalized_description: 'Transfer antar rekening ke Bank Mandiri', transaction_type: 'Transfer antar rekening', recommended_account_code: '1101-03', counterparty: null, confidence: 0.93, reason: 'Pemindahan dana internal', needs_review: false, warnings: [] },
      expectCode: '1101-03', expectReview: false
    },
    // 4b. Transfer antar rekening mistakenly assigned to expense 5322-05 -> MUST be blocked
    {
      row: { row_id: 'r-4b', keterangan: 'TRANSFER ANTAR REKENING', masuk: 0, keluar: 5000000 },
      raw: { row_id: 'r-4b', normalized_description: 'Transfer antar rekening', transaction_type: 'Transfer antar rekening', recommended_account_code: '5322-05', counterparty: null, confidence: 0.88, reason: 'Salah klasifikasi', needs_review: false, warnings: [] },
      expectCode: null, expectReview: true
    },
    // 5a. Setoran modal
    {
      row: { row_id: 'r-5a', keterangan: 'SETORAN MODAL PEMILIK', masuk: 50000000, keluar: 0 },
      raw: { row_id: 'r-5a', normalized_description: 'Setoran modal disetor pemilik', transaction_type: 'Setoran modal', recommended_account_code: '3102-01', counterparty: null, confidence: 0.95, reason: 'Penambahan modal disetor', needs_review: false, warnings: [] },
      expectCode: '3102-01', expectReview: false
    },
    // 5b. Pinjaman
    {
      row: { row_id: 'r-5b', keterangan: 'PENCAIRAN KREDIT KUR BANK', masuk: 25000000, keluar: 0 },
      raw: { row_id: 'r-5b', normalized_description: 'Pencairan pinjaman bank KUR', transaction_type: 'Pinjaman', recommended_account_code: '2301-01', counterparty: null, confidence: 0.90, reason: 'Penerimaan pinjaman jangka panjang', needs_review: false, warnings: [] },
      expectCode: '2301-01', expectReview: false
    },
    // 5c. Normal balance / direction mismatch: KELUAR labeled Setoran modal -> MUST be blocked
    {
      row: { row_id: 'r-5c', keterangan: 'TARIK DANA ANEH', masuk: 0, keluar: 1000000 },
      raw: { row_id: 'r-5c', normalized_description: 'Penarikan dana', transaction_type: 'Setoran modal', recommended_account_code: '3102-01', counterparty: null, confidence: 0.9, reason: 'Salah arah', needs_review: false, warnings: [] },
      expectCode: null, expectReview: true
    },
    // 6. Biaya administrasi bank
    {
      row: { row_id: 'r-6', keterangan: 'BIAYA ADM BULANAN BANK', masuk: 0, keluar: 25000 },
      raw: { row_id: 'r-6', normalized_description: 'Biaya administrasi bulanan bank', transaction_type: 'Biaya administrasi bank', recommended_account_code: '5322-05', counterparty: null, confidence: 0.98, reason: 'Biaya admin bank', needs_review: false, warnings: [] },
      expectCode: '5322-05', expectReview: false
    },
    // 7. Transaksi ambigu -> low confidence / unknown forces needs_review
    {
      row: { row_id: 'r-7', keterangan: 'TXN 9981203 MISC', masuk: 0, keluar: 300000 },
      raw: { row_id: 'r-7', normalized_description: 'Transaksi tidak dikenal 9981203', transaction_type: 'Transaksi lain atau tidak diketahui', recommended_account_code: null, counterparty: null, confidence: 0.35, reason: 'Deskripsi ambigu', needs_review: false, warnings: [] },
      expectCode: null, expectReview: true
    },
    // 8. Non-existent COA code 9999-99 -> MUST be rejected to null + needs_review: true
    {
      row: { row_id: 'r-8', keterangan: 'PEMBAYARAN LAIN', masuk: 0, keluar: 100000 },
      raw: { row_id: 'r-8', normalized_description: 'Pembayaran lain', transaction_type: 'Beban operasional', recommended_account_code: '9999-99', counterparty: null, confidence: 0.85, reason: 'Kode palsu', needs_review: false, warnings: [] },
      expectCode: null, expectReview: true
    }
  ];

  let exactMatches = 0;
  for (const tc of fixture) {
    const res = AIMod.normalizeBankAnalysisItem(tc.raw, tc.row, coaMap);
    assert.equal(res.recommended_account_code, tc.expectCode, `Case ${tc.row.row_id} account mismatch`);
    assert.equal(res.needs_review, tc.expectReview, `Case ${tc.row.row_id} needs_review mismatch`);
    assert.ok(res.confidence >= 0 && res.confidence <= 1);
    if (res.recommended_account_code === tc.expectCode && res.needs_review === tc.expectReview) exactMatches += 1;
  }
  assert.equal(exactMatches, fixture.length);
});

test('9–12. Malformed AI output, timeout (504), 503, OpenRouter fallback, and multi-batch processing via /api/ai/analyze-bank', async () => {
  const logs = [];
  let mode = 'batch_ok';
  let gemCalls = 0;
  let orCalls = 0;
  const SECRET = 'AIzaSyBankSecretTest987654';

  const server = createAppServer({
    rootDir: ROOT,
    env: { GEMINI_API_KEY: SECRET, OPENROUTER_API_KEY: 'sk-or-v1-BankOrSecret987654' },
    providerTimeoutMs: 60,
    bankDeadlineMs: 400,
    retryOpts: { baseDelayMs: 1, maxAttempts: 2 },
    rateLimit: { max: 50, windowMs: 60000 },
    logFn: l => logs.push(l),
    fetchImpl: async (url, init) => {
      const isGem = url.includes('generativelanguage.googleapis.com');
      if (isGem) gemCalls += 1; else orCalls += 1;

      if (mode === 'timeout') {
        return new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => {
            const e = new Error('Aborted');
            e.name = 'AbortError';
            reject(e);
          }, { once: true });
        });
      }
      if (mode === '503') {
        return { ok: false, status: 503, text: async () => `Upstream 503 with ${SECRET}` };
      }
      if (mode === 'fallback' && isGem) {
        return { ok: false, status: 503, text: async () => 'Gemini down' };
      }
      if (mode === 'malformed_gem_ok_or' && isGem) {
        return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'NOT JSON AT ALL' }] } }] }) };
      }

      const body = JSON.parse(init.body || '{}');
      const userText = isGem ? body.contents[0].parts[0].text : body.messages[1].content;
      const batchRows = JSON.parse(userText.split('\n')[1]);
      const items = batchRows.map(r => ({
        row_id: r.row_id,
        normalized_description: r.keterangan.toLowerCase(),
        transaction_type: r.arah === 'MASUK' ? 'Penerimaan pelanggan' : 'Biaya administrasi bank',
        recommended_account_code: r.arah === 'MASUK' ? '4002-01' : '5322-05',
        recommended_account_name: r.arah === 'MASUK' ? 'Penjualan Domestik' : 'Administrasi Bank',
        counterparty: null,
        confidence: 0.9,
        reason: 'Batch test',
        needs_review: false,
        warnings: []
      }));
      const jsonStr = JSON.stringify({ items });
      return isGem
        ? { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: jsonStr }] } }] }) }
        : { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: jsonStr } }] }) };
    }
  });

  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const { ctx } = loadAppWithBankAI();
  const coa = ctx.getBankCoaCatalog(ctx.co());
  const rows7 = Array.from({ length: 7 }, (_, i) => ({
    row_id: `r-${i + 1}`,
    no: String(i + 1),
    bulan: '2026-01',
    keterangan: i % 2 === 0 ? 'BIAYA ADM BANK' : 'TRF MASUK PELANGGAN',
    masuk: i % 2 === 0 ? 0 : 100000,
    keluar: i % 2 === 0 ? 15000 : 0,
    kurs: 1
  }));

  try {
    // 12. Batch processing: 7 rows with batchSize: 3 => 3 batches
    const rBatch = await fetch(`${baseUrl}/api/ai/analyze-bank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: rows7, coa, sektor: 'dagang', pkp: true, provider: 'gemini', batchSize: 3 })
    });
    assert.equal(rBatch.status, 200);
    const jBatch = await rBatch.json();
    assert.equal(jBatch.ok, true);
    assert.equal(jBatch.data.batches, 3);
    assert.equal(jBatch.data.items.length, 7);
    assert.equal(gemCalls, 3);
    assert.ok(jBatch.data.items[0].warnings.some(w => /berulang/i.test(w)));

    // 11. Fallback provider: Gemini 503 -> OpenRouter succeeds
    mode = 'fallback';
    const rFb = await fetch(`${baseUrl}/api/ai/analyze-bank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: rows7.slice(0, 2), coa, sektor: 'dagang', provider: 'gemini' })
    });
    assert.equal(rFb.status, 200);
    const jFb = await rFb.json();
    assert.equal(jFb.data.usedProvider, 'openrouter');
    assert.equal(jFb.data.isFallback, true);
    assert.ok(orCalls >= 1);

    // 9. Malformed Gemini output -> falls back to OpenRouter
    mode = 'malformed_gem_ok_or';
    const rMal = await fetch(`${baseUrl}/api/ai/analyze-bank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: rows7.slice(0, 1), coa, sektor: 'dagang', provider: 'gemini' })
    });
    assert.equal(rMal.status, 200);
    const jMal = await rMal.json();
    assert.equal(jMal.data.usedProvider, 'openrouter');

    // 10a. Provider 503 on both -> structured HTTP 503 AI_PROVIDER_UNAVAILABLE, no secret leak
    mode = '503';
    const r503 = await fetch(`${baseUrl}/api/ai/analyze-bank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: rows7.slice(0, 1), coa, sektor: 'dagang', provider: 'gemini' })
    });
    assert.equal(r503.status, 503);
    const j503 = await r503.json();
    assert.equal(j503.ok, false);
    assert.equal(j503.error.code, 'AI_PROVIDER_UNAVAILABLE');
    assert.ok(!JSON.stringify(j503).includes(SECRET));

    // 10b. Timeout on both -> structured HTTP 504 AI_PROVIDER_TIMEOUT
    mode = 'timeout';
    const rTo = await fetch(`${baseUrl}/api/ai/analyze-bank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: rows7.slice(0, 1), coa, sektor: 'dagang', provider: 'gemini' })
    });
    assert.equal(rTo.status, 504);
    const jTo = await rTo.json();
    assert.equal(jTo.ok, false);
    assert.equal(jTo.error.code, 'AI_PROVIDER_TIMEOUT');

    assert.ok(!logs.join('\n').includes(SECRET), 'Logs must never expose API key');
  } finally {
    await new Promise(r => server.close(r));
  }
});

test('13–16. UI Review workflow: duplicate detection, immutable amounts/direction, revert to original, AI failure preserves manual import, and ZERO GL posting', async () => {
  let failAI = false;
  const mockFetch = async (url) => {
    if (url.includes('/api/ai/status')) {
      return { ok: true, status: 200, json: async () => ({ ok: true, providers: { gemini: true, openrouter: false }, models: { gemini: 'gemini-2.5-flash' } }) };
    }
    if (url.includes('/api/ai/analyze-bank')) {
      if (failAI) {
        return { ok: false, status: 503, text: async () => JSON.stringify({ ok: false, error: { code: 'AI_PROVIDER_UNAVAILABLE', message: 'Sibuk' } }) };
      }
      const payload = {
        ok: true,
        data: {
          usedProvider: 'gemini',
          isFallback: false,
          model: 'gemini-2.5-flash',
          batches: 1,
          items: [
            { row_id: 'r-2', normalized_description: 'Biaya administrasi bank', transaction_type: 'Biaya administrasi bank', recommended_account_code: '5322-05', recommended_account_name: 'Administrasi Bank', counterparty: null, confidence: 0.96, reason: 'Admin bank', needs_review: false, warnings: [] },
            { row_id: 'r-3', normalized_description: 'Penerimaan dari PT Pelanggan', transaction_type: 'Penerimaan pelanggan', recommended_account_code: '4002-01', recommended_account_name: 'Penjualan Domestik', counterparty: 'PT Pelanggan', confidence: 0.91, reason: 'Pelunasan penjualan', needs_review: true, warnings: ['Periksa invoice'] }
          ]
        }
      };
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify(payload),
        json: async () => payload
      };
    }
    return { ok: false, status: 404, text: async () => '{}' };
  };

  const { ctx, elements, getToast } = loadAppWithBankAI({}, mockFetch);
  await ctx.AIMod.detectBackend(mockFetch);
  ctx.S.aiReady = ctx.AIMod.isReady();

  // Workbook with 1 valid row, 1 uncategorized/invalid-account row, and 1 duplicate row
  const rows = [
    HEADERS,
    [1, 'Bank BCA', '2026-06', 'BIAYA ADM JUNI', 0, 25000, 1, 25000, '9999', '9999-99'],
    [2, 'Bank BCA', '2026-06', 'TRF MASUK PT PELANGGAN', 5000000, 0, 1, 5000000, '4002', '4002-01'],
    [3, 'Bank BCA', '2026-06', 'TRF MASUK PT PELANGGAN', 5000000, 0, 1, 5000000, '4002', '4002-01']
  ];
  ctx.loadBankExcelBuffer(buildXlsxBuffer([{ name: 'Juni', rows }]), 'juni.xlsx');

  assert.equal(ctx.S.bankExcel.validation.summary.validRows, 1);
  assert.equal(ctx.S.bankExcel.validation.summary.invalidRows, 1);
  assert.equal(ctx.S.bankExcel.validation.summary.duplicateRows, 1);

  // 15. When AI fails, preview remains intact and manual commit still saves the 1 valid row
  failAI = true;
  await ctx.ACT.bankExcelAnalyze('all');
  assert.match(getToast(), /import manual tetap dapat dilanjutkan/);
  assert.equal(ctx.S.bankExcel.validation.summary.validRows, 1);

  // Run AI successfully
  failAI = false;
  await ctx.ACT.bankExcelAnalyze('all');
  assert.ok(ctx.S.bankExcel.ai);
  // Never auto-applied!
  assert.equal(ctx.S.bankExcel.ai.decisions['r-2'], 'pending');
  assert.equal(ctx.S.bankExcel.validation.rows[0].status, 'invalid');

  // Filter review only
  ctx.ACT.bankAiToggleReview();
  assert.equal(ctx.S.bankExcel.onlyReview, true);
  assert.ok(elements.content.innerHTML.includes('TRF MASUK PT PELANGGAN'));
  ctx.ACT.bankAiToggleReview();

  // Accept r-2 recommendation -> row 1 becomes valid with 5322-05, while nominal & direction stay untouched
  const origKeluar = ctx.S.bankExcel.validation.rows[0].keluar;
  const origTgl = ctx.S.bankExcel.validation.rows[0].tgl;
  ctx.ACT.bankAiAccept('r-2');
  assert.equal(ctx.S.bankExcel.ai.decisions['r-2'], 'accepted');
  assert.equal(ctx.S.bankExcel.validation.rows[0].status, 'valid');
  assert.equal(ctx.S.bankExcel.validation.rows[0].rincianCode, '5322-05');
  assert.equal(ctx.S.bankExcel.validation.rows[0].keluar, origKeluar, 'Keluar must never change');
  assert.equal(ctx.S.bankExcel.validation.rows[0].tgl, origTgl, 'Tanggal must never change');
  assert.equal(ctx.S.bankExcel.validation.summary.validRows, 2);
  assert.equal(ctx.S.bankExcel.validation.summary.duplicateRows, 1);

  // Revert to original restores row 1 back to invalid 9999-99
  ctx.ACT.bankAiRevertOriginal();
  assert.equal(ctx.S.bankExcel.ai, null);
  assert.equal(ctx.S.bankExcel.validation.rows[0].status, 'invalid');
  assert.equal(ctx.S.bankExcel.validation.summary.validRows, 1);

  // Re-run AI, bulk select r-2, apply selected, and commit
  await ctx.ACT.bankExcelAnalyze('all');
  ctx.onField({ type: 'checkbox', checked: true, dataset: { bankAiSel: 'r-2' } }, 'change');
  ctx.ACT.bankAiApplySelected();
  assert.equal(ctx.S.bankExcel.validation.summary.validRows, 2);

  // 16. Commit saves 2 rows to B.rows with ZERO GL posting
  ctx.ACT.bankExcelCommit();
  const c = ctx.co();
  assert.equal(c.bank['1101-02|2026'].rows.length, 2);
  assert.equal(c.trx.length, 0, 'AI bank import must NEVER post to GL');
  assert.equal(ctx.computeYear(c, 2026).entries.length, 0);
});
