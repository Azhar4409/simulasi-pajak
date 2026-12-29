'use strict';
/* Pajak di tampilan web: memakai mesin sungguhan dari web/app.js (blok pertama), tax.js, dan web/pajak-inti.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const APP = read('web/app.js').replace(/\r\n/g, '\n');
const ENGINE = APP.slice(0, APP.indexOf('S=TahunBuku.sajikan(load()||')) + 'S=load()||Object.assign(genSeed(),{pid:"contoh"});rebuild();\n}';

function open(change, tahun) {
  const memory = {};
  const ctx = { console, setTimeout: () => 0, clearTimeout() {}, toast() {} };
  ctx.window = ctx;
  ctx.CoreLS = { get: k => (k in memory ? memory[k] : null), set: (k, v) => { memory[k] = v; }, del: k => { delete memory[k]; }, akun: { peran: 'kons', nama: 'Uji' }, harus() {}, hapus() {} };
  vm.createContext(ctx);
  ctx.TAHUN = tahun;
  for (const file of ['tax.js', 'web/pajak-inti.js', 'web/pph-badan.js', 'web/tahun-buku.js']) vm.runInContext(read(file), ctx, { filename: file });
  vm.runInContext(ENGINE, ctx, { filename: 'web/app.js' });
  const S = ctx.SIM.S;
  if (change !== 'contoh') {
    Object.assign(S, { pid: 'uji', docs: [], drafts: [], spt: [], aset: [], sa: {}, mitra: [], barang: [] });
    S.setup = { nama: 'PT Uji', npwp: '', metode: 'Periodik', bentuk: 'PT', pkp: true, pph25: 0 };
    if (change) change(S);
    ctx.SIM.rebuild();
  }
  return ctx;
}
let id = 0;
const line = (harga, extra = {}) => ({ brg: 'Barang', qty: 1, harga, ppn: false, ...extra });
const doc = (jenis, extra) => ({ id: ++id, jenis, tgl: '2026-08-10', mitra: 'PT Rekan', no: `N-${id}`, cara: 'Kredit', termin: 30, ...extra });
const gl = (jl, extra = {}) => ({ id: ++id, jenis: 'Lain', sub: 'Jurnal manual', pre: 'JU', src: 'Upload GL', tgl: '2026-08-10', mitra: '–', no: `GL-${id}`, ket: '', jl, ...extra });
const M = 8;
const plain = value => JSON.parse(JSON.stringify(value));

test('TAX-01 tarif PPN mengikuti tanggal transaksi dan berasal dari tax.js', () => {
  const { PajakInti } = open();
  const tarif = (tgl, mewah) => { const p = PajakInti.ppn(tgl, mewah); return [p.tarif, Math.round(p.tarif * p.frac * 1e4) / 1e4, p.aturan.id]; };
  assert.deepEqual(tarif('2022-03-31'), [10, 10, 'PPN_STD_2010']);
  assert.deepEqual(tarif('2022-04-01'), [11, 11, 'PPN_STD_2022']);
  assert.deepEqual(tarif('2024-12-31'), [11, 11, 'PPN_STD_2022']);
  assert.deepEqual(tarif('2025-01-01'), [12, 11, 'PPN_NL_2025']);
  assert.deepEqual(tarif('2026-08-10', true), [12, 12, 'PPN_LUX_2025']);
  assert.equal(PajakInti.ppn('2005-01-01'), null, 'tidak ada aturan = tidak ada tebakan');
});

test('TAX-01 jual, beli, dan biaya masuk rekap pajak masa yang benar', () => {
  const ctx = open(S => S.docs.push(
    doc('Penjualan', { kat: '4002-01', lines: [line(1000000, { ppn: true })] }),
    doc('Pembelian', { kat: '5001-01', lines: [line(400000, { ppn: true })] }),
    doc('Biaya', { kat: '5317-01', cara: 'Bank', pphJ: 'PPh 23', pphT: 0.02, lines: [line(500000)] }),
    doc('Penjualan', { kat: '4002-01', tgl: '2026-09-02', lines: [line(2000000, { ppn: true })] })
  ));
  const { TX, PPNKB } = ctx.SIM;
  assert.deepEqual([TX.dppK[M], TX.ppnK[M], TX.ppnM[M], TX.dpp23[M], TX.pph23[M]], [1000000, 110000, 44000, 500000, 10000]);
  assert.equal(PPNKB[M], 66000);
  assert.equal(TX.ppnK[9], 220000);
});

test('TAX-01 jurnal Upload GL dibaca mesin pajak: PPN keluaran, masukan, dan PPh', () => {
  const ctx = open(S => S.docs.push(
    gl([['1122-01', 1110000, 0], ['4002-01', 0, 1000000], ['2191-01', 0, 110000]]),
    gl([['5001-01', 400000, 0], ['1423-01', 44000, 0], ['2102-01', 0, 444000]]),
    gl([['5317-01', 500000, 0], ['2191-05', 0, 10000], ['1101-02', 0, 490000]]),
    gl([['5315-01', 1000000, 0], ['2191-06', 0, 100000], ['1101-02', 0, 900000]])
  ));
  const { TX, EM, PPNKB } = ctx.SIM;
  assert.deepEqual([TX.dppK[M], TX.ppnK[M], TX.dppM[M], TX.ppnM[M]], [1000000, 110000, 400000, 44000]);
  assert.deepEqual([TX.dpp23[M], TX.pph23[M], TX.dpp42[M], TX.pph42[M]], [500000, 10000, 1000000, 100000]);
  assert.equal(TX.pend[M], 1000000);
  assert.equal(PPNKB[M], 66000);
  assert.equal(-EM[M].bal['2191-01'], 66000, 'PPN masukan dipindahkan otomatis sekali');
  assert.equal(EM[M].bal['1423-01'] || 0, 0);
});

test('TAX-01 pemindahan PPN masukan yang sudah ada di jurnal unggahan tidak diulang', () => {
  const ctx = open(S => S.docs.push(
    gl([['1122-01', 1110000, 0], ['4002-01', 0, 1000000], ['2191-01', 0, 110000]]),
    gl([['5001-01', 400000, 0], ['1423-01', 44000, 0], ['2102-01', 0, 444000]]),
    gl([['2191-01', 44000, 0], ['1423-01', 0, 44000]], { tgl: '2026-08-31', ket: 'Pengkreditan PPN masukan masa Agustus' })
  ));
  const { TX, EM, PPNKB, SETOR } = ctx.SIM;
  assert.deepEqual([TX.ppnK[M], TX.ppnM[M], PPNKB[M]], [110000, 44000, 66000]);
  assert.equal(-EM[M].bal['2191-01'], 66000);
  assert.equal(EM[M].bal['1423-01'] || 0, 0);
  assert.equal(SETOR.length, 0);
});

test('TAX-01 setoran di jurnal unggahan mengurangi kewajiban hanya bila masanya disebut', () => {
  const sale = () => gl([['1122-01', 1110000, 0], ['4002-01', 0, 1000000], ['2191-01', 0, 110000]]);
  const jelas = open(S => S.docs.push(sale(), gl([['2191-01', 110000, 0], ['1101-02', 0, 110000]], { tgl: '2026-09-10', ket: 'Setor PPN masa Agustus' })));
  assert.deepEqual(plain(jelas.SIM.SETOR), [{ pajak: 'PPN', masa: 8, tgl: '2026-09-10', nilai: 110000, ntpn: '' }]);
  assert.equal(jelas.SIM.TX.ppnK[9], 0, 'setoran bukan PPN keluaran negatif');
  const kabur = open(S => S.docs.push(sale(), gl([['2191-01', 110000, 0], ['1101-02', 0, 110000]], { tgl: '2026-09-10', ket: 'Bayar pajak' })));
  assert.equal(kabur.SIM.SETOR.length, 0);
  assert.match(kabur.PajakInti.bacaDokumen(kabur.SIM.docs[1]).ragu.join(), /belum menyebut masa/);
});

test('TAX-01 jurnal tanpa pajak, jurnal penutup, dan bunga bank tidak menjadi pajak', () => {
  const ctx = open(S => S.docs.push(
    gl([['1101-02', 5000000, 0], ['3102-01', 0, 5000000]]),
    gl([['4002-01', 900000, 0], ['3200-01', 0, 900000]]),
    gl([['1101-02', 12000, 0], ['4511-01', 0, 12000]])
  ));
  const { TX } = ctx.SIM;
  for (const key of Object.keys(TX)) assert.equal(TX[key][M], 0, key);
});

test('TAX-01 retur dan jurnal koreksi mengurangi pajak; DPP campuran ditandai', () => {
  const ctx = open(S => S.docs.push(
    gl([['1122-01', 1110000, 0], ['4002-01', 0, 1000000], ['2191-01', 0, 110000]]),
    gl([['4011-01', 200000, 0], ['2191-01', 22000, 0], ['1122-01', 0, 222000]], { sub: 'Jurnal koreksi', src: 'Form' })
  ));
  assert.deepEqual([ctx.SIM.TX.dppK[M], ctx.SIM.TX.ppnK[M]], [800000, 88000]);
  const h = ctx.PajakInti.bacaJurnal({ tgl: '2026-08-10', jl: [['5001-01', 1000000, 0], ['1423-01', 44000, 0], ['2102-01', 0, 1044000]] });
  assert.deepEqual([h.ppnM.dpp, h.ppnM.ppn], [400000, 44000]);
  assert.match(h.ragu.join(), /dihitung balik/);
});

test('TAX-01 bukan PKP: PPN tidak dihitung dan SPT Masa PPN tidak diwajibkan', () => {
  const ctx = open(S => { S.setup.pkp = false; S.docs.push(gl([['1122-01', 1110000, 0], ['4002-01', 0, 1000000], ['2191-01', 0, 110000]])); });
  assert.equal(ctx.SIM.TX.ppnK[M], 0);
  assert.equal(ctx.SIM.TX.pend[M], 1000000);
  assert.equal(ctx.SIM.laporRows().filter(r => r.jenis === 'SPT Masa PPN').length, 0);
});

test('TAX-02 kewajiban lapor mengikuti keadaan perusahaan, bukan semua jenis PPh', () => {
  const ctx = open(S => { S.setup.pkpTgl = '2026-07-01'; S.docs.push(doc('Biaya', { kat: '5317-01', cara: 'Bank', pphJ: 'PPh 23', pphT: 0.02, lines: [line(500000)] })); });
  const st = (jenis, masa) => ctx.SIM.laporRows().find(r => r.jenis === jenis && r.masa === masa).st;
  assert.equal(st('SPT Masa PPh Unifikasi', 8), 'Belum lapor');
  assert.equal(st('SPT Masa PPh Unifikasi', 5), 'Tidak ada objek');
  assert.equal(st('SPT Masa PPh 21/26', 8), 'Tidak ada objek');
  assert.equal(st('SPT Masa PPN', 6), 'Tidak ada objek', 'sebelum pengukuhan PKP');
  assert.equal(st('SPT Masa PPN', 7), 'Belum lapor', 'PKP tetap lapor walau nihil');
});

test('TAX-01 bukti potong memakai jenis yang benar dan nomor tidak dikarang', () => {
  const ctx = open(S => S.docs.push(
    doc('Biaya', { kat: '5322-01', cara: 'Kas', pphJ: 'PPh 22', pphT: 0.015, lines: [line(1000000)] }),
    doc('Biaya', { kat: '5317-01', cara: 'Kas', pphJ: 'PPh 26', pphT: 0.2, nbp: '2601ABC', lines: [line(1000000)] }),
    gl([['5317-01', 500000, 0], ['2191-05', 0, 10000], ['1101-02', 0, 490000]])
  ));
  assert.deepEqual(plain(ctx.SIM.BUPOT.map(b => [b.jenis, b.no, b.pph])), [
    ['BPPU (PPh 22)', '(belum terbit)', 15000], ['BPNR (PPh 26)', '2601ABC', 200000], ['BPPU (PPh 23)', '(belum terbit)', 10000]
  ]);
});

test('TAX-01 kesiapan: jurnal unggahan tanpa nomor faktur atau nama partner ikut ditemukan', () => {
  const { PajakInti } = open();
  const beli = gl([['5001-01', 400000, 0], ['1423-01', 44000, 0], ['2102-01', 0, 444000]]), jasa = gl([['5317-01', 500000, 0], ['2191-05', 0, 10000], ['1101-02', 0, 490000]]);
  const nol = () => new Proxy({}, { get: () => Array(13).fill(0) });
  const rekap = x => (x === beli ? new Proxy({}, { get: (_, k) => Array(13).fill(k === 'ppnM' ? 44000 : 0) }) : nol());
  const cek = extra => Object.fromEntries(PajakInti.periksaKesiapan({ setup: {}, tahun: 2026, posisi: '2026-12-14', dokumen: [Object.assign(beli, extra), jasa], semua: [], draf: 0, mitra: [], belumPeta: [], masa: () => 8, rekap }).map(r => [r.kunci, r]));
  assert.equal(cek({}).faktur.status, 'PERHATIAN');
  assert.match(cek({}).identitas.isi, /tanpa nama/);
  assert.equal(cek({ nfp: '0400' }).faktur.status, 'OK');
});

test('TAX-02 PPN jasa luar negeri menjadi kewajiban sendiri dan lunas oleh setorannya', () => {
  const c = open(S => {
    S.docs.push(gl([['5317-01', 1000000, 0], ['1423-01', 120000, 0], ['2191-09', 0, 120000], ['1101-02', 0, 1000000]]));
  });
  const baris = () => c.SIM.bayarRows().find(r => r.pajak === 'PPN JLN');
  assert.equal(c.SIM.TX.jln[M], 120000);
  assert.equal(c.SIM.TX.ppnK[M], 0);
  assert.deepEqual([baris().v, baris().due, baris().st], [120000, '2026-09-15', 'Belum setor']);
  c.SIM.S.docs.push(gl([['2191-09', 120000, 0], ['1101-02', 0, 120000]], { tgl: '2026-09-10', ket: 'Setor PPN JLN masa Agustus 2026' }));
  c.SIM.rebuild();
  assert.deepEqual([baris().v, baris().paid, baris().st], [120000, 120000, 'Tepat waktu']);
  assert.equal(c.SIM.TX.jln[9], 0);
});

test('TAX-01 tarif PPh yang tidak ada di aturan ditandai', () => {
  const { PajakInti } = open();
  const biaya = (pphJ, pphT, tgl = '2026-08-10') => PajakInti.cekTarif({ jenis: 'Biaya', pphJ, pphT, tgl });
  assert.equal(biaya('PPh 23', 0.02).ok, true);
  assert.equal(biaya('PPh 23', 0.15).ok, true);
  assert.equal(biaya('PPh 23', 0.05).ok, false);
  assert.deepEqual(plain(biaya('PPh 23', 0.05).sah), [0.02, 0.15]);
  assert.equal(biaya('PPh 4(2)', 0.1).aturan.objectCode, 'SEWA_TB');
  assert.equal(biaya('PPh 21', 0.03), null, 'PPh 21 diperiksa per pegawai');
});

test('TAX-01 kesiapan data menemukan masalah nyata dan tidak menampilkan NPWP utuh', () => {
  const ctx = open(S => {
    S.setup.npwp = '0123456789012345'; S.setup.pkpTgl = '2026-08-15';
    const a = doc('Penjualan', { kat: '4002-01', lines: [line(1000000, { ppn: true })] });
    S.docs.push(a, { ...a, id: ++id }, doc('Biaya', { kat: '5317-01', pphJ: 'PPh 23', pphT: 0.05, lines: [line(1000000)] }), doc('Biaya', { kat: '5322-01', tgl: '2026-12-20', lines: [line(1)] }));
    S.drafts.push(doc('Biaya', { kat: '5322-01', lines: [line(1)] }));
  });
  const { SIM, PajakInti } = ctx, one = new Map();
  /* taxOf ada di blok mesin; rekap satu dokumen diambil dari TX setelah buku diisi satu dokumen */
  const rekap = x => { if (!one.has(x.id)) { const c = open(S => { S.docs.push(plain(SIM.S.docs.find(d => d.id === x.id))); }); one.set(x.id, c.SIM.TX); } return one.get(x.id); };
  const hasil = PajakInti.periksaKesiapan({ setup: SIM.S.setup, tahun: 2026, posisi: SIM.POS, dokumen: SIM.docs.filter(x => !x.auto), semua: SIM.S.docs, draf: 1, mitra: [], belumPeta: [], masa: x => +x.tgl.slice(5, 7), rekap });
  const st = Object.fromEntries(hasil.map(r => [r.kunci, r.status]));
  assert.deepEqual([st.npwp, st.pkp, st.luar, st.tarif, st.dobel, st.identitas, st.draf, st.buku], ['OK', 'PERIKSA', 'PERIKSA', 'PERIKSA', 'PERIKSA', 'PERHATIAN', 'PERHATIAN', 'OK']);
  assert.ok(!JSON.stringify(hasil.map(r => r.isi)).includes('0123456789012345'));
});

