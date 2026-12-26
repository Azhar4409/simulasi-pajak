/* Penghubung tampilan (web/app.js) dengan core: login, hak akses, penyimpanan, dan AI.
   Tampilan membaca/menulis secara sinkron lewat CoreLS; di sini disalin secara berurutan ke core:
   IndexedDB (../src/core/core.mjs) saat lokal, atau server (server-core.mjs) bila server memakai database. */
import { roleHasPermission } from '../src/core/permissions.mjs';
import { DEMO_COMPANY_ID, DEMO_COMPANY_NAME } from '../src/core/web-book.mjs';
import { applyAgain, sameBook } from './gabung.mjs';

const KEY = 'sim-web-akpajak-v1', RKEY = `${KEY}_perusahaan`, slotKey = id => `${KEY}__${id}`;
const ROLE_NAMES = {
  DIREKTUR: 'Direktur', ADMIN: 'Admin', MANAGER_FINANCE: 'Manager Finance', STAFF_FINANCE: 'Staff Finance', PIHAK_LAIN: 'Pihak lain'
};
const USER_ROLES = new Set(['STAFF_FINANCE', 'PIHAK_LAIN']);
const roleName = role => ROLE_NAMES[role] || role;
const denied = message => Object.assign(new Error(message), { izin: true });
/* penolakan yang bukan salah isian: perubahan pengguna ditahan, tidak dibuang */
const KEEPS_CHANGES = new Set(['WEB_BOOK_CONFLICT', 'NETWORK', 'DATABASE_UNAVAILABLE', 'SERVER_ERROR', 'PAYLOAD_TOO_LARGE']);
const isSessionError = error => /^(UNAUTHENTICATED|NOT_AUTHENTICATED|SESSION|AUTH_REQUIRED)/.test(error.code || '');

const passwordField = (name, label, complete) => `<label>${label}<input name="${name}" type="password" autocomplete="${complete}" required></label>`;

/* satu kartu di atas aplikasi; `submit` mengembalikan akun bila berhasil masuk */
function askForm(html, message, submit) {
  const box = document.createElement('div');
  box.id = 'masuk';
  box.innerHTML = `<form class="card" novalidate>${html}
    <label class="lihat"><input type="checkbox"> Tampilkan kata sandi</label>
    <p class="galat" role="alert"></p><button class="btn" type="submit">Masuk</button></form>`;
  document.body.appendChild(box);
  document.getElementById('app').inert = true;
  const form = box.querySelector('form'), error = box.querySelector('.galat'), button = box.querySelector('button');
  const secrets = [...form.querySelectorAll('[type=password]')];
  form.querySelector('.lihat input').addEventListener('change', event => { for (const input of secrets) input.type = event.target.checked ? 'text' : 'password'; });
  error.textContent = message;
  form.querySelector('input').focus();
  return new Promise(resolve => form.addEventListener('submit', async event => {
    event.preventDefault();
    button.disabled = true;
    error.textContent = '';
    try {
      const result = await submit(form.elements);
      box.remove();
      document.getElementById('app').inert = false;
      resolve(result);
    } catch (failure) {
      error.textContent = failure.message;
      button.disabled = false;
      secrets[0].select();
    }
  }));
}

async function showLogin(core) {
  let temporary = '';
  const user = await askForm(`<h1>Masuk</h1><p class="hint">Pembukuan Pajak. Menu dan hak akses mengikuti peran akun.</p>
    <label>Nama pengguna<input name="u" autocomplete="username" autocapitalize="none" required></label>${passwordField('p', 'Kata sandi', 'current-password')}`, '',
  async fields => {
    temporary = fields.p.value;
    return core.auth.login(fields.u.value, temporary);
  });
  if (user) return user;
  return askForm(`<h1>Ganti kata sandi</h1><p class="hint">Kata sandi Anda masih sementara. Buat yang baru, minimal 10 karakter.</p>
    ${passwordField('baru', 'Kata sandi baru', 'new-password')}${passwordField('ulang', 'Ulangi kata sandi baru', 'new-password')}`, '',
  async fields => {
    if (fields.baru.value !== fields.ulang.value) throw new Error('Kedua kata sandi baru tidak sama.');
    return core.auth.changePassword(temporary, fields.baru.value);
  });
}

