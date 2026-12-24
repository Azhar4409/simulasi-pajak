/* Kerangka aplikasi: state, penyimpanan, tata letak, router, formulir dan menu Akuntansi (A1–A10). */
'use strict';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const Rp = n => 'Rp ' + fmt(n);
const fd = d => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
const BL = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const Bd = (t, k) => `<span class="pill p-${k || 'mute'} b ${k || 'mute'}">${esc(t)}</span>`;
const rps = n => { const v = +n; if (!Number.isFinite(v)) return '0'; const a = Math.abs(v), s = v < 0 ? '−' : ''; if (a >= 1e9) return s + (a / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M'; if (a >= 1e6) return s + (a / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt'; if (a >= 1e3) return s + R(a / 1e3).toLocaleString('id-ID') + ' rb'; return s + R(a); };
const stp = () => '';
const opts = (arr, v) => arr.map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(a)}"${String(a) === String(v ?? '') ? ' selected' : ''}>${esc(b)}</option>`; }).join('');
const fld = (label, inner, n) => `<div class="f"><label>${n ? stp(n) : ''}${label}</label>${inner}</div>`;
const inp = (k, v, o = {}) => `<input data-k="${k}" value="${esc(v ?? '')}"${o.type ? ` type="${o.type}"` : ''}${o.ro ? ' readonly' : ''}${o.rr ? ' data-rr="1"' : ''}${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.list ? ` list="${o.list}"` : ''}${o.type === 'number' ? ' inputmode="decimal" step="any"' : ''}>`;
const sel = (k, arr, v, o = {}) => `<select data-k="${k}"${o.rr ? ' data-rr="1"' : ''}>${opts(arr, v)}</select>`;
const tbl = (head, rows, cls, emptyMsg) => `<div class="scroll"><table class="${cls || ''}"><thead><tr>${head.map(h => { const n = h[0] === '#'; return `<th${n ? ' class="n"' : ''}>${esc(n ? h.slice(1) : h)}</th>`; }).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="muted">${esc(emptyMsg || 'Belum ada data.')}</td></tr>`}</tbody></table></div>`;
const td = (v, n) => `<td${n ? ' class="n"' : ''}>${v}</td>`;
const tdn = v => `<td class="n">${fmt(v)}</td>`;
const btn = (label, act, arg, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${arg != null ? ` data-arg="${esc(arg)}"` : ''}>${label}</button>`;
const card = (title, body, r, cls) => `<div class="card ${cls || ''}">${title ? `<h3>${title}${r ? `<span class="r">${r}</span>` : ''}</h3>` : ''}${body}</div>`;
const ROUTE_SEC = {
  beranda: 'Beranda', tambah: 'Pencatatan › Tambah transaksi', scan: 'Pencatatan › Scan nota', verifikasi: 'Pencatatan › Kotak verifikasi',
  bank: 'Kas, aset & persediaan', jurnal: 'Pencatatan › Jurnal (Mode lengkap)', penyesuaian: 'Pencatatan › Jurnal penyesuaian', uploadgl: 'Pencatatan › Upload GL / TB',
  jual: 'Pencatatan › Tambah transaksi', beli: 'Pencatatan › Tambah transaksi', biaya: 'Pencatatan › Tambah transaksi', terima: 'Pencatatan › Tambah transaksi', lain: 'Pencatatan › Tambah transaksi',
  daftar: 'Pencatatan › Daftar transaksi', produksi: 'Kas, aset & persediaan', opname: 'Kas, aset & persediaan', laporan: 'Laporan & review', tutup: 'Laporan & review › Tutup buku',
  dpajak: 'Pajak', faktur: 'Pajak', sptppn: 'Pajak', rekap: 'Pajak', lapor: 'Pajak', bayar: 'Pajak',
  ringkasan: 'Uji & pantau', peredaran: 'Uji & pantau', ujippn: 'Uji & pantau', ekualisasi: 'Uji & pantau', telusur: 'Uji & pantau',
  health: 'Uji & pantau', sp2dk: 'Uji & pantau', fiskal: 'Uji & pantau', badan: 'Uji & pantau', kk: 'Uji & pantau',
  kalender: 'Uji & pantau', asisten: 'Alat bantu', persetujuan: 'Pencatatan › Persetujuan', notifikasi: 'Uji & pantau › Notifikasi',
  profil: 'Pengaturan', master: 'Pengaturan', saldo: 'Pengaturan', pengguna: 'Pengaturan', audit: 'Laporan & review › Jejak audit', data: 'Pengaturan'
};
const ph = (title, sub, acts, sec) => `<div class="ph"><div><small>${esc(sec || ROUTE_SEC[S.route] || 'Pembukuan Pajak')}</small><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
const emptyState = (msg, sub, actHtml) => `<p class="hint">${esc(msg)}${sub ? ' ' + esc(sub) : ''}</p>${actHtml ? `<div class="acts" style="margin-top:8px">${actHtml}</div>` : ''}`;
const CARA_BAR = [
  ['1', 'Isi form', 'jual', ['jual', 'beli', 'biaya', 'terima', 'lain', 'produksi'], 0],
  ['2', 'Scan / foto nota', 'scan', null, 0],
  ['3', 'Rekonsiliasi & Excel', 'bank', null, 0],
  ['4', 'Jurnal manual', 'jurnal', null, 1],
  ['5', 'Upload GL / TB', 'uploadgl', null, 1]
];
const FORMS_BAR = [
  ['jual', 'Jual'], ['beli', 'Beli'], ['biaya', 'Biaya'],
  ['terima', 'Terima & bayar'], ['lain', 'Transaksi lain']
];
function caraBar(cur) {
  const c = co();
  const ak = S.uiMode !== 'ringkas';
  const active = CARA_BAR.find(x => x[2] === cur || (x[3] && x[3].includes(cur)));
  if (!active) return '';
  const forms = c && c.sektor === 'manufaktur' ? [...FORMS_BAR, ['produksi', 'Produksi']] : FORMS_BAR;
  const chip = (on, rt, lbl) => `<a href="#${rt}" data-go="${rt}" class="cb${on ? ' on' : ''}">${lbl}</a>`;
  return `<div class="card carabar"><div class="cbr"><span class="cbl">Cara input</span>${CARA_BAR.filter(x => ak || !x[4]).map(x => chip(x === active, x[2], `<b>${x[0]}</b>${esc(x[1])}`)).join('')}<a href="#tambah" data-go="tambah" class="cbx">Lihat semua cara</a></div>${active[3] ? `<div class="cbr cb2"><span class="cbl">Jenis form</span>${forms.map(([rt, lbl]) => chip(rt === cur, rt, esc(lbl))).join('')}</div>` : ''}</div>`;
}
function mtabs(items, activeKey, tabKey) {
  if (tabKey) {
    return `<div class="mtabs" role="tablist">${items.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === activeKey}" class="${k === activeKey ? 'on' : ''}" data-act="tab" data-arg="${esc(tabKey + ':' + k)}">${esc(l)}</button>`).join('')}</div>`;
  }
  return `<nav class="mtabs" aria-label="Submenu">${items.map(([k, l]) => `<a href="#${k}" data-go="${k}" class="${k === activeKey ? 'on' : ''}"${k === activeKey ? ' aria-current="page"' : ''}>${esc(l)}</a>`).join('')}</nav>`;
}
const howto = () => '';
const jtab = (c, J) => {
  const d = sum(J, l => +l.d || 0), k = sum(J, l => +l.k || 0);
  const bal = d > 0 && Math.abs(d - k) < 1;
  return `<div class="scroll"><table class="jr"><thead><tr><th>Akun</th><th class="n">Debit</th><th class="n">Kredit</th></tr></thead><tbody>${J.map(l => `<tr><td>${esc(l.akun)} ${esc(acctName(c, l.akun))}${l.ket ? ` <span class="muted small">· ${esc(l.ket)}</span>` : ''}</td><td class="n">${l.d ? fmt(l.d) : ''}</td><td class="n">${l.k ? fmt(l.k) : ''}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Jurnal tampil setelah nilai diisi.</td></tr>'}<tr class="tot"><td>Total ${J.length ? (bal ? Bd('Seimbang', 'ok') : Bd('Belum seimbang', 'bad')) : ''}</td><td class="n">${fmt(d)}</td><td class="n">${fmt(k)}</td></tr></tbody></table></div>`;
};
const KPI_GRAD = { '#2563eb': 'c1', '#16a34a': 'c2', '#7c3aed': 'c3', '#f59e0b': 'c4', '#ea580c': 'c4', '#dc2626': 'c5' };
const kpi = (label, val, sub, color, ic) => {
  const g = KPI_GRAD[color] || '';
  const icHtml = ic && IC[ic] ? ico(ic) : (ic || '');
  return `<div class="card kpi"><div class="ic ${g}"${g ? '' : ` style="background:${color || 'var(--blue)'}"`}>${icHtml}</div><div><small>${label}</small><b>${val}</b><span>${sub || ''}</span></div></div>`;
};
function svgChart(o) {
  const W = 640, H = o.h || 240, pl = 52, pr = 12, pt = 16, pb = 28;
  const labels = o.labels || [], n = Math.max(1, labels.length), series = o.series || [];
  const vals = series.flatMap(s => (s.v || []).filter(v => v != null && Number.isFinite(+v)).map(Number));
  const mx = Math.max(...vals, 1) * 1.12, mn = Math.min(0, ...vals) * 1.15, span = (mx - mn) || 1;
  const y = v => pt + (H - pt - pb) * (mx - v) / span;
  const cw = (W - pl - pr) / n;
  const bars = series.filter(s => s.t !== 'line');
  const bw = Math.min(24, cw * 0.7 / Math.max(1, bars.length));
  let g = '';
  for (let i = 0; i <= 4; i++) {
    const v = mn + span * i / 4, yy = y(v).toFixed(1);
    g += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${pl - 6}" y="${+yy + 4}" text-anchor="end">${esc(rps(v))}</text>`;
  }
  if (mn < 0) g += `<line x1="${pl}" x2="${W - pr}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="var(--mute)"/>`;
  labels.forEach((l, i) => {
    const cx = pl + cw * i + cw / 2;
    if (n <= 12 || i % 2 === 0) g += `<text x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`;
    bars.forEach((s, j) => {
      const v = s.v[i]; if (v == null || !Number.isFinite(+v)) return;
      const x = cx - bars.length * bw / 2 + j * bw;
      const y0 = y(Math.max(0, +v)), h = Math.abs(y(+v) - y(0));
      g += `<rect x="${(x + 1).toFixed(1)}" y="${y0.toFixed(1)}" width="${Math.max(2, bw - 2).toFixed(1)}" height="${Math.max(1, h).toFixed(1)}" rx="4" fill="${s.c}"><title>${esc(s.n)} ${esc(l)}: ${fmt(+v)}</title></rect>`;
    });
  });
  series.filter(s => s.t === 'line').forEach(s => {
    const pts = (s.v || []).map((v, i) => v == null || !Number.isFinite(+v) ? null : [pl + cw * i + cw / 2, y(+v), +v]).filter(Boolean);
    if (!pts.length) return;
    g += `<polyline points="${pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="none" stroke="${s.c}" stroke-width="2.5"/>`;
    g += pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="${s.c}"><title>${esc(s.n)}: ${fmt(p[2])}</title></circle>`).join('');
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || 'Grafik')}">${g}</svg>`;
}
const hbar = (rows, col) => {
  const mx = Math.max(...rows.map(r => Math.abs(r[1] || 0)), 1);
  return rows.map(([n, v, c]) => `<div class="hb"><span>${esc(n)}</span><div class="bar"><i style="width:${(Math.abs(v || 0) / mx * 100).toFixed(1)}%;background:${c || col || 'var(--blue)'}"></i></div><b>${rps(v)}</b></div>`).join('');
};

/* ===== state & penyimpanan ===== */
const LS_KEY = 'pembukuan-pajak-sim-v1';
const ROLES = { sup: { nama: 'Rina Lestari', jab: 'Manager Finance', ini: 'RL', approve: true }, staff: { nama: 'Dewi Wulandari', jab: 'Staff Finance', ini: 'DW', approve: false }, kons: { nama: 'Konsultan Sejahtera', jab: 'Pihak lain', ini: 'KS', approve: false } };
const S = { companies: [], activeId: null, year: 2026, per: 12, route: 'beranda', params: {}, role: 'sup', coreUser: null, coreRequired: false, form: null, formKey: '', touched: false, store: 'indexeddb', tab: {}, uiMode: 'lengkap', shut: {}, theme: '' };
const co = () => S.companies.find(c => c.id === S.activeId) || S.companies[0];
const role = () => {
  if (!S.coreUser) return ROLES[S.role];
  const legacyRole = {
    DIREKTUR: 'sup', ADMIN: 'staff', MANAGER_FINANCE: 'sup',
    STAFF_FINANCE: 'staff', PIHAK_LAIN: 'kons'
  }[S.coreUser.role] || 'kons';
  const permissions = S.coreUser.permissions || [];
  return {
    ...ROLES[legacyRole],
    nama: S.coreUser.displayName,
    jab: S.coreUser.role,
    ini: String(S.coreUser.displayName || S.coreUser.username).split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase(),
    approve: permissions.includes('transaction:approve')
  };
};
function clean(c) { const { _vm, ...r } = c; return r; }
function loadLocal() { try { return JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { return null; } }
function saveLocal(throwOnError = false) {
  try {
    if (S.coreRequired) {
      localStorage.setItem(LS_KEY, JSON.stringify({ activeId: S.activeId, year: S.year, per: S.per, uiMode: S.uiMode, shut: S.shut, theme: S.theme }));
      if (throwOnError && co()) return queueSave(co());
      return;
    }
    localStorage.setItem(LS_KEY, JSON.stringify({ activeId: S.activeId, role: S.role, year: S.year, per: S.per, touched: S.touched, uiMode: S.uiMode, shut: S.shut, theme: S.theme, companies: S.companies.map(clean) }));
  } catch (e) { toast('Gagal menyimpan ke browser (kuota penuh). Salin cadangan JSON di Data & cadangan.'); if (throwOnError) throw e; }
}
const Store = { col: null, timers: {}, chain: {} };
function queueSave(c) {
  if (S.coreRequired) {
    if (!window.LegacyAppAdapter) return Promise.reject(new Error('Accounting Core belum siap.'));
    return window.LegacyAppAdapter.persistCompany(c).catch(() => undefined);
  }
  if (!Store.col) return;
  clearTimeout(Store.timers[c.id]);
  Store.timers[c.id] = setTimeout(() => {
    const data = { json: JSON.stringify(clean(c)), nama: c.nama, at: new Date().toISOString() };
    Store.chain[c.id] = (Store.chain[c.id] || Promise.resolve()).then(() => Store.col.doc(c.id).set(data)).catch(() => toast('Gagal menyimpan ke akun; data tetap ada di browser ini.'));
  }, 700);
}
async function initDb() {
  if (S.coreRequired) return;
  try {
    if (!window.claude || !window.claude.use) return;
    const db = await window.claude.use('db'); if (!db) return;
    const user = await window.claude.use('user'); const uid = user && await user.id(); if (!uid) return;
    const col = db.collection('data/users/' + uid + '/companies');
    let timer; const snap = await Promise.race([col.get(), new Promise((_, rj) => { timer = setTimeout(() => rj(new Error('timeout')), 10000); })]); clearTimeout(timer);
    Store.col = col;
    const list = (snap.docs || []).map(d => { try { return JSON.parse(d.data().json); } catch (e) { return null; } }).filter(Boolean);
    if (list.length) {
      for (const c of list) { c._rev = (c._rev || 1) + 1; }
      S.companies = list; if (!list.some(c => c.id === S.activeId)) S.activeId = list[0].id; S.touched = true; saveLocal();
    } else if (S.touched && !(snap.metadata && snap.metadata.fromCache)) S.companies.forEach(queueSave);
    S.store = 'akun'; render();
  } catch (e) { }
}
function commit(msg, opt = {}) {
  const c = co(); c._rev = (c._rev || 1) + 1; S.touched = true;
  if (opt.touchNumbers && c.pajak && c.pajak.paraf) {
    let revCount = 0;
    for (const p of Object.values(c.pajak.paraf)) if (p && p.review) { delete p.review; revCount++; }
    if (revCount) { c.audit = c.audit || []; c.audit.unshift({ at: new Date().toISOString().slice(0, 16), by: role().nama, act: `Review ${revCount} kertas kerja direset karena perubahan data` }); }
  }
  if (msg) { c.audit = c.audit || []; c.audit.unshift({ at: new Date().toISOString().slice(0, 16), by: role().nama, act: msg }); if (c.audit.length > 300) c.audit.length = 300; }
  saveLocal(); queueSave(c); if (!opt.quiet) render();
}
let toastT; function toast(m) { let t = document.getElementById('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = m; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => t.style.display = 'none', 3200); }
function modal(html) { closeModal(); const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal'; m.innerHTML = `<div role="dialog" aria-modal="true">${html}</div>`; m.addEventListener('click', e => { if (e.target === m) closeModal(); }); document.body.appendChild(m); }
function closeModal() { const m = document.getElementById('modal'); if (m) m.remove(); }
const uid = () => Math.random().toString(36).slice(2, 10);

/* ===== router ===== */
const IC = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>', add: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  check: '<path d="M5 12l5 5 9-10"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>', flow: '<circle cx="6" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><path d="M6 8v2a4 4 0 004 4h0M18 8v2a4 4 0 01-4 4"/>',
  bell: '<path d="M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8M10 21h4"/>', bld: '<path d="M4 21V5l8-3 8 3v16M9 9h1M14 9h1M9 13h1M14 13h1M9 17h6"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0112 0M16 4a3 3 0 010 6M21 20a6 6 0 00-4-5.6"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>', pct: '<path d="M19 5L5 19M7 7h.01M17 17h.01"/><circle cx="7" cy="7" r="2"/><circle cx="17" cy="17" r="2"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>', shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  chat: '<path d="M4 5h16v11H8l-4 4z"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  box: '<path d="M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10"/>', fact: '<path d="M3 21h18M5 21V10l5 3V10l5 3V6l4 2v13"/>', db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  scale: '<path d="M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z"/>', doc: '<path d="M14 3H6a1 1 0 00-1 1v16a1 1 0 001 1h12a1 1 0 001-1V8z"/><path d="M14 3v5h5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>', chev: '<path d="M6 9l6 6 6-6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>', inbox: '<path d="M3 13l3-8h12l3 8v6a1 1 0 01-1 1H4a1 1 0 01-1-1z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
  swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>', bank: '<path d="M3 10h18L12 4zM5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  rp: '<path d="M5 20V4h5a4 4 0 010 8H5M9 12l4 8M15 20v-9h3a3 3 0 010 6h-3"/>',
  coin: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  up: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  dl: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11l2-8H6"/>',
  truck: '<rect x="2" y="6" width="12" height="10" rx="1"/><path d="M14 9h4l3 4v3h-7M6 19a2 2 0 100-.1M17 19a2 2 0 100-.1"/>',
  tree: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/>',
  flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
  dots: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  jur: '<path d="M4 5h16M4 12h16M4 19h16M12 5v14"/>',
  gl: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5"/>',
  pay: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  scan: '<path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M4 12h16"/>'
};
const ico = (n, s) => `<svg${s ? ` width="${s}" height="${s}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;
const ROUTES = {};
const NAV = [];
function route(id, o) { ROUTES[id] = o; }
function go(id, params) { S.params = params || {}; if (location.hash !== '#' + id) { S._skipHash = true; location.hash = id; } S.route = id; const sd = document.querySelector('.side'); if (sd) sd.classList.remove('open'); const ap = document.getElementById('app'); if (ap && ap.classList) ap.classList.remove('open'); render(); window.scrollTo(0, 0); }

function counts() {
  const c = co(); const draft = c.trx.filter(t => t.status === 'draft').length, ajuan = c.trx.filter(t => t.status === 'diajukan').length;
  const ob = obligations(c, S.year).filter(o => !o.lapor && (o.lewat || (o.hari != null && o.hari <= 14 && o.wajib)));
  return { draft, ajuan, notif: ob.length + ajuan };
}
function sidebar() {
  const c = co(), k = counts();
  const HL = {
    jual: 'tambah', beli: 'tambah', biaya: 'tambah', terima: 'tambah', lain: 'tambah', uploadgl: 'tambah',
    penyesuaian: 'jurnal', persetujuan: 'verifikasi', audit: 'tutup', telusur: 'ekualisasi', pengguna: 'profil', notifikasi: 'kalender'
  };
  const cur = HL[S.route] || S.route;
  const on = id => cur === id || (ROUTES[S.route] && ROUTES[S.route].parent === id) ? ' on' : '';
  const isAct = id => cur === id || (ROUTES[S.route] && ROUTES[S.route].parent === id);
  const ADV = { jurnal: 1, fiskal: 1, kk: 1 };
  const it = (id, label, icon, tag, red) => {
    const ak = ADV[id] ? ' ak' : '';
    const badge = tag != null && tag !== ''
      ? (red || /^\d+$/.test(String(tag)) ? `<b class="n">${tag}</b>` : `<em>${tag}</em>`)
      : (ADV[id] ? '<span class="tag">LENGKAP</span>' : '');
    return `<a class="i nav${on(id)}${ak}" href="#${id}" data-go="${id}">${ico(icon)}<span>${label}</span>${badge}</a>`;
  };
  const groups = [
    [null, [['beranda', 'Beranda', 'home']]],
    ['Pengaturan', [
      ['profil', 'Profil & pengaturan', 'gear'],
      ['master', 'Master data & COA', 'users'],
      ['saldo', 'Saldo awal', 'flag']
    ]],
    ['Pencatatan', [
      ['tambah', 'Tambah transaksi', 'plus'],
      ['scan', 'Scan nota', 'scan'],
      ['jurnal', 'Jurnal', 'jur'],
      ['verifikasi', 'Kotak verifikasi', 'inbox', (k.draft + k.ajuan) || '', (k.draft + k.ajuan) > 0],
      ['daftar', 'Daftar transaksi', 'list']
    ]],
    ['Kas, aset & persediaan', [
      ['bank', 'Rekonsiliasi bank', 'bank', 'aktif'],
      ['opname', 'Stok opname', 'box'],
      ...(c.sektor === 'manufaktur' ? [['produksi', 'Produksi & HPP', 'fact']] : [])
    ]],
    ['Laporan & review', [
      ['laporan', 'Laporan keuangan', 'chart'],
      ['tutup', 'Tutup buku & audit', 'lock', 'aktif']
    ]],
    ['Pajak', [['dpajak', 'Dashboard pajak', 'grid']]],
    ['A. Menurut buku', [
      ['faktur', 'Faktur & bukti potong', 'doc', 'L-4/6'],
      ['sptppn', 'SPT Masa PPN', 'pct', 'L-3']
    ]],
    ['B. Menurut Coretax', [
      ['bayar', 'Bayar pajak', 'pay', 'S-1/2'],
      ['lapor', 'Lapor pajak', 'send', 'L-1']
    ]],
    ['C. Buku vs Coretax', [
      ['ekualisasi', 'KK ekualisasi', 'grid', 'U-5'],
      ['ujippn', 'Uji PPN & PPh potput', 'scale', 'U-3/4'],
      ['peredaran', 'Uji peredaran', 'chart', 'U-2'],
      ['ringkasan', 'Ringkasan uji', 'shield', 'U-1'],
      ['health', 'Tax health check', 'shield', 'P6'],
      ['sp2dk', 'Potensi SP2DK', 'warn', 'U-7']
    ]],
    ['Akhir tahun', [
      ['fiskal', 'Rekonsiliasi fiskal', 'scale'],
      ['rekap', 'Rekap PPh & PPh Badan', 'list', 'L-2/7'],
      ['badan', 'PPh Badan & SPT', 'doc', 'P11'],
      ['kk', 'Kertas kerja', 'list'],
      ['kalender', 'Kalender & parameter', 'cal']
    ]],
    ['Alat bantu', [['asisten', 'Asisten pajak AI', 'chat']]],
    [' ', [['data', 'Data & cadangan', 'dl', 'ekspor']]]
  ];
  return `<div class="logo"><i>P</i><div><b>Pembukuan Pajak</b><small>Akuntansi · Pajak · Analisis</small></div></div>
  <div class="mode" role="group" aria-label="Mode tampilan"><button type="button" class="${S.uiMode === 'ringkas' ? 'on' : ''}" data-act="setUiMode" data-arg="ringkas">Ringkas</button><button type="button" class="${S.uiMode !== 'ringkas' ? 'on' : ''}" data-act="setUiMode" data-arg="lengkap">Lengkap</button></div>`
  + groups.map(([g, items], gi) => {
    const inner = items.map(x => it(...x)).join('');
    if (!g) return inner;
    const sh = !!(S.shut && S.shut[gi]) && !items.some(x => isAct(x[0]));
    return (g.trim() ? `<button type="button" class="g${sh ? ' shut' : ''}" data-act="toggleGrp" data-arg="${gi}" aria-expanded="${!sh}">${g}${ico('chev')}</button>` : '<div style="height:10px"></div>') + `<div class="grp grp-box${sh ? ' shut' : ''}">${inner}</div>`;
  }).join('');
}
function topbar() {
  const c = co(), r = role(), years = []; for (let y = +c.tahunMulai; y <= Math.max(+c.tahunMulai + 1, S.year); y++) years.push(y);
  const perOpts = BL.map((b, i) => [i + 1, i === 11 ? 'Jan – Des' : 's.d. ' + b]);
  const companyOptions = S.companies.map(x => [x.id, x.nama]);
  if (!S.coreRequired || (S.coreUser && S.coreUser.permissions.includes('company:create'))) {
    companyOptions.push(['__new', '+ Tambah perusahaan']);
  }
  const accountControl = S.coreRequired
    ? `<div class="me-wrap"><div class="me" aria-label="Akun aktif"><i>${r.ini}</i><span>${esc(r.nama.split(' ')[0])} · ${esc(r.jab)}</span></div><button type="button" class="btn s o" data-act="logout">Keluar</button></div>`
    : `<div class="me-wrap"><button type="button" class="me" data-act="toggleRoleMenu" aria-label="Ganti peran"><i>${r.ini}</i><span>${esc(r.nama.split(' ')[0])}</span></button><div class="res me-menu" id="roleMenu" hidden>${Object.entries(ROLES).map(([k, v]) => `<button type="button" data-act="setRole" data-arg="${k}"${k === S.role ? ' style="font-weight:700;color:var(--blue)"' : ''}>${esc(v.nama)} <small class="hint">· ${esc(v.jab)}</small></button>`).join('')}</div></div>`;
  return `<button class="burger menu-btn" data-act="menu" aria-label="Buka menu">${ico('list', 20)}</button>
  <div class="srch search">${ico('search', 16)}<input id="q" type="search" placeholder="Cari menu, nota, akun, SPT…" autocomplete="off" aria-label="Cari"><kbd>Ctrl K</kbd><div class="res sres" id="sres" hidden></div></div>
  <select class="pill" id="selCo" aria-label="Perusahaan">${opts(companyOptions, c.id)}</select>
  <select class="pill" id="selYear" aria-label="Tahun">${opts(years, S.year)}</select>
  <select class="pill" id="selPer" aria-label="Periode s.d. bulan">${opts(perOpts, S.per || 12)}</select>
  <a class="btn s o" href="#data" data-go="data" style="min-height:44px">Data &amp; cadangan</a>
  <button class="bell" data-go="notifikasi" aria-label="Notifikasi">${ico('bell', 18)}${counts().notif ? `<b>${counts().notif}</b>` : ''}</button>
  ${accountControl}`;
}
function render() {
  if (S.coreRequired && !S.coreUser) return;
  const c = co(); if (!c) return;
  if (!ROUTES[S.route]) S.route = 'beranda';
  const app = document.getElementById('app');
  if (!app.dataset.ready) { app.innerHTML = `<nav class="sb side" id="side" aria-label="Menu utama"></nav><div class="scrim" id="scrim" data-act="closeMenu"></div><div class="main"><header class="top" id="top"></header><main id="content"></main><nav class="bn" id="bn" aria-label="Menu cepat"></nav></div>`; app.dataset.ready = 1; }
  app.classList.toggle('lengkap', S.uiMode !== 'ringkas');
  app.classList.toggle('akuntan', S.uiMode !== 'ringkas');
  document.getElementById('side').innerHTML = sidebar();
  const topKey = [c.id, S.year, S.per || 12, S.role, S.companies.length, counts().notif, c.nama, S.theme].join('|');
  if (S._topKey !== topKey) { document.getElementById('top').innerHTML = topbar(); S._topKey = topKey; }
  let html; try { html = ROUTES[S.route].render(); } catch (e) { console.error(e); html = card('Terjadi kesalahan', `<p>${esc(e.message)}</p>`); }
  document.getElementById('content').innerHTML = html;
  const bn = document.getElementById('bn');
  if (bn) {
    const BN = [['beranda', 'Beranda', 'home'], ['tambah', 'Input', 'plus'], ['laporan', 'Laporan', 'chart'], ['dpajak', 'Pajak', 'pct']];
    bn.innerHTML = BN.map(([h, l, ic]) => `<a href="#${h}" data-go="${h}" class="${S.route === h ? 'on' : ''}">${ico(ic)}${l}</a>`).join('') + `<button type="button" data-act="menu">${ico('list')}Menu</button>`;
  }
  document.title = 'Pembukuan Pajak · ' + (ROUTES[S.route].title || '');
}
function refreshCalc() { const r = ROUTES[S.route]; const el = document.getElementById('calc'); if (r && r.calc && el) el.innerHTML = r.calc(); }

/* ===== formulir ===== */
function setPath(o, path, v) { const ks = path.split('.'); let x = o; for (let i = 0; i < ks.length - 1; i++) { const k = ks[i]; if (x[k] == null) x[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; x = x[k]; } x[ks[ks.length - 1]] = v; }
function form(key, init) { if (S.formKey !== key || !S.form) { S.form = init(); S.formKey = key; } return S.form; }
function resetForm() { S.form = null; S.formKey = ''; }
function today() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function defDate() { const c = co(), t = today(); return yOf(t) === S.year ? t : `${S.year}-12-31`; }
function rekOpts(c) { return Object.keys(coaOf(c).m).filter(k => k.startsWith('1101-') && (c.rekening || {})[k]).map(k => [k, c.rekening[k]]); }
function lawanOpts(c, peran) { return [['', '— pilih —'], ...(c.lawan || []).filter(l => !peran || l.peran === peran || l.peran === 'Pelanggan & Pemasok' || l.peran === 'Lainnya').map(l => [l.nama, l.nama])]; }
function barangOpts(c, f) { return [['', '—'], ...(c.barang || []).filter(f || (() => true)).map(b => [b.nama, b.nama])]; }
function akunOpts(c) { return [['', '— akun —'], ...Object.values(coaOf(c).m).map(a => [a.code, `${a.code} ${a.nama}`])]; }
function lockedMonth(c, tgl) { return isPeriodClosed(c, tgl); }
function saveTrx(t, status, opts = {}) {
  const c = co();
  if (t.jenis === 'Pindah Dana') delete t.lines;
  if (t.lines) t.lines = t.lines.filter(l => (+l.qty && (+l.harga || l.arah)) || (l.barang && +l.qty));
  if (t.refs) t.refs = t.refs.filter(r => r.on && (+r.bayar || +r.potongan)).map(({ on, ...r }) => r);
  const st = status === 'draft' ? 'draft' : (S.coreRequired || opts.requireApproval || !role().approve) ? 'diajukan' : 'disetujui';
  const isNew = !t.id; if (isNew) t.id = uid();
  Object.assign(t, { status: st, by: t.by || role().nama, at: t.at || new Date().toISOString().slice(0, 16) });
  const res = postTransaction(c, t, { isDraft: st === 'draft', allowDuplicate: opts.allowDuplicate, allowNegativeCash: opts.allowNegativeCash, allowNegativeStock: opts.allowNegativeStock, persist: () => saveLocal(true) });
  if (!res.ok) { if (isNew) delete t.id; return toast(res.msg); }
  resetForm();
  commit(`${isNew ? 'Tambah' : 'Ubah'} ${t.jenis} ${t.no || ''} (${st})`, { quiet: true, touchNumbers: st === 'disetujui' });
  toast(st === 'disetujui' ? 'Tersimpan dan diposting ke buku besar.' : st === 'diajukan' ? 'Diajukan, menunggu persetujuan Supervisor.' : 'Disimpan sebagai draft.');
  go(S.params.back || 'daftar');
}
function editTrx(id) {
  const c = co();
  const trxId = String(id == null ? '' : id).trim();
  if (!trxId) {
    toast('ID transaksi tidak tersedia untuk mode ubah.');
    return;
  }
  const t = c.trx.find(x =>
    String(x.id || x._id || x.trxId || '') === trxId
  );
  if (!t) {
    toast('Transaksi yang akan diubah tidak ditemukan.');
    return;
  }
  if (isPeriodClosed(c, t.tgl)) return toast('Periode ' + String(t.tgl).slice(0, 7) + ' sudah dikunci.');
  if (t.reversedBy || t.reversalOf) return toast('Transaksi yang sudah dibalik tidak dapat diubah.');
  const legacyJenis = t.jenis || t.jenisTransaksi || t.type || '';
  const jenis = String(legacyJenis).trim();
  const jenisMeta = JENIS[jenis];
  if (!jenis || !jenisMeta) {
    toast('Jenis transaksi lama tidak tersedia atau tidak dikenali. Perbaiki data transaksi sebelum mengubah.');
    return;
  }
  const g = jenisMeta.g;
  const f = JSON.parse(JSON.stringify(t));
  f.jenis = jenis;
  if (!Array.isArray(f.lines)) f.lines = [];
  if (g === 'jual' || g === 'beli') {
    if (!f.lines.length) f.lines = [{ kat: '', barang: '', qty: 1, harga: 0, diskon: 0 }];
    f.pph = f.pph && typeof f.pph === 'object' ? f.pph : { jenis: '', tarif: 0 };
  } else if (g === 'biaya') {
    if (!f.lines.length) f.lines = [{ kat: '', qty: 1, harga: 0 }];
    f.pph = f.pph && typeof f.pph === 'object' ? f.pph : { jenis: '', tarif: 0 };
  } else if (g === 'lain') {
    if (!f.lines.length) f.lines = [{ kat: '', barang: '', qty: 1, harga: 0 }];
    f.carabayar = f.carabayar || (f.rek ? 'tunai' : 'kurangi');
  } else if (g === 'terima') {
    if (!Array.isArray(f.refs)) f.refs = [];
  } else if (g === 'pajak') {
    if (!f.lines.length) f.lines = [{ kat: 'Setor PPh yang Dipotong/Dipungut', qty: 1, harga: +f.bayar || 0 }];
    f.pajak = f.pajak && typeof f.pajak === 'object' ? f.pajak : { jenis: 'PPh 23', masa: `${S.year}-12`, kap: '', billing: '', ntpn: '' };
  } else if (g === 'produksi') {
    if (!f.lines.length) f.lines = [{ arah: 'pakai', barang: '', qty: 0 }, { arah: 'hasil', barang: '', qty: 0 }];
  }
  if (!Array.isArray(f.jurnal) && g === 'jurnal') f.jurnal = [{ akun: '', d: 0, k: 0 }, { akun: '', d: 0, k: 0 }];
  if (f.refs) f.refs = f.refs.map(r => ({ ...r, on: true }));
  const map = { jual: 'jual', beli: 'beli', biaya: 'biaya', terima: 'terima', bayar: 'terima', lain: 'lain', pajak: 'bayar', jurnal: jenis === 'Jurnal Penyesuaian' ? 'penyesuaian' : 'jurnal', produksi: 'produksi' };
  const r = map[g] || 'lain'; S.form = f; S.formKey = r + ':' + id; closeModal(); go(r, { edit: id, back: 'daftar' });
}

/* ===== BERANDA ===== */
route('beranda', { title: 'Beranda', render() {
  const c = co(), Y = S.year, r = computeYear(c, Y), k = counts();
  const kas = sum(Object.keys(r.bal).filter(a => a.startsWith('1101')), a => r.bal[a]);
  const piut = sum(Object.keys(r.bal).filter(a => /^112[23]/.test(a)), a => r.bal[a]), ut = -sum(Object.keys(r.bal).filter(a => /^210[23]/.test(a)), a => r.bal[a]);
  const openPiut = openItems(c, 'piutang').filter(x => x.sisa > 0);
  const openUt = openItems(c, 'utang').filter(x => x.sisa > 0);
  const pend = Array(12).fill(0), beban = Array(12).fill(0), labaM = Array(12).fill(0);
  for (const e of r.entries) { if (e.auto) continue; if (!coaOf(c).m[e.akun]) continue; const m = mOf(e.tgl) - 1; if (/^4/.test(e.akun)) pend[m] += e.k - e.d; else if (/^5/.test(e.akun)) beban[m] += e.d - e.k; }
  for (let i = 0; i < 12; i++) labaM[i] = pend[i] - beban[i];
  const bebList = Object.keys(r.bal).filter(a => /^5[34]/.test(a) && r.bal[a] > 0).map(a => [acctName(c, a), r.bal[a]]).sort((a, b) => b[1] - a[1]);
  const totBeb = sum(bebList, x => x[1]);
  const ek = typeof ekualisasi === 'function' ? ekualisasi(c, Y) : [];
  const curM = mOf(posisi(c));
  const months = BL.map((b, i) => {
    const bad = ek.some(p => p.cells[i] && p.cells[i].st === 'telusuri');
    const warn = ek.some(p => p.cells[i] && p.cells[i].st === 'dijelaskan');
    const okm = ek.some(p => p.cells[i] && p.cells[i].st === 'ok');
    const cls = bad ? 'b' : warn ? 'w' : okm ? 'ok' : '';
    const ttl = bad ? 'Ada selisih ekualisasi (klik untuk telusuri)' : warn ? 'Ada pos dijelaskan' : okm ? 'Buku cocok dengan SPT' : 'Belum ada data / nihil';
    return `<a href="#ekualisasi" data-go="ekualisasi" class="${cls}${i + 1 === curM ? ' cur' : ''}" title="${ttl}">${b}</a>`;
  }).join('');
  const hasChartData = pend.some(Boolean) || beban.some(Boolean) || labaM.some(Boolean);
  const act = (c.audit || []).slice(0, 6).map(a => `<div><i style="background:var(--blue)"></i><div><small>${esc(a.at.replace('T', ' '))} · ${esc(a.by)}</small>${esc(a.act)}</div></div>`).join('') || '<p class="hint">Belum ada aktivitas.</p>';
  const ob = obligations(c, Y).filter(o => !o.lapor && (o.wajib || o.obj) && !o.nihil).slice(0, 4);
  const fkSiap = fakturKeluaran(c, Y).filter(f => f.status === 'Siap unggah').length;
  const subPiut = sum(openPiut, x => x.sisa), subUt = sum(openUt, x => x.sisa);
  const jurBalanced = Math.abs(sum(r.entries, e => e.d) - sum(r.entries, e => e.k)) < 1;
  const eqBad = ek.filter(p => p.st === 'telusuri').length;
  return ph('Beranda', `Posisi ${esc(c.nama)} (${sektorLabel(c)}) tahun ${Y}. Bulan beres hijau, oranye berarti ada yang perlu ditelusuri.`, `<a class="btn p" href="#tambah" data-go="tambah">${ico('plus', 18)} Input transaksi</a>`, 'Akuntansi')
  + `<div class="grid g4">${kpi('Penjualan bersih', rps(r.lr.penjualanBersih), r.lr.penjualanBersih ? 'laba kotor ' + rps(r.lr.kotor) : 'belum ada penjualan', '#2563eb', 'rp')}${kpi('Laba (rugi) sebelum pajak', rps(r.lr.laba), r.lr.penjualanBersih ? 'margin ' + (R(r.lr.laba / r.lr.penjualanBersih * 1000) / 10 + '%') : 'belum ada transaksi', '#16a34a', 'chart')}${kpi('Kas & bank', rps(kas), 'saldo akhir ' + Y, '#7c3aed', 'bank')}${kpi('Piutang usaha', rps(piut), openPiut.length || ut ? `${openPiut.length} nota · utang ${rps(ut)}` : 'belum ada piutang & utang', '#ea580c', 'clock')}</div>`
  + `<div class="grid g21" style="margin-top:16px">${card(`Penjualan dan laba per bulan ${hasChartData ? leg([['Pendapatan', '#2563eb'], ['Pembelian & beban', '#f59e0b'], ['Laba bersih', '#16a34a', 1]]) : ''}`, hasChartData ? svgChart({ label: 'Pendapatan, pembelian & beban, serta laba per bulan', labels: BL, series: [{ n: 'Pendapatan', c: '#2563eb', v: pend }, { n: 'Pembelian & beban', c: '#f59e0b', v: beban }, { n: 'Laba bersih', c: '#16a34a', t: 'line', v: labaM }] }) : `<p class="hint">Belum ada transaksi pendapatan dan beban untuk periode ini. <a href="#tambah" data-go="tambah">Input transaksi</a> untuk melihat grafik.</p>`)}
  ${card('Beban usaha', bebList.length ? hbar(bebList.slice(0, 7), '#7c3aed') : '<p class="hint">Belum ada beban usaha tercatat.</p>', `<span class="m">${rps(totBeb)}</span>`)}</div>`
  + `<div class="card" style="margin-top:16px"><h3>Status per bulan <span class="m">ekualisasi semua pos · ${Y}</span></h3><div class="months">${months}</div><p class="hint" style="margin:8px 0 0">Hijau: buku cocok dengan SPT. Oranye: dijelaskan. Merah: ada selisih ekualisasi. Abu: SPT belum dilapor atau belum ada data.</p></div>`
  + `<div class="grid g3" style="margin-top:16px">${card('Perlu dikerjakan', `<div class="rows">
    <div><span>Draft di kotak verifikasi</span>${Bd(k.draft, k.draft ? 'warn' : 'mute')}</div>
    <div><span>Menunggu persetujuan</span>${Bd(k.ajuan, k.ajuan ? 'bad' : 'mute')}</div>
    <div><span>Faktur keluaran siap unggah</span>${Bd(fkSiap, fkSiap ? 'info' : 'mute')}</div>
    ${ob.map(o => `<div><span>${esc(o.spt)} ${esc(o.masa)}<br><small class="hint">batas ${fd(o.batas)}</small></span>${Bd(o.status, o.lewat ? 'bad' : 'mute')}</div>`).join('')}
  </div>`)}
  ${card('Panel kontrol', `<div class="rows">
    <div><span>Neraca seimbang</span>${Bd(Math.abs(r.ner.selisih) < 1 ? 'OK' : 'PERIKSA', Math.abs(r.ner.selisih) < 1 ? 'ok' : 'bad')}</div>
    <div><span>Semua jurnal seimbang</span>${Bd(jurBalanced ? 'OK' : 'PERIKSA', jurBalanced ? 'ok' : 'bad')}</div>
    <div><span>Piutang = buku besar</span>${Bd(Math.abs(piut - subPiut) < 1 ? 'OK' : 'PERIKSA', Math.abs(piut - subPiut) < 1 ? 'ok' : 'bad')}</div>
    <div><span>Utang = buku besar</span>${Bd(Math.abs(ut - subUt) < 1 ? 'OK' : 'PERIKSA', Math.abs(ut - subUt) < 1 ? 'ok' : 'bad')}</div>
    <div><span>Ekualisasi pajak</span>${Bd(eqBad === 0 ? 'OK' : eqBad + ' pos selisih', eqBad === 0 ? 'ok' : 'warn')}</div>
  </div>`, '<span class="m">5 pemeriksaan</span>')}
  ${card('Aktivitas terbaru', `<div class="tl">${act}</div>`, `<a href="#audit" data-go="audit">Lihat semua →</a>`)}</div>`
  + `<p class="mock">Data tersimpan di browser ini. Setiap transaksi yang disetujui langsung dihitung ulang ke jurnal, laporan dan pajak.</p>`;
} });
function leg(arr) { return `<div class="leg">${arr.map(([n, c, l]) => `<span><i style="background:${c};${l ? 'height:3px;vertical-align:3px' : ''}"></i>${esc(n)}</span>`).join('')}</div>`; }
function sektorLabel(c) { return { dagang: 'Dagang/Umum (L1-A)', manufaktur: 'Manufaktur (L1-B)', jasa: 'Jasa (L1-D)' }[c.sektor]; }

/* ===== A1 TAMBAH DATA ===== */
route('tambah', { title: 'Cara input', render() {
  const c = co(), ak = S.uiMode !== 'ringkas';
  const cardLink = ([r, grad, ic, t, d]) => `<a class="card" href="#${r}" data-go="${r}" style="text-decoration:none;color:inherit"><div class="kpi"><div class="ic ${grad}">${ico(ic)}</div><div><b style="font-size:18px;white-space:normal">${t}</b><span>${d}</span></div></div></a>`;
  const methods = [['jual', 'c1', 'cart', '1. Isi form', 'Jual, beli, biaya, terima & bayar, transaksi lain. Seperti menulis nota.'], ['scan', 'c3', 'scan', '2. Scan / foto nota', 'Foto nota, faktur atau kuitansi dari HP. Isinya dibaca otomatis.'], ['bank', 'c2', 'up', '3. Upload Excel', 'Mutasi bank atau rekap penjualan dari Excel/CSV, banyak baris sekaligus.']];
  const advMethods = [['jurnal', 'c4', 'jur', '4. Jurnal manual', 'Transaksi dengan barang & pajak, atau jurnal bebas debit/kredit untuk penyesuaian dan koreksi.'], ['uploadgl', 'c4', 'gl', '5. Upload GL / TB', 'Klien sudah punya pembukuan (Accurate, Jurnal, Zahir, Excel).']];
  return ph('Cara input', 'Pilih cara memasukkan transaksi. Pilih yang paling mudah; hasilnya sama-sama masuk kotak verifikasi dulu sebelum jadi jurnal.')
  + card('Satu mesin untuk semua cara input', `<div class="grid g3"><div class="note i" style="margin:0"><b>Pintu masuk</b><br>1 Form jual · beli · biaya, terima &amp; bayar, transaksi lain · 2 Scan nota · 3 Upload Excel${ak ? ' · 4 Jurnal manual · 5 GL/TB' : ''}</div><div class="note g" style="margin:0"><b>Mesin jurnal otomatis</b><br>Setiap transaksi menghasilkan jurnal seimbang, PPN per tanggal, dan PPh sesuai aturan.</div><div class="note" style="margin:0"><b>Hasil</b><br>Kotak verifikasi → jurnal, buku besar, LK, faktur, SPT &amp; ekualisasi.</div></div>`)
  + `<h3 style="margin:16px 0 4px">Mau input dengan cara apa?</h3><p class="hint" style="margin:0 0 10px">Ada ${ak ? 5 : 3} cara. Nomornya sama dengan baris "Cara input" di setiap halaman input.</p>`
  + `<div class="grid g3">${methods.map(cardLink).join('')}</div>`
  + (ak ? `<h3 style="margin:20px 0 10px">Mode lengkap</h3><div class="grid g3">${advMethods.map(cardLink).join('')}</div>` : `<p class="note i" style="margin-top:16px">Jurnal manual dan upload GL/TB hanya tampil di mode Lengkap.</p>`)
  + `<div class="card" style="margin-top:16px"><h3>Semua jalan lewat satu pintu</h3><div class="flow">${[['Masuk', 'form · upload Excel · scan' + (ak ? ' · jurnal · GL/TB' : '')], ['Kotak verifikasi', 'cek kategori, lawan transaksi, nilai'], ['Disetujui → jurnal', 'nomor voucher, PPN per tanggal'], ['Laporan & pajak', 'LK, umur piutang, SPT, ekualisasi']].map(([b, s]) => `<div><b>${b}</b>${s}</div>`).join('')}</div><p class="hint">Untuk transaksi langsung disetujui, peran Supervisor otomatis memposting ke buku besar.</p></div>`
  + `<p class="mock">Data tersimpan di browser ini. Setiap transaksi yang disetujui langsung dihitung ulang ke jurnal, laporan dan pajak.</p>`;
} });

/* ===== A2 JUAL / BELI ===== */
const jbbTabs = cur => `<div class="tabs" role="tablist">${[['jual', 'Jual'], ['beli', 'Beli'], ['biaya', 'Biaya']].map(([k, l]) => `<a role="tab" href="#${k}" data-go="${k}" class="tab${cur === k ? ' on' : ''}">${l}</a>`).join('')}</div>`;
function tradeForm(kind) {
  const c = co(), isJ = kind === 'jual', jenis = isJ ? 'Penjualan' : 'Pembelian Barang';
  const F = form(kind + ':' + (S.params.edit || 'new'), () => ({ jenis, tgl: defDate(), no: '', lawan: '', ppn: c.pkp === false && isJ ? 'NONE' : 'NL', lines: [{ kat: catsOf(c, jenis)[0].kat, barang: '', qty: 1, harga: 0, diskon: 0 }], pph: isJ ? { jenis: '', tarif: 0 } : null, bayar: 0, rek: '1101-02', statusBayar: 'Belum dibayar' }));
  if (isJ) F.pph = F.pph || { jenis: '', tarif: 0 };
  const lw = (c.lawan || []).find(l => l.nama === F.lawan) || {};
  const catO = catsOf(c, jenis).map(x => [x.kat, x.kat]);
  const lines = F.lines.map((l, i) => `<tr><td><select data-k="lines.${i}.kat">${opts(catO, l.kat)}</select></td><td><input data-k="lines.${i}.barang" value="${esc(l.barang)}" list="dl-barang" placeholder="Nama barang"></td><td><input data-k="lines.${i}.qty" type="number" inputmode="decimal" step="any" value="${esc(l.qty)}" style="width:76px"></td><td><input data-k="lines.${i}.harga" type="number" inputmode="decimal" step="any" value="${esc(l.harga)}"></td><td><input data-k="lines.${i}.diskon" type="number" inputmode="decimal" step="any" value="${esc(l.diskon)}" style="width:90px"></td><td class="n" id="ln${i}"></td><td><button class="btn s d" data-act="delLine" data-arg="${i}" aria-label="Hapus baris">×</button></td></tr>`).join('');
  return ph(isJ ? 'Jual barang' : 'Beli barang', isJ ? 'Isi seperti menulis nota. PPN, PPh, jatuh tempo dan jurnal disiapkan otomatis.' : 'Pembelian barang dagangan/bahan; nomor faktur masukan diisi di menu Faktur & bukti potong.', btn('Batal', 'formCancel') + btn('Reset', 'formReset') + btn('Simpan draft', 'saveTrx', 'draft') + btn((S.coreRequired ? 'Simpan & ajukan' : role().approve ? 'Simpan & setujui' : 'Ajukan'), 'saveTrx', 'ajukan', 'p'))
  + caraBar(kind)
  + jbbTabs(kind)
  + `<datalist id="dl-barang">${(c.barang || []).map(b => `<option value="${esc(b.nama)}">`).join('')}</datalist>`
  + `<div class="g21 gap"><div class="card"><h3>${isJ ? 'Penjualan baru' : 'Pembelian baru'}</h3><div class="form">${fld(isJ ? 'Tanggal invoice *' : 'Tanggal nota *', inp('tgl', F.tgl, { type: 'date' }), 1)}${fld(isJ ? 'No invoice *' : 'No nota / invoice pemasok *', inp('no', F.no, { ph: isJ ? 'INV-2026-0004' : 'PB-0457' }), 1)}${fld(isJ ? 'Pelanggan *' : 'Pemasok *', sel('lawan', lawanOpts(c, isJ ? 'Pelanggan' : 'Pemasok'), F.lawan, { rr: 1 }), 2)}${fld('NPWP / NIK', `<input readonly value="${esc(lw.id || '')}">`)}
  ${fld('No PO (opsional)', inp('po', F.po))}${fld('No surat jalan (opsional)', inp('sj', F.sj))}${fld('Status bayar *', sel('statusBayar', ['Belum dibayar', 'Sebagian', 'Lunas'], F.statusBayar, { rr: 1 }), 5)}${fld('Dibayar sekarang lewat', `<div class="row" style="flex-wrap:nowrap">${sel('rek', rekOpts(c), F.rek)}${F.statusBayar === 'Sebagian' ? inp('bayar', F.bayar, { type: 'number' }) : ''}</div>`, 5)}${isJ ? fld('Dipotong PPh (oleh pembeli)', sel('pph.jenis', [['', 'Tidak dipotong'], ['PPh 23', 'PPh 23'], ['PPh 22', 'PPh 22'], ['PPh 4(2)', 'PPh 4(2)']], F.pph.jenis, { rr: 1 })) + fld('Tarif PPh', inp('pph.tarif', F.pph.tarif, { type: 'number' })) : ''}</div>
  <h3 class="mt">${stp(3)} Barang</h3><div class="row" style="margin-bottom:8px">${stp(4)}<span class="small muted">Perlakuan PPN</span><div style="min-width:280px">${sel('ppn', Object.entries(PPN_MODES), F.ppn)}</div></div>
  ${tbl(['Kategori', 'Barang', 'Qty', 'Harga satuan', 'Diskon', '#DPP nilai lain · PPN · Total', ''], [lines], 'stack lt')}<div class="mt">${btn('+ Tambah barang', 'addLine', null, 's')}</div></div>
  <div id="calc" style="align-self:start">${ROUTES[kind].calc()}</div></div>`
  + howto(isJ ? ['Isi <b>tanggal</b> dan <b>nomor invoice</b> sesuai nota.', 'Pilih <b>pelanggan</b> dari daftar; NPWP terisi otomatis.', 'Tambahkan <b>barang</b>: kategori, nama barang, qty, harga satuan, diskon bila ada.', 'Pilih <b>perlakuan PPN</b>; tarif mengikuti tanggal invoice (2022–2024 11% DPP penuh kode 01, mulai 2025 12% DPP 11/12 kode 04).', 'Isi <b>status bayar</b> dan rekening.', 'Periksa DPP, PPN, total, sisa piutang dan nomor voucher otomatis.', 'Klik <b>Ajukan</b> (atau simpan draft).'] : ['Isi tanggal dan nomor nota pemasok.', 'Pilih pemasok.', 'Tambahkan barang: kategori, nama, qty, harga.', 'Pilih perlakuan PPN sesuai faktur pemasok.', 'Isi status bayar.', 'Periksa total dan sisa utang.', 'Ajukan.'], ['Form ' + (isJ ? 'Jual' : 'Beli'), 'Input', 'Jurnal', 'Kartu Stok', isJ ? 'Faktur Keluaran' : 'Faktur Masukan']);
}
function tradeCalc() {
  const c = co(), F = S.form; if (!F) return '';
  if (F.pph) {
    if (F.pph.jenis && F.pph._set !== F.pph.jenis) { F.pph.tarif = PPH_JENIS[F.pph.jenis].t; F.pph._set = F.pph.jenis; }
    if (!F.pph.jenis) { F.pph.tarif = 0; F.pph._set = ''; }
  }
  if (F.statusBayar === 'Lunas') F.bayar = calcTrx(c, { ...F, bayar: 0 }).tot.total; else if (F.statusBayar === 'Belum dibayar') F.bayar = 0;
  const { lines, tot } = calcTrx(c, F);
  setTimeout(() => lines.forEach((l, i) => { const el = document.getElementById('ln' + i); if (el) el.innerHTML = `${fmt(l.dppNL)} · ${fmt(l.ppn)} · <b>${fmt(l.net + l.ppn)}</b>`; }), 0);
  const lw = (co().lawan || []).find(l => l.nama === F.lawan) || {}, jt = new Date(F.tgl || today()); jt.setDate(jt.getDate() + (+lw.termin || 0));
  const vm = F.no ? `${JENIS[F.jenis].p} ###/${(F.tgl || '').slice(8, 10)}/${(F.tgl || '').slice(5, 7)}/${(F.tgl || '').slice(0, 4)}` : '–';
  const J = journalOf(c, { ...F, status: 'disetujui' });
  const paid = Math.min(+F.bayar || 0, tot.total), sisa = tot.total - paid;
  return card('Ringkasan', `<div class="rows">
    <div><span>DPP (harga jual/beli)</span><b>${fmt(tot.dpp || tot.net)}</b></div>
    <div><span>DPP nilai lain</span><b>${fmt(tot.dppNL)}</b></div>
    <div><span>PPN</span><b>${fmt(tot.ppn)}</b></div>
    ${tot.pph ? `<div><span>${esc(F.pph.jenis)} dipotong</span><b>(${fmt(tot.pph)})</b></div>` : ''}
    <div><span><b>${stp(6)} Total nota</b></span><b style="font-size:19px">${Rp(tot.total)}</b></div>
    <div><span>Dibayar</span><b>${Rp(paid)}</b></div>
    <div><span>Sisa jadi ${F.jenis === 'Penjualan' ? 'piutang' : 'utang'}</span><b>${Rp(sisa)}</b></div>
    <div><span>Jatuh tempo (termin ${+lw.termin || 0} hr)</span><b>${fd(`${jt.getFullYear()}-${pad(jt.getMonth() + 1)}-${pad(jt.getDate())}`)}</b></div>
    <div><span>No voucher (otomatis)</span><b>${esc(vm)}</b></div>
  </div><h3 class="mt">Jurnal otomatis ${Bd('pratinjau', 'mute')}</h3>${jtab(c, J)}`);
}
function jurnalPreview(c, J) {
  const d = sum(J, e => e.d), k = sum(J, e => e.k);
  return `<details class="mt"><summary class="small" style="cursor:pointer">Lihat jurnal otomatis (${J.length} baris, ${R(d) === R(k) ? 'seimbang' : 'belum seimbang'})</summary>${jtab(c, J)}</details>`;
}
route('jual', { title: 'Jual', parent: 'tambah', render: () => tradeForm('jual'), calc: tradeCalc });
route('beli', { title: 'Beli', parent: 'tambah', render: () => tradeForm('beli'), calc: tradeCalc });

/* ===== A3 BIAYA ===== */
route('biaya', { title: 'Biaya', parent: 'tambah', render() {
  const c = co();
  const F = form('biaya:' + (S.params.edit || 'new'), () => ({ jenis: 'Biaya', tgl: defDate(), no: '', lawan: '', ppn: 'NONE', lines: [{ kat: 'Jasa Profesional', qty: 1, harga: 0 }], pph: { jenis: '', tarif: 0 }, rek: '1101-02', statusBayar: 'Lunas', bayar: 0 }));
  const l0 = F.lines[0];
  return ph('Bayar biaya', 'Untuk sewa, jasa, gaji, listrik, dll. PPh dipotong otomatis bila dipilih.', btn('Batal', 'formCancel') + btn('Reset', 'formReset') + btn('Simpan draft', 'saveTrx', 'draft') + btn(S.coreRequired ? 'Simpan & ajukan' : role().approve ? 'Simpan & setujui' : 'Ajukan', 'saveTrx', 'ajukan', 'p'))
  + caraBar('biaya')
  + jbbTabs('biaya')
  + `<div class="g21 gap"><div class="card"><h3>Biaya baru</h3><div class="form">${fld('Tanggal *', inp('tgl', F.tgl, { type: 'date' }), 1)}${fld('No bukti *', inp('no', F.no, { ph: 'KP-015' }), 1)}${fld('Dibayar ke *', sel('lawan', lawanOpts(c, 'Pemasok'), F.lawan), 2)}${fld('Kategori *', sel('lines.0.kat', catsOf(c, 'Biaya').map(x => [x.kat, x.kat]), l0.kat), 2)}
  ${fld('Jumlah (sebelum PPN) *', inp('lines.0.harga', l0.harga, { type: 'number' }), 3)}${fld('PPN', sel('ppn', Object.entries(PPN_MODES), F.ppn), 3)}${fld('Potong PPh', sel('pph.jenis', [['', 'Tidak dipotong'], ...Object.keys(PPH_JENIS).map(j => [j, j])], F.pph.jenis, { rr: 1 }), 4)}${F.pph.jenis && typeof PPH_OBJECTS !== 'undefined' && PPH_OBJECTS[F.pph.jenis] ? fld('Objek PPh', sel('pph.objek', PPH_OBJECTS[F.pph.jenis].map(o => [o.code, o.name]), F.pph.objek || PPH_OBJECTS[F.pph.jenis][0].code, { rr: 1 })) : ''}${fld('Tarif PPh', inp('pph.tarif', F.pph.tarif, { type: 'number' }))}
  ${fld('Status bayar', sel('statusBayar', ['Lunas', 'Belum dibayar'], F.statusBayar), 5)}${fld('Dibayar lewat', sel('rek', rekOpts(c), F.rek), 5)}${fld('Keterangan', inp('memo', F.memo))}</div></div>
  <div id="calc" style="align-self:start">${this.calc()}</div></div>`
  + howto(['Isi <b>tanggal</b> dan <b>nomor bukti</b>.', 'Pilih <b>penerima</b> dan <b>kategori biaya</b>.', 'Isi <b>jumlah</b> sebelum PPN dan perlakuan PPN.', 'Pilih <b>PPh</b> yang dipotong (PPh 21/23/4(2)); tarif terisi otomatis dan bisa diubah.', 'Isi cara bayar: lunas atau belum.', 'Ajukan. Bukti potong terbentuk di menu Pajak.'], ['Form Biaya', 'Input', 'Register Coretax', 'Bukti Potong']);
}, calc() {
  const c = co(), F = S.form; if (!F) return '';
  if (F.pph.jenis && !F.pph._set) { F.pph.tarif = PPH_JENIS[F.pph.jenis].t; F.pph._set = F.pph.jenis; } if (F.pph._set && F.pph._set !== F.pph.jenis && F.pph.jenis) { F.pph.tarif = PPH_JENIS[F.pph.jenis].t; F.pph._set = F.pph.jenis; F.pph.objek = ''; F.pph._objSet = ''; }
  if (F.pph.jenis && F.pph.objek && F.pph._objSet !== F.pph.objek && typeof PPH_OBJECTS !== 'undefined' && PPH_OBJECTS[F.pph.jenis]) { const o = PPH_OBJECTS[F.pph.jenis].find(x => x.code === F.pph.objek); if (o) { F.pph.tarif = o.rate; F.pph.kodeObjek = o.code; } F.pph._objSet = F.pph.objek; }
  if (!F.pph.jenis) { F.pph.tarif = 0; F.pph.objek = ''; F.pph._objSet = ''; }
  F.lines[0].qty = 1; const { tot } = calcTrx(c, { ...F, bayar: 0 }); F.bayar = F.statusBayar === 'Lunas' ? tot.total : 0;
  const dl = F.pph.jenis ? `${F.pph.jenis} wajib disetor paling lambat tanggal 15 bulan berikutnya dan dilaporkan di SPT ${F.pph.jenis === 'PPh 21' ? 'Masa PPh 21/26' : 'Masa PPh Unifikasi'} tanggal 20.` : 'Tidak ada PPh yang dipotong.';
  const J = journalOf(c, F);
  return card('Ringkasan', `<div class="rows">
    <div><span>Jumlah</span><b>${fmt(tot.net)}</b></div>
    <div><span>PPN (DPP ${fmt(tot.dppNL)})</span><b>${fmt(tot.ppn)}</b></div>
    <div><span>${esc(F.pph.jenis || 'PPh')} dipotong (${R((+F.pph.tarif || 0) * 1000) / 10}% × ${fmt(tot.pphDpp)})</span><b>(${fmt(tot.pph)})</b></div>
    <div><span><b>Ditransfer ke penerima</b></span><b style="font-size:19px">${Rp(tot.total)}</b></div>
  </div>
  <h3 class="mt">Jurnal otomatis ${Bd('pratinjau', 'mute')}</h3>${jtab(c, J)}
  <div class="g2 mt">${fld('No faktur masukan', `<input value="${esc(((c.pajak.fm || {})[F.id] || {}).nomor || '')}" readonly placeholder="isi di menu Faktur">`)}${fld('No bupot · kode objek', `<input readonly value="${esc(((c.pajak.bupot || {})[F.id] || '') + (F.pph.jenis ? ' · ' + PPH_JENIS[F.pph.jenis].kode : ''))}">`)}</div>
  <div class="note w">${dl}</div>`);
} });

/* ===== A4 TERIMA & BAYAR ===== */
route('terima', { title: 'Terima & bayar', parent: 'tambah', render() {
  const c = co();
  const F = form('terima:' + (S.params.edit || 'new'), () => ({ jenis: 'Terima Pelunasan Penjualan', tgl: defDate(), no: '', lawan: '', kat: 'Pelunasan', rek: '1101-02', refs: [] }));
  const side = F.jenis === 'Terima Pelunasan Penjualan' ? 'piutang' : 'utang';
  const open = openItems(c, side, F.id).filter(x => x.lawan === F.lawan && (x.sisa > 0 || F.refs.some(r => r.no === x.no)));
  for (const o of open) if (!F.refs.some(r => r.no === o.no)) F.refs.push({ no: o.no, on: false, bayar: 0, potongan: 0 });
  F.refs = F.refs.filter(r => open.some(o => o.no === r.no));
  const rows = F.refs.map((r, i) => { const o = open.find(x => x.no === r.no) || {}; return `<tr class="${r.on ? 'hl' : ''}"><td><input type="checkbox" data-k="refs.${i}.on" data-rr="1" ${r.on ? 'checked' : ''} aria-label="Pilih ${esc(r.no)}" style="width:18px;height:18px"></td><td>${esc(r.no)}</td><td>${fd(o.tgl)}</td><td>${fd(o.jt)}</td>${tdn(o.sisa)}<td><input type="number" inputmode="decimal" data-k="refs.${i}.bayar" value="${esc(r.bayar)}" ${r.on ? '' : 'disabled'}></td><td><input type="number" inputmode="decimal" data-k="refs.${i}.potongan" value="${esc(r.potongan)}" ${r.on ? '' : 'disabled'} style="width:110px"></td><td class="n" id="rs${i}">${fmt(o.sisa - (r.on ? (+r.bayar || 0) + (+r.potongan || 0) : 0))}</td></tr>`; }).join('');
  const cats = catsOf(c, F.jenis).map(x => [x.kat, x.kat]);
  return ph('Terima pembayaran & bayar utang', 'Pilih nota yang dilunasi. Bisa sebagian, bisa beberapa nota sekaligus, bisa dengan potongan.', btn('Batal', 'formCancel') + btn('Reset', 'formReset') + btn('Simpan draft', 'saveTrx', 'draft') + btn(S.coreRequired ? 'Simpan & ajukan' : role().approve ? 'Simpan & setujui' : 'Ajukan', 'saveTrx', 'ajukan', 'p'))
  + caraBar('terima')
  + `<div class="mtabs" role="tablist">${[['Terima Pelunasan Penjualan', 'Terima dari pelanggan'], ['Bayar Utang Pembelian', 'Bayar ke pemasok']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${F.jenis === k}" class="${F.jenis === k ? 'on' : ''}" data-act="terimaJenis" data-arg="${k}">${l}</button>`).join('')}</div>`
  + `<div class="g21 gap"><div class="card"><h3>${F.jenis === 'Terima Pelunasan Penjualan' ? 'Terima pelunasan penjualan' : 'Bayar utang pembelian'}</h3><div class="form">${fld('Tanggal bayar *', inp('tgl', F.tgl, { type: 'date' }), 2)}${fld('No bukti *', inp('no', F.no, { ph: 'TRF-1207' }), 2)}${fld('Lewat *', sel('rek', rekOpts(c), F.rek), 4)}
  ${fld(side === 'piutang' ? 'Pelanggan' : 'Pemasok', sel('lawan', lawanOpts(c, side === 'piutang' ? 'Pelanggan' : 'Pemasok'), F.lawan, { rr: 1 }), 3)}${fld('Kategori', sel('kat', cats, F.kat))}${fld('Keterangan', inp('memo', F.memo))}</div>
  <h3 class="mt">${stp(3)} Pilih nota terbuka${F.lawan ? ' · ' + esc(F.lawan) : ''}</h3>
  ${F.lawan ? tbl(['', 'Nota', 'Tanggal', 'Jatuh tempo', '#Sisa sebelum', 'Dibayar', 'Potongan', '#Sisa sesudah'], [rows], 'stack') : '<div class="empty-state">Pilih pelanggan atau pemasok terlebih dahulu untuk menampilkan nota terbuka.</div>'}
  <div class="note mt">Satu transfer untuk beberapa nota: centang beberapa nota, nomor bukti sama. Potongan pelunasan dijurnal ke ${c.sektor === 'manufaktur' ? '5029-02' : c.sektor === 'jasa' ? '5020-06' : '5001-04'} (beli) atau ${c.sektor === 'jasa' ? '4013-03' : '4012-01'} (jual).</div></div>
  <div id="calc" style="align-self:start">${this.calc()}</div></div>`
  + howto(['Pilih <b>jenis</b>: terima pelunasan penjualan atau bayar utang pembelian.', 'Isi <b>tanggal</b> dan <b>nomor bukti</b> (no transfer/kwitansi).', 'Centang <b>nota terbuka</b> yang dilunasi dan isi jumlahnya.', 'Pilih <b>kas/rekening</b>; isi potongan pelunasan bila ada.', 'Ajukan.'], ['Form Terima & Bayar', 'Aging Piutang', 'Aging Utang']);
}, calc() {
  const c = co(), F = S.form; if (!F) return '';
  const on = F.refs.filter(r => r.on); for (const r of on) if (!+r.bayar && !r._init) { const o = openItems(c, F.jenis === 'Terima Pelunasan Penjualan' ? 'piutang' : 'utang', F.id).find(x => x.no === r.no && x.lawan === F.lawan); r.bayar = o ? o.sisa : 0; r._init = 1; }
  const t = { ...F, refs: on }, J = on.length ? journalOf(c, t) : [];
  return card('Ringkasan pelunasan', `<div class="rows">
    <div><span>Nota dipilih</span><b>${on.length}</b></div>
    <div><span>Jumlah dibayar</span><b>${Rp(sum(on, r => +r.bayar || 0))}</b></div>
    <div><span>Potongan</span><b>${Rp(sum(on, r => +r.potongan || 0))}</b></div>
    <div><span><b>Total dilunasi</b></span><b style="font-size:19px">${Rp(sum(on, r => (+r.bayar || 0) + (+r.potongan || 0)))}</b></div>
  </div><h3 class="mt">Jurnal otomatis ${Bd('pratinjau', 'mute')}</h3>${jtab(c, J)}`);
} });

/* ===== A4b TRANSAKSI LAIN ===== */
const LAIN = { 'Retur Penjualan': 'barang', 'Retur Pembelian': 'barang', 'Terima Uang Muka': 'jumlah', 'Bayar Uang Muka': 'jumlah', 'Pembelian Aset': 'aset', 'Penjualan Aset': 'jualAset', 'Penyesuaian Persediaan': 'stokAdj', 'Setoran Modal': 'jumlah', 'Pengambilan Pribadi': 'jumlah', 'Terima Pinjaman': 'jumlah', 'Bayar Cicilan Pinjaman': 'cicilan', 'Pendapatan Lain': 'jumlah', 'Pengeluaran Lain': 'jumlah', 'Pindah Dana': 'pindah' };
route('lain', { title: 'Transaksi lain', parent: 'tambah', render() {
  const c = co();
  const F = form('lain:' + (S.params.edit || 'new'), () => ({ jenis: 'Retur Penjualan', tgl: defDate(), no: '', lawan: '', ref: '', ppn: 'NL', lines: [{ kat: '', barang: '', qty: 1, harga: 0 }], rek: '1101-02', bayar: 0, carabayar: 'kurangi' }));
  const tp = LAIN[F.jenis] || 'jumlah', cats = catsOf(c, F.jenis);
  F.lines.forEach(l => { if (!cats.some(x => x.kat === l.kat)) l.kat = cats[0] ? cats[0].kat : ''; });
  if (tp === 'cicilan' && F.lines.length < 2) F.lines = [{ kat: cats[1] ? cats[1].kat : '', qty: 1, harga: 0 }, { kat: 'Bunga Pinjaman', qty: 1, harga: 0 }];
  if (tp !== 'barang' && tp !== 'aset' && tp !== 'cicilan') F.lines = F.lines.slice(0, 1);
  const canPph = F.jenis === 'Pendapatan Lain' || F.jenis === 'Penjualan Aset';
  if (canPph) F.pph = F.pph || { jenis: '', tarif: 0 }; else F.pph = null;
  if (tp === 'pindah' && (!F.rekTujuan || F.rekTujuan === F.rek)) F.rekTujuan = (rekOpts(c).find(([k]) => k !== F.rek) || ['1101-01'])[0];
  const isRetJ = F.jenis === 'Retur Penjualan', isRet = tp === 'barang';
  const refOpts = isRet ? [['', '— pilih nota —'], ...c.trx.filter(t => t.status === 'disetujui' && t.jenis === (isRetJ ? 'Penjualan' : 'Pembelian Barang') && (!F.lawan || t.lawan === F.lawan)).map(t => [t.no, `${t.no} · ${t.lawan}`])] : [];
  const disp = asetDisposals(c);
  const asetOpts = tp === 'jualAset' ? [['', '— aset dari saldo awal / manual —'], ...asetList(c).map(a => {
    const prior = disp[a.id] ? sum(disp[a.id].list.filter(x => x.id !== F.id), x => x.qty) : 0;
    const rem = a.qty - prior;
    return rem > 0 ? [a.id, `${a.nama} (${rem}/${a.qty} unit · ${fd(a.tgl)} · ${Rp(a.harga)})`] : null;
  }).filter(Boolean)] : [];
  let body = `<div class="form">${fld('Tanggal *', inp('tgl', F.tgl, { type: 'date' }), 2)}${fld('No bukti *', inp('no', F.no, { ph: 'RJ-01' }), 2)}`;
  if (tp !== 'pindah' && tp !== 'stokAdj') body += fld('Lawan transaksi', sel('lawan', lawanOpts(c), F.lawan, { rr: 1 }), 2);
  if (isRet) body += fld('Nota dirujuk *', sel('ref', refOpts, F.ref, { rr: 1 }), 3);
  if (tp === 'pindah') body += fld('Dari rekening *', sel('rek', rekOpts(c), F.rek, { rr: 1 })) + fld('Ke rekening *', sel('rekTujuan', rekOpts(c), F.rekTujuan)) + fld('Jumlah *', inp('bayar', F.bayar, { type: 'number' }));
  else if (tp === 'stokAdj') body += fld('Arah penyesuaian *', sel('lines.0.arah', [['kurang', 'Pengurangan (rusak/hilang)'], ['tambah', 'Penambahan (koreksi lebih)']], F.lines[0].arah || 'kurang')) + fld('Barang *', sel('lines.0.barang', barangOpts(c, b => b.tipe !== 'B'), F.lines[0].barang)) + fld('Qty *', inp('lines.0.qty', F.lines[0].qty, { type: 'number' }));
  else if (tp === 'jualAset') body += fld('Aset yang dijual', sel('asetId', asetOpts, F.asetId || '', { rr: 1 }), 3) + fld('Qty unit dijual', inp('lines.0.qty', F.lines[0].qty || 1, { type: 'number' }), 3) + fld('Harga jual / unit (sebelum PPN) *', inp('lines.0.harga', F.lines[0].harga, { type: 'number' }), 4) + fld('PPN (Pasal 16D)', sel('ppn', Object.entries(PPN_MODES), F.ppn), 4);
  else if (tp === 'jumlah') body += fld('Kategori', sel('lines.0.kat', cats.map(x => [x.kat, x.kat]), F.lines[0].kat)) + fld('Jumlah *', inp('lines.0.harga', F.lines[0].harga, { type: 'number' }), 4);
  else if (tp === 'cicilan') body += fld('Pokok (' + esc(F.lines[0].kat) + ')', inp('lines.0.harga', F.lines[0].harga, { type: 'number' }), 4) + fld('Jenis pinjaman', sel('lines.0.kat', cats.filter(x => /Pokok/.test(x.kat)).map(x => [x.kat, x.kat]), F.lines[0].kat)) + fld('Bunga', inp('lines.1.harga', F.lines[1].harga, { type: 'number' }), 4);
  else body += fld(tp === 'aset' ? 'Kelompok harta' : 'Kategori', sel('lines.0.kat', cats.map(x => [x.kat, x.kat]), F.lines[0].kat)) + fld(tp === 'aset' ? 'Nama aset' : 'Barang', `<input data-k="lines.0.barang" value="${esc(F.lines[0].barang)}" list="dl-barang">`, 4) + fld('Qty', inp('lines.0.qty', F.lines[0].qty, { type: 'number' }), 4) + fld('Harga satuan', inp('lines.0.harga', F.lines[0].harga, { type: 'number' }), 4) + fld('PPN', sel('ppn', Object.entries(PPN_MODES), F.ppn), 4) + (tp === 'aset' ? fld('Nilai residu (opsional)', inp('lines.0.residu', F.lines[0].residu ?? '', { type: 'number', ph: '0' })) + fld('Masa manfaat (th, opsional)', inp('lines.0.tahun', F.lines[0].tahun ?? '', { type: 'number', ph: 'otomatis' })) + (c.sektor === 'manufaktur' ? fld('Lokasi aset', sel('lines.0.lokasi', ['Kantor', 'Pabrik'], F.lines[0].lokasi || 'Kantor')) : '') : '');
  if (canPph) body += fld('Dipotong PPh', sel('pph.jenis', [['', 'Tidak dipotong'], ['PPh 23', 'PPh 23'], ['PPh 4(2)', 'PPh 4(2)'], ['PPh 22', 'PPh 22']], F.pph.jenis, { rr: 1 })) + fld('Tarif PPh', inp('pph.tarif', F.pph.tarif, { type: 'number' }));
  if (tp !== 'pindah' && tp !== 'stokAdj') body += fld(isRet ? 'Dikembalikan tunai' : 'Diterima/dibayar sekarang', `<div class="row" style="flex-wrap:nowrap">${sel('carabayar', isRet ? [['kurangi', 'Tidak (kurangi piutang/utang)'], ['tunai', 'Ya, lewat rekening']] : [['tunai', 'Ya, lewat rekening'], ['kurangi', 'Belum (jadi utang/piutang lain)']], F.carabayar, { rr: 1 })}${F.carabayar === 'tunai' ? sel('rek', rekOpts(c), F.rek) : ''}</div>`, 5);
  body += fld('Keterangan', inp('memo', F.memo)) + '</div>';
  return ph('Transaksi lain', 'Retur, uang muka, aset, modal, pinjaman: pilih jenis transaksi, formulir menyesuaikan.', btn('Batal', 'formCancel') + btn('Reset', 'formReset') + btn('Simpan draft', 'saveTrx', 'draft') + btn(S.coreRequired ? 'Simpan & ajukan' : role().approve ? 'Simpan & setujui' : 'Ajukan', 'saveTrx', 'ajukan', 'p'))
  + caraBar('lain')
  + `<datalist id="dl-barang">${(c.barang || []).map(b => `<option value="${esc(b.nama)}">`).join('')}</datalist>`
  + `<div class="card"><div class="chips">${Object.keys(LAIN).map(j => `<button type="button" class="chip${j === F.jenis ? ' on' : ''}" data-act="lainJenis" data-arg="${esc(j)}">${esc(j)}</button>`).join('')}</div></div>`
  + `<div class="g21 gap"><div class="card"><h3>${esc(F.jenis)}</h3>${body}</div><div id="calc" style="align-self:start">${this.calc()}</div></div>`
  + howto(['Pilih <b>jenis</b> transaksi.', 'Isi <b>tanggal</b>, <b>nomor bukti</b> dan lawan transaksi.', 'Untuk retur pilih <b>nota dirujuk</b> agar umur piutang/utang tetap per nota.', 'Isi barang/aset (qty × harga) atau jumlah, dan PPN/PPh bila ada.', 'Isi jumlah yang dibayar/diterima sekarang; kosong = mengurangi piutang/utang.', 'Ajukan.'], ['Form Transaksi Lain', 'Input', 'Daftar Aset Tetap']);
}, calc() {
  const c = co(), F = S.form; if (!F) return '';
  const tp = LAIN[F.jenis];
  if (F.pph) {
    if (F.pph.jenis && F.pph._set !== F.pph.jenis) { F.pph.tarif = PPH_JENIS[F.pph.jenis].t; F.pph._set = F.pph.jenis; }
    if (!F.pph.jenis) { F.pph.tarif = 0; F.pph._set = ''; }
  }
  if (tp === 'barang' && F.ref && F._refFor !== F.ref) { const o = c.trx.find(t => t.no === F.ref && t.jenis === (F.jenis === 'Retur Penjualan' ? 'Penjualan' : 'Pembelian Barang')); if (o) { F.ppn = o.ppn; if (!F.lawan) F.lawan = o.lawan; if (!F.lines[0].barang && o.lines[0]) { F.lines[0].barang = o.lines[0].barang; F.lines[0].harga = o.lines[0].harga; } } F._refFor = F.ref; }
  let asetInfo = '';
  let asetObj = null, asetDq = 1;
  if (tp === 'jualAset') {
    asetObj = F.asetId ? asetList(c).find(x => x.id === F.asetId) : null;
    if (asetObj) { asetDq = Math.max(1, +F.lines[0].qty || 1); F.lines[0].qty = asetDq; F.lines[0].barang = asetObj.nama; }
    else F.lines[0].qty = 1;
  }
  if (tp === 'stokAdj') { F.ppn = 'NONE'; F.lines[0].arah = F.lines[0].arah || 'kurang'; return card('Ringkasan', `<p class="small">Penyesuaian persediaan <b>${esc(F.lines[0].barang || '–')}</b> (${F.lines[0].arah === 'tambah' ? '+' : '−'}${fmt(F.lines[0].qty)}) memperbarui kartu stok dan dijurnal ke <b>5399-04</b> melalui JP-04 akhir periode.</p>`); }
  if (tp === 'jumlah' || tp === 'cicilan') { F.ppn = 'NONE'; F.lines.forEach(l => l.qty = 1); }
  const { tot } = calcTrx(c, { ...F, bayar: 0 });
  if (asetObj) {
    const costOut = R(asetObj.harga * asetDq / asetObj.qty);
    const ak = akumAsetSampai(asetObj, F.tgl, asetDq), nb = costOut - ak, gain = tot.net - nb;
    asetInfo = `<div class="note small">Perolehan (${asetDq}/${asetObj.qty} unit) ${Rp(costOut)} · Akum. penyusutan s.d. jual ${Rp(ak)} · Nilai buku ${Rp(nb)} · ${gain >= 0 ? 'Laba' : 'Rugi'} pelepasan <b>${Rp(Math.abs(gain))}</b></div>`;
  }
  if (tp !== 'pindah') F.bayar = F.carabayar === 'tunai' ? tot.total : 0;
  const J = journalOf(c, F);
  return card('Ringkasan', `<div class="rows">${tp === 'pindah' ? `<div><span><b>Dipindah</b></span><b style="font-size:19px">${Rp(F.bayar)}</b></div>` : `<div><span>${tp === 'barang' || tp === 'aset' || tp === 'jualAset' ? 'DPP' : 'Jumlah'}</span><b>${fmt(tot.net)}</b></div><div><span>PPN</span><b>${fmt(tot.ppn)}</b></div>${tot.pph ? `<div><span>${esc(F.pph.jenis)} dipotong</span><b>(${fmt(tot.pph)})</b></div>` : ''}<div><span><b>Total</b></span><b style="font-size:19px">${Rp(tot.total)}</b></div>`}</div>${asetInfo}<h3 class="mt">Jurnal otomatis ${Bd('pratinjau', 'mute')}</h3>${jtab(c, J)}<div class="note small">Retur dan pemakaian DP wajib merujuk nota asal supaya umur piutang/utang tetap per nota.</div>`);
} });

/* ===== PRODUKSI (manufaktur) ===== */
route('produksi', { title: 'Produksi & HPP', render() {
  const c = co(); if (c.sektor !== 'manufaktur') return ph('Produksi & HPP', 'Menu ini khusus sektor manufaktur.');
  const F = form('produksi:' + (S.params.edit || 'new'), () => ({ jenis: 'Produksi', tgl: defDate(), no: '', lines: [{ arah: 'pakai', barang: '', qty: 0 }, { arah: 'hasil', barang: '', qty: 0 }] }));
  const r = computeYear(c, S.year), h = r.hp || {};
  const rows = F.lines.map((l, i) => `<tr><td>${`<select data-k="lines.${i}.arah" data-rr="1">${opts([['pakai', 'Pemakaian bahan'], ['hasil', 'Hasil produksi']], l.arah)}</select>`}</td><td><select data-k="lines.${i}.barang">${opts(barangOpts(c, b => b.tipe !== 'B' && (l.arah === 'hasil' ? b.kelas === 'jadi' : b.kelas !== 'jadi')), l.barang)}</select></td><td><input type="number" inputmode="decimal" data-k="lines.${i}.qty" value="${esc(l.qty)}"></td><td><button class="btn s d" data-act="delLine" data-arg="${i}">×</button></td></tr>`).join('');
  const hpRows = [['5021', 'Persediaan awal bahan baku', h.bbAwal], ['5022', 'Pembelian bahan baku', h.beli], ['5029', 'Dikurangi: retur & potongan pembelian', h.retur], ['5030', 'Jumlah pembelian bersih', h.bersih, 1], ['5031', 'Bahan baku tersedia untuk dipakai', h.tersedia, 1], ['5032', 'Dikurangi: persediaan akhir bahan baku', h.bbAkhir], ['5040', 'Jumlah biaya bahan baku', h.bb, 1], ['5050', 'Biaya tenaga kerja langsung', h.tkl], ['5051', 'Tenaga kerja tidak langsung', h.tktl], ['5052', 'Pemeliharaan & perbaikan mesin', h.mesin], ['5058', 'Penyusutan pabrik', h.susut], ['5059', 'Utilitas pabrik', h.util], ['5069', 'Biaya pabrikasi lainnya (incl. bahan penolong terpakai)', h.lain], ['5070', 'Jumlah biaya pabrikasi', h.ovh, 1], ['5080', 'Jumlah biaya produksi', h.produksi, 1], ['5090', 'Persediaan awal barang dalam proses', h.wipAwal], ['5099', 'Dikurangi: persediaan akhir barang dalam proses', h.wipAkhir], ['5100', 'HARGA POKOK PRODUKSI', h.hpprod, 1]];
  const jadi = r.stock.filter(s => s.kelas === 'jadi');
  return ph('Produksi & HPP', 'Form produksi mencatat qty saja (tanpa jurnal). HPP produksi dihitung periodik dari neraca saldo dan stok opname.', btn('Batal', 'formCancel') + btn('Reset', 'formReset') + btn('Simpan draft', 'saveTrx', 'draft') + btn(S.coreRequired ? 'Simpan & ajukan' : role().approve ? 'Simpan & setujui' : 'Ajukan', 'saveTrx', 'ajukan', 'p'))
  + caraBar('produksi')
  + `<div class="g3 gap">${kpi('Biaya produksi', rps(h.produksi || 0), 'bahan + TKL + overhead', '#2563eb', 'fact')}${kpi('Harga pokok produksi', rps(h.hpprod || 0), 's.d. ' + S.year, '#16a34a', 'chart')}${kpi('Barang jadi dihasilkan', fmt(sum(jadi, s => s.hasil || 0)), jadi.length + ' item barang jadi', '#7c3aed', 'box')}</div>`
  + card('Form produksi', `<div class="form">${fld('Tanggal *', inp('tgl', F.tgl, { type: 'date' }), 1)}${fld('No bukti produksi', inp('no', F.no, { ph: 'PRD-2026-12-02' }), 1)}${fld('Catatan', inp('memo', F.memo))}</div><div class="mt">${tbl(['Jenis', 'Barang', 'Qty', ''], [rows], 'stack lt')}</div><div class="mt">${btn('+ baris', 'addProdLine', null, 's')}</div>`)
  + `<div class="g2">${card('Harga pokok produksi ' + S.year + ' (Lampiran 1B)', tbl(['Kode', 'Uraian', '#Nilai'], hpRows.map(x => `<tr class="${x[3] ? 'sub' : ''}"><td>${x[0]}</td><td>${x[1]}</td>${tdn(x[2])}</tr>`)))}
  ${card('Alokasi ke barang jadi (qty × biaya standar)', jadi.length ? tbl(['Barang jadi', '#Qty hasil', '#Biaya std', '#Alokasi', '#Harga/unit', '#Selisih/unit'], jadi.map(s => `<tr><td>${esc(s.nama)}</td>${tdn(s.hasil)}${tdn(s.std)}${tdn(s.alokasi)}<td class="n">${fmt(s.avg)}</td><td class="n">${s.std && s.hasil ? fmt(s.avg - s.std) : '–'}</td></tr>`).concat([`<tr class="tot"><td>Jumlah</td><td></td><td></td>${tdn(h.teralokasi)}<td></td><td></td></tr>`])) + `<div class="note small">Biaya standar hanya dipakai sebagai bobot pembagi (Master Barang). Nilai barang jadi akhir = qty akhir × rata-rata (nilai awal + alokasi) ÷ (qty awal + hasil). Selisih/unit menunjukkan deviasi biaya produksi aktual terhadap standar.</div>` : '<div class="empty-state">Belum ada data persediaan barang jadi untuk alokasi HPP produksi.</div>')}</div>`
  + card('Riwayat produksi', tbl(['Tanggal', 'No', 'Pemakaian', 'Hasil', ''], c.trx.filter(t => t.jenis === 'Produksi' && yOf(t.tgl) === S.year).map(t => `<tr><td>${fd(t.tgl)}</td><td>${esc(t.no)}</td><td class="small">${t.lines.filter(l => l.arah === 'pakai').map(l => esc(l.barang) + ' ' + fmt(l.qty)).join(', ')}</td><td class="small">${t.lines.filter(l => l.arah === 'hasil').map(l => esc(l.barang) + ' ' + fmt(l.qty)).join(', ')}</td><td>${btn('Ubah', 'editTrx', t.id, 's')}</td></tr>`), '', 'Belum ada transaksi produksi.'));
} });
