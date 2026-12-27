/* Buku tampilan web (index.html): satu dokumen per perusahaan di store `entities`.
   Hak akses diperiksa dari selisih isi lama dan baru, jadi tidak bergantung pada tombol di layar. */
import { STORES } from './database.mjs';
import { BUSINESS_FORMS } from './company.mjs';

export const WEB_BOOK_TYPE = 'web-book';
export const DEMO_COMPANY_ID = 'contoh';
export const DEMO_COMPANY_NAME = 'Toko Sinar Jaya';
const DEMO_YEAR = 2026;
const firstYear = setup => (/^\d{4}-12-31$/.test(setup.saTgl || '') ? Number(setup.saTgl.slice(0, 4)) + 1 : Number(String(setup.saTgl || '').slice(0, 4)) || DEMO_YEAR);
export const webBookId = companyId => `${WEB_BOOK_TYPE}:${companyId}`;

const KEY_PERMISSIONS = Object.freeze({
  sa: 'opening-balance:update', saInv: 'opening-balance:update', saRinci: 'opening-balance:update', saKlien: 'opening-balance:update',
  mitra: 'master:manage', barang: 'master:manage', pegawai: 'master:manage', ext: 'master:manage', coaKlien: 'master:manage', jenisTrx: 'transaction-type:manage', caraInput: 'input-method:manage',
  aset: 'fixed-asset:manage', opname: 'inventory:manage',
  rekon: 'bank:manage', rkRules: 'bank:manage', kursAkhir: 'bank:manage',
  spt: 'tax:update', sptAlur: 'tax:update', fiskal: 'tax:update', cocok: 'tax:update', eqNote: 'tax:update',
  sp2dk: 'tax:update', uploads: 'tax:update', g21: 'tax:update', sewa: 'tax:update', petaPajak: 'tax:update', pajakTrx: 'tax:update', kwExtra: 'tax:update', bupot: 'tax:update',
  tutup: 'period:lock', ulang: 'transaction:create', bukti: 'transaction:update',
  revCfg: 'company:update', user: 'company:update', kons: 'company:update'
});
const OPENING_SETUP = new Set(['saTgl', 'saLR', 'saPajak']);
/* data yang berlaku setahun; untuk tahun kedua dan seterusnya disimpan di book.tahunBuku[tahun] (lihat web/tahun-buku.js) */
const YEAR_FIELDS = new Set(['opname', 'spt', 'sptAlur', 'tutup', 'rekon', 'fiskal', 'cocok', 'eqNote', 'kursAkhir', 'uploads', 'glImp', 'ulang', 'setup']);
const YEAR_SETUP_FIELDS = new Set(['saSpt', 'pph25', 'skema']);
const TAX_DOC_FIELDS = new Set(['nfp', 'fp', 'nbp', 'ntpn']);
/* parameter pajak yang perubahannya dicatat core, di luar buku yang bisa ditulis layar */
const TAX_SETUP = Object.freeze(['npwp', 'pkp', 'pkpTgl', 'klu', 'skema', 'wpTgl', 'umumSejak', 'pph25', 'bentuk', 'jenisUsaha', 'ambangPajak']);

/* bentuk baku: isian kosong dianggap sama dengan tidak ada (layar suka membuat wadah kosong) */
export function stable(value) {
  if (value === undefined || value === null || value === '' || value === 0) return '';
  if (Array.isArray(value)) return value.length ? `[${value.map(item => stable(item) || '0').join(',')}]` : '';
  if (typeof value === 'object') {
    const parts = Object.keys(value).sort().map(key => [key, stable(value[key])]).filter(([, text]) => text);
    return parts.length ? `{${parts.map(([key, text]) => `${JSON.stringify(key)}:${text}`).join(',')}}` : '';
  }
  return JSON.stringify(value);
}
const same = (left, right) => stable(left) === stable(right);
const byId = list => new Map((list || []).map(item => [item.id, item]));
const changedKeys = (left = {}, right = {}) =>
  [...new Set([...Object.keys(left || {}), ...Object.keys(right || {})])].filter(key => !same((left || {})[key], (right || {})[key]));

function transactionPermissions(previous, next, need) {
  const oldDocs = byId(previous.docs), newDocs = byId(next.docs);
  const oldDrafts = byId(previous.drafts), newDrafts = byId(next.drafts);
  for (const [id, doc] of newDocs) {
    const old = oldDocs.get(id);
    if (doc.jt === '?' && (!old || old.jt !== '?')) throw new TypeError('Jenis transaksi belum ditentukan. Pilih jenisnya dulu, baru setujui.');
    if (!old) need('transaction:approve', 'transaction:post');
    else if (!same(old, doc)) {
      if (changedKeys(old, doc).every(key => TAX_DOC_FIELDS.has(key))) need('tax:update');
      else need('transaction:update', 'transaction:approve', 'transaction:post');
    }
  }
  for (const id of oldDocs.keys()) {
    if (newDocs.has(id)) continue;
    if (newDrafts.has(id)) need('transaction:update', 'transaction:submit');
    else need('transaction:delete', 'transaction:reject');
  }
  for (const [id, draft] of newDrafts) {
    const old = oldDrafts.get(id);
    if (!old && !oldDocs.has(id)) need('transaction:create', 'transaction:submit');
    else if (old && !same(old, draft)) need('transaction:update');
  }
  for (const id of oldDrafts.keys()) {
    if (!newDrafts.has(id) && !newDocs.has(id)) need('transaction:delete');
  }
}

