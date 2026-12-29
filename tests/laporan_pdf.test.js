'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buat, angka } = require('../web/laporan-pdf.js');
const isi = L => Buffer.from(buat(L)).toString('latin1');
const lap = x => ({ usaha: 'CV Uji (Coba)', judul: 'Neraca', periode: 'Per 30 Juni 2026', kolom: [{ t: 'Pos' }, { t: '30 Jun 2026', r: 1 }], baris: [{ g: 'hd', s: ['Aset'] }, { i: 1, s: ['Kas & bank', 1500000] }, { g: 'tot', s: ['Jumlah aset', -2500] }], ...x });

test('berkas PDF utuh: alamat tiap objek benar, angka dan tanda kurung tertulis', () => {
  const s = isi([lap({ ttd: { jabatan: 'Direktur', nama: 'Budi' } })]);
  assert.match(s, /^%PDF-1\.4\n/); assert.match(s, /%%EOF\n$/);
  const letak = [...s.slice(s.lastIndexOf('\nxref')).matchAll(/^(\d{10}) 00000 n/gm)].map(m => +m[1]);
  assert.equal(letak.length, 6); letak.forEach((p, i) => assert.ok(s.slice(p).startsWith(i + 1 + ' 0 obj'), 'objek ' + (i + 1)));
  assert.equal(+s.match(/startxref\n(\d+)/)[1], s.lastIndexOf('xref\n0 '));
  for (const m of s.matchAll(/<<\/Length (\d+)>>stream\n([\s\S]*?)\nendstream/g)) assert.equal(m[2].length, +m[1]);
  for (const t of ['CV Uji \\(Coba\\)', '1.500.000', '\\(2.500\\)', 'Budi', 'Direktur', 'Halaman 1 dari 1']) assert.ok(s.includes('(' + t + ')'), t);
  assert.equal(angka(-0.2), '0'); assert.equal(angka(1234567.6), '1.234.568');
});

test('laporan panjang: judul kolom diulang, tidak ada baris yang hilang atau keluar halaman', () => {
  const baris = Array.from({ length: 400 }, (_, i) => ({ s: ['Baris' + i + 'x ' + 'keterangan panjang sekali '.repeat(i % 7), i * 1000003] }));
  const s = isi([lap({ baris }), lap({ lebar: 1 })]), n = +s.match(/\/Count (\d+)/)[1];
  assert.ok(n > 8); assert.equal(s.split('(30 Jun 2026)').length - 1, n); assert.ok(s.includes('/MediaBox[0 0 842 595]'));
  for (let i = 0; i < 400; i++) assert.ok(s.includes('(Baris' + i + 'x'), 'baris ' + i);
  for (const m of s.matchAll(/Tf (-?[\d.]+) (-?[\d.]+) Td/g)) assert.ok(+m[1] >= 41 && +m[1] < 800 && +m[2] >= 30, m[0]);
});

test('huruf di luar Latin dan kata tanpa spasi tidak merusak berkas', () => {
  const s = isi([lap({ baris: [{ s: ['Café – “uji” → 中 ' + 'A'.repeat(300), 1] }] })]);
  assert.ok(s.includes('Caf\u00e9 - "uji" -> ?')); assert.equal((s.match(/A/g) || []).length >= 300, true);
});

test('kata di judul kolom dan isi tidak terpotong di tengah', () => {
  const s = isi([lap({ lebar: 1, kolom: [{ t: 'No.', p: 1 }, { t: 'Nomor keputusan pemanfaatan' }, { t: 'Tanggal keputusan pemanfaatan' }, { t: 'Fasilitas yang diberikan' }, ...['Jangka waktu (tahun)', 'Pemanfaatan tahun ke-', 'Pengurangan PPh (Rp)', 'Modal disetujui dalam rupiah (Rp)', 'Realisasi saat mulai produksi (Rp)', 'Pengurangan penghasilan neto (Rp)'].map(t => ({ t, r: 1 }))], baris: [{ s: ['1', 'KEP-1/KM.3/2022', '10/01/2022', 'Pengurangan penghasilan neto; Penyusutan dipercepat', 5, 2, 118800000, 6e10, 6e10, 3e9] }] })]);
  const T = [...s.matchAll(/\((.*?)\) Tj/g)].flatMap(m => m[1].split(' '));
  ['Jangka', 'Pemanfaatan', 'pemanfaatan', 'Pengurangan', 'penghasilan', 'Penyusutan'].forEach(k => assert.ok(T.includes(k), k)); assert.ok(!T.includes('n') && !T.includes('a'));
});

test('laporan bersambung: beberapa tabel dan paragraf di halaman yang sama', () => {
  const b = { usaha: 'CV Uji', judul: 'Laporan', periode: 'Maret' }, s = isi([{ ...b, bab: '1. Kesimpulan', teks: ['Tidak ada koreksi.'] }, lap({ ...b, sambung: 1, bab: '2. Hasil' }), { ...b, sambung: 1, bab: '3. Catatan', teks: ['kata '.repeat(3000)], ttd: { usaha: 'Disusun oleh', nama: 'Rina', jabatan: 'Konsultan' } }]);
  assert.ok(+s.match(/\/Count (\d+)/)[1] > 1); assert.equal(s.split('(Maret)').length, 2);
  const h1 = s.slice(0, s.indexOf('endstream')); for (const t of ['1. Kesimpulan', '2. Hasil', '1.500.000', '3. Catatan']) assert.ok(h1.includes('(' + t + ')'), t);
  assert.ok(s.includes('(Disusun oleh)') && s.includes('(Rina)')); for (const m of s.matchAll(/Tf (-?[\d.]+) (-?[\d.]+) Td/g)) assert.ok(+m[2] >= 30, m[0]);
});

test('tanda tangan tidak sendirian: bagian penutup ikut pindah halaman', () => {
  const b = { usaha: 'CV Uji', judul: 'Laporan', periode: 'Maret' };
  for (let n = 30; n < 60; n++) {
    const H = isi([lap({ ...b, baris: Array.from({ length: n }, (_, i) => ({ s: ['B' + i, i] })) }), { ...b, sambung: 1, bab: '2. Catatan', teks: ['Isi catatan.'], ttd: { usaha: 'Disusun oleh', nama: 'Rina', jabatan: '' } }]).split('endstream');
    assert.ok(H.find(h => h.includes('(Rina)')).includes('(2. Catatan)'), 'baris ' + n);
  }
});
