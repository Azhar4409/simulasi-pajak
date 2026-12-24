import { permissionsForRole, roleHasPermission } from './permissions.mjs';

export const SESSION_KEY = 'accounting-core.session.v1';
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS = 120000;

export class AuthenticationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AuthenticationError';
    this.code = code;
  }
}

function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase();
}

export async function derivePasswordHash(password, salt, cryptoProvider = globalThis.crypto) {
  if (!cryptoProvider || !cryptoProvider.subtle || typeof TextEncoder === 'undefined') {
    throw new Error('Web Crypto tidak tersedia; autentikasi lokal tidak dapat dijalankan.');
  }
  const key = await cryptoProvider.subtle.importKey(
    'raw',
    new TextEncoder().encode(String(password)),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await cryptoProvider.subtle.deriveBits({
    name: 'PBKDF2',
    salt: new TextEncoder().encode(salt),
    iterations: PBKDF2_ITERATIONS,
    hash: 'SHA-256'
  }, key, 256);
  return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('');
}

function equalHash(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

export class LocalAuthService {
  constructor({ store, sessionStorage, clock = () => Date.now(), ttlMs = SESSION_TTL_MS, cryptoProvider = globalThis.crypto }) {
    if (!store || !sessionStorage) throw new TypeError('Store dan sessionStorage wajib disediakan.');
    this.store = store;
    this.sessionStorage = sessionStorage;
    this.clock = clock;
    this.ttlMs = ttlMs;
    this.cryptoProvider = cryptoProvider;
  }

  async login(username, password) {
    const normalized = normalizeUsername(username);
    if (!normalized || typeof password !== 'string' || !password) {
      throw new AuthenticationError('INVALID_CREDENTIALS', 'Nama pengguna atau kata sandi tidak valid.');
    }
    const users = await this.store.list('users');
    const user = users.find(item => item.username === normalized && item.active !== false);
    if (!user || !user.passwordSalt || !user.passwordHash) {
      throw new AuthenticationError('INVALID_CREDENTIALS', 'Nama pengguna atau kata sandi tidak valid.');
    }
    const candidate = await derivePasswordHash(password, user.passwordSalt, this.cryptoProvider);
    if (!equalHash(candidate, user.passwordHash)) {
      throw new AuthenticationError('INVALID_CREDENTIALS', 'Nama pengguna atau kata sandi tidak valid.');
    }
    const now = this.clock();
    const session = {
      userId: user.id,
      username: user.username,
      role: user.role,
      issuedAt: now,
      expiresAt: now + this.ttlMs
    };
    this.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return this.publicUser(user);
  }

  logout() {
    this.sessionStorage.removeItem(SESSION_KEY);
  }

  getSession() {
    const raw = this.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    let session;
    try {
      session = JSON.parse(raw);
    } catch (error) {
      this.logout();
      return null;
    }
    if (!session || typeof session.userId !== 'string' || !Number.isFinite(session.expiresAt) || session.expiresAt <= this.clock()) {
      this.logout();
      return null;
    }
    return session;
  }

  async getCurrentUser() {
    const session = this.getSession();
    if (!session) return null;
    const user = await this.store.get('users', session.userId);
    if (!user || user.active === false) {
      this.logout();
      return null;
    }
    return user;
  }

  async hasPermission(permission) {
    const user = await this.getCurrentUser();
    return !!user && roleHasPermission(user.role, permission);
  }

  async assertPermission(permission) {
    const user = await this.getCurrentUser();
    if (!user) throw new AuthenticationError('SESSION_REQUIRED', 'Sesi lokal tidak aktif; silakan masuk kembali.');
    if (!roleHasPermission(user.role, permission)) {
      throw new AuthenticationError('PERMISSION_DENIED', 'Peran Anda tidak memiliki izin untuk operasi ini.');
    }
    return user;
  }

  async assertCompanyAccess(companyId, permission = 'company:read') {
    const user = await this.assertPermission(permission);
    if (!Array.isArray(user.companyIds) || !user.companyIds.includes(companyId)) {
      throw new AuthenticationError('COMPANY_ACCESS_DENIED', 'Perusahaan tidak berada dalam cakupan akses akun ini.');
    }
    return user;
  }

  publicUser(user) {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      companyIds: [...user.companyIds],
      permissions: permissionsForRole(user.role)
    };
  }
}