/* Transaksi di periode terkunci tidak boleh berubah lewat jalan mana pun. Nomor faktur, bupot, dan NTPN
   tetap boleh dilengkapi karena terbitnya memang sesudah bulan ditutup. */
function assertPeriodOpen(previous, next) {
  const locks = [String((previous.setup || {}).kunci || ''), String((next.setup || {}).kunci || '')].sort();
  const lock = locks[0];
  if (!lock) return;
  const closed = doc => !!doc && !!doc.tgl && doc.tgl <= lock;
  const before = byId(previous.docs), after = byId(next.docs);
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(id), doc = after.get(id);
    if (!closed(old) && !closed(doc)) continue;
    if (old && doc && changedKeys(old, doc).every(key => TAX_DOC_FIELDS.has(key))) continue;
    throw new TypeError(`Periode s.d. ${lock.split('-').reverse().join('/')} sudah dikunci. Buka kunci dulu, atau catat Jurnal koreksi di bulan berjalan.`);
  }
}

/* Bukti potong yang dibuat perusahaan. Status hanya boleh maju lewat urutannya, riwayat tidak boleh dihapus,
   dan satu nomor tidak boleh dipakai dua bukti potong. */
const SLIP_STATUS = new Set(['draft', 'siap', 'terbit', 'batal']);
const slipNumber = value => String(value || '').toUpperCase().replace(/\s/g, '');
const withholds = doc => (doc.jenis === 'Biaya' && !!doc.pphJ) ||
  (doc.jenis === 'Lain' && (doc.jl || []).some(line => /^2191-0[4-8]$/.test(line[0]) && Number(line[2]) > 0));
function slipOwners(book) {
  const owners = [];
  for (const doc of book.docs || []) {
    if (withholds(doc) && slipNumber(doc.nbp)) owners.push({ key: String(doc.id), docId: String(doc.id), no: slipNumber(doc.nbp), doc });
  }
  const docs = new Map((book.docs || []).map(doc => [String(doc.id), doc]));
  for (const [key, slip] of Object.entries(book.bupot || {})) {
    const docId = key.split('|')[0];
    if (slip && slip.st === 'terbit') owners.push({ key, docId, no: slipNumber(slip.no), doc: docs.get(docId) });
  }
  return owners;
}
/* satu bukti potong PPh 21 bulanan boleh mencakup beberapa pembayaran pegawai yang sama di bulan yang sama */
function sharedPayroll(left, right) {
  const person = owner => owner.key.split('|')[2] || String((owner.doc || {}).mitra || '').trim().toLowerCase();
  const payroll = owner => owner.doc && (owner.key.includes('|PPh 21') || owner.doc.pphJ === 'PPh 21' || (owner.doc.jl || []).some(line => line[0] === '2191-04'));
  return !!(payroll(left) && payroll(right)) && left.doc.tgl.slice(0, 7) === right.doc.tgl.slice(0, 7) && person(left) === person(right);
}
function assertSlips(previous, next, today) {
  const before = (previous || {}).bupot || {}, after = next.bupot || {};
  const docs = new Map((next.docs || []).map(doc => [String(doc.id), doc]));
  const oldDocs = new Map(((previous || {}).docs || []).map(doc => [String(doc.id), doc]));
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const old = before[key] || {}, slip = after[key], doc = docs.get(key.split('|')[0]);
    if (!slip) {
      if (doc && (old.riwayat || []).length) throw new TypeError('Riwayat bukti potong tidak boleh dihapus.');
      continue;
    }
    if (old.st === 'terbit' && slip.st === 'terbit' && !doc && oldDocs.has(key.split('|')[0])) {
      throw new TypeError(`Bukti potong ${old.no} dari transaksi ini sudah terbit. Batalkan bukti potongnya dulu.`);
    }
    if (same(old, slip)) continue;
    if (!SLIP_STATUS.has(slip.st) || !Array.isArray(slip.riwayat)) throw new TypeError('Status bukti potong tidak valid.');
    if (!doc) throw new TypeError('Bukti potong hanya bisa dibuat dari transaksi yang sudah disetujui.');
    const log = old.riwayat || [];
    if (slip.riwayat.length <= log.length || !log.every((entry, index) => same(entry, slip.riwayat[index]))) {
      throw new TypeError('Riwayat bukti potong tidak boleh diubah.');
    }
    if (slip.st === 'terbit') {
      const oldDoc = oldDocs.get(String(doc.id)) || {};
      const ready = old.st === 'siap' || (slipNumber(oldDoc.nbp) && slipNumber(oldDoc.nbp) === slipNumber(slip.no));
      if (!ready) throw new TypeError('Bukti potong harus ditandai siap sebelum nomornya dicatat.');
      if (slip.konfirmasi !== true || !/^[0-9A-Z]{6,}$/.test(slipNumber(slip.no))) throw new TypeError('Nomor bukti potong dari Coretax belum dikonfirmasi.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(slip.tgl || '') || slip.tgl < doc.tgl || slip.tgl > today) throw new TypeError('Tanggal bukti potong tidak valid.');
    }
    if (slip.st === 'batal' && old.st !== 'batal' && !String((slip.riwayat[slip.riwayat.length - 1] || {}).alasan || '').trim()) {
      throw new TypeError('Alasan pembatalan bukti potong belum diisi.');
    }
  }
  const known = new Set(slipOwners(previous || {}).map(owner => `${owner.key}#${owner.no}`));
  const owners = slipOwners(next);
  const cancelled = new Set(Object.values(after).flatMap(slip => (slip.riwayat || []).filter(entry => entry.ke === 'batal').map(entry => slipNumber(entry.no))));
  for (const owner of owners) {
    if (known.has(`${owner.key}#${owner.no}`)) continue;
    const other = owners.find(item => item !== owner && item.no === owner.no && !(item.docId === owner.docId && (item.key === item.docId || owner.key === owner.docId)) && !sharedPayroll(item, owner));
    if (other || cancelled.has(owner.no)) throw new TypeError(`Nomor bukti potong ${owner.no} sudah dipakai.`);
  }
}

