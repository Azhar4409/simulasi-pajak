'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { baca, rekeningBank, indonesia } = require('../web/coa-klien.js');
const ringkas = rows => baca(rows).akun.map(a => [a.kode, a.nama]);

test('kolom dikenali dari judulnya, walau ada kop laporan di atasnya dan urutannya berbeda', () => {
  assert.deepEqual(ringkas([['PT Contoh'], ['Daftar Akun'], [], ['Tipe Akun', 'Nama Akun', 'Kode Akun', 'Saldo'], ['Kas/Bank', 'Kas  Besar ', '110-01', 5], ['Kas/Bank', 'Bank BCA', '111-02', 0]]),
    [['110-01', 'Kas Besar'], ['111-02', 'Bank BCA']]);
  assert.deepEqual(ringkas([['No. Perkiraan', 'Nama Perkiraan'], [1101, 'Kas'], [1102, 'Bank']]), [['1101', 'Kas'], ['1102', 'Bank']]);
  assert.deepEqual(ringkas([['Account No.', 'Account Name'], ['1-1000', 'Cash']]), [['1-1000', 'Cash']]);
});
test('file tanpa judul dan file dengan kode dan nama dalam satu kolom', () => {
  assert.deepEqual(ringkas([['110-01', 'Kas'], ['111-02', 'Bank BCA']]), [['110-01', 'Kas'], ['111-02', 'Bank BCA']]);
  assert.deepEqual(ringkas([['110-01 Kas Besar'], ['111-02 - Bank BCA']]), [['110-01', 'Kas Besar'], ['111-02', 'Bank BCA']]);
});
test('akun induk ditandai dari kolom tipe atau dari kode turunannya', () => {
  const induk = rows => baca(rows).akun.filter(a => a.induk).map(a => a.kode);
  assert.deepEqual(induk([['Kode', 'Nama', 'Tipe'], ['1000', 'Aset', 'Header'], ['1101', 'Kas', 'Detail']]), ['1000']);
  assert.deepEqual(induk([['Kode', 'Nama'], ['1.1', 'Kas dan Bank'], ['1.1.01', 'Kas'], ['1.10', 'Piutang']]), ['1.1']);
});
test('kode dobel, baris tidak lengkap, dan file yang bukan daftar akun', () => {
  const h = baca([['Kode', 'Nama'], ['110', 'Kas'], ['110', 'KAS'], ['111', 'Bank'], ['111', 'Giro'], ['', 'Total'], ['112', '']]);
  assert.deepEqual([h.akun.length, h.dobel, h.lewat], [2, ['111'], 2]);
  assert.deepEqual(baca([['Halo'], ['apa kabar']]).akun, []);
  assert.deepEqual(baca([]).akun, []);
});
test('judul kelompok bernomor bulat dilewati; akun biasa yang mirip hanya ditandai', () => {
  const L = baca([['Kode', 'Nama'], [1000, 'Assets'], [1100, 'Current Asset'], [1101, 'Kas Kecil'], [1102, 'BRI'], [4000, 'Pendapatan'], [4100, 'Penjualan Grosir'], [4101, 'Retur'], [4102, 'Potongan'], [6000, 'Beban Operasional'], [7000, 'Beban Lain-lain'], [7001, 'Denda']]).akun;
  assert.deepEqual(L.filter(a => a.induk).map(a => a.kode), ['1000', '1100', '4000', '7000'], '6000 tidak punya turunan, jadi dianggap akun biasa');
  assert.deepEqual(L.filter(a => a.ragu).map(a => a.kode), ['4100']);
});
test('rekening bank dikenali, utang dan biaya bank tidak', () => {
  for (const n of ['BRI 060101001159305 (IDR)', 'OCBC NISP (IDR) 1508-0000-3405', 'Bank Mandiri', 'CIMB Niaga USD']) assert.equal(rekeningBank('1104', n), true, n);
  for (const [k, n] of [['1101', 'Kas Kecil'], ['1105', 'Piutang Bank BRI'], ['2101', 'Bank BRI'], ['6101', 'Biaya Adm Bank'], ['1106', 'Utang Bank'], ['1107', 'Bunga Bank'], ['1108', 'Britania']]) assert.equal(rekeningBank(k, n), false, n);
});
test('istilah Inggris diterjemahkan, nama Indonesia tidak berubah', () => {
  assert.deepEqual(['Accounts Receivable', 'Inventory', 'Salaries Expense', 'Gaji Karyawan'].map(indonesia), ['piutang usaha', 'persediaan', 'gaji beban', 'Gaji Karyawan']);
});

