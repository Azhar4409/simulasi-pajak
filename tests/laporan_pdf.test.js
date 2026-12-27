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