function createStorage(core, user, companies) {
  const memory = new Map(), saved = new Map(), legacy = new Map();
  const activeKey = `pembukuan-web-aktif:${user.id}`;
  const held = new Map();
  let waiting = new Map(), chain = Promise.resolve(), busy = 0, leaving = false;
  const can = permission => roleHasPermission(user.role, permission);

  for (const company of companies) {
    legacy.set(company.id, company.legacyTransactions);
    saved.set(company.id, { rev: company.rev, json: company.book ? JSON.stringify(company.book) : null });
  }
  const known = companies.map(company => company.id);
  const stored = localStorage.getItem(activeKey);
  const active = known.includes(stored) ? stored : (core.server && known.find(id => id !== DEMO_COMPANY_ID)) || DEMO_COMPANY_ID;
  for (const company of companies) {
    const json = saved.get(company.id).json;
    if (!json && company.id === DEMO_COMPANY_ID) continue; /* data contoh dibuat oleh tampilan */
    memory.set(company.id === active ? KEY : slotKey(company.id), json || JSON.stringify({
      pid: company.id, __baru: { nama: company.nama, npwp: company.npwp, bentuk: company.bentuk || 'CV', pkp: company.pkp }
    }));
  }
  memory.set(RKEY, JSON.stringify({
    aktif: active, sesi: 'coba',
    daftar: companies.map(({ id, nama, book }) => ({
      id, nama: id === DEMO_COMPANY_ID ? DEMO_COMPANY_NAME : nama, user: (book && book.user) || '', kons: (book && book.kons) || ''
    }))
  }));

  /* tahun buku: tanggal tetap selama halaman terbuka, jadi pindah tahun atau pindah dari data contoh = muat ulang */
  const yearKey = id => `pembukuan-web-tahun:${user.id}:${id}`;
  const datesFor = (id, book) => window.TahunBuku.tanggal({
    contoh: id === DEMO_COMPANY_ID, pilih: localStorage.getItem(yearKey(id)),
    pertama: book && book.setup && book.v ? window.TahunBuku.awal(book) : new Date().getFullYear()
  });
  window.TAHUN = datesFor(active, JSON.parse(memory.get(KEY) || 'null'));
  const flushAndReload = async message => {
    if (leaving) return;
    leaving = true;
    sessionStorage.setItem('pembukuan-web-pesan', message);
    document.getElementById('app').inert = true;
    while (busy) await chain;
    location.reload();
  };

  const reload = () => { leaving = true; location.reload(); };
  const bukaSebelum = year => {
    const kembali = () => { document.getElementById('fThn').value = String(window.TAHUN.Y); };
    const tolak = (text, hash) => { kembali(); alert(text); location.hash = hash; };
    if (window.TAHUN.contoh) return tolak(`Data contoh hanya berisi tahun ${window.TAHUN.Y}.\n\nUntuk mengerjakan tahun ${year}, tambah perusahaan di halaman berikut dan pilih "Mulai tahun buku" ${year}.`, 'data-sim');
    const book = window.TahunBuku.bakukan(window.SIM.S), saldo = `31 Desember ${year - 1}`;
    if (book.setup.kunci) return tolak('Masih ada bulan yang dikunci. Buka kuncinya dulu di Tutup Buku & Audit, lalu pilih tahunnya lagi.', 'tutup');
    if (window.TahunBuku.adaSaldoAwal(book)) {
      return tolak(`Saldo awal tahun ${window.TAHUN.pertama} sudah diisi, jadi tahun ${year} tidak dibuka otomatis.\n\nPilih tahun ${window.TAHUN.pertama} dan buka Saldo Awal. Ubah tanggalnya ke ${saldo}, lalu ganti angkanya dengan saldo per tanggal itu.`, 'saldo-awal');
    }
    if (!confirm(`Mulai pembukuan ${book.setup.nama} dari tahun ${year}?\n\nSaldo awal nanti diisi per ${saldo}. Transaksi yang sudah ada tidak berubah.`)) return kembali();
    const next = window.TahunBuku.mundur(JSON.parse(JSON.stringify(book)), `${year - 1}-12-31`);
    localStorage.setItem(yearKey(book.pid), String(year));
    window.SIM.setState(next);
    window.SIM.logAct('Membuka tahun buku sebelumnya', String(year));
    window.SIM.commit();
  };
  const notify = message => { if (window.__ui) window.__ui.toast(message); };

  /* Perubahan yang belum diterima server tetap di layar. Selama tertahan, tidak ada yang dikirim sampai pengguna memilih;
     salinannya disimpan di tab ini supaya tidak hilang bila sesi berakhir atau halaman dimuat ulang. */
  const heldKey = id => `pembukuan-tertahan:${user.id}:${id}`;
  let retry = 0;
  const forget = id => { held.delete(id); try { sessionStorage.removeItem(heldKey(id)); } catch { /* tidak apa-apa */ } showHeld(); };
  const hold = (id, text, base, error) => {
    held.set(id, { text, base, code: error.code });

    try { sessionStorage.setItem(heldKey(id), JSON.stringify(held.get(id))); } catch { /* terlalu besar: hanya di memori */ }
    showHeld(/^(NETWORK|DATABASE_UNAVAILABLE|WEB_BOOK_CONFLICT)$/.test(error.code) || isSessionError(error) ? '' : error.message);
  };
  const show = (id, json) => {
    if (JSON.parse(memory.get(RKEY)).aktif !== id) { memory.set(slotKey(id), json); return; }
    memory.set(KEY, json);
    window.SIM.PRS.ulang();
    window.__ui.rerender();
  };
  const sendHeld = async id => {
    const item = held.get(id);
    if (!item || item.busy) return;
    item.busy = true;
    clearTimeout(retry);
    try {
      const latest = (await core.webBook.list()).find(company => company.id === id);
      if (!latest || !latest.book) throw new Error('Perusahaan ini tidak bisa dibuka lagi oleh akun Anda.');
      const sentText = item.text, asStored = core.webBook.asStored || ((_, value) => value);
      const mine = await asStored(id, JSON.parse(sentText)), base = await asStored(id, JSON.parse(item.base)), json = JSON.stringify(latest.book);
      if (item.text !== sentText) { item.busy = false; return sendHeld(id); } /* pengguna masih menambah isian */
      if (sameBook(mine, latest.book)) { /* sebenarnya sudah tersimpan, hanya jawabannya yang tidak sampai */
        saved.set(id, { rev: latest.rev, json: item.text });
        forget(id);
        return notify('Perubahan sudah tersimpan.');
      }
      const result = applyAgain(base, mine, latest.book);
      saved.set(id, { rev: latest.rev, json });
      const text = JSON.stringify(result.book);
      forget(id);
      show(id, text);
      schedule(id, text);
      if (result.failed.length) alert(`Yang berikut juga diubah orang lain, jadi memakai isi terbaru. Periksa lalu ulangi bila perlu:\n\n${result.failed.map(name => `• ${name}`).join('\n')}`);
      else notify('Perubahan Anda digabung dengan data terbaru.');
    } catch (error) {
      item.busy = false;
      if (isSessionError(error)) return reload();
      item.code = error.code;
      showHeld(error.message);
    }
  };
  const dropHeld = async id => {
    if (!confirm('Buang perubahan yang belum tersimpan dan pakai data terbaru?')) return;
    forget(id);
    leaving = true;
    location.reload();
  };
  const copyHeld = id => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([held.get(id).text], { type: 'application/json' }));
    link.download = 'Perubahan_belum_tersimpan.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  function showHeld(problem = '') {
    const old = document.getElementById('tertahan');
    if (old) old.remove();
    clearTimeout(retry);
    const [id, item] = [...held][0] || [];
    if (!id) return;
    const offline = item.code === 'NETWORK' || item.code === 'DATABASE_UNAVAILABLE', box = document.createElement('div');
    box.id = 'tertahan';
    box.setAttribute('role', 'alert');
    const title = document.createElement('b'), text = document.createElement('p'), actions = document.createElement('div');
    title.textContent = 'Perubahan Anda belum tersimpan';
    text.textContent = problem || (offline ? 'Server tidak bisa dihubungi. Isian Anda tetap di layar dan akan dicoba lagi otomatis.'
      : item.code === 'WEB_BOOK_CONFLICT' ? 'Orang lain baru saja menyimpan data perusahaan ini. Isian Anda tetap di layar, dan data mereka tidak tertimpa.'
        : 'Ada perubahan dari sesi sebelumnya yang belum terkirim ke server.');
    for (const [label, run, main] of [[offline ? 'Coba lagi' : 'Gabungkan dengan data terbaru', sendHeld, true], ['Unduh salinan', copyHeld], ['Buang', dropHeld]]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = main ? 'btn s' : 'btn s o';
      button.textContent = label;
      button.addEventListener('click', () => run(id));
      actions.append(button);
    }
    box.append(title, text, actions);
    document.body.append(box);
    if (offline) retry = setTimeout(() => sendHeld(id), 20000);
  }

  const reject = (id, error, sent) => {
    console.warn('Perubahan ditolak:', error.message);
    const text = waiting.get(id) || sent;
    waiting.delete(id);
    const last = saved.get(id);
    if (text && last && last.json && (isSessionError(error) || KEEPS_CHANGES.has(error.code))) {
      hold(id, text, last.json, error);
      return isSessionError(error) ? reload() : undefined;
    }
    if (isSessionError(error)) return reload();
    if (!last || !last.json || !window.SIM) {
      alert(error.message);
      return reload();
    }
    const registry = JSON.parse(memory.get(RKEY));
    if (registry.aktif === id) {
      memory.set(KEY, last.json);
      window.SIM.PRS.ulang();
      window.__ui.rerender();
    } else memory.set(slotKey(id), last.json);
    const message = error.code === 'PERMISSION_DENIED' ? `Peran ${roleName(user.role)} tidak punya izin untuk perubahan ini.` : error.message;
    setTimeout(() => notify(`Tidak disimpan. ${message}`), 0);
  };
  const enqueue = task => {
    busy++;
    chain = chain.then(task).catch(error => {
      if (isSessionError(error)) return reload();
      alert(error.message);
      reload();
    }).finally(() => { busy--; });
    return chain;
  };
  const schedule = (id, json) => {
    const kept = held.get(id);
    if (kept) { kept.text = json; try { sessionStorage.setItem(heldKey(id), JSON.stringify({ ...kept, busy: undefined })); } catch { /* hanya di memori */ } return; }
    const last = saved.get(id);
    if (json.includes('"__baru"') || (last && last.json === json && !waiting.has(id))) return;
    if (!last && !can('company:create')) throw denied(`Peran ${roleName(user.role)} tidak boleh membuat perusahaan baru.`);
    const queued = waiting.has(id);
    waiting.set(id, json);
    if (queued) return;
    enqueue(async () => {
      const text = waiting.get(id);
      waiting.delete(id);
      if (text === undefined) return;
      const current = saved.get(id);
      try {
        const rev = current ? await core.webBook.save(id, JSON.parse(text), current.rev) : await core.webBook.create(id, JSON.parse(text));
        saved.set(id, { rev, json: text });
      } catch (error) { reject(id, error, text); }
    });
  };

  window.addEventListener('beforeunload', event => { if ((busy || held.size) && !leaving) event.preventDefault(); });

  return {
    akun: { id: user.id, nama: user.displayName || user.username, label: roleName(user.role), peran: USER_ROLES.has(user.role) ? 'user' : 'kons' },
    namaPeran: roleName,
    boleh: can,
    harus(permission) { if (!can(permission)) throw denied(`Peran ${roleName(user.role)} tidak punya izin untuk ini.`); },
    get: key => (memory.has(key) ? memory.get(key) : null),
    set(key, value) {
      if (key === RKEY) {
        memory.set(key, value);
        localStorage.setItem(activeKey, JSON.parse(value).aktif);
        return;
      }
      schedule(key === KEY ? JSON.parse(value).pid : key.slice(KEY.length + 2), value);
      memory.set(key, value);
    },
    del: key => memory.delete(key),
    /* dipanggil setiap kali isi buku diganti; ditunda supaya penyimpanan yang sedang berjalan selesai dulu */
    cekTahun() {
      setTimeout(() => {
        const book = window.TahunBuku.bakukan(window.SIM.S), next = datesFor(book.pid, book);
        if (['Y', 'POS', 'pertama'].every(key => next[key] === window.TAHUN[key])) return;
        flushAndReload(`Sekarang membuka ${book.setup.nama}, tahun buku ${next.Y}`);
      }, 0);
    },
    gantiTahun(year) {
      if (year === window.TAHUN.Y) return;
      if (year < window.TAHUN.pertama) return bukaSebelum(year);
      localStorage.setItem(yearKey(window.SIM.S.pid), String(year));
      flushAndReload(`Sekarang membuka tahun buku ${year}`);
    },
    /* tahun sebelum pembukuan dimulai: hanya untuk peran yang boleh mengubah saldo awal */
    tahunSebelum: () => (can(window.TAHUN.contoh ? 'company:create' : 'opening-balance:update') ? window.TAHUN.sebelum : []),
    pilihTahun: (id, year) => localStorage.setItem(yearKey(id), String(year)),
    tolak: reject,
    hapus(id) {
      waiting.delete(id);
      return enqueue(async () => {
        if (!saved.has(id)) return;
        if (id === DEMO_COMPANY_ID) {
          await core.webBook.resetDemo();
          saved.set(id, { rev: 0, json: null });
        } else {
          await core.deleteCompany(id);
          saved.delete(id);
        }
      });
    },
    lama: id => legacy.get(id) || 0,
    /* riwayat ditulis core saat menyimpan, jadi ditunggu sampai simpanan terakhir selesai */
    riwayatPajak: async id => { await chain; return core.webBook.taxHistory(id); },
    revisi: id => `${(saved.get(id) || {}).rev || 0}|${waiting.has(id)}`,
    pengguna: id => core.webBook.users(id),
    aturAkses: (id, userId, allowed) => core.webBook.setAccess(id, userId, allowed),
    /* cadangan satu perusahaan: lampiran di server ikut dimasukkan ke file */
    salinanBuku: async book => (core.exportBook ? core.exportBook(book) : book),
    cadangan: async () => { await chain; return core.exportBackup(); },
    async pulihkan(text) { await chain; await core.importBackup(JSON.parse(text)); reload(); },
    /* perubahan dari sesi sebelumnya di tab ini: tampilkan lagi supaya bisa dikirim */
    tertahan() {
      for (const company of companies) {
        let item = null;
        try { item = JSON.parse(sessionStorage.getItem(heldKey(company.id))); } catch { /* rusak: abaikan */ }
        if (!item || !item.text || !item.base) continue;
        held.set(company.id, { ...item, code: item.code === 'WEB_BOOK_CONFLICT' ? item.code : '' });
        show(company.id, item.text);
      }
      showHeld();
    },
    async keluar(otomatis) {
      await chain;
      if (held.size && otomatis !== true) {
        if (!confirm('Ada perubahan yang belum tersimpan. Tetap keluar dan membuangnya?')) return;
        for (const id of [...held.keys()]) forget(id);
      }
      try { await core.auth.logout(); } catch (error) { return notify(`Belum keluar. ${error.message}`); }
      reload();
    },
    /* hanya ada di mode server */
    server: core.server ? {
      akun: core.accounts, riwayat: core.history,
      gantiSandi: (lama, baru) => core.auth.changePassword(lama, baru),
      pindahkan: async text => { await chain; return core.migrate(text); },
      muatUlang: reload
    } : null
  };
}

