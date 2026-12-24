'use strict';
/* Mode server: login, sesi, izin, isolasi perusahaan, simpan bersamaan, cadangan, dan pemindahan dari lokal.
   Memakai PGlite (PostgreSQL di dalam proses), atau server PostgreSQL sungguhan bila TEST_DATABASE_URL diisi (database khusus uji). */
const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const zlib = require('node:zlib');
const { createHash, randomUUID } = require('node:crypto');

let hilang = '';
try { require.resolve('bcryptjs'); require.resolve('@electric-sql/pglite'); } catch { hilang = 'jalankan npm install dulu'; }
const uji = (nama, f) => test(nama, { skip: hilang || false }, f);

const SANDI = 'sandi uji 2026 x', AWAL = 'sementara 88 kq', tanda = randomUUID().slice(0, 8), n = nama => `${nama}-${tanda}`;
let pool, server, url, akun, tutup;

async function pgliteDb() {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = await PGlite.create();
  let antre = Promise.resolve();
  const query = (sql, isi) => (isi ? db.query(sql, isi) : db.exec(sql).then(hasil => hasil.at(-1) || { rows: [] }));
  const connect = () => { /* satu koneksi dipakai bergantian */
    let lepas;
    const giliran = antre;
    antre = new Promise(r => { lepas = r; });
    return giliran.then(() => ({ query, release: lepas }));
  };
  return { connect, query: async (sql, isi) => { const c = await connect(); try { return await c.query(sql, isi); } finally { c.release(); } }, end: () => db.close() };
}

