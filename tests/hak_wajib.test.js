'use strict';
/* Hak dan kewajiban per transaksi: akun menentukan pajak, lalu dibandingkan dengan yang sudah dijurnal. Semua data di sini fiktif. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ctx = vm.createContext({ console });
ctx.window = ctx;
for (const f of ['tax.js', 'web/pajak-inti.js', 'web/hak-wajib.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f });
/* hasil dari konteks lain disalin supaya bisa dibandingkan dengan deepEqual */
const salin = v => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);
const HW = Object.fromEntries(['susun', 'ringkas', 'tanya', 'bawaan', 'usulan', 'perMasa', 'kurangBayar'].map(k => [k, (...a) => salin(ctx.HakWajib[k](...a))]));

const CI = { '5315-02': { a: '5315-02', pph: 'PPh 4(2) sewa tanah/bangunan 10% – BPPU', kop: '28-403-02' }, '5317-01': { a: '5317-01', pph: 'PPh 23 jasa 2% – BPPU; PPh 21 bila tenaga ahli orang pribadi', kop: '' }, '5317-01-02': { a: '5317-01-02', pph: 'PPh 23', kop: '24-104-07' } };
const l = (app, v, nm = app, kode = app) => ({ key: kode, kode, nm, app, v, ci: CI[app] || { a: app } });
let nid = 0;
const doc = (tgl, ket, L, o = {}) => ({ id: ++nid, tgl, vch: 'V' + nid, nama: '', ket, L, T: {}, jurnal: true, ...o });
const satu = (docs, o = {}) => HW.susun({ docs, ...o });

test('sewa bangunan tanpa jurnal PPh tetap muncul sebagai kewajiban', () => {
  const H = satu([doc('2026-01-05', 'Sewa kantor', [l('5315-02', 50e6, 'Sewa Bangunan'), l('1101-02', -50e6)])]);
  const [r] = H.rows;
  assert.deepEqual([r.pj, r.t, r.seh, r.dij, r.belum, r.st], ['PPh 4(2)', 10, 5e6, 0, 5e6, 'pasti']);
  assert.equal(r.nama, '', 'nama tidak ditebak dari keterangan');
  assert.deepEqual(HW.ringkas(H.rows).map(o => [o.pj, o.seh, o.dij, o.belum]), [['PPh 4(2)', 5e6, 0, 5e6]]);
});

test('pajak yang sudah dijurnal mengurangi, dan kurang sebagian tetap terlihat', () => {
  const buat = p => satu([doc('2026-01-05', 'Sewa', [l('5315-02', 50e6), l('1101-02', p - 50e6), l('2191-06', -p)], { T: { 42: p } })]).rows[0];
  assert.deepEqual([buat(5e6).dij, buat(5e6).belum], [5e6, 0]);
  assert.deepEqual([buat(3e6).dij, buat(3e6).belum], [3e6, 2e6]);
  assert.deepEqual([buat(6e6).belum, buat(6e6).lebih], [0, 1e6]);
});

test('akun bercampur ditanyakan dan tidak dihitung sampai dipilih', () => {
  const x = doc('2026-02-01', 'Pembayaran', [l('5317-01', 10e6, 'Jasa Profesional')]);
  let H = satu([x]);
  assert.equal(H.rows[0].st, 'tanya');
  assert.equal(HW.ringkas(H.rows).length, 0);
  assert.equal(HW.tanya(H.rows)[0].v, 10e6);
  H = satu([x], { peta: { '5317-01': '23j' } });
  assert.deepEqual([H.rows[0].pj, H.rows[0].belum], ['PPh 23', 2e5]);
  assert.equal(satu([x], { peta: { '5317-01': 'tidak' } }).rows.length, 0);
});

test('kata jasa di akun bahan ditanyakan, pembelian biasa dan jasa giro tidak', () => {
  const H = satu([doc('2026-02-01', 'Beli pasir', [l('5022-01', 5e6, 'Pembelian Bahan Baku')]), doc('2026-02-02', 'Jasa potong besi', [l('5022-01', 3e6, 'Pembelian Bahan Baku')]), doc('2026-02-03', 'Pajak jasa giro', [l('5399-03', 1e4)])]);
  assert.deepEqual(H.rows.map(r => [r.ket, r.st, r.kata]), [['Jasa potong besi', 'tanya', 'jasa']]);
});

test('jurnal pajak menentukan jenisnya bila akunnya bercampur', () => {
  const H = satu([doc('2026-02-01', 'Konsultan', [l('5317-01', 10e6), l('2191-05', -2e5)], { T: { 23: 2e5 } })]);
  assert.deepEqual([H.rows[0].st, H.rows[0].k, H.rows[0].belum], ['pasti', '23j', 0]);
  const B = satu([doc('2026-02-01', 'Bunga', [l('5316-01', 10e6), l('2191-05', -15e5)], { T: { 23: 15e5 } })]);
  assert.equal(B.rows[0].k, '23b');
});