test('TAX-02 draf dan transaksi di luar tahun tidak dihitung; perusahaan tanpa transaksi aman', () => {
  const kosong = open(() => {});
  assert.ok(Object.values(kosong.SIM.TX).every(a => a.every(v => v === 0)));
  assert.equal(kosong.SIM.bayarRows().filter(r => r.v).length, 0);
  assert.ok(Number.isFinite(kosong.SIM.badan('2026-12-14').p29));
  const ctx = open(S => { S.drafts.push(doc('Penjualan', { kat: '4002-01', lines: [line(1000000, { ppn: true })] })); S.docs.push(doc('Penjualan', { kat: '4002-01', tgl: '2025-08-10', lines: [line(1000000, { ppn: true })] })); });
  assert.equal(ctx.SIM.TX.ppnK[M], 0);
});

test('Regresi data contoh: rekap pajak sama dengan akun pajak di setiap jurnal', () => {
  const ctx = open('contoh');
  const { SIM, PajakInti } = ctx;
  assert.equal(SIM.docs.filter(PajakInti.bebas).length, 0);
  for (let m = 1; m <= 12; m++) {
    const e = SIM.EM[m];
    assert.ok(Math.abs(e.aset - e.liab - e.ekuitas) < 1, `neraca masa ${m}`);
  }
  const kredit = (akun, m) => SIM.docs.filter(x => !x.auto && x.sub !== 'Bayar pajak' && +x.tgl.slice(5, 7) === m).flatMap(x => x.J).filter(j => j.a === akun).reduce((s, j) => s + j.k - j.d, 0);
  for (let m = 1; m <= 12; m++) {
    assert.equal(Math.round(kredit('2191-01', m)), Math.round(SIM.TX.ppnK[m]), `PPN keluaran ${m}`);
    assert.equal(Math.round(kredit('2191-05', m)), Math.round(SIM.TX.pph23[m]), `PPh 23 ${m}`);
    assert.equal(Math.round(-kredit('1423-01', m)), Math.round(SIM.TX.ppnM[m]), `PPN masukan ${m}`);
  }
});

