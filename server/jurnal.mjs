/* Pemeriksaan jurnal di server sebelum buku disimpan. Jurnalnya dihitung ulang dari transaksi oleh mesin yang sama persis dengan
   yang dipakai layar (server/mesin.js, dibuat dari web/app.js; tarif dari tax.js), jadi total yang dikirim browser tidak dipercaya. */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { stable } from '../src/core/web-book.mjs';

const KINDS = new Set(['Penjualan', 'Pembelian', 'Biaya', 'Terima', 'Bayar', 'Lain']);
const MAX = 1e15;
/* berkas yang sama dengan yang dimuat browser, di ruang terpisah tanpa document, penyimpanan, atau jaringan */
const SOURCES = [
  new URL('../tax.js', import.meta.url), new URL('../web/pajak-inti.js', import.meta.url), new URL('../web/pph-badan.js', import.meta.url),
  new URL('../web/cocok-coretax.js', import.meta.url), new URL('../web/tahun-buku.js', import.meta.url), new URL('./mesin.js', import.meta.url)
];
let engine = null;
function mesin() {
  if (engine) return engine;
  const room = vm.createContext({});
  vm.runInContext('globalThis.window = globalThis;', room);
  for (const file of SOURCES) vm.runInContext(readFileSync(file, 'utf8'), room, { filename: file.pathname.split('/').pop() });
  return (engine = vm.runInContext('buatMesin()', room));
}

/* wadah kosong yang selalu dibuat layar saat buku dibuka */
const EMPTY = { mitra: [], barang: [], sa: {}, saInv: [], aset: [], spt: [], docs: [], drafts: [], pegawai: [], setup: {} };
function compute(book, year, read) {
  const full = { ...EMPTY, ...book };
  for (const key of Object.keys(EMPTY)) full[key] ??= EMPTY[key];
  let result;
  try { mesin().hitung(full, year, view => { result = read(view); }); } catch (error) {
    if (error && error.code === 'JOURNAL_INVALID') throw error;
    throw Object.assign(new TypeError('Isi buku tidak bisa dihitung menjadi jurnal. Tidak ada yang disimpan.'), { code: 'JOURNAL_INVALID', cause: error });
  }
  return result;
}

const label = doc => `${doc.jenis === 'Lain' ? doc.sub || 'Jurnal' : doc.jenis} ${doc.no || doc.vch || `ID ${doc.id}`} (${String(doc.tgl).split('-').reverse().join('/')})`.slice(0, 120);
const reject = (doc, reason) => { throw Object.assign(new TypeError(`${label(doc)}: ${reason}`), { code: 'JOURNAL_INVALID' }); };
const realDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const isEmpty = value => value === undefined || value === null || value === '';
const amount = (doc, value, name, min = 0, max = MAX) => {
  if (isEmpty(value)) return;
  const number = typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN;
  if (!Number.isFinite(number) || number < min || number > max) reject(doc, `${name} tidak valid.`);
};
const list = (doc, value, name) => {
  if (isEmpty(value)) return [];
  if (!Array.isArray(value) || value.some(item => !item || typeof item !== 'object')) reject(doc, `${name} tidak valid.`);
  return value;
};

