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
    if (body.size > MAX_SEND) throw problem('PAYLOAD_TOO_LARGE', 'Data perusahaan ini terlalu besar untuk dikirim sekali jalan.');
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

/* ---------- lampiran: di buku hanya alamatnya, berkasnya dikirim sendiri-sendiri ---------- */
const hex = buffer => Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('');
const KINDS = [['/9j/', 'image/jpeg'], ['iVBORw0KGgo', 'image/png'], ['UklGR', 'image/webp'], ['JVBERi0', 'application/pdf'], ['UEsDB', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']];
const isInline = url => typeof url === 'string' && url.startsWith('data:');
const fileUrl = (id, hash) => `api/app/lampiran?c=${encodeURIComponent(id)}&h=${hash}`;
const hashes = new Map(), sent = new Set();
async function hashOf(url) {
  if (!hashes.has(url)) {
    const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), letter => letter.charCodeAt(0));
    hashes.set(url, hex(await crypto.subtle.digest('SHA-256', bytes)));
  }
  return hashes.get(url);
}
const urlsIn = book => [...new Set([...Object.values(book.bukti || {}).map(file => file && file.url), ...[...(book.docs || []), ...(book.drafts || [])].map(doc => doc && doc.lamp)])];
/* salinan buku dengan alamat lampiran diganti menurut `change` */
function withUrls(book, change) {
  const doc = item => (item && item.lamp ? { ...item, lamp: change(item.lamp) } : item);
  return {
    ...book, docs: (book.docs || []).map(doc), drafts: (book.drafts || []).map(doc),
    ...(book.bukti ? { bukti: Object.fromEntries(Object.entries(book.bukti).map(([key, file]) => [key, file && file.url ? { ...file, url: change(file.url) } : file])) } : {})
  };
}
async function sendFile(id, url) {
  const key = `${id}|${await hashOf(url)}`;
  if (sent.has(key)) return;
  const base64 = url.slice(url.indexOf(',') + 1), [, mime] = KINDS.find(([start]) => base64.startsWith(start)) || [];
  await call('lampiran-simpan', { id, data: mime ? `data:${mime};base64,${base64}` : url });
  sent.add(key);
}
/* lampiran baru -> alamat di server */
async function toServer(id, book, upload = true) {
  const inline = urlsIn(book).filter(isInline), changed = new Map();
  for (const url of inline) {
    if (upload) await sendFile(id, url);
    changed.set(url, fileUrl(id, await hashOf(url)));
  }
  return inline.length ? withUrls(book, url => changed.get(url) || url) : book;
}
/* alamat di server -> isi berkas, supaya file cadangan lengkap dan bisa dibuka di aplikasi lokal */
async function toFile(book) {
  const files = new Map(), waiting = urlsIn(book).filter(url => typeof url === 'string' && url.startsWith('api/app/lampiran?'));
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let url; (url = waiting.pop());) {
      const response = await fetch(url, { credentials: 'same-origin' });
      if (!response.ok) throw problem('ATTACHMENT_NOT_FOUND', 'Ada lampiran yang tidak bisa diambil. Cadangan dibatalkan supaya tidak terpotong.');
      const blob = await response.blob();
      files.set(url, await new Promise((resolve, fail) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = fail; reader.readAsDataURL(blob); }));
    }
  }));
  return files.size ? withUrls(book, url => files.get(url) || url) : book;
}

const sha256 = async text => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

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
    const company = { ...source, id, companyId: id }, full = { ...row.book, pid: id };
    const name = full.setup.nama || source.nama;
    /* bila pemindahan sebelumnya terputus, yang dilanjutkan hanya lampiran yang belum sampai */
    const finishFiles = async () => {
      const { kurang } = await call('lampiran-kurang', { id }), wanted = new Set(kurang);
      for (const url of urlsIn(full).filter(isInline)) if (wanted.has(await hashOf(url))) await sendFile(id, url);
      const left = (await call('lampiran-kurang', { id })).kurang.length;
      if (left) throw problem('ATTACHMENT_NOT_FOUND', `${left} lampiran belum sampai di server. Pilih file yang sama sekali lagi untuk melanjutkan.`);
      return wanted.size;
    };
    try {
      const book = await toServer(id, full, false);
      const { hasil, lampiranKurang } = await call('pindahkan', { company, entity: { ...row, id: webBookId(id), companyId: id, book } });
      if (lampiranKurang.length) await finishFiles();
      const same = hasil.sidik === await sha256(JSON.stringify(book)) && hasil.transaksi === book.docs.length && hasil.draf === book.drafts.length;
      results.push({ nama: name, ok: same, ...hasil, pesan: same ? 'Isi di server sama persis dengan file.' : 'Isi di server berbeda dengan file. Jangan dipakai dulu.' });
    } catch (error) {
      let message = error.message;
      if (error.code === 'COMPANY_EXISTS') {
        try {
          const added = await finishFiles();
          if (added) { results.push({ nama: name, ok: true, pesan: `${added} lampiran yang tertinggal sudah dikirim.` }); continue; }
        } catch (failure) { message = failure.message; }
      }
      results.push({ nama: name, ok: false, pesan: message });
    }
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
      save: async (id, value, rev) => (book(id) ? book(id).save(id, value, rev) : (await call('simpan', { id, book: await toServer(id, value), rev })).rev),
      /* bentuk yang sama dengan yang ada di server, untuk membandingkan sesudah bentrok */
      asStored: async (id, value) => (book(id) ? value : toServer(id, value)),
      create: async (id, value) => {
        const rev = (await call('buat', { id, book: withUrls(value, url => (isInline(url) ? '' : url)) })).rev;
        return urlsIn(value).some(isInline) ? (await call('simpan', { id, book: await toServer(id, value), rev })).rev : rev;
      },
      taxHistory: async id => (book(id) ? book(id).taxHistory(id) : (await call('riwayat-pajak', { id })).history),
      resetDemo: () => demo.webBook.resetDemo(),
      users: async id => (isDemo(id) ? [] : (await call('pengguna', { id })).users),
      setAccess: (id, userId, allowed) => call('pengguna-akses', { id, userId, allowed })
    },
    deleteCompany: id => call('hapus', { id }),
    exportBackup: async () => {
      const { backup } = await call('cadangan');
      for (const row of backup.entities) if (row.book) row.book = await toFile(row.book);
      return backup;
    },
    exportBook: toFile,
    importBackup: async backup => {
      const checked = validateBackup(backup);
      if (!checked.ok) throw new TypeError(`File cadangan tidak valid: ${checked.errors.join(' ')}`);
      const entities = [];
      for (const row of backup.entities) entities.push(row.book && !isDemo(row.companyId) ? { ...row, book: await toServer(row.companyId, row.book) } : row);
      return call('pulihkan', { backup: { ...backup, entities } });
    },
    accounts: {
      create: (id, data) => call('pengguna-baru', { id, ...data }),
      password: (id, userId, password) => call('pengguna-sandi', { id, userId, password }),
      active: (id, userId, aktif) => call('pengguna-aktif', { id, userId, aktif })
    },
    history: async id => (isDemo(id) ? [] : (await call('riwayat', { id })).riwayat),
    migrate
  };
}
