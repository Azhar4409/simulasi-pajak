/* Modul AI Multi-Provider (Gemini + OpenRouter) & Audit Forensik Nota (port dari smartprocure-ai). */
(function (root) {
  'use strict';

  const AI_LS_KEY = 'pembukuan-pajak-ai-cfg-v1';
  const PROVIDER_ORDER = ['gemini', 'openrouter'];
  const ROUNDING_THRESHOLD = 5;
  const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
  const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
  const DEFAULT_MODELS = {
    gemini: 'gemini-2.5-flash',
    openrouter: 'openrouter/free'
  };
  const DEFAULT_VISION_TIMEOUT_MS = 25000;
  const DEFAULT_CHAT_TIMEOUT_MS = 20000;
  const CLIENT_VISION_TIMEOUT_MS = 60000;
  const CLIENT_CHAT_TIMEOUT_MS = 45000;
  const BANK_BATCH_SIZE = 15;
  const DEFAULT_BANK_TIMEOUT_MS = 30000;
  const CLIENT_BANK_TIMEOUT_MS = 90000;
  const MAX_CONCURRENT_REQUESTS = 3;
  const BANK_TX_TYPES = [
    'Penerimaan pelanggan',
    'Pelunasan piutang',
    'Pembayaran supplier',
    'Pembayaran utang',
    'Beban operasional',
    'Pembelian aset',
    'Transfer antar rekening',
    'Setoran modal',
    'Pinjaman',
    'Pajak',
    'Biaya administrasi bank',
    'Bunga bank',
    'Penarikan pribadi/prive',
    'Transaksi lain atau tidak diketahui'
  ];

  let serverStatus = null;
  let activeRequestCount = 0;
  const requestQueue = [];

  function sanitizeErrorText(text, secrets) {
    let out = String(text || '');
    if (!out) return '';
    if (Array.isArray(secrets)) {
      for (let i = 0; i < secrets.length; i += 1) {
        const s = String(secrets[i] || '').trim();
        if (s.length >= 4) {
          out = out.split(s).join('[REDACTED_KEY]');
        }
      }
    }
    out = out
      .replace(/AIza[0-9A-Za-z\-_]{15,}/g, '[REDACTED_KEY]')
      .replace(/sk-or-[0-9A-Za-z\-_]{8,}/g, '[REDACTED_KEY]')
      .replace(/Bearer\s+[A-Za-z0-9._\-+/=]+/gi, 'Bearer [REDACTED]')
      .replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]')
      .replace(/data:image\/[^;\s"']+;base64,[A-Za-z0-9+/=]+/gi, '[REDACTED_IMAGE]')
      .replace(/\b\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}\b/g, '[REDACTED_NPWP]')
      .replace(/\b\d{15,16}\b/g, '[REDACTED_NPWP]');
    return out;
  }

  function makeTaggedError(message, code, httpStatus) {
    const err = new Error(message);
    if (code) err.code = code;
    if (httpStatus) {
      err.httpStatus = httpStatus;
      err.status = httpStatus;
    }
    return err;
  }

  function classifyAIError(err, secrets) {
    const rawMsg = sanitizeErrorText((err && err.message) || String(err || ''), secrets);
    const msgLower = rawMsg.toLowerCase();
    const errCode = String((err && err.code) || '').toUpperCase();
    const status = Number((err && (err.httpStatus || err.status || err.statusCode)) || 0);

    if (errCode === 'CLIENT_ABORTED') {
      return { httpStatus: 499, code: 'CLIENT_ABORTED', message: 'Permintaan dibatalkan oleh klien.' };
    }
    if (errCode === 'PAYLOAD_TOO_LARGE' || status === 413) {
      return { httpStatus: 413, code: 'PAYLOAD_TOO_LARGE', message: rawMsg || 'Ukuran berkas melebihi batas maksimum.' };
    }
    if (errCode === 'INVALID_IMAGE' || status === 400) {
      return { httpStatus: 400, code: errCode || 'INVALID_REQUEST', message: rawMsg || 'Permintaan tidak valid.' };
    }
    if (status === 415) {
      return { httpStatus: 415, code: 'UNSUPPORTED_MEDIA_TYPE', message: rawMsg || 'Content-Type harus application/json.' };
    }
    if (errCode === 'AI_PROVIDER_TIMEOUT' || errCode === 'ETIMEDOUT' || errCode === 'UND_ERR_CONNECT_TIMEOUT' || (err && err.name === 'AbortError') || msgLower.includes('timeout') || msgLower.includes('timed out') || msgLower.includes('batas waktu')) {
      return { httpStatus: 504, code: 'AI_PROVIDER_TIMEOUT', message: 'Provider AI tidak merespons dalam batas waktu.' };
    }
    if (errCode === 'AI_AUTH_FAILED' || status === 401 || status === 403) {
      return { httpStatus: 502, code: 'AI_AUTH_FAILED', message: 'Autentikasi provider AI gagal. Periksa API Key.' };
    }
    if (errCode === 'AI_RATE_LIMIT' || status === 429) {
      return { httpStatus: 429, code: 'AI_RATE_LIMIT', message: 'Batas permintaan (rate limit) provider AI tercapai. Coba lagi sebentar.' };
    }
    if (errCode === 'AI_INVALID_RESPONSE' || msgLower.includes('invalid json from ai') || msgLower.includes('tidak mengembalikan respons teks') || msgLower.includes('tidak mengembalikan jawaban teks') || msgLower.includes('format json hasil ekstraksi')) {
      return { httpStatus: 502, code: 'AI_INVALID_RESPONSE', message: 'Provider AI mengembalikan respons tidak valid.' };
    }
    if (errCode === 'AI_NOT_CONFIGURED' || msgLower.includes('belum tersedia') || msgLower.includes('belum dikonfigurasi') || msgLower.includes('tidak ada api key')) {
      return { httpStatus: 503, code: 'AI_NOT_CONFIGURED', message: 'Provider AI belum dikonfigurasi.' };
    }
    if (errCode === 'AI_PROVIDER_UNAVAILABLE' || [500, 502, 503, 504].includes(status)) {
      return { httpStatus: 503, code: 'AI_PROVIDER_UNAVAILABLE', message: 'Provider AI sedang sibuk atau tidak tersedia sementara.' };
    }
    if (['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN'].includes(errCode) || msgLower.includes('fetch failed') || msgLower.includes('network')) {
      return { httpStatus: 502, code: 'AI_NETWORK_ERROR', message: 'Gagal terhubung ke server provider AI.' };
    }
    return { httpStatus: 500, code: 'AI_INTERNAL_ERROR', message: rawMsg || 'Terjadi kesalahan internal saat memproses permintaan AI.' };
  }

  function defaultConfig() {
    return {
      provider: 'gemini',
      mode: 'auto',
      geminiKey: '',
      openrouterKey: '',
      geminiModel: DEFAULT_MODELS.gemini,
      openrouterModel: DEFAULT_MODELS.openrouter
    };
  }

  function loadConfig() {
    const def = defaultConfig();
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return def;
      const raw = localStorage.getItem(AI_LS_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return def;
      return {
        provider: PROVIDER_ORDER.includes(parsed.provider) ? parsed.provider : def.provider,
        mode: ['auto', 'server', 'browser'].includes(parsed.mode) ? parsed.mode : def.mode,
        geminiKey: String(parsed.geminiKey || '').trim(),
        openrouterKey: String(parsed.openrouterKey || '').trim(),
        geminiModel: String(parsed.geminiModel || def.geminiModel).trim() || def.geminiModel,
        openrouterModel: String(parsed.openrouterModel || def.openrouterModel).trim() || def.openrouterModel
      };
    } catch (e) {
      return def;
    }
  }

  function saveConfig(cfg) {
    const def = defaultConfig();
    const cur = loadConfig();
    const next = {
      provider: PROVIDER_ORDER.includes(cfg && cfg.provider) ? cfg.provider : cur.provider,
      mode: cfg && ['auto', 'server', 'browser'].includes(cfg.mode) ? cfg.mode : cur.mode,
      geminiKey: cfg && cfg.geminiKey !== undefined ? String(cfg.geminiKey || '').trim() : cur.geminiKey,
      openrouterKey: cfg && cfg.openrouterKey !== undefined ? String(cfg.openrouterKey || '').trim() : cur.openrouterKey,
      geminiModel: cfg && cfg.geminiModel !== undefined ? (String(cfg.geminiModel || '').trim() || def.geminiModel) : cur.geminiModel,
      openrouterModel: cfg && cfg.openrouterModel !== undefined ? (String(cfg.openrouterModel || '').trim() || def.openrouterModel) : cur.openrouterModel
    };
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(AI_LS_KEY, JSON.stringify(next));
      }
    } catch (e) { }
    return next;
  }

  function clearKeys() {
    const next = saveConfig({ geminiKey: '', openrouterKey: '' });
    return next;
  }

  /* ===== JSON Parser & Repair ===== */
  function safeParseAIJson(raw) {
    if (typeof raw !== 'string' || !raw.trim()) {
      throw new Error('AI tidak mengembalikan respons teks.');
    }

    let cleaned = raw.trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();

    const firstObject = cleaned.indexOf('{');
    const firstArray = cleaned.indexOf('[');
    const startCandidates = [firstObject, firstArray].filter(v => v >= 0);
    if (startCandidates.length > 0) cleaned = cleaned.slice(Math.min(...startCandidates));

    try {
      return JSON.parse(cleaned);
    } catch (initialError) {
      let repaired = cleaned
        .replace(/,\s*([\]}])/g, '$1')
        .replace(/[\u0000-\u001F]+/g, ' ')
        .trim();

      const stack = [];
      let inString = false;
      let escaped = false;
      for (let i = 0; i < repaired.length; i += 1) {
        const ch = repaired[i];
        if (inString) {
          if (escaped) escaped = false;
          else if (ch === '\\') escaped = true;
          else if (ch === '"') inString = false;
        } else if (ch === '"') {
          inString = true;
        } else if (ch === '{' || ch === '[') {
          stack.push(ch);
        } else if (ch === '}' && stack[stack.length - 1] === '{') {
          stack.pop();
        } else if (ch === ']' && stack[stack.length - 1] === '[') {
          stack.pop();
        }
      }

      if (inString) repaired += '"';
      while (stack.length > 0) {
        const opening = stack.pop();
        repaired += opening === '{' ? '}' : ']';
      }

      try {
        return JSON.parse(repaired);
      } catch (repairError) {
        throw new Error(`Invalid JSON from AI: ${repairError.message}`);
      }
    }
  }

  /* ===== Retry with Exponential Backoff ===== */
  function getRetryCode(error) {
    const candidates = [
      error && error.status,
      error && error.statusCode,
      error && error.response && error.response.status,
      error && error.error && error.error.status,
      error && error.error && error.error.code,
      error && error.code
    ];
    for (let i = 0; i < candidates.length; i += 1) {
      const n = Number(candidates[i]);
      if (Number.isInteger(n) && n > 0) return n;
    }
    return 0;
  }

  function isRetryableError(error) {
    const code = getRetryCode(error);
    const message = String((error && error.message) || '').toLowerCase();
    const errorCode = String((error && error.code) || '').toUpperCase();
    return (
      [429, 500, 502, 503, 504].includes(code) ||
      ['ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT'].includes(errorCode) ||
      (error && error.name === 'AbortError') ||
      message.includes('network') ||
      message.includes('fetch failed') ||
      message.includes('timed out') ||
      message.includes('timeout')
    );
  }

  async function withRetry(operation, opts) {
    const o = opts || {};
    const maxAttempts = o.maxAttempts || 3;
    const baseDelayMs = typeof o.baseDelayMs === 'number' ? o.baseDelayMs : 500;
    const retryOnTimeout = o.retryOnTimeout !== false;
    const signal = o.signal || null;
    const deadlineAt = Number(o.deadlineAt) || 0;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      if (signal && signal.aborted) {
        throw makeTaggedError('Permintaan dibatalkan oleh klien.', 'CLIENT_ABORTED', 499);
      }
      try {
        return await operation(attempt);
      } catch (error) {
        const errCode = String((error && error.code) || '').toUpperCase();
        if (errCode === 'CLIENT_ABORTED' || (signal && signal.aborted)) throw error;
        const isTimeout = errCode === 'ETIMEDOUT' || errCode === 'AI_PROVIDER_TIMEOUT' || (error && error.name === 'AbortError');
        if (!retryOnTimeout && isTimeout) throw error;
        if (attempt === maxAttempts || !isRetryableError(error)) throw error;
        if (deadlineAt && (deadlineAt - Date.now()) < 2000) throw error;
        const baseDelay = baseDelayMs * (2 ** (attempt - 1));
        const jitter = baseDelayMs > 0 ? Math.floor(Math.random() * Math.min(250, baseDelayMs)) : 0;
        await new Promise(resolve => setTimeout(resolve, baseDelay + jitter));
      }
    }
  }

  async function withConcurrency(operation, opts) {
    const o = opts || {};
    const limit = Math.max(1, Math.min(10, Number(o.limit) || MAX_CONCURRENT_REQUESTS));
    if (activeRequestCount >= limit) {
      await new Promise(resolve => requestQueue.push(resolve));
    }
    activeRequestCount += 1;
    try {
      return await operation();
    } finally {
      activeRequestCount -= 1;
      const next = requestQueue.shift();
      if (next) next();
    }
  }

  function shouldFallbackToProvider(error) {
    const cls = classifyAIError(error);
    return [
      'AI_PROVIDER_TIMEOUT',
      'AI_RATE_LIMIT',
      'AI_PROVIDER_UNAVAILABLE',
      'AI_NETWORK_ERROR',
      'AI_INVALID_RESPONSE'
    ].includes(cls.code);
  }

  /* ===== Image Validation & SHA-256 Hash ===== */
  function parseDataUrl(dataUrl) {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
      throw makeTaggedError('Berkas harus berupa data URL gambar.', 'INVALID_IMAGE', 400);
    }
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx < 0) throw makeTaggedError('Format data URL gambar tidak valid.', 'INVALID_IMAGE', 400);
    const meta = dataUrl.slice(5, commaIdx);
    const base64 = dataUrl.slice(commaIdx + 1).replace(/\s+/g, '');
    if (!/;base64$/i.test(meta)) {
      throw makeTaggedError('Data URL gambar harus menggunakan encoding base64.', 'INVALID_IMAGE', 400);
    }
    const mimeType = meta.split(';')[0].trim().toLowerCase();
    if (!ALLOWED_MIMES.includes(mimeType)) {
      throw makeTaggedError(`MIME type tidak didukung (${mimeType || 'tidak diketahui'}). Hanya JPEG, PNG, WebP.`, 'INVALID_IMAGE', 400);
    }
    if (!base64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
      throw makeTaggedError('Encoding base64 gambar tidak valid.', 'INVALID_IMAGE', 400);
    }
    const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
    const byteSize = Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
    if (byteSize <= 0) {
      throw makeTaggedError('Data gambar kosong.', 'INVALID_IMAGE', 400);
    }
    if (byteSize > MAX_IMAGE_BYTES) {
      const mb = (byteSize / (1024 * 1024)).toFixed(2);
      throw makeTaggedError(`Ukuran file terlalu besar (${mb} MB). Maksimum 4 MB.`, 'PAYLOAD_TOO_LARGE', 413);
    }
    if (base64.length % 4 !== 0) {
      throw makeTaggedError('Encoding base64 gambar tidak valid.', 'INVALID_IMAGE', 400);
    }
    return { mimeType, base64, byteSize };
  }

  function base64ToUint8Array(base64) {
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(base64, 'base64'));
    }
    const bin = atob(base64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  async function computeDataUrlHash(dataUrl) {
    try {
      const { base64 } = parseDataUrl(dataUrl);
      if (typeof require === 'function') {
        try {
          const cryptoNode = require('crypto');
          if (cryptoNode && typeof cryptoNode.createHash === 'function') {
            return cryptoNode.createHash('sha256').update(Buffer.from(base64, 'base64')).digest('hex');
          }
        } catch (e) { }
      }
      if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
        const bytes = base64ToUint8Array(base64);
        const digest = await crypto.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { }
    return '';
  }

  /* ===== Direct REST Provider Callers ===== */
  function resolveFetch(fetchImpl) {
    const fn = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!fn) throw new Error('fetch tidak tersedia di lingkungan ini.');
    return fn;
  }

  async function fetchWithTimeout(fetchFn, url, init, timeoutMs, parentSignal) {
    const ms = Number(timeoutMs) > 0 ? Number(timeoutMs) : DEFAULT_CHAT_TIMEOUT_MS;
    if (parentSignal && parentSignal.aborted) {
      throw makeTaggedError('Permintaan dibatalkan oleh klien.', 'CLIENT_ABORTED', 499);
    }
    if (typeof AbortController === 'undefined') {
      return fetchFn(url, init);
    }
    const ctrl = new AbortController();
    const reqInit = { ...(init || {}), signal: ctrl.signal };
    let timedOut = false;
    let clientAborted = false;
    const onParentAbort = () => {
      clientAborted = true;
      ctrl.abort();
    };
    if (parentSignal && typeof parentSignal.addEventListener === 'function') {
      parentSignal.addEventListener('abort', onParentAbort, { once: true });
    }
    const timer = setTimeout(() => {
      timedOut = true;
      ctrl.abort();
    }, ms);
    try {
      return await fetchFn(url, reqInit);
    } catch (err) {
      if (clientAborted || (parentSignal && parentSignal.aborted)) {
        throw makeTaggedError('Permintaan dibatalkan oleh klien.', 'CLIENT_ABORTED', 499);
      }
      if (timedOut || (err && err.name === 'AbortError')) {
        throw makeTaggedError('Permintaan ke provider AI melebihi batas waktu (timeout).', 'ETIMEDOUT', 504);
      }
      throw err;
    } finally {
      clearTimeout(timer);
      if (parentSignal && typeof parentSignal.removeEventListener === 'function') {
        parentSignal.removeEventListener('abort', onParentAbort);
      }
    }
  }

  function extractOpenRouterText(json) {
    const content = json && json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      return content.map(part => {
        if (typeof part === 'string') return part;
        if (part && typeof part.text === 'string') return part.text;
        return '';
      }).join('');
    }
    return '';
  }

  async function readErrorResponse(res, fallbackMsg, secrets) {
    let detail = '';
    try {
      const txt = await res.text();
      if (txt) {
        try {
          const j = JSON.parse(txt);
          detail = (j && j.error && (j.error.message || j.error)) || j.message || txt;
        } catch (e) {
          detail = txt;
        }
      }
    } catch (e) { }
    const cleanDetail = sanitizeErrorText(detail, secrets).slice(0, 240);
    const err = new Error(`${fallbackMsg} (HTTP ${res.status})${cleanDetail ? ': ' + cleanDetail : ''}`);
    err.status = res.status;
    return err;
  }

  async function callGeminiVision({ apiKey, model, base64Image, mimeType, systemPrompt, userText, fetchImpl, timeoutMs, signal }) {
    if (!apiKey) throw makeTaggedError('GEMINI_API_KEY belum tersedia.', 'AI_NOT_CONFIGURED', 503);
    const f = resolveFetch(fetchImpl);
    const chosenModel = model || DEFAULT_MODELS.gemini;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chosenModel)}:generateContent`;
    const body = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { mimeType: mimeType || 'image/jpeg', data: base64Image } },
            { text: userText || 'Ekstrak data finansial dari gambar nota ini secara forensik ke skema JSON yang ditentukan.' }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    };
    const res = await fetchWithTimeout(f, url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(body)
    }, timeoutMs || DEFAULT_VISION_TIMEOUT_MS, signal);
    if (!res.ok) throw await readErrorResponse(res, 'Gemini Vision gagal', [apiKey]);
    const json = await res.json();
    if (json && json.error) {
      const err = new Error(`Gemini Vision gagal: ${sanitizeErrorText(json.error.message || json.error, [apiKey]).slice(0, 240)}`);
      err.status = Number(json.error.code) || 502;
      throw err;
    }
    const parts = json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts;
    const text = Array.isArray(parts) ? parts.map(p => p && p.text ? p.text : '').join('') : '';
    if (!text) throw makeTaggedError('Gemini tidak mengembalikan respons teks.', 'AI_INVALID_RESPONSE', 502);
    return text;
  }

  async function callOpenRouterVision({ apiKey, model, base64Image, mimeType, systemPrompt, userText, referer, fetchImpl, timeoutMs, signal }) {
    if (!apiKey) throw makeTaggedError('OPENROUTER_API_KEY belum tersedia.', 'AI_NOT_CONFIGURED', 503);
    const f = resolveFetch(fetchImpl);
    const chosenModel = model || DEFAULT_MODELS.openrouter;
    const res = await fetchWithTimeout(f, 'https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': referer || (typeof location !== 'undefined' && location.origin ? location.origin : 'http://localhost:3000'),
        'X-Title': 'Simulasi Pembukuan Pajak'
      },
      body: JSON.stringify({
        model: chosenModel,
        temperature: 0.1,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              { type: 'text', text: userText || 'Ekstrak nota ini dan kembalikan JSON murni.' },
              { type: 'image_url', image_url: { url: `data:${mimeType || 'image/jpeg'};base64,${base64Image}` } }
            ]
          }
        ]
      })
    }, timeoutMs || DEFAULT_VISION_TIMEOUT_MS, signal);
    if (!res.ok) throw await readErrorResponse(res, 'OpenRouter Vision gagal', [apiKey]);
    const json = await res.json();
    if (json && json.error) {
      const err = new Error(`OpenRouter Vision gagal: ${sanitizeErrorText(json.error.message || json.error, [apiKey]).slice(0, 240)}`);
      err.status = Number(json.error.code) || 502;
      throw err;
    }
    const text = extractOpenRouterText(json);
    if (!text) throw makeTaggedError('OpenRouter tidak mengembalikan respons teks.', 'AI_INVALID_RESPONSE', 502);
    return text;
  }

  async function callGeminiChat({ apiKey, model, systemPrompt, history, fetchImpl, timeoutMs, signal, responseMimeType, temperature }) {
    if (!apiKey) throw makeTaggedError('GEMINI_API_KEY belum tersedia.', 'AI_NOT_CONFIGURED', 503);
    const f = resolveFetch(fetchImpl);
    const chosenModel = model || DEFAULT_MODELS.gemini;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chosenModel)}:generateContent`;
    const contents = (Array.isArray(history) ? history : []).map(m => ({
      role: m.role === 'assistant' || m.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(m.content || '') }]
    }));
    const genCfg = { temperature: typeof temperature === 'number' ? temperature : 0.2 };
    if (responseMimeType) genCfg.responseMimeType = responseMimeType;
    const body = {
      systemInstruction: { parts: [{ text: systemPrompt || '' }] },
      contents,
      generationConfig: genCfg
    };
    const res = await fetchWithTimeout(f, url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(body)
    }, timeoutMs || DEFAULT_CHAT_TIMEOUT_MS, signal);
    if (!res.ok) throw await readErrorResponse(res, 'Gemini Chat gagal', [apiKey]);
    const json = await res.json();
    if (json && json.error) {
      const err = new Error(`Gemini Chat gagal: ${sanitizeErrorText(json.error.message || json.error, [apiKey]).slice(0, 240)}`);
      err.status = Number(json.error.code) || 502;
      throw err;
    }
    const parts = json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts;
    const text = Array.isArray(parts) ? parts.map(p => p && p.text ? p.text : '').join('') : '';
    if (!text) throw makeTaggedError('Gemini tidak mengembalikan jawaban teks.', 'AI_INVALID_RESPONSE', 502);
    return text;
  }

  async function callOpenRouterChat({ apiKey, model, systemPrompt, history, referer, fetchImpl, timeoutMs, signal }) {
    if (!apiKey) throw makeTaggedError('OPENROUTER_API_KEY belum tersedia.', 'AI_NOT_CONFIGURED', 503);
    const f = resolveFetch(fetchImpl);
    const chosenModel = model || DEFAULT_MODELS.openrouter;
    const messages = [];
    if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
    for (const m of Array.isArray(history) ? history : []) {
      messages.push({
        role: m.role === 'assistant' || m.role === 'model' ? 'assistant' : 'user',
        content: String(m.content || '')
      });
    }
    const res = await fetchWithTimeout(f, 'https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': referer || (typeof location !== 'undefined' && location.origin ? location.origin : 'http://localhost:3000'),
        'X-Title': 'Simulasi Pembukuan Pajak'
      },
      body: JSON.stringify({
        model: chosenModel,
        temperature: 0.2,
        messages
      })
    }, timeoutMs || DEFAULT_CHAT_TIMEOUT_MS, signal);
    if (!res.ok) throw await readErrorResponse(res, 'OpenRouter Chat gagal', [apiKey]);
    const json = await res.json();
    if (json && json.error) {
      const err = new Error(`OpenRouter Chat gagal: ${sanitizeErrorText(json.error.message || json.error, [apiKey]).slice(0, 240)}`);
      err.status = Number(json.error.code) || 502;
      throw err;
    }
    const text = extractOpenRouterText(json);
    if (!text) throw makeTaggedError('OpenRouter tidak mengembalikan jawaban teks.', 'AI_INVALID_RESPONSE', 502);
    return text;
  }

  /* ===== Multi-Provider Fallback Orchestrators ===== */
  async function extractInvoiceWithAI({ base64Image, mimeType, prompt, provider, keys, models, fetchImpl, retryOpts, timeoutMs, signal, deadlineMs, onStage }) {
    const selected = PROVIDER_ORDER.includes(provider) ? provider : 'gemini';
    const fallbackOrder = [selected, ...PROVIDER_ORDER.filter(p => p !== selected)];
    const callerMap = { gemini: callGeminiVision, openrouter: callOpenRouterVision };
    const cfgModels = models || DEFAULT_MODELS;
    const secrets = [keys && keys.gemini, keys && keys.openrouter].filter(Boolean);
    const deadlineAt = Number(deadlineMs) > 0 ? Date.now() + Number(deadlineMs) : 0;
    const emit = typeof onStage === 'function' ? onStage : () => {};
    const mergedRetry = { maxAttempts: 2, baseDelayMs: 500, retryOnTimeout: false, ...(retryOpts || {}), signal, deadlineAt };

    let lastError = null;
    for (let i = 0; i < fallbackOrder.length; i += 1) {
      if (signal && signal.aborted) {
        throw makeTaggedError('Permintaan dibatalkan oleh klien.', 'CLIENT_ABORTED', 499);
      }
      const candidate = fallbackOrder[i];
      const apiKey = keys && keys[candidate] ? String(keys[candidate]).trim() : '';
      if (!apiKey) continue;
      const model = cfgModels[candidate] || DEFAULT_MODELS[candidate];
      const remaining = deadlineAt ? Math.max(1000, deadlineAt - Date.now()) : 0;
      const reqTimeout = remaining ? Math.min(timeoutMs || DEFAULT_VISION_TIMEOUT_MS, remaining) : (timeoutMs || DEFAULT_VISION_TIMEOUT_MS);
      emit('PROVIDER-SELECTED', { provider: candidate, model, isFallback: candidate !== selected });
      try {
        const result = await withConcurrency(() => withRetry(async attempt => {
          emit('PROVIDER-REQUEST-SENT', { provider: candidate, model, attempt });
          const rawText = await callerMap[candidate]({ apiKey, model, base64Image, mimeType, systemPrompt: prompt, fetchImpl, timeoutMs: reqTimeout, signal });
          emit('PROVIDER-RESPONSE-RECEIVED', { provider: candidate, model, attempt, ok: true });
          let parsed;
          try {
            parsed = safeParseAIJson(rawText);
          } catch (parseErr) {
            throw makeTaggedError(parseErr.message, 'AI_INVALID_RESPONSE', 502);
          }
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw makeTaggedError('Format JSON hasil ekstraksi nota tidak valid.', 'AI_INVALID_RESPONSE', 502);
          }
          return { rawText, parsed };
        }, mergedRetry), { limit: mergedRetry.concurrentLimit });
        return {
          rawText: result.rawText,
          parsed: result.parsed,
          usedProvider: candidate,
          isFallback: candidate !== selected,
          model
        };
      } catch (err) {
        lastError = err;
        const cls = classifyAIError(err, secrets);
        emit('PROVIDER-RESPONSE-RECEIVED', { provider: candidate, model, ok: false, errorCode: cls.code, status: cls.httpStatus });
        if (cls.code === 'CLIENT_ABORTED') throw err;
        if (!shouldFallbackToProvider(err)) {
          throw makeTaggedError(cls.message, cls.code, cls.httpStatus);
        }
      }
    }
    const finalCls = classifyAIError(lastError || makeTaggedError('Tidak ada API Key yang tersedia.', 'AI_NOT_CONFIGURED', 503), secrets);
    throw makeTaggedError(`Semua provider AI tidak tersedia atau gagal. ${finalCls.message}`, finalCls.code, finalCls.httpStatus);
  }

  async function askTaxWithAI({ systemPrompt, history, provider, keys, models, fetchImpl, retryOpts, timeoutMs, signal, deadlineMs }) {
    const selected = PROVIDER_ORDER.includes(provider) ? provider : 'gemini';
    const fallbackOrder = [selected, ...PROVIDER_ORDER.filter(p => p !== selected)];
    const callerMap = { gemini: callGeminiChat, openrouter: callOpenRouterChat };
    const cfgModels = models || DEFAULT_MODELS;
    const secrets = [keys && keys.gemini, keys && keys.openrouter].filter(Boolean);
    const deadlineAt = Number(deadlineMs) > 0 ? Date.now() + Number(deadlineMs) : 0;
    const mergedRetry = { maxAttempts: 2, baseDelayMs: 500, retryOnTimeout: false, ...(retryOpts || {}), signal, deadlineAt };

    let lastError = null;
    for (let i = 0; i < fallbackOrder.length; i += 1) {
      if (signal && signal.aborted) {
        throw makeTaggedError('Permintaan dibatalkan oleh klien.', 'CLIENT_ABORTED', 499);
      }
      const candidate = fallbackOrder[i];
      const apiKey = keys && keys[candidate] ? String(keys[candidate]).trim() : '';
      if (!apiKey) continue;
      const model = cfgModels[candidate] || DEFAULT_MODELS[candidate];
      const remaining = deadlineAt ? Math.max(1000, deadlineAt - Date.now()) : 0;
      const reqTimeout = remaining ? Math.min(timeoutMs || DEFAULT_CHAT_TIMEOUT_MS, remaining) : (timeoutMs || DEFAULT_CHAT_TIMEOUT_MS);
      try {
        const text = await withConcurrency(() => withRetry(
          () => callerMap[candidate]({ apiKey, model, systemPrompt, history, fetchImpl, timeoutMs: reqTimeout, signal }),
          mergedRetry
        ), { limit: mergedRetry.concurrentLimit });
        return {
          text,
          usedProvider: candidate,
          isFallback: candidate !== selected,
          model
        };
      } catch (err) {
        lastError = err;
        if (String(err && err.code) === 'CLIENT_ABORTED') throw err;
        if (!shouldFallbackToProvider(err)) {
          const cls = classifyAIError(err, secrets);
          throw makeTaggedError(cls.message, cls.code, cls.httpStatus);
        }
      }
    }
    const finalCls = classifyAIError(lastError || makeTaggedError('Tidak ada API Key yang tersedia.', 'AI_NOT_CONFIGURED', 503), secrets);
    throw makeTaggedError(`Semua provider AI tidak tersedia atau gagal. ${finalCls.message}`, finalCls.code, finalCls.httpStatus);
  }

  /* ===== Forensic Prompt & Post-Processing ===== */
  function buildScanNotaPrompt({ categories, year, companyContext }) {
    const yr = Number(year) || 2026;
    const catJson = JSON.stringify(categories || {});
    const ctxText = companyContext
      ? `Konteks Perusahaan: ${companyContext.nama || '-'}, Sektor: ${companyContext.sektor || 'dagang'}, PKP: ${companyContext.pkp !== false ? 'Ya' : 'Tidak'}.`
      : '';

    return `Anda adalah seorang Akuntan Forensik senior yang sangat teliti, skeptis, dan perfeksionis.
Tugas utama Anda adalah menganalisis gambar bukti pembayaran (nota, struk, kuitansi, atau faktur), melakukan audit visual mendalam untuk mendeteksi kecurangan/anomali/inkonsistensi matematis, dan mengekstrak seluruh informasi secara presisi untuk aplikasi pembukuan Indonesia.
${ctxText}

Pemetaan Kelompok & Kategori Transaksi yang Diizinkan (WAJIB pilih salah satu kunci "jenis" dan salah satu nilai "kat" yang persis ada pada daftar berikut):
${catJson}

ATURAN KOGNITIF & INTEGRITAS MATEMATIS (WAJIB DIPATUHI SECARA KETAT):
1. Nota retail Indonesia bersifat Tax-Inclusive: PPN sudah termasuk dalam total struk. JANGAN menambahkan PPN di atas Subtotal - Diskon.
   - Validasi net item: abs((subtotal - discount) - total_amount) <= 5.
   - Validasi breakdown pajak: abs(((dpp_ppn + ppn) + dpp_nonppn) - discount - total_amount) <= 5.
   - Jika discountTotal tidak diberikan atau bernilai 0, hitung total diskon dari daftar item: jumlah semua (quantity * unit_price - total_price) per item.
   - Jika selisih <= 5, jangan flag sebagai anomali karena ini toleransi pembulatan kasir / diskon kecil.
2. Deteksi perbedaan matematis ('discrepancy') pada setiap elemen angka di nota:
   - Hitung ulang setiap item: quantity * unit_price harus sama dengan total_price item tersebut.
   - Hitung ulang subtotal (jumlah seluruh total_price item) dan bandingkan dengan subtotal tercetak.
   - Jika terdapat perbedaan matematis > Rp 5, catat detail selisih di 'anomaly_detected'.
   - Jika perhitungan matematis bersih & konsisten, isi 'anomaly_detected' secara harfiah tepat: "Tidak ditemukan anomali."

KONTEKS TANGGAL TRANSAKSI:
3. Tahun berjalan saat ini adalah ${yr}.
4. Jika tanggal transaksi pada nota tidak mencantumkan tahun secara jelas, terpotong, buram, atau tidak terdeteksi, WAJIB menetapkan tahun ke ${yr}. Format tanggal harus selalu YYYY-MM-DD. Tanggal di nota Indonesia berurutan hari/bulan/tahun: 05/11/${yr} adalah 5 November, ditulis ${yr}-11-05.

KONTEKS CARA BAYAR ("metode_bayar"):
5. Isi hanya dari yang tertulis di nota: "tunai" (Tunai/Cash/Kembali), "transfer" (Transfer/TF/nomor rekening tujuan yang ditandai sudah dibayar), "kartu_debit", "kartu_kredit", "qris", "ewallet", atau "tempo" (Tempo/Kredit/Belum lunas/jatuh tempo).
6. Jika nota tidak menyebut cara bayarnya, WAJIB isi "tidak_jelas". JANGAN menebak. Salin tulisan yang menjadi dasarnya ke "bukti_bayar", atau kosongkan.

Kembalikan HANYA JSON murni (tanpa markdown) dengan skema berikut:
{
  "vendor": {"name": "string", "address": "string", "npwp": "string", "phone": "string"},
  "invoice_metadata": {"invoice_number": "string", "date": "YYYY-MM-DD"},
  "transaction": {"jenis": "Biaya|Pembelian Barang|Penjualan|Pendapatan Lain", "kat": "string", "lunas": true, "metode_bayar": "tunai|transfer|kartu_debit|kartu_kredit|qris|ewallet|tempo|tidak_jelas", "bukti_bayar": "string", "memo": "string"},
  "financial_summary": {"subtotal": 0, "tax_amount": 0, "discount": 0, "total_amount": 0, "dpp_ppn": 0, "ppn": 0, "dpp_nonppn": 0},
  "items": [{"sku_or_name": "string", "quantity": 1, "unit_price": 0, "total_price": 0}],
  "audit_notes": {"confidence_level": "HIGH|MEDIUM|LOW", "confidence_score": 85, "anomaly_detected": "string"}
}`;
  }

  /* cara bayar dari jawaban AI; yang tidak dikenal atau bertentangan dianggap tidak jelas, bukan ditebak */
  const PAYMENT_METHODS = ['tunai', 'transfer', 'kartu_debit', 'kartu_kredit', 'qris', 'ewallet', 'tempo'];
  function paymentMethod(value, lunas) {
    const key = String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
    const method = PAYMENT_METHODS.includes(key) ? key : { cash: 'tunai', debit: 'kartu_debit', kredit: 'tempo', e_wallet: 'ewallet' }[key] || '';
    if (lunas === false) return !method || method === 'tempo' ? 'tempo' : 'tidak_jelas';
    return method || 'tidak_jelas';
  }

  function parseNumber(value) {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    let s = String(value).replace(/[^\d,.\-]/g, '').trim();
    if (!s) return null;
    if (/,\d{1,2}$/.test(s) && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/,\d{1,2}$/.test(s)) s = s.replace(',', '.');
    else if (/\.\d{3}/.test(s)) s = s.replace(/\./g, '');
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  function clampInt(value) {
    if (value === null || value === undefined || Number.isNaN(value)) return 0;
    return Math.round(value);
  }

  const MONTH_MAP = {
    jan: 1, januari: 1, january: 1,
    feb: 2, februari: 2, february: 2,
    mar: 3, maret: 3, march: 3,
    apr: 4, april: 4,
    mei: 5, may: 5,
    jun: 6, juni: 6, june: 6,
    jul: 7, juli: 7, july: 7,
    agu: 8, agustus: 8, aug: 8, august: 8,
    sep: 9, september: 9,
    okt: 10, oktober: 10, oct: 10, october: 10,
    nov: 11, november: 11,
    des: 12, desember: 12, dec: 12, december: 12
  };

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function isValidMonthDay(mo, dy) {
    const m = Number(mo);
    const d = Number(dy);
    return Number.isInteger(m) && m >= 1 && m <= 12 && Number.isInteger(d) && d >= 1 && d <= 31;
  }

  function normalizeInvoiceDate(value, defaultYear) {
    const yr = Number(defaultYear) || 2026;
    if (!value || typeof value !== 'string') return `${yr}-01-01`;
    const cleaned = value.trim();

    let m = cleaned.match(/^(?:\?{4}|X{4}|x{4}|20\?\?|20XX|20xx)-(\d{1,2})-(\d{1,2})$/);
    if (m && isValidMonthDay(m[1], m[2])) return `${yr}-${pad2(m[1])}-${pad2(m[2])}`;

    m = cleaned.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m && isValidMonthDay(m[2], m[3])) return `${m[1]}-${pad2(m[2])}-${pad2(m[3])}`;

    m = cleaned.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](?:\?{2,4}|X{2,4}|x{2,4}|20\?\?|20XX|20xx)$/);
    if (m && isValidMonthDay(m[2], m[1])) return `${yr}-${pad2(m[2])}-${pad2(m[1])}`;

    m = cleaned.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
    if (m && isValidMonthDay(m[2], m[1])) return `${m[3]}-${pad2(m[2])}-${pad2(m[1])}`;

    m = cleaned.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2})$/);
    if (m && isValidMonthDay(m[2], m[1])) return `20${m[3]}-${pad2(m[2])}-${pad2(m[1])}`;

    m = cleaned.match(/^(\d{1,2})[\/\-.](\d{1,2})$/);
    if (m && isValidMonthDay(m[2], m[1])) return `${yr}-${pad2(m[2])}-${pad2(m[1])}`;

    m = cleaned.match(/^(\d{1,2})\s+([a-zA-Z]+)(?:\s+(\d{4}|\?{2,4}|X{2,4}|x{2,4}|20\?\?|20XX|20xx))?/);
    if (m) {
      const mo = MONTH_MAP[m[2].toLowerCase()];
      const yVal = m[3] && /^\d{4}$/.test(m[3]) ? m[3] : yr;
      if (mo && isValidMonthDay(mo, m[1])) return `${yVal}-${pad2(mo)}-${pad2(m[1])}`;
    }

    const parsed = new Date(cleaned);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    return `${yr}-01-01`;
  }

  function matchCategory(katRaw, list) {
    if (!Array.isArray(list) || !list.length) return '';
    const q = String(katRaw || '').trim().toLowerCase();
    if (!q) return list[0];
    const exact = list.find(x => String(x).toLowerCase() === q);
    if (exact) return exact;
    const partial = list.find(x => String(x).toLowerCase().includes(q) || q.includes(String(x).toLowerCase()));
    return partial || list[0];
  }

  function normalizeScanResult(extracted, opts) {
    const cfg = opts || {};
    const cats = cfg.categories || {};
    const yr = Number(cfg.year) || 2026;
    const ex = extracted && typeof extracted === 'object' ? extracted : {};

    const vendorObj = ex.vendor && typeof ex.vendor === 'object' ? ex.vendor : {};
    const metaObj = ex.invoice_metadata && typeof ex.invoice_metadata === 'object' ? ex.invoice_metadata : {};
    const trxObj = ex.transaction && typeof ex.transaction === 'object' ? ex.transaction : {};
    const finObj = ex.financial_summary && typeof ex.financial_summary === 'object' ? ex.financial_summary : {};
    const auditObj = ex.audit_notes && typeof ex.audit_notes === 'object' ? ex.audit_notes : {};
    const rawItems = Array.isArray(ex.items) ? ex.items : [];

    const items = rawItems.map(it => {
      const qty = parseNumber(it && (it.quantity ?? it.qty)) ?? 1;
      const unitPrice = clampInt(parseNumber(it && (it.unit_price ?? it.unitPrice)) ?? 0);
      const totalPrice = clampInt(parseNumber(it && (it.total_price ?? it.totalPrice)) ?? Math.round(qty * unitPrice));
      return {
        name: String((it && (it.sku_or_name || it.name || it.barang)) || '').trim(),
        quantity: qty,
        unit_price: unitPrice,
        total_price: totalPrice
      };
    });

    const itemTotalSum = items.reduce((s, it) => s + (it.total_price || 0), 0);
    const rawTotal = parseNumber(finObj.total_amount ?? ex.total);
    const totalAmount = Number.isFinite(rawTotal) && rawTotal > 0 ? clampInt(rawTotal) : clampInt(itemTotalSum);
    const subtotal = clampInt(parseNumber(finObj.subtotal) ?? 0);
    const explicitDiscount = clampInt(parseNumber(finObj.discount ?? finObj.discountTotal) ?? 0);
    const itemDiscountSum = items.reduce((s, it) => {
      const diff = Math.round(it.quantity * it.unit_price) - it.total_price;
      return s + (diff > 0 ? diff : 0);
    }, 0);
    const discount = explicitDiscount > 0 ? explicitDiscount : itemDiscountSum;
    const dppPpn = clampInt(parseNumber(finObj.dpp_ppn) ?? 0);
    const ppn = clampInt(parseNumber(finObj.ppn) ?? 0);
    const dppNonPpn = clampInt(parseNumber(finObj.dpp_nonppn) ?? 0);

    const netInclusiveDelta = clampInt(subtotal - discount - totalAmount);
    const netExclusiveDelta = ppn > 0 ? clampInt((subtotal - discount + ppn) - totalAmount) : null;
    const netItemDelta = (netExclusiveDelta !== null && Math.abs(netExclusiveDelta) < Math.abs(netInclusiveDelta))
      ? netExclusiveDelta
      : netInclusiveDelta;
    const hasTaxBreakdown = (dppPpn + ppn + dppNonPpn) > 0;
    const taxDeltaAfterDisc = hasTaxBreakdown ? clampInt((dppPpn + ppn + dppNonPpn) - discount - totalAmount) : 0;
    const taxDeltaDirect = hasTaxBreakdown ? clampInt((dppPpn + ppn + dppNonPpn) - totalAmount) : 0;
    const taxBreakdownDelta = Math.abs(taxDeltaDirect) < Math.abs(taxDeltaAfterDisc) ? taxDeltaDirect : taxDeltaAfterDisc;
    const netItemOk = subtotal > 0 && (Math.abs(netInclusiveDelta) <= ROUNDING_THRESHOLD || (netExclusiveDelta !== null && Math.abs(netExclusiveDelta) <= ROUNDING_THRESHOLD));
    const taxBreakdownOk = !hasTaxBreakdown || Math.abs(taxBreakdownDelta) <= ROUNDING_THRESHOLD;
    const itemSumDelta = (items.length > 0 && subtotal > 0)
      ? Math.min(Math.abs(itemTotalSum - subtotal), Math.abs(itemTotalSum - (subtotal - discount)))
      : 0;
    const itemSumOk = items.length === 0 || subtotal <= 0 || itemSumDelta <= ROUNDING_THRESHOLD;

    const confLevel = String(auditObj.confidence_level || 'MEDIUM').toUpperCase();
    const rawScore = parseNumber(auditObj.confidence_score ?? ex.yakin);
    let yakin = rawScore !== null
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : (confLevel === 'HIGH' ? 95 : confLevel === 'LOW' ? 55 : 78);

    let anomaly = String(auditObj.anomaly_detected || 'Tidak ditemukan anomali.').trim();
    const hasVisualIssue = /(buram|blur|terpotong|crop|kabur|tidak terbaca|rusak|tidak lengkap|duplikat)/i.test(anomaly);
    if (anomaly !== 'Tidak ditemukan anomali.' && netItemOk && taxBreakdownOk && itemSumOk && confLevel !== 'LOW' && !hasVisualIssue) {
      anomaly = 'Tidak ditemukan anomali.';
    }

    const extraAnomalies = [];
    if (subtotal > 0 && !netItemOk) {
      extraAnomalies.push('Selisih subtotal dan total nota melebihi toleransi pembulatan.');
    }
    if (hasTaxBreakdown && !taxBreakdownOk) {
      extraAnomalies.push('Rincian DPP/PPN tidak cocok dengan total nota.');
    }
    if (items.length > 0 && subtotal > 0 && !itemSumOk) {
      extraAnomalies.push('Jumlah total item tidak cocok dengan subtotal nota.');
    }
    let effectiveConf = confLevel;
    if (totalAmount <= 0) {
      effectiveConf = 'LOW';
      yakin = Math.min(yakin, 35);
      extraAnomalies.push('Total nota tidak terbaca atau bernilai 0; wajib periksa manual.');
    }
    if (extraAnomalies.length > 0 && anomaly === 'Tidak ditemukan anomali.') {
      anomaly = extraAnomalies.join(' ');
    }

    const validJenis = Object.keys(cats);
    const rawJenis = trxObj.jenis || ex.jenis;
    const jenis = validJenis.includes(rawJenis) ? rawJenis : (validJenis.includes('Biaya') ? 'Biaya' : (validJenis[0] || 'Biaya'));
    const kat = matchCategory(trxObj.kat || ex.kat || ex.nomenklaturName, cats[jenis] || []);

    const lunasVal = trxObj.lunas !== undefined ? trxObj.lunas : ex.lunas;
    const lunas = lunasVal === false ? false : true;
    const metodeBayar = paymentMethod(trxObj.metode_bayar || ex.metode_bayar, lunasVal);
    const buktiBayar = String(trxObj.bukti_bayar || '').trim().slice(0, 80);

    const no = String(metaObj.invoice_number || ex.no || '').trim();
    const tgl = normalizeInvoiceDate(metaObj.date || ex.tgl, yr);
    const lawan = String(vendorObj.name || ex.lawan || '').trim();
    const npwp = String(vendorObj.npwp || '').trim();
    const memoParts = [];
    if (trxObj.memo || ex.memo) memoParts.push(String(trxObj.memo || ex.memo).trim());
    else if (items.length) memoParts.push(items.map(it => it.name).filter(Boolean).slice(0, 3).join(', '));
    const memo = memoParts.join(' · ');

    return {
      tgl,
      no,
      lawan,
      npwp,
      jenis,
      kat,
      total: totalAmount,
      lunas,
      metodeBayar,
      buktiBayar,
      memo,
      yakin,
      confidence: effectiveConf,
      anomaly,
      financial: {
        subtotal,
        discount,
        dpp_ppn: dppPpn,
        ppn,
        dpp_nonppn: dppNonPpn,
        total_amount: totalAmount,
        netItemDelta,
        taxBreakdownDelta
      },
      items,
      usedProvider: cfg.usedProvider || '',
      isFallback: Boolean(cfg.isFallback),
      model: cfg.model || '',
      fileHash: cfg.fileHash || ''
    };
  }

  /* ===== Hybrid Backend Detection & Client Facade ===== */
  async function detectBackend(fetchImpl) {
    try {
      const f = fetchImpl || (typeof fetch === 'function' ? fetch : null);
      if (!f) { serverStatus = null; return null; }
      if (typeof location !== 'undefined' && location && location.protocol && !/^https?:$/.test(location.protocol)) {
        serverStatus = null;
        return null;
      }
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 1500) : null;
      try {
        const res = await f('/api/ai/status', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: ctrl ? ctrl.signal : undefined
        });
        if (!res.ok) { serverStatus = null; return null; }
        const data = await res.json();
        if (data && data.ok && data.providers) {
          serverStatus = data;
          return serverStatus;
        }
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch (e) { }
    serverStatus = null;
    return null;
  }

  function hasServerProvider() {
    return Boolean(serverStatus && serverStatus.providers && (serverStatus.providers.gemini || serverStatus.providers.openrouter));
  }

  function hasBrowserKey() {
    const cfg = loadConfig();
    return Boolean(cfg.geminiKey || cfg.openrouterKey);
  }

  function getActiveSource() {
    const cfg = loadConfig();
    if (cfg.mode !== 'browser' && hasServerProvider()) return 'server';
    if (cfg.mode !== 'server' && hasBrowserKey()) return 'browser';
    return 'none';
  }

  function isReady() {
    return getActiveSource() !== 'none';
  }

  function getServerStatus() {
    return serverStatus;
  }

  function setServerStatus(st) {
    serverStatus = st || null;
  }

  async function scanNota({ dataUrl, fileName, categories, year, companyContext, provider, fetchImpl }) {
    const { mimeType, base64 } = parseDataUrl(dataUrl);
    const fileHash = await computeDataUrlHash(dataUrl);
    const cfg = loadConfig();
    const chosenProvider = provider || cfg.provider || 'gemini';
    const source = getActiveSource();

    if (source === 'server') {
      const f = resolveFetch(fetchImpl);
      const res = await fetchWithTimeout(f, '/api/ai/scan-nota', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl,
          fileName: fileName || '',
          categories: categories || {},
          year: year || 2026,
          companyContext: companyContext || null,
          provider: chosenProvider
        })
      }, CLIENT_VISION_TIMEOUT_MS);
      const rawTxt = await res.text();
      let json = null;
      try { json = rawTxt ? JSON.parse(rawTxt) : null; } catch (e) { }
      if (!res.ok || !json || !json.ok) {
        const errObj = json && json.error && typeof json.error === 'object' ? json.error : null;
        const msg = sanitizeErrorText((errObj && errObj.message) || (json && json.error) || `Gagal memindai nota (HTTP ${res.status})`);
        throw makeTaggedError(msg, (errObj && errObj.code) || undefined, res.status);
      }
      return json.data;
    }

    if (source === 'browser') {
      const prompt = buildScanNotaPrompt({ categories, year, companyContext });
      const aiRes = await extractInvoiceWithAI({
        base64Image: base64,
        mimeType,
        prompt,
        provider: chosenProvider,
        keys: { gemini: cfg.geminiKey, openrouter: cfg.openrouterKey },
        models: { gemini: cfg.geminiModel, openrouter: cfg.openrouterModel },
        fetchImpl
      });
      const parsed = aiRes.parsed || safeParseAIJson(aiRes.rawText);
      return normalizeScanResult(parsed, {
        categories,
        year,
        usedProvider: aiRes.usedProvider,
        isFallback: aiRes.isFallback,
        model: aiRes.model,
        fileHash
      });
    }

    throw new Error('AI belum dikonfigurasi. Isi API Key di Pengaturan AI atau jalankan server lokal dengan .env.');
  }

  async function askTax({ systemPrompt, history, provider, fetchImpl }) {
    const cfg = loadConfig();
    const chosenProvider = provider || cfg.provider || 'gemini';
    const source = getActiveSource();

    if (source === 'server') {
      const f = resolveFetch(fetchImpl);
      const res = await fetchWithTimeout(f, '/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemPrompt,
          history,
          provider: chosenProvider
        })
      }, CLIENT_CHAT_TIMEOUT_MS);
      const rawTxt = await res.text();
      let json = null;
      try { json = rawTxt ? JSON.parse(rawTxt) : null; } catch (e) { }
      if (!res.ok || !json || !json.ok) {
        const errObj = json && json.error && typeof json.error === 'object' ? json.error : null;
        const msg = sanitizeErrorText((errObj && errObj.message) || (json && json.error) || `Gagal memanggil asisten pajak (HTTP ${res.status})`);
        throw makeTaggedError(msg, (errObj && errObj.code) || undefined, res.status);
      }
      return {
        text: json.text,
        usedProvider: json.usedProvider,
        isFallback: Boolean(json.isFallback),
        model: json.model || ''
      };
    }

    if (source === 'browser') {
      return askTaxWithAI({
        systemPrompt,
        history,
        provider: chosenProvider,
        keys: { gemini: cfg.geminiKey, openrouter: cfg.openrouterKey },
        models: { gemini: cfg.geminiModel, openrouter: cfg.openrouterModel },
        fetchImpl
      });
    }

    throw new Error('AI belum dikonfigurasi. Isi API Key di Pengaturan AI atau jalankan server lokal dengan .env.');
  }

  function verifyTaxAssistantResponse(text, aturanList) {
    const raw = String(text || '');
    const rules = Array.isArray(aturanList) ? aturanList : [];
    const verifiedIds = [];
    const lowerText = raw.toLowerCase();

    for (let i = 0; i < rules.length; i += 1) {
      const r = rules[i] || {};
      const idMatch = r.id !== undefined && new RegExp(`\\[${r.id}\\]`).test(raw);
      const ruleHead = String(r.a || '').split(';')[0].split('(')[0].trim().toLowerCase();
      const headMatch = ruleHead.length >= 4 && lowerText.includes(ruleHead);
      if (idMatch || headMatch) {
        verifiedIds.push(r.id);
      }
    }

    const corpus = rules.map(r => `${r.a || ''} ${r.isi || ''}`).join(' ').toLowerCase();
    const citedMatches = raw.match(/\b(?:UU|PP|PMK|KMK|PER)\s*[-\s]?\d+(?:\/PJ)?\/\d{4}\b/gi) || [];
    const unverifiedCitations = [];
    for (let i = 0; i < citedMatches.length; i += 1) {
      const cit = citedMatches[i].replace(/\s+/g, ' ').trim();
      const norm = cit.toLowerCase().replace(/\s*-\s*/g, '-');
      if (!corpus.includes(norm) && !corpus.includes(cit.toLowerCase())) {
        if (!unverifiedCitations.includes(cit)) unverifiedCitations.push(cit);
      }
    }

    const hasUncertainty = /\bNEEDS_REVIEW\b/i.test(raw) ||
      /tidak menemukan dasar hukum/i.test(raw) ||
      /belum pasti/i.test(raw) ||
      /tidak yakin/i.test(raw) ||
      /perlu tinjauan/i.test(raw);

    const needsReview = unverifiedCitations.length > 0 || verifiedIds.length === 0 || hasUncertainty;
    return {
      status: needsReview ? 'NEEDS_REVIEW' : 'VERIFIED_REF',
      needsReview,
      verifiedIds,
      unverifiedCitations
    };
  }

  /* ===== Bank Mutation AI Analysis ===== */
  function buildBankCoaMap(coaList) {
    const map = {};
    for (const a of Array.isArray(coaList) ? coaList : []) {
      if (!a || !a.code) continue;
      const code = String(a.code).trim();
      map[code.toLowerCase()] = {
        code,
        nama: String(a.nama || '').trim(),
        akun: String(a.akun || code.slice(0, 4)).trim(),
        namaAkun: String(a.namaAkun || '').trim(),
        kel: String(a.kel || '').trim(),
        pos: String(a.pos || '').trim(),
        n: String(a.n || '').trim().toUpperCase()
      };
    }
    return map;
  }

  function buildBankAnalysisPrompt({ rows, coa, sektor, pkp }) {
    const compactCoa = (Array.isArray(coa) ? coa : [])
      .filter(a => a && a.code && !/\(rekening \d+ - belum diisi\)/i.test(String(a.nama || '')))
      .map(a => ({ code: a.code, nama: a.nama, akun: a.akun, kel: a.kel, n: a.n }));
    const compactRows = (Array.isArray(rows) ? rows : []).map(r => {
      const masuk = Number(r.masuk || 0);
      const keluar = Number(r.keluar || 0);
      return {
        row_id: String(r.row_id || r.rowId || ''),
        bulan: String(r.bulan || ''),
        keterangan: String(r.keterangan || '').slice(0, 300),
        arah: masuk > 0 ? 'MASUK' : 'KELUAR',
        nominal: masuk > 0 ? masuk : keluar,
        kurs: Number(r.kurs || 1)
      };
    });

    const sys = `Anda adalah Akuntan Pembukuan Indonesia senior yang menganalisis mutasi rekening bank untuk aplikasi akuntansi.
Konteks perusahaan: sektor ${sektor || 'dagang'}, PKP: ${pkp !== false ? 'Ya' : 'Tidak'}.

Jenis transaksi yang DIIZINKAN (pilih persis salah satu):
${JSON.stringify(BANK_TX_TYPES)}

Daftar COA aktif yang DIIZINKAN (WAJIB pilih kode persis dari daftar ini, atau null jika tidak yakin):
${JSON.stringify(compactCoa)}

ATURAN KETAT:
1. Bersihkan dan normalkan deskripsi transaksi ke "normalized_description" tanpa mengubah makna, tanggal, arah, atau nominal.
2. Jangan pernah mengarang kode akun di luar daftar COA aktif. Jika ragu atau deskripsi ambigu, isi "recommended_account_code": null, "recommended_account_name": null, dan "needs_review": true.
3. Jangan pernah mengarang nama pelanggan/supplier/lawan transaksi. Isi "counterparty": null jika tidak tertulis jelas di keterangan.
4. "Transfer antar rekening" HANYA boleh menggunakan akun kas/bank (1101-*) dan TIDAK BOLEH dikategorikan sebagai pendapatan atau beban.
5. Pastikan kesesuaian arah uang (MASUK vs KELUAR) dan normal balance COA.
6. Tandai transaksi berulang atau transaksi terkait (misal transfer berpasangan) pada "warnings" atau "reason".
7. Kembalikan HANYA JSON murni (tanpa markdown) dengan skema:
{"items":[{"row_id":"string","normalized_description":"string","transaction_type":"string","recommended_account_code":"string|null","recommended_account_name":"string|null","counterparty":"string|null","confidence":0.85,"reason":"string","needs_review":false,"warnings":["string"]}]}`;

    const userMsg = `Analisis batch transaksi mutasi bank berikut (${compactRows.length} baris):\n${JSON.stringify(compactRows)}`;
    return { systemPrompt: sys, userMsg };
  }

  function matchBankTxType(rawType) {
    const q = String(rawType || '').trim().toLowerCase();
    if (!q) return 'Transaksi lain atau tidak diketahui';
    const exact = BANK_TX_TYPES.find(t => t.toLowerCase() === q);
    if (exact) return exact;
    const partial = BANK_TX_TYPES.find(t => t.toLowerCase().includes(q) || q.includes(t.toLowerCase()));
    return partial || 'Transaksi lain atau tidak diketahui';
  }

  function isAccountCompatibleWithBankTx(coaObj, txType, isMasuk) {
    if (!coaObj) return { ok: false, reason: 'Kode akun tidak ditemukan.' };
    const code = coaObj.code;
    const kel = coaObj.kel;
    const pos = coaObj.pos;
    const n = coaObj.n;

    if (pos === 'Neraca' && kel.includes('Aset') && n === 'K') {
      return { ok: false, reason: 'Akun kontra-aset tidak sesuai untuk klasifikasi mutasi bank.' };
    }
    if (txType === 'Transfer antar rekening') {
      if (!code.startsWith('1101-')) {
        return { ok: false, reason: 'Transfer antar rekening tidak boleh dikategorikan sebagai pendapatan atau beban; harus menggunakan akun kas/bank (1101-*).' };
      }
      return { ok: true };
    }

    if (isMasuk) {
      if (['Pembayaran supplier', 'Pembayaran utang', 'Beban operasional', 'Pembelian aset', 'Biaya administrasi bank', 'Penarikan pribadi/prive'].includes(txType)) {
        return { ok: false, reason: `Jenis "${txType}" tidak valid untuk uang masuk.` };
      }
      if ((kel === 'Beban' && n === 'D') || (kel === 'HPP' && n === 'D') || (kel === 'Ekuitas' && n === 'D')) {
        return { ok: false, reason: 'Akun beban/HPP/prive bersaldo normal Debit tidak sesuai untuk penerimaan uang masuk.' };
      }
      if (txType === 'Setoran modal' && !(kel === 'Ekuitas' && n === 'K')) {
        return { ok: false, reason: 'Setoran modal harus menggunakan akun Ekuitas bersaldo normal Kredit.' };
      }
      if (txType === 'Pinjaman' && !(kel.includes('Liabilitas') && n === 'K')) {
        return { ok: false, reason: 'Penerimaan pinjaman harus menggunakan akun Liabilitas bersaldo normal Kredit.' };
      }
      if (txType === 'Bunga bank' && !(kel === 'Pendapatan' && n === 'K')) {
        return { ok: false, reason: 'Bunga bank harus menggunakan akun Pendapatan bersaldo normal Kredit.' };
      }
      if (txType === 'Pelunasan piutang' && !(/^112|^1501/.test(code) && n === 'D')) {
        return { ok: false, reason: 'Pelunasan piutang harus menggunakan akun Piutang.' };
      }
      if (txType === 'Penerimaan pelanggan' && !((kel === 'Pendapatan' && n === 'K') || /^112|^2203|^210/.test(code))) {
        return { ok: false, reason: 'Penerimaan pelanggan harus menggunakan akun Pendapatan, Piutang, atau Uang Muka Pelanggan.' };
      }
    } else {
      if (['Penerimaan pelanggan', 'Pelunasan piutang', 'Setoran modal', 'Bunga bank'].includes(txType)) {
        return { ok: false, reason: `Jenis "${txType}" tidak valid untuk uang keluar.` };
      }
      if ((kel === 'Pendapatan' && n === 'K') || (kel === 'Ekuitas' && n === 'K')) {
        return { ok: false, reason: 'Akun pendapatan/modal bersaldo normal Kredit tidak sesuai untuk pengeluaran uang keluar.' };
      }
      if (txType === 'Pembayaran supplier' && !((kel === 'HPP' && n === 'D') || /^140|^210/.test(code))) {
        return { ok: false, reason: 'Pembayaran supplier harus menggunakan akun HPP, Persediaan, atau Utang Usaha.' };
      }
      if (txType === 'Pembayaran utang' && !(kel.includes('Liabilitas') && n === 'K')) {
        return { ok: false, reason: 'Pembayaran utang harus menggunakan akun Liabilitas.' };
      }
      if ((txType === 'Beban operasional' || txType === 'Biaya administrasi bank') && !((kel === 'Beban' && n === 'D') || /^142/.test(code))) {
        return { ok: false, reason: `Jenis "${txType}" harus menggunakan akun Beban atau Beban Dibayar di Muka.` };
      }
      if (txType === 'Pembelian aset' && !(kel === 'Aset Tidak Lancar' && n === 'D')) {
        return { ok: false, reason: 'Pembelian aset harus menggunakan akun Aset Tidak Lancar bersaldo normal Debit.' };
      }
      if (txType === 'Penarikan pribadi/prive' && !(kel === 'Ekuitas' && n === 'D')) {
        return { ok: false, reason: 'Penarikan pribadi/prive harus menggunakan akun Prive (Ekuitas bersaldo normal Debit).' };
      }
    }
    return { ok: true };
  }

  function normalizeBankAnalysisItem(rawItem, row, coaMap) {
    const it = rawItem && typeof rawItem === 'object' ? rawItem : {};
    const r = row || {};
    const rowId = String(r.row_id || r.rowId || it.row_id || '');
    const isMasuk = Number(r.masuk || 0) > 0;
    const warnings = Array.isArray(it.warnings)
      ? it.warnings.map(w => String(w || '').trim()).filter(Boolean)
      : (it.warnings ? [String(it.warnings).trim()].filter(Boolean) : []);

    let conf = parseNumber(it.confidence);
    if (conf === null) conf = 0;
    if (conf > 1 && conf <= 100) conf = conf / 100;
    conf = Math.max(0, Math.min(1, Math.round(conf * 100) / 100));

    const txType = matchBankTxType(it.transaction_type);
    let recCode = it.recommended_account_code ? String(it.recommended_account_code).trim() : null;
    let recName = null;
    let needsReview = Boolean(it.needs_review);

    if (recCode) {
      const m = recCode.match(/^(\d{4}-\d{2})\b/);
      const lookupKey = (m ? m[1] : recCode).toLowerCase();
      const coaObj = coaMap && coaMap[lookupKey];
      if (!coaObj) {
        warnings.push(`Kode akun rekomendasi AI (${recCode}) tidak terdaftar pada COA aktif.`);
        recCode = null;
        needsReview = true;
      } else {
        const compat = isAccountCompatibleWithBankTx(coaObj, txType, isMasuk);
        if (!compat.ok) {
          warnings.push(compat.reason);
          recCode = null;
          needsReview = true;
        } else {
          recCode = coaObj.code;
          recName = coaObj.nama;
        }
      }
    }

    if (txType === 'Transaksi lain atau tidak diketahui' || conf < 0.7 || !recCode || warnings.length > 0) {
      needsReview = true;
    }

    const rawNormDesc = String(it.normalized_description || '').trim();
    const origDesc = String(r.keterangan || '').trim();
    const normDesc = rawNormDesc || origDesc;
    const counterparty = it.counterparty && String(it.counterparty).trim() && !/^(null|none|n\/a|-)$/i.test(String(it.counterparty).trim())
      ? String(it.counterparty).trim()
      : null;
    const reason = String(it.reason || '').trim() || (needsReview ? 'Perlu pemeriksaan manual oleh pengguna.' : 'Klasifikasi sesuai deskripsi dan arah transaksi.');

    return {
      row_id: rowId,
      normalized_description: normDesc,
      transaction_type: txType,
      recommended_account_code: recCode,
      recommended_account_name: recName,
      counterparty,
      confidence: conf,
      reason,
      needs_review: needsReview,
      warnings
    };
  }

  function annotateBankBatchRelations(items, rows) {
    const rowById = {};
    for (const r of rows || []) rowById[String(r.row_id || r.rowId || '')] = r;

    const descGroups = {};
    for (const it of items) {
      const key = String(it.normalized_description || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (key.length >= 4) {
        if (!descGroups[key]) descGroups[key] = [];
        descGroups[key].push(it);
      }
    }
    for (const grp of Object.values(descGroups)) {
      if (grp.length > 1) {
        for (const it of grp) {
          if (!it.warnings.some(w => /berulang/i.test(w))) {
            it.warnings.push(`Transaksi berulang terdeteksi (${grp.length}x).`);
          }
        }
      }
    }

    for (let i = 0; i < items.length; i += 1) {
      const a = items[i];
      const ra = rowById[a.row_id];
      if (!ra) continue;
      const aMasuk = Number(ra.masuk || 0);
      const aKeluar = Number(ra.keluar || 0);
      const aAmt = aMasuk > 0 ? aMasuk : aKeluar;
      if (aAmt <= 0) continue;
      for (let j = i + 1; j < items.length; j += 1) {
        const b = items[j];
        const rb = rowById[b.row_id];
        if (!rb) continue;
        const bMasuk = Number(rb.masuk || 0);
        const bKeluar = Number(rb.keluar || 0);
        const bAmt = bMasuk > 0 ? bMasuk : bKeluar;
        const oppositeDir = (aMasuk > 0 && bKeluar > 0) || (aKeluar > 0 && bMasuk > 0);
        if (oppositeDir && Math.abs(aAmt - bAmt) < 1 && (a.transaction_type === 'Transfer antar rekening' || b.transaction_type === 'Transfer antar rekening')) {
          const msgA = `Kemungkinan terkait dengan transaksi baris ${rb.no || b.row_id}.`;
          const msgB = `Kemungkinan terkait dengan transaksi baris ${ra.no || a.row_id}.`;
          if (!a.warnings.includes(msgA)) a.warnings.push(msgA);
          if (!b.warnings.includes(msgB)) b.warnings.push(msgB);
        }
      }
    }
    return items;
  }

  async function analyzeBankMutationsWithAI({ rows, coa, sektor, pkp, provider, keys, models, fetchImpl, retryOpts, timeoutMs, signal, deadlineMs, batchSize, onStage }) {
    const list = Array.isArray(rows) ? rows : [];
    if (!list.length) {
      throw makeTaggedError('Tidak ada baris mutasi bank untuk dianalisis.', 'INVALID_REQUEST', 400);
    }
    const coaMap = buildBankCoaMap(coa);
    if (!Object.keys(coaMap).length) {
      throw makeTaggedError('Daftar COA aktif tidak tersedia untuk analisis.', 'INVALID_REQUEST', 400);
    }

    const selected = PROVIDER_ORDER.includes(provider) ? provider : 'gemini';
    const fallbackOrder = [selected, ...PROVIDER_ORDER.filter(p => p !== selected)];
    const cfgModels = models || DEFAULT_MODELS;
    const secrets = [keys && keys.gemini, keys && keys.openrouter].filter(Boolean);
    const deadlineAt = Number(deadlineMs) > 0 ? Date.now() + Number(deadlineMs) : 0;
    const emit = typeof onStage === 'function' ? onStage : () => {};
    const mergedRetry = { maxAttempts: 2, baseDelayMs: 500, retryOnTimeout: false, ...(retryOpts || {}), signal, deadlineAt };
    const bSize = Math.max(1, Math.min(25, Number(batchSize) || BANK_BATCH_SIZE));

    const batches = [];
    for (let i = 0; i < list.length; i += bSize) {
      batches.push(list.slice(i, i + bSize));
    }

    const allNormalized = [];
    let finalProvider = '';
    let finalModel = '';
    let usedFallback = false;

    for (let bIdx = 0; bIdx < batches.length; bIdx += 1) {
      const batchRows = batches[bIdx];
      const { systemPrompt, userMsg } = buildBankAnalysisPrompt({ rows: batchRows, coa, sektor, pkp });
      const history = [{ role: 'user', content: userMsg }];

      let batchResult = null;
      let lastError = null;

      for (let pIdx = 0; pIdx < fallbackOrder.length; pIdx += 1) {
        if (signal && signal.aborted) {
          throw makeTaggedError('Permintaan dibatalkan oleh klien.', 'CLIENT_ABORTED', 499);
        }
        const candidate = fallbackOrder[pIdx];
        const apiKey = keys && keys[candidate] ? String(keys[candidate]).trim() : '';
        if (!apiKey) continue;
        const model = cfgModels[candidate] || DEFAULT_MODELS[candidate];
        const remaining = deadlineAt ? Math.max(1000, deadlineAt - Date.now()) : 0;
        const reqTimeout = remaining ? Math.min(timeoutMs || DEFAULT_BANK_TIMEOUT_MS, remaining) : (timeoutMs || DEFAULT_BANK_TIMEOUT_MS);
        emit('PROVIDER-SELECTED', { provider: candidate, model, isFallback: candidate !== selected, batch: bIdx + 1 });

        try {
          const parsedObj = await withConcurrency(() => withRetry(async attempt => {
            emit('PROVIDER-REQUEST-SENT', { provider: candidate, model, attempt, batch: bIdx + 1 });
            const rawText = candidate === 'gemini'
              ? await callGeminiChat({ apiKey, model, systemPrompt, history, fetchImpl, timeoutMs: reqTimeout, signal, responseMimeType: 'application/json', temperature: 0.1 })
              : await callOpenRouterChat({ apiKey, model, systemPrompt, history, fetchImpl, timeoutMs: reqTimeout, signal });
            emit('PROVIDER-RESPONSE-RECEIVED', { provider: candidate, model, attempt, ok: true, batch: bIdx + 1 });

            let parsed;
            try {
              parsed = safeParseAIJson(rawText);
            } catch (parseErr) {
              throw makeTaggedError(parseErr.message, 'AI_INVALID_RESPONSE', 502);
            }
            const arr = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.items) ? parsed.items : null);
            if (!arr) {
              throw makeTaggedError('Format JSON hasil analisis mutasi bank tidak valid.', 'AI_INVALID_RESPONSE', 502);
            }
            return arr;
          }, mergedRetry), { limit: mergedRetry.concurrentLimit });

          batchResult = parsedObj;
          finalProvider = candidate;
          finalModel = model;
          if (candidate !== selected) usedFallback = true;
          break;
        } catch (err) {
          lastError = err;
          const cls = classifyAIError(err, secrets);
          emit('PROVIDER-RESPONSE-RECEIVED', { provider: candidate, model, ok: false, errorCode: cls.code, status: cls.httpStatus, batch: bIdx + 1 });
          if (cls.code === 'CLIENT_ABORTED') throw err;
          if (!shouldFallbackToProvider(err)) {
            throw makeTaggedError(cls.message, cls.code, cls.httpStatus);
          }
        }
      }

      if (!batchResult) {
        const finalCls = classifyAIError(lastError || makeTaggedError('Tidak ada API Key yang tersedia.', 'AI_NOT_CONFIGURED', 503), secrets);
        throw makeTaggedError(`Semua provider AI tidak tersedia atau gagal. ${finalCls.message}`, finalCls.code, finalCls.httpStatus);
      }

      const byId = {};
      for (const item of batchResult) {
        if (item && item.row_id !== undefined && item.row_id !== null) {
          byId[String(item.row_id)] = item;
        }
      }
      for (let rIdx = 0; rIdx < batchRows.length; rIdx += 1) {
        const row = batchRows[rIdx];
        const rid = String(row.row_id || row.rowId || '');
        const rawItem = byId[rid] || batchResult[rIdx] || { row_id: rid, needs_review: true, confidence: 0 };
        allNormalized.push(normalizeBankAnalysisItem(rawItem, row, coaMap));
      }
    }

    annotateBankBatchRelations(allNormalized, list);
    return {
      items: allNormalized,
      usedProvider: finalProvider,
      isFallback: usedFallback,
      model: finalModel,
      batches: batches.length
    };
  }

  async function analyzeBankMutations({ rows, coa, sektor, pkp, provider, batchSize, fetchImpl }) {
    const cfg = loadConfig();
    const chosenProvider = provider || cfg.provider || 'gemini';
    const source = getActiveSource();

    if (source === 'server') {
      const f = resolveFetch(fetchImpl);
      const res = await fetchWithTimeout(f, '/api/ai/analyze-bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rows,
          coa,
          sektor: sektor || 'dagang',
          pkp: pkp !== false,
          provider: chosenProvider,
          batchSize: batchSize || BANK_BATCH_SIZE
        })
      }, CLIENT_BANK_TIMEOUT_MS);
      const rawTxt = await res.text();
      let json = null;
      try { json = rawTxt ? JSON.parse(rawTxt) : null; } catch (e) { }
      if (!res.ok || !json || !json.ok) {
        const errObj = json && json.error && typeof json.error === 'object' ? json.error : null;
        const msg = sanitizeErrorText((errObj && errObj.message) || (json && json.error) || `Gagal menganalisis mutasi bank (HTTP ${res.status})`);
        throw makeTaggedError(msg, (errObj && errObj.code) || undefined, res.status);
      }
      return json.data;
    }

    if (source === 'browser') {
      return analyzeBankMutationsWithAI({
        rows,
        coa,
        sektor,
        pkp,
        provider: chosenProvider,
        keys: { gemini: cfg.geminiKey, openrouter: cfg.openrouterKey },
        models: { gemini: cfg.geminiModel, openrouter: cfg.openrouterModel },
        batchSize,
        fetchImpl
      });
    }

    throw makeTaggedError('AI belum dikonfigurasi. Isi API Key di Pengaturan AI atau jalankan server lokal dengan .env.', 'AI_NOT_CONFIGURED', 503);
  }

  const AIMod = {
    AI_LS_KEY,
    PROVIDER_ORDER,
    ROUNDING_THRESHOLD,
    MAX_IMAGE_BYTES,
    ALLOWED_MIMES,
    DEFAULT_MODELS,
    DEFAULT_VISION_TIMEOUT_MS,
    DEFAULT_CHAT_TIMEOUT_MS,
    CLIENT_VISION_TIMEOUT_MS,
    CLIENT_CHAT_TIMEOUT_MS,
    BANK_BATCH_SIZE,
    DEFAULT_BANK_TIMEOUT_MS,
    CLIENT_BANK_TIMEOUT_MS,
    MAX_CONCURRENT_REQUESTS,
    BANK_TX_TYPES,
    sanitizeErrorText,
    classifyAIError,
    loadConfig,
    saveConfig,
    clearKeys,
    safeParseAIJson,
    withRetry,
    withConcurrency,
    isRetryableError,
    parseDataUrl,
    computeDataUrlHash,
    callGeminiVision,
    callOpenRouterVision,
    callGeminiChat,
    callOpenRouterChat,
    extractInvoiceWithAI,
    askTaxWithAI,
    buildScanNotaPrompt,
    normalizeInvoiceDate,
    normalizeScanResult,
    detectBackend,
    hasServerProvider,
    hasBrowserKey,
    getActiveSource,
    isReady,
    getServerStatus,
    setServerStatus,
    scanNota,
    askTax,
    verifyTaxAssistantResponse,
    buildBankAnalysisPrompt,
    normalizeBankAnalysisItem,
    analyzeBankMutationsWithAI,
    analyzeBankMutations
  };

  root.AIMod = AIMod;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AIMod;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
