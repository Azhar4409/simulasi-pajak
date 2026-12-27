/* API akun dan pembukuan di server (/api/app/*). Aturan bisnis dan izin tetap dari src/core; berkas ini mengurus
   sesi, transaksi database, dan pemeriksaan yang tidak boleh diserahkan ke browser. */
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { AuthenticationError, LocalAuthService } from '../src/core/auth.mjs';
import { validateBackup } from '../src/core/backup.mjs';
import { buildCore } from '../src/core/core-api.mjs';
import { DATABASE_VERSION } from '../src/core/database.mjs';
import { roleHasPermission } from '../src/core/permissions.mjs';
import { DEMO_COMPANY_ID, WEB_BOOK_TYPE } from '../src/core/web-book.mjs';
import { assertJournals } from './jurnal.mjs';
import { loadFile, missingFiles, saveFile, XLSX } from './lampiran.mjs';
import { PgStore } from './pg-store.mjs';
import { redactBook, restoreBook, seesAll } from './samaran.mjs';
import {
  closeAllSessions, closeSession, countUse, createUser, hashPassword, normalizeUsername, openSession, readSession, SESSION_HOURS, verifyPassword
} from './accounts.mjs';
import web from '../server.js';

const MAX_BODY = 4.4 * 1024 * 1024; /* batas Vercel 4,5 MB */
const MAX_JSON = 64 * 1024 * 1024;
const fail = (status, code, message) => Object.assign(new Error(message), { status, code });
const isText = value => typeof value === 'string' && value.length > 0 && value.length <= 200;
const need = (value, label) => { if (!isText(value)) throw fail(400, 'INVALID_INPUT', `${label} tidak valid.`); return value; };
const sha256 = text => createHash('sha256').update(text).digest('hex');

async function readRaw(req) {
  if (req.readableEnded) { /* isi sudah dibaca hosting */
    const body = req.body;
    if (Buffer.isBuffer(body)) return body;
    return Buffer.from(typeof body === 'string' ? body : JSON.stringify(body || {}));
  }
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > MAX_BODY) throw fail(413, 'PAYLOAD_TOO_LARGE', 'Data yang dikirim terlalu besar.');
    parts.push(part);
  }
  return Buffer.concat(parts);
}
async function readInput(req) {
  const raw = await readRaw(req);
  if (raw.length > MAX_BODY) throw fail(413, 'PAYLOAD_TOO_LARGE', 'Data yang dikirim terlalu besar.');
  try {
    const text = req.headers['x-isi'] === 'gzip' ? gunzipSync(raw, { maxOutputLength: MAX_JSON }) : raw;
    const value = text.length ? JSON.parse(text.toString('utf8')) : {};
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* di bawah */ }
  throw fail(400, 'INVALID_JSON', 'Isi permintaan tidak valid.');
}

/* sesi sudah diperiksa di awal permintaan; peran dan akses dibaca ulang dari database setiap kali diperlukan */
class RequestAuth extends LocalAuthService {
  constructor(store, userId) {
    super({ store, sessionStorage: {} });
    this.userId = userId;
  }
  async getCurrentUser() {
    const user = await this.store.get('users', this.userId);
    return user && user.active ? user : null;
  }
  logout() {}
}

const changedDocs = (before = {}, after = {}) => {
  const list = book => new Map([...(book.docs || []).map(doc => [doc.id, `s${JSON.stringify(doc)}`]), ...(book.drafts || []).map(doc => [doc.id, `d${JSON.stringify(doc)}`])]);
  const old = list(before), now = list(after);
  return {
    tambah: [...now.keys()].filter(id => !old.has(id)).length,
    ubah: [...now].filter(([id, text]) => old.has(id) && old.get(id) !== text).length,
    hapus: [...old.keys()].filter(id => !now.has(id)).length
  };
};
const summary = row => ({
  rev: row.rev, sidik: sha256(JSON.stringify(row.book)), transaksi: row.book.docs.length, draf: row.book.drafts.length,
  barang: (row.book.barang || []).length, mitra: (row.book.mitra || []).length, saldoAwal: Object.keys(row.book.sa || {}).length
});

/* buku yang dikirim peran terbatas dipulihkan dulu dari samarannya, lalu lampirannya dipastikan sudah ada di server */
async function readBook({ store, db, sight }, id, book) {
  const row = await store.get('entities', `${WEB_BOOK_TYPE}:${id}`);
  const before = row && row.book, full = await sight.restore(id, book, before);
  if ((await missingFiles(db, id, full, before)).length) throw new TypeError('Ada lampiran yang belum terunggah. Coba simpan lagi.');
  return { before, book: full };
}

