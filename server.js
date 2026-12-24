'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const AIMod = require('./ai.js');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8'
};

function loadEnvFile(envPath) {
  const out = {};
  try {
    if (!fs.existsSync(envPath)) return out;
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      out[key] = val;
    }
  } catch (e) { }
  return out;
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer'
};

const ALLOWED_LOG_KEYS = new Set([
  'bytes', 'mimeType', 'byteSize', 'provider', 'model', 'attempt', 'status',
  'ok', 'errorCode', 'isFallback', 'usedProvider', 'fallbackAvailable', 'rowCount', 'batches', 'batch'
]);

function logScanStage(reqId, startMs, stage, meta, logFn) {
  const fn = typeof logFn === 'function' ? logFn : console.log;
  const entry = {
    ts: new Date().toISOString(),
    reqId,
    elapsedMs: Date.now() - startMs,
    stage
  };
  if (meta && typeof meta === 'object') {
    for (const [k, v] of Object.entries(meta)) {
      if (ALLOWED_LOG_KEYS.has(k) && v !== undefined) entry[k] = v;
    }
  }
  fn(JSON.stringify(entry));
}

function sendJson(res, status, data, extraHeaders) {
  if (!res || res.writableEnded || res.destroyed) return false;
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...(extraHeaders || {})
  });
  res.end(payload);
  return true;
}

function sendError(res, status, code, message, extraHeaders, reqId) {
  const body = { ok: false, error: { code, message } };
  if (reqId) body.requestId = reqId;
  return sendJson(res, status, body, extraHeaders);
}

function readJsonBody(req, maxBytes) {
  /* Vercel bisa sudah membaca isi permintaan dan menaruhnya di req.body sebelum handler berjalan */
  if (req.readableEnded) {
    let parsed;
    try {
      parsed = req.body;
      if (Buffer.isBuffer(parsed)) parsed = parsed.toString('utf8');
      if (typeof parsed === 'string') parsed = parsed.trim() ? JSON.parse(parsed) : {};
    } catch (e) {
      return Promise.reject(Object.assign(new Error('Body JSON tidak valid.'), { status: 400, code: 'INVALID_JSON' }));
    }
    const rawBytes = Number(req.headers['content-length']) || Buffer.byteLength(JSON.stringify(parsed || {}));
    if (rawBytes > maxBytes) {
      return Promise.reject(Object.assign(new Error(`Ukuran payload melebihi batas ${(maxBytes / (1024 * 1024)).toFixed(1)} MB.`), { status: 413, code: 'PAYLOAD_TOO_LARGE' }));
    }
    return Promise.resolve({ body: parsed || {}, rawBytes });
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;

    req.on('data', chunk => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        const err = new Error(`Ukuran payload melebihi batas ${(maxBytes / (1024 * 1024)).toFixed(1)} MB.`);
        err.status = 413;
        err.code = 'PAYLOAD_TOO_LARGE';
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const rawBuf = Buffer.concat(chunks);
        const text = rawBuf.toString('utf8').trim();
        const parsed = text ? JSON.parse(text) : {};
        resolve({ body: parsed, rawBytes: rawBuf.length });
      } catch (e) {
        const err = new Error('Body JSON tidak valid.');
        err.status = 400;
        err.code = 'INVALID_JSON';
        reject(err);
      }
    });

    req.on('aborted', () => {
      if (!settled) {
        settled = true;
        const err = new Error('Koneksi klien terputus sebelum body selesai dikirim.');
        err.status = 499;
        err.code = 'CLIENT_ABORTED';
        reject(err);
      }
    });

    req.on('error', err => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

function resolveSafeStaticPath(rootDir, urlPathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPathname);
  } catch (e) {
    return null;
  }
  if (!decoded || decoded.includes('\0')) {
    return { blocked: true };
  }
  const normalized = decoded.replace(/\\/g, '/');
  const cleanPath = normalized === '/' ? '/index.html' : normalized;
  const segments = cleanPath.split('/').filter(Boolean);
  if (segments.some(seg => seg.startsWith('.') || seg === '..' || ['node_modules', 'server', 'api', 'server.js', 'package.json', 'package-lock.json', 'vercel.json'].includes(seg.toLowerCase()))) {
    return { blocked: true };
  }
  const resolvedRoot = path.resolve(rootDir);
  const fullPath = path.resolve(resolvedRoot, '.' + cleanPath);
  if (fullPath !== resolvedRoot && !fullPath.startsWith(resolvedRoot + path.sep)) {
    return { blocked: true };
  }
  return { blocked: false, fullPath };
}

