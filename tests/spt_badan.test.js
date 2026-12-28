'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../web/form-spt.js');
require('../web/spt-badan.js');
require('../web/baca-spt.js');
const S = global.SptBadan;

test('Induk: contoh lengkap dari neto fiskal sampai kurang bayar', () => {
  const r = S.hitung({ 4: [null, 1000000999], 5: [0, 0], 8: [1, 100000000], 11: [1], 13: [1, 50000000], 14: [null, 60000000], 15: [null, 1000000] });
  assert.deepEqual(['7', '9', '12', '17a', '17c', '18b'].map(k => r[k][1]), [1000000999, 900000999, 198000000, 87000000, 87000000, null]);
  assert.deepEqual(S.nilai(r), { pkp: 900000999, pph: 198000000 });
  assert.deepEqual(S.rumus({ ...r, 9: [null, 900000000] }), [], 'angka 9 yang sudah dibulatkan diterima');
  assert.deepEqual(S.rumus({ ...r, '17a': [null, 1] }).map(x => x.k), ['17a']);
});
test('Induk: rugi, tarif fasilitas, tarif lainnya, dan pembetulan', () => {
  assert.deepEqual([S.hitung({ 4: [null, -5], 11: [1] })['9'][1], S.hitung({ 4: [null, -5], 11: [1] })['12'][1]], [0, 0]);
  assert.equal(S.hitung({ 4: [null, 1e8], 11: [2] })['12'][1], 19e6);
  assert.equal(S.hitung({ 4: [null, 1e8], 11: [4], '11p': [null, 25] })['12'][1], 25e6);
  const auto = r => S.bagian(r)[3 - 1].baris.find(b => b[0] === '12')[4];
  assert.deepEqual([[1], [2], [3], [4], []].map(x => auto({ 11: x })), [1, 1, 0, 1, 0], 'angka 12 diisi sendiri hanya untuk Pasal 31E');
  const e = { 4: [null, 1e8], 11: [3], 12: [null, 11e6] };
  assert.equal(S.hitung(e)['12'][1], 11e6, 'Pasal 31E: angka 12 diisi dari Lampiran 8');
  assert.deepEqual(S.rumus(S.hitung(e)), []);
  assert.equal(S.rumus(S.hitung({ ...e, 12: [null, 5e6] })).length, 1);
  const b = S.hitung({ 4: [null, 1e8], 11: [1], '18a': [null, 2e7] });
  assert.equal(b['18b'][1], 2e6);
  assert.ok(Object.values(S.hitung({})).flat().every(x => x === null));
});
test('Lampiran 1: koreksi positif menambah penghasilan dan mengurangi biaya', () => {
  const F = S.L1.C.LR, h = F.hitung({ 4002: [1000, 0, 0, null, 10, 0], 4011: [100], 5001: [500], 5008: [50], 5009: [80], 5321: [70, null, null, null, 70, 0, 'FPO-05'], 5314: [60, null, null, null, 0, 40], 4511: [30, 0, 30], 5409: [20, null, null, null, 20] });
  assert.deepEqual(['4004', '4020', '5020', '4300', '5400', '4500', '4600', '5500', '4700', '4800'].map(a => h[a][0]), [1000, 900, 470, 430, 130, 300, 30, 20, 10, 310]);
  assert.deepEqual(h['5321'], [70, null, null, 70, 70, 0, 'FPO-05', 0]);
  assert.equal(h['5314'][7], 100);
  assert.deepEqual(h['4800'], [310, 0, 30, 280, 100, 40, null, 340]);
  const minus = F.hitung({ 4002: [1000], 4011: [-100], 5001: [500], 5009: [-80] });
  assert.deepEqual([minus['4020'][0], minus['5020'][0]], [900, 420], 'pengurang yang ditulis minus hasilnya sama');
});
test('Lampiran 1B: harga pokok produksi sampai harga pokok penjualan', () => {
  const h = S.L1.B.LR.hitung({ 4002: [5000], 5021: [100], 5022: [1000], 5029: [50], 5032: [150], 5050: [300], 5051: [200], 5090: [40], 5099: [60], 5008: [500], 5009: [700] });
  assert.deepEqual(['5030', '5031', '5040', '5070', '5080', '5100', '5020', '4300'].map(a => h[a][0]), [950, 1050, 900, 200, 1400, 1380, 1180, 3820]);
});
test('Lampiran 1: neraca, akumulasi mengurangi aset, dan akun tiap sektor sama dengan yang dipakai aplikasi', () => {
  const h = S.L1.C.NR.hitung({ 1101: [100], 1523: [500], 1524: [200], 2102: [150], 3102: [300], 3200: [-50] });
  assert.deepEqual(['1500', '1699', '1700', '2229', '2999', '3299', '3300'].map(a => h[a][0]), [100, 300, 400, 150, 150, 250, 400]);
  assert.deepEqual(Object.keys(S.L1).map(s => [S.L1[s].LR.semua.length, S.L1[s].NR.semua.length]), [[42, 59], [57, 64], [42, 60], [31, 52]]);
});
test('Lampiran 1: format Excel dibaca balik, akun asing ditolak', () => {
  for (const s of Object.keys(S.L1)) for (const j of ['LR', 'NR']) {
    const F = S.L1[s][j], K = F.kolom, t = [['Kode akun', 'Nama akun', ...K], ...F.semua.map(a => [a, 'x', ...K.map((_, c) => (F.jenis[c] === 'teks' ? 'FPO-01' : 100 + c))])], h = S.dariTabel(s, j, t);
    assert.deepEqual([h.salah, Object.keys(h.isi).length], [[], F.akun.length]);
    assert.deepEqual(h.isi[F.akun[0]], K.map((_, c) => (F.jenis[c] === 'teks' ? 'FPO-01' : j === 'LR' && (c === 3 || c === 7) ? null : 100 + c)));
  }
  assert.match(S.dariTabel('C', 'NR', [['Kode akun', 'Nilai'], ['1101', 5], ['9999', 7]]).salah[0], /akun 9999 tidak ada di Lampiran 1C/);
  assert.match(S.dariTabel('C', 'NR', [['Kode akun', 'Nilai'], ['1101', 'abc']]).salah[0], /akun 1101, angka/);
});
test('Isi Induk dari Lampiran 1', () => {
  const l1 = { s: 'C', LR: { 4002: [1000, 0, 0], 4511: [30, 0, 30], 5311: [400] }, NR: { 1101: [5] } }, { rinci } = S.dariLampiran(l1);
  assert.deepEqual(rinci, { B1: [3, null], 4: [null, 600], C2: [1, 30], C3: [0, 0] });
  assert.deepEqual(S.cocokkan(S.hitung(rinci), l1).map(x => x.st), ['cocok', 'cocok', 'nihil', 'lampiran']);
});
test('Lampiran 1 tanpa penghasilan final dibaca nol, bukan belum diisi', () => {
  const l1 = { s: 'C', LR: { 4002: [1000] } };
  assert.deepEqual(S.cocokkan({ 4: [null, 1000], C2: [1, 70], C3: [0, 0] }, l1).slice(0, 3).map(x => x.st), ['cocok', 'beda', 'nihil']);
  assert.equal(S.cocokkan({ 4: [null, 1000] }, null)[0].st, 'lampiran');
});
test('Lampiran 3 dan 9: jumlah masuk ke Induk angka 13 dan 21e', () => {
  const L3 = { A: [{ kredit: 100 }], B: [{ pph: 50 }, { pph: 7 }], kembali: 30 }, L9 = { rows: [{ kel: 'IA', susut: 10 }, { kel: 'IIIB', susut: 4 }], b: 6, e: null };
  assert.deepEqual([S.jumlah3(L3).ln, S.jumlah3(L3).kredit, S.jumlah9(L9)], [70, 127, { a: 10, b: 6, c: 4, d: 4, e: null, f: null }]);
  assert.deepEqual(S.dariLampiran(null, { L3, L9 }).rinci, { 13: [1, 127], '21e': [1, null] });
  const l1 = { s: 'C', LR: { 5314: [6, null, null, null, 0, 8] } }, X = S.cocokkan({ 13: [1, 120] }, l1, { L3, L9 });
  assert.deepEqual(X.slice(4).map(x => x.st), ['beda', 'cocok', 'cocok']);
  assert.deepEqual(S.cocokkan({ 13: [1, 120] }, l1, {}).slice(4).map(x => [x.st, x.belum]), [['lampiran', 'Lampiran 3 belum diisi'], ['lampiran', 'Lampiran 9 belum diisi'], ['lampiran', 'Jumlah komersial di Lampiran 9 belum diisi']]);
});
test('Lampiran 9: penyusutan menurut tarif umum', () => {
  const w = (kel, mf, peroleh, biaya, sisa) => S.susutWajar({ kel, mf, peroleh, biaya, sisa }, 2025), G = 'Garis Lurus', M = 'Saldo Menurun';
  assert.deepEqual([w('IA', G, '2025-04', 48000, 0), w('IA', G, '2021-07', 48000, 6000), w('IA', G, '2020-01', 48000, 0), w('IIA', G, '2010-01', 2000, 500)], [9000, 6000, 0, 100]);
  assert.deepEqual([w('IA', M, '2025-07', 1000, 0), w('IB', M, '2024-01', 800, 600), w('IA', M, '2022-01', 1000, 125)], [250, 150, 125]);
  assert.deepEqual([w('IE', G, '2025-01', 1, 1), w('IA', 'Jumlah Satuan Produksi', '2025-01', 1, 1), w('IIA', M, '2025-01', 1, 1)], [null, null, null]);
});
test('Lampiran 3 dan 9 dari Excel', () => {
  const D = S.DAFTAR, isi = { L3A: ['Acme', 'Singapura', '15/06/2025', 'Jasa', 100, 10, 'SGD', 1.5, 10], L3B: ['PT A', '00.987.654.3-210.1000', 'PPh 23', '1.000', 20, 'B 1', new Date(2025, 2, 20)], L9: ['Harta berwujud - Kelompok 2', 403, 'Mobil', new Date(2024, 0, 5), 160, 120, 1, 'SM', 30, ''] };
  const h = f => S.daftarDari(f, [D[f].kolom.map(k => k[1]), isi[f]]);
  assert.deepEqual(h('L3A'), { rows: [{ nama: 'Acme', negara: 'Singapura', tgl: '2025-06-15', jenis: 'Jasa', neto: 100, nilai: 10, mata: 'SGD', valas: 1.5, kredit: 10 }], salah: [] });
  assert.deepEqual(h('L3B').rows, [{ nama: 'PT A', npwp: '0098765432101000', jenis: 'PPh 23', dpp: 1000, pph: 20, no: 'B1', tgl: '2025-03-20' }]);
  assert.deepEqual(h('L9').rows, [{ kel: 'IB', kode: '0403', harta: 'Mobil', peroleh: '2024-01', biaya: 160, sisa: 120, mk: 'Garis Lurus', mf: 'Saldo Menurun', susut: 30, ket: '' }]);
  assert.deepEqual(S.daftarDari('L9', [D.L9.kolom.map(k => k[1]), ['Kelompok 9', '', 'X', '01/2024', 'abc', '', '', 'Garis Lurus', '', '']]).salah, ['baris 2 (kelompok, biaya perolehan (rp))']);
  S.KEL.forEach(k => assert.equal(S.daftarDari('L9', [D.L9.kolom.map(q => q[1]), [k.l, '', 'X', 'Maret 2024', 5, '', '', 1, '', '']]).rows[0].kel, k.k));
  assert.throws(() => S.daftarDari('L3B', [['a', 'b']]), /Judul kolomnya/);
});
test('Lampiran 7: batas lima tahun, kelebihan kompensasi, dan tanda minus', () => {
  const c = (r, neto) => S.cekRugi({ rows: [{ k4: 0, k3: 0, k2: 0, k1: 0, k0: 0, kb: 0, ...r }] }, 2025, neto);
  assert.deepEqual(c({ tahun: 2020, nilai: -100, k0: 100 }), []);
  assert.match(c({ tahun: 2019, nilai: -100, k0: 100 })[0], /2020 sampai 2024/);
  assert.match(c({ tahun: 2020, nilai: -100, kb: 100 })[0], /dipakai di tahun 2026/);
  assert.match(c({ tahun: 2023, nilai: -100, k1: 60, k0: 60 })[0], /lebih besar dari ruginya 100/);
  assert.match(c({ tahun: 2023, nilai: 100, k0: 60 })[0], /tanda minus/);
  assert.match(c({ tahun: 2023, nilai: -100, k0: 60 }, 50)[0], /Induk angka 7/);
  assert.deepEqual(S.dariLampiran(null, { L7: { rows: [{ k0: 5 }, { k0: 7 }] } }).rinci, { 8: [1, 12] });
});
test('Lampiran 8: contoh Pasal 31E', () => {
  assert.deepEqual(S.hitung8({ bruto: 30e9, pkp: 3e9 }), { a: 48e7, b: 252e7, pa: 52800000, pb: 554400000, jml: 607200000 });
  assert.equal(S.hitung8({ bruto: 4.8e9, pkp: 1e8 }).jml, 11e6);
  assert.deepEqual([S.hitung8({ bruto: 0, pkp: 1 }), S.hitung8({ bruto: 1, pkp: null })], [null, null]);
  assert.equal(S.pkpInduk({ 9: [null, 5000999], 10: [1, 1000000] }), 4000000);
  const LR = { 4002: [1000, 0, 200], 4011: [50], 4199: [7], 4511: [30, 0, 30], 5001: [400] };
  assert.equal(S.brutoL1({ s: 'C', LR }), 987, 'penghasilan final ikut dihitung, retur dikurangkan');
  assert.equal(S.brutoL1({ s: 'D', LR: { 4021: [500], 4013: [20] } }), 480);
  const X = S.cocokkan({ 9: [null, 100000], 11: [3], 12: [null, 11000] }, { s: 'C', LR }, { L8: { bruto: 987, pkp: 100000 } }).slice(-3);
  assert.deepEqual(X.map(x => x.st), ['cocok', 'cocok', 'cocok']);
  assert.equal(S.cocokkan({ 11: [3], 12: [null, 11000] }, null, {}).pop().belum, 'Lampiran 8 belum diisi');
});
test('Lampiran 7 dari Excel dengan judul bertahun', () => {
  const h = S.daftarDari('L7', [['Tahun pajak', 'Laba (rugi) neto fiskal (Rp)', 'Kompensasi 2021 (Y-4)', 'Kompensasi 2022 (Y-3)', 'Kompensasi 2023 (Y-2)', 'Kompensasi 2024 (Y-1)', 'Kompensasi 2025 (tahun ini)', 'Kompensasi 2026 (tahun berjalan)'], [2023, -9, 1, 2, 3, 4, 5, 6], ['Jumlah', '', '', '', '', '', 5, 6]]);
  assert.deepEqual(h, { rows: [{ tahun: 2023, nilai: -9, k4: 1, k3: 2, k2: 3, k1: 4, k0: 5, kb: 6 }], salah: [] });
});
test('Lampiran 6: rugi dari Lampiran 7, tarif dari Induk, dibagi jumlah bulan', () => {
  const L7 = { rows: [{ k0: 1, kb: 100000000 }] }, l = { dasar: 1000000500, kredit: 24000000, bulan: 12 };
  assert.deepEqual(S.hitung6(l, { 11: [1] }, { L7 }), { rugi: 100000000, pkp: 900000500, hit: 198000000, pph: 198000000, kredit: 24000000, sendiri: 174000000, bulan: 12, angsuran: 14500000 });
  assert.equal(S.hitung6({ dasar: 1e9 }, { 11: [3] }, { L8: { bruto: 9.6e9 } }).pph, 165000000);
  assert.equal(S.hitung6({ dasar: 1e9 }, { 11: [3] }, {}).angsuran, null);
  assert.equal(S.hitung6({ dasar: 1e9, rugi: 0, pph: 6, kredit: 60 }, {}, { L7 }).angsuran, 0, 'kredit lebih besar: tidak ada angsuran');
  assert.equal(S.hitung6({ dasar: 1e9, bulan: 6 }, {}, {}).angsuran, Math.round(22e7 / 6));
});
test('Lampiran 4 dan 11A: pengisi Induk dan pemeriksaan daftar nominatif', () => {
  const L4 = { A: [{ dpp: 100000, tarif: 10, pph: 10000 }, { nama: 'x', dpp: 1e8, tarif: 10, pph: 1 }], B: [{ bruto: 7 }] }, l1 = { s: 'C', LR: { 4002: [1000, 0, 0], 5321: [500, null, null, null, 100], 5320: [30] } };
  const { rinci } = S.dariLampiran(l1, { L4, L11: { I: [], II: [{ nilai: 1 }], III: [] } });
  assert.deepEqual([rinci.C2, rinci.C3, rinci['21f'], rinci['4'][1]], [[1, 100100000], [1, 7], [1, null], 570]);
  assert.equal(S.cekFinal(L4).length, 1);
  assert.deepEqual(S.cekNominatif({ I: [{ nilai: 30 }], II: [{ nilai: 150 }] }, l1), { II: { nama: 'Biaya entertainment', akun: '5321', biaya: 400, daftar: 150 } });
  assert.deepEqual(S.cekNominatif(null, null), {});
});
test('Semua daftar lampiran: judul di format dibaca balik', () => {
  const N = { teks: 'x', npwp: '1', nomor: '2', tgl: '05-01-2025', bln: '01/2025', thn: 2024, rp: 9, pct: 2, va: 3, kel: 'Kelompok 1', mk: 1, mf: 1, mp: 'Beban langsung', bh: 'saham', jt: 'Biaya bunga', mt: 'CUP', hb: 'Afiliasi', bl: 'Mar', bm: 'baru', fm: 'Pengurangan penghasilan neto', bs: 'dana abadi' };
  Object.entries(S.DAFTAR).forEach(([f, D]) => { const h = S.daftarDari(f, [D.kolom.map(k => k[1]), D.kolom.map(k => N[k[2]])]); assert.deepEqual([f, h.salah, h.rows.length], [f, [], 1]); D.kolom.forEach(([k, , j]) => assert.ok(h.rows[0][k], f + ' ' + k + ' ' + j)); });
});
test('Lampiran 2: persentase, neraca Lampiran 1, dan jawaban Induk', () => {
  const r = (nama, modal, persen, x) => ({ nama, npwp: '1', modal, persen, dividen: 0, ...x }), L2 = { A: [r('A', 600, 60), r('B', 400, 40), r('C', 0, 0)], B: [{ modal: 50, utang: 7, piutang: 0 }] };
  assert.deepEqual(S.cekPemilik(L2), []);
  assert.deepEqual(S.cekPemilik({ A: [r('Ketua', 0, 0)], B: [] }), [], 'yayasan cukup pengurus');
  assert.match(S.cekPemilik({ A: [r('A', 600, 50), r('B', 400, 40)], B: [] }).join(), /90%, seharusnya 100%/);
  assert.match(S.cekPemilik({ A: [r('A', 600, 50), r('B', 400, 50)], B: [] }).join('|'), /A: tertulis 50%, menurut modal disetornya 60%/);
  assert.match(S.cekPemilik({ A: [r('A', 1, 100, { npwp: '0000' }), r('B', 0, 0, { dividen: 5 })], B: [] }).join('|'), /B menerima dividen.*\|1 orang atau badan belum/);
  const l1 = { s: 'C', NR: { 3102: [1000], 1551: [50], 2103: [3], 2304: [4], 1125: [9] } }, h = S.cocokkan({}, l1, { L2 }).filter(x => /Lampiran 2/.test(x.b));
  assert.deepEqual(h.map(x => [x.nama, x.st]), [['Modal disetor', 'cocok'], ['Penyertaan modal ke afiliasi', 'cocok'], ['Utang ke pihak afiliasi', 'cocok'], ['Piutang ke pihak afiliasi', 'beda']]);
  assert.equal(S.cocokkan({}, l1, {}).filter(x => x.belum === 'Lampiran 2 Bagian B belum diisi').length, 3);
  const { rinci } = S.dariLampiran(null, { L2 }); assert.deepEqual([rinci['21c'], rinci['21d']], [[1, null], [1, null]]);
  const d = S.daftarDari('L2A', [['Nama', 'Persentase', 'Nilai modal'], ['A', 0.6, 6], ['B', 0.4, 4]]); assert.deepEqual(d.rows.map(x => [x.persen, x.modal]), [[60, 6], [40, 4]]);
});
test('Lampiran 10: pilihan baku dikenali dari teks bebas', () => {
  Object.entries(S.BAKU).forEach(([j, L]) => L.forEach(([t]) => assert.equal(S.baku(j, t), t)));
  assert.equal(S.baku('bh', 'Penguasaan dan hubungan keluarga'), 'Penguasaan; Hubungan keluarga');
  assert.equal(S.baku('mt', 'Metode dalam Penilaian Harta Berwujud'), 'Penilaian harta berwujud/tidak berwujud');
  assert.equal(S.baku('jt', 'Penjualan barang modal'), 'Penjualan barang modal, termasuk aktiva tetap');
  assert.deepEqual([S.baku('jt', 'entah'), S.baku('jt', '')], [null, '']);
  const h = S.daftarDari('L10C', [['Nama mitra', 'Jenis transaksi', 'Negara', 'Nilai'], ['X', 'entah', 'Y', 1]]); assert.equal(h.rows.length, 0); assert.match(h.salah[0], /jenis transaksi/);
});
test('Lampiran 10: pemeriksaan silang', () => {
  const a = { nama: 'PT A', hub: 'Kepemilikan saham/penyertaan', jenis: 'Biaya bunga', nilai: 5, metode: 'x' }, ya = Object.fromEntries(['m', 'k'].flatMap(h => [1, 2, 3, 4, 5].map(i => [h + i, 1]))), rapi = { A: [a], C: [], B: { '1a': 1, '1b': 0, '3a': 1, '4a': 1, '4b': 1, ...ya, tgl1: '2026-04-30', tgl2: '2026-04-01' } }, cek = (l, r, L2) => S.cek10(l, r, L2, 2025).join('|');
  assert.equal(cek(rapi, { '21a': [1], '21b': [1] }, { B: [{ nama: 'PT. A', utang: 1, ub: 5 }] }), '');
  assert.equal(cek({ A: [], C: [], B: {} }, {}), '');
  assert.match(cek({ A: [], C: [], B: {} }, { '21a': [1] }), /21a dijawab Ya/);
  assert.match(cek({ ...rapi, B: {} }, {}), /10B belum dijawab/);
  const x = cek({ A: [{ ...a, metode: '', hub: 'Penguasaan' }], C: [{ nama: 'PT A' }], B: { '1a': 1, '1b': 0, '3b': 1, '3e': 1, '4a': 1, m1: 1, tgl1: '2026-05-01' } }, { '21b': [0] }, { B: [{ nama: 'PT B', piutang: 1, pb: 2 }] });
  [/"Penguasaan", jadi 10B angka 1b seharusnya Ya/, /1a dijawab Ya, tetapi/, /1 transaksi di Lampiran 10A belum/, /PT B punya utang/, /periksa jawaban 10B angka 3d/, /Bagian II belum dijawab/, /angka 3b dijawab Ya.*21b seharusnya Ya/, /4b \(dokumen lokal\) belum/, /laporan per negara/, /Bagian I: 4 dari 5/, /Bagian II: 5 dari 5/, /Dokumen induk tersedia lewat dari 4 bulan/, /tersedianya dokumen lokal/].forEach(re => assert.match(x, re));
  const { rinci } = S.dariLampiran(null, { L10: rapi }); assert.deepEqual([rinci['21a'], rinci['21b']], [[1, null], [1, null]]);
});
const JT = 1e6, PMK = (() => {
  const X = [['PT ABC', 'Afiliasi', [800000, 750000, 750000, 750000, 740000, 740000, 740000, 740000, 725000, 725000, 725000, 725000], 96000], ['PT JKL', 'Independen', [900000, 900000, 900000, 900000, 900000, 900000, 660000, 660000, 660000, 660000, 660000, 660000], 20660], ['WWW CO LTD', 'Independen', [2500000, 2500000, 2500000, 2500000, 2500000, 2500000, 1970000, 1970000, 1970000, 1970000, 1970000, 1970000], 100575], ['UTANG DAGANG', 'Independen', [800000, 790000, 750000, 820000, 850000, 720000, 800000, 810000, 845000, 860000, 805000, 810000], 10765]];
  const M = [['Modal Saham', Array(12).fill(150000)], ['Agio Saham', Array(12).fill(110000)], ['Laba Ditahan', [425000, 425000, 575000, 300000, 300000, 600000, 400000, 400000, 700000, 400000, 400000, 475000]], ['Pinjaman Tanpa Bunga dari XXX Ltd', [50000, 50000, 50000, 50000, 70000, 70000, 70000, 30000, 30000, 30000, 50000, 50000]]];
  const s = L => Object.fromEntries(L.map((v, i) => ['s' + (i + 1), v * JT]));
  return { X, M, A: X.map(([nama, hb, L, b], i) => ({ id: '009876543210' + i + '000', nama, hb, ...s(L), bunga: b * JT })), MD: M.map(([jenis, L]) => ({ jenis, ...s(L) })) };
})();
test('Lampiran 11B: hasilnya sama dengan contoh PMK 169, tanpa pembulatan DER', () => {
  const l = { A: PMK.A, M: PMK.MD, C: [], B: {} }, h = S.hitungLU(l);
  assert.deepEqual([h.U, h.M, h.bunga], [4562500 * JT, 760000 * JT, 228000 * JT]);
  assert.deepEqual(h.rows.map(r => r.rata / JT), [742500, 780000, 2235000, 805000]);
  assert.equal(h.der.toFixed(2), '6.00');
  assert.ok(Math.abs(h.hit / JT - 152000) < 100, 'PMK membulatkan 6,003 menjadi 6: 152.000');
  assert.equal(h.hit + h.tidak, h.bunga);
  assert.deepEqual([S.hitungLU({ ...l, B: { kena: 0 } }).tidak, S.hitungLU({ ...l, M: [] }).boleh], [0, null]);
  assert.equal(S.hitungLU({ ...l, M: [{ jenis: 'Laba ditahan', s1: -5 }] }).boleh, 0, 'modal minus: semua tidak boleh');
  assert.equal(S.hitungLU({ ...l, M: [{ jenis: 'Modal', ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['s' + (i + 1), 2e12])) }] }).tidak, 0, 'di bawah 4:1');
  assert.equal(S.hitungLU({ A: [{ nama: 'x', s1: 6, s2: 12 }], M: [], C: [], B: { bulan: 2 } }).U, 9);
});
test('Lampiran 11B dan 11C: pemeriksaan silang', () => {
  const l = { A: [...PMK.A, { nama: 'PT Z', hb: 'Afiliasi', s1: 1, bunga: 0 }, { nama: 'TOKO', hb: 'Independen', bunga: 0 }], M: PMK.MD, C: [{ nama: 'QQ', mata: 'IDR', awal: 5, tambah: 0, kurang: 0, akhir: 50, bunga: 1, mulai: '2025-02-01', tempo: '2025-01-01' }], B: {} }, l1 = { s: 'C', LR: { 4002: [1e12], 5314: [7], 5316: [228000 * JT, null, null, null, 5] }, NR: { 3102: [735000 * JT] } }, x = S.cekLU(l, { l1, L10: { A: [] }, L2: { B: [{ nama: 'PT Y', utang: 1, ub: 2 }] } }).join('|');
  [/6 : 1, melebihi batas 4 : 1/, /akun 5316\) di Lampiran 1 baru Rp5/, /PT Z tidak ada bunganya/, /TOKO belum ada biaya/, /PT ABC \(afiliasi\) tidak ada di Lampiran 10A/, /PT Y punya utang berbunga/, /seharusnya Ya/, /QQ ada di Lampiran 11C/, /QQ: pokok/, /QQ: tanggal/].forEach(re => assert.match(x, re));
  assert.match(S.cekLU({ A: [], M: [], C: [], B: { ln: 1 } }).join(), /11C kosong/); assert.deepEqual(S.cekLU({ A: [], M: [], C: [], B: {} }), []);
  assert.deepEqual(S.isiEbitda(l, l1, { 12: [null, 9] }), { e1: 1e12 - 7 - 228000 * JT, e2: 7, e3: 9, e4: 228000 * JT });
  assert.deepEqual(S.cocokkan({}, l1, { LU: { ...l, A: PMK.A } }).filter(q => /11B/.test(q.b)).map(q => [q.nama, q.st]), [['Biaya pinjaman', 'cocok'], ['Modal akhir tahun', 'cocok']]);
});
test('Lampiran 5: PPh final, pemeriksaan, dan Induk', () => {
  const l = { A: [{ nama: 'Toko A' }, { nama: 'Toko C' }], T: [{ nama: 'TOKO A', s1: 100e6, s2: 200e6 }, { nama: 'Toko B', s2: 4.7e9 }, { nama: 'toko b' }], P: [{ bl: 'Januari', setor: 800000, potong: 0 }, { bl: 'Februari', setor: 20e6, potong: 1e6 }, { bl: 'Februari', setor: 1e6 }], B: {} }, h = S.hitung5(l);
  assert.deepEqual([h.bruto, h.terutang, h.setor, h.potong, h.selisih, h.lebih, h.karena], [5e9, 25e6, 21.8e6, 1e6, 2.2e6, 0, null]);
  assert.deepEqual(h.bulan.slice(0, 2).map(b => b.selisih), [-300000, 2.5e6]);
  const x = S.cek5(l, { C1a: [0] }).join('|');
  [/kurang dibayar Rp2\.500\.000: Februari/, /lebih dibayar Rp300\.000: Januari/, /melebihi Rp4,8 miliar/, /Toko B ada di Bagian B/, /Toko C ada di Bagian A/, /toko b tertulis dua kali/, /dijawab Tidak/].forEach(re => assert.match(x, re));
  assert.match(S.cek5({ A: [], T: [], P: [], B: {} }, { C1a: [1] }).join(), /masih kosong/); assert.deepEqual(S.cek5({ A: [], T: [], P: [], B: {} }, null), []);
  const L5 = { A: [], T: [{ nama: 'A', s1: 100e6 }], P: [{ bl: 'Januari', setor: 700000 }], B: {} };
  assert.deepEqual(S.dariLampiran(null, { L5 }).rinci, { C1a: [1, null], '21j': [null, 200000] });
  assert.deepEqual(S.cocokkan({ C1b: [1], '21j': [null, 200000] }, { s: 'C', LR: { 4002: [100e6] } }, { L5 }).filter(q => /Lampiran 5/.test(q.b)).map(q => [q.nama, q.st]), [['Peredaran bruto', 'cocok'], ['Kelebihan PPh final', 'cocok']]);
  const e = S.daftarDari('L5P', [['Bulan', 'Disetor sendiri', 'Dipotong'], [3, 5, 0], ['Okt', 5, 0], ['01', 1, 1]]); assert.deepEqual(e.rows.map(r => r.bl), ['Maret', 'Oktober', 'Januari']);
});
test('Lampiran 13: rumus petunjuk PER-11, pemeriksaan, dan Induk', () => {
  const a = { no1: 'K1', fas: 'Pengurangan penghasilan neto', persen: 30, real: 6e9, ke: 2, mulai: '2024-02-01', ekui: 1e9, rupiah: 5e9 }, A = S.lengkapi('L13A', a), R = S.lengkapi('L13R', { no1: 'P1', dari: 2021, sampai: 2025, biaya: 1e9, persen: 100 }), C = S.lengkapi('L13C', { no1: 'K2', lama: 5, ke: 2, persen: 50, pkp: 1000000999 });
  assert.deepEqual([A.setuju, A.jumlah, R.tambahan, C.pph, C.fasil], [6e9, 3e8, 1e9, 220e6, 110e6]);
  assert.equal(S.lengkapi('L13A', { ...a, ke: 7 }).jumlah, 0, 'hanya enam tahun');
  const l = { A: [A], P: [{ no1: 'x', mitra: 'y' }], R: [R], C: [C], B: { a: 5e6, lalu: 2e8 } }, r = { 5: [1, 3e8], 6: [1, 5e6], 9: [null, 1e9], 10: [1, 4e8], 11: [1], 12: [null, 132e6], 16: [1, 110e6], '21g': [0] }, h = S.hitung13(l, r);
  assert.deepEqual([h.neto, h.vokasi, h.d1, h.d3, h.d4, h.d5, h.d6, h.pph], [3e8, 5e6, 1e9, 8e8, 4e8, 4e8, 4e8, 110e6]);
  assert.equal(S.hitung13(l, null).d5, null); assert.equal(S.hitung13({ ...l, B: { d4: 9e8 } }, r).d5, 9e8);
  assert.deepEqual(S.cek13(l, r, 2025), []);
  assert.deepEqual(S.cocokkan(r, null, { L13: l }).filter(q => /Lampiran 13/.test(q.b)).map(q => [q.a, q.st]), [['Induk angka 5', 'cocok'], ['Induk angka 6', 'cocok'], ['Induk angka 10', 'cocok'], ['Induk angka 16', 'cocok']]);
  assert.deepEqual(S.dariLampiran(null, { L13: l }).rinci, { 5: [1, 3e8], '21g': [0, null], 6: [1, 5e6], 16: [1, 110e6] });
  const x = S.cek13({ A: [{ ...A, ke: 8 }, { ...A, no1: 'K3', jumlah: 1, ke: 1, fas: 'PPh dividen luar negeri 10%', setuju: 1 }], P: [], R: [{ ...R, sampai: 2027, persen: 30 }], C: [{ ...C, ke: 9, pkp: 2e9, fasil: 1e9 }], B: { a: 1, lalu: 2e9 } }, { ...r, 5: [0], 21: [0] }, 2025).join('|');
  [/K1: pengurangan penghasilan neto hanya/, /K3: pengurangannya Rp1,/, /K3: tertulis tahun ke-1.*ke-2/, /K3: ada pengurangan/, /K3: jumlah modal/, /Bagian A kosong/, /P1: tambahan/, /30%, tidak ada/, /paling lama 5 tahun/, /lebih besar dari jumlah tambahan/, /K2: dimanfaatkan tahun ke-9/, /K2: PPh terutangnya/, /K2: pengurangan PPh-nya/, /lebih besar dari Induk angka 9/, /lebih besar dari PPh terutang/, /angka 5 dijawab Tidak/, /angka 21g dijawab Tidak/].forEach(re => assert.match(x, re));
  assert.match(S.cek13({ A: [], P: [], R: [], C: [], B: {} }, { 16: [1, 0], '21g': [1] }, 2025).join(), /angka 16 dijawab Ya.*21g dijawab Ya/);
  assert.equal(S.daftarDari('L13R', [['Nomor proposal', 'Jumlah biaya', 'Persentase fasilitas'], ['P', 10, 1.5]]).rows[0].persen, 150);
});
test('Lampiran 14: contoh Lampiran XII dan XIII PMK 18/PMK.03/2021', () => {
  const J = 1e6, b = (tahun, sedia, bentuk, t) => ({ tahun, sedia: sedia * J, bentuk, t1: 0, t2: 0, t3: 0, t4: 0, ...Object.fromEntries(Object.entries(t || {}).map(([k, v]) => [k, v * J])) }), U = 'Sarana prasarana dipakai sendiri', D = 'Dana abadi', q = h => h.Y.map(y => [y.tahun, y.pakai / J, y.sisa / J, y.lewat / J]);
  const R = [b(2019, 500, U, { t3: 200 }), b(2019, 0, 'Diberikan ke badan/lembaga lain', { t3: 100 }), b(2019, 0, D, { t3: 200 }), b(2020, 600, U, { t2: 240 }), b(2021, 400, U, { t1: 100 }), b(2022, 100, '')];
  assert.deepEqual(q(S.hitung14({ rows: R }, 2022)), [[2019, 500, 0, 0], [2020, 240, 360, 0], [2021, 100, 300, 0], [2022, 0, 100, 0]]);
  /* sisa lebih 2020 yang belum dipakai diakui sebagai penghasilan di SPT 2024, tidak lebih awal */
  assert.deepEqual([2023, 2024].map(t => S.hitung14({ rows: [R[3]] }, t).lewat / J), [0, 360]);
  const N = [b(2020, 600, U, { t2: 240 }), b(2020, 0, D, { t2: 60 })]; assert.deepEqual(S.baris14({ rows: N }, 2024).map(r => r.lewat / J), [0, 300]);
  assert.deepEqual(S.baris14({ rows: [{ ...N[0], lewat: 5 * J }, N[1]] }, 2024).map(r => r.lewat / J), [5, 0]);
  const x = (rows, t, B, r, l1) => S.cek14({ rows, B }, r, t, l1).join('|');
  assert.equal(x(R, 2022, { sos: 1 }, { '21h': [1] }), '');
  assert.match(x([R[3]], 2023), /harus ditanamkan paling lambat akhir 2024/);
  assert.match(x([R[3]], 2024), /360\.000\.000 tidak ditanamkan.*SPT tahun 2024/); assert.match(x([R[3]], 2025), /sudah diakui sebagai penghasilan di SPT tahun 2024/);
  assert.match(x([R[3]], 2024, {}, null, { s: 'D', LR: { 4003: [1] } }), /koreksi positif di Lampiran 1 baru Rp0/);
  /* seluruhnya dana abadi: kurang 25% dari 600 juta */
  const A = [b(2020, 600, D, { t2: 240, t4: 360 })]; assert.match(x(A, 2024, { sos: 1 }), /baru Rp0, kurang dari syarat 25% \(Rp150\.000\.000\)/); assert.equal(x(A, 2024, { sos: 0 }), '');
  assert.equal(x([b(2020, 80, U, { t1: 60 }), b(2020, 0, D, { t2: 20 })], 2024, { sos: 1 }), '');
  assert.match(x([b(2024, 10, '', { t1: 5, t2: 9 }), b(2026, 1, U)], 2025), /yang dipakai Rp14.*tahun ke-2 terisi.*bentuk penanamannya.*sesudah tahun pajak 2025/);
  assert.match(x([], 2025, {}, { '21h': [1] }), /masih kosong/); assert.match(x([R[5]], 2025, {}, { '21h': [0] }), /dijawab Tidak/);
  assert.deepEqual(S.dariLampiran(null, { L14: { rows: R } }).rinci, { '21h': [1, null] });
});