test('pengecualian per transaksi menyimpan alasan dan tidak dijumlahkan', () => {
  const x = doc('2026-01-05', 'Sewa', [l('5315-02', 50e6)]), y = doc('2026-01-06', 'Sewa', [l('5315-02', 10e6)]);
  const H = satu([x, y], { trx: { [x.id]: { nama: 'PT Contoh', p: { '5315-02': { k: 'tidak', al: 'Punya SKB' } } } } });
  assert.deepEqual([H.rows[0].st, H.rows[0].al, H.rows[0].nama], ['kecuali', 'Punya SKB', 'PT Contoh']);
  assert.equal(HW.ringkas(H.rows)[0].seh, 1e6);
});

test('PPh 21 tanpa rincian pegawai: kewajiban tampil, nilainya belum bisa dihitung', () => {
  const x = doc('2026-01-25', 'Gaji', [l('5311-01', 30e6)], { g21: { '5311-01': null } });
  const o = HW.ringkas(satu([x]).rows)[0];
  assert.deepEqual([o.pj, o.kosong, o.seh, o.belum], ['PPh 21', 1, 0, 0]);
  assert.equal(satu([{ ...x, g21: { '5311-01': 6e5 } }]).rows[0].belum, 6e5);
});

test('PPN keluaran hanya untuk PKP; status kosong ditanyakan', () => {
  const x = doc('2026-01-28', 'Penjualan', [l('1122-01', 100e6), l('4002-01', -100e6)]);
  assert.deepEqual([satu([x], { pkp: true }).rows[0].seh, satu([x], { pkp: true }).rows[0].belum], [11e6, 11e6]);
  assert.equal(satu([x], { pkp: false }).rows.length, 0);
  assert.deepEqual([satu([x]).rows[0].st, satu([x]).rows[0].sebab], ['tanya', 'pkp']);
  assert.equal(satu([x], { pkp: true, pkpTgl: '2026-03-01' }).rows.length, 0);
  const e = satu([doc('2026-01-28', 'Ekspor', [l('4003-01', -1e6)])], { pkp: true }).rows[0];
  assert.deepEqual([e.k, e.seh, e.t], ['eks', 0, 0]);
});

test('pemakaian sewa dibayar di muka tidak dihitung dua kali', () => {
  const H = satu([doc('2026-01-02', 'Bayar sewa setahun', [l('1421-02', 12e6, 'Sewa Gudang/Toko Dibayar di Muka'), l('1101-02', -12e6)]), doc('2026-01-31', 'Beban sewa Januari', [l('5315-02', 1e6), l('1421-02', -1e6)])]);
  assert.deepEqual(H.rows.map(r => [r.app, r.seh]), [['1421-02', 1.2e6]]);
});

test('jurnal pajak terpisah: belum dikenal, lalu dipasangkan', () => {
  const x = doc('2026-01-05', 'Sewa', [l('5315-02', 50e6)]), t = doc('2026-01-31', 'PPh sewa', [l('1124-01', 5e6), l('2191-06', -5e6)], { T: { 42: 5e6 } });
  let H = satu([x, t]);
  assert.deepEqual([H.lepas.length, H.lepas[0].v, H.rows[0].belum], [1, 5e6, 5e6]);
  H = satu([x, t], { trx: { [t.id]: { ke: x.id } } });
  assert.deepEqual([H.lepas.length, H.rows.length, H.rows[0].belum], [0, 1, 0]);
  /* usulan yang dibuat dari halaman ini terpasang sendiri dan bebannya tidak dianggap jasa baru */
  H = satu([x, { ...t, hkw: true, ke: x.id, ket: 'PPh 4(2) atas jasa', L: [l('5399-03', 5e6), l('2191-06', -5e6)] }]);
  assert.deepEqual([H.lepas.length, H.rows.length, H.rows[0].belum], [0, 1, 0]);
});

test('jurnal balik membatalkan kewajibannya', () => {
  const o = HW.ringkas(satu([doc('2026-01-05', 'Sewa', [l('5315-02', 50e6)]), doc('2026-01-31', 'Balik', [l('5315-02', -50e6)], { balik: true })]).rows)[0];
  assert.deepEqual([o.dasar, o.seh, o.belum], [0, 0, 0]);
});

test('dua beban sejenis dalam satu jurnal: jumlah yang dijurnal tetap utuh', () => {
  const H = satu([doc('2026-01-05', 'Hukum', [l('5317-01-02', 3333333, 'A', 'A'), l('5317-01-02', 6666667, 'B', 'B')], { T: { 23: 200001 } })]);
  assert.equal(H.rows.reduce((s, r) => s + r.dij, 0), 200001);
  assert.equal(H.rows.reduce((s, r) => s + r.belum, 0), 0);
});