function isAllowedOrigin(req) {
  const origin = req.headers && req.headers.origin;
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    const hostHeader = String((req.headers && req.headers.host) || '');
    const isLocalHost = parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1';
    if (!isLocalHost) return false;
    if (hostHeader && parsedOrigin.host !== hostHeader) return false;
    return true;
  } catch (e) {
    return false;
  }
}

/* di hosting, permintaan AI hanya dari halaman aplikasi sendiri; tanpa Origin ditolak */
function isSameSiteOrigin(req) {
  const headers = req.headers || {};
  try {
    return new URL(headers.origin).host === String(headers['x-forwarded-host'] || headers.host || '');
  } catch (e) {
    return false;
  }
}

function clientAddress(req, hosted) {
  const headers = req.headers || {};
  const forwarded = hosted && (headers['x-real-ip'] || String(headers['x-forwarded-for'] || '').split(',')[0].trim());
  return forwarded || (req.socket && req.socket.remoteAddress) || 'local';
}

function createRateLimiter(rateOpts) {
  const max = Number(rateOpts && rateOpts.max) > 0 ? Number(rateOpts.max) : 20;
  const windowMs = Number(rateOpts && rateOpts.windowMs) > 0 ? Number(rateOpts.windowMs) : 60000;
  const buckets = new Map();

  return function check(ip) {
    const now = Date.now();
    const key = ip || 'local';
    const recent = (buckets.get(key) || []).filter(ts => now - ts < windowMs);
    if (recent.length >= max) {
      const oldest = recent[0];
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
      buckets.set(key, recent);
      return { allowed: false, retryAfterSec };
    }
    recent.push(now);
    buckets.set(key, recent);
    return { allowed: true, retryAfterSec: 0 };
  };
}

/* jenis foto diperiksa dari isinya, tidak hanya dari yang disebut pengirim */
function imageMatchesType({ mimeType, base64 }) {
  const head = Buffer.from(base64.slice(0, 24), 'base64').toString('latin1');
  if (mimeType === 'image/png') return head.startsWith('\x89PNG\r\n');
  if (mimeType === 'image/webp') return head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP';
  return head.startsWith('\xff\xd8\xff');
}