/* `lock`: perusahaan yang sedang ditulis dikunci selama transaksi, jadi dua penyimpanan bersamaan tidak saling menimpa */
const ACTIONS = {
  sesi: async ({ user, session }) => ({ user, expiresAt: session.expiresAt }),
  daftar: async ({ core, sight }) => {
    const companies = await core.webBook.list();
    for (const company of companies) company.book = await sight.redact(company.id, company.book);
    return { companies };
  },
  simpan: {
    lock: input => [need(input.id, 'Perusahaan')],
    run: async (at, { id, book: sent, rev }) => {
      const { core, auth, store, log } = at;
      await auth.assertCompanyAccess(id, 'company:write');
      /* versi diperiksa lebih dulu: samaran hanya bisa dipulihkan terhadap versi yang dibaca pengguna */
      const current = await store.get('entities', `${WEB_BOOK_TYPE}:${id}`);
      if ((current ? current.rev : 0) !== rev) throw Object.assign(new Error('Data perusahaan ini baru saja diubah di tab lain atau oleh pengguna lain.'), { code: 'WEB_BOOK_CONFLICT' });
      const { before, book } = await readBook(at, id, sent);
      const next = await core.webBook.save(id, book, rev);
      await log('simpan', id, { rev: next, ...changedDocs(before, book) });
      return { rev: next };
    }
  },
  buat: {
    lock: input => [need(input.id, 'Perusahaan')],
    run: async ({ core, db, log }, { id, book }) => {
      if ((await missingFiles(db, id, book)).length) throw new TypeError('Lampiran diunggah setelah perusahaannya dibuat.');
      const rev = await core.webBook.create(id, book);
      await log('buat perusahaan', id, { rev, ...changedDocs({}, book) });
      return { rev };
    }
  },
  hapus: {
    lock: input => [need(input.id, 'Perusahaan')],
    run: async ({ core, log }, { id }) => { await core.deleteCompany(id); await log('hapus perusahaan', id); return {}; }
  },
  'riwayat-pajak': async ({ core }, { id }) => ({ history: await core.webBook.taxHistory(need(id, 'Perusahaan')) }),
  /* satu berkas per permintaan; isinya diperiksa server */
  'lampiran-simpan': async ({ auth, db, user }, { id, data }) => {
    await auth.assertCompanyAccess(need(id, 'Perusahaan'), 'company:write');
    await auth.assertCompanyAccess(id, 'transaction:update');
    return saveFile(db, id, user.id, data);
  },
  /* untuk melanjutkan pemindahan yang terputus */
  'lampiran-kurang': async ({ auth, db, store }, { id }) => {
    await auth.assertCompanyAccess(need(id, 'Perusahaan'), 'data:restore');
    const row = await store.get('entities', `${WEB_BOOK_TYPE}:${id}`);
    return { kurang: row ? await missingFiles(db, id, row.book) : [] };
  },
  cadangan: async ({ core, sight, log }) => {
    sight.assertAll();
    const backup = await core.exportBackup();
    for (const company of backup.companies) await log('unduh cadangan', company.id);
    return { backup };
  },
  pulihkan: {
    lock: ({ backup }) => (Array.isArray((backup || {}).companies) ? backup.companies.map(company => String((company || {}).id)) : []),
    run: async ({ core, db, sight, store, log }, { backup }) => {
      sight.assertAll();
      if (((backup || {}).entities || []).some(row => row && row.entityType !== WEB_BOOK_TYPE)) throw new TypeError('Cadangan memuat jenis data yang tidak didukung server.');
      /* izin perusahaannya diperiksa importBackup; lampiran diperiksa sesudahnya di transaksi yang sama */
      const books = ((backup || {}).entities || []).filter(row => row && row.book);
      const old = new Map();
      for (const row of books) old.set(row.companyId, ((await store.get('entities', `${WEB_BOOK_TYPE}:${row.companyId}`)) || {}).book);
      await core.importBackup(backup);
      for (const row of books) if ((await missingFiles(db, row.companyId, row.book, old.get(row.companyId))).length) throw new TypeError('Ada lampiran di cadangan yang belum terunggah. Coba pulihkan lagi.');
      for (const company of backup.companies) await log('pulihkan cadangan', company.id);
      return {};
    }
  },
  /* memindahkan satu perusahaan dari cadangan aplikasi lokal; ID, isi, dan riwayat dipertahankan */
  pindahkan: {
    lock: input => [need(((input || {}).company || {}).id, 'Perusahaan')],
    run: async ({ core, auth, db, sight, store, log }, { company, entity }) => {
      const backup = { format: 'accounting-core-backup', schemaVersion: DATABASE_VERSION, companies: [company], entities: [entity] };
      const checked = validateBackup(backup);
      if (!checked.ok) throw new TypeError(`Data perusahaan tidak valid: ${checked.errors.join(' ')}`);
      if (company.id === DEMO_COMPANY_ID || entity.entityType !== WEB_BOOK_TYPE || (entity.book || {}).pid !== company.id) throw new TypeError('Data perusahaan ini tidak bisa dipindahkan.');
      await auth.assertPermission('company:create');
      await auth.assertPermission('data:restore');
      sight.assertAll();
      if (await store.get('companies', company.id)) throw fail(409, 'COMPANY_EXISTS', 'Perusahaan ini sudah ada di server.');
      await store.addCompanyAndGrant(company);
      await core.importBackup(backup);
      const saved = summary(await store.get('entities', `${WEB_BOOK_TYPE}:${company.id}`));
      await log('pindahkan dari lokal', company.id, saved);
      return { hasil: saved, lampiranKurang: await missingFiles(db, company.id, entity.book) };
    }
  },
  riwayat: async ({ auth, db }, { id }) => {
    await auth.assertCompanyAccess(need(id, 'Perusahaan'), 'audit:read');
    const { rows } = await db.query(`SELECT l.at, l.action, l.detail, u.display_name AS nama FROM akpajak.audit_log l
      LEFT JOIN akpajak.users u ON u.id = l.user_id WHERE l.company_id = $1 ORDER BY l.id DESC LIMIT 50`, [id]);
    return { riwayat: rows };
  },

  /* ---------- akun ---------- */
  pengguna: async ({ auth, db }, { id }) => {
    const actor = await auth.assertCompanyAccess(need(id, 'Perusahaan'), 'users:manage');
    const { rows } = await db.query(`SELECT u.id, u.username, u.display_name AS nama, u.role, u.active AS aktif,
        EXISTS (SELECT 1 FROM akpajak.company_access a WHERE a.user_id = u.id AND a.company_id = $2) AS akses, ${MANAGEABLE} AS kelola
      FROM akpajak.users u WHERE ${VISIBLE} ORDER BY u.display_name, u.username`, [actor.id, id]);
    return { users: rows };
  },
  'pengguna-baru': async ({ auth, db, log }, { id, username, nama, role, password }) => {
    const actor = await auth.assertCompanyAccess(need(id, 'Perusahaan'), 'users:manage');
    if (role === 'DIREKTUR' && actor.role !== 'DIREKTUR') throw new AuthenticationError('PERMISSION_DENIED', 'Hanya Direktur yang bisa membuat akun Direktur.');
    const userId = await createUser(db, { username, name: nama, role, password, createdBy: actor.id });
    await db.query('INSERT INTO akpajak.company_access (company_id, user_id) VALUES ($1, $2)', [id, userId]);
    await log('buat akun', id, { akun: normalizeUsername(username), peran: role });
    return { id: userId };
  },
  'pengguna-akses': async ({ auth, db, log }, { id, userId, allowed }) => {
    const actor = await auth.assertCompanyAccess(need(id, 'Perusahaan'), 'users:manage');
    if (actor.id === userId) throw new TypeError('Akses akun sendiri tidak dapat diubah.');
    const target = await visibleUser(db, actor, id, userId);
    if (target.role === 'DIREKTUR' && actor.role !== 'DIREKTUR') throw new AuthenticationError('PERMISSION_DENIED', 'Akses Direktur hanya bisa diubah Direktur lain.');
    await db.query(allowed === true ? 'INSERT INTO akpajak.company_access (company_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING'
      : 'DELETE FROM akpajak.company_access WHERE company_id = $1 AND user_id = $2', [id, userId]);
    await log(allowed === true ? 'beri akses' : 'cabut akses', id, { akun: target.username });
    return {};
  },
  'pengguna-sandi': async ({ auth, db, log }, { id, userId, password }) => {
    const target = await managedUser(auth, db, id, userId);
    await db.query('UPDATE akpajak.users SET password_hash = $2, must_change = true WHERE id = $1', [userId, await hashPassword(password, target.username)]);
    await closeAllSessions(db, userId);
    await log('ganti sandi akun', id, { akun: target.username });
    return {};
  },
  'pengguna-aktif': async ({ auth, db, log }, { id, userId, aktif }) => {
    const target = await managedUser(auth, db, id, userId);
    await db.query('UPDATE akpajak.users SET active = $2 WHERE id = $1', [userId, aktif === true]);
    if (aktif !== true) await closeAllSessions(db, userId);
    await log(aktif === true ? 'aktifkan akun' : 'nonaktifkan akun', id, { akun: target.username });
    return {};
  }
};