test('PPh dipotong pelanggan: tercatat dihitung, pendapatan jasa tanpa potongan ditanyakan', () => {
  const p = L => satu([doc('2026-01-05', 'Jasa', [l('4004-01', -10e6, 'Pendapatan Jasa')], { dipotong: L })], { pkp: false }).rows[0];
  assert.deepEqual([p([]).st, p([]).sebab], ['tanya', 'potong']);
  assert.deepEqual([p([{ k: 'h23', v: 2e5 }]).pj, p([{ k: 'h23', v: 2e5 }]).dij, p([{ k: 'h23', v: 2e5 }]).belum], ['PPh 23 dipotong pelanggan', 2e5, 0]);
});

test('nama akun klien ikut menentukan bawaan', () => {
  const b = (app, nama, ci) => HW.bawaan({ app, nama, ci: ci || {} });
  assert.equal(b('5399-03', 'Biaya Sewa Mobil'), '23s');
  assert.equal(b('5399-03', 'Biaya Sewa Kantor'), '42s');
  assert.equal(b('5399-03', 'Biaya Sewa'), '?');
  assert.equal(b('5317-01', 'Jasa Konsultan Pajak', CI['5317-01-02']), '23j');
  assert.equal(b('5399-03', 'Beban Pajak'), '');
  assert.equal(b('5050-01', 'Upah, Bahan & Keperluan Pabrik'), '?');
  assert.equal(b('5316-01', 'Bunga Bank', { a: '5316-01', pph: 'PPh 23 bunga non-bank 15%', kop: '24-102-01' }), '');
  assert.equal(b('5316-01', 'Bunga Pinjaman', { a: '5316-01', pph: 'PPh 23 bunga non-bank 15%', kop: '24-102-01' }), '?');
  assert.equal(b('5311-01', 'Gaji'), '21');
  assert.equal(b('5314-01', 'Penyusutan alat sewa'), '');
  assert.equal(b('5022-01', 'Pembelian Bahan Baku'), '');
  assert.equal(b('2102-01', 'Utang sewa kantor'), '');
});

test('usulan jurnal seimbang: utang dikurangi, yang lunas sesuai pilihan', () => {
  const r = { pj: 'PPh 23', belum: 2e5 };
  assert.deepEqual(HW.usulan(r, [['5317-01', 10e6, 0], ['2102-01', 0, 10e6]], ''), { jl: [['2102-01', 2e5, 0], ['2191-05', 0, 2e5]], utang: true });
  assert.equal(HW.usulan(r, [['1101-02', 0, 10e6]], 'tagih').jl[0][0], '1124-01');
  assert.equal(HW.usulan(r, [['1101-02', 0, 10e6]], 'beban').jl[0][0], '5399-03');
  assert.equal(HW.usulan({ pj: 'PPN keluaran', belum: 11e5 }, [['1122-01', 10e6, 0]], '').jl[0][0], '1122-01');
  assert.equal(HW.usulan({ pj: 'PPh 25', belum: 1 }, [], ''), null);
});

test('jurnal susulan membawa dasar pengenaan ke SPT', () => {
  const PI = ctx.PajakInti, x = { jenis: 'Lain', sub: 'Jurnal koreksi', tgl: '2026-01-05', ket: 'PPh 23 atas jasa', jl: [['5399-03', 2e5, 0], ['2191-05', 0, 2e5]] };
  const h = PI.bacaDokumen({ ...x, hkw: { pj: 'PPh 23', dpp: 10e6, trx: 1 } });
  assert.deepEqual(salin(h.pph).map(p => [p.jenis, p.dpp, p.pph]), [['PPh 23', 10e6, 2e5]]);
  assert.equal(h.ragu.length, 0);
});

test('keputusan pajak dari dua orang digabung per transaksi', async () => {
  const { applyAgain } = await import('../web/gabung.mjs');
  const dasar = { docs: [], drafts: [], pajakTrx: {}, petaPajak: {} };
  const { book, failed } = applyAgain(dasar, { ...dasar, pajakTrx: { 1: { nama: 'A' } }, petaPajak: { X: '23j' } }, { ...dasar, pajakTrx: { 2: { nama: 'B' } }, petaPajak: { Y: '42s' } });
  assert.deepEqual([book.pajakTrx, book.petaPajak, failed], [{ 1: { nama: 'A' }, 2: { nama: 'B' } }, { X: '23j', Y: '42s' }, []]);
});