/* `hosted`: berjalan sebagai fungsi di hosting (lihat api/ai/[action].mjs); berkas statis dilayani hostingnya */
function createRequestHandler(options) {
  const opts = options || {};
  const rootDir = path.resolve(opts.rootDir || __dirname);
  const fileEnv = loadEnvFile(path.join(rootDir, '.env'));
  const env = { ...fileEnv, ...(opts.env || process.env) };
  const fetchImpl = opts.fetchImpl;
  const checkRateLimit = createRateLimiter(opts.rateLimit);
  const logFn = opts.logFn;
  const hosted = Boolean(opts.hosted);
  const authorize = opts.authorize;
  let reqSeq = 0;

  const getKeys = () => ({
    gemini: String(env.GEMINI_API_KEY || '').trim(),
    openrouter: String(env.OPENROUTER_API_KEY || '').trim()
  });

  const getModels = () => ({
    gemini: String(env.GEMINI_MODEL || AIMod.DEFAULT_MODELS.gemini).trim() || AIMod.DEFAULT_MODELS.gemini,
    openrouter: String(env.OPENROUTER_VISION_MODEL || AIMod.DEFAULT_MODELS.openrouter).trim() || AIMod.DEFAULT_MODELS.openrouter
  });

  return async (req, res) => {
    let scanReqId = '';
    let scanStartMs = 0;
    try {
      const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const pathname = reqUrl.pathname;

      if (req.method === 'GET' && pathname === '/api/ai/status') {
        const keys = getKeys();
        const models = getModels();
        return sendJson(res, 200, {
          ok: true,
          providers: {
            gemini: Boolean(keys.gemini),
            openrouter: Boolean(keys.openrouter)
          },
          models
        });
      }

      if (req.method === 'POST' && (pathname === '/api/ai/scan-nota' || pathname === '/api/ai/ask' || pathname === '/api/ai/analyze-bank')) {
        if (!(hosted ? isSameSiteOrigin(req) : isAllowedOrigin(req))) {
          return sendError(res, 403, 'FORBIDDEN_ORIGIN', 'Origin tidak diizinkan.');
        }
        const contentType = String((req.headers && req.headers['content-type']) || '').toLowerCase();
        if (!contentType.includes('application/json')) {
          return sendError(res, 415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type harus application/json.');
        }
        const clientIp = clientAddress(req, hosted);
        const rl = checkRateLimit(clientIp);
        if (!rl.allowed) {
          return sendError(
            res,
            429,
            'AI_RATE_LIMIT',
            'Terlalu banyak permintaan AI. Coba lagi sebentar.',
            { 'Retry-After': String(rl.retryAfterSec) }
          );
        }
        /* mode server: hanya akun yang sudah masuk, dan jatahnya dihitung di database */
        const refusal = authorize ? await authorize(req) : null;
        if (refusal) return sendError(res, refusal.status, refusal.code, refusal.message, refusal.headers);
      }

      if (req.method === 'POST' && pathname === '/api/ai/scan-nota') {
        scanReqId = `scan-${Date.now().toString(36)}-${++reqSeq}`;
        scanStartMs = Date.now();
        logScanStage(scanReqId, scanStartMs, '[SCAN-START]', {}, logFn);

        const { body, rawBytes } = await readJsonBody(req, 7 * 1024 * 1024);
        logScanStage(scanReqId, scanStartMs, '[REQUEST-BODY-RECEIVED]', { bytes: rawBytes }, logFn);

        const { dataUrl, categories, year, companyContext, provider } = body || {};
        if (provider !== undefined && provider !== '' && !AIMod.PROVIDER_ORDER.includes(provider)) {
          logScanStage(scanReqId, scanStartMs, '[SCAN-ERROR]', { errorCode: 'INVALID_PROVIDER', status: 400 }, logFn);
          sendError(res, 400, 'INVALID_PROVIDER', 'Provider AI tidak dikenal.', null, scanReqId);
          logScanStage(scanReqId, scanStartMs, '[HTTP-RESPONSE-SENT]', { status: 400, ok: false }, logFn);
          return;
        }
        let parsedImg;
        try {
          parsedImg = AIMod.parseDataUrl(dataUrl);
          if (hosted && !imageMatchesType(parsedImg)) throw Object.assign(new Error('Isi foto tidak sesuai jenis berkasnya. Pakai JPEG, PNG, atau WebP.'), { code: 'INVALID_IMAGE', status: 400 });
        } catch (imgErr) {
          const msg = (imgErr && imgErr.message) || 'Format gambar tidak valid.';
          const status = imgErr && imgErr.status ? imgErr.status : (msg.includes('Maksimum 4 MB') ? 413 : 400);
          const code = (imgErr && imgErr.code) || (status === 413 ? 'PAYLOAD_TOO_LARGE' : 'INVALID_IMAGE');
          logScanStage(scanReqId, scanStartMs, '[SCAN-ERROR]', { errorCode: code, status }, logFn);
          sendError(res, status, code, msg, null, scanReqId);
          logScanStage(scanReqId, scanStartMs, '[HTTP-RESPONSE-SENT]', { status, ok: false }, logFn);
          return;
        }
        const { mimeType, base64, byteSize } = parsedImg;
        logScanStage(scanReqId, scanStartMs, '[IMAGE-VALIDATED]', { mimeType, byteSize }, logFn);

        const fileHash = await AIMod.computeDataUrlHash(dataUrl);
        const prompt = AIMod.buildScanNotaPrompt({
          categories: categories || {},
          year: year || 2026,
          companyContext: companyContext || null
        });

        const reqCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const deadlineMs = Number(opts.scanDeadlineMs) > 0 ? Number(opts.scanDeadlineMs) : 50000;
        const deadlineTimer = reqCtrl ? setTimeout(() => reqCtrl.abort(), deadlineMs) : null;
        const onClose = () => {
          if (reqCtrl && !res.writableEnded) reqCtrl.abort();
        };
        req.on('close', onClose);

        try {
          const aiRes = await AIMod.extractInvoiceWithAI({
            base64Image: base64,
            mimeType,
            prompt,
            provider: provider || 'gemini',
            keys: getKeys(),
            models: getModels(),
            fetchImpl,
            timeoutMs: opts.providerTimeoutMs || AIMod.DEFAULT_VISION_TIMEOUT_MS,
            deadlineMs,
            signal: reqCtrl ? reqCtrl.signal : undefined,
            retryOpts: opts.retryOpts,
            onStage: (stage, meta) => logScanStage(scanReqId, scanStartMs, `[${stage}]`, meta, logFn)
          });
          const parsed = aiRes.parsed || AIMod.safeParseAIJson(aiRes.rawText);
          const normalized = AIMod.normalizeScanResult(parsed, {
            categories: categories || {},
            year: year || 2026,
            usedProvider: aiRes.usedProvider,
            isFallback: aiRes.isFallback,
            model: aiRes.model,
            fileHash
          });
          logScanStage(scanReqId, scanStartMs, '[AI-RESULT-PARSED]', {
            usedProvider: aiRes.usedProvider,
            isFallback: aiRes.isFallback,
            model: aiRes.model
          }, logFn);
          sendJson(res, 200, { ok: true, requestId: scanReqId, data: normalized });
          logScanStage(scanReqId, scanStartMs, '[HTTP-RESPONSE-SENT]', { status: 200, ok: true }, logFn);
          return;
        } finally {
          if (deadlineTimer) clearTimeout(deadlineTimer);
          req.removeListener('close', onClose);
        }
      }

      if (req.method === 'POST' && pathname === '/api/ai/ask') {
        const { body } = await readJsonBody(req, 1 * 1024 * 1024);
        const { systemPrompt, history, provider } = body || {};
        if (provider !== undefined && provider !== '' && !AIMod.PROVIDER_ORDER.includes(provider)) {
          return sendError(res, 400, 'INVALID_PROVIDER', 'Provider AI tidak dikenal.');
        }
        if (!Array.isArray(history) || !history.length || history.length > 20) {
          return sendError(res, 400, 'INVALID_HISTORY', 'Riwayat pertanyaan harus berisi 1 sampai 20 pesan.');
        }
        for (let i = 0; i < history.length; i += 1) {
          const item = history[i];
          if (!item || typeof item !== 'object' || typeof item.content !== 'string' || !item.content.trim() || item.content.length > 8000) {
            return sendError(res, 400, 'INVALID_HISTORY', 'Setiap pesan harus berupa teks maksimal 8000 karakter.');
          }
        }
        if (String(systemPrompt || '').length > 16000) {
          return sendError(res, 400, 'INVALID_PROMPT', 'System prompt melebihi batas panjang.');
        }
        const reqCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const deadlineMs = Number(opts.askDeadlineMs) > 0 ? Number(opts.askDeadlineMs) : 35000;
        const deadlineTimer = reqCtrl ? setTimeout(() => reqCtrl.abort(), deadlineMs) : null;
        const onClose = () => {
          if (reqCtrl && !res.writableEnded) reqCtrl.abort();
        };
        req.on('close', onClose);
        try {
          const aiRes = await AIMod.askTaxWithAI({
            systemPrompt: String(systemPrompt || ''),
            history,
            provider: provider || 'gemini',
            keys: getKeys(),
            models: getModels(),
            fetchImpl,
            timeoutMs: opts.providerTimeoutMs || AIMod.DEFAULT_CHAT_TIMEOUT_MS,
            deadlineMs,
            signal: reqCtrl ? reqCtrl.signal : undefined,
            retryOpts: opts.retryOpts
          });
          return sendJson(res, 200, {
            ok: true,
            text: aiRes.text,
            usedProvider: aiRes.usedProvider,
            isFallback: aiRes.isFallback,
            model: aiRes.model
          });
        } finally {
          if (deadlineTimer) clearTimeout(deadlineTimer);
          req.removeListener('close', onClose);
        }
      }

      if (req.method === 'POST' && pathname === '/api/ai/analyze-bank') {
        scanReqId = `bank-${Date.now().toString(36)}-${++reqSeq}`;
        scanStartMs = Date.now();
        logScanStage(scanReqId, scanStartMs, '[BANK-ANALYZE-START]', {}, logFn);

        const { body, rawBytes } = await readJsonBody(req, 1 * 1024 * 1024);
        const { rows, coa, sektor, pkp, provider, batchSize } = body || {};
        if (provider !== undefined && provider !== '' && !AIMod.PROVIDER_ORDER.includes(provider)) {
          logScanStage(scanReqId, scanStartMs, '[SCAN-ERROR]', { errorCode: 'INVALID_PROVIDER', status: 400 }, logFn);
          return sendError(res, 400, 'INVALID_PROVIDER', 'Provider AI tidak dikenal.', null, scanReqId);
        }
        if (!Array.isArray(rows) || !rows.length || rows.length > 200) {
          logScanStage(scanReqId, scanStartMs, '[SCAN-ERROR]', { errorCode: 'INVALID_ROWS', status: 400 }, logFn);
          return sendError(res, 400, 'INVALID_ROWS', 'Daftar transaksi mutasi bank harus berisi 1 sampai 200 baris.', null, scanReqId);
        }
        for (let i = 0; i < rows.length; i += 1) {
          const r = rows[i];
          if (!r || typeof r !== 'object' || String(r.keterangan || '').length > 500) {
            return sendError(res, 400, 'INVALID_ROWS', 'Format baris mutasi bank tidak valid.', null, scanReqId);
          }
        }
        if (!Array.isArray(coa) || !coa.length || coa.length > 500) {
          return sendError(res, 400, 'INVALID_COA', 'Daftar COA aktif tidak valid.', null, scanReqId);
        }

        logScanStage(scanReqId, scanStartMs, '[REQUEST-BODY-RECEIVED]', { bytes: rawBytes, rowCount: rows.length }, logFn);
        const reqCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const deadlineMs = Number(opts.bankDeadlineMs) > 0 ? Number(opts.bankDeadlineMs) : 80000;
        const deadlineTimer = reqCtrl ? setTimeout(() => reqCtrl.abort(), deadlineMs) : null;
        const onClose = () => {
          if (reqCtrl && !res.writableEnded) reqCtrl.abort();
        };
        req.on('close', onClose);
        try {
          const aiRes = await AIMod.analyzeBankMutationsWithAI({
            rows,
            coa,
            sektor: String(sektor || 'dagang'),
            pkp: pkp !== false,
            provider: provider || 'gemini',
            keys: getKeys(),
            models: getModels(),
            fetchImpl,
            timeoutMs: opts.providerTimeoutMs || AIMod.DEFAULT_BANK_TIMEOUT_MS,
            deadlineMs,
            signal: reqCtrl ? reqCtrl.signal : undefined,
            retryOpts: opts.retryOpts,
            batchSize,
            onStage: (stage, meta) => logScanStage(scanReqId, scanStartMs, `[${stage}]`, meta, logFn)
          });
          logScanStage(scanReqId, scanStartMs, '[HTTP-RESPONSE-SENT]', {
            status: 200,
            ok: true,
            usedProvider: aiRes.usedProvider,
            isFallback: aiRes.isFallback,
            batches: aiRes.batches
          }, logFn);
          return sendJson(res, 200, { ok: true, requestId: scanReqId, data: aiRes });
        } finally {
          if (deadlineTimer) clearTimeout(deadlineTimer);
          req.removeListener('close', onClose);
        }
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Method tidak diizinkan.');
      }

      if (hosted) return sendError(res, 404, 'NOT_FOUND', 'Alamat API tidak ditemukan.');

      const target = resolveSafeStaticPath(rootDir, pathname);
      if (!target || target.blocked) {
        res.writeHead(403, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Akses ditolak.');
      }

      fs.stat(target.fullPath, (err, stat) => {
        if (err || !stat.isFile()) {
          res.writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
          return res.end('Berkas tidak ditemukan.');
        }
        const ext = path.extname(target.fullPath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': contentType });
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(target.fullPath).pipe(res);
      });
    } catch (err) {
      const keys = Object.values(getKeys());
      const cls = AIMod.classifyAIError(err, keys);
      if (scanReqId) {
        logScanStage(scanReqId, scanStartMs, '[SCAN-ERROR]', { errorCode: cls.code, status: cls.httpStatus }, logFn);
      }
      sendError(res, cls.httpStatus, cls.code, cls.message, null, scanReqId || undefined);
      if (scanReqId) {
        logScanStage(scanReqId, scanStartMs, '[HTTP-RESPONSE-SENT]', { status: cls.httpStatus, ok: false }, logFn);
      }
    }
  };
}

/* Tanpa DATABASE_URL: aplikasi lokal dengan IndexedDB. Dengan DATABASE_URL: akun dan buku lewat /api/app/*. */
function createAppServer(options) {
  const opts = options || {};
  const fileEnv = loadEnvFile(path.join(path.resolve(opts.rootDir || __dirname), '.env'));
  const env = { ...fileEnv, ...(opts.env || process.env) };
  let loading = null;
  const appApi = () => (loading ||= import('./server/app-api.mjs').then(({ createAppApi }) => createAppApi({ env, pool: opts.pool })));
  const serverMode = Boolean(opts.pool || env.DATABASE_URL);
  const handle = createRequestHandler({ ...opts, ...(serverMode ? { authorize: async req => (await appApi()).authorizeAi(req) } : {}) });
  return http.createServer(async (req, res) => {
    if (!String(req.url).startsWith('/api/app/')) return handle(req, res);
    if (!serverMode) return sendJson(res, 200, { ok: true, mode: 'lokal' });
    try {
      return (await appApi()).handle(req, res);
    } catch (error) {
      console.error('Mode server gagal dimuat:', error.code || error.name);
      return sendError(res, 503, 'SERVER_NOT_READY', 'Mode server belum siap. Jalankan npm install dulu.');
    }
  });
}

if (require.main === module) {
  const fileEnv = loadEnvFile(path.join(__dirname, '.env'));
  const mergedEnv = { ...fileEnv, ...process.env };
  const port = Number(mergedEnv.PORT) || 3000;
  const host = mergedEnv.HOST || '127.0.0.1';
  const server = createAppServer({ rootDir: __dirname, env: mergedEnv });
  server.listen(port, host, () => {
    const active = [];
    if (mergedEnv.GEMINI_API_KEY) active.push('Gemini');
    if (mergedEnv.OPENROUTER_API_KEY) active.push('OpenRouter');
    console.log(`Simulasi Pembukuan Pajak berjalan di http://${host}:${port}`);
    console.log(`Provider AI (.env): ${active.length ? active.join(', ') : 'Belum dikonfigurasi (isi .env atau pakai Pengaturan AI di browser)'}`);
  });
}

module.exports = { createAppServer, createRequestHandler, sendJson, sendError, isSameSiteOrigin, clientAddress, loadEnvFile, resolveSafeStaticPath };
