'use strict';
/* DEPLOY-FINAL: jurnal diperiksa di server, izin baca per bagian, lampiran, bentrok simpan, dan AI.
   Memakai PGlite, atau PostgreSQL sungguhan bila TEST_DATABASE_URL diisi (database khusus uji). */
const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

let hilang = '';
try { require.resolve('bcryptjs'); require.resolve('@electric-sql/pglite'); } catch { hilang = 'jalankan npm install dulu'; }
const uji = (nama, f) => test(nama, { skip: hilang || false }, f);
const SANDI = 'sandi uji 2026 x', AWAL = 'sementara 88 kq', tanda = randomUUID().slice(0, 8), n = nama => `${nama}-${tanda}`;
let pool, server, url, akun, balasAi, panggilanAi = 0;
const catatan = [];

async function pgliteDb() {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = await PGlite.create();
  let antre = Promise.resolve();
  const query = (sql, isi) => (isi ? db.query(sql, isi) : db.exec(sql).then(hasil => hasil.at(-1) || { rows: [] }));
  const connect = () => { let lepas; const giliran = antre; antre = new Promise(r => { lepas = r; }); return giliran.then(() => ({ query, release: lepas })); };
  return { connect, query: async (sql, isi) => { const c = await connect(); try { return await c.query(sql, isi); } finally { c.release(); } }, end: () => db.close() };
}
const jawabAi = teks => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof teks === 'string' ? teks : JSON.stringify(teks) }] } }] }), { status: 200 });

