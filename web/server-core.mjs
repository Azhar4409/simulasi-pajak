/* Core untuk mode server: bentuknya sama dengan createLocalCore, tetapi buku dan akun ada di /api/app/*.
   Data contoh tetap di IndexedDB browser ini, supaya percobaan satu orang tidak terlihat orang lain. */
import { LocalAuthService } from '../src/core/auth.mjs';
import { validateBackup } from '../src/core/backup.mjs';
import { buildCore } from '../src/core/core-api.mjs';
import { openLocalDatabase } from '../src/core/database.mjs';
import { DEMO_COMPANY_ID, WEB_BOOK_TYPE, webBookId } from '../src/core/web-book.mjs';

const MAX_SEND = 4.3 * 1024 * 1024;
const problem = (code, message) => Object.assign(new Error(message), { code });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const isDemo = id => id === DEMO_COMPANY_ID;

async function call(name, data = {}, retries = 2) {
  let body = JSON.stringify(data);
  const headers = { 'Content-Type': 'application/json' };
  if (body.length > 50000) {
    body = await new Response(new Blob([body]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
    Object.assign(headers, { 'Content-Type': 'application/octet-stream', 'X-Isi': 'gzip' });
    if (body.size > MAX_SEND) throw problem('PAYLOAD_TOO_LARGE', 'Data perusahaan ini terlalu besar untuk dikirim. Kurangi lampiran foto atau PDF dulu.');
  }
  let response, result;
  try {
    response = await fetch(`api/app/${name}`, { method: 'POST', headers, body, credentials: 'same-origin' });
    result = await response.json();
  } catch {
    if (retries) { await pause(1500); return call(name, data, retries - 1); }
    throw problem('NETWORK', 'Server tidak bisa dihubungi. Periksa koneksi internet.');
  }
  if (response.ok) return result;
  if (response.status === 503 && retries) { await pause(1500); return call(name, data, retries - 1); }
  const error = result.error || {};
  throw problem(error.code || 'SERVER_ERROR', error.message || 'Terjadi kesalahan di server.');
}

class DemoAuth extends LocalAuthService {
  constructor(store, user) { super({ store, sessionStorage: {} }); this.user = { ...user, companyIds: [DEMO_COMPANY_ID] }; }
  async getCurrentUser() { return this.user; }
  logout() {}
}

const sha256 = async text => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), byte => byte.toString(16).padStart(2, '0')).join('');

/* cadangan lengkap dari aplikasi lokal: satu per satu perusahaan, lalu isi di server dibandingkan dengan isi file */
async function migrate(text) {
  const checked = validateBackup(text);
  if (!checked.ok) throw new TypeError(`File cadangan tidak valid: ${checked.errors.join(' ')}`);
  const { companies, entities } = checked.value;
  const results = [];
  for (const source of companies) {
    if (isDemo(source.id)) continue;
    const row = entities.find(item => item.companyId === source.id && item.entityType === WEB_BOOK_TYPE);
    const old = (source.trx || []).length;
    if (!row) {
      if (old) results.push({ nama: source.nama, ok: false, pesan: `${old} transaksi dari tampilan lama tidak dipindahkan.` });
      continue;
    }
    /* ID bawaan simulasi lokal sama di semua komputer, jadi diganti */
    const id = source.id === 'company-demo' ? `p${crypto.randomUUID()}` : source.id;
    const company = { ...source, id, companyId: id }, book = { ...row.book, pid: id };
    const name = book.setup.nama || source.nama;
    try {
      const { hasil } = await call('pindahkan', { company, entity: { ...row, id: webBookId(id), companyId: id, book } });
      const same = hasil.sidik === await sha256(JSON.stringify(book)) && hasil.transaksi === book.docs.length && hasil.draf === book.drafts.length;
      results.push({ nama: name, ok: same, ...hasil, pesan: same ? 'Isi di server sama persis dengan file.' : 'Isi di server berbeda dengan file. Jangan dipakai dulu.' });
    } catch (error) { results.push({ nama: name, ok: false, pesan: error.message }); }
  }
  return results;
}

export async function createServerCore() {
  let user = null, session = null, demo = null;
  const enter = async result => {
    user = result.user;
    session = { userId: user.id, expiresAt: result.expiresAt };
    const store = await openLocalDatabase({ name: `pembukuan-contoh-${user.id}` });
    demo = buildCore({ store, auth: new DemoAuth(store, user) });
    return user;
  };
  const book = id => (isDemo(id) ? demo.webBook : null);
  return {
    server: true,
    auth: {
      /* mengembalikan akun, atau null bila kata sandi sementara harus diganti dulu */
      login: async (username, password) => {
        const result = await call('masuk', { username, password }, 0);
        return result.gantiSandi ? null : enter(result);
      },
      changePassword: async (lama, baru) => {
        await call('sandi', { lama, baru }, 0);
        return enter(await call('sesi'));
      },
      getCurrentUser: async () => {
        try { return await enter(await call('sesi')); } catch (error) {
          if (/^(SESSION|PASSWORD_CHANGE)/.test(error.code)) return null;
          throw error;
        }
      },
      getSession: () => session,
      logout: () => call('keluar')
    },
    webBook: {
      list: async () => [...await demo.webBook.list(), ...(await call('daftar')).companies],
      save: async (id, value, rev) => (book(id) ? book(id).save(id, value, rev) : (await call('simpan', { id, book: value, rev })).rev),
      create: async (id, value) => (await call('buat', { id, book: value })).rev,
      taxHistory: async id => (book(id) ? book(id).taxHistory(id) : (await call('riwayat-pajak', { id })).history),
      resetDemo: () => demo.webBook.resetDemo(),
      users: async id => (isDemo(id) ? [] : (await call('pengguna', { id })).users),
      setAccess: (id, userId, allowed) => call('pengguna-akses', { id, userId, allowed })
    },
    deleteCompany: id => call('hapus', { id }),
    exportBackup: async () => (await call('cadangan')).backup,
    importBackup: backup => call('pulihkan', { backup }),
    accounts: {
      create: (id, data) => call('pengguna-baru', { id, ...data }),
      password: (id, userId, password) => call('pengguna-sandi', { id, userId, password }),
      active: (id, userId, aktif) => call('pengguna-aktif', { id, userId, aktif })
    },
    history: async id => (isDemo(id) ? [] : (await call('riwayat', { id })).riwayat),
    migrate
  };
}