/* mesin saran yang sama dengan layar: potongan dari web/app.js */
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '../web/app.js'), 'utf8').replace(/\r\n/g, '\n');
const potong = (a, z) => { const i = app.indexOf(a), j = app.indexOf(z, i); assert.ok(i >= 0 && j > i, a); return app.slice(i, j); };
const S = vm.createContext({});
vm.runInContext(`var window=globalThis,S={setup:{}};${potong('const COA_INDUK=', 'const an=a=>')}
const R=Math.round,GLM=()=>({}),AKS=()=>Object.keys(COA).sort(),COA_INDUK_NAMA=k=>{const r=COA_INDUK.find(z=>z[0]===k);return r?r[1]:''};
${potong('const KAMUS=[[/uang', '/* contoh: COA klien')};this.saran=saran;this.kode=Object.keys(COA)`, S);

test('saran tidak pernah keluar dari kelompok akun klien', () => {
  const nama = ['BPJS TK Dibayar Dimuka', 'PPh 21 Dibayar Dimuka', 'Sewa', 'Gaji', 'Listrik', 'Biaya Lain-lain', 'Bunga', 'Penjualan', 'Modal', 'Utang', 'Piutang', 'Persediaan', 'Penyusutan', 'Komisi', 'PPN', 'Asuransi', 'Lain-lain'];
  for (const k of [1, 2, 3, 4, 5, 6]) for (const n of nama) {
    const { a } = S.saran(`${k}203`, n);
    if (a) assert.equal(a[0], k === 6 ? '5' : String(k), `${k}203 ${n} -> ${a}`);
  }
});
test('akun dibayar di muka dan utang sejenis mendapat akun yang tepat', () => {
  const cek = { '1201 Sewa Dibayar Dimuka': '1421-02', '1202 Asuransi Dibayar Di Muka': '1421-03', '1203 BPJS TK Dibayar Dimuka': '1421-01', '1204 BPJS Kesehatan Dibayar Dimuka': '1421-01', '1206 PPh 21 Dibayar Dimuka': '1499-01',
    '1207 PPh 23 Dibayar Dimuka': '1423-05', '1208 PPh 25 Dibayar Dimuka': '1423-03', '1209 PPN Masukan': '1423-01', '1210 Uang Muka Pembelian': '1422-01', '1211 Piutang Karyawan': '1422-02', '1501 Akum. Penyusutan Bangunan': '1524-01', '1502 Tanah': '1523-01',
    '2103 Hutang BPJS': '2195-03', '2104 Hutang Gaji': '2195-02', '2105 Hutang PPh 21': '2191-04', '2106 Hutang Dagang': '2102-01', '2107 Hutang Bank BRI': '2301-01', '2108 Hutang PPN': '2191-01', '2109 Biaya YMH Dibayar': '2195-01',
    '3100 Modal Disetor': '3102-01', '3200 Laba Ditahan': '3200-01', '4100 Penjualan': '4002-01', '4200 Retur Penjualan': '4011-01', '6103 BPJS Kesehatan': '5312-01', '6104 Gaji Karyawan': '5311-01', '6105 Sewa Kantor': '5315-02' };
  for (const [k, a] of Object.entries(cek)) { const i = k.indexOf(' '); assert.equal(S.saran(k.slice(0, i), k.slice(i + 1)).a, a, k); }
});