test('mutasi akun pajak: saldo awal, bertambah, dibayar, dan pengurang lain sama dengan buku besar', () => {
  const { mutasiPajak } = open().PajakInti;
  const J = [['2191-01', 0, 110, 1, 'A'], ['1423-01', 40, 0, 1, 'B'], ['2191-01', 40, 0, 1, 'C'], ['1423-01', 0, 40, 1, 'C'], ['2191-01', 70, 0, 2, 'D'], ['1101-02', 0, 70, 2, 'D'], ['5311-01', 9, 0, 2, 'D']]
    .map(([a, d, k, m, vch]) => ({ a, d, k, m, vch }));
  const baca = (dari, sampai) => Object.fromEntries(mutasiPajak({ J, awal: { '2191-03': -500, '1101-02': 900 }, dari, sampai, masa: j => j.m, tampil: ['2191-04'] }).map(r => [r.a, [r.g, r.awal, r.tambah, r.bayar, r.lain, r.akhir].join()]));
  assert.deepEqual(baca(1, 1), { '1423-01': 'hak,0,40,0,40,0', '2191-01': 'wajib,0,110,0,40,70', '2191-03': 'wajib,500,0,0,0,500', '2191-04': 'wajib,0,0,0,0,0' });
  assert.equal(baca(2, 2)['2191-01'], 'wajib,70,0,70,0,0');
  assert.equal(baca(1, 2)['2191-01'], 'wajib,0,110,70,40,0');
});