/* bentuk dan nilai isian, sebelum jurnalnya dihitung */
function checkInput(doc, draft = false) {
  if (!(Number.isSafeInteger(doc.id) && doc.id > 0) && !(typeof doc.id === 'string' && doc.id)) reject(doc, 'ID transaksi tidak valid.');
  if (doc.auto) reject(doc, 'jurnal otomatis dibuat sistem, tidak bisa dikirim.');
  if (!KINDS.has(doc.jenis)) reject(doc, 'jenis transaksi tidak dikenal.');
  if (!realDate(doc.tgl)) reject(doc, 'tanggal tidak valid.');
  for (const line of list(doc, doc.lines, 'baris barang')) {
    amount(doc, line.qty, 'jumlah barang');
    amount(doc, line.harga, 'harga');
    amount(doc, line.disc, 'diskon', 0, 100);
  }
  for (const line of list(doc, doc.jl, 'baris jurnal')) {
    if (!Array.isArray(line) || typeof line[0] !== 'string') reject(doc, 'baris jurnal tidak valid.');
    amount(doc, line[1], 'nilai debit');
    amount(doc, line[2], 'nilai kredit');
  }
  amount(doc, doc.pphT, 'tarif PPh', 0, 1);
  amount(doc, doc.kurs, 'kurs');
  if (doc.jenis === 'Terima' || doc.jenis === 'Bayar') {
    amount(doc, doc.total, 'jumlah');
    amount(doc, doc.pphPel, 'PPh yang dipotong pelanggan');
    amount(doc, doc.selisih, 'selisih bayar', -MAX);
  } else if (!draft && doc.jenis !== 'Lain') {
    if (!(doc.lines || []).length) reject(doc, 'transaksi belum punya baris.');
    if (!/^(Kas|Bank|Kredit|1101-\d\d)$/.test(doc.cara || '')) reject(doc, 'cara bayar belum dipilih.');
  }
}

/* `J`: jurnal hasil mesin untuk transaksi ini */
function checkJournal(doc, custom) {
  const lines = doc.J || [];
  let debit = 0, credit = 0;
  for (const line of lines) {
    if (![line.d, line.k].every(value => Number.isFinite(Number(value)) && Number(value) >= 0)) return 'jurnalnya memuat nilai negatif atau tidak valid.';
    if (!mesin().kenal(line.a) && !Object.hasOwn(custom, line.a)) return `akun ${String(line.a).slice(0, 20)} tidak ada di daftar akun perusahaan ini.`;
    debit += Number(line.d); credit += Number(line.k);
  }
  if (lines.length < 2 || !(debit > 0)) return 'jurnalnya kosong atau nilainya nol.';
  if (Math.abs(debit - credit) >= 1) return `jurnal tidak seimbang: debit Rp ${Math.round(debit).toLocaleString('id-ID')}, kredit Rp ${Math.round(credit).toLocaleString('id-ID')}.`;
  return '';
}

/* pelunasan harus menunjuk nota yang ada dan tidak boleh melebihi sisanya */
function checkPayment(pay, docs, book) {
  const target = pay.jenis === 'Terima' ? 'Penjualan' : 'Pembelian';
  const bills = docs.filter(doc => doc.cara === 'Kredit' && doc.no === pay.ref && (doc.jenis === 'Penjualan') === (target === 'Penjualan'));
  if (!bills.length) {
    const opening = pay.ref === 'Saldo awal' || (book.saInv || []).some(item => item.no === pay.ref);
    return opening ? '' : 'nota yang dilunasi tidak ditemukan di perusahaan ini.';
  }
  const total = bills.reduce((sum, doc) => sum + doc.total, 0);
  const paid = docs.filter(doc => doc.jenis === pay.jenis && doc.ref === pay.ref).reduce((sum, doc) => sum + doc.total, 0);
  return paid - total > 1 ? `pelunasan nota ${pay.ref} melebihi tagihannya. Mungkin sudah pernah dicatat.` : '';
}

const POSTING_KEYS = ['docs', 'sa', 'saInv', 'barang', 'aset', 'setup', 'ext', 'tahunBuku'];
const content = doc => { const { id, by, src, lamp, ...rest } = doc; return stable(rest); };

/* Menolak perubahan buku yang menghasilkan jurnal tidak sah. Transaksi lama yang tidak disentuh dan memang sudah bermasalah
   sejak sebelumnya tidak menghalangi penyimpanan; transaksi yang baru menjadi rusak karena perubahan ini tetap ditolak. */