/* $1 = akun yang mengelola. Terlihat: berbagi perusahaan dengannya atau dibuat olehnya. Bisa dikelola: bukan dirinya, tidak lebih
   tinggi perannya, dan tidak punya perusahaan di luar cakupannya (supaya ganti sandi tidak membuka perusahaan lain). */
const VISIBLE = `(u.created_by = $1 OR EXISTS (SELECT 1 FROM akpajak.company_access x JOIN akpajak.company_access y ON y.company_id = x.company_id
  JOIN akpajak.companies c ON c.id = x.company_id AND c.deleted_at IS NULL WHERE x.user_id = $1 AND y.user_id = u.id))`;
const MANAGEABLE = `(u.id <> $1 AND (u.role <> 'DIREKTUR' OR (SELECT role FROM akpajak.users WHERE id = $1) = 'DIREKTUR')
  AND NOT EXISTS (SELECT 1 FROM akpajak.company_access y WHERE y.user_id = u.id
    AND NOT EXISTS (SELECT 1 FROM akpajak.company_access x WHERE x.user_id = $1 AND x.company_id = y.company_id)))`;
async function visibleUser(db, actor, id, userId) {
  if (!/^[0-9a-f-]{36}$/.test(String(userId))) throw new TypeError('Akun tidak ditemukan.');
  const { rows: [row] } = await db.query(`SELECT u.id, u.username, u.role, ${MANAGEABLE} AS kelola FROM akpajak.users u WHERE u.id = $2 AND ${VISIBLE} FOR UPDATE OF u`, [actor.id, userId]);
  if (!row) throw new TypeError('Akun tidak ditemukan.');
  return row;
}
async function managedUser(auth, db, id, userId) {
  const target = await visibleUser(db, await auth.assertCompanyAccess(need(id, 'Perusahaan'), 'users:manage'), id, userId);
  if (!target.kelola) throw new AuthenticationError('PERMISSION_DENIED', 'Akun ini tidak bisa Anda kelola.');
  return target;
}

