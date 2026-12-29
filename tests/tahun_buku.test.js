'use strict';
/* Pergantian tahun buku: saldo akhir menjadi saldo awal, tanpa dobel dan tanpa mengubah isi buku yang tersimpan. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const APP = read('web/app.js').replace(/\r\n/g, '\n');
const START = "S=TahunBuku.sajikan(load()||";
assert.ok(APP.includes(START), 'titik mulai mesin berubah');
const ENGINE = `${APP.slice(0, APP.indexOf(START))}window.__muat=b=>{S=TahunBuku.sajikan(b,Y,tutupTahun);rebuild()};\n}`;
const plain = value => JSON.parse(JSON.stringify(value));

function open(book, { pilih, sekarang }) {
  const ctx = { console, setTimeout: () => 0, clearTimeout() {}, toast() {} };
  ctx.window = ctx;
  ctx.CoreLS = { get: () => null, set() {}, del() {}, akun: { peran: 'kons', nama: 'Uji' }, harus() {} };
  vm.createContext(ctx);
  for (const file of ['tax.js', 'web/pajak-inti.js', 'web/pph-badan.js', 'web/tahun-buku.js']) vm.runInContext(read(file), ctx, { filename: file });
  ctx.__tgl = plain({ y: sekarang });
  vm.runInContext(`TAHUN=TahunBuku.tanggal({pertama:TahunBuku.awal(${JSON.stringify(book)}),pilih:${pilih || 'undefined'},sekarang:new Date('${sekarang}T09:00:00')})`, ctx);
  vm.runInContext(ENGINE, ctx, { filename: 'web/app.js' });
  ctx.__muat(vm.runInContext(`(${JSON.stringify(book)})`, ctx));
  return ctx;
}
const doc = (id, jenis, tgl, extra) => ({ id, jenis, tgl, mitra: 'PT Rekan', no: `N-${id}`, cara: 'Bank', ...extra });
const line = (qty, harga, ppn = true) => [{ brg: 'Semen', qty, harga, ppn }];
function book(metode = 'Periodik') {
  return {
    v: 1, coaV: 2, pid: 'uji', nid: 50, log: [], drafts: [], spt: [], opname: null, saInv: [], ext: { mitra: {}, barang: {}, aset: {} },
    setup: { nama: 'PT Uji', npwp: '', metode, bentuk: 'PT', pkp: true, pph25: 100000, saTgl: '2025-12-31' },
    sa: { '1101-02': 100000000, '3102-01': -100000000 }, mitra: [], barang: [{ n: 'Semen', sat: 'Sak', hb: 50000, hj: 70000, ppn: true, awal: 0 }],
    aset: [],
    docs: [
      doc(1, 'Pembelian', '2026-11-05', { cara: 'Kredit', termin: 60, lines: line(100, 50000) }),
      doc(2, 'Pembelian', '2026-11-20', { lines: line(100, 60000) }),
      doc(3, 'Penjualan', '2026-12-10', { cara: 'Kredit', termin: 60, kat: '4002-01', lines: line(120, 80000) }),
      doc(4, 'Lain', '2026-12-31', { sub: 'Jurnal penyesuaian', pre: 'JP', balik: 1, ket: 'Akrual gaji', jl: [['5311-01', 700000, 0], ['2195-02', 0, 700000]] }),
      doc(5, 'Lain', '2026-07-01', { sub: 'Beli aset', pre: 'AT', aset: { n: 'Motor', ak: '1529-02', h: 24000000, u: 4, kel: 'Kelompok 1' }, jl: [['1529-02', 24000000, 0], ['1101-02', 0, 24000000]] }),
      doc(6, 'Terima', '2027-01-15', { ref: 'Saldo awal', total: 5000000, rek: 'Bank' }),
      doc(7, 'Lain', '2027-01-12', { sub: 'Bayar pajak', pajak: 'PPh 25', masa: 0, jl: [['1423-03', 100000, 0], ['1101-02', 0, 100000]] }),
      doc(8, 'Penjualan', '2027-01-20', { kat: '4002-01', lines: line(30, 90000) })
    ]
  };
}
const near = (left, right, text) => assert.ok(Math.abs(left - right) < 1, `${text}: ${left} != ${right}`);

for (const metode of ['Periodik', 'FIFO', 'Average']) {
  test(`Saldo awal 2027 sama dengan saldo akhir 2026 (${metode})`, () => {
    const lama = open(book(metode), { pilih: 2026, sekarang: '2027-02-10' }), baru = open(book(metode), { pilih: 2027, sekarang: '2027-02-10' });
    assert.equal(lama.SIM.POS, '2026-12-31');
    assert.equal(baru.SIM.POS, '2027-02-10');
    const E = lama.SIM.engine('2026-12-31'), SA = baru.SIM.SA;
    for (const a of new Set([...Object.keys(E.bal), ...Object.keys(SA)])) if (/^[12]/.test(a)) near(SA[a] || 0, E.bal[a] || 0, a);
    near(-(SA['3200-01'] || 0), E.L.laba, 'laba 2026 pindah ke laba ditahan');
    assert.equal(Object.keys(SA).some(a => /^[45]/.test(a)), false, 'akun laba rugi mulai dari nol');
    const N = baru.SIM.engine('2027-01-31');
    near(Object.values(N.bal).reduce((a, b) => a + b, 0), 0, 'neraca 2027 seimbang');
    assert.equal(N.L.pj, 30 * 90000, 'penjualan 2026 tidak ikut dihitung lagi');
    assert.equal(baru.SIM.BRG[0].awal, 80);
    near(N.items[0].qty, 50, 'stok');
    if (metode === 'FIFO') assert.equal(baru.SIM.docs.find(x => x.id === 8).hpp, 30 * 60000, 'lapisan harga FIFO ikut terbawa');
  });
}

test('Isi buku tersimpan tidak berubah karena membuka tahun berikutnya', () => {
  const awal = book(), c = open(awal, { pilih: 2027, sekarang: '2027-02-10' });
  assert.deepEqual(plain(c.TahunBuku.bakukan(c.SIM.S)), awal);
  c.SIM.S.spt.push({ id: 1, jenis: 'SPT Masa PPN', masa: 1, lapor: '2027-02-09', nilai: {} });
  c.SIM.S.setup.pph25 = 250000;
  const simpan = plain(c.TahunBuku.bakukan(c.SIM.S));
  assert.deepEqual(simpan.spt, []);
  assert.equal(simpan.setup.pph25, 100000);
  assert.equal(simpan.setup.saTgl, '2025-12-31');
  assert.equal(simpan.tahunBuku['2027'].spt.length, 1);
  assert.equal(simpan.tahunBuku['2027'].setup.pph25, 250000);
  const lagi = open(simpan, { pilih: 2027, sekarang: '2027-02-10' });
  assert.equal(lagi.SIM.SPT.length, 1);
  assert.equal(lagi.SIM.S.setup.pph25, 250000);
  assert.equal(open(simpan, { pilih: 2026, sekarang: '2027-02-10' }).SIM.SPT.length, 0, 'SPT 2027 tidak muncul di 2026');
});

test('Pajak Desember yang disetor Januari melunasi masa Desember, bukan Januari', () => {
  const lama = open(book(), { pilih: 2026, sekarang: '2027-02-10' });
  const baris = lama.SIM.bayarRows().find(r => r.pajak === 'PPh 25' && r.masa === 12);
  assert.deepEqual([baris.paid, baris.st], [100000, 'Tepat waktu']);
  const ppn = lama.SIM.bayarRows().find(r => r.pajak === 'PPN' && r.masa === 12);
  assert.equal(ppn.st.startsWith('Jatuh tempo') || ppn.st === 'Belum setor' || ppn.st === 'Nihil', true);
});

test('PPN lebih bayar, rugi fiskal, aset, piutang, dan jurnal balik terbawa sekali', () => {
  const c = open(book(), { pilih: 2027, sekarang: '2027-02-10' }), S = c.SIM.S;
  const lama = open(book(), { pilih: 2026, sekarang: '2027-02-10' }).SIM;
  near(S.setup.saPajak.ppnLb, Math.max(0, lama.TX.ppnM[11] - lama.TX.ppnK[12]), 'PPN lebih bayar');
  assert.equal(S.setup.saPajak.rugi[2026] || 0, Math.max(0, -lama.badan('2026-12-31').fiskal));
  assert.deepEqual(plain(S.aset.map(a => [a.n, a.h])), [['Motor', 24000000]]);
  assert.equal(c.SIM.susut('2027-01-31')[0].v, 500000);
  assert.deepEqual(plain(S.saInv.map(x => [x.j, x.no, x.v])), [['Utang', 'N-1', lama.docs.find(x => x.id === 1).total], ['Piutang', 'N-3', lama.docs.find(x => x.id === 3).total]]);
  const balik = c.SIM.docs.filter(x => x.sub === 'Jurnal balik');
  assert.deepEqual(plain(balik.map(x => [x.tgl, x.jl])), [['2027-01-01', [['5311-01', 0, 700000], ['2195-02', 700000, 0]]]]);
});

test('Persediaan yang dicatat lewat jurnal tidak menjadi beban saat tahun berganti', () => {
  const b = book();
  b.barang = []; b.docs = [doc(1, 'Lain', '2026-12-31', { sub: 'Jurnal manual', pre: 'JU', ket: 'Persediaan akhir', jl: [['1401-01', 17475000, 0], ['5009-01', 0, 17475000]] })];
  const c = open(b, { pilih: 2027, sekarang: '2027-02-10' }), E = c.SIM.engine('2027-02-10');
  near(E.L.laba, 0, 'laba 2027 tanpa transaksi');
  near(E.bal['1401-01'], 17475000, 'persediaan tetap');
});

test('Dividen mengurangi laba ditahan saat tahun berganti dan mulai lagi dari nol', () => {
  const b = book(); b.docs.push(doc(9, 'Lain', '2026-12-20', { sub: 'Bagi dividen', pre: 'KK', jl: [['3200-02', 2000000, 0], ['1101-02', 0, 2000000]] }));
  const E = open(b, { pilih: 2026, sekarang: '2027-02-10' }).SIM.engine('2026-12-31'), N = open(b, { pilih: 2027, sekarang: '2027-02-10' }).SIM;
  near(E.bal['3200-02'], 2000000, 'dividen 2026'); near(E.aset, E.liab + E.ekuitas, '2026 seimbang');
  assert.equal(N.SA['3200-02'] || 0, 0); near(-N.SA['3200-01'], E.L.laba - 2000000, 'laba ditahan awal 2027');
  const e = N.engine('2027-01-31'); near(e.aset, e.liab + e.ekuitas, '2027 seimbang');
});
test('Tiga tahun berturut-turut tetap seimbang dan 2026 tidak dihitung dua kali', () => {
  const c = open(book(), { pilih: 2028, sekarang: '2028-03-05' });
  const E = c.SIM.engine('2028-03-05'), lama = open(book(), { pilih: 2027, sekarang: '2028-03-05' }).SIM.engine('2027-12-31');
  near(Object.values(E.bal).reduce((a, b) => a + b, 0), 0, 'neraca 2028');
  near(c.SIM.SA['1101-02'], lama.bal['1101-02'], 'kas awal 2028');
  near(E.L.pj, 0, 'penjualan 2028');
});

test('Tanggal: data contoh terkunci, perusahaan lain mengikuti hari ini, tahun depan tidak bisa dipilih', () => {
  const T = open(book(), { sekarang: '2026-12-24' }).TahunBuku;
  const t = o => plain(T.tanggal({ sekarang: new Date('2027-03-02T10:00:00'), ...o }));
  assert.deepEqual([t({ contoh: true, pilih: 2027 }).POS, t({ contoh: true }).pilihan], ['2026-12-14', [2026]]);
  assert.deepEqual([t({ pertama: 2026 }).POS, t({ pertama: 2026 }).pilihan], ['2027-03-02', [2027, 2026]]);
  assert.deepEqual([t({ pertama: 2026, pilih: 2026 }).POS, t({ pertama: 2026, pilih: 2026 }).hari], ['2026-12-31', '2027-03-02']);
  assert.equal(t({ pertama: 2026, pilih: 2099 }).Y, 2027);
  assert.equal(t({ pertama: 2026, pilih: 2020 }).Y, 2026);
  assert.equal(T.awal({ setup: { saTgl: '2026-06-30' } }), 2026);
  assert.equal(T.awal({ setup: { saTgl: '2024-12-31' } }), 2025);
});

test('Membuka tahun sebelum pembukuan dimulai: angka 2026 tetap, data setahunnya tidak pindah tahun', () => {
  const b = book(); b.sa = {}; b.spt = [{ id: 1, jenis: 'SPT Masa PPN', masa: 11, bpe: 'BPE-UJI-0001', lapor: '2026-12-20', nilai: {} }];
  const opsi = { pilih: 2026, sekarang: '2027-02-10' }, asal = open(b, opsi), T = asal.TahunBuku;
  assert.equal(T.adaSaldoAwal(b), false);
  assert.equal(T.adaSaldoAwal(book()), true);
  const m = plain(T.mundur(plain(b), '2023-12-31'));
  assert.equal(T.awal(m), 2024);
  assert.deepEqual([m.spt, plain(m.tahunBuku[2026].spt), m.tahunBuku[2026].setup.pph25, m.docs.length], [[], b.spt, 100000, b.docs.length]);
  const baru = open(m, opsi);
  assert.deepEqual(plain(baru.SIM.S.spt), b.spt);
  assert.equal(baru.SIM.S.setup.pph25, 100000);
  const A = asal.SIM.engine('2026-12-31'), B = baru.SIM.engine('2026-12-31');
  for (const a of new Set([...Object.keys(A.bal), ...Object.keys(B.bal)])) near(B.bal[a] || 0, A.bal[a] || 0, a);
  assert.deepEqual(plain(baru.TahunBuku.bakukan(baru.SIM.S)).tahunBuku, m.tahunBuku);
  const dulu = open(m, { pilih: 2024, sekarang: '2027-02-10' });
  assert.deepEqual([dulu.SIM.POS, plain(dulu.SIM.S.spt), Math.abs(dulu.SIM.engine('2024-12-31').L.pj)], ['2024-12-31', [], 0]);
});

test('Tahun sebelumnya yang ditawarkan paling jauh lima tahun ke belakang', () => {
  const T = open(book(), { sekarang: '2026-12-24' }).TahunBuku, t = pertama => plain(T.tanggal({ pertama, sekarang: new Date('2026-12-26T10:00:00') }).sebelum);
  assert.deepEqual([t(2026), t(2023), t(2021), t(2018)], [[2025, 2024, 2023, 2022, 2021], [2022, 2021], [], []]);
});

test('PPh 29 yang disetor Januari 2027 tidak dihitung sebagai setoran Desember 2026', () => {
  const b = book(), d = (id, pajak, a) => ({ id, jenis: 'Lain', sub: 'Bayar pajak', tgl: '2027-01-12', mitra: 'Kas negara', pajak, masa: 0, ntpn: 'NTPN00000000000' + (id % 10), ket: 'Setor', jl: [[a, 100000, 0], ['1101-02', 0, 100000]] });
  b.docs.push(d(9001, 'PPh 29', '2191-03'), d(9002, 'PPh 21', '2191-04'));
  const L = open(b, { pilih: 2026, sekarang: '2027-02-10' }).SIM.SETOR.filter(s => s.masa === 12 && s.tgl === '2027-01-12');
  assert.deepEqual(plain(L.map(s => s.pajak)), ['PPh 25', 'PPh 21']);
});
