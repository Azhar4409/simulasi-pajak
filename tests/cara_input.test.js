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
