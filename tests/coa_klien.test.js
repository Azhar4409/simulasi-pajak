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
vm.runInContext(`var window=globalThis,S={setup:{}};const SS=()=>S;${app.split('\n').find(l=>l.startsWith('const CI=[['))}
window.__CI=CI;${potong('const COA_INDUK=', 'const an=a=>')}
const R=Math.round,GLM=()=>({}),AKS=()=>Object.keys(COA).sort(),COA_INDUK_NAMA=k=>{const r=COA_INDUK.find(z=>z[0]===k);return r?r[1]:''};
${potong('const KAMUS=[[/uang', '/* contoh: COA klien')};this.saran=saran;this.jenis=j=>{S.setup.jenisUsaha=j;setCoaJenis(j)}`, S);

test('saran tidak pernah keluar dari kelompok akun klien', () => {
  const nama = ['BPJS TK Dibayar Dimuka', 'PPh 21 Dibayar Dimuka', 'Sewa', 'Gaji', 'Listrik', 'Biaya Lain-lain', 'Bunga', 'Penjualan', 'Modal', 'Utang', 'Piutang', 'Persediaan', 'Penyusutan', 'Komisi', 'PPN', 'Asuransi', 'Lain-lain'];
  for (const k of [1, 2, 3, 4, 5, 6]) for (const n of nama) {
    const { a } = S.saran(`${k}203`, n);
    if (a) assert.equal(a[0], k === 6 ? '5' : String(k), `${k}203 ${n} -> ${a}`);
  }
});
test('akun dibayar di muka dan utang sejenis mendapat akun yang tepat', () => {
  const cek = { '1201 Sewa Dibayar Dimuka': '1421-02', '1202 Asuransi Dibayar Di Muka': '1421-03', '1203 BPJS TK Dibayar Dimuka': '1421-01', '1204 BPJS Kesehatan Dibayar Dimuka': '1421-01', '1206 PPh 21 Dibayar Dimuka': '1423-07',
    '1207 PPh 23 Dibayar Dimuka': '1423-05', '1208 PPh 25 Dibayar Dimuka': '1423-03', '1209 PPN Masukan': '1423-01', '1210 Uang Muka Pembelian': '1422-01', '1211 Piutang Karyawan': '1422-02', '1501 Akum. Penyusutan Bangunan': '1524-01', '1502 Tanah': '1523-01',
    '2103 Hutang BPJS': '2195-03', '2104 Hutang Gaji': '2195-02', '2105 Hutang PPh 21': '2191-04', '2106 Hutang Dagang': '2102-01', '2107 Hutang Bank BRI': '2301-01', '2108 Hutang PPN': '2191-01', '2109 Biaya YMH Dibayar': '2195-01',
    '3100 Modal Disetor': '3102-01', '3200 Laba Ditahan': '3200-01', '4100 Penjualan': '4002-01', '4200 Retur Penjualan': '4011-01', '6103 BPJS Kesehatan': '5312-01', '6104 Gaji Karyawan': '5311-01', '6105 Sewa Kantor': '5315-02' };
  for (const [k, a] of Object.entries(cek)) { const i = k.indexOf(' '); assert.equal(S.saran(k.slice(0, i), k.slice(i + 1)).a, a, k); }
});
test('manufaktur: persediaan dan biaya pabrik memakai akun manufaktur', () => {
  const uji = L => { for (const [k, a] of Object.entries(L)) { const i = k.indexOf(' '); assert.equal(S.saran(k.slice(0, i), k.slice(i + 1)).a, a, k); } };
  try {
    S.jenis('M');
    uji({ '1120 Persediaan Bahan Baku': '1402-01', '1121 Persediaan Barang Dalam Proses': '1403-01', '1122 Persediaan Barang Jadi': '1404-01', '1123 Persediaan Mattress & Mebel': '1402-01', '1125 Persediaan Material Perkakas': '1402-01', '1127 Persediaan Barang lain lain': '1402-01', '1128 Persediaan Bahan Penolong': '1402-02', '1129 Persediaan Barang Dagang': '1404-01',
      '1126 Persediaan Bahan Habis Pakai': '1402-01', '5101 Pembelian Bahan Baku': '5022-01', '5102 Upah Tenaga Kerja Langsung': '5050-01', '5103 Gaji Tenaga Kerja Tidak Langsung': '5051-01', '5104 Listrik Pabrik': '5059-01', '5105 Penyusutan Mesin': '5058-01', '6101 Gaji Karyawan': '5311-01' });
    for (const [k, n] of [['1120', 'Persediaan Barang'], ['1121', 'Persediaan Barang Dagang'], ['5100', 'Pembelian']]) assert.ok(!/^(1401|5001)-/.test(S.saran(k, n).a), n);
    S.jenis('X');
    uji({ '1120 Persediaaan Barang': '1401-01', '1121 Persediaan Barang Dagang': '1401-01', '1124 Persediaan Bahan Baku': '1402-01' });
  } finally { S.jenis('D'); }
  uji({ '1125 Persediaan Material Perkakas': '1401-01', '1123 Persediaan Mattress & Mebel': '1401-01', '5104 Listrik Pabrik': '5322-01', '1101 Kas Kecil': '1101-01' });
});
test('bangunan dalam penyelesaian (CIP) punya akun sendiri', () => {
  for (const n of ['Bangunan Dalam Progress (CIP)', 'Bangunan Dalam Penyelesaian', 'Construction in Progress']) assert.equal(S.saran('1302', n).a, '1523-03', n);
  assert.equal(S.saran('1301', 'Bangunan').a, '1523-02');
  assert.notEqual(S.saran('1303', 'Mesin Dalam Penyelesaian').a, '1523-03');
});
test('PPh Pasal 4 Ayat 2 dibayar di muka punya akun sendiri', () => {
  for (const n of ['PPh 4 ayat (2) Dibayar Dimuka', 'PPh Pasal 4 Ayat 2 Dibayar di Muka', 'PPh Ps. 4(2)', 'PPh Final Dibayar Dimuka']) assert.equal(S.saran('1210', n).a, '1423-08', n);
  assert.equal(S.saran('1207', 'PPh 23 Dibayar Dimuka').a, '1423-05');
  assert.equal(S.saran('2105', 'Utang PPh 4 ayat (2)').a, '2191-06');
  const L = baca([['Kode', 'Nama'], ['1210', 'PPh 4 ayat (2) Dibayar Dimuka'], ['1211', 'Sewa'], ['1212', 'Asuransi'], ['1220', 'Lain']]).akun;
  assert.ok(!L[0].ragu && !L[0].induk);
});
test('akumulasi dan beban penyusutan dipisah per kelompok aset', () => {
  const cek = { '1501 Akumulasi Penyusutan Peralatan Kantor': '1530-02', '1502 Akum. Peny. Inventaris': '1530-02', '1503 Akumulasi Depresiasi Kendaraan': '1530-03', '1504 Akumulasi Penyusutan Mesin': '1530-04', '1505 Akumulasi Penyusutan Bangunan': '1524-01', '1506 Akumulasi Penyusutan Kelompok 2': '1530-03', '1507 Akumulasi Penyusutan': '1530-01',
    '6501 Beban Penyusutan Peralatan Kantor': '5314-02', '6502 Biaya Depresiasi Kendaraan': '5314-03', '6503 Beban Penyusutan Mesin': '5314-04', '6504 Penyusutan Gedung': '5314-05', '6505 Beban Penyusutan': '5314-01' };
  for (const [k, a] of Object.entries(cek)) { const i = k.indexOf(' '); assert.equal(S.saran(k.slice(0, i), k.slice(i + 1)).a, a, k); }
});
test('dividen: yang dibagikan masuk ekuitas, yang belum dibayar tetap utang', () => {
  for (const [k, n, a] of [['3300', 'Dividen', '3200-02'], ['3-400', 'Pembagian Laba', '3200-02'], ['2150', 'Hutang Dividen', '2192-01'], ['3200', 'Laba Ditahan', '3200-01']]) assert.equal(S.saran(k, n).a, a, n);
});
test('perjalanan dinas punya akun sendiri', () => {
  for (const [k, n] of [['717', 'Biaya Perjalanan Dinas'], ['6120', 'Beban Perjalanan Dinas'], ['5210', 'Perjalanan Dinas']]) assert.equal(S.saran(k, n).a, '5399-05', n);
  assert.equal(S.saran('1205', 'Uang Muka Perjalanan Dinas').a, '1422-02');
  assert.equal(S.saran('1125', 'Persediaan Barang Dalam Perjalanan').a, '1401-02');
  assert.equal(S.saran('719', 'Biaya Transportasi').a === '5399-05', false);
});
test('kode 7 sampai 9 mengikuti nama akun: beban atau pendapatan', () => {
  const uji = L => { for (const [k, a] of Object.entries(L)) { const i = k.indexOf(' '), s = S.saran(k.slice(0, i), k.slice(i + 1)); assert.equal(s.a, a, k); assert.ok(s.c >= 60, k + ' ' + s.c); } };
  uji({ '701 Gaji Karyawan': '5311-01', '702 THR Karyawan': '5311-02', '705 Biaya BPJS': '5312-01', '712 Biaya Listrik': '5322-01', '713 Biaya Alat Tulis Kantor': '5322-03', '717 Biaya Perjalanan Dinas': '5399-05', '719 Biaya Transportasi': '5313-01',
    '753 Beban Penyusutan Kendaraan Kantor': '5314-03', '766 Biaya Administrasi Bank': '5322-05', '771 Pajak Bunga': '5399-02', '773 Biaya Perbaikan Peralatan': '5322-04', '775 Biaya Keamanan': '5322-08',
    '901 Biaya Lain-lain': '5399-03', '801 Pendapatan Lain-lain': '4599-02', '802 Bunga Bank': '4511-01', '7100 Pendapatan Bunga': '4511-01', '7200 Beban Bunga': '5316-01' });
  for (const n of ['Gaji Satpam', 'Upah Kebersihan']) assert.match(S.saran('6101', n).a, /^5311-/, n);
  assert.ok(S.saran('706', 'Biaya Entertainment').c < 80, 'entertainment harus dicek orang');
  assert.ok(S.saran('723', 'Biaya PPN').c < 80, 'PPN harus dicek orang');
  assert.ok(S.saran('802', 'Bunga Bank').c < 80, 'bunga bank bisa pendapatan atau beban');
});
test('utang PPh tidak pernah masuk akun gabungan; tanpa jenis pajak harus dipilih orang', () => {
  S.jenis('D');
  const cek = { 'Hutang PPh 21': '2191-04', 'Utang PPh Pasal 22': '2191-07', 'Hutang PPh 23': '2191-05', 'Utang PPh 26': '2191-08', 'Hutang PPh Final': '2191-06', 'Hutang PPh Badan': '2191-03', 'Utang Pajak Pasal 29': '2191-03', 'Hutang PPN': '2191-01', 'Hutang PPh': '', 'Utang Pajak': '' };
  for (const [n, a] of Object.entries(cek)) assert.equal(S.saran('2108', n).a, a, n);
});
