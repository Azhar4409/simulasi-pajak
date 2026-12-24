'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const http = require('node:http');
const ROOT = path.resolve(__dirname, '..');
const AIMod = require(path.join(ROOT, 'ai.js'));
const { createAppServer } = require(path.join(ROOT, 'server.js'));

const TINY_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function loadAppWithAI(initialLS = {}, mockFetch) {
  const storeLS = { ...initialLS };
  const elements = {};
  const makeEl = id => ({
    id, innerHTML: '', value: '', textContent: '', hidden: false, dataset: {}, style: {},
    classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
    setAttribute() {}, contains() { return false; },
    focus() {}, setSelectionRange() {}, remove() {}, addEventListener() {},
    querySelector() { return null; }, querySelectorAll() { return []; }
  });
  ['app', 'side', 'top', 'content', 'toast', 'modal', 'sres', 'calc', 'restoreTxt', 'askQ', 'q', 'bn', 'scrim',
    'aiCfgProv', 'aiCfgMode', 'aiCfgGemKey', 'aiCfgGemModel', 'aiCfgOrKey', 'aiCfgOrModel'].forEach(id => {
    elements[id] = makeEl(id);
  });
  let toastMsg = '';
  const ctx = {
    console, Math, Date, Map, Set, Array, Object, String, Number, Boolean, RegExp, JSON, Error, Promise,
    setTimeout, clearTimeout,
    crypto: globalThis.crypto,
    atob: b64 => Buffer.from(b64, 'base64').toString('binary'),
    fetch: mockFetch || (async () => ({ ok: false, status: 404, json: async () => ({}) })),
    CSS: { escape: s => String(s) },
    localStorage: {
      getItem: k => (k in storeLS ? storeLS[k] : null),
      setItem: (k, v) => { storeLS[k] = String(v); },
      removeItem: k => { delete storeLS[k]; }
    },
    navigator: { clipboard: { writeText: async () => {} } },
    location: { hash: '', protocol: 'file:', origin: '' },
    window: null,
    document: {
      title: '',
      documentElement: { dataset: {} },
      body: { appendChild(el) { if (el && el.id) elements[el.id] = el; } },
      activeElement: null,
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
  for (const f of ['data.js', 'tax.js', 'engine.js', 'excel.js', 'ai.js', 'app.js', 'akun.js', 'pajak.js', 'main.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  vm.runInContext(`
    const _origModal = modal;
    modal = function(html) { globalThis.__lastModalHtml = html; return _origModal(html); };
    Object.assign(this, { S, LS_KEY, ROUTES, ACT, ACTC, AIMod, ATURAN, baseCompany, catsOf, computeYear, resetForm, go });
  `, ctx);
  return { ctx, elements, storeLS, getToast: () => toastMsg, getModal: () => ctx.__lastModalHtml || '' };
}

test('AIMod.safeParseAIJson: plain, markdown fences, trailing commas, truncated repair, and invalid inputs', () => {
  assert.deepEqual(AIMod.safeParseAIJson('{"a":1,"b":"ok"}'), { a: 1, b: 'ok' });
  assert.deepEqual(AIMod.safeParseAIJson('Here is JSON:\n```json\n{"a": 2, "items": [1, 2,]}\n```'), { a: 2, items: [1, 2] });
  const repaired = AIMod.safeParseAIJson('{"vendor":{"name":"Toko Jaya"},"items":[{"name":"Kertas","total":50000');
  assert.equal(repaired.vendor.name, 'Toko Jaya');
  assert.equal(repaired.items[0].total, 50000);
  assert.throws(() => AIMod.safeParseAIJson(''), /tidak mengembalikan respons teks/);
  assert.throws(() => AIMod.safeParseAIJson('not json at all'), /Invalid JSON from AI/);
});

test('AIMod.withRetry: retries transient 429/503 and fails fast on 400', async () => {
  let attempts = 0;
  const ok = await AIMod.withRetry(async () => {
    attempts += 1;
    if (attempts < 3) {
      const err = new Error('rate limit');
      err.status = attempts === 1 ? 429 : 503;
      throw err;
    }
    return 'success';
  }, { baseDelayMs: 1, maxAttempts: 3 });
  assert.equal(ok, 'success');
  assert.equal(attempts, 3);

  let badAttempts = 0;
  await assert.rejects(
    () => AIMod.withRetry(async () => {
      badAttempts += 1;
      const err = new Error('bad request');
      err.status = 400;
      throw err;
    }, { baseDelayMs: 1, maxAttempts: 3 }),
    /bad request/
  );
  assert.equal(badAttempts, 1);
});

test('AIMod fallback does not switch providers for authentication or invalid request errors', async () => {
  let openRouterCalls = 0;
  const fetchMock = async (url) => {
    if (url.includes('openrouter.ai')) openRouterCalls += 1;
    return { ok: false, status: 401, text: async () => 'Unauthorized' };
  };

  await assert.rejects(
    () => AIMod.askTaxWithAI({
      systemPrompt: 'sys',
      history: [{ role: 'user', content: 'PPN?' }],
      provider: 'gemini',
      keys: { gemini: 'invalid-gem-key', openrouter: 'or-key' },
      fetchImpl: fetchMock,
      retryOpts: { baseDelayMs: 1 }
    }),
    /Autentikasi provider AI gagal|401/
  );
  assert.equal(openRouterCalls, 0);
});

test('AIMod multi-provider fallback: gemini -> openrouter & openrouter -> gemini for Vision and Chat', async () => {
  const calls = [];
  const fetchMock = async (url) => {
    calls.push(url);
    if (url.includes('generativelanguage.googleapis.com')) {
      return { ok: false, status: 500, text: async () => 'Gemini down' };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: '{"ok":true}' } }] })
    };
  };

  const visRes = await AIMod.extractInvoiceWithAI({
    base64Image: 'AAAA',
    mimeType: 'image/png',
    prompt: 'extract',
    provider: 'gemini',
    keys: { gemini: 'g-key', openrouter: 'or-key' },
    fetchImpl: fetchMock,
    retryOpts: { baseDelayMs: 1 }
  });
  assert.equal(visRes.usedProvider, 'openrouter');
  assert.equal(visRes.isFallback, true);

  const fetchMockReverse = async (url) => {
    if (url.includes('openrouter.ai')) {
      return { ok: false, status: 503, text: async () => 'Service unavailable' };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'PPN 11% sesuai UU HPP.' }] } }] })
    };
  };

  const chatRes = await AIMod.askTaxWithAI({
    systemPrompt: 'sys',
    history: [{ role: 'user', content: 'PPN?' }],
    provider: 'openrouter',
    keys: { gemini: 'g-key', openrouter: 'or-key' },
    fetchImpl: fetchMockReverse,
    retryOpts: { baseDelayMs: 1 }
  });
  assert.equal(chatRes.usedProvider, 'gemini');
  assert.equal(chatRes.isFallback, true);
  assert.match(chatRes.text, /PPN 11%/);
});

test('AIMod forensic audit: +/-Rp5 rounding tolerance, discrepancy preserved, default year, category match, image validation', () => {
  const cats = {
    Biaya: ['Listrik, Air & Telepon', 'Perbaikan & Pemeliharaan'],
    'Pembelian Barang': ['Pembelian Barang Dagangan'],
    Penjualan: ['Penjualan Barang'],
    'Pendapatan Lain': ['Pendapatan Lainnya']
  };

  const cleanWithRounding = AIMod.normalizeScanResult({
    vendor: { name: 'Indomaret', npwp: '0123456789012345' },
    invoice_metadata: { invoice_number: 'INV-001', date: '15/06' },
    transaction: { jenis: 'Biaya', kat: 'listrik', lunas: true, memo: 'Token listrik' },
    financial_summary: { subtotal: 100003, discount: 0, dpp_ppn: 90090, ppn: 9910, dpp_nonppn: 0, total_amount: 100000 },
    items: [{ sku_or_name: 'Token PLN', quantity: 1, unit_price: 100003, total_price: 100003 }],
    audit_notes: { confidence_level: 'HIGH', anomaly_detected: 'Selisih pembulatan kasir Rp 3' }
  }, { categories: cats, year: 2026, usedProvider: 'gemini' });

  assert.equal(cleanWithRounding.tgl, '2026-06-15');
  assert.equal(cleanWithRounding.kat, 'Listrik, Air & Telepon');
  assert.equal(cleanWithRounding.anomaly, 'Tidak ditemukan anomali.');
  assert.equal(cleanWithRounding.yakin, 95);

  const realDiscrepancy = AIMod.normalizeScanResult({
    vendor: { name: 'Toko ABC' },
    invoice_metadata: { invoice_number: 'INV-002', date: '2026-07-10' },
    transaction: { jenis: 'Biaya', kat: 'Perbaikan & Pemeliharaan' },
    financial_summary: { subtotal: 100000, discount: 0, total_amount: 125000 },
    audit_notes: { confidence_level: 'LOW', anomaly_detected: 'Total lebih besar Rp 25.000 dari subtotal' }
  }, { categories: cats, year: 2026 });

  assert.equal(realDiscrepancy.anomaly, 'Total lebih besar Rp 25.000 dari subtotal');
  assert.equal(realDiscrepancy.yakin, 55);

  assert.throws(() => AIMod.parseDataUrl('data:application/pdf;base64,AAAA'), /MIME type tidak didukung/);
  const bigBase64 = 'A'.repeat(Math.ceil((4.2 * 1024 * 1024 * 4) / 3));
  assert.throws(() => AIMod.parseDataUrl('data:image/png;base64,' + bigBase64), /Maksimum 4 MB/);
});

test('server.js HTTP integration: status, scan-nota, ask, static index.html, and dotfile blocking', async () => {
  const mockFetch = async (url) => {
    if (url.includes('generativelanguage.googleapis.com')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  vendor: { name: 'PT Sumber Makmur' },
                  invoice_metadata: { invoice_number: 'SRV-101', date: '2026-08-12' },
                  transaction: { jenis: 'Biaya', kat: 'Perbaikan & Pemeliharaan', lunas: true, memo: 'Servis AC' },
                  financial_summary: { subtotal: 250000, discount: 0, total_amount: 250000 },
                  items: [{ sku_or_name: 'Servis AC', quantity: 1, unit_price: 250000, total_price: 250000 }],
                  audit_notes: { confidence_level: 'HIGH', confidence_score: 92, anomaly_detected: 'Tidak ditemukan anomali.' }
                })
              }]
            }
          }]
        })
      };
    }
    return { ok: false, status: 500, text: async () => 'unexpected' };
  };

  const server = createAppServer({
    rootDir: ROOT,
    env: { GEMINI_API_KEY: 'test-gem-key', OPENROUTER_API_KEY: '' },
    fetchImpl: mockFetch
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const stRes = await fetch(`${baseUrl}/api/ai/status`);
    assert.equal(stRes.status, 200);
    const stJson = await stRes.json();
    assert.equal(stJson.ok, true);
    assert.equal(stJson.providers.gemini, true);
    assert.equal(stJson.providers.openrouter, false);

    const scanRes = await fetch(`${baseUrl}/api/ai/scan-nota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dataUrl: TINY_PNG,
        categories: { Biaya: ['Perbaikan & Pemeliharaan'] },
        year: 2026,
        provider: 'gemini'
      })
    });
    assert.equal(scanRes.status, 200);
    const scanJson = await scanRes.json();
    assert.equal(scanJson.ok, true);
    assert.equal(scanJson.data.no, 'SRV-101');
    assert.equal(scanJson.data.lawan, 'PT Sumber Makmur');
    assert.equal(scanJson.data.total, 250000);
    assert.ok(scanJson.data.fileHash && scanJson.data.fileHash.length === 64);

    const idxRes = await fetch(`${baseUrl}/index.html`);
    assert.equal(idxRes.status, 200);
    const idxHtml = await idxRes.text();
    assert.ok(idxHtml.includes('<script src="ai.js"></script>'));

    const coreRes = await fetch(`${baseUrl}/src/core/browser-entry.mjs`);
    assert.equal(coreRes.status, 200);
    assert.match(coreRes.headers.get('content-type'), /application\/javascript/);

    const envRes = await fetch(`${baseUrl}/.env`);
    assert.equal(envRes.status, 403);

    const travRes = await fetch(`${baseUrl}/../package.json`);
    assert.ok([403, 404].includes(travRes.status));
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('VM UI integration: unconfigured startup clean, BYOK scanAI + scanSave strips metadata, and askTax works', async () => {
  const mockFetch = async (url, init) => {
    const body = JSON.parse(init.body || '{}');
    const isVision = JSON.stringify(body).includes('inlineData');
    const text = isVision
      ? JSON.stringify({
          vendor: { name: 'Toko Kertas Jaya' },
          invoice_metadata: { invoice_number: 'AI-999', date: '2026-09-01' },
          transaction: { jenis: 'Biaya', kat: 'Perlengkapan Kantor', lunas: true, memo: 'Beli kertas A4' },
          financial_summary: { subtotal: 120000, discount: 0, total_amount: 120000 },
          items: [{ sku_or_name: 'Kertas A4', quantity: 2, unit_price: 60000, total_price: 120000 }],
          audit_notes: { confidence_level: 'HIGH', confidence_score: 94, anomaly_detected: 'Tidak ditemukan anomali.' }
        })
      : 'Berdasarkan aturan [1] UU 7/2021 (HPP) Pasal 7 ayat (1), tarif PPN adalah 11%.';
    return {
      ok: true,
      status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] })
    };
  };

  const { ctx, elements, storeLS } = loadAppWithAI({}, mockFetch);
  assert.equal(storeLS[ctx.LS_KEY], undefined, 'App LS_KEY must remain untouched on clean startup');
  assert.equal(!!ctx.S.aiReady, false, 'S.aiReady must be false before configuration');

  ctx.go('scan');
  assert.ok(ctx.ROUTES.scan.render().includes('disabled'), 'scanAI button must be disabled before configuration');

  // Configure BYOK key via UI modal save
  ctx.ACT.aiConfigModal();
  elements.aiCfgProv.value = 'gemini';
  elements.aiCfgMode.value = 'browser';
  elements.aiCfgGemKey.value = 'browser-gem-key';
  elements.aiCfgGemModel.value = 'gemini-2.5-flash';
  elements.aiCfgOrKey.value = '';
  elements.aiCfgOrModel.value = 'openrouter/free';
  ctx.ACT.aiConfigSave();

  assert.equal(ctx.S.aiReady, true, 'S.aiReady must become true after saving API key');
  ctx.S.scanImg = TINY_PNG;
  ctx.S.scanName = 'nota-kertas.png';

  await ctx.ACT.scanAI();
  assert.equal(ctx.S.form.no, 'AI-999');
  assert.equal(ctx.S.form.lawan, 'Toko Kertas Jaya');
  assert.equal(ctx.S.form.lines[0].harga, 120000);
  assert.equal(ctx.S.form._yakin, 94);
  assert.ok(ctx.ROUTES.scan.render().includes('Audit Forensik AI'));

  ctx.ACT.scanSave('draft');
  const c = ctx.S.companies[0];
  assert.equal(c.trx.length, 1);
  assert.equal(c.trx[0]._aiAudit, undefined, 'Internal _aiAudit must be stripped from saved transaction');
  assert.equal(c.trx[0]._fileHash, undefined, 'Internal _fileHash must be stripped from saved transaction');
  assert.ok(c.scans[0].fileHash && c.scans[0].fileHash.length === 64, 'Scan history must store SHA-256 fileHash');
  assert.equal(c.scans[0].provider, 'gemini');

  ctx.go('asisten');
  elements.askQ.value = 'Tarif PPN berapa?';
  await ctx.ACT.ask();
  const lastMsg = ctx.S.chat[ctx.S.chat.length - 1];
  assert.equal(lastMsg.r, 'a');
  assert.match(lastMsg.t, /11%/);
  assert.equal(lastMsg.provider, 'Gemini');
});

