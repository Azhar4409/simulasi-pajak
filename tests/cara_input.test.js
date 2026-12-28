'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { JENIS, susun, namaFile } = require('../web/minta-data.js');

test('permintaan data tersedia untuk semua jenis dan memakai tahun buku', () => {
  assert.deepEqual(JENIS.map(j => j.k), ['A', 'B', 'C']);
  for (const { k } of JENIS) {
    const S = susun(k, 2024, 'CV Contoh'), teks = JSON.stringify(S);
    assert.equal(S[0].nama, 'Daftar permintaan');
    assert.ok(!/\{[YL]\}/.test(teks), 'tahun belum diganti');
    assert.ok(teks.includes('2024') && teks.includes('2023'));
    assert.ok(S.every(s => s.nama.length <= 31 && s.lebar.length === (s === S[0] ? 7 : s.baris[0].length)));
    /* setiap sheet contoh yang disebut di keterangan benar-benar ada */
    for (const [, n] of teks.matchAll(/di sheet ([A-Z][a-z ]+)"/g)) assert.ok(S.some(s => s.nama === n), k + ' ' + n);
  }
  assert.throws(() => susun('Z', 2024, ''));
  assert.equal(namaFile('A', 2024, 'CV A/B: C'), 'Permintaan data CV A B C 2024 (A).xlsx');
});
test('contoh jurnal memakai kolom yang dikenali Upload GL dan seimbang', () => {
  const [h, ...b] = susun('A', 2024, '').find(s => s.nama === 'Jurnal').baris;
  assert.deepEqual(h.slice(0, 7), ['Tanggal', 'No Bukti', 'Kode Akun', 'Nama Akun', 'Keterangan', 'Debit', 'Kredit']);
  const t = i => b.reduce((s, r) => s + (+r[i] || 0), 0);
  assert.equal(t(5), t(6));
});
test('hanya Direktur yang boleh menampilkan lagi Isi form dan Scan', async () => {
  const { requiredPermissions } = await import('../src/core/index.mjs');
  const { ROLES, roleHasPermission } = await import('../src/core/permissions.mjs');
  const book = { setup: {}, docs: [], drafts: [] };
  assert.ok(requiredPermissions(book, { ...book, caraInput: { form: true } }).includes('input-method:manage'));
  assert.deepEqual(Object.values(ROLES).filter(r => roleHasPermission(r, 'input-method:manage')), [ROLES.DIREKTUR]);
});

/* nota lama dari Saldo awal: potongan fungsi yang sama dengan layar */
test('nota saldo awal dikenali per nomor, pembayaran "Saldo awal" mengurangi nota terlama dulu', () => {
  const app = require('node:fs').readFileSync(require('node:path').join(__dirname, '../web/app.js'), 'utf8').replace(/\r\n/g, '\n');
  const isi = app.slice(app.indexOf('function notaAwal('), app.indexOf("PG['terima-bayar']=", app.indexOf('function notaAwal(')));
  const buat = (docs, DRAFT = []) => new Function('docs', 'DRAFT', 'SS', 'SA', isi + ';return {notaAwal,bayarAwal,saldoAwalSisa}')(docs, DRAFT, () => ({ saInv: [{ j: 'Piutang', mitra: 'PT A', no: 'L-2', tgl: '2025-12-20', v: 300 }, { j: 'Piutang', mitra: 'PT B', no: 'L-1', tgl: '2025-11-01', v: 100 }, { j: 'Utang', mitra: 'PT C', no: 'U-1', tgl: '2025-12-01', v: 50 }] }), { '1122-01': 400, '2102-01': -50 });
  const sisa = (m, d) => m.notaAwal('Terima', d).map(x => [x.no, x.mitra, x.sisa]), t = (ref, total, jenis = 'Terima') => ({ jenis, ref, total });
  assert.deepEqual(sisa(buat([])), [['L-1', 'PT B', 100], ['L-2', 'PT A', 300]]);
  const m = buat([t('L-2', 120), t('Saldo awal', 130), t('INV-9', 999), t('U-1', 20, 'Bayar')], [t('L-2', 50)]);
  assert.deepEqual(sisa(m), [['L-1', 'PT B', 0], ['L-2', 'PT A', 150]]);
  assert.deepEqual(sisa(m, true)[1], ['L-2', 'PT A', 100]);
  assert.deepEqual([m.saldoAwalSisa('Terima'), m.saldoAwalSisa('Bayar')], [150, 30]);
  assert.deepEqual([t('L-2', 1), t('INV-9', 1), t('U-1', 1), t('U-1', 1, 'Bayar')].map(m.bayarAwal), [true, false, false, true]);
  /* nomor yang dipakai lagi oleh penjualan tahun ini bukan nota lama */
  assert.deepEqual(sisa(buat([{ jenis: 'Penjualan', no: 'L-1' }])), [['L-2', 'PT A', 300]]);
});

test('teks contoh Toko Sinar Jaya tidak tampil di perusahaan lain', () => {
  const app = require('node:fs').readFileSync(require('node:path').join(__dirname, '../web/app.js'), 'utf8');
  assert.doesNotMatch(app, /<b>Halo, Toko Sinar Jaya|sampai tanggal 14/);
  assert.match(app, /pid!=='contoh'\?window\.__waPesan\(\)/); assert.match(app, /pid!=='contoh'\?window\.__portalStatus\(\)/);
});

/* potongan ujiList dan stok di file yang sama ada di web/app.js hasil rakitan */
test('Ringkasan uji memakai data Monitoring, dan upload Terima mengenal PPh yang dipotong pelanggan', () => {
  const app = require('node:fs').readFileSync(require('node:path').join(__dirname, '../web/app.js'), 'utf8').replace(/\r\n/g, '\n');
  const isi = app.slice(app.indexOf('function ujiList('), app.indexOf('function eqCause('));
  const uji = (MR, ind, cells = [{ m: 1, st: 'OK' }]) => new Function('ekual', 'sanksi', 'badan', 'E', 'pered', 'window', 'rp', 'inPer', 'BLNL', 'cntBad', 'Sp2dk', isi + ';return ujiList()')(() => Array.from({ length: 5 }, () => ({ cells })), () => ({ lapor: [], bayar: [] }), () => ({ p29: 0 }), () => ({}), () => ({ buku: 0, spt: 0 }), { __ambang: () => 1000, __monitorRows: () => MR, __indikasiSp2dk: () => [] }, String, () => true, ['Januari'], () => 0, { ringkas: () => ind });
  const st = L => Object.fromEntries(L.map(u => [u[1], u[2]]));
  assert.deepEqual(st(uji([], { skor: 0, tinggi: 0 })), { 'U-2': 'OK', 'U-3': 'OK', 'U-4': 'OK', 'U-5': 'OK', 'L-1': 'OK', 'S-2': 'OK', 'L-7': 'OK', 'U-7': 'OK' });
  const L = uji([{ jalur: 'lapor', n: 'SPT Masa PPN', m: 2, st: 'lewat', sanksi: 500 }, { jalur: 'setor', n: 'PPh 25', m: 2, st: 'telat', sanksi: 40 }, { jalur: 'lapor', n: 'SPT Masa PPh 21/26', m: 1, st: 'lewat', sanksi: 100 }], { skor: 25, tinggi: 1 }, [{ m: 1, st: 'BELUM' }]);
  assert.deepEqual([st(L)['U-3'], st(L)['U-4'], st(L)['L-1'], st(L)['S-2'], st(L)['U-7']], ['BELUM', 'BELUM', 'PERIKSA', 'PERIKSA', 'PERIKSA']);
  assert.match(L[4][3], /^2 SPT belum dilapor, perkiraan sanksi Rp600$/);
  assert.match(app, /'No bukti potong dari pelanggan'\];window\.__UPCOLS/);
});
