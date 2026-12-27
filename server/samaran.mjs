/* Izin baca di dalam buku. Buku satu perusahaan dikirim utuh, jadi bagian yang tidak boleh dilihat suatu peran diganti dulu dengan
   samaran di server: nama pegawai, keterangan gaji, NIK/NPWP dan alamat, lampiran, serta catatan orang lain.
   Angkanya tetap, supaya jurnal dan laporan semua peran sama. Samaran tetap untuk satu perusahaan (HMAC dengan kunci di database),
   sehingga saat buku disimpan kembali isinya dipulihkan persis dan perubahan lain tetap diperiksa seperti biasa. */
import { createHmac } from 'node:crypto';
import { stable } from '../src/core/web-book.mjs';

const TOKEN = /(?:[Pp][Ee][Gg][Aa][Ww][Aa][Ii]|Keterangan|Identitas|Lampiran)-[0-9A-F]{8}/g;
const PAYROLL = /^(5311|5312|5050|5051)-|^5101-01$/;
/* isian yang berupa kode atau pilihan, bukan nama orang; `by` dan `u` adalah nama akun aplikasi */
const KEEP = new Set(['id', 'jenis', 'sub', 'cara', 'rek', 'rekB', 'kat', 'jt', 'jtn', 'pphJ', 'pphPelJ', 'pajak', 'src', 'pre', 'st', 'sel', 'arah', 'cur', 'tgl', 'no', 'ref', 'by', 'u', 'user', 'kons', 'oleh', 'auto', 'side', 'kl', 'p', 'type', 'url', 'kop']);
const SKIP = new Set(['setup', 'barang', 'glMap', 'coaKlien', 'jenisTrx', 'caraInput', 'saKlien', 'glImp', 'revCfg', 'kursAkhir', 'rkRules', 'log', 'aset', 'sa', 'opname']);
const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' && value.trim().length > 2 ? value : '');

export const seesAll = can => ['employee:read', 'identity:read', 'document:read', 'audit:read'].every(can);
const isPayroll = doc => doc.pphJ === 'PPh 21' || PAYROLL.test(doc.kat || '') || (Array.isArray(doc.jl) && doc.jl.some(line => Array.isArray(line) && PAYROLL.test(line[0]) && Number(line[1]) > 0));

/* mengunjungi setiap teks dan nama kolom */
function mapText(value, change, key = '') {
  if (typeof value === 'string') return change(value, key);
  if (Array.isArray(value)) return value.map(item => mapText(item, change, key));
  if (!isObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([name, item]) => [change(name, '#'), mapText(item, change, name)]));
}