function describe(error) {
  if (error.status) return error;
  if (error instanceof AuthenticationError) return Object.assign(error, { status: /^(SESSION|INVALID)/.test(error.code) ? 401 : 403 });
  if (error.code === 'JOURNAL_INVALID') return Object.assign(error, { status: 422 });
  if (error.code === 'WEB_BOOK_CONFLICT') return Object.assign(error, { status: 409 });
  if (error.code === '23505') return fail(409, 'ALREADY_EXISTS', 'Data ini sudah ada.');
  if (/^(ECONN|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|57P|08|53|28|3D|42P01|3F000)/.test(String(error.code)) || /timeout|Connection terminated/i.test(error.message)) {
    return fail(503, 'DATABASE_UNAVAILABLE', 'Database belum bisa dihubungi. Coba lagi sebentar.');
  }
  /* pesan validasi core berupa TypeError berbahasa Indonesia; TypeError bawaan mesin tidak diteruskan */
  if (error instanceof TypeError && !/^(Cannot|Invalid|Reduce|Converting|Class)|is not |undefined|object null/.test(error.message)) return fail(422, 'REJECTED', error.message);
  return fail(error instanceof TypeError ? 400 : 500, error instanceof TypeError ? 'INVALID_INPUT' : 'SERVER_ERROR', error instanceof TypeError ? 'Data yang dikirim tidak valid.' : 'Terjadi kesalahan di server.');
}