export function assertJournals(previous, next, today) {
  const old = previous || {};
  if (POSTING_KEYS.concat('drafts').every(key => stable(old[key]) === stable(next[key]))) return;
  const before = new Map([...(old.drafts || []), ...(old.docs || [])].map(doc => [doc.id, stable(doc)]));
  const posted = new Map((old.docs || []).map(doc => [doc.id, stable(doc)]));
  for (const draft of next.drafts || []) if (before.get(draft.id) !== stable(draft)) checkInput(draft, true); /* draf boleh belum lengkap */

  const first = mesin().awal(next), last = Number(today.slice(0, 4));
  const start = (next.setup || {}).saTgl || '';
  const touched = new Map((next.docs || []).filter(doc => posted.get(doc.id) !== stable(doc)).map(doc => [doc.id, doc]));
  const copies = new Map();
  for (const doc of next.docs || []) copies.set(doc.no ? content(doc) : `#${doc.id}`, (copies.get(content(doc)) || 0) + 1);
  for (const doc of touched.values()) {
    checkInput(doc);
    const year = Number(doc.tgl.slice(0, 4));
    if (year < first || (realDate(start) && doc.tgl <= start)) reject(doc, 'tanggalnya sudah tercakup di saldo awal.');
    if (year > last) reject(doc, 'tanggalnya melewati tahun buku berjalan.');
    if (doc.no && copies.get(content(doc)) > 1) reject(doc, 'transaksi yang sama persis sudah tercatat.');
  }

  const opening = Object.entries(next.sa || {});
  if (stable(old.sa) !== stable(next.sa)) for (const [code, value] of opening) amount({ jenis: 'Saldo awal', no: code, tgl: start }, value, 'nilai', -MAX);
  if ((next.setup || {}).saKunci && !(old.setup || {}).saKunci) {
    const total = opening.reduce((sum, [, value]) => sum + (Number(value) || 0), 0);
    if (Math.abs(total) >= 1) throw Object.assign(new TypeError('Saldo awal belum seimbang, jadi belum bisa dikunci.'), { code: 'JOURNAL_INVALID' });
  }

  const custom = (next.ext || {}).coa || {};
  const others = POSTING_KEYS.filter(key => key !== 'docs').some(key => stable(old[key]) !== stable(next[key]));
  const yearOf = doc => Number(String(doc.tgl).slice(0, 4));
  const removed = (old.docs || []).filter(doc => !(next.docs || []).some(item => item.id === doc.id));
  const from = others ? first : Math.min(...[...touched.values(), ...removed].map(yearOf), ...[...touched.keys()].map(id => (old.docs || []).find(doc => doc.id === id)).filter(Boolean).map(yearOf), Infinity);
  const years = [...new Set((next.docs || []).map(yearOf))].filter(year => year >= Math.max(first, from) && year <= last).sort();
  /* jurnal buatan mesin sendiri (kompensasi PPN, jurnal balik) tidak ada di buku, jadi tidak diperiksa di sini */
  const problems = (book, year, only = new Set((book.docs || []).map(doc => doc.id))) => compute(book, year, view => view.docs.filter(doc => only.has(doc.id)).map(doc => ({
    doc, reason: checkJournal(doc, custom) || (touched.has(doc.id) && /^(Terima|Bayar)$/.test(doc.jenis) ? checkPayment(doc, view.docs, view.S) : '')
  })).filter(item => item.reason));
  for (const year of years) {
    const found = problems(next, year);
    const hit = found.find(item => touched.has(item.doc.id));
    if (hit) reject(hit.doc, hit.reason);
    if (!found.length) continue;
    const known = new Set(previous ? problems(old, year, new Set(found.map(item => item.doc.id))).map(item => item.doc.id) : []);
    const broken = found.find(item => !known.has(item.doc.id));
    if (broken) reject(broken.doc, broken.reason);
  }
}

/* dipakai tes: hasil mesin untuk satu tahun buku */
export const journalsOf = (book, year) => compute(book, year, view => view.docs.map(doc => ({ id: doc.id, auto: !!doc.auto, tgl: doc.tgl, vch: doc.vch, J: doc.J.map(line => [line.a, line.d, line.k]) })));
export const sampleBook = () => mesin().contoh();