test('kekurangan per masa: hanya yang pasti, dan jurnal yang belum dipasangkan tidak dihitung dua kali', () => {
  const H = satu([doc('2026-01-05', 'Sewa', [l('5315-02', 50e6)]), doc('2026-02-05', 'Sewa', [l('5315-02', 20e6)]), doc('2026-02-06', 'Campur', [l('5317-01', 9e6, 'Jasa Profesional')]), doc('2026-01-31', 'PPh sewa', [l('1124-01', 3e6), l('2191-06', -3e6)], { T: { 42: 3e6 } }), doc('2026-02-25', 'Gaji', [l('5311-01', 5e6)])]);
  const P = HW.perMasa(H.rows, H.lepas, r => +r.tgl.slice(5, 7));
  assert.deepEqual([P['PPh 4(2)'][1].belum, P['PPh 4(2)'][2].belum], [2e6, 2e6]);
  assert.equal(P['PPh 23'], undefined);
  assert.deepEqual([P['PPh 21'][2].kosong, P['PPh 21'][2].belum], [1, 0]);
});

test('PPN kurang bayar memakai kompensasi masa sebelumnya', () => {
  assert.deepEqual(HW.kurangBayar([0, 10, 50, 30], [0, 30, 0, 0], 5).slice(0, 4), [0, 0, 25, 30]);
});

/* kartu bagian C memakai baris setoran Monitoring */
test('Pajak yang masih harus dibayar: sisa setoran, hitungan PPN, dan tunggakan masa sebelumnya', () => {
  const src = fs.readFileSync(path.join(__dirname, '../tools/addon-hakwajib.js'), 'utf8').replace(/\r\n/g, '\n');
  const isi = src.slice(src.indexOf('function kartuBayar('), src.indexOf('function halaman(key)'));
  const buat = (TX, PPNKB) => new Function('tot', 'jenisHal', 'TX', 'PPNKB', 'R', 'rp', 'n0', 'fd', 'esc', 'tbl', 'BLNL', 'SIM', isi + ';return kartuBayar')((L, k) => L.reduce((a, r) => a + (+r[k] || 0), 0), n => (/^PPN/.test(n) ? 'hk-ppn' : 'hk-' + n.slice(4, 6)), TX, PPNKB, Math.round, String, String, String, String, (h, r) => 'TABEL' + r.length, ['Januari', 'Februari'], { HARI: '2026-02-01' });
  const J = ['hk-ppn', 'PPN'], p = m => ({ dari: m, sampai: m, teks: 'M' + m }), b = (n, m, nilai, bayar) => ({ jalur: 'setor', n, m, nilai, bayar, kurang: nilai - bayar, due: '2026-0' + (m + 1) + '-28' });
  const f = buat({ ppnK: [0, 900, 100], ppnM: [0, 700, 400] }, [0, 200, 0]), B = [b('PPN', 1, 200, 0), b('PPh 21', 1, 50, 0), { jalur: 'lapor', n: 'SPT Masa PPN', m: 1, kurang: 0 }];
  let h = f('hk-ppn', J, p(1), B);
  assert.match(h, /<small>Masa M1<\/small><b>Rp200<\/b><span>Paling lambat disetor 2026-02-28/);
  assert.match(h, /PPN keluaran 900 − PPN masukan 700</);
  assert.match(f('hk-semua', null, p(1), B), /<b>Rp250<\/b>.*TABEL2$/s);
  h = f('hk-ppn', J, p(1), [b('PPN', 1, 200, 200)]);
  assert.match(h, /<b>Rp0<\/b><span>Sudah disetor semua/);
  assert.match(h, /sudah disetor 200/);
  h = f('hk-ppn', J, p(2), B);
  assert.match(h, /Tidak ada yang harus disetor.*Lebih bayar 300, dibawa ke masa berikutnya.*masa sebelumnya masih ada Rp200/s);
  assert.match(buat({ ppnK: [0, 900], ppnM: [0, 700] }, [0, 150])('hk-ppn', J, p(1), [b('PPN', 1, 150, 0)]), /lebih bayar masa sebelumnya 50/);
});

/* tab isinya untuk semua pajak, jadi di halaman per jenis pajak tidak ditampilkan */
test('Tab hanya tampil di halaman Seluruh, tidak di halaman per jenis pajak', () => {
  const src = fs.readFileSync(path.join(__dirname, '../tools/addon-hakwajib.js'), 'utf8'), i = src.indexOf('const _cbH=');
  const w = { __caraBar: (k, h) => `[${k}]<nav class="mtabs">tab</nav>` + h };
  new Function('window', 'SUBP', 'SEMUA', src.slice(i, src.indexOf('\n', i)))(w, { 'hk-semua': 'kewajiban', 'hk-ppn': 'kewajiban' }, 'hk-semua');
  assert.equal(w.__caraBar('hk-ppn', 'isi'), '[kewajiban]isi');
  assert.match(w.__caraBar('hk-semua', 'isi'), /mtabs/);
  assert.match(w.__caraBar('perkiraan-pajak', 'isi'), /^\[perkiraan-pajak\]<nav/);
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '../web/app.js'), 'utf8'), /Langkah pajak bulanan/);
});