before(async () => {
  if (hilang) return;
  pool = process.env.TEST_DATABASE_URL ? new (require('pg').Pool)({ connectionString: process.env.TEST_DATABASE_URL }) : await pgliteDb();
  akun = await import('../server/accounts.mjs');
  await akun.applySchema(pool);
  const { createAppApi } = await import('../server/app-api.mjs');
  const api = createAppApi({ env: { AI_DAILY_LIMIT: '100000' }, pool, hosted: true });
  const { createRequestHandler } = require('../server.js');
  const ai = createRequestHandler({ hosted: true, rootDir: __dirname, env: { GEMINI_API_KEY: 'kunci-uji-rahasia' }, authorize: req => api.authorizeAi(req), rateLimit: { max: 1000 }, logFn: (...a) => catatan.push(a.map(String).join(' ')),
    providerTimeoutMs: 150, retryOpts: { maxAttempts: 2, baseDelayMs: 1 }, fetchImpl: (...a) => { panggilanAi++; return balasAi(...a); } });
  server = http.createServer((req, res) => (req.url.startsWith('/api/ai/') ? ai(req, res) : api.handle(req, res)));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${server.address().port}`;
  for (const nama of ['dir', 'lain']) await akun.createUser(pool, { username: n(nama), name: `Direktur ${nama}`, role: 'DIREKTUR', password: SANDI, mustChange: false });
});
after(async () => { if (hilang) return; server.closeAllConnections(); server.close(); await pool.end(); });

function orang() {
  let cookie = '';
  const o = {
    async kirim(nama, data = {}, alamat = `/api/app/${nama}`) {
      const r = await fetch(url + alamat, { method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json', Origin: url, 'X-Real-Ip': `10.2.${randomUUID().slice(0, 4)}`, Cookie: cookie } });
      const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
      const mentah = await r.text();
      return { status: r.status, mentah, ...JSON.parse(mentah) };
    },
    ambil: alamat => fetch(`${url}/${alamat}`, { headers: { Cookie: cookie } }),
    async masuk(nama, sandi = SANDI) { const r = await o.kirim('masuk', { username: n(nama), password: sandi }); assert.equal(r.status, 200, r.mentah); return o; },
    async baca(id) { return (await o.kirim('daftar')).companies.find(c => c.id === id); }
  };
  return o;
}
const jasa = (id, extra = {}) => ({ id, jenis: 'Biaya', tgl: '2026-11-02', mitra: 'PT Jasa', no: `B-${id}`, cara: 'Bank', kat: '5317-01', lines: [{ brg: 'Jasa', qty: 1, harga: 1000 }], ...extra });
const ju = (id, jl, extra = {}) => ({ id, jenis: 'Lain', sub: 'Jurnal manual', pre: 'JU', tgl: '2026-11-03', mitra: '–', no: `JU-${id}`, ket: 'uji', jl, ...extra });
const buku = (id, extra = {}) => ({ v: 1, pid: id, setup: { nama: `PT ${id.slice(0, 6)}`, npwp: '', bentuk: 'PT', saTgl: '2025-12-31' }, sa: {}, mitra: [], barang: [], aset: [], spt: [], docs: [], drafts: [], ...extra });
async function siapkan(nama = 'dir', isi = {}) {
  const dir = await orang().masuk(nama), id = `p${randomUUID()}`;
  const r = await dir.kirim('buat', { id, book: buku(id) });
  assert.equal(r.rev, 1, r.mentah);
  if (Object.keys(isi).length) { const s = await dir.kirim('simpan', { id, rev: 1, book: buku(id, isi) }); assert.equal(s.rev, 2, s.mentah); }
  return { dir, id };
}
async function pegawai(dir, id, role) {
  const nama = `u${randomUUID().slice(0, 6)}`, o = orang();
  assert.equal((await dir.kirim('pengguna-baru', { id, nama: `Akun ${role}`, username: n(nama), role, password: AWAL })).status, 200);
  await o.masuk(nama, AWAL);
  assert.equal((await o.kirim('sandi', { lama: AWAL, baru: SANDI })).status, 200);
  return o;
}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const dataUrl = (isi, mime = 'image/png') => `data:${mime};base64,${isi.toString('base64')}`;

/* ---------- integritas jurnal ---------- */
uji('jurnal dihitung ulang di server: yang tidak seimbang, negatif, kosong, atau berakun palsu ditolak dan tidak ada yang tersimpan', async () => {
  const { dir, id } = await siapkan();
  const coba = async (doc, extra) => dir.kirim('simpan', { id, rev: 1, book: buku(id, { docs: [doc], ...extra }) });
  const salah = {
    'debit 10 juta, kredit 8 juta': [ju(1, [['1101-01', 10000000, 0], ['4511-01', 0, 8000000]], { total: 10000000, dpp: 10000000, J: [{ a: '1101-01', d: 10, k: 0 }, { a: '4511-01', d: 0, k: 10 }] }), /tidak seimbang.*10\.000\.000.*8\.000\.000/],
    negatif: [ju(1, [['1101-01', -5, 0], ['4511-01', 0, -5]]), /debit tidak valid/],
    'bukan angka': [ju(1, [['1101-01', 'x', 0], ['4511-01', 0, 5]]), /debit tidak valid/],
    'tak hingga': [ju(1, [['1101-01', 1e300, 0], ['4511-01', 0, 1e300]]), /debit tidak valid/],
    kosong: [ju(1, []), /kosong atau nilainya nol/],
    'baris nol': [ju(1, [['1101-01', 0, 0], ['4511-01', 0, 0]]), /kosong atau nilainya nol/],
    'akun palsu': [ju(1, [['1101-01', 5, 0], ['9999-99', 0, 5]]), /9999-99 tidak ada/],
    'tanggal tidak ada': [ju(1, [['1101-01', 5, 0], ['4511-01', 0, 5]], { tgl: '2026-02-30' }), /tanggal tidak valid/],
    'sebelum saldo awal': [ju(1, [['1101-01', 5, 0], ['4511-01', 0, 5]], { tgl: '2025-03-01' }), /saldo awal/],
    'tahun depan': [ju(1, [['1101-01', 5, 0], ['4511-01', 0, 5]], { tgl: '2099-03-01' }), /tahun buku berjalan/],
    'jenis tidak dikenal': [{ ...jasa(1), jenis: 'Hadiah' }, /jenis transaksi tidak dikenal/],
    'cara bayar kosong': [jasa(1, { cara: '' }), /cara bayar belum dipilih/],
    'harga negatif': [jasa(1, { lines: [{ brg: 'x', qty: 1, harga: -5 }] }), /harga tidak valid/],
    'mengaku otomatis': [ju(1, [['1101-01', 10, 0], ['4511-01', 0, 8]], { auto: true }), /otomatis/],
    'pelunasan nota yang tidak ada': [{ id: 1, jenis: 'Terima', tgl: '2026-11-03', ref: 'INV-X', total: 5, rek: 'Bank', mitra: 'a', no: 'k' }, /tidak ditemukan/]
  };
  for (const [nama, [doc, pesan]] of Object.entries(salah)) {
    const r = await coba(doc);
    assert.deepEqual([r.status, r.error && r.error.code], [422, 'JOURNAL_INVALID'], `${nama}: ${r.mentah}`);
    assert.match(r.error.message, pesan, nama);
  }
  const { rev, book } = await dir.baca(id);
  assert.deepEqual([rev, book.docs.length], [1, 0]);
  assert.equal((await coba(ju(1, [['1101-01', 10000000, 0], ['4511-01', 0, 10000000]]))).rev, 2);
});

uji('akun perusahaan lain tidak berlaku, akun sendiri berlaku', async () => {
  const a = await siapkan(), b = await siapkan();
  const akunBaru = { ext: { coa: { '4599-77': ['Pendapatan khusus', 'Pendapatan'] } } }, doc = ju(1, [['1101-01', 5, 0], ['4599-77', 0, 5]]);
  assert.equal((await a.dir.kirim('simpan', { id: a.id, rev: 1, book: buku(a.id, { ...akunBaru, docs: [doc] }) })).rev, 2);
  assert.equal((await b.dir.kirim('simpan', { id: b.id, rev: 1, book: buku(b.id, { docs: [doc] }) })).status, 422);
});

uji('posting ganda ditolak: ID sama, isi sama, dan pelunasan melebihi tagihan', async () => {
  const jual = { id: 1, jenis: 'Penjualan', tgl: '2026-11-02', mitra: 'PT Rekan', no: 'INV-1', cara: 'Kredit', termin: 30, kat: '4002-01', lines: [{ brg: 'Barang', qty: 1, harga: 1000000 }] };
  const terima = (id, total, no) => ({ id, jenis: 'Terima', tgl: '2026-11-10', mitra: 'PT Rekan', ref: 'INV-1', total, rek: 'Bank', no });
  const { dir, id } = await siapkan('dir', { docs: [jual, terima(2, 600000, 'T-1')] });
  const coba = docs => dir.kirim('simpan', { id, rev: 2, book: buku(id, { docs: [jual, terima(2, 600000, 'T-1'), ...docs] }) });
  assert.match((await coba([{ ...jual }])).error.message, /dobel/);
  assert.match((await coba([{ ...jual, id: 3, by: 'orang lain' }])).error.message, /sama persis/);
  assert.match((await coba([terima(3, 600000, 'T-2')])).error.message, /melebihi tagihannya/);
  assert.equal((await coba([terima(3, 400000, 'T-2')])).rev, 3);
  const ulang = await dir.kirim('simpan', { id, rev: 2, book: buku(id, { docs: [jual, terima(2, 600000, 'T-1'), terima(3, 400000, 'T-2')] }) });
  assert.equal(ulang.status, 409, 'permintaan yang sama dikirim dua kali tidak tersimpan dua kali');
});

uji('jurnal terkunci, saldo awal timpang, dan pemulihan cadangan rusak ditolak; data lama yang tidak disentuh tidak menghalangi', async () => {
  const { dir, id } = await siapkan('dir', { docs: [jasa(1, { tgl: '2026-10-05' })] });
  const kunci = extra => ({ ...buku(id, { docs: [jasa(1, { tgl: '2026-10-05' })] }), setup: { ...buku(id).setup, kunci: '2026-10-31' }, ...extra });
  assert.equal((await dir.kirim('simpan', { id, rev: 2, book: kunci() })).rev, 3);
  assert.match((await dir.kirim('simpan', { id, rev: 3, book: kunci({ docs: [jasa(1, { tgl: '2026-10-05', lines: [{ brg: 'Jasa', qty: 1, harga: 5 }] })] }) })).error.message, /dikunci/);
  assert.match((await dir.kirim('simpan', { id, rev: 3, book: kunci({ sa: { '1101-01': 5 }, setup: { ...kunci().setup, saKunci: { jab: 'Direktur' } } }) })).error.message, /belum seimbang/);
  const { backup } = await dir.kirim('cadangan');
  const satu = { ...backup, companies: backup.companies.filter(c => c.id === id), entities: backup.entities.filter(e => e.companyId === id) };
  satu.entities[0].book.docs.push(ju(9, [['1101-01', 10, 0], ['4511-01', 0, 8]]));
  assert.match((await dir.kirim('pulihkan', { backup: satu })).error.message, /tidak seimbang/);
  assert.equal((await dir.baca(id)).rev, 3);
  /* baris lama yang sudah timpang sebelum pemeriksaan ini ada */
  const rusak = kunci({ docs: [jasa(1, { tgl: '2026-10-05' }), ju(5, [['1101-01', 10, 0], ['4511-01', 0, 8]])] });
  await pool.query('UPDATE akpajak.books SET book = $2 WHERE company_id = $1', [id, JSON.stringify(rusak)]);
  assert.equal((await dir.kirim('simpan', { id, rev: 3, book: { ...rusak, docs: [...rusak.docs, jasa(6)] } })).rev, 4);
  assert.match((await dir.kirim('simpan', { id, rev: 4, book: { ...rusak, docs: [rusak.docs[0], { ...rusak.docs[1], ket: 'diubah' }, jasa(6)] } })).error.message, /tidak seimbang/);
});

uji('mesin jurnal server dan layar berasal dari teks yang sama, dan hasilnya seimbang untuk data contoh', async () => {
  const baca = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const layar = baca('web/app.js'), mesin = baca('server/mesin.js');
  for (const [dari, sampai] of [['/* ====== MESIN SIMULASI', 'window.SIM=SIM;'], ['window.__calcFx=(x,_calc)=>{', 'x.kursBuku='], ['window.__revalFx=(ds,vch,calcF)=>{', 'a.id-b.id)};']]) {
    const potong = layar.slice(layar.indexOf(dari), layar.indexOf(sampai, layar.indexOf(dari)));
    assert.ok(potong.length > 100 && mesin.includes(potong), dari);
  }
  const { journalsOf, sampleBook } = await import('../server/jurnal.mjs');
  const L = journalsOf(sampleBook(), 2026);
  assert.ok(L.length > 300);
  for (const x of L) assert.ok(Math.abs(x.J.reduce((a, l) => a + l[1] - l[2], 0)) < 1, x.vch);
});

/* ---------- izin baca ---------- */
const RAHASIA = ['Budi Santoso', '3201010101800004', 'Gaji Budi November', 'Kasir toko', 'K/1 rahasia'];
const isiGaji = {
  pegawai: [{ n: 'Budi Santoso', nik: '3201010101800004', ptkp: 'K/1', st: 'Tetap', pos: 'Kasir toko' }],
  mitra: [{ n: 'Budi Santoso', p: 'Karyawan', id: '3201010101800004' }, { n: 'PT Rekan', p: 'Pemasok', id: '0123456789012345' }],
  ext: { mitra: { 'PT Rekan': { alamat: 'Jalan Mawar 10', email: 'rekan@contoh.test' } } },
  g21: { 1: [{ n: 'BUDI SANTOSO', ptkp: 'K/1', b: 5000000 }] },
  bupot: { '1|PPh 21|Budi Santoso': { st: 'draft', riwayat: [{ ke: 'draft' }] } },
  docs: [jasa(1, { kat: '5311-01', mitra: 'Budi Santoso', ket: 'Gaji Budi November', pphJ: 'PPh 21', pphT: 0.05, lines: [{ brg: 'Gaji Budi November', qty: 1, harga: 5000000 }] }), jasa(2, { mitra: 'PT Rekan', ket: 'Antar barang oleh Budi Santoso' })],
  log: [{ t: '2026-11-01', u: 'Direktur dir', a: 'Membuat', d: 'Gaji Budi November' }]
};
uji('data gaji, identitas, dan catatan disamarkan sesuai peran, tetapi angka jurnalnya sama', async () => {
  const { dir, id } = await siapkan('dir', isiGaji);
  const { journalsOf } = await import('../server/jurnal.mjs');
  const asli = (await dir.baca(id)).book, jumlah = book => journalsOf(book, 2026).map(x => x.J);
  for (const role of ['ADMIN', 'MANAGER_FINANCE']) assert.deepEqual((await (await pegawai(dir, id, role)).baca(id)).book, asli, role);
  const staf = await pegawai(dir, id, 'STAFF_FINANCE'), luar = await pegawai(dir, id, 'PIHAK_LAIN');
  const [s, l] = [await staf.kirim('daftar'), await luar.kirim('daftar')];
  for (const r of [s, l]) for (const kata of [...RAHASIA, 'BUDI SANTOSO', 'Direktur dir']) assert.ok(!r.mentah.includes(kata), kata);
  assert.ok(s.mentah.includes('0123456789012345') && s.mentah.includes('Jalan Mawar 10'), 'staf butuh NPWP dan alamat lawan transaksi');
  for (const kata of ['0123456789012345', 'Jalan Mawar 10', 'rekan@contoh.test']) assert.ok(!l.mentah.includes(kata), kata);
  const samar = s.companies.find(c => c.id === id).book;
  assert.deepEqual(jumlah(samar), jumlah(asli));
  assert.equal(samar.docs[0].mitra, samar.pegawai[0].n);
  assert.equal(samar.g21[1][0].n.toLowerCase(), samar.pegawai[0].n.toLowerCase(), 'orang yang sama tetap dikenali layar');
  for (const aksi of ['cadangan', 'riwayat', 'pengguna', 'lampiran-kurang']) assert.equal((await staf.kirim(aksi, { id })).status, 403, aksi);
});

uji('peran terbatas menyimpan tanpa merusak bagian yang disamarkan, dan tidak bisa mengubahnya', async () => {
  const { dir, id } = await siapkan('dir', isiGaji), staf = await pegawai(dir, id, 'STAFF_FINANCE');
  const asli = (await dir.baca(id)).book, { book } = await staf.baca(id);
  const baru = { ...book, drafts: [jasa(3, { ket: `Titipan ${book.pegawai[0].n}` })], log: [{ t: '2026-11-05', u: 'Akun STAFF_FINANCE', a: 'Membuat', d: 'B-3' }, ...book.log] };
  assert.equal((await staf.kirim('simpan', { id, rev: 2, book: baru })).rev, 3);
  const kini = (await dir.baca(id)).book;
  assert.deepEqual({ ...kini, drafts: [], log: [] }, { ...asli, drafts: [], log: [] });
  assert.equal(kini.drafts[0].ket, 'Titipan Budi Santoso');
  assert.deepEqual(kini.log.map(x => x.d), ['B-3', 'Gaji Budi November']);
  /* menyimpan dua kali dari layar yang sama tidak menggandakan catatan */
  assert.equal((await staf.kirim('simpan', { id, rev: 3, book: { ...baru, drafts: [...baru.drafts, jasa(4)] } })).rev, 4);
  assert.deepEqual((await dir.baca(id)).book.log.map(x => x.d), ['B-3', 'Gaji Budi November']);
  const ubah = await staf.kirim('simpan', { id, rev: 4, book: { ...baru, pegawai: [], drafts: [...baru.drafts, jasa(4)] } });
  assert.deepEqual([ubah.status, ubah.error.code], [403, 'PERMISSION_DENIED']);
  const palsu = await staf.kirim('simpan', { id, rev: 4, book: { ...baru, drafts: [jasa(3, { ket: 'pegawai-0000AAAA' })] } });
  assert.match(palsu.error.message, /tersamar/);
  assert.equal((await staf.kirim('pulihkan', { backup: { companies: [], entities: [] } })).status, 403);
});

/* ---------- lampiran ---------- */
uji('lampiran: satu per satu, isi diperiksa, hanya untuk yang berhak, dan tidak tercampur antar perusahaan', async () => {
  const { dir, id } = await siapkan(), b = await siapkan('lain');
  const staf = await pegawai(dir, id, 'STAFF_FINANCE'), luar = await pegawai(dir, id, 'PIHAK_LAIN');
  const r = await staf.kirim('lampiran-simpan', { id, data: dataUrl(PNG) });
  assert.equal(r.hash, createHash('sha256').update(PNG).digest('hex'), r.mentah);
  assert.equal((await staf.kirim('lampiran-simpan', { id, data: dataUrl(PNG) })).url, r.url, 'berkas yang sama tidak disimpan dua kali');
  for (const [nama, data, status] of [['html menyamar', dataUrl(Buffer.from('<script>alert(1)</script>')), 415], ['svg', dataUrl(Buffer.from('<svg/>'), 'image/svg+xml'), 415], ['html', dataUrl(Buffer.from('<b>'), 'text/html'), 415],
    ['jenis ditukar', dataUrl(PNG, 'application/pdf'), 415], ['kosong', '', 415], ['terlalu besar', dataUrl(Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)])), 413]]) {
    const x = await staf.kirim('lampiran-simpan', { id, data });
    assert.equal(x.status, status, `${nama}: ${x.mentah.slice(0, 200)}`);
  }
  /* daftar faktur dari Coretax berupa Excel: diterima, dan selalu dikirim balik sebagai unduhan */
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', excel = await staf.kirim('lampiran-simpan', { id, data: dataUrl(Buffer.from('PK\x03\x04 xl/workbook.xml', 'latin1'), XLSX) });
  const unduh = await staf.ambil(excel.url);
  assert.deepEqual([unduh.status, unduh.headers.get('content-type'), unduh.headers.get('content-disposition')], [200, XLSX, 'attachment; filename="lampiran.xlsx"'], excel.mentah);
  const buka = await staf.ambil(r.url);
  assert.deepEqual([buka.status, buka.headers.get('content-type'), buka.headers.get('x-content-type-options')], [200, 'image/png', 'nosniff']);
  assert.match(buka.headers.get('content-security-policy'), /sandbox/);
  assert.ok(Buffer.from(await buka.arrayBuffer()).equals(PNG));
  assert.deepEqual([(await luar.ambil(r.url)).status, (await b.dir.ambil(r.url)).status, (await fetch(`${url}/${r.url}`)).status], [403, 403, 401]);
  assert.equal((await b.dir.kirim('lampiran-simpan', { id, data: dataUrl(PNG) })).status, 403);
  assert.equal((await dir.ambil(`api/app/lampiran?c=${id}&h=${'0'.repeat(64)}`)).status, 404);
  const simpan = (rev, bukti) => dir.kirim('simpan', { id, rev, book: buku(id, { docs: [jasa(1)], bukti: { 1: bukti } }) });
  assert.match((await simpan(1, { n: 'a.png', url: dataUrl(PNG) })).error.message, /diunggah lebih dulu/, 'berkas tidak boleh ikut di dalam buku');
  assert.match((await simpan(1, { n: 'a.png', url: 'x" onerror="alert(1)' })).error.message, /diunggah lebih dulu/);
  assert.match((await simpan(1, { n: 'a.png', url: r.url.replace(id, b.id) })).error.message, /diunggah lebih dulu/, 'lampiran perusahaan lain');
  assert.equal((await simpan(1, { n: 'a.png', url: r.url })).rev, 2);
  assert.equal((await simpan(2, undefined)).rev, 3);
  assert.equal((await dir.ambil(r.url)).status, 200, 'berkas lama tidak ikut terhapus');
});

uji('pemindahan dengan lampiran bisa dilanjutkan bila terputus', async () => {
  const dir = await orang().masuk('dir'), id = `p${randomUUID()}`, hash = createHash('sha256').update(PNG).digest('hex');
  const company = { id, companyId: id, schemaVersion: 1, nama: 'PT Pindah', npwp: '', bentukUsaha: 'PT', jenisUsaha: 'dagang', pkp: true, tahunBuku: 2026, periodePembukuan: 12, metodePembukuan: 'accrual',
    persediaan: { enabled: true, metode: 'periodic', penilaian: 'weighted_average' }, pengaturanPajak: { tarif: [] } };
  const kirim = book => dir.kirim('pindahkan', { company, entity: { id: `web-book:${id}`, companyId: id, entityType: 'web-book', schemaVersion: 1, rev: 1, book, taxHistory: [] } });
  assert.equal((await kirim(buku(id, { docs: [ju(1, [['1101-01', 10, 0], ['4511-01', 0, 8]])] }))).status, 422, 'jurnal timpang tidak dipindahkan');
  assert.ok(!(await dir.baca(id)), 'perusahaannya juga tidak terbentuk');
  const r = await kirim(buku(id, { docs: [jasa(1)], bukti: { 1: { n: 'a.png', type: 'image/png', url: `api/app/lampiran?c=${id}&h=${hash}` } } }));
  assert.deepEqual([r.status, r.lampiranKurang], [200, [hash]], r.mentah);
  assert.deepEqual((await dir.kirim('lampiran-kurang', { id })).kurang, [hash]);
  assert.equal((await dir.kirim('lampiran-simpan', { id, data: dataUrl(PNG) })).hash, hash);
  assert.deepEqual((await dir.kirim('lampiran-kurang', { id })).kurang, []);
});

/* ---------- bentrok simpan ---------- */
uji('bentrok simpan: perubahan digabung tanpa menimpa milik orang lain', async () => {
  const { applyAgain, sameBook } = await import('../web/gabung.mjs');
  const dasar = { nid: 2, docs: [jasa(1), jasa(2)], drafts: [], mitra: [], setup: { nama: 'PT' }, bukti: {}, log: [{ d: 'lama' }] };
  const saya = { ...dasar, nid: 3, docs: [jasa(1, { ket: 'saya' }), jasa(2, { ket: 'saya' })], drafts: [jasa(3, { no: 'SAYA' })], bukti: { 3: { n: 'saya.png' } }, setup: { nama: 'PT', pkp: false }, log: [{ d: 'catatan saya' }, { d: 'lama' }] };
  const lain = { ...dasar, nid: 3, docs: [jasa(1), jasa(2, { ket: 'orang lain' })], drafts: [jasa(3, { no: 'LAIN' })], setup: { nama: 'PT Baru' }, log: [{ d: 'catatan lain' }, { d: 'lama' }] };
  const { book, failed } = applyAgain(dasar, saya, lain);
  assert.deepEqual(book.drafts.map(d => [d.id, d.no]), [[3, 'LAIN'], [4, 'SAYA']], 'dua transaksi bernomor internal sama tidak saling menimpa');
  assert.deepEqual(book.bukti, { 4: { n: 'saya.png' } });
  assert.deepEqual([book.docs.find(d => d.id === 1).ket, book.docs.find(d => d.id === 2).ket], ['saya', 'orang lain']);
  assert.deepEqual(failed, ['Biaya · B-2 · PT Jasa']);
  assert.deepEqual(book.setup, { nama: 'PT Baru', pkp: false });
  assert.deepEqual([book.nid, book.log.map(x => x.d)], [4, ['catatan saya', 'catatan lain', 'lama']]);
  assert.ok(sameBook(saya, JSON.parse(JSON.stringify(saya))) && !sameBook(saya, lain));
  /* menyetujui draf yang tidak disentuh orang lain */
  const setuju = applyAgain({ docs: [], drafts: [jasa(9)] }, { docs: [jasa(9)], drafts: [] }, { docs: [jasa(1)], drafts: [jasa(9)] });
  assert.deepEqual([setuju.book.docs.map(d => d.id), setuju.book.drafts.length, setuju.failed.length], [[1, 9], 0, 0]);
});

/* ---------- AI ---------- */
const nota = (extra = {}, luar = {}) => ({ vendor: { name: 'Toko Uji' }, invoice_metadata: { invoice_number: 'N1', date: '2026-11-02' }, transaction: { jenis: 'Biaya', kat: '', lunas: true, memo: 'uji', ...extra },
  financial_summary: { subtotal: 1000, total_amount: 1000 }, items: [{ sku_or_name: 'A', quantity: 1, unit_price: 1000, total_price: 1000 }], audit_notes: { confidence_level: 'HIGH', confidence_score: 95, anomaly_detected: 'Tidak ditemukan anomali.' }, ...luar });
const scan = (o, data = {}) => o.kirim('', { dataUrl: dataUrl(PNG), categories: { Biaya: ['5317-01 Jasa'] }, year: 2026, ...data }, '/api/ai/scan-nota');

test('cara bayar dari nota: tunai, transfer, tempo pasti; kartu dan QRIS ikut setelan; yang tidak jelas dikosongkan', async () => {
  const ai = require('../ai.js'), { scanToForm } = await import('../web/bridge.mjs');
  const cara = (extra, setelan) => scanToForm(ai.normalizeScanResult(nota(extra), { categories: { Biaya: ['5317-01 Jasa'] }, year: 2026 }), setelan).cara;
  assert.deepEqual([cara({ metode_bayar: 'tunai' }), cara({ metode_bayar: 'Cash' }), cara({ metode_bayar: 'transfer' }), cara({ metode_bayar: 'tempo', lunas: false }), cara({ lunas: false })], ['Kas', 'Kas', 'Bank', 'Kredit', 'Kredit']);
  for (const metode_bayar of ['kartu_debit', 'kartu_kredit', 'qris', 'ewallet', 'tidak_jelas', 'barter', '', undefined]) assert.equal(cara({ metode_bayar }), '', String(metode_bayar));
  assert.equal(cara({ metode_bayar: 'tunai', lunas: false }), '', 'isi yang bertentangan tidak ditebak');
  assert.deepEqual([cara({ metode_bayar: 'kartu_debit' }, { debit: 'Bank' }), cara({ metode_bayar: 'ewallet' }, { qris: 'Bank' }), cara({ metode_bayar: 'kartu_kredit' }, { kartuKredit: 'Kredit' }), cara({ metode_bayar: 'qris' }, { qris: 'ngawur' })], ['Bank', 'Bank', 'Kredit', '']);
  assert.match(ai.buildScanNotaPrompt({ categories: {}, year: 2026 }), /tidak_jelas/);
});

uji('AI di server: gagal, lambat, dan jawaban rusak dilaporkan apa adanya; hasilnya tidak pernah menulis ke buku', async () => {
  const { dir, id } = await siapkan(), staf = await pegawai(dir, id, 'STAFF_FINANCE');
  balasAi = async () => jawabAi(nota({ metode_bayar: 'tunai' }));
  const dua = await Promise.all([scan(staf), scan(staf)]); /* permintaan ganda */
  assert.deepEqual(dua.map(r => [r.status, r.data.metodeBayar]), [[200, 'tunai'], [200, 'tunai']]);
  panggilanAi = 0;
  balasAi = async () => new Response('{"error":{"message":"overloaded kunci-uji-rahasia"}}', { status: 503 });
  const sibuk = await scan(staf);
  assert.ok(sibuk.status >= 500 && !sibuk.mentah.includes('kunci-uji-rahasia'), sibuk.mentah);
  assert.equal(panggilanAi, 2, 'percobaan ulang terbatas');
  balasAi = (u, o) => new Promise((ok, gagal) => { o.signal.addEventListener('abort', () => gagal(Object.assign(new Error('aborted'), { name: 'AbortError' }))); });
  assert.equal((await scan(staf)).status, 504);
  balasAi = async () => jawabAi('maaf, tidak bisa');
  assert.ok((await scan(staf)).status >= 400);
  balasAi = async () => new Response('{"error":{"message":"API key not valid"}}', { status: 401 });
  const salahKunci = await scan(staf);
  assert.ok(salahKunci.status >= 400 && !salahKunci.mentah.includes('kunci-uji-rahasia'));
  assert.equal((await scan(staf, { dataUrl: dataUrl(Buffer.from('<html>'), 'image/png') })).error.code, 'INVALID_IMAGE');
  assert.equal((await scan(orang())).status, 401);
  assert.ok(!catatan.join('\n').includes('kunci-uji-rahasia'), 'kunci tidak masuk catatan server');
  const { rev, book } = await dir.baca(id);
  assert.deepEqual([rev, book.docs.length, book.drafts.length], [1, 0, 0]);
});

uji('batas AI harian untuk semua akun', async () => {
  const { createAppApi } = await import('../server/app-api.mjs');
  const { dir } = await siapkan();
  await pool.query("DELETE FROM akpajak.counters WHERE key = 'ai:semua'");
  const api = createAppApi({ env: { AI_DAILY_LIMIT: '2' }, pool, hosted: true });
  const r = await dir.kirim('masuk', { username: n('dir'), password: SANDI });
  assert.equal(r.status, 200);
  const cookie = (await fetch(`${url}/api/app/masuk`, { method: 'POST', headers: { Origin: url, 'X-Real-Ip': '10.3.3.3' }, body: JSON.stringify({ username: n('dir'), password: SANDI }) })).headers.get('set-cookie').split(';')[0];
  const hasil = [];
  for (let i = 0; i < 3; i++) hasil.push(await api.authorizeAi({ headers: { cookie } }));
  assert.deepEqual([hasil[0], hasil[1], hasil[2].status, hasil[2].message], [null, null, 429, 'Jatah AI hari ini sudah habis.']);
});

uji('hasil scan harus lewat kotak verifikasi walaupun pengirimnya boleh menyetujui', async () => {
  const { dir, id } = await siapkan(), doc = jasa(1, { src: 'Scan nota', yakin: 99 });
  assert.match((await dir.kirim('simpan', { id, rev: 1, book: buku(id, { docs: [doc] }) })).error.message, /Kotak verifikasi/);
  assert.equal((await dir.kirim('simpan', { id, rev: 1, book: buku(id, { drafts: [doc] }) })).rev, 2);
  assert.equal((await dir.kirim('simpan', { id, rev: 2, book: buku(id, { docs: [doc] }) })).rev, 3);
});
