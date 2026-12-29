const test = require('node:test'), assert = require('node:assert/strict');
const X = require('../web/excel-kertas.js');
const a = v => ({ v, k: 'angka' }), t = (v, n) => ({ v, k: 'teks', n });
test('tabel: Koreksi dan Jumlah menjadi rumus, baris jumlah tidak ikut dijumlahkan', () => {
  const R = X.tabel({ kepala: ['Nama', 'PPh SPT', 'PPh Penelaah', 'Koreksi PPh'], baris: [{ g: 'hd', sel: [t('A. Pegawai', 4)] }, { g: '', sel: [t('Andi'), a(100), a(120), a(20)] }, { g: '', sel: [t('Rina'), a(50), a(45), a(-5)] }, { g: 'sub', sel: [t('Jumlah 2 orang'), a(150), a(165), a(15)] }, { g: '', sel: [t('Sari'), t(''), a(7), t('')] }] }, 10);
  assert.equal(R[2].sel[3].f, 'C12-B12'); assert.equal(R[4].sel[1].f, 'SUM(B12:B13)'); assert.equal(R[4].sel[3].f, 'C14-B14');
  assert.equal(R[5].sel[3].f, undefined); assert.deepEqual(R[1].gabung, [0, 3]);
});
test('tabel: rumus tidak dipasang bila hasilnya beda dengan layar', () => {
  const R = X.tabel({ kepala: ['Uraian', 'SPT', 'Penelaah', 'Koreksi'], baris: [{ g: '', sel: [t('x'), a(100), a(120), a(99)] }, { g: 'sub', sel: [t('Jumlah'), a(777), a(120), a(-657)] }] }, 1);
  assert.equal(R[1].sel[3].f, undefined); assert.equal(R[2].sel[1].f, undefined); assert.equal(R[2].sel[2].f, 'SUM(C2:C2)');
});
test('tabel: kolom gabungan menggeser kolom angka', () => {
  const R = X.tabel({ kepala: ['Tanggal', 'Nama', 'DPP'], baris: [{ g: '', sel: [{ v: 46000, k: 'tanggal' }, t('PT A'), a(10)] }, { g: 'sub', sel: [t('Jumlah 1 transaksi', 2), a(10)] }] }, 1);
  assert.equal(R[2].sel[2].f, 'SUM(C2:C2)'); assert.deepEqual(R[2].gabung, [0, 1]);
});
test('berkas: teks aman untuk XML, nama lembar sah dan tidak kembar, zip utuh', () => {
  const L = n => ({ nama: n, lebar: [10], baris: [{ sel: [{ v: 'PT <A> & "B"\u0001', g: 'teks' }] }] }), F = X.berkas([L('PPh 4(2)'), L('a/b:c'), L('A B C')]);
  assert.match(F['xl/worksheets/sheet1.xml'], /PT &lt;A&gt; &amp; &quot;B&quot;</);
  assert.deepEqual(X.namaLembar([{ nama: 'a/b:c' }, { nama: 'A B C' }]), ['a b c', 'A B C 2']);
  const z = Buffer.from(X.buat([L('x')])), zl = require('node:zlib');
  assert.equal(z.readUInt32LE(0), 0x04034b50); assert.equal(z.readUInt32LE(z.length - 22), 0x06054b50); assert.equal(z.readUInt16LE(z.length - 12), 6);
  const n = z.readUInt16LE(26), d = z.readUInt32LE(18); if (zl.crc32) assert.equal(z.readUInt32LE(14), zl.crc32(z.subarray(30 + n, 30 + n + d)));
});

test('kepala kolom yang melipat mendapat baris lebih tinggi, dan lembar pendek muat satu halaman', () => {
  const satu = kepala => X.berkas([{ nama: 'A', lebar: [20, 14], baris: [{ sel: [{ v: 'Nama', g: 'kepala' }, { v: kepala, g: 'kepala' }] }] }])['xl/worksheets/sheet1.xml'];
  assert.match(satu('Bruto Penelaah'), /ht="28"/);
  assert.match(satu('PPh'), /ht="15"/);
  assert.match(satu('PPh'), /fitToHeight="1"/);
  const panjang = X.berkas([{ nama: 'A', lebar: [20], baris: Array.from({ length: 200 }, () => ({ sel: [{ v: 'x', g: 'teks' }] })) }])['xl/worksheets/sheet1.xml'];
  assert.match(panjang, /fitToHeight="0"/);
});
test('tabel: KKP gabungan, Koreksi dikurangi juga dengan masa yang SPT-nya belum ada', () => {
  const R = X.tabel({ kepala: ['Uraian', 'SPT', 'Penelaah', 'Masa tanpa SPT', 'Koreksi'], baris: [{ g: '', sel: [t('DPP'), a(100), a(170), a(50), a(20)] }, { g: '', sel: [t('PPN'), a(100), a(120), a(0), a(20)] }] }, 1);
  assert.equal(R[1].sel[4].f, 'C2-B2-D2'); assert.equal(R[2].sel[4].f, 'C3-B3');
});
