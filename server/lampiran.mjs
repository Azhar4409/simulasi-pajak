/* Lampiran (foto nota, faktur, PDF) disimpan per berkas di tabel tersendiri, tidak ikut di dalam buku. Buku hanya memuat alamatnya:
   api/app/lampiran?c=<perusahaan>&h=<SHA-256 isi berkas>. Berkas tidak pernah dihapus otomatis. */
import { createHash } from 'node:crypto';

export const MAX_FILE = 3 * 1024 * 1024; /* sesudah dikirim sebagai base64 masih di bawah batas hosting 4,5 MB */
const starts = (bytes, ...codes) => codes.every((code, index) => bytes[index] === code);
export const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const SIGNATURES = {
  'image/jpeg': bytes => starts(bytes, 0xff, 0xd8, 0xff),
  'image/png': bytes => starts(bytes, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
  'image/webp': bytes => bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP',
  'application/pdf': bytes => bytes.subarray(0, 5).toString('latin1') === '%PDF-',
  /* daftar faktur dan bukti potong dari Coretax; selalu dikirim balik sebagai unduhan */
  [XLSX]: bytes => starts(bytes, 0x50, 0x4b, 0x03, 0x04) && bytes.includes('xl/workbook')
};
const problem = (status, code, message) => Object.assign(new Error(message), { status, code });
export const attachmentUrl = (companyId, hash) => `api/app/lampiran?c=${encodeURIComponent(companyId)}&h=${hash}`;

/* jenis berkas ditentukan dari isinya; nama atau jenis yang disebut browser saja tidak cukup */
export function readFile(dataUrl) {
  const [, mime, base64] = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(typeof dataUrl === 'string' ? dataUrl : '') || [];
  if (!mime || !Object.hasOwn(SIGNATURES, mime)) throw problem(415, 'ATTACHMENT_TYPE', 'Lampiran harus berupa foto JPG, PNG, WebP, PDF, atau Excel (.xlsx).');
  if (base64.length > Math.ceil(MAX_FILE / 3) * 4) throw problem(413, 'ATTACHMENT_TOO_LARGE', 'Lampiran terlalu besar, maksimal 3 MB per berkas.');
  const bytes = Buffer.from(base64, 'base64');
  if (!SIGNATURES[mime](bytes)) throw problem(415, 'ATTACHMENT_TYPE', 'Isi lampiran tidak sesuai jenis berkasnya.');
  return { mime, bytes, hash: createHash('sha256').update(bytes).digest('hex') };
}

export async function saveFile(db, companyId, userId, dataUrl) {
  const { mime, bytes, hash } = readFile(dataUrl);
  await db.query(`INSERT INTO akpajak.attachments (company_id, sha256, mime, size, data, created_by) VALUES ($1, $2, $3, $4, $5, $6)
    ON CONFLICT (company_id, sha256) DO NOTHING`, [companyId, hash, mime, bytes.length, bytes, userId]);
  return { url: attachmentUrl(companyId, hash), hash, size: bytes.length };
}

export async function loadFile(db, companyId, hash) {
  const { rows: [row] } = await db.query('SELECT mime, data FROM akpajak.attachments WHERE company_id = $1 AND sha256 = $2', [companyId, String(hash)]);
  if (!row) throw problem(404, 'ATTACHMENT_NOT_FOUND', 'Lampiran tidak ditemukan.');
  return { mime: row.mime, bytes: Buffer.from(row.data) };
}

const urlsOf = book => new Set([
  ...Object.values((book || {}).bukti || {}).map(file => file && file.url),
  ...[...((book || {}).docs || []), ...((book || {}).drafts || [])].map(doc => doc && doc.lamp)
].filter(url => url !== undefined && url !== null && url !== ''));

/* alamat lampiran di buku yang berkasnya belum ada di server */
export async function missingFiles(db, companyId, book, previous) {
  const known = urlsOf(previous), wanted = [];
  for (const url of urlsOf(book)) {
    if (known.has(url)) continue;
    const hash = String(url).slice(-64);
    if (!/^[0-9a-f]{64}$/.test(hash) || url !== attachmentUrl(companyId, hash)) throw new TypeError('Lampiran di buku harus diunggah lebih dulu, satu per satu.');
    wanted.push(hash);
  }
  if (!wanted.length) return [];
  const { rows } = await db.query('SELECT sha256 FROM akpajak.attachments WHERE company_id = $1 AND sha256 = ANY($2)', [companyId, wanted]);
  const found = new Set(rows.map(row => row.sha256));
  return wanted.filter(hash => !found.has(hash));
}