export function createAppApi({ env = process.env, pool: givenPool, hosted = false, clock } = {}) {
  /* server hosting memakai UTC; tanggal "hari ini" harus mengikuti Indonesia (zona paling timur, supaya tidak ada yang tertolak) */
  if (hosted) process.env.TZ = 'Asia/Jayapura';
  let opening = null;
  const configured = Boolean(givenPool || env.DATABASE_URL);
  const getPool = () => (opening ||= givenPool ? Promise.resolve(givenPool) : import('pg').then(({ default: pg }) => {
    const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: hosted ? 3 : 10, idleTimeoutMillis: 5000, connectionTimeoutMillis: 8000 });
    pool.on('error', error => console.error('Koneksi database terputus:', error.code || error.name));
    return pool;
  }));
  const secure = req => hosted || String(req.headers['x-forwarded-proto'] || '').split(',')[0] === 'https';
  const cookieName = req => (secure(req) ? '__Host-sesi' : 'sesi');
  const token = req => (String(req.headers.cookie || '').split(';').map(part => part.trim().split('=')).find(([name]) => name === cookieName(req)) || [])[1];
  const cookie = (req, value, maxAge) => ({ 'Set-Cookie': `${cookieName(req)}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure(req) ? '; Secure' : ''}` });

  async function transaction(run) {
    const db = await (await getPool()).connect();
    let broken;
    try {
      await db.query('BEGIN');
      const result = await run(db);
      await db.query('COMMIT');
      return result;
    } catch (error) {
      try { await db.query('ROLLBACK'); } catch (failure) { broken = failure; }
      throw error;
    } finally { db.release(broken); }
  }
  const context = async (db, session) => {
    const store = new PgStore(db, session.userId);
    const auth = new RequestAuth(store, session.userId);
    const user = auth.publicUser(await auth.assertPermission('company:read'));
    const can = permission => roleHasPermission(user.role, permission), viewer = user.displayName || user.username;
    const maskKey = async id => ((await db.query('SELECT mask_key FROM akpajak.companies WHERE id = $1', [id])).rows[0] || {}).mask_key || '';
    const sight = {
      redact: async (id, book) => (seesAll(can) ? book : redactBook(book, can, await maskKey(id), viewer).book),
      restore: async (id, book, before) => (seesAll(can) ? book : restoreBook(book, before, can, await maskKey(id), viewer)),
      assertAll: () => { if (!seesAll(can)) throw new AuthenticationError('PERMISSION_DENIED', 'Peran ini tidak punya izin melihat semua data perusahaan.'); }
    };
    return {
      db, store, auth, session, sight, core: buildCore({ store, auth, clock, demo: false, assertJournals }), user,
      log: (action, companyId, detail = {}) => db.query('INSERT INTO akpajak.audit_log (user_id, company_id, action, detail) VALUES ($1, $2, $3, $4)', [session.userId, companyId, action, JSON.stringify(detail)])
    };
  };

  async function status() {
    if (!configured) return { siap: false, kurang: 'database' };
    try {
      const { rows: [row] } = await (await getPool()).query('SELECT EXISTS (SELECT 1 FROM akpajak.users WHERE active) AS ada');
      return row.ada ? { siap: true } : { siap: false, kurang: 'akun' };
    } catch (error) {
      console.error('Status database:', error.code || error.name);
      return { siap: false, kurang: /^(42P01|3F000)$/.test(error.code) ? 'tabel' : 'koneksi' };
    }
  }

  async function login(req, input) {
    const pool = await getPool();
    const found = await verifyPassword(pool, input.username, input.password, web.clientAddress(req, hosted));
    return transaction(async db => {
      const opened = await openSession(db, found.id);
      const { user, log } = await context(db, { userId: found.id });
      await log('masuk', null);
      return { data: { user, expiresAt: opened.expiresAt, gantiSandi: found.must_change }, headers: cookie(req, opened.token, SESSION_HOURS * 3600) };
    });
  }
  async function changePassword(req, session, input) {
    const pool = await getPool();
    const { rows: [row] } = await pool.query('SELECT username FROM akpajak.users WHERE id = $1', [session.userId]);
    await verifyPassword(pool, row.username, input.lama, web.clientAddress(req, hosted));
    if (input.lama === input.baru) throw new TypeError('Kata sandi baru harus berbeda.');
    const hash = await hashPassword(input.baru, row.username);
    return transaction(async db => {
      await db.query('UPDATE akpajak.users SET password_hash = $2, must_change = false WHERE id = $1', [session.userId, hash]);
      await closeAllSessions(db, session.userId);
      const opened = await openSession(db, session.userId);
      await (await context(db, session)).log('ganti sandi sendiri', null);
      return { data: { expiresAt: opened.expiresAt }, headers: cookie(req, opened.token, SESSION_HOURS * 3600) };
    });
  }

  async function download(req) {
    if (!configured) throw fail(503, 'SERVER_NOT_READY', 'Database server belum dipasang.');
    const session = await readSession(await getPool(), token(req));
    if (!session || session.mustChange) throw new AuthenticationError('SESSION_REQUIRED', 'Sesi sudah berakhir. Silakan masuk lagi.');
    const query = new URL(req.url, 'http://x').searchParams;
    return transaction(async db => {
      const { auth } = await context(db, session), id = need(query.get('c'), 'Perusahaan');
      await auth.assertCompanyAccess(id, 'document:read');
      return { file: await loadFile(db, id, query.get('h')) };
    });
  }

  async function run(req, name) {
    if (req.method === 'GET' && name === 'status') return { data: { mode: 'server', ...(await status()) } };
    if (req.method === 'GET' && name === 'lampiran') return download(req);
    if (req.method !== 'POST') throw fail(405, 'METHOD_NOT_ALLOWED', 'Metode tidak didukung.');
    if (!web.isSameSiteOrigin(req)) throw fail(403, 'FORBIDDEN_ORIGIN', 'Origin tidak diizinkan.');
    if (!configured) throw fail(503, 'SERVER_NOT_READY', 'Database server belum dipasang.');
    if (name === 'masuk') return login(req, await readInput(req));
    const session = await readSession(await getPool(), token(req));
    if (name === 'keluar') {
      if (session) await closeSession(await getPool(), token(req));
      return { data: {}, headers: cookie(req, '', 0) };
    }
    if (!session) throw new AuthenticationError('SESSION_REQUIRED', 'Sesi sudah berakhir. Silakan masuk lagi.');
    if (name === 'sandi') return changePassword(req, session, await readInput(req));
    if (session.mustChange) throw fail(403, 'PASSWORD_CHANGE_REQUIRED', 'Ganti kata sandi sementara dulu.');
    const action = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : null;
    if (!action) throw fail(404, 'NOT_FOUND', 'Alamat API tidak ditemukan.');
    const input = await readInput(req);
    return transaction(async db => {
      if (action.lock) for (const id of [...new Set(action.lock(input))].sort()) await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [id]);
      return { data: await (action.run || action)(await context(db, session), input) };
    });
  }

  return {
    async handle(req, res) {
      const name = new URL(req.url, 'http://x').pathname.slice('/api/app/'.length);
      try {
        const { data, headers, file } = await run(req, name);
        if (file) {
          res.writeHead(200, {
            'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Type': file.mime, 'Content-Length': file.bytes.length, 'Cache-Control': 'private, no-store',
            'Content-Security-Policy': "default-src 'none'; sandbox", 'Content-Disposition': file.mime === 'application/pdf' ? 'attachment; filename="lampiran.pdf"' : file.mime === XLSX ? 'attachment; filename="lampiran.xlsx"' : 'inline'
          });
          return res.end(file.bytes);
        }
        const text = Buffer.from(JSON.stringify({ ok: true, ...data }));
        const zip = text.length > 2000 && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
        res.writeHead(200, {
          'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
          ...(zip ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}), ...headers
        });
        res.end(zip ? gzipSync(text) : text);
      } catch (error) {
        const shown = describe(error);
        if (shown.status >= 500) console.error(`API ${/^[a-z-]{1,30}$/.test(name) ? name : '?'} gagal:`, error.code || error.name, shown.status === 500 ? String(error.stack).split('\n').slice(1, 3).join(' ') : '');
        web.sendError(res, shown.status, shown.code, shown.message, error.wait ? { 'Retry-After': String(error.wait) } : null);
      }
    },
    /* dipakai fungsi AI: null = boleh, selain itu alasan penolakannya */
    async authorizeAi(req) {
      try {
        if (!configured) throw fail(503, 'SERVER_NOT_READY', 'Database server belum dipasang.');
        const pool = await getPool();
        const session = await readSession(pool, token(req));
        if (!session || session.mustChange) throw fail(401, 'SESSION_REQUIRED', 'Masuk dulu untuk memakai AI.');
        const wait = await countUse(pool, `ai:${session.userId}`, 20, 60) || await countUse(pool, 'ai:semua', Number(env.AI_DAILY_LIMIT) || 300, 86400);
        if (wait) throw Object.assign(fail(429, 'AI_RATE_LIMIT', wait > 60 ? 'Jatah AI hari ini sudah habis.' : 'Terlalu banyak permintaan AI. Coba lagi sebentar.'), { wait });
        return null;
      } catch (error) {
        const { status: code, code: name, message } = describe(error);
        return { status: code, code: name, message, headers: error.wait ? { 'Retry-After': String(error.wait) } : null };
      }
    },
    async close() { if (opening && !givenPool) await (await opening).end(); }
  };
}