test('sanksi: batas akhir pekan digeser, bunga per bulan kalender dan per setoran, paling lama 24 bulan', () => {
  const { SIM } = open();
  /* 15 Agustus 2026 Sabtu, 15 November 2026 Minggu, 15 Oktober 2026 Kamis */
  assert.deepEqual([7, 10, 9].map(m => SIM.due15(m)), ['2026-08-17', '2026-11-16', '2026-10-15']);
  assert.deepEqual([['2026-04-15', '2026-04-15'], ['2026-04-15', '2026-04-16'], ['2026-04-15', '2026-05-15'], ['2026-04-15', '2026-05-16'], ['2026-01-31', '2026-02-28'], ['2023-01-15', '2026-12-01']].map(([a, b]) => SIM.bulanTelat(a, b)), [0, 1, 1, 2, 1, 24]);
  const b = (ss, wajib = 10000000) => plain(SIM.bungaSetor(wajib, '2026-04-15', ss, '2026-07-01'));
  assert.deepEqual(b([{ tgl: '2026-04-10', nilai: 10000000 }]), { bayar: 0, sisa: 0, kurang: 0, bln: 0, blnBayar: 0 });
  /* 6 juta tepat waktu, 3 juta telat 1 bulan, 1 juta belum disetor 3 bulan; tarif KMK April 2026 0,98% */
  assert.deepEqual(b([{ tgl: '2026-05-10', nilai: 3000000 }, { tgl: '2026-04-15', nilai: 6000000 }]), { bayar: 29400, sisa: 29400, kurang: 1000000, bln: 3, blnBayar: 1 });
});