/* SPT Masa: dilaporkan hanya bila ada nomor BPE, versi lama tidak hilang saat pembetulan, riwayat tidak boleh dihapus,
   dan nomor BPE, kode billing, serta NTPN tidak boleh dipakai dua kali. */
const RETURN_STATUS = new Set(['draft', 'siap', 'unggah', 'tolak', 'lapor']);
const official = value => String(value || '').trim().toUpperCase().replace(/\s+/g, ' ');
const isDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '');
const returnKey = entry => `${entry.jenis}|${entry.masa}`;
const yearParts = book => (book ? [[firstYear(book.setup || {}), book], ...Object.entries(book.tahunBuku || {}).map(([year, part]) => [Number(year), part || {}])] : []);
const monthEnd = (year, month) => new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
const versions = entry => [entry, ...(entry.lama || [])];
function assertReturns(previous, next, today) {
  const before = new Map(yearParts(previous));
  const receipts = new Map(), billings = new Map();
  const after = new Map(yearParts(next));
  for (const [year] of before) if (!after.has(year)) after.set(year, {});
  for (const [year, part] of after) {
    const old = before.get(year) || {};
    const oldEntries = new Map((old.spt || []).map(entry => [returnKey(entry), entry]));
    const seen = new Set();
    for (const entry of part.spt || []) {
      const key = returnKey(entry), prior = oldEntries.get(key);
      if (seen.has(key)) throw new TypeError(`${entry.jenis} untuk masa yang sama tercatat dua kali.`);
      seen.add(key);
      for (const version of versions(entry)) {
        const no = official(version.bpe);
        if (!no) continue;
        const known = prior && versions(prior).some(item => official(item.bpe) === no);
        if (receipts.has(no) && !(known && receipts.get(no).known)) throw new TypeError(`Nomor BPE ${no} sudah dipakai SPT lain.`);
        receipts.set(no, { known });
      }
      if (prior && same(prior, entry)) continue;
      if (official(entry.bpe).length < 6) throw new TypeError('SPT tidak bisa disebut dilaporkan tanpa nomor BPE.');
      const latest = entry.tglPb || entry.lapor;
      if (!isDate(entry.lapor) || !isDate(latest) || latest > today || (entry.masa > 0 && entry.lapor <= monthEnd(year, entry.masa))) throw new TypeError('Tanggal lapor SPT tidak valid.');
      if (!prior || official(prior.bpe) === '' || /^BPE-CONTOH-/.test(official(prior.bpe)) || entry.masa === 0) continue;
      const kept = (entry.lama || []).some(item => official(item.bpe) === official(prior.bpe) && same(item.nilai, prior.nilai));
      const restored = (prior.lama || []).some(item => official(item.bpe) === official(entry.bpe) && same(item.nilai, entry.nilai));
      if (!kept && !restored) throw new TypeError('SPT yang sudah dilaporkan hanya bisa diubah lewat pembetulan.');
    }
    const flow = part.sptAlur || {}, oldFlow = old.sptAlur || {};
    for (const key of new Set([...Object.keys(oldFlow), ...Object.keys(flow)])) {
      const was = oldFlow[key] || {}, now = flow[key], log = was.riwayat || [];
      if (!now) {
        if (log.length && (next.docs || []).length) throw new TypeError('Riwayat SPT tidak boleh dihapus.');
        continue;
      }
      const [jenis, masa] = key.split('|');
      for (const item of now.billing || []) {
        const owner = `${year}|${masa}`, code = `${item.kode}#${item.pajak}`;
        const taken = billings.get(item.kode);
        if (!/^\d{15}$/.test(item.kode || '') || !(item.nilai > 0)) throw new TypeError('Kode billing tidak valid.');
        if (taken && (taken.owner !== owner || taken.codes.has(code))) throw new TypeError(`Kode billing ${item.kode} sudah dicatat.`);
        if (taken) taken.codes.add(code); else billings.set(item.kode, { owner, codes: new Set([code]) });
      }
      if (same(was, now)) continue;
      if (!RETURN_STATUS.has(now.st) || !Array.isArray(now.riwayat)) throw new TypeError('Status SPT tidak valid.');
      if (now.riwayat.length <= log.length || !log.every((entry, index) => same(entry, now.riwayat[index]))) throw new TypeError('Riwayat SPT tidak boleh diubah.');
      const entry = (part.spt || []).find(item => returnKey(item) === `${jenis}|${masa}`);
      if (now.st === 'lapor' && !(entry && official(now.bpe) && official(entry.bpe) === official(now.bpe))) throw new TypeError('SPT tidak bisa disebut dilaporkan tanpa nomor BPE.');
      if (now.st === 'unggah' && was.st !== 'unggah' && was.st !== 'siap') throw new TypeError('SPT harus ditandai siap ekspor sebelum dicatat diunggah.');
      if (now.st === 'tolak' && was.st !== 'tolak' && was.st !== 'unggah') throw new TypeError('Hanya SPT yang sudah diunggah yang bisa ditolak.');
    }
  }
  /* satu NTPN boleh memuat beberapa jenis pajak, tetapi tanggal setornya satu */
  const known = new Map(((previous || {}).docs || []).map(doc => [doc.id, official(doc.ntpn)]));
  const paid = (next.docs || []).filter(doc => official(doc.ntpn));
  for (const doc of paid) {
    if (known.get(doc.id) === official(doc.ntpn)) continue;
    const clash = paid.find(other => other !== doc && official(other.ntpn) === official(doc.ntpn) &&
      (other.tgl !== doc.tgl || (other.pajak && other.pajak === doc.pajak && Number(other.masa) === Number(doc.masa))));
    if (clash) throw new TypeError(`NTPN ${official(doc.ntpn)} sudah dipakai setoran lain.`);
  }
}