before(async () => {
  if (hilang) return;
  if (process.env.TEST_DATABASE_URL) pool = new (require('pg').Pool)({ connectionString: process.env.TEST_DATABASE_URL });
  else pool = await pgliteDb();
  akun = await import('../server/accounts.mjs');
  await akun.applySchema(pool);
  await akun.applySchema(pool); /* boleh diulang */
  const { createAppApi } = await import('../server/app-api.mjs');
  const api = createAppApi({ env: { AI_DAILY_LIMIT: '1000' }, pool, hosted: true });
  const { createRequestHandler } = require('../server.js');
  const ai = createRequestHandler({ hosted: true, rootDir: __dirname, env: { GEMINI_API_KEY: 'kunci-uji-rahasia' }, authorize: req => api.authorizeAi(req), rateLimit: { max: 1000 },
    fetchImpl: async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Jawaban uji' }] } }] }), { status: 200 }) });
  server = http.createServer((req, res) => (req.url.startsWith('/api/ai/') ? ai(req, res) : api.handle(req, res)));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${server.address().port}`;
  for (const nama of ['dir-a', 'dir-b']) await akun.createUser(pool, { username: n(nama), name: `Direktur ${nama}`, role: 'DIREKTUR', password: SANDI, mustChange: false });
  tutup = async () => { server.closeAllConnections(); server.close(); await pool.end(); };
});
after(() => tutup && tutup());

function orang(ip = `10.1.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`) {
  let cookie = '';
  const o = {
    cookie: isi => (isi === undefined ? cookie : (cookie = isi)),
    async kirim(nama, data = {}, { headers = {}, alamat = `/api/app/${nama}`, gzip } = {}) {
      const teks = JSON.stringify(data);
      const r = await fetch(url + alamat, { method: 'POST', body: gzip ? zlib.gzipSync(teks) : teks,
        headers: { 'Content-Type': 'application/json', Origin: url, 'X-Real-Ip': ip, ...(cookie ? { Cookie: cookie } : {}), ...(gzip ? { 'X-Isi': 'gzip' } : {}), ...headers } });
      const set = r.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      const mentah = await r.text();
      return { status: r.status, set, mentah, headers: r.headers, ...JSON.parse(mentah) };
    },
    async masuk(nama, sandi = SANDI) { const r = await o.kirim('masuk', { username: n(nama), password: sandi }); assert.equal(r.status, 200, r.mentah); return r; }
  };
  return o;
}
const buku = (id, extra = {}) => ({ v: 1, pid: id, setup: { nama: `PT ${id}`, npwp: '', bentuk: 'PT' }, sa: { 1101: 500, 3101: -500 }, docs: [], drafts: [], ...extra });
const trx = (id, extra = {}) => ({ id, jenis: 'Biaya', tgl: '2026-11-02', total: 1000, cara: 'Bank', kat: '5317-01', lines: [{ brg: 'Uji', qty: 1, harga: 1000 }], ...extra });
async function siapkan(nama) { /* direktur dengan satu perusahaan baru */
  const dir = orang(), id = `p${randomUUID()}`;
  await dir.masuk(nama);
  const r = await dir.kirim('buat', { id, book: buku(id) });
  assert.equal(r.rev, 1, r.mentah);
  return { dir, id };
}
async function pegawai(dir, id, role) {
  const nama = `u${randomUUID().slice(0, 6)}`, o = orang();
  const r = await dir.kirim('pengguna-baru', { id, nama: `Pegawai ${role}`, username: n(nama), role, password: AWAL });
  assert.equal(r.status, 200, r.mentah);
  await o.masuk(nama, AWAL);
  assert.equal((await o.kirim('sandi', { lama: AWAL, baru: SANDI })).status, 200);
  return { o, nama, userId: r.id };
}

uji('login: cookie aman, kata sandi tidak pernah dikirim balik dan tidak disimpan polos', async () => {
  const o = orang(), r = await o.masuk('dir-a');
  for (const sifat of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/', '__Host-sesi=']) assert.ok(r.set.includes(sifat), sifat);
  const token = o.cookie().split('=')[1];
  assert.ok(!r.mentah.includes(token) && !/password|hash|\$2[aby]\$/i.test(r.mentah));
  const { rows } = await pool.query('SELECT password_hash FROM akpajak.users WHERE username = $1', [n('dir-a')]);
  assert.match(rows[0].password_hash, /^\$2[aby]\$12\$/);
  const sesi = await pool.query('SELECT count(*)::int AS ada FROM akpajak.sessions WHERE token_hash = $1', [token]);
  assert.equal(sesi.rows[0].ada, 0, 'token asli tidak ada di database');
});

uji('login salah: pesan sama untuk akun yang ada dan tidak ada, lalu dibatasi', async () => {
  const o = orang('10.9.9.9'), coba = nama => o.kirim('masuk', { username: n(nama), password: 'salah sekali' });
  const ada = await coba('dir-b'), tidak = await coba('tidak-ada');
  assert.deepEqual([ada.status, tidak.status, ada.error.message], [401, 401, tidak.error.message]);
  for (let i = 0; i < 4; i++) assert.equal((await coba('dir-b')).status, 401);
  const batas = await o.kirim('masuk', { username: n('dir-b'), password: SANDI });
  assert.equal(batas.status, 429, 'kata sandi benar pun ditahan');
  assert.ok(Number(batas.headers.get('retry-after')) > 0);
  await orang('10.9.9.8').masuk('dir-b'); /* pemilik akun dari alamat lain tetap bisa masuk */
});

uji('sesi: keluar, kedaluwarsa, tanpa sesi, dan asal lain', async () => {
  const o = orang();
  await o.masuk('dir-a');
  const lama = o.cookie();
  assert.equal((await o.kirim('daftar')).status, 200);
  assert.equal((await o.kirim('daftar', {}, { headers: { Origin: 'https://situs-lain.test' } })).status, 403);
  await o.kirim('keluar');
  o.cookie(lama);
  assert.equal((await o.kirim('daftar')).error.code, 'SESSION_REQUIRED', 'cookie lama mati di server');
  await o.masuk('dir-a');
  await pool.query("UPDATE akpajak.sessions SET expires_at = now() - interval '1 second' WHERE token_hash = $1", [createHash('sha256').update(o.cookie().split('=')[1]).digest('hex')]);
  assert.equal((await o.kirim('daftar')).status, 401);
  for (const nama of ['sesi', 'daftar', 'simpan', 'buat', 'hapus', 'cadangan', 'pulihkan', 'pindahkan', 'pengguna', 'pengguna-baru', 'pengguna-sandi', 'riwayat']) assert.equal((await orang().kirim(nama)).status, 401, nama);
  assert.equal((await fetch(`${url}/api/app/cadangan`)).status, 405);
});

uji('perusahaan lain tidak bisa dibaca, diubah, dihapus, dicadangkan, atau diatur', async () => {
  const a = await siapkan('dir-a'), b = await siapkan('dir-b');
  const daftar = await a.dir.kirim('daftar');
  assert.ok(daftar.companies.some(c => c.id === a.id) && !daftar.mentah.includes(b.id));
  assert.ok(!(await a.dir.kirim('cadangan')).mentah.includes(b.id));
  const isi = (await b.dir.kirim('cadangan')).backup;
  for (const [nama, data] of [['simpan', { id: b.id, book: buku(b.id), rev: 1 }], ['hapus', { id: b.id }], ['riwayat', { id: b.id }], ['riwayat-pajak', { id: b.id }],
    ['pengguna', { id: b.id }], ['pengguna-baru', { id: b.id, nama: 'X', username: n('susup'), role: 'ADMIN', password: AWAL }]]) {
    const r = await a.dir.kirim(nama, data);
    assert.deepEqual([r.status, r.error.code], [403, 'COMPANY_ACCESS_DENIED'], nama);
  }
  assert.equal((await a.dir.kirim('pulihkan', { backup: isi })).status, 422);
  assert.equal((await a.dir.kirim('buat', { id: b.id, book: buku(b.id) })).status, 422, 'ID milik orang lain tidak bisa direbut');
  const { rows } = await pool.query('SELECT id FROM akpajak.users WHERE username = $1', [n('dir-b')]);
  for (const nama of ['pengguna-sandi', 'pengguna-aktif', 'pengguna-akses']) assert.equal((await a.dir.kirim(nama, { id: a.id, userId: rows[0].id, password: AWAL, aktif: false, allowed: true })).error.message, 'Akun tidak ditemukan.', nama);
  assert.ok(!(await a.dir.kirim('pengguna', { id: a.id })).mentah.includes(n('dir-b')));
  assert.equal((await b.dir.kirim('daftar')).companies.find(c => c.id === b.id).rev, 1);
});

uji('peran diperiksa di server walaupun API dipanggil langsung', async () => {
  const { dir, id } = await siapkan('dir-a');
  const { o: staf, userId } = await pegawai(dir, id, 'STAFF_FINANCE');
  assert.equal((await staf.kirim('simpan', { id, rev: 1, book: buku(id, { drafts: [trx(1)] }) })).rev, 2);
  const tolak = async (nama, data) => { const r = await staf.kirim(nama, data); assert.deepEqual([r.status, r.error.code], [403, 'PERMISSION_DENIED'], `${nama}: ${r.mentah}`); };
  await tolak('simpan', { id, rev: 2, book: buku(id, { docs: [trx(1)] }) });
  await tolak('simpan', { id, rev: 2, book: { ...buku(id, { drafts: [trx(1)] }), setup: { nama: `PT ${id}`, npwp: '', bentuk: 'PT', kunci: '2026-11-30' } } });
  await tolak('cadangan');
  await tolak('pengguna', { id });
  await tolak('pengguna-baru', { id, nama: 'X', username: n('naik'), role: 'DIREKTUR', password: AWAL });
  await tolak('pengguna-sandi', { id, userId, password: AWAL });
  await tolak('hapus', { id });
  await tolak('riwayat', { id });
  await tolak('buat', { id: `p${randomUUID()}`, book: buku('x') });
  assert.equal((await staf.kirim('pulihkan', { backup: { companies: [], entities: [] } })).status, 403);
  const kunci = { ...buku(id, { drafts: [trx(1)] }), setup: { nama: `PT ${id}`, npwp: '', bentuk: 'PT', kunci: '2026-11-30' } };
  assert.equal((await dir.kirim('simpan', { id, rev: 2, book: kunci })).rev, 3);
  assert.equal((await dir.kirim('simpan', { id, rev: 3, book: { ...kunci, drafts: [], docs: [trx(1)] } })).status, 422, 'periode terkunci berlaku untuk Direktur juga');
});

uji('Admin tidak bisa menaikkan diri atau menguasai akun yang lebih luas', async () => {
  const { dir, id } = await siapkan('dir-a');
  const { o: admin } = await pegawai(dir, id, 'ADMIN');
  const { nama: stafNama, userId: stafId, o: staf } = await pegawai(dir, id, 'STAFF_FINANCE');
  const { users } = await admin.kirim('pengguna', { id });
  const direktur = users.find(u => u.role === 'DIREKTUR');
  assert.equal((await admin.kirim('pengguna-baru', { id, nama: 'Naik', username: n('bos-baru'), role: 'DIREKTUR', password: AWAL })).status, 403);
  for (const [aksi, data] of [['pengguna-sandi', { password: AWAL }], ['pengguna-aktif', { aktif: false }], ['pengguna-akses', { allowed: false }]]) assert.equal((await admin.kirim(aksi, { id, userId: direktur.id, ...data })).status, 403, aksi);
  /* staf yang juga punya perusahaan di luar cakupan Admin tidak bisa diganti sandinya oleh Admin */
  const lain = `p${randomUUID()}`;
  await dir.kirim('buat', { id: lain, book: buku(lain) });
  assert.equal((await dir.kirim('pengguna-akses', { id: lain, userId: stafId, allowed: true })).status, 200);
  assert.equal((await admin.kirim('pengguna-sandi', { id, userId: stafId, password: AWAL })).status, 403);
  assert.ok((await staf.kirim('daftar')).companies.some(c => c.id === lain));
  await dir.kirim('pengguna-akses', { id: lain, userId: stafId, allowed: false });
  assert.ok(!(await staf.kirim('daftar')).mentah.includes(lain), 'akses yang dicabut langsung berlaku');
  assert.equal((await admin.kirim('pengguna-sandi', { id, userId: stafId, password: AWAL })).status, 200);
  assert.equal((await staf.kirim('daftar')).status, 401, 'sesi lama ditutup');
  await staf.masuk(stafNama, AWAL);
  assert.equal((await staf.kirim('daftar')).error.code, 'PASSWORD_CHANGE_REQUIRED');
  assert.equal((await staf.kirim('ask', { history: [{ role: 'user', content: 'x' }] }, { alamat: '/api/ai/ask' })).status, 401);
  assert.equal((await dir.kirim('pengguna-aktif', { id, userId: stafId, aktif: false })).status, 200);
  assert.equal((await staf.kirim('masuk', { username: n(stafNama), password: AWAL })).status, 401, 'akun nonaktif');
});

uji('kata sandi lemah ditolak', async () => {
  const { dir, id } = await siapkan('dir-a');
  for (const password of ['pendek', 'aaaaaaaaaaaa', `${n('lemah')}1`, 'x'.repeat(10) + 'abcde'.repeat(20), 12345678901]) assert.equal((await dir.kirim('pengguna-baru', { id, nama: 'L', username: n('lemah'), role: 'ADMIN', password })).status, 422, String(password));
});

uji('dua penyimpanan bersamaan: satu berhasil, satu diberi tahu', async () => {
  const { dir, id } = await siapkan('dir-a');
  const { o: staf } = await pegawai(dir, id, 'STAFF_FINANCE');
  for (let rev = 1; rev <= 5; rev++) {
    const { companies } = await dir.kirim('daftar'), kini = companies.find(c => c.id === id).book;
    const hasil = await Promise.all([dir, staf].map((o, i) => o.kirim('simpan', { id, rev, book: { ...kini, drafts: [...kini.drafts, trx(`${rev}-${i}`)] } })));
    assert.deepEqual(hasil.map(r => r.status).sort(), [200, 409]);
    assert.equal(hasil.find(r => r.status === 409).error.code, 'WEB_BOOK_CONFLICT');
  }
  const { companies } = await staf.kirim('daftar'), akhir = companies.find(c => c.id === id);
  assert.deepEqual([akhir.rev, akhir.book.drafts.length], [6, 5]);
});

uji('buku bertahan setelah keluar dan masuk lagi, dan cadangan bisa dipulihkan', async () => {
  const { dir, id } = await siapkan('dir-a');
  const isi = buku(id, { docs: [trx('b', { total: 0.1 + 0.2, ket: '<b>"é\u0000' }), trx('a')], z: 1, a: { 9: 1, 10: 2 } });
  assert.equal((await dir.kirim('simpan', { id, rev: 1, book: isi }, { gzip: true })).rev, 2);
  await dir.kirim('keluar');
  await dir.masuk('dir-a');
  const baca = async () => (await dir.kirim('daftar')).companies.find(c => c.id === id);
  assert.equal(JSON.stringify((await baca()).book), JSON.stringify(isi), 'isi dan urutannya sama persis');
  const { backup } = await dir.kirim('cadangan');
  const satu = { ...backup, companies: backup.companies.filter(c => c.id === id), entities: backup.entities.filter(e => e.companyId === id) };
  await dir.kirim('simpan', { id, rev: 2, book: buku(id) });
  assert.equal((await dir.kirim('pulihkan', { backup: satu })).status, 200);
  assert.equal(JSON.stringify((await baca()).book), JSON.stringify(isi));
  const salinan = await pool.query('SELECT rev, book FROM akpajak.book_copies WHERE company_id = $1', [id]);
  assert.deepEqual([salinan.rows.length, salinan.rows[0].book.docs.length], [1, 0], 'isi sebelum pemulihan disimpan');
  const { riwayat } = await dir.kirim('riwayat', { id });
  assert.deepEqual(riwayat.map(r => r.action), ['pulihkan cadangan', 'simpan', 'unduh cadangan', 'simpan', 'buat perusahaan']);
});

uji('pemindahan dari lokal: ID, isi, dan riwayat tetap; tidak menimpa yang sudah ada', async () => {
  const dir = orang(), id = `p${randomUUID()}`;
  await dir.masuk('dir-a');
  const book = buku(id, { docs: [trx(1), trx(2)], drafts: [trx(3)] });
  const company = { id, companyId: id, schemaVersion: 1, nama: `PT ${id}`, npwp: '', bentukUsaha: 'PT', jenisUsaha: 'dagang', pkp: true, tahunBuku: 2026, periodePembukuan: 12, metodePembukuan: 'accrual',
    persediaan: { enabled: true, metode: 'periodic', penilaian: 'weighted_average' }, pengaturanPajak: { tarif: [] } };
  const taxHistory = [{ at: '2026-01-01T00:00:00.000Z', by: 'lama', byName: 'Lama', changes: [] }];
  const entity = { id: `web-book:${id}`, companyId: id, entityType: 'web-book', schemaVersion: 1, rev: 7, book, taxHistory };
  const r = await dir.kirim('pindahkan', { company, entity });
  assert.equal(r.status, 200, r.mentah);
  assert.equal(r.hasil.sidik, createHash('sha256').update(JSON.stringify(book)).digest('hex'));
  assert.deepEqual([r.hasil.transaksi, r.hasil.draf, r.hasil.saldoAwal, r.hasil.rev], [2, 1, 2, 8]);
  assert.deepEqual((await dir.kirim('riwayat-pajak', { id })).history, taxHistory);
  assert.equal((await dir.kirim('pindahkan', { company, entity: { ...entity, book: buku(id) } })).error.code, 'COMPANY_EXISTS');
  assert.equal((await dir.kirim('pindahkan', { company: { ...company, id: 'contoh', companyId: 'contoh' }, entity: { ...entity, companyId: 'contoh' } })).status, 422);
});

uji('data contoh tidak bisa disimpan di server, hapus perusahaan menyimpan datanya', async () => {
  const { dir, id } = await siapkan('dir-a');
  assert.equal((await dir.kirim('buat', { id: 'contoh', book: buku('contoh') })).status, 422);
  assert.equal((await dir.kirim('hapus', { id })).status, 200);
  assert.ok(!(await dir.kirim('daftar')).mentah.includes(id));
  assert.equal((await dir.kirim('simpan', { id, rev: 1, book: buku(id) })).status, 403);
  assert.equal((await pool.query('SELECT 1 FROM akpajak.books WHERE company_id = $1', [id])).rows.length, 1);
});

uji('AI hanya untuk akun yang masuk, dengan batas per akun', async () => {
  const tanya = o => o.kirim('ask', { history: [{ role: 'user', content: 'Halo' }] }, { alamat: '/api/ai/ask' });
  assert.equal((await tanya(orang())).status, 401);
  const { dir, id } = await siapkan('dir-a');
  const { o: staf } = await pegawai(dir, id, 'STAFF_FINANCE');
  const hasil = [];
  for (let i = 0; i < 21; i++) hasil.push((await tanya(staf)).status);
  assert.deepEqual([hasil[0], hasil[19], hasil[20]], [200, 200, 429]);
});

uji('masukan rusak tidak membocorkan rincian', async () => {
  const { dir, id } = await siapkan('dir-a');
  for (const [nama, data] of [['simpan', { id, rev: 1 }], ['simpan', { id, rev: 1, book: { v: 1, docs: [null], drafts: [], setup: {} } }], ['simpan', {}], ['pulihkan', {}], ['pulihkan', { backup: { companies: [null] } }], ['pindahkan', {}],
    ['pindahkan', { company: { id: 'x' }, entity: null }], ['pengguna-akses', { id, userId: "' OR 1=1" }], ['tidak-ada', {}], ['constructor', {}]]) {
    const r = await dir.kirim(nama, data);
    assert.ok(r.status >= 400 && r.status < 500, `${nama}: ${r.mentah}`);
    assert.ok(!/Cannot|undefined|akpajak|SELECT|node:/.test(r.mentah), r.mentah);
  }
  assert.equal((await dir.kirim('simpan', 'bukan-objek')).status, 400);
});

uji('server belum disiapkan: semua ditolak, bukan dibuka tanpa akun', async () => {
  const { createAppApi } = await import('../server/app-api.mjs');
  const api = createAppApi({ env: {}, hosted: true });
  const s = http.createServer((req, res) => api.handle(req, res));
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  const alamat = `http://127.0.0.1:${s.address().port}`;
  assert.deepEqual(await (await fetch(`${alamat}/api/app/status`)).json(), { ok: true, mode: 'server', siap: false, kurang: 'database' });
  assert.equal((await fetch(`${alamat}/api/app/masuk`, { method: 'POST', headers: { Origin: alamat }, body: '{}' })).status, 503);
  assert.equal((await api.authorizeAi({ headers: {} })).status, 503);
  s.close();
});