test('Provider HTTP protocol, timeout, retry (429/502/503/504/network), and fallback via real local HTTP servers', async () => {
  let gemCalls = 0;
  let orCalls = 0;
  let gemMode = 'ok';
  let orMode = 'ok';
  let lastGemHeaders = null;
  let lastGemUrl = '';
  let lastOrHeaders = null;
  let lastOrBody = null;

  const gemServer = http.createServer((req, res) => {
    gemCalls += 1;
    lastGemHeaders = req.headers;
    lastGemUrl = req.url;
    const chunks = [];
    req.on('data', d => chunks.push(d));
    req.on('end', () => {
      if (gemMode === '429') {
        res.writeHead(429, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: { message: 'Quota exceeded for AIzaSyRealSecretKey1234567890' } }));
      }
      if (gemMode === '503') {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: { message: 'Service unavailable' } }));
      }
      if (gemMode === '504') {
        res.writeHead(504, { 'Content-Type': 'text/plain' });
        return res.end('Gateway Timeout');
      }
      if (gemMode === 'slow') {
        setTimeout(() => {
          if (!res.writableEnded) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{}' }] } }] }));
          }
        }, 250);
        return;
      }
      if (gemMode === 'malformed') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'not valid json output' }] } }] }));
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                vendor: { name: 'Toko Gemini' },
                invoice_metadata: { invoice_number: 'GEM-1', date: '2026-08-01' },
                transaction: { jenis: 'Biaya', kat: 'Listrik', lunas: true, memo: 'Token' },
                financial_summary: { subtotal: 50000, discount: 0, total_amount: 50000 },
                items: [{ sku_or_name: 'Token', quantity: 1, unit_price: 50000, total_price: 50000 }],
                audit_notes: { confidence_level: 'HIGH', anomaly_detected: 'Tidak ditemukan anomali.' }
              })
            }]
          }
        }]
      }));
    });
  });

  const orServer = http.createServer((req, res) => {
    orCalls += 1;
    lastOrHeaders = req.headers;
    const chunks = [];
    req.on('data', d => chunks.push(d));
    req.on('end', () => {
      try { lastOrBody = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch (e) { }
      if (orMode === '200_err') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: { code: 502, message: 'Upstream 502 Bearer sk-or-v1-secret123456' } }));
      }
      if (orMode === '502') {
        res.writeHead(502, { 'Content-Type': 'text/plain' });
        return res.end('Bad Gateway');
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        choices: [{
          message: {
            content: [{
              type: 'text',
              text: JSON.stringify({
                vendor: { name: 'Toko OpenRouter' },
                invoice_metadata: { invoice_number: 'OR-1', date: '2026-08-02' },
                transaction: { jenis: 'Biaya', kat: 'Listrik', lunas: true, memo: 'Fallback' },
                financial_summary: { subtotal: 75000, discount: 0, total_amount: 75000 },
                items: [{ sku_or_name: 'Item OR', quantity: 1, unit_price: 75000, total_price: 75000 }],
                audit_notes: { confidence_level: 'HIGH', anomaly_detected: 'Tidak ditemukan anomali.' }
              })
            }]
          }
        }]
      }));
    });
  });

  await new Promise(r => gemServer.listen(0, '127.0.0.1', r));
  await new Promise(r => orServer.listen(0, '127.0.0.1', r));
  const gemBase = `http://127.0.0.1:${gemServer.address().port}`;
  const orBase = `http://127.0.0.1:${orServer.address().port}`;

  const routedFetch = (url, init) => {
    if (url.startsWith('https://generativelanguage.googleapis.com')) {
      return fetch(url.replace('https://generativelanguage.googleapis.com', gemBase), init);
    }
    if (url.startsWith('https://openrouter.ai')) {
      return fetch(url.replace('https://openrouter.ai', orBase), init);
    }
    return fetch(url, init);
  };

  try {
    // 1. Gemini protocol: x-goog-api-key header, NO ?key= in URL, model gemini-2.5-flash
    const okGem = await AIMod.extractInvoiceWithAI({
      base64Image: 'AAAA',
      mimeType: 'image/png',
      prompt: 'extract',
      provider: 'gemini',
      keys: { gemini: 'AIzaSyTestKeyValue123456', openrouter: 'sk-or-v1-TestOrKey123456' },
      fetchImpl: routedFetch,
      retryOpts: { baseDelayMs: 1, maxAttempts: 2 }
    });
    assert.equal(okGem.usedProvider, 'gemini');
    assert.equal(okGem.model, 'gemini-2.5-flash');
    assert.equal(lastGemHeaders['x-goog-api-key'], 'AIzaSyTestKeyValue123456');
    assert.ok(!lastGemUrl.includes('key='), 'Gemini URL must not carry API key in query string');
    assert.ok(lastGemUrl.includes('gemini-2.5-flash'));

    // 2. Gemini 429 -> fallback to OpenRouter (openrouter/free + array content)
    gemMode = '429';
    const fb429 = await AIMod.extractInvoiceWithAI({
      base64Image: 'AAAA',
      mimeType: 'image/png',
      prompt: 'extract',
      provider: 'gemini',
      keys: { gemini: 'AIzaSyTestKeyValue123456', openrouter: 'sk-or-v1-TestOrKey123456' },
      fetchImpl: routedFetch,
      retryOpts: { baseDelayMs: 1, maxAttempts: 2 }
    });
    assert.equal(fb429.usedProvider, 'openrouter');
    assert.equal(fb429.isFallback, true);
    assert.equal(fb429.model, 'openrouter/free');
    assert.equal(lastOrBody.model, 'openrouter/free');
    assert.equal(lastOrHeaders.authorization, 'Bearer sk-or-v1-TestOrKey123456');

    // 3. Gemini timeout -> ETIMEDOUT retry & fallback
    gemMode = 'slow';
    const fbTimeout = await AIMod.extractInvoiceWithAI({
      base64Image: 'AAAA',
      mimeType: 'image/png',
      prompt: 'extract',
      provider: 'gemini',
      keys: { gemini: 'AIzaSyTestKeyValue123456', openrouter: 'sk-or-v1-TestOrKey123456' },
      fetchImpl: routedFetch,
      retryOpts: { baseDelayMs: 1, maxAttempts: 2 },
      timeoutMs: 40
    });
    assert.equal(fbTimeout.usedProvider, 'openrouter');
    assert.equal(fbTimeout.isFallback, true);

    // 4. Gemini malformed non-JSON -> triggers fallback instead of succeeding
    gemMode = 'malformed';
    const fbMalformed = await AIMod.extractInvoiceWithAI({
      base64Image: 'AAAA',
      mimeType: 'image/png',
      prompt: 'extract',
      provider: 'gemini',
      keys: { gemini: 'AIzaSyTestKeyValue123456', openrouter: 'sk-or-v1-TestOrKey123456' },
      fetchImpl: routedFetch,
      retryOpts: { baseDelayMs: 1, maxAttempts: 2 }
    });
    assert.equal(fbMalformed.usedProvider, 'openrouter');
    assert.equal(fbMalformed.isFallback, true);

    // 5. Gemini 504 + OpenRouter 200 error payload -> rejects cleanly AND redacts secrets
    gemMode = '504';
    orMode = '200_err';
    await assert.rejects(
      () => AIMod.extractInvoiceWithAI({
        base64Image: 'AAAA',
        mimeType: 'image/png',
        prompt: 'extract',
        provider: 'gemini',
        keys: { gemini: 'AIzaSyTestKeyValue123456', openrouter: 'sk-or-v1-TestOrKey123456' },
        fetchImpl: routedFetch,
        retryOpts: { baseDelayMs: 1, maxAttempts: 2 }
      }),
      err => {
        assert.ok(!err.message.includes('AIzaSyTestKeyValue123456'));
        assert.ok(!err.message.includes('sk-or-v1-TestOrKey123456'));
        assert.ok(!err.message.includes('sk-or-v1-secret123456'));
        return true;
      }
    );

    // 6. Network error (unreachable local port) -> rejects cleanly
    const deadFetch = url => fetch(url.replace('https://generativelanguage.googleapis.com', 'http://127.0.0.1:1'), {});
    await assert.rejects(
      () => AIMod.askTaxWithAI({
        systemPrompt: 'sys',
        history: [{ role: 'user', content: 'test' }],
        provider: 'gemini',
        keys: { gemini: 'AIzaSyTestKeyValue123456' },
        fetchImpl: deadFetch,
        retryOpts: { baseDelayMs: 1, maxAttempts: 2 }
      }),
      /Semua provider AI tidak tersedia atau gagal/
    );
    assert.ok(gemCalls >= 4 && orCalls >= 3);
  } finally {
    await new Promise(r => gemServer.close(r));
    await new Promise(r => orServer.close(r));
  }
});