/* Buku vs Coretax dan hasil scan nota (AI): selalu lewat kotak verifikasi walaupun persetujuan otomatis aktif,
   dan penjelasan selisih menyimpan nilai selisih serta riwayatnya. */
const RECONCILE_SOURCE = 'Buku vs Coretax';
const SCAN_SOURCE = 'Scan nota';
function assertReconciliation(previous, next) {
  const waiting = new Set([...((previous || {}).drafts || []), ...((previous || {}).docs || [])].map(doc => doc.id));
  for (const doc of next.docs || []) {
    if (doc.src === RECONCILE_SOURCE && !waiting.has(doc.id)) throw new TypeError('Koreksi dari Buku vs Coretax harus disetujui di Kotak verifikasi dulu.');
    if (doc.src === SCAN_SOURCE && !waiting.has(doc.id)) throw new TypeError('Hasil scan nota harus disetujui di Kotak verifikasi dulu.');
  }
  const limit = (next.setup || {}).ambangPajak;
  if (limit !== undefined && !(Number.isInteger(limit) && limit >= 1 && limit <= 1000000)) throw new TypeError('Batas selisih pajak tidak valid.');
  const before = new Map(yearParts(previous));
  const after = new Map(yearParts(next));
  for (const [year] of before) if (!after.has(year)) after.set(year, {});
  for (const [year, part] of after) {
    const prior = before.get(year) || {};
    assertExplanations((prior.cocok || {}).jelas, (part.cocok || {}).jelas, next, !previous);
    assertExplanations(prior.eqNote, part.eqNote, next, !previous);
  }
}
/* catatan lama berupa teks saja tetap terbaca, tetapi perubahannya harus lengkap dengan nilai selisih dan riwayat */
function assertExplanations(old = {}, now = {}, next, firstSave) {
  for (const key of new Set([...Object.keys(old), ...Object.keys(now)])) {
    const was = old[key], entry = now[key], log = (was || {}).riwayat || [];
    if (same(was, entry)) continue;
    if (entry && typeof entry !== 'object' && firstSave) continue;
    if (entry && typeof entry !== 'object') throw new TypeError('Penjelasan selisih belum lengkap.');
    if (!entry) {
      if (log.length && (next.docs || []).length) throw new TypeError('Riwayat penjelasan selisih tidak boleh dihapus.');
      continue;
    }
    const history = entry.riwayat;
    if (!Array.isArray(history) || history.length <= log.length || !log.every((item, index) => same(item, history[index]))) throw new TypeError('Riwayat penjelasan selisih tidak boleh diubah.');
    if (entry.teks && (String(entry.teks).trim().length < 10 || !Number.isFinite(entry.selisih))) throw new TypeError('Penjelasan selisih belum lengkap.');
  }
}

/* Surat SP2DK: urutan draft > disetujui > dikirim > selesai, isi yang sudah disetujui tidak bisa diubah diam-diam,
   nomor tidak boleh dobel, dan riwayat tidak boleh dihapus. Persetujuan butuh izin tersendiri (lihat requiredPermissions). */