/* mengembalikan buku tersamar dan daftar samaran -> isi aslinya */
export function redactBook(book, can, key, viewer) {
  const originals = new Map();
  if (!book || seesAll(can)) return { book, originals };
  const digest = value => createHmac('sha256', key).update(value).digest('hex').slice(0, 8).toUpperCase();
  const token = (kind, value) => {
    const name = `${kind}-${digest(`${kind}|${value}`)}`;
    originals.set(name, value);
    return name;
  };
  /* "Budi" dan "BUDI" dianggap orang yang sama oleh layar (huruf besar/kecil diabaikan), jadi kodenya sama dan hanya beda besar-kecil hurufnya */
  const personToken = value => {
    const bits = parseInt(digest(`huruf|${value}`).slice(0, 2), 16);
    const word = value === value.toUpperCase() ? 'PEGAWAI' : value === value.toLowerCase() ? 'pegawai' : /^(\p{Lu}[^\p{Lu}]*)+$/u.test(value) && !/(^|\s)\p{Ll}/u.test(value) ? 'Pegawai'
      : [...'pegawai'].map((letter, index) => ((bits >> index) & 1 ? letter.toUpperCase() : letter)).join('');
    const name = `${word}-${digest(`Pegawai|${value.toLowerCase()}`)}`;
    if (originals.has(name) && originals.get(name) !== value) return token('Pegawai', value);
    originals.set(name, value);
    return name;
  };
  const people = new Set(), ids = new Set(), whole = new Map();
  const docs = [...(book.docs || []), ...(book.drafts || [])].filter(isObject);
  const payroll = new Set(docs.filter(isPayroll));
  if (!can('employee:read')) {
    for (const person of book.pegawai || []) { people.add(text(person.n)); ids.add(text(person.nik)); if (text(person.pos)) whole.set(person, 'pos'); }
    for (const rows of Object.values(book.g21 || {})) for (const row of rows || []) people.add(text(row.n));
    for (const row of Object.values(book.pajakTrx || {})) people.add(text(row && row.nama));
    for (const name of Object.keys(book.bupot || {})) if (name.includes('|PPh 21|')) people.add(text(name.split('|')[2]));
    for (const doc of payroll) people.add(text(doc.mitra));
    for (const row of ((book.cocok || {}).bpd || [])) if (/21|BPMP|BPA1/.test(`${row.jenis || ''}${row.kop || ''}`)) { people.add(text(row.nama)); ids.add(text(row.npwp)); }
    for (const partner of book.mitra || []) if (partner.p === 'Karyawan') { people.add(text(partner.n)); ids.add(text(partner.id)); }
  }
  if (!can('identity:read')) for (const partner of book.mitra || []) ids.add(text(partner.id));
  people.delete(''); ids.delete('');
  const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = list => (list.size ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...list].sort((a, b) => b.length - a.length).map(escape).join('|')})(?![\\p{L}\\p{N}])`, 'giu') : null);
  const names = pattern(people), numbers = pattern(ids);
  const hideId = (value, name) => !can('identity:read') && /^(npwp|nik|alamat|email|telp|hp|tku)$/i.test(name) && value;
  const change = (value, name) => {
    if (name === 'url' || name === 'lamp') return !can('document:read') && value.startsWith('data:') ? token('Lampiran', value) : value;
    if (KEEP.has(name) && !(name === 'id' && ids.has(value))) return value;
    if (hideId(value, name)) return token('Identitas', value);
    let result = value;
    if (numbers) result = result.replace(numbers, found => token('Identitas', found));
    if (names) result = result.replace(names, found => personToken(found));
    return result;
  };
  const hidden = value => (text(value) ? token('Keterangan', value) : value);
  const one = doc => {
    if (!payroll.has(doc) || can('employee:read')) return mapText(doc, change);
    return mapText({
      ...doc, ...(doc.ket === undefined ? {} : { ket: hidden(doc.ket) }),
      ...(Array.isArray(doc.lines) ? { lines: doc.lines.map(line => ({ ...line, brg: hidden(line.brg) })) } : {}),
      ...(Array.isArray(doc.jlm) ? { jlm: doc.jlm.map(line => (isObject(line) && line.ket !== undefined ? { ...line, ket: hidden(line.ket) } : line)) } : {})
    }, change);
  };
  const result = {};
  for (const [name, value] of Object.entries(book)) {
    if (name === 'docs' || name === 'drafts') result[name] = value.map(one);
    else if (name === 'pegawai') result[name] = (value || []).map(person => mapText(whole.has(person) ? { ...person, pos: hidden(person.pos) } : person, change));
    else if (name === 'log') result[name] = can('audit:read') || !Array.isArray(value) ? value : value.filter(entry => isObject(entry) && entry.u === viewer);
    else if (name === 'bukti' && !can('document:read')) result[name] = Object.fromEntries(Object.entries(value || {}).map(([id, file]) => [id, isObject(file) && text(file.n) ? mapText({ ...file, n: token('Lampiran', file.n) }, change) : file]));
    else if (name === 'ext') result[name] = isObject(value) ? { ...value, ...(value.mitra ? { mitra: mapText(value.mitra, change) } : {}) } : value;
    else result[name] = SKIP.has(name) ? value : mapText(value, change, name);
  }
  return { book: result, originals };
}

/* kebalikannya: isi yang dikirim peran terbatas -> isi asli, sebelum izin dan jurnalnya diperiksa */
export function restoreBook(incoming, stored, can, key, viewer) {
  if (seesAll(can) || !isObject(incoming)) return incoming;
  const { originals } = redactBook(stored, can, key, viewer);
  const back = value => value.replace(TOKEN, found => {
    if (!originals.has(found)) throw new TypeError('Ada data tersamar yang sudah berubah di server. Muat ulang halaman lalu ulangi.');
    return originals.get(found);
  });
  const book = mapText(incoming, back);
  if (!can('audit:read') && stored && Array.isArray(stored.log) && Array.isArray(book.log)) {
    const own = stored.log.filter(entry => isObject(entry) && entry.u === viewer), sent = book.log;
    let fresh = 0;
    while (fresh < sent.length && !sent.slice(fresh).every((entry, index) => index < own.length && stable(entry) === stable(own[index]))) fresh++;
    book.log = [...sent.slice(0, fresh), ...stored.log].slice(0, 200);
  }
  return book;
}