test('API Key security, error sanitization, server hardening, rate limiting, and modal warnings', async () => {
  const sanitized = AIMod.sanitizeErrorText(
    'Failed key=AIzaSySecret1234567890 Bearer sk-or-v1-abcdef123456 NPWP 01.234.567.8-901.000 data:image/png;base64,AAAA1234==',
    ['my-custom-secret-key']
  );
  assert.ok(!sanitized.includes('AIzaSySecret1234567890'));
  assert.ok(!sanitized.includes('sk-or-v1-abcdef123456'));
  assert.ok(!sanitized.includes('01.234.567.8-901.000'));
  assert.ok(!sanitized.includes('AAAA1234=='));

  const server = createAppServer({
    rootDir: ROOT,
    env: { GEMINI_API_KEY: 'AIzaSyServerSecret1234567890', OPENROUTER_API_KEY: '' },
    rateLimit: { max: 3, windowMs: 60000 },
    fetchImpl: async () => ({
      ok: false,
      status: 500,
      text: async () => 'Upstream error with AIzaSyServerSecret1234567890 and 0123456789012345'
    })
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // Dotfiles, backslash bypasses, and server.js source blocked
    for (const p of ['/.env', '/.ENV', '/%5c.env', '/.gitignore', '/server.js', '/%2eenv']) {
      const r = await fetch(`${baseUrl}${p}`);
      assert.equal(r.status, 403, `Path ${p} must return 403`);
    }
    const { resolveSafeStaticPath } = require(path.join(ROOT, 'server.js'));
    assert.equal(resolveSafeStaticPath(ROOT, '/%2e%2e/package.json').blocked, true);
    const travRes2 = await fetch(`${baseUrl}/../package.json`);
    assert.ok([403, 404].includes(travRes2.status));

    // Status never exposes keys
    const st = await (await fetch(`${baseUrl}/api/ai/status`)).text();
    assert.ok(!st.includes('AIzaSyServerSecret1234567890'));

    // Cross-origin POST blocked (403), non-JSON blocked (415)
    const badOrigin = await fetch(`${baseUrl}/api/ai/ask`, {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ history: [{ role: 'user', content: 'hi' }] })
    });
    assert.equal(badOrigin.status, 403);

    const badCt = await fetch(`${baseUrl}/api/ai/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'hi'
    });
    assert.equal(badCt.status, 415);

    // Invalid history (400) & invalid image MIME (400)
    const badHist = await fetch(`${baseUrl}/api/ai/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ history: [] })
    });
    assert.equal(badHist.status, 400);

    // Rate limit (max 2 -> 3rd POST returns 429 with Retry-After)
    const r1 = await fetch(`${baseUrl}/api/ai/scan-nota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: 'data:application/pdf;base64,AAAA' })
    });
    assert.equal(r1.status, 400);

    const r2 = await fetch(`${baseUrl}/api/ai/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ history: [{ role: 'user', content: 'tes' }] })
    });
    assert.equal(r2.status, 503);
    const r2Json = await r2.json();
    const r2ErrStr = JSON.stringify(r2Json.error);
    assert.ok(!r2ErrStr.includes('AIzaSyServerSecret1234567890'), 'Server error must redact API key');
    assert.ok(!r2ErrStr.includes('0123456789012345'), 'Server error must redact NPWP');
    assert.equal(r2Json.error.code, 'AI_PROVIDER_UNAVAILABLE');

    const r3 = await fetch(`${baseUrl}/api/ai/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ history: [{ role: 'user', content: 'tes2' }] })
    });
    assert.equal(r3.status, 429);
    assert.ok(r3.headers.get('retry-after'));
  } finally {
    await new Promise(r => server.close(r));
  }

  // Modal UI security check: recommended server mode, localStorage risk warning, no raw key in HTML
  const { ctx, elements, getModal } = loadAppWithAI();
  ctx.ACT.aiConfigModal();
  elements.aiCfgGemKey.value = 'AIzaSyModalSecretKey999';
  ctx.ACT.aiConfigSave();
  ctx.ACT.aiConfigModal();
  const modalHtml = getModal();
  assert.ok(modalHtml.includes('Direkomendasikan'));
  assert.ok(modalHtml.includes('tidak aman untuk penggunaan produksi'));
  assert.ok(modalHtml.includes('Hapus API Key'));
  assert.ok(!modalHtml.includes('AIzaSyModalSecretKey999'), 'Saved API key must never be rendered in modal HTML');
});

test('Scan Nota validation suite: PPN, non-PPN, diskon, multi-item, buram, terpotong, duplikat, mismatch, unreadable year, JPEG/PNG/WebP', async () => {
  const cats = {
    Biaya: ['Listrik, Air & Telepon', 'Perlengkapan Kantor', 'Perbaikan & Pemeliharaan'],
    'Pembelian Barang': ['Pembelian Barang Dagangan']
  };

  // Valid JPEG, PNG, WebP data URLs
  const TINY_JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
  const TINY_WEBP = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
  for (const url of [TINY_JPEG, TINY_PNG, TINY_WEBP]) {
    const parsed = AIMod.parseDataUrl(url);
    assert.ok(parsed.byteSize > 0);
    const hash = await AIMod.computeDataUrlHash(url);
    assert.equal(hash.length, 64);
  }

  // 1. Nota dengan PPN (tax-inclusive retail)
  const rPpn = AIMod.normalizeScanResult({
    vendor: { name: 'Alfamart' },
    invoice_metadata: { invoice_number: 'PPN-1', date: '2026-03-10' },
    transaction: { jenis: 'Biaya', kat: 'Perlengkapan Kantor' },
    financial_summary: { subtotal: 111000, discount: 0, dpp_ppn: 100000, ppn: 11000, dpp_nonppn: 0, total_amount: 111000 },
    items: [{ sku_or_name: 'Kertas', quantity: 2, unit_price: 55500, total_price: 111000 }],
    audit_notes: { confidence_level: 'HIGH', anomaly_detected: 'Tidak ditemukan anomali.' }
  }, { categories: cats, year: 2026 });
  assert.equal(rPpn.total, 111000);
  assert.equal(rPpn.financial.ppn, 11000);
  assert.equal(rPpn.anomaly, 'Tidak ditemukan anomali.');

  // 2. Nota tanpa PPN
  const rNonPpn = AIMod.normalizeScanResult({
    vendor: { name: 'Warung Maju' },
    invoice_metadata: { invoice_number: 'NON-1', date: '2026-03-11' },
    transaction: { jenis: 'Biaya', kat: 'Perlengkapan Kantor' },
    financial_summary: { subtotal: 45000, discount: 0, ppn: 0, total_amount: 45000 },
    items: [{ sku_or_name: 'Amplop', quantity: 3, unit_price: 15000, total_price: 45000 }],
    audit_notes: { confidence_level: 'HIGH', anomaly_detected: 'Tidak ditemukan anomali.' }
  }, { categories: cats, year: 2026 });
  assert.equal(rNonPpn.total, 45000);
  assert.equal(rNonPpn.financial.ppn, 0);
  assert.equal(rNonPpn.anomaly, 'Tidak ditemukan anomali.');

  // 3. Nota dengan diskon & beberapa item
  const rDisc = AIMod.normalizeScanResult({
    vendor: { name: 'Toko Grosir' },
    invoice_metadata: { invoice_number: 'DISC-1', date: '2026-03-12' },
    transaction: { jenis: 'Pembelian Barang', kat: 'Pembelian Barang Dagangan' },
    financial_summary: { subtotal: 250000, discount: 25000, total_amount: 225000 },
    items: [
      { sku_or_name: 'Item A', quantity: 2, unit_price: 50000, total_price: 100000 },
      { sku_or_name: 'Item B', quantity: 3, unit_price: 50000, total_price: 150000 }
    ],
    audit_notes: { confidence_level: 'HIGH', anomaly_detected: 'Tidak ditemukan anomali.' }
  }, { categories: cats, year: 2026 });
  assert.equal(rDisc.items.length, 2);
  assert.equal(rDisc.financial.discount, 25000);
  assert.equal(rDisc.total, 225000);
  assert.equal(rDisc.anomaly, 'Tidak ditemukan anomali.');

  // 4. Nota buram & Nota terpotong (visual anomaly must be preserved even if math matches)
  const rBuram = AIMod.normalizeScanResult({
    vendor: { name: 'Toko Buram' },
    invoice_metadata: { invoice_number: 'BRM-1', date: '2026-03-13' },
    transaction: { jenis: 'Biaya', kat: 'Listrik, Air & Telepon' },
    financial_summary: { subtotal: 100000, discount: 0, total_amount: 100000 },
    audit_notes: { confidence_level: 'LOW', anomaly_detected: 'Gambar nota buram pada bagian nominal.' }
  }, { categories: cats, year: 2026 });
  assert.match(rBuram.anomaly, /buram/i);

  const rCrop = AIMod.normalizeScanResult({
    vendor: { name: 'Toko Potong' },
    invoice_metadata: { invoice_number: 'CRP-1', date: '2026-03-14' },
    transaction: { jenis: 'Biaya', kat: 'Listrik, Air & Telepon' },
    financial_summary: { subtotal: 100000, discount: 0, total_amount: 100000 },
    audit_notes: { confidence_level: 'MEDIUM', anomaly_detected: 'Bagian bawah nota terpotong.' }
  }, { categories: cats, year: 2026 });
  assert.match(rCrop.anomaly, /terpotong/i);

  // 5. Total & subtotal mismatch caught independently even if AI omits anomaly
  const rMismatch = AIMod.normalizeScanResult({
    vendor: { name: 'Toko Selisih' },
    invoice_metadata: { invoice_number: 'MIS-1', date: '2026-03-15' },
    transaction: { jenis: 'Biaya', kat: 'Perlengkapan Kantor' },
    financial_summary: { subtotal: 100000, discount: 0, total_amount: 150000 },
    items: [{ sku_or_name: 'Barang', quantity: 1, unit_price: 100000, total_price: 100000 }],
    audit_notes: { confidence_level: 'HIGH', anomaly_detected: 'Tidak ditemukan anomali.' }
  }, { categories: cats, year: 2026 });
  assert.notEqual(rMismatch.anomaly, 'Tidak ditemukan anomali.');
  assert.match(rMismatch.anomaly, /Selisih subtotal/);

  // 6. Tahun tidak terbaca -> fallback ke tahun berjalan
  assert.equal(AIMod.normalizeInvoiceDate('15/06', 2026), '2026-06-15');
  assert.equal(AIMod.normalizeInvoiceDate('15/06/????', 2026), '2026-06-15');
  assert.equal(AIMod.normalizeInvoiceDate('15 Jun ????', 2026), '2026-06-15');
  assert.equal(AIMod.normalizeInvoiceDate('XXXX-06-15', 2026), '2026-06-15');
});

test('Asisten Pajak AI guardrails: verified citations, fabricated citation flagged NEEDS_REVIEW, and zero state mutation', async () => {
  const { ctx, elements } = loadAppWithAI();
  const c = ctx.S.companies[0];
  const sampleRules = ctx.ATURAN;

  const okVer = AIMod.verifyTaxAssistantResponse(
    'Informasi Resmi: [1] UU 7/2021 (HPP) Pasal 7 ayat (1) berlaku 01/04/2022 menetapkan tarif PPN 11%.',
    sampleRules
  );
  assert.equal(okVer.needsReview, false);
  assert.equal(okVer.status, 'VERIFIED_REF');

  const fakeVer = AIMod.verifyTaxAssistantResponse(
    'Berdasarkan PMK 999/2027 tarif berubah menjadi 15%.',
    sampleRules
  );
  assert.equal(fakeVer.needsReview, true);
  assert.equal(fakeVer.status, 'NEEDS_REVIEW');
  assert.ok(fakeVer.unverifiedCitations.includes('PMK 999/2027'));

  // End-to-end ask() with fabricated citation marks NEEDS_REVIEW and never mutates c.trx or c.pajak
  const mockFab = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: 'Menurut PMK 888/2027 tarifnya 9%.' }] } }]
    })
  });
  const appFab = loadAppWithAI({}, mockFab);
  appFab.ctx.ACT.aiConfigModal();
  appFab.elements.aiCfgMode.value = 'browser';
  appFab.elements.aiCfgGemKey.value = 'AIzaSyFakeTestKey123456';
  appFab.ctx.ACT.aiConfigSave();
  appFab.ctx.go('asisten');
  appFab.elements.askQ.value = 'Apa aturan tarif baru?';
  await appFab.ctx.ACT.ask();
  const last = appFab.ctx.S.chat[appFab.ctx.S.chat.length - 1];
  assert.match(last.t, /NEEDS_REVIEW/);
  assert.equal(appFab.ctx.S.companies[0].trx.length, 0, 'Asisten must never mutate transactions');
});

test('Phase E Unit: base64/MIME/size validation, error classification (auth/429/timeout/invalid), and single-attempt timeout fallback', async () => {
  // Invalid base64 & bad length mod 4
  assert.throws(() => AIMod.parseDataUrl('data:image/png;base64,!!!not-base64!!!'), { code: 'INVALID_IMAGE' });
  assert.throws(() => AIMod.parseDataUrl('data:image/png;base64,ABC'), { code: 'INVALID_IMAGE' });
  assert.throws(() => AIMod.parseDataUrl('data:application/pdf;base64,AAAA'), { code: 'INVALID_IMAGE' });

  // Gemini 401 auth failure -> NOT retried, classified AI_AUTH_FAILED
  let authCalls = 0;
  await assert.rejects(
    () => AIMod.extractInvoiceWithAI({
      base64Image: 'AAAA',
      mimeType: 'image/png',
      prompt: 'extract',
      provider: 'gemini',
      keys: { gemini: 'AIzaSyAuthFailKey123456' },
      retryOpts: { baseDelayMs: 1 },
      fetchImpl: async () => {
        authCalls += 1;
        return { ok: false, status: 401, text: async () => 'API key not valid' };
      }
    }),
    err => err.code === 'AI_AUTH_FAILED' && err.httpStatus === 502
  );
  assert.equal(authCalls, 1, '401 auth failure must not be retried');

  // Gemini 429 rate limit -> bounded retry, classified AI_RATE_LIMIT
  let rlCalls = 0;
  await assert.rejects(
    () => AIMod.extractInvoiceWithAI({
      base64Image: 'AAAA',
      mimeType: 'image/png',
      prompt: 'extract',
      provider: 'gemini',
      keys: { gemini: 'AIzaSyRateLimitKey123456' },
      retryOpts: { baseDelayMs: 1, maxAttempts: 2 },
      fetchImpl: async () => {
        rlCalls += 1;
        return { ok: false, status: 429, text: async () => 'Resource exhausted' };
      }
    }),
    err => err.code === 'AI_RATE_LIMIT' && err.httpStatus === 429
  );
  assert.equal(rlCalls, 2, '429 rate limit must respect bounded maxAttempts=2');

  // Gemini timeout -> NOT retried on same provider (retryOnTimeout: false), classified AI_PROVIDER_TIMEOUT (504)
  let timeoutCalls = 0;
  await assert.rejects(
    () => AIMod.extractInvoiceWithAI({
      base64Image: 'AAAA',
      mimeType: 'image/png',
      prompt: 'extract',
      provider: 'gemini',
      keys: { gemini: 'AIzaSyTimeoutKey123456' },
      timeoutMs: 30,
      retryOpts: { baseDelayMs: 1 },
      fetchImpl: (_url, init) => new Promise((_resolve, reject) => {
        timeoutCalls += 1;
        init.signal.addEventListener('abort', () => {
          const e = new Error('Aborted');
          e.name = 'AbortError';
          reject(e);
        }, { once: true });
      })
    }),
    err => err.code === 'AI_PROVIDER_TIMEOUT' && err.httpStatus === 504
  );
  assert.equal(timeoutCalls, 1, 'Provider timeout must NOT multiply across retries on the same provider');

  // Empty candidates -> classified AI_INVALID_RESPONSE (502)
  await assert.rejects(
    () => AIMod.extractInvoiceWithAI({
      base64Image: 'AAAA',
      mimeType: 'image/png',
      prompt: 'extract',
      provider: 'gemini',
      keys: { gemini: 'AIzaSyEmptyKey123456' },
      retryOpts: { baseDelayMs: 1 },
      fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ candidates: [] }) })
    }),
    err => err.code === 'AI_INVALID_RESPONSE' && err.httpStatus === 502
  );
});

test('Phase E HTTP Integration: POST /api/ai/scan-nota structured responses, timeout (504), and secret-free stage logs', async () => {
  const logs = [];
  let mode = 'ok';
  const SECRET_KEY = 'AIzaSyIntegrationSecretKey987654';
  const fake192KbB64 = Buffer.alloc(144000, 0x41).toString('base64');
  const dataUrl192Kb = `data:image/png;base64,${fake192KbB64}`;

  const server = createAppServer({
    rootDir: ROOT,
    env: { GEMINI_API_KEY: SECRET_KEY, OPENROUTER_API_KEY: '' },
    providerTimeoutMs: 60,
    scanDeadlineMs: 250,
    retryOpts: { baseDelayMs: 1, maxAttempts: 2 },
    rateLimit: { max: 50, windowMs: 60000 },
    logFn: line => logs.push(line),
    fetchImpl: async (_url, init) => {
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
        return { ok: false, status: 503, text: async () => `Service unavailable for ${SECRET_KEY}` };
      }
      if (mode === '429') {
        return { ok: false, status: 429, text: async () => 'Rate limit exceeded' };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  vendor: { name: 'Toko Uji 192KB', npwp: '01.234.567.8-901.000' },
                  invoice_metadata: { invoice_number: 'INT-192', date: '2026-09-20' },
                  transaction: { jenis: 'Biaya', kat: 'Perlengkapan Kantor', lunas: true, memo: 'Uji payload' },
                  financial_summary: { subtotal: 50000, discount: 0, total_amount: 50000 },
                  items: [{ sku_or_name: 'ATK', quantity: 1, unit_price: 50000, total_price: 50000 }],
                  audit_notes: { confidence_level: 'HIGH', anomaly_detected: 'Tidak ditemukan anomali.' }
                })
              }]
            }
          }]
        })
      };
    }
  });

  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. Valid ~192KB payload -> 200 OK + all 8 success diagnostic stages + zero secret/base64/NPWP in logs
    const rOk = await fetch(`${baseUrl}/api/ai/scan-nota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: dataUrl192Kb, categories: { Biaya: ['Perlengkapan Kantor'] }, year: 2026, provider: 'gemini' })
    });
    assert.equal(rOk.status, 200);
    const jOk = await rOk.json();
    assert.equal(jOk.ok, true);
    assert.equal(jOk.data.no, 'INT-192');

    const stagesOk = logs.map(l => JSON.parse(l).stage);
    for (const expectedStage of ['[SCAN-START]', '[REQUEST-BODY-RECEIVED]', '[IMAGE-VALIDATED]', '[PROVIDER-SELECTED]', '[PROVIDER-REQUEST-SENT]', '[PROVIDER-RESPONSE-RECEIVED]', '[AI-RESULT-PARSED]', '[HTTP-RESPONSE-SENT]']) {
      assert.ok(stagesOk.includes(expectedStage), `Missing diagnostic stage ${expectedStage}`);
    }

    // 2. Invalid JSON -> 400 structured error
    const rBadJson = await fetch(`${baseUrl}/api/ai/scan-nota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json'
    });
    assert.equal(rBadJson.status, 400);
    const jBadJson = await rBadJson.json();
    assert.equal(jBadJson.ok, false);
    assert.equal(jBadJson.error.code, 'INVALID_JSON');

    // 3. Missing image -> 400 structured error
    const rMissing = await fetch(`${baseUrl}/api/ai/scan-nota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year: 2026 })
    });
    assert.equal(rMissing.status, 400);
    const jMissing = await rMissing.json();
    assert.equal(jMissing.ok, false);
    assert.equal(jMissing.error.code, 'INVALID_IMAGE');

    // 4. Oversized image (>4 MB) -> 413 structured error
    const bigB64 = 'A'.repeat(Math.ceil((4.2 * 1024 * 1024 * 4) / 3));
    const rBig = await fetch(`${baseUrl}/api/ai/scan-nota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: `data:image/png;base64,${bigB64}` })
    });
    assert.equal(rBig.status, 413);
    const jBig = await rBig.json();
    assert.equal(jBig.ok, false);
    assert.equal(jBig.error.code, 'PAYLOAD_TOO_LARGE');

    // 5. Provider 503 -> 503 AI_PROVIDER_UNAVAILABLE
    mode = '503';
    const r503 = await fetch(`${baseUrl}/api/ai/scan-nota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: TINY_PNG })
    });
    assert.equal(r503.status, 503);
    const j503 = await r503.json();
    assert.equal(j503.ok, false);
    assert.equal(j503.error.code, 'AI_PROVIDER_UNAVAILABLE');
    assert.ok(!JSON.stringify(j503).includes(SECRET_KEY));

    // 6. Provider 429 -> 429 AI_RATE_LIMIT
    mode = '429';
    const r429 = await fetch(`${baseUrl}/api/ai/scan-nota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: TINY_PNG })
    });
    assert.equal(r429.status, 429);
    const j429 = await r429.json();
    assert.equal(j429.error.code, 'AI_RATE_LIMIT');

    // 7. Provider timeout -> 504 AI_PROVIDER_TIMEOUT + [SCAN-ERROR] logged (never empty response)
    mode = 'timeout';
    const rTo = await fetch(`${baseUrl}/api/ai/scan-nota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: TINY_PNG })
    });
    assert.equal(rTo.status, 504);
    const jTo = await rTo.json();
    assert.equal(jTo.ok, false);
    assert.equal(jTo.error.code, 'AI_PROVIDER_TIMEOUT');

    const allLogStr = logs.join('\n');
    assert.ok(allLogStr.includes('[SCAN-ERROR]'));
    assert.ok(!allLogStr.includes(SECRET_KEY), 'Logs must never expose API key');
    assert.ok(!allLogStr.includes(fake192KbB64.slice(0, 32)), 'Logs must never expose base64 image data');
    assert.ok(!allLogStr.includes('01.234.567.8-901.000'), 'Logs must never expose NPWP');
  } finally {
    await new Promise(r => server.close(r));
  }
});
