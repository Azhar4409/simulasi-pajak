'use strict';
/* DEPLOY-02: fungsi Vercel, asal permintaan, isi yang sudah dibaca hosting, dan isi folder public. */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createRequestHandler } = require('../server.js');
const ROOT = path.join(__dirname, '..');
const KUNCI = 'kunci-uji-rahasia';
const jawabAi = async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Jawaban uji' }] } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });

async function hosting(t, { baca = false, max } = {}) {
  const jalan = createRequestHandler({ hosted: true, rootDir: path.join(ROOT, 'tests'), env: { GEMINI_API_KEY: KUNCI }, fetchImpl: jawabAi, logFn() {}, rateLimit: { max } });
  const server = http.createServer(async (req, res) => {
    if (baca) { /* meniru Vercel: isi dibaca dulu, lalu tersedia di req.body */
      const L = []; for await (const c of req) L.push(c);
      const teks = Buffer.concat(L).toString();
      Object.defineProperty(req, 'body', { get: () => (teks ? JSON.parse(teks) : undefined) });
    }
    jalan(req, res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  const kirim = (isi, headers = {}) => fetch(`${url}/api/ai/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://aplikasi.vercel.app', 'X-Forwarded-Host': 'aplikasi.vercel.app', ...headers }, body: typeof isi === 'string' ? isi : JSON.stringify(isi) });
  return { url, kirim };
}
const TANYA = { history: [{ role: 'user', content: 'Halo' }] };

test('hosting: AI menjawab, baik isi permintaan masih utuh maupun sudah dibaca', async t => {
  for (const baca of [false, true]) {
    const r = await (await hosting(t, { baca })).kirim(TANYA);
    assert.equal(r.status, 200);
    assert.equal((await r.json()).text, 'Jawaban uji');
  }
});
test('hosting: status tidak membocorkan kunci', async t => {
  const teks = await (await fetch(`${(await hosting(t)).url}/api/ai/status`)).text();
  assert.equal(JSON.parse(teks).providers.gemini, true);
  assert.ok(!teks.includes(KUNCI));
});
test('hosting: situs lain dan permintaan tanpa Origin ditolak', async t => {
  const h = await hosting(t);
  assert.equal((await h.kirim(TANYA, { Origin: 'https://situs-lain.test' })).status, 403);
  assert.equal((await fetch(`${h.url}/api/ai/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 403);
});
test('hosting: JSON rusak, isi terlalu besar, dan alamat lain', async t => {
  const h = await hosting(t, { baca: true });
  assert.equal((await h.kirim('{rusak')).status, 400);
  assert.equal((await h.kirim({ ...TANYA, isi: 'x'.repeat(1100000) })).status, 413);
  assert.equal((await fetch(`${h.url}/deploy.test.js`)).status, 404);
});
test('hosting: AI ditolak bila pemeriksaan akun menolak', async t => {
  const jalan = createRequestHandler({ hosted: true, rootDir: path.join(ROOT, 'tests'), env: { GEMINI_API_KEY: KUNCI }, fetchImpl: () => assert.fail('AI tidak boleh dipanggil'),
    authorize: async () => ({ status: 401, code: 'SESSION_REQUIRED', message: 'Masuk dulu untuk memakai AI.' }) });
  const server = http.createServer(jalan);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(`${url}/api/ai/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: url }, body: JSON.stringify(TANYA) })).status, 401);
});
test('hosting: batas permintaan dihitung per pengunjung', async t => {
  const h = await hosting(t, { max: 1 }), dari = ip => h.kirim(TANYA, { 'X-Real-Ip': ip }).then(r => r.status);
  assert.deepEqual([await dari('10.0.0.1'), await dari('10.0.0.1'), await dari('10.0.0.2')], [200, 429, 200]);
});
test('folder public hanya berisi berkas untuk browser', () => {
  execFileSync(process.execPath, [path.join(ROOT, 'tools/build-public.mjs')]);
  const isi = fs.readdirSync(path.join(ROOT, 'public'), { recursive: true }).map(f => f.replace(/\\/g, '/'));
  assert.ok(['index.html', 'web/app.js', 'web/bridge.mjs', 'web/server-core.mjs', 'src/core/core-api.mjs', 'ai.js'].every(f => isi.includes(f)));
  assert.ok(!isi.some(f => /server\.js|\.env|^server|^api|^tests|^tools|\.test\.|package|seed|index-lama/.test(f)));
  for (const f of isi.filter(f => /\.(m?js|html)$/.test(f))) assert.ok(!/Demo123!|postgres:\/\/|AIza[\w-]{30}/.test(fs.readFileSync(path.join(ROOT, 'public', f), 'utf8')), f);
  const csp = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8').match(/Security-Policy" content="([^"]+)/)[1];
  assert.ok(!/script-src[^;]*'unsafe-(inline|eval)'/.test(csp));
});
