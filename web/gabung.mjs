/* Menerapkan lagi perubahan pengguna di atas data terbaru sesudah bentrok simpan.
   Hanya bagian yang tidak disentuh orang lain yang diterapkan; sisanya memakai isi terbaru dan dilaporkan, tidak ditimpa diam-diam. */
import { stable } from '../src/core/web-book.mjs';

const same = (left, right) => stable(left) === stable(right);
const copy = value => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
/* data per transaksi, dikunci dengan ID transaksi */
const BY_DOC = ['bukti', 'g21', 'pajakTrx'];
const NAMES = {
  setup: 'Profil dan pengaturan', sa: 'Saldo awal', saInv: 'Saldo awal per nota', saRinci: 'Rincian saldo awal', saKlien: 'Saldo awal akun klien', mitra: 'Lawan transaksi', barang: 'Barang', pegawai: 'Pegawai', ext: 'Data master',
  aset: 'Aset tetap', opname: 'Stok opname', rekon: 'Rekonsiliasi bank', rkRules: 'Aturan rekonsiliasi', kursAkhir: 'Kurs akhir bulan', spt: 'SPT', sptAlur: 'Tahap SPT', fiskal: 'Koreksi fiskal', cocok: 'Pencocokan pajak',
  eqNote: 'Ekualisasi', sp2dk: 'Surat SP2DK', uploads: 'Berkas pajak', bupot: 'Bukti potong', petaPajak: 'Peta akun ke jenis pajak', pajakTrx: 'Keputusan pajak per transaksi', tutup: 'Tutup buku', glMap: 'Pemetaan akun klien', coaKlien: 'COA klien', jenisTrx: 'Akun per jenis transaksi', ulang: 'Jurnal berulang', tahunBuku: 'Tahun buku', bukti: 'Lampiran', g21: 'Rincian PPh 21'
};
const label = doc => [doc.jenis === 'Lain' ? doc.sub : doc.jenis, doc.no, doc.mitra && doc.mitra !== '–' ? doc.mitra : doc.ket].filter(Boolean).join(' · ') || `Transaksi ${doc.id}`;

/* catatan dianggap bukan perubahan isi */
export function sameBook(left, right) {
  const body = ({ log, ...rest }) => rest;
  return same(body(left || {}), body(right || {}));
}

const places = book => new Map([...(book.docs || []).map(doc => [doc.id, { at: 'docs', doc }]), ...(book.drafts || []).map(doc => [doc.id, { at: 'drafts', doc }])]);
const equal = (left, right) => (left && right ? left.at === right.at && same(left.doc, right.doc) : !left && !right);

export function applyAgain(base, mine, latest) {
  const book = copy(latest), failed = [];
  const before = places(base), wanted = places(mine), now = places(latest);
  const remove = id => { for (const list of ['docs', 'drafts']) book[list] = (book[list] || []).filter(doc => doc.id !== id); };
  let next = Math.max(Number(latest.nid) || 0, Number(mine.nid) || 0);
  const renamed = new Map();

  for (const id of new Set([...before.keys(), ...wanted.keys()])) {
    const old = before.get(id), my = wanted.get(id), their = now.get(id);
    if (equal(old, my) || equal(my, their)) continue;
    if (!old && their) { /* dua orang membuat transaksi baru yang kebetulan bernomor sama */
      const fresh = ++next;
      renamed.set(String(id), fresh);
      (book[my.at] ||= []).push({ ...copy(my.doc), id: fresh });
    } else if (equal(old, their)) {
      remove(id);
      if (my) (book[my.at] ||= []).push(copy(my.doc));
    } else failed.push(label((my || old).doc));
  }
  if (next > (Number(latest.nid) || 0) || mine.nid !== undefined) book.nid = next;

  for (const key of new Set([...Object.keys(base), ...Object.keys(mine)])) {
    if (['docs', 'drafts', 'nid', 'log', 'pid', 'v'].includes(key) || same(base[key], mine[key])) continue;
    if (BY_DOC.includes(key) || (isObject(mine[key]) && isObject(latest[key] || {}) && isObject(base[key] || {}))) {
      const target = isObject(book[key]) ? book[key] : (book[key] = {});
      const [was, my, their] = [base[key] || {}, mine[key] || {}, latest[key] || {}];
      let clash = false;
      for (const name of new Set([...Object.keys(was), ...Object.keys(my)])) {
        if (same(was[name], my[name])) continue;
        const to = BY_DOC.includes(key) && renamed.has(name) ? renamed.get(name) : name;
        if (to === name && !same(was[name], their[name]) && !same(my[name], their[name])) { clash = true; continue; }
        if (my[name] === undefined) delete target[to]; else target[to] = copy(my[name]);
      }
      if (clash) failed.push(NAMES[key] || key);
    } else if (same(base[key], latest[key])) {
      if (mine[key] === undefined) delete book[key]; else book[key] = copy(mine[key]);
    } else if (!same(mine[key], latest[key])) failed.push(NAMES[key] || key);
  }
  /* catatan sendiri yang belum tersimpan diletakkan di atas catatan terbaru */
  const seen = new Set([...(base.log || []), ...(latest.log || [])].map(stable));
  const notes = (mine.log || []).filter(entry => !seen.has(stable(entry)));
  if (notes.length) book.log = [...copy(notes), ...(book.log || [])].slice(0, 200);
  return { book, failed: [...new Set(failed)] };
}