test('bunga memakai tarif KMK bulan jatuh tempo, dan pajak yang baru muncul di pembetulan masuk Pasal 8', () => {
  const { SIM, PajakInti: P } = open();
  assert.deepEqual(['2026-02-16', '2026-12-15'].map(d => P.tarifKMK(d).v), [0.0092, 0.0105]);
  assert.equal(P.tarifKMK('2027-01-15').pasti, false, 'bulan tanpa KMK ditandai perkiraan');
  /* tarif Februari tetap dipakai walau dibayar bulan Desember */
  assert.equal(SIM.bungaSetor(500000, '2026-02-16', [], '2026-12-29').sisa, 50600);
  const p = (...a) => plain(P.pisahPasal(...a)), s = [{ tgl: '2026-03-26', nilai: 500 * 1000 }, { tgl: '2026-03-10', nilai: 40000 }];
  assert.deepEqual(p(540000, 40000, s), { p9: { wajib: 40000, setoran: [{ tgl: '2026-03-10', nilai: 40000 }] }, p8: { wajib: 500000, setoran: [{ tgl: '2026-03-26', nilai: 500000 }] } });
  /* SPT belum dilapor, atau bedanya hanya pembulatan: semuanya Pasal 9 */
  assert.deepEqual([null, 539500].map(n => p(540000, n, []).p8.wajib), [0, 0]);
  assert.equal(p(540000, 0, []).p9.wajib, 0);
});

