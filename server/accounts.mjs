/* Akun server: kata sandi bcrypt, sesi, dan pembatas percobaan. Kata sandi dan sidiknya tidak pernah dikirim ke browser. */
import { createHash, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { AuthenticationError } from '../src/core/auth.mjs';
import { ROLES } from '../src/core/permissions.mjs';

const COST = 12;
export const SESSION_HOURS = 8;
const DUMMY_HASH = bcrypt.hashSync(randomBytes(24).toString('hex'), COST);
const digest = token => createHash('sha256').update(token).digest('hex');
export const normalizeUsername = value => String(value || '').trim().toLowerCase();

export async function hashPassword(password, username) {
  const text = typeof password === 'string' ? password : '';
  if (text.length < 10) throw new TypeError('Kata sandi minimal 10 karakter.');
  if (Buffer.byteLength(text) > 72) throw new TypeError('Kata sandi terlalu panjang, maksimal 72 karakter.');
  if (text.toLowerCase().includes(username) || new Set(text).size < 5) throw new TypeError('Kata sandi terlalu mudah ditebak.');
  return bcrypt.hash(text, COST);
}

/* menambah hitungan dan mengembalikan sisa detik bila sudah melewati batas */
export async function countUse(db, key, limit, seconds) {
  const { rows: [row] } = await db.query(`INSERT INTO akpajak.counters AS c (key, count, resets_at) VALUES ($1, 1, now() + $2 * interval '1 second')
    ON CONFLICT (key) DO UPDATE SET count = CASE WHEN c.resets_at <= now() THEN 1 ELSE c.count + 1 END,
      resets_at = CASE WHEN c.resets_at <= now() THEN excluded.resets_at ELSE c.resets_at END
    RETURNING count, ceil(extract(epoch FROM resets_at - now()))::int AS wait`, [key, seconds]);
  return row.count > limit ? Math.max(1, row.wait) : 0;
}

const LOGIN_WINDOW = 15 * 60;
async function limitLogin(db, username, ip) {
  const waits = [
    await countUse(db, `login:${username}|${ip}`, 5, LOGIN_WINDOW),
    await countUse(db, `login:ip:${ip}`, 60, LOGIN_WINDOW),
    await countUse(db, `login:akun:${username}`, 50, LOGIN_WINDOW)
  ];
  const wait = Math.max(...waits);
  if (wait) throw Object.assign(new Error(`Terlalu banyak percobaan masuk. Coba lagi ${Math.ceil(wait / 60)} menit lagi.`), { status: 429, code: 'LOGIN_RATE_LIMIT', wait });
}

/* memeriksa kata sandi; percobaan salah tetap tercatat karena tidak ikut transaksi pemanggil */
export async function verifyPassword(pool, username, password, ip) {
  const name = normalizeUsername(username).slice(0, 80);
  await limitLogin(pool, name, ip);
  const { rows: [user] } = await pool.query('SELECT id, password_hash, must_change FROM akpajak.users WHERE username = $1 AND active', [name]);
  const text = typeof password === 'string' ? password.slice(0, 200) : '';
  const match = await bcrypt.compare(text, user ? user.password_hash : DUMMY_HASH);
  if (!user || !match) throw new AuthenticationError('INVALID_CREDENTIALS', 'Nama pengguna atau kata sandi tidak valid.');
  await pool.query('DELETE FROM akpajak.counters WHERE key = $1', [`login:${name}|${ip}`]);
  return user;
}

export async function openSession(db, userId) {
  const token = randomBytes(32).toString('base64url');
  await db.query('DELETE FROM akpajak.sessions WHERE expires_at <= now()');
  await db.query(`DELETE FROM akpajak.counters WHERE resets_at <= now()`);
  const { rows: [row] } = await db.query(`INSERT INTO akpajak.sessions (token_hash, user_id, expires_at)
    VALUES ($1, $2, now() + $3 * interval '1 hour') RETURNING expires_at`, [digest(token), userId, SESSION_HOURS]);
  return { token, expiresAt: row.expires_at.getTime() };
}

export async function readSession(db, token) {
  if (!token) return null;
  const { rows: [row] } = await db.query(`SELECT s.user_id, s.expires_at, u.must_change FROM akpajak.sessions s
    JOIN akpajak.users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active`, [digest(token)]);
  return row ? { userId: row.user_id, expiresAt: row.expires_at.getTime(), mustChange: row.must_change } : null;
}
export const closeSession = (db, token) => db.query('DELETE FROM akpajak.sessions WHERE token_hash = $1', [digest(token || '')]);
export const closeAllSessions = (db, userId) => db.query('DELETE FROM akpajak.sessions WHERE user_id = $1', [userId]);

export async function createUser(db, { username, name, role, password, createdBy = null, mustChange = true }) {
  const login = normalizeUsername(username);
  const displayName = String(name || '').trim();
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(login)) throw new TypeError('Nama masuk 3 sampai 40 karakter: huruf kecil, angka, titik, garis.');
  if (!displayName || displayName.length > 80) throw new TypeError('Nama wajib diisi, maksimal 80 karakter.');
  if (!ROLES[role]) throw new TypeError('Peran tidak dikenal.');
  const { rows: [row] } = await db.query(`INSERT INTO akpajak.users (username, display_name, role, password_hash, must_change, created_by)
    VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (username) DO NOTHING RETURNING id`,
  [login, displayName, role, await hashPassword(password, login), mustChange, createdBy]);
  if (!row) throw new TypeError('Nama masuk sudah dipakai.');
  return row.id;
}

export async function applySchema(db) {
  await db.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
}