/* ---------- AI: memakai ai.js + server.js yang sudah ada ---------- */
async function toDataUrl(blob) {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

/* Tunai -> Kas, transfer -> Bank, tempo -> Kredit. Kartu, QRIS, dan e-wallet mengikuti setelan perusahaan (setup.caraBayar);
   yang tidak jelas atau belum disetel dikosongkan supaya dipilih pengguna. */
export function paymentFromScan(result, choices = {}) {
  const method = result.metodeBayar || (result.lunas === false ? 'tempo' : 'tidak_jelas');
  const fixed = { tunai: 'Kas', transfer: 'Bank', tempo: 'Kredit' }[method];
  const group = { kartu_debit: 'debit', kartu_kredit: 'kartuKredit', qris: 'qris', ewallet: 'qris' }[method];
  const chosen = fixed || (group && choices[group]) || '';
  return ['Kas', 'Bank', 'Kredit'].includes(chosen) ? chosen : '';
}
const METHOD_NAMES = { kartu_debit: 'kartu debit', kartu_kredit: 'kartu kredit', qris: 'QRIS', ewallet: 'e-wallet' };

export function scanToForm(result, choices) {
  const purchase = result.jenis === 'Pembelian Barang';
  const { subtotal = 0, discount = 0, ppn = 0 } = result.financial || {};
  /* PPN di luar harga hanya bila subtotal - diskon + PPN lebih dekat ke total */
  const exclusive = ppn > 0 && subtotal > 0 &&
    Math.abs(subtotal - discount + ppn - result.total) < Math.abs(subtotal - discount - result.total);
  const clean = /^Tidak ditemukan anomali/i.test(result.anomaly || '');
  return {
    jenis: purchase ? 'Pembelian' : 'Biaya', mitra: result.lawan, npwp: result.npwp, tanggal: result.tgl, no_nota: result.no,
    no_faktur: '', termasuk_ppn: ppn > 0 && !exclusive, cara: paymentFromScan(result, choices), metode: METHOD_NAMES[result.metodeBayar] || '', bukti_bayar: result.buktiBayar || '',
    lines: (result.items || []).filter(item => item.name || item.total_price).map(item => ({
      nama: item.name, qty: item.quantity || 1, harga: Math.round((item.total_price / (item.quantity || 1)) * 100) / 100 || item.unit_price, ppn: ppn > 0
    })),
    dpp: exclusive ? subtotal - discount : result.total, ppn, total: result.total,
    akun_biaya: purchase ? '' : String(result.kat || '').split(' ')[0], pph: '', tarif_pph: 0,
    deskripsi: result.memo, yakin: result.yakin, ragu: clean ? [] : [result.anomaly]
  };
}

function createAi() {
  const ai = window.AIMod;
  const detecting = ai.detectBackend();
  return {
    siap: () => ai.isReady(),
    scan: async () => {
      await detecting;
      if (!ai.isReady()) return null;
      return {
        json: async (prompt, { images }) => {
          const setup = window.SIM.S.setup;
          return scanToForm(await ai.scanNota({
            dataUrl: await toDataUrl(images[0]), fileName: 'nota.jpg', year: window.SIM.Y,
            categories: { 'Pembelian Barang': ['Barang dagangan'], Biaya: window.__AK_BIAYA.map(row => row[1]) },
            companyContext: { nama: setup.nama, sektor: 'dagang', pkp: setup.pkp !== false }
          }), setup.caraBayar);
        }
      };
    },
    tanya: async (systemPrompt, history, rules) => {
      while (history.length && history[0].role !== 'user') history.shift();
      const answer = await ai.askTax({ systemPrompt, history });
      const check = ai.verifyTaxAssistantResponse(answer.text, rules);
      const source = `${answer.usedProvider === 'openrouter' ? 'OpenRouter' : 'Gemini'}`;
      const status = check.unverifiedCitations.length ? `Perlu dicek: ${check.unverifiedCitations.join(', ')} tidak ada di koleksi aturan`
        : check.needsReview ? 'Perlu dicek manual' : `Rujukan cocok dengan koleksi aturan nomor ${check.verifiedIds.join(', ')}`;
      return { t: answer.text, k: `${source} · ${status}` };
    }
  };
}

const NOT_READY = {
  database: 'Database server belum dipasang. Isi DATABASE_URL di pengaturan hosting.',
  tabel: 'Tabel database belum dibuat. Jalankan node tools/siapkan-server.mjs.',
  akun: 'Belum ada akun. Jalankan node tools/siapkan-server.mjs untuk membuat akun pertama.',
  koneksi: 'Database belum bisa dihubungi. Coba lagi sebentar.'
};
async function openCore() {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  let status = null;
  try { status = await (await fetch('api/app/status')).json(); } catch { /* server statis biasa */ }
  if (status && status.mode === 'server') {
    if (!status.siap) throw new Error(NOT_READY[status.kurang] || NOT_READY.koneksi);
    return (await import('./server-core.mjs')).createServerCore();
  }
  if (!local) throw new Error('Server tidak bisa dihubungi. Coba muat ulang halaman.');
  return (await import('../src/core/core.mjs')).createLocalCore({ sessionStorage: window.sessionStorage });
}

async function start() {
  const core = await openCore();
  const user = (await core.auth.getCurrentUser()) || await showLogin(core);
  window.CoreLS = createStorage(core, user, await core.webBook.list());
  window.CoreAI = createAi();
  const session = core.auth.getSession();
  if (session) setTimeout(() => window.CoreLS.keluar(true), Math.max(0, session.expiresAt - Date.now()));
  await new Promise((resolve, fail) => {
    const script = document.createElement('script');
    script.src = 'web/app.js';
    script.onload = resolve;
    script.onerror = () => fail(new Error('web/app.js tidak termuat. Jalankan node tools/build-ui.mjs.'));
    document.body.appendChild(script);
  });
  window.CoreLS.tertahan();
  const message = sessionStorage.getItem('pembukuan-web-pesan');
  sessionStorage.removeItem('pembukuan-web-pesan');
  if (message && window.__ui) window.__ui.toast(message);
}

if (typeof document !== 'undefined') {
  start().catch(error => {
    console.error(error);
    const view = document.getElementById('view');
    view.textContent = `Aplikasi gagal dibuka: ${error.message}`;
  });
}