test('utang pajak di jurnal saldo awal 1 Januari bukan pajak masa Januari', () => {
  const jl = [['1101-02', 900000, 0], ['2191-04', 0, 500000], ['2191-01', 0, 400000]], { bacaJurnal } = open().PajakInti;
  const awal = bacaJurnal({ tgl: '2026-01-01', ket: 'Saldo awal 1 Januari 2026', jl });
  assert.deepEqual([awal.pph.length, awal.ppnK.ppn, awal.setor.length], [0, 0, 0]);
  assert.equal(bacaJurnal({ tgl: '2026-01-31', ket: 'Gaji Januari', jl: [['5311-01', 900000, 0], ['2191-04', 0, 500000], ['1101-02', 0, 400000]] }).pph[0].pph, 500000);
});

/* setoran PPh 29 dicatat dengan masa 0 = tahun pajak sebelumnya */
test('PPh 29: jurnal pelunasan 2191-03 dikenali, angsuran dan tahun lain tidak', () => {
  const { bacaJurnal } = open().PajakInti;
  const s = (ket, jl) => plain(bacaJurnal({ tgl: '2026-04-28', ket, jl: jl || [['2191-03', 5000000, 0], ['1101-02', 0, 5000000]] }).setor);
  const ya = [{ pajak: 'PPh 29', masa: 0, nilai: 5000000 }];
  assert.deepEqual([s('Bayar PPh 29 tahun 2025'), s('Setor PPh Pasal 29'), s('Kurang bayar SPT Tahunan')], [ya, ya, ya]);
  assert.deepEqual([s('Angsuran PPh 25 masa Maret 2026'), s('Bayar PPh 29 tahun 2023'), s('Bayar utang tanggal 29')], [[], [], []]);
  assert.deepEqual(s('PPh 29 tahun 2025', [['5601', 5000000, 0], ['2191-03', 0, 5000000]]), []);
});

test('PPh 29: setoran masuk daftar setor dan jurnalnya mendebit 2191-03, pajak masa tidak ikut berubah', () => {
  const x = open(S => { S.docs.push({ id: 1, jenis: 'Lain', sub: 'Bayar pajak', tgl: '2026-04-28', mitra: 'Kas negara', pajak: 'PPh 29', masa: 0, ntpn: 'NTPN290000000001', ket: 'Setor PPh 29 tahun pajak 2025', jl: [['2191-03', 5000000, 0], ['1101-02', 0, 5000000]] }); });
  assert.deepEqual(plain(x.SIM.SETOR), [{ pajak: 'PPh 29', masa: 0, tgl: '2026-04-28', nilai: 5000000, ntpn: 'NTPN290000000001' }]);
  assert.equal(x.SIM.engine('2026-12-31').bal['2191-03'], 5000000);
  assert.equal(x.SIM.bayarRows().some(r => r.pajak === 'PPh 29'), false);
});