const LETTER_STEPS = Object.freeze({ '': ['draft'], draft: ['draft', 'setuju', 'batal'], setuju: ['setuju', 'draft', 'kirim', 'batal'], kirim: ['kirim', 'selesai'], selesai: [], batal: [] });
const LETTER_BODY = ['no', 'tgl', 'cara', 'mulai', 'kpp', 'm1', 'm2', 'tahun', 'poin', 'pj'];
const letterNumber = value => String(value || '').toUpperCase().replace(/\s/g, '');
const approvesLetter = (previous, next) => {
  const before = byId((previous || {}).sp2dk);
  return (next.sp2dk || []).some(letter => letter.st === 'setuju' && (before.get(letter.id) || {}).st !== 'setuju');
};
function assertLetters(previous, next, today) {
  const before = byId((previous || {}).sp2dk), list = next.sp2dk || [], after = byId(list);
  if (!Array.isArray(list) || after.size !== list.length) throw new TypeError('Daftar surat SP2DK tidak valid.');
  for (const id of before.keys()) if (!after.has(id) && (next.docs || []).length) throw new TypeError('Surat SP2DK tidak boleh dihapus. Batalkan suratnya.');
  const numbers = new Set();
  for (const letter of list) {
    const old = before.get(letter.id), no = letterNumber(letter.no);
    if (letter.st !== 'batal') {
      if (numbers.has(no)) throw new TypeError(`Nomor SP2DK ${letter.no} sudah dicatat.`);
      numbers.add(no);
    }
    if (old && same(old, letter)) continue;
    const from = (old || {}).st || '', log = (old || {}).riwayat || [], history = letter.riwayat;
    if (!(LETTER_STEPS[from] || []).includes(letter.st)) throw new TypeError('Urutan tahap surat SP2DK tidak valid.');
    if (!Array.isArray(history) || history.length <= log.length || !log.every((entry, index) => same(entry, history[index]))) throw new TypeError('Riwayat surat SP2DK tidak boleh diubah.');
    if (no.length < 5 || !isDate(letter.tgl) || !isDate(letter.mulai) || letter.mulai < letter.tgl || letter.mulai > today) throw new TypeError('Nomor atau tanggal SP2DK tidak valid.');
    if (!Array.isArray(letter.poin) || byId(letter.poin).size !== letter.poin.length) throw new TypeError('Poin tanggapan SP2DK tidak valid.');
    const frozen = keys => { if (keys.some(key => !same((old || {})[key], letter[key]))) throw new TypeError('Isi surat SP2DK yang sudah disetujui tidak bisa diubah.'); };
    if (letter.st !== 'draft') frozen(from === 'draft' ? LETTER_BODY : [...LETTER_BODY, 'setuju']);
    if (from === 'kirim') frozen(['kirim', 'panjang']);
    if (old && old.panjang && !same(old.panjang, letter.panjang)) throw new TypeError('Perpanjangan SP2DK tidak bisa diubah.');
    if (letter.panjang && !same((old || {}).panjang, letter.panjang)) {
      const limit = new Date(Date.parse(letter.mulai) + 14 * 864e5).toISOString().slice(0, 10);
      if (letter.tgl < '2026-01-01' || !isDate(letter.panjang.tgl) || letter.panjang.tgl < letter.mulai || letter.panjang.tgl > limit || letter.panjang.tgl > today || !String(letter.panjang.bukti || '').trim()) throw new TypeError('Perpanjangan SP2DK tidak valid.');
    }
    if (letter.st === 'setuju') {
      const ready = letter.poin.length && letter.poin.every(item => String(item.jawab || '').trim().length >= 20 && !/\[lengkapi/i.test(item.jawab)) && String((letter.pj || {}).nama || '').trim() && letter.setuju;
      if (!ready) throw new TypeError('Tanggapan SP2DK belum lengkap untuk disetujui.');
    }
    if (letter.st === 'kirim') {
      const sent = letter.kirim || {};
      if (!isDate(sent.tgl) || sent.tgl < letter.mulai || sent.tgl > today || String(sent.bukti || '').trim().length < 3) throw new TypeError('Bukti pengiriman tanggapan SP2DK belum lengkap.');
    }
    if (letter.st === 'selesai' && (!isDate((letter.hasil || {}).tgl) || letter.hasil.tgl < letter.kirim.tgl || letter.hasil.tgl > today)) throw new TypeError('Tanggal hasil SP2DK tidak valid.');
  }
}

/* Rekonsiliasi fiskal: setiap keputusan punya penulis, alasan, dan riwayat. Setelah disetujui, isinya terkunci
   sampai dibuka lagi. Menyetujui dan membuka butuh izin tersendiri (lihat requiredPermissions). */
const FISCAL_STATUS = new Set(['Usulan', 'Diterima', 'Diubah', 'Ditolak']);
const FISCAL_SEAL = 'sah';
const sealed = fiscal => ((fiscal || {})[FISCAL_SEAL] || {}).st === FISCAL_SEAL;
const fiscalYears = (previous, next) => {
  const before = new Map(yearParts(previous)), after = new Map(yearParts(next));
  return [...new Set([...before.keys(), ...after.keys()])].map(year => [(before.get(year) || {}).fiskal || {}, (after.get(year) || {}).fiskal || {}]);
};
const sealsFiscal = (previous, next) => fiscalYears(previous, next).some(([old, now]) => (sealed(old) || sealed(now)) && !same(old[FISCAL_SEAL], now[FISCAL_SEAL]));
function assertFiscal(previous, next) {
  for (const [old, now] of fiscalYears(previous, next)) {
    for (const id of new Set([...Object.keys(old), ...Object.keys(now)])) {
      const was = old[id], entry = now[id], log = (was || {}).riwayat || [];
      if (same(was, entry)) continue;
      if (!entry) {
        if ((log.length || sealed(old)) && (next.docs || []).length) throw new TypeError('Riwayat koreksi fiskal tidak boleh dihapus.');
        continue;
      }
      if (!previous && !entry.riwayat && FISCAL_STATUS.has(entry.st)) continue; /* buku lama saat pertama disimpan */
      const history = entry.riwayat;
      if (!Array.isArray(history) || history.length <= log.length || !log.every((item, index) => same(item, history[index]))) throw new TypeError('Riwayat koreksi fiskal tidak boleh diubah.');
      const explained = String(entry.alasan || '').trim().length >= 10;
      if (id === FISCAL_SEAL) {
        const total = entry.angka || {};
        const valid = entry.st === FISCAL_SEAL
          ? !sealed(old) && isDate(entry.sampai) && Array.isArray(entry.kor) && ['laba', 'pos', 'neg', 'fiskal'].every(key => Number.isFinite(total[key])) && Math.abs(total.laba + total.pos - total.neg - total.fiskal) < 1
          : entry.st === 'buka' && sealed(old) && explained;
        if (!valid) throw new TypeError('Persetujuan rekonsiliasi fiskal tidak valid.');
        continue;
      }
      if (sealed(old)) throw new TypeError('Rekonsiliasi fiskal sudah disetujui. Buka kembali dulu.');
      if (!FISCAL_STATUS.has(entry.st)) throw new TypeError('Status koreksi fiskal tidak valid.');
      if (entry.st === 'Usulan') continue;
      if (entry.st !== 'Diterima' && !explained) throw new TypeError('Alasan koreksi fiskal belum diisi.');
      if (entry.arah !== 1 && entry.arah !== -1) throw new TypeError('Arah koreksi fiskal tidak valid.');
      if (entry.st === 'Ditolak') continue;
      if (!(entry.arah === 1 ? /^FPO-\d\d$/ : /^FNE-\d\d$/).test(entry.kode || '')) throw new TypeError('Kode koreksi fiskal tidak sesuai arahnya.');
      if (entry.st === 'Diubah' && !(Number.isInteger(entry.nilai) && entry.nilai > 0)) throw new TypeError('Nilai koreksi fiskal tidak valid.');
      if (id.startsWith('man:') && (entry.st !== 'Diubah' || String(entry.nama || '').trim().length < 3)) throw new TypeError('Koreksi fiskal yang ditambah sendiri belum lengkap.');
    }
  }
}

/* Skema PPh: yang diubah harus pilihan yang dikenal, tanggal yang sah, dan tidak di masa depan. Data lama tidak diperiksa ulang. */
function assertTaxScheme(previous, next, today) {
  const old = (previous || {}).setup || {}, now = next.setup || {}, changed = key => !same(old[key], now[key]) && ![undefined, null, ''].includes(now[key]);
  const schemes = [[old.skema, now.skema], ...yearsOf(previous, next).map(year => [(yearOf(previous, year).setup || {}).skema, (yearOf(next, year).setup || {}).skema])];
  if (schemes.some(([was, is]) => !same(was, is) && ![undefined, null, '', 'umum', 'final'].includes(is))) throw new TypeError('Skema PPh tidak valid.');
  if (changed('wpTgl') && !(isDate(now.wpTgl) && now.wpTgl <= today)) throw new TypeError('Tanggal terdaftar NPWP tidak valid.');
  if (changed('umumSejak') && !(Number.isInteger(now.umumSejak) && now.umumSejak >= 1984 && now.umumSejak <= Number(today.slice(0, 4)) + 1)) throw new TypeError('Tahun mulai tarif umum tidak valid.');
}

const maskId = value => {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length < 8 ? (digits ? '••••' : '') : `${digits.slice(0, 4)}••••••••${digits.slice(-4)}`;
};
function taxSetupChanges(previous = {}, next = {}) {
  const show = (key, value) => (key === 'npwp' ? maskId(value) : value === undefined || value === null ? '' : value);
  return TAX_SETUP.filter(key => !same(previous[key], next[key]))
    .map(key => ({ key, from: show(key, previous[key]), to: show(key, next[key]) }));
}
const yearsOf = (previous, next) => [...new Set([...Object.keys((previous || {}).tahunBuku || {}), ...Object.keys((next || {}).tahunBuku || {})])].sort();
const yearOf = (book, year) => ((book || {}).tahunBuku || {})[year] || {};

/* Mengembalikan daftar izin yang dibutuhkan untuk mengubah `previous` menjadi `next`. */
export function requiredPermissions(previous, next, { demo = false } = {}) {
  const permissions = new Set(['company:write']);
  const need = (...names) => names.forEach(name => permissions.add(name));
  if (!previous) {
    if (!demo && ((next.docs || []).length || (next.drafts || []).length)) need('company:create', 'data:restore');
    return [...permissions];
  }
  assertPeriodOpen(previous, next);
  transactionPermissions(previous, next, need);
  const oldSetup = previous.setup || {}, newSetup = next.setup || {};
  if (!same(oldSetup.auto, newSetup.auto)) need('transaction:approve');
  if (approvesLetter(previous, next) || sealsFiscal(previous, next)) need('transaction:approve');
  if (demo) return [...permissions];

  for (const [key, permission] of Object.entries(KEY_PERMISSIONS)) {
    if (key === 'revCfg' && previous.revCfg === undefined) continue; /* pengaturan bawaan diisi layar saat pertama dibuka */
    if (!same(previous[key], next[key])) need(permission);
  }
  for (const year of yearsOf(previous, next)) {
    const before = yearOf(previous, year), after = yearOf(next, year);
    for (const key of changedKeys(before, after)) {
      if (key !== 'setup') need(KEY_PERMISSIONS[key] || 'company:update');
      else for (const field of changedKeys(before.setup, after.setup)) need(field === 'saSpt' ? 'opening-balance:update' : 'company:update');
    }
  }
  const openingChanged = ['sa', 'saInv', 'saRinci', 'saKlien'].some(key => !same(previous[key], next[key]));
  if (openingChanged && oldSetup.saKunci && newSetup.saKunci) {
    throw new TypeError('Saldo awal terkunci; perubahan ditolak.');
  }
  for (const key of changedKeys(oldSetup, newSetup)) {
    if (key === 'auto') continue;
    if (key === 'saKunci') need(newSetup.saKunci ? 'opening-balance:lock' : 'opening-balance:reopen');
    else if (key === 'kunci') need(String(newSetup.kunci || '') > String(oldSetup.kunci || '') ? 'period:lock' : 'period:unlock');
    else need(OPENING_SETUP.has(key) ? 'opening-balance:update' : 'company:update');
  }
  return [...permissions];
}

function validateBook(book) {
  if (!book || typeof book !== 'object' || book.v !== 1 || !Array.isArray(book.docs) ||
      !Array.isArray(book.drafts) || !book.setup || typeof book.setup !== 'object') {
    throw new TypeError('Isi buku tidak valid.');
  }
  for (const list of [book.docs, book.drafts]) {
    if (byId(list).size !== list.length) throw new TypeError('ID transaksi di buku ada yang dobel.');
  }
  for (const slip of Object.values(book.bupot || {})) {
    if (!slip || !SLIP_STATUS.has(slip.st)) throw new TypeError('Status bukti potong tidak valid.');
  }
  for (const [year, part] of Object.entries(book.tahunBuku || {})) {
    const valid = /^\d{4}$/.test(year) && part && typeof part === 'object' && Object.keys(part).every(key => YEAR_FIELDS.has(key)) &&
      Object.keys(part.setup || {}).every(key => YEAR_SETUP_FIELDS.has(key));
    if (!valid) throw new TypeError(`Data tahun buku ${year} tidak valid.`);
  }
}

function profileOf(setup) {
  const npwp = String(setup.npwp || '').trim();
  return {
    nama: String(setup.nama || '').trim() || 'Usaha',
    npwp: /^\d{15,16}$/.test(npwp.replace(/[.\-\s]/g, '')) ? npwp : '',
    bentukUsaha: BUSINESS_FORMS.includes(setup.bentuk) ? setup.bentuk : '',
    pkp: setup.pkp !== false
  };
}

function conflict() {
  const error = new Error('Data perusahaan ini baru saja diubah di tab lain atau oleh pengguna lain.');
  error.code = 'WEB_BOOK_CONFLICT';
  return error;
}

/* `demo: false` di server: data contoh tidak dibagi antar pengguna, jadi tidak disimpan di sana.
   `assertJournals(lama, baru, hariIni)`: pemeriksaan jurnal di server (server/jurnal.mjs) */
export function createWebBookApi({ store, auth, companies, demo = true, clock = () => Date.now(), assertJournals = () => {} }) {
  const now = () => new Date(clock()).toISOString();
  const dateOf = time => { const d = new Date(time); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(part => String(part).padStart(2, '0')).join('-'); };
  const read = companyId => store.get(STORES.entities, webBookId(companyId));
  const authorize = async (companyId, permissions) => {
    for (const permission of permissions) await auth.assertCompanyAccess(companyId, permission);
  };
  const historyAfter = (current, book, user) => {
    const before = current && current.book;
    const changes = [
      ...taxSetupChanges(before && before.setup, book.setup),
      ...yearsOf(before, book).flatMap(year => taxSetupChanges(yearOf(before, year).setup, yearOf(book, year).setup).map(change => ({ ...change, year: Number(year) })))
    ];
    const history = (current && current.taxHistory) || [];
    return changes.length ? [{ at: now(), by: user.id, byName: user.displayName || user.username, changes }, ...history] : history;
  };
  const write = async (companyId, book, rev, user, current) => {
    await store.put(STORES.entities, {
      id: webBookId(companyId), companyId, entityType: WEB_BOOK_TYPE, rev, book, updatedAt: now(), updatedBy: user.id,
      taxHistory: historyAfter(current, book, user)
    });
    return rev;
  };

  async function ensureDemo(user) {
    const demo = await store.get(STORES.companies, DEMO_COMPANY_ID);
    const granted = (user.companyIds || []).includes(DEMO_COMPANY_ID);
    if (demo && granted) return;
    const updatedUser = { ...user, companyIds: [...new Set([...(user.companyIds || []), DEMO_COMPANY_ID])] };
    const at = now();
    await store.putCompanyAndGrant(demo || {
      id: DEMO_COMPANY_ID, companyId: DEMO_COMPANY_ID, schemaVersion: 1, nama: DEMO_COMPANY_NAME, npwp: '',
      bentukUsaha: 'CV', jenisUsaha: 'dagang', pkp: true, tahunBuku: DEMO_YEAR, periodePembukuan: 12,
      metodePembukuan: 'accrual', persediaan: { enabled: true, metode: 'periodic', penilaian: 'weighted_average' },
      pengaturanPajak: { tarif: [] }, createdAt: at, updatedAt: at
    }, updatedUser);
  }

  return Object.freeze({
    list: async () => {
      if (demo) await ensureDemo(await auth.assertPermission('company:read'));
      const user = await auth.assertPermission('company:read');
      const allowed = new Set(user.companyIds || []);
      const books = new Map((await store.list(STORES.entities, { entityType: WEB_BOOK_TYPE })).map(row => [row.companyId, row]));
      return (await store.list(STORES.companies)).filter(company => allowed.has(company.id)).map(company => {
        const row = books.get(company.id);
        return {
          id: company.id, nama: company.nama, npwp: company.npwp || '', bentuk: company.bentukUsaha || '', pkp: company.pkp,
          legacyTransactions: (company.trx || []).length, rev: row ? row.rev : 0, book: row ? row.book : null
        };
      });
    },
    save: async (companyId, book, expectedRev) => {
      const user = await auth.assertCompanyAccess(companyId, 'company:write');
      validateBook(book);
      const current = await read(companyId);
      if ((current ? current.rev : 0) !== expectedRev) throw conflict();
      await authorize(companyId, requiredPermissions(current && current.book, book, { demo: companyId === DEMO_COMPANY_ID }));
      assertSlips(current && current.book, book, dateOf(clock()));
      assertReconciliation(current && current.book, book);
      assertLetters(current && current.book, book, dateOf(clock()));
      assertFiscal(current && current.book, book);
      assertTaxScheme(current && current.book, book, dateOf(clock()));
      if (companyId !== DEMO_COMPANY_ID) assertReturns(current && current.book, book, dateOf(clock()));
      assertJournals(current && current.book, book, dateOf(clock()));
      const profile = profileOf(book.setup);
      const before = current ? profileOf(current.book.setup) : null;
      if (before && companyId !== DEMO_COMPANY_ID && JSON.stringify(before) !== JSON.stringify(profile)) {
        await companies.update(companyId, profile);
      }
      return write(companyId, book, expectedRev + 1, user, current);
    },
    create: async (companyId, book) => {
      validateBook(book);
      if (!demo && companyId === DEMO_COMPANY_ID) throw new TypeError('Data contoh tidak disimpan di server.');
      const user = await auth.assertPermission('company:create');
      if ((book.docs.length || book.drafts.length)) await auth.assertPermission('data:restore');
      assertJournals(null, book, dateOf(clock()));
      await companies.create({
        id: companyId, ...profileOf(book.setup), jenisUsaha: String(book.setup.jenis || ''), tahunBuku: firstYear(book.setup),
        persediaan: { enabled: true, metode: 'periodic', penilaian: 'weighted_average' }, pengaturanPajak: { tarif: [] }
      });
      return write(companyId, book, 1, user);
    },
    /* riwayat perubahan parameter pajak, terbaru di atas */
    taxHistory: async companyId => {
      await auth.assertCompanyAccess(companyId, 'tax:read');
      const row = await read(companyId);
      return (row && row.taxHistory) || [];
    },
    resetDemo: async () => {
      await authorize(DEMO_COMPANY_ID, ['transaction:delete', 'transaction:reject']);
      await store.delete(STORES.entities, webBookId(DEMO_COMPANY_ID));
    },
    users: async companyId => {
      await auth.assertCompanyAccess(companyId, 'users:manage');
      return (await store.list(STORES.users)).map(user => ({
        id: user.id, username: user.username, nama: user.displayName, role: user.role,
        akses: (user.companyIds || []).includes(companyId)
      }));
    },
    setAccess: async (companyId, userId, allowed) => {
      const actor = await auth.assertCompanyAccess(companyId, 'users:manage');
      if (actor.id === userId) throw new TypeError('Akses akun sendiri tidak dapat diubah.');
      const user = await store.get(STORES.users, userId);
      if (!user) throw new TypeError('Akun tidak ditemukan.');
      const ids = new Set(user.companyIds || []);
      if (allowed) ids.add(companyId); else ids.delete(companyId);
      await store.put(STORES.users, { ...user, companyIds: [...ids] });
    },
    /* dipakai importBackup: buku yang tidak ada di cadangan dipertahankan, yang berbeda diperiksa izinnya */
    prepareRestore: async (entities, companyIds) => {
      const incoming = new Map(entities.filter(row => row.entityType === WEB_BOOK_TYPE).map(row => [row.companyId, row]));
      const result = entities.filter(row => row.entityType !== WEB_BOOK_TYPE);
      for (const companyId of companyIds) {
        const current = await read(companyId);
        const row = incoming.get(companyId);
        if (!row) {
          if (current) result.push(current);
          continue;
        }
        validateBook(row.book);
        await authorize(companyId, requiredPermissions(current && current.book, row.book, { demo: companyId === DEMO_COMPANY_ID }));
        assertJournals(current && current.book, row.book, dateOf(clock()));
        const user = await auth.assertCompanyAccess(companyId, 'company:write');
        const taxHistory = current ? historyAfter(current, row.book, user) : row.taxHistory || [];
        result.push({ ...row, id: webBookId(companyId), taxHistory, rev: Math.max(current ? current.rev : 0, Number(row.rev) || 0) + 1 });
      }
      return result;
    }
  });
}
