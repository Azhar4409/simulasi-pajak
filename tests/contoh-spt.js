'use strict';
/* PDF contoh dengan letak tulisan mengikuti gambar formulir di lampiran PER-11/PJ/2025. Semua nama, NPWP, dan angka karangan. */
const rp = v => (v == null ? '' : (v < 0 ? '-' : '') + Math.abs(v).toLocaleString('id-ID'));
const LEBAR = { ' ': 278, '.': 278, ',': 278, '-': 333, '(': 333, ')': 333, '/': 278, ':': 278, i: 222, l: 222, j: 222, I: 278, t: 278, f: 278, r: 333, m: 833, w: 722, M: 833, W: 944 };
const lebar = (s, u) => [...s].reduce((t, c) => t + (LEBAR[c] ?? (/[A-Z]/.test(c) ? 690 : 556)), 0) * u / 1000;

/* halaman: [{w, h, t: [[x, y dari atas, teks, ukuran?, 'kanan'|'tengah'?]]}] */
function pdf(halaman) {
  const o = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
  const kids = halaman.map(h => {
    const isi = h.t.filter(q => q[2] !== '').map(([x, y, s, u = 6, rata]) => {
      const x0 = rata === 'kanan' ? x - lebar(s, u) : rata === 'tengah' ? x - lebar(s, u) / 2 : x;
      return `BT /F1 ${u} Tf 1 0 0 1 ${x0.toFixed(2)} ${(h.h - y).toFixed(2)} Tm (${s.replace(/[\\()]/g, '\\$&')}) Tj ET`;
    }).join('\n');
    o.push(`<< /Length ${isi.length} >>\nstream\n${isi}\nendstream`, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${h.w} ${h.h}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${o.length + 1} 0 R >>`);
    return `${o.length} 0 R`;
  });
  o[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  let s = '%PDF-1.4\n';
  const di = o.map((b, i) => { const p = s.length; s += `${i + 1} 0 obj\n${b}\nendobj\n`; return p; }), x = s.length;
  s += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${di.map(p => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return new Uint8Array(Buffer.from(s, 'latin1'));
}
/* koordinat gambar formulir -> A4 */
const peta = (x0, x1, y0, lebarHal = 595) => t => t.map(([x, y, ...r]) => [18 + (x - x0) / (x1 - x0) * (lebarHal - 36), 24 + (y - y0) / (x1 - x0) * (lebarHal - 36), ...r]);

const PPN_A = [['Ekspor BKP/BKP Tidak Berwujud/JKP'], ['Penyerahan yang PPN atau PPN dan PPnBM-nya harus dipungut sendiri dengan', 'DPP Nilai Lain atau Besaran Tertentu (dengan Faktur Pajak Kode 04 dan 05)'], ['Penyerahan yang PPN atau PPN dan PPnBM-nya harus dipungut sendiri kepada', 'turis sesuai dengan Pasal 16E UU PPN (dengan Faktur Pajak Kode 06)'],
  ['Penyerahan yang PPN atau PPN dan PPnBM-nya harus dipungut sendiri lainnya', '(dengan Faktur Pajak Kode 01, 09 dan 10)'], ['Penyerahan yang PPN atau PPN dan PPnBM-nya harus dipungut sendiri dengan', 'Faktur Pajak yang dilaporkan secara digunggung'], ['Penyerahan yang PPN atau PPN dan PPnBM-nya harus dipungut oleh Pemungut', 'PPN (dengan Faktur Pajak Kode 02 dan 03)'],
  ['Penyerahan yang mendapat fasilitas PPN atau PPnBM Tidak Dipungut (dengan', 'Faktur Pajak Kode 07)'], ['Penyerahan yang mendapat fasilitas PPN atau PPnBM Dibebaskan (dengan', 'Faktur Pajak Kode 08)'], ['Penyerahan yang mendapat fasilitas PPN atau PPnBM dengan Faktur Pajak', 'yang dilaporkan secara digunggung']];
/* d: {npwp, masa, tahun, status, a: [9 x [harga, nilaiLain, ppn]], m: [4 x [harga, nilaiLain, ppn]], komp} */
function ppn(d) {
  const sum = (L, k) => L.reduce((s, r) => s + (r[k] || 0), 0), pk = sum(d.a.slice(1, 5), 2), pm = sum(d.m, 2) + (d.komp || 0), X = [631, 708, 790, 868];
  const t = [[485, 379, 'SURAT PEMBERITAHUAN MASA', 8], [485, 391, 'PAJAK PERTAMBAHAN NILAI (SPT MASA PPN)', 8], [485, 408, d.judul || 'BAGI PENGUSAHA KENA PAJAK', 7], [806, 383, 'INDUK', 7, 'tengah'], [806, 396, 'Halaman 1', 7, 'tengah'],
    [322, 436, 'Masa Pajak', 6, 'tengah'], [574, 436, 'Tahun Buku', 6, 'tengah'], [786, 436, 'Normal/Pembetulan', 6, 'tengah'], [325, 455, `${d.masa} ${d.tahun}`, 6, 'tengah'], [524, 455, `01-${d.tahun}`, 6, 'tengah'], [580, 455, 's.d.', 6, 'tengah'], [632, 455, `12-${d.tahun}`, 6, 'tengah'], [786, 455, d.status, 6, 'tengah'],
    [199, 488, 'NAMA PKP'], [257, 488, ':'], [265, 488, 'PT CONTOH KARANGAN'], [702, 488, 'NPWP'], [742, 488, ':'], [750, 488, d.npwp], [199, 508, 'ALAMAT'], [257, 508, ':'], [265, 508, 'Jl Contoh 1'], [702, 508, 'KLU'], [742, 508, ':'], [750, 508, '46900'],
    [199, 564, 'I.'], [221, 564, 'PENYERAHAN BARANG DAN JASA'], [600, 550, 'Harga', 5, 'tengah'], [600, 559, 'Jual/Penggantian/', 5, 'tengah'], [600, 568, 'Nilai Ekspor/DPP', 5, 'tengah'], [600, 577, '(Rupiah)', 5, 'tengah'], [676, 554, 'DPP Nilai Lain/', 5, 'tengah'], [676, 563, 'DPP', 5, 'tengah'], [676, 572, '(Rupiah)', 5, 'tengah'], [753, 559, 'PPN', 5, 'tengah'], [753, 568, '(Rupiah)', 5, 'tengah'], [833, 559, 'PPnBM', 5, 'tengah'], [833, 568, '(Rupiah)', 5, 'tengah'],
    [221, 598, 'A.'], [238, 598, 'Penyerahan BKP/JKP yang terutang PPN:']];
  if (d.baru) { /* kepala formulir PER-12/PJ/2026: isian di samping labelnya, status tanpa nomor */
    for (let i = t.length - 1; i >= 0; i--) if (t[i][1] >= 430 && t[i][1] <= 510) t.splice(i, 1);
    t.push([199, 440, 'Nama Pengusaha Kena Pajak'], [330, 440, ':'], [338, 440, 'PT CONTOH KARANGAN'], [600, 440, 'NPWP'], [720, 440, ':'], [728, 440, d.npwp], [199, 463, 'Alamat'], [330, 463, ':'], [600, 463, 'Klasifikasi Lapangan Usaha'], [720, 463, ':'], [728, 463, '46900'],
      [199, 486, 'Nomor Telepon'], [330, 486, ':'], [600, 486, 'Masa Pajak'], [720, 486, ':'], [728, 486, d.masa], [775, 486, 'Periode Pembukuan'], [845, 486, ':'], [850, 486, '01-12'], [199, 509, 'Telepon Seluler'], [330, 509, ':'], [600, 509, 'Normal/Pembetulan'], [720, 509, ':'], [728, 509, d.status]);
  }
  d.a.forEach((r, i) => {
    const y = [618, 641, 668, 695, 719, 743, 763, 784, 806][i], L = PPN_A[i];
    t.push([238, y, `${i + 1}.`], ...L.map((s, k) => [264, y + (L.length > 1 ? (k ? 3 : -6) : 0), s, 5]));
    r.concat(0).forEach((v, k) => { if (!(i === 0 && k) && !(i === 3 && k === 1)) t.push([X[k], y, rp(v || 0), 6, 'kanan']); });
  });
  const P = [['A.', 939, 'dalam Daerah Pabean yang Pajak Masukannya dapat dikreditkan'], ['B.', 962, 'Perolehan BKP/JKP dari dalam negeri dengan DPP Nilai Lain atau Besaran Tertentu yang'], ['C.', 990, 'Perolehan BKP/JKP dari dalam negeri selain dengan DPP Nilai Lain yang Pajak'], ['D.', 1014, 'Perolehan BKP/JKP dari dalam negeri sebagai Pemungut PPN yang Pajak Masukannya']];
  t.push([238, 827, 'Jumlah (I.A.1 + I.A.2 + I.A.3 + I.A.4 + I.A.5 + I.A.6 + I.A.7 + I.A.8 + I.A.9)'], [X[0], 827, rp(sum(d.a, 0)), 6, 'kanan'], [X[2], 827, rp(sum(d.a, 2)), 6, 'kanan'], [X[3], 827, '0', 6, 'kanan'],
    [221, 846, 'B.'], [238, 846, 'Penyerahan barang/jasa yang tidak terutang PPN'], [X[0], 846, '0', 6, 'kanan'], [221, 865, 'C.'], [238, 865, 'Jumlah seluruh penyerahan barang dan jasa (I.A + I.B)'], [X[0], 865, rp(sum(d.a, 0)), 6, 'kanan'],
    [199, 900, 'II.'], [221, 900, 'PEROLEHAN BARANG DAN JASA'], [600, 886, 'Harga', 5, 'tengah'], [753, 895, 'PPN', 5, 'tengah'], [833, 895, 'PPnBM', 5, 'tengah'],
    ...P.flatMap(([a, y, s], i) => [[221, y, a], [238, y - 3, s, 5], [X[0], y, rp(d.m[i][0] || 0), 6, 'kanan'], [X[2], y, rp(d.m[i][2] || 0), 6, 'kanan'], [X[3], y, '0', 6, 'kanan']]),
    [221, 1036, 'E.'], [238, 1036, 'Kompensasi kelebihan Pajak Masukan'], [X[2], 1036, rp(d.komp || 0), 6, 'kanan'], [221, 1056, 'F.'], [238, 1056, 'Hasil penghitungan kembali Pajak Masukan yang telah dikreditkan'], [X[2], 1056, '0', 6, 'kanan'],
    [221, 1078, 'G.'], [238, 1078, 'Jumlah Pajak Masukan yang dapat diperhitungkan (II.A + II.B + II.C + II.D + II.E + II.F)'], [X[0], 1078, rp(sum(d.m, 0)), 6, 'kanan'], [X[2], 1078, rp(pm), 6, 'kanan'],
    [199, 1178, 'III.'], [221, 1178, 'PENGHITUNGAN PPN KURANG BAYAR/LEBIH BAYAR'], [753, 1172, 'PPN', 5, 'tengah'],
    ...[['A.', 'Pajak Keluaran yang harus dipungut sendiri (I.A.2 + I.A.3 + I.A.4 + I.A.5)', pk], ['B.', 'PPN disetor dimuka dalam Masa Pajak yang sama', 0], ['C.', 'Pajak Masukan yang dapat diperhitungkan (II.G)', pm], ['D.', 'Kelebihan pemungutan PPN oleh Pemungut PPN', 0], ['E.', 'PPN kurang atau (lebih) bayar (III.A - III.B - III.C - III.D)', pk - pm + (d.salah || 0)], ['F.', 'PPN kurang atau (lebih) bayar pada SPT yang dibetulkan sebelumnya', 0]].flatMap(([a, s, v], i) => [[221, 1206 + i * 20, a], [238, 1206 + i * 20, s], [X[2], 1206 + i * 20, rp(v), 6, 'kanan']]));
  return { w: 595, h: 842, t: peta(197, 873, 348)(t) };
}

/* Induk halaman 2. v: {VIIIA: [harga, nilai lain, ppn, ppnbm], ...} */
function ppn2(v = {}) {
  const X = [794, 890, 986, 1084], jd = (y, r, s) => [[250, y, r], [280, y, s]];
  const baris = (y, no, s, k, kol = [0, 1, 2, 3]) => [[280, y, no], [302, y, s], ...kol.map(c => [X[c], y, rp((v[k] || [])[c] || 0), 6, 'kanan'])];
  const t = [[611, 185, 'SURAT PEMBERITAHUAN MASA', 8], [611, 200, 'PAJAK PERTAMBAHAN NILAI (SPT MASA PPN)', 8], [611, 220, 'BAGI PENGUSAHA KENA PAJAK', 7], [1014, 190, 'INDUK', 7, 'tengah'], [1014, 205, 'Halaman 2', 7, 'tengah'],
    ...jd(332, 'IV.', 'PPN TERUTANG ATAS KEGIATAN MEMBANGUN SENDIRI'), [280, 369, 'PPN terutang'], [X[0], 369, '0', 6, 'kanan'], [X[2], 369, '0', 6, 'kanan'], ...jd(411, 'V.', 'PEMBAYARAN KEMBALI PAJAK MASUKAN YANG TIDAK DAPAT DIKREDITKAN'), [280, 448, 'PPN yang wajib dibayar kembali'], [X[2], 448, '0', 6, 'kanan'],
    ...jd(491, 'VI.', 'PAJAK PENJUALAN ATAS BARANG MEWAH'), ...['PPnBM yang harus dipungut sendiri (I.A.2 + I.A.3 + I.A.4 + I.A.5)', 'Kelebihan pemungutan PPnBM oleh Pemungut PPN', 'PPnBM kurang atau (lebih) bayar (VI.A - VI.B)', 'PPnBM kurang atau (lebih) bayar pada SPT yang dibetulkan sebelumnya', 'PPnBM kurang atau (lebih) bayar karena pembetulan SPT  (VI.C - VI.D)'].flatMap((s, i) => baris(527 + i * 25, 'ABCDE'[i] + '.', s, 'VI' + 'ABCDE'[i], [3])),
    ...[['VII', 695, 'PEMUNGUT PPN'], ['VIII', 842, 'PIHAK LAIN']].flatMap(([r, y, s]) => [...jd(y, r + '.', 'PEMUNGUTAN PPN ATAU PPN DAN PPNBM OLEH ' + s), ...['Jumlah PPN dan PPnBM yang dipungut', 'PPN dan PPnBM kurang atau (lebih) bayar pada SPT yang dibetulkan sebelumnya', 'PPN dan PPnBM kurang atau (lebih) bayar karena pembetulan SPT'].flatMap((u, i) => baris(y + 37 + i * 25, 'ABC'[i] + '.', u, r + 'ABC'[i]))]),
    ...jd(986, 'IX.', 'KELENGKAPAN SPT'), [280, 1024, '1.'], [350, 1024, 'Dokumen Daftar Rincian Penyerahan Kendaraan Bermotor']];
  return { w: 595, h: 842, t: peta(246, 1099, 146)(t) };
}
/* lampiran: judul kolom ditulis beberapa baris seperti gambar di PER-11. rows: isi sel sesuai urutan kolom, tanpa nomor. Batas kolom dalam piksel gambar */
const FK = lawan => [[[ -13, 'Nama Penjual BKP/BKP Tidak'], [0, 'Berwujud/Pemberi JKP']], [[0, lawan]], [[-31, 'Faktur'], [-18, 'Pajak/Dokumen'], [-6, 'Tertentu/Nota'], [7, 'Retur/Nota'], [20, 'Pembatalan-'], [32, 'Nomor']], [[-13, 'Faktur Pajak/Dokumen'], [0, 'Tertentu/Nota'], [12, 'Pembatalan-Tanggal']], [[-18, 'Harga'], [-6, 'Jual/Penggantian'], [7, 'DPP'], [19, '(Rupiah)']], [[-13, 'DPP Nilai'], [0, 'Lain/DPP'], [12, '(Rupiah)']], [[-6, 'PPN'], [6, '(Rupiah)']], [[-6, 'PPnBM'], [6, '(Rupiah)']], [[-13, 'Kode dan Nomor Seri'], [0, 'Faktur Pajak'], [12, 'Diganti/Diretur']]];
const LAMP = {
  A1: { x: [146, 183, 532, 695, 829, 980, 1127], kol: [[[0, 'Nama Pembeli BKP/Penerima Manfaat BKP Tidak Berwujud']], [[0, 'Dokumen Tertentu-Nomor']], [[0, 'Dokumen Tertentu-Tanggal']], [[0, 'DPP (Rupiah)']], [[0, 'Keterangan']]], rp: [3] },
  A2: { x: [146, 171, 322, 443, 519, 631, 717, 804, 919, 1005, 1127], kol: FK('NPWP/NIK/No Paspor'), rp: [4, 5, 6, 7] },
  B2: { x: [146, 171, 324, 446, 523, 628, 715, 802, 914, 1001, 1125], kol: FK('NPWP'), rp: [4, 5, 6, 7] }, B3: { x: [146, 170, 318, 435, 513, 623, 707, 776, 902, 1005, 1125], kol: FK('NPWP'), rp: [4, 5, 6, 7] },
  B1: { x: [146, 170, 313, 428, 543, 658, 772, 893, 1008, 1125], kol: [[[-6, 'Nama Penjual BKP/BKP Tidak'], [6, 'Berwujud/Pemberi JKP']], [[0, 'NPWP']], [[0, 'Dokumen Tertentu-Nomor']], [[-6, 'Dokumen Tertentu-'], [6, 'Tanggal']], [[-6, 'DPP'], [6, '(Rupiah)']], [[-6, 'PPN'], [6, '(Rupiah)']], [[-6, 'PPnBM'], [6, '(Rupiah)']], [[0, 'Keterangan']]], rp: [4, 5, 6] } };
function lampiran(f, rows, { salah = 0, lanjut = false, mulai = 0, total } = {}) {
  const { x, kol, rp: R } = LAMP[f], y0 = 342, t = [[470, 234, 'DAFTAR ' + f, 6, 'tengah'], [980, 234, 'FORMULIR ' + f, 11, 'tengah'], [155, 265, 'NAMA PKP'], [239, 265, ':'], [253, 265, 'PT CONTOH KARANGAN'], [737, 265, 'MASA'], [871, 265, ':'], [155, 287, 'NPWP'], [239, 287, ':'], [737, 287, 'NORMAL/PEMBETULAN'], [871, 287, ':'], [152, y0, 'No.', 5],
    ...kol.flatMap((L, c) => L.map(([dy, s]) => [(x[c + 1] + x[c + 2]) / 2, y0 + dy, s, 5, 'tengah']))];
  rows.forEach((r, i) => { const y = 400 + i * 30; t.push([158, y, String(mulai + i + 1), 5, 'tengah'], ...r.flatMap((v, c) => (R.includes(c) ? [[x[c + 2] - 3, y, rp(v), 5, 'kanan']] : (Array.isArray(v) ? v : [v]).map((s, k, a) => [x[c + 1] + 3, y + (k - (a.length - 1) / 2) * 11, s, 5])))); });
  if (!lanjut) t.push([389, 858, 'JUMLAH', 6, 'tengah'], ...R.map((c, k) => [x[c + 2] - 3, 858, rp((total || rows).reduce((s, r) => s + r[c], 0) + (k ? 0 : salah)), 5, 'kanan']));
  return { w: 842, h: 595, t: peta(146, 1127, 214, 842)(t) };
}

/* d: {npwp, masa, tahun, status, v: {42,15,22,23,26: [setor, potong]}, rinci: [[kode objek, dpp, pph]]} */
function unifikasi(d) {
  const X = [392, 493, 594, 694, 795, 902], N = [['1', 'PPh Pasal 4 ayat 2', 557, 42, '411128-100'], ['2', 'PPh Pasal 15', 648, 15, '411128-600'], ['3', 'PPh Pasal 22', 716, 22, '411122-100'], ['4', 'PPh Pasal 23', 806, 23, '411124-100'], ['5', 'PPh Pasal 26', 852, 26, '411127-110']];
  const t = [[427, 190, 'SURAT PEMBERITAHUAN MASA PPH UNIFIKASI', 8], [833, 203, 'INDUK', 9, 'tengah'], [339, 254, 'MASA PAJAK', 6, 'tengah'], [719, 254, 'STATUS SPT', 6, 'tengah'], [339, 278, `${d.masa}-${d.tahun}`, 6, 'tengah'], [719, 278, d.status, 6, 'tengah'],
    [155, 320, 'A.1'], [194, 320, 'NPWP/NIK'], [314, 320, ':'], [322, 320, d.npwp], [155, 343, 'A.2'], [194, 343, 'NAMA'], [314, 343, ':'], [322, 343, 'PT CONTOH KARANGAN'], [155, 428, 'B. PAJAK PENGHASILAN'], ...['B.3', 'B.4', 'B.5', 'B.6', 'B.7', 'B.8'].map((s, i) => [[346, 446, 547, 648, 748, 853][i], 540, s, 5, 'tengah'])];
  const jml = [0, 0, 0, 0, 0, 0];
  N.forEach(([no, nama, y, k, kjs]) => {
    const [s = 0, p = 0] = d.v[k] || [], b = [s, p, 0, s + p, 0, s + p];
    b.forEach((v, i) => { jml[i] += v; });
    t.push([167, y, no, 6, 'tengah'], [186, y, nama], ...b.map((v, i) => [X[i], y, rp(v), 6, 'kanan']), [186, y + 22, `KJS : ${kjs}`], ...b.map((v, i) => [X[i], y + 22, i === 2 ? '' : rp(v), 6, 'kanan']));
  });
  t.push([167, 898, '6', 6, 'tengah'], [186, 898, 'Total Pajak'], [186, 913, 'Penghasilan'], ...jml.slice(0, 5).map((v, i) => [X[i], 898, rp(v), 6, 'kanan']), [600, 948, 'PERNYATAAN DAN TANDA TANGAN', 6, 'tengah']);
  const H = [{ w: 595, h: 842, t: peta(150, 907, 178)(t) }];
  if (d.rinci) H.push({ w: 842, h: 595, t: peta(150, 1445, 138, 842)([[163, 157, 'DAFTAR-I', 9], [185, 181, 'MASA PAJAK'], [255, 181, ':'], [268, 181, `${d.masa}-${d.tahun}`], [163, 261, 'TABEL I. BPPU', 8], ...[175, 225, 308, 395, 481, 556, 615, 674, 741, 802, 867].map((x, i) => [x, 339, `A.${i + 1}`, 4, 'tengah']),
    ...d.rinci.flatMap(([kode, dpp, pph, st = 'NORMAL'], i) => { const y = 357 + i * 23; return [[172, y, String(i + 1), 5], [187, y, '0123456789012345', 4], [270, y, 'PT LAWAN', 5], [354, y, '2600ABC1', 5], [452, y, '15-10-2026', 5], [530, y, 'PPh', 5], [615, y, kode, 5, 'tengah'], [777, y, rp(dpp), 5, 'kanan'], [808, y, '2', 5, 'kanan'], [906, y, rp(pph), 5, 'kanan'], [1175, y, '0123456789012345000000', 3], [1289, y, st, 5, 'tengah']]; })]) });
  return H;
}

/* Induk Unifikasi dengan semua baris KJS seperti gambar PER-11. k: {'42:411128-402': [setor, potong, telah]}, dtp: {pasal: nilai} */
const KJS = [[42, 'PPh Pasal 4 ayat 2', ['411128-100', '411128-402', '411128-403']], [15, 'PPh Pasal 15', ['411128-600', '411129-600']], [22, 'PPh Pasal 22', ['411122-100', '411122-900', '411122-910']], [23, 'PPh Pasal 23', ['411124-100']], [26, 'PPh Pasal 26', ['411127-110']]];
function indukUni(d) {
  const X = [490, 616, 741, 867, 992, 1126], t = [[533, 241, 'SURAT PEMBERITAHUAN MASA PPH UNIFIKASI', 8], [1041, 260, 'INDUK', 9, 'tengah'], [423, 320, 'MASA PAJAK', 6, 'tengah'], [898, 320, 'STATUS SPT', 6, 'tengah'], [423, 347, `${d.masa}-${d.tahun}`, 6, 'tengah'], [898, 347, d.status, 6, 'tengah'], [193, 403, 'A.1'], [242, 403, 'NPWP/NIK'], [393, 403, ':'], [402, 403, d.npwp], [189, 539, 'B. PAJAK PENGHASILAN']];
  let y = 700; const T = [0, 0, 0, 0, 0];
  KJS.forEach(([p, nama, L], i) => {
    const isi = L.map(k => (d.k[`${p}:${k}`] || [0, 0, 0])), S = c => isi.reduce((a, r) => a + (r[c] || 0), 0), dtp = (d.dtp || {})[p] || 0, h = S(0) + S(1) - dtp, P = [S(0), S(1), dtp, h, S(2), S(2) ? h - S(2) : 0];
    P.slice(0, 5).forEach((v, c) => { T[c] += v; });
    t.push([208, y, String(i + 1), 6, 'tengah'], [232, y, nama], ...P.map((v, c) => [X[c], y, rp(v), 6, 'kanan'])); y += 28;
    L.forEach((k, n) => { const [a, b, c = 0] = isi[n], hk = a + b - (dtp && a + b ? dtp : 0); t.push([232, y, `KJS : ${k}`], ...[a, b, null, hk, c, c ? hk - c : 0].map((v, q) => [X[q], y, rp(v), 6, 'kanan'])); y += 28.5; });
  });
  t.push([208, y, '6', 6, 'tengah'], [232, y, 'Total Pajak'], [232, y + 19, 'Penghasilan'], ...T.map((v, c) => [X[c], y, rp(v), 6, 'kanan']), [660, y + 62, 'PERNYATAAN DAN TANDA TANGAN', 6, 'tengah']);
  return { w: 595, h: 842, t: peta(187, 1133, 210)(t) };
}
/* DAFTAR-I, DAFTAR-II, dan LAMPIRAN-I. tabel: [{judul, awalan, rows, akhir: [[teks, 'T.n', nilai]]}] */
const X1 = [208, 230, 332, 439, 548, 658, 731, 805, 878, 973, 1032, 1135, 1254, 1448, 1547, 1675, 1786], X2 = [208, 231, 379, 554, 671, 790, 909, 1028, 1156, 1262, 1400, 1520], X3 = [203, 222, 347, 494, 593, 693, 793, 893, 994, 1067, 1138, 1265, 1318, 1404, 1512, 1601, 1718, 1819];
const J1 = [['NIK/NPWP'], ['NAMA'], ['NOMOR BUKTI', 'PEMOTONGAN /', 'PEMUNGUTAN'], ['TANGGAL BUKTI', 'PEMOTONGAN /', 'PEMUNGUTAN'], ['JENIS', 'PAJAK'], ['KODE OBJEK', 'PAJAK'], ['OBJEK', 'PAJAK'], ['DASAR', 'PENGENAAN', 'PAJAK', '(Rp)'], ['TARIF', '(%)'], ['PAJAK', 'PENGHASILAN', '(Rp)'], ['FASILITAS', 'PERPAJAKAN'], ['UANG PERSEDIAAN / PEMBAYARAN', 'LANGSUNG'], ['NITKU / SUBUNIT', 'ORGANISASI'], ['STATUS'], ['KODE JENIS', 'SETORAN']];
const JUDUL = { 'DAFTAR-I': [X1, J1], 'DAFTAR-II': [X2, [['JENIS PAJAK'], ['KODE OBJEK PAJAK'], ['OBJEK PAJAK'], ...J1.slice(7, 11), ...J1.slice(12)]], 'LAMPIRAN-I': [X3, [['NPWP PENERIMA', 'PENGHASILAN'], ['NAMA PENERIMA'], ['IDENTITAS AKUN', 'PENERIMA'], ['NPWP PEMBERI', 'PENGHASILAN'], ['NAMA PEMBERI', 'PENGHASILAN'], ['IDENTITAS AKUN', 'PEMBERI'], ['KODE OBJEK', 'PAJAK'], ['NOMOR', 'DOKUMEN'], ['TANGGAL', 'DOKUMEN'], ...J1.slice(7, 11), ...J1.slice(12)]] };
function daftarUni(nama, d, tabel) {
  const [x, J] = JUDUL[nama], t = [[203, 200, nama, 9], [210, 227, 'H.1', 3], [232, 225, 'MASA PAJAK'], [319, 225, ':'], [340, 225, `${d.masa}-${d.tahun}`], [210, 247, 'H.2', 3], [232, 246, 'NPWP'], [319, 246, ':'], [340, 246, d.npwp], [203, 285, 'DAFTAR PPh UNIFIKASI', 9]];
  let y = 328;
  tabel.forEach(({ judul, awalan, rows, akhir }) => {
    t.push([203, y, judul, 8], [211, y + 53, 'No.', 3.5], ...J.flatMap((L, c) => L.map((s, k) => [(x[c + 1] + x[c + 2]) / 2, y + 53 + (k - (L.length - 1) / 2) * 13, s, 3.5, 'tengah'])), ...x.slice(0, -1).map((_, c) => [(x[c] + x[c + 1]) / 2, y + 96, `${awalan}.${c + 1}`, 3, 'tengah']));
    y += 116;
    rows.forEach((r, i) => { t.push([(x[0] + x[1]) / 2, y, String(i + 1), 4, 'tengah'], ...r.map((v, c) => (typeof v === 'number' ? [x[c + 2] - 3, y, rp(v), 4, 'kanan'] : [x[c + 1] + 3, y, v, 3.5]))); y += 29; });
    akhir.forEach(([s, n, v]) => { t.push([1020, y, s, 4, 'kanan'], [1034, y, n, 3], [1130, y, rp(v), 4, 'kanan']); y += 18; });
    y += 20;
  });
  return { w: 842, h: 595, t: peta(186, 1840, 174, 842)(t) };
}

/* d: {npwp, masa, tahun, status, pot, lebih, bruto} */
function pph21(d) {
  const R = (y, L) => L.flatMap(([s, v], i) => [[180, y + i * 16, `${i + 1}.`], [203, y + i * 16, s], ...(v == null ? [] : [[607, y + i * 16, '411121-100', 5, 'tengah'], [790, y + i * 16, rp(v), 6, 'kanan']])]);
  const baris = p => [`PPh Pasal ${p} yang Dipotong`, `Kelebihan Penyetoran PPh Pasal ${p} dari Masa Pajak Sebelumnya`, `Pembayaran PPh Pasal ${p} dengan SP2D (Hanya untuk Instansi Pemerintah)`, `PPh Pasal ${p} yang Kurang (Lebih) Disetor (1-2-3) (Apabila ada lebih setor akan dikompensasikan)`, `PPh Pasal ${p} yang Kurang (Lebih) Disetor pada SPT yang Dibetulkan`, `PPh Pasal ${p} yang Kurang (Lebih) Disetor Karena Pembetulan (4-5) (Apabila ada Lebih Setor akan dikompensasikan)`];
  const isi = [d.pot, d.lebih || 0, 0, d.pot - (d.lebih || 0), 0, 0];
  const t = [[437, 280, 'SURAT PEMBERITAHUAN (SPT) MASA', 8], [437, 291, 'PAJAK PENGHASILAN (PPh)', 7], [437, 301, 'PASAL 21 DAN/ATAU PASAL 26', 6], [759, 293, 'INDUK', 9, 'tengah'], [276, 336, 'MASA PAJAK', 6, 'tengah'], [496, 336, 'TAHUN PAJAK', 6, 'tengah'], [717, 336, 'STATUS', 6, 'tengah'], [276, 355, d.masa, 6, 'tengah'], [496, 355, String(d.tahun), 6, 'tengah'], [717, 355, d.status, 6, 'tengah'],
    [170, 395, 'A.1'], [190, 395, 'NPWP/NIK'], [283, 395, ':'], [292, 395, d.npwp], [170, 476, 'B. PAJAK PENGHASILAN PASAL 21'], ...R(536, baris(21).map((s, i) => [s, isi[i]])), [170, 717, 'C. PAJAK PENGHASILAN PASAL 26'], ...R(778, baris(26).map(s => [s, 0]))];
  const H = [{ w: 595, h: 842, t: peta(166, 828, 272)(t) }];
  if (d.bruto != null) H.push({ w: 842, h: 595, t: peta(184, 1399, 266, 842)([[737, 283, 'DAFTAR PEMOTONGAN BULANAN PPH PASAL 21 BAGI PEGAWAI TETAP', 6, 'tengah'], [1297, 310, 'L-IA', 10, 'tengah'], [188, 429, '1', 4], [200, 429, '3201012345678901', 5], [305, 429, 'BUDI', 5], [660, 429, '21-100-01', 5], [880, 429, rp(d.bruto), 5, 'kanan'], [1080, 429, rp(d.pot), 5, 'kanan'],
    [188, 762, '21', 4], [195, 762, 'JUMLAH PENGHASILAN BRUTO DAN PPh PASAL 21 DITANGGUNG PEMERINTAH', 5], [880, 762, '0', 5, 'kanan'], [1080, 762, '0', 5, 'kanan'], [188, 779, '22', 4], [195, 779, 'JUMLAH PENGHASILAN BRUTO DAN PPh PASAL 21 DILAKUKAN PEMOTONGAN', 5], [880, 779, rp(d.bruto), 5, 'kanan'], [1080, 779, rp(d.pot), 5, 'kanan'],
    [188, 796, '23', 4], [195, 796, 'TOTAL TOTAL PENGHASILAN BRUTO, PPh DIPOTONG DAN PPh DITANGGUNG PEMERINTAH', 5], [880, 796, rp(d.bruto), 5, 'kanan'], [1080, 796, rp(d.pot), 5, 'kanan']]) });
  return H;
}

/* Induk PPh 21/26 lengkap dengan bagian ditanggung pemerintah. d.b dan d.c: enam baris, d.dtp: [21, 26] */
function induk21(d) {
  const [H] = pph21({ ...d, pot: 0 }), t = H.t.filter(i => !/PPh Pasal|Kelebihan|Pembayaran|^\d\.$|^411121-100$|^0$/.test(i[2])), P = peta(166, 828, 272);
  const baris = p => [`PPh Pasal ${p} yang Dipotong`, `Kelebihan Penyetoran PPh Pasal ${p} dari Masa Pajak Sebelumnya`, `Pembayaran PPh Pasal ${p} dengan SP2D (Hanya untuk Instansi Pemerintah)`, `PPh Pasal ${p} yang Kurang (Lebih) Disetor (1-2-3) (Apabila ada lebih setor akan dikompensasikan)`, `PPh Pasal ${p} yang Kurang (Lebih) Disetor pada SPT yang Dibetulkan`, `PPh Pasal ${p} yang Kurang (Lebih) Disetor Karena Pembetulan (4-5) (Apabila ada Lebih Setor akan dikompensasikan)`];
  const R = (y, L, v, k) => L.flatMap((s, i) => [[180, y + i * 16, `${i + 1}.`], [203, y + i * 16, s], [607, y + i * 16, k, 5, 'tengah'], [790, y + i * 16, rp(v[i]), 6, 'kanan']]);
  const D = (y, p, v, k) => [[170, y, `II. PAJAK PENGHASILAN PASAL ${p} DITANGGUNG PEMERINTAH`], [180, y + 15, 'NO'], [350, y + 15, 'URAIAN'], [607, y + 15, 'KAP-KJS', 5, 'tengah'], [759, y + 15, 'JUMLAH (Rp)', 5, 'tengah'], ...(v ? [[180, y + 38, '1.'], [203, y + 38, `PPh Pasal ${p} Ditanggung Pemerintah`], [607, y + 38, k, 5, 'tengah'], [790, y + 38, rp(v), 6, 'kanan']] : [])];
  const [a, b] = d.dtp || [0, 0];
  return { w: 595, h: 842, t: [...t, ...P([...R(536, baris(21), d.b, '411121-100'), ...D(640, 21, a, '411121-100'), ...R(778, baris(26), d.c || [0, 0, 0, 0, 0, 0], '411127-100'), ...D(882, 26, b, '411127-100'), [437, 960, 'D. PERNYATAAN DAN TANDA TANGAN PEMOTONG', 6, 'tengah']])] };
}
/* L-IA, L-IB, L-II, L-III. kaki: [[teks, bruto, pph]] */
const JD21 = { 'L-IA': [[229, 243, 375, 548, 681, 814, 947, 1106, 1186, 1358, 1465, 1518, 1624, 1686, 1749], ['NPWP/NIK', 'NAMA', 'NOMOR', 'TANGGAL', 'KODE OBJEK PAJAK', 'PENGHASILAN BRUTO (Rp)', 'TARIF PAJAK (%)', 'PPh TERUTANG (Rp)', 'FASILITAS PERPAJAKAN', 'KODE NEGARA', 'NITKU', 'KAP-KJS', 'STATUS']],
  'L-IB': [[236, 249, 379, 549, 699, 841, 982, 1139, 1309, 1414, 1518, 1623, 1675, 1728], ['NPWP/NIK', 'NAMA', 'NOMOR', 'TANGGAL', 'KODE OBJEK PAJAK', 'PENGHASILAN BRUTO (Rp)', 'PPh TERUTANG (Rp)', 'FASILITAS PAJAK', 'KODE NEGARA', 'NITKU', 'KAP-KJS', 'STATUS']],
  'L-II': [[192, 227, 384, 523, 698, 891, 996, 1100, 1292, 1450, 1519, 1624, 1729], ['NPWP/NIK', 'NAMA', 'NOMOR', 'TANGGAL (dd - mm - yyyy)', 'KODE OBJEK PAJAK', 'PENGHASILAN BRUTO', 'PPh TERUTANG', 'MASA PEROLEHAN PENGHASILAN', 'KODE NEGARA', 'NITKU', 'STATUS']],
  'L-III': [[232, 246, 388, 572, 657, 756, 841, 941, 1054, 1168, 1281, 1465, 1550, 1635, 1721], ['NPWP/NIK', 'NAMA', 'JENIS PPh', 'NOMOR', 'TANGGAL', 'KODE OBJEK PAJAK', 'OBJEK PAJAK', 'PENGHASILAN BRUTO (Rp)', 'PPh TERUTANG (Rp)', 'FASILITAS PAJAK', 'NITKU', 'KAP-KJS', 'STATUS']] };
function daftar21(nama, d, rows, kaki, mulai = 1) {
  const [x, J] = JD21[nama], n = J.indexOf('NOMOR'), t = [[900, 351, 'DAFTAR PEMOTONGAN PAJAK PENGHASILAN PASAL 21', 6, 'tengah'], [1620, 385, nama, 10, 'tengah'], [349, 400, 'H.1', 3], [364, 400, 'NPWP/NIK :', 4], [430, 400, d.npwp, 4], [349, 421, 'H.2', 3], [364, 421, 'MASA PAJAK (mm-yyyy)', 4], [470, 421, `${d.bln} / ${d.tahun}`, 4], [x[0] + 1, 477, 'No.', 3], [(x[n + 1] + x[n + 3]) / 2, 450, 'BUKTI PEMOTONGAN', 3, 'tengah'],
    ...J.map((s, i) => [(x[i + 1] + x[i + 2]) / 2, i === n || i === n + 1 ? 487 : 477, s, 3, 'tengah']), ...x.slice(0, -1).map((_, i) => [(x[i] + x[i + 1]) / 2, 520, `A.${i + 1}`, 2.5, 'tengah'])];
  rows.forEach((r, i) => { const y = 540 + i * 21; t.push([(x[0] + x[1]) / 2, y, String(mulai + i), 3, 'tengah'], ...r.map((v, c) => (typeof v === 'number' ? [x[c + 2] - 3, y, J[c].startsWith('TARIF') ? String(v).replace('.', ',') : rp(v), 3.5, 'kanan'] : [x[c + 1] + 2, y, v, 3]))); });
  const b = J.findIndex(s => /BRUTO/.test(s)), q = J.findIndex(s => /TERUTANG/.test(s));
  kaki.forEach(([s, v, w], i) => { const y = 953 + i * 21; t.push([x[0] + 2, y, String(21 + i), 3], [x[1] + 2, y, s, 4], [x[b + 1] + 2, y, `T${i * 2 + 1}`, 3], [x[b + 2] - 3, y, rp(v), 3.5, 'kanan'], [x[q + 1] + 2, y, `T${i * 2 + 2}`, 3], [x[q + 2] - 3, y, rp(w), 3.5, 'kanan']); });
  return { w: 842, h: 595, t: peta(180, 1760, 330, 842)(t) };
}

/* d: {npwp, tahun, neto, rugi, pph} */
function badan(d) {
  const t = [[461, 349, 'SPT TAHUNAN', 9], [461, 361, 'PAJAK PENGHASILAN (PPh)', 7], [461, 373, 'WAJIB PAJAK BADAN', 7], [785, 357, 'INDUK', 8, 'tengah'], [785, 371, 'HALAMAN 1', 5, 'tengah'], [162, 401, 'TAHUN PAJAK/BAGIAN TAHUN PAJAK', 5], [382, 401, 'PERIODE PEMBUKUAN', 5], [589, 401, 'STATUS', 5], [189, 433, 'BAGIAN TAHUN PAJAK', 5], [347, 433, 'BULAN MULAI', 5], [585, 433, 'NORMAL', 5], [585, 450, 'PEMBETULAN', 5],
    ...[...String(d.tahun)].map((c, i) => [182 + i * 35, 458, c, 7, 'tengah']), [174, 500, d.label || 'NPWP', 6], [565, 500, d.npwp, 6], [150, 813, 'D.  PENGHITUNGAN PPh', 6],
    [174, 939, '7', 6, 'tengah'], [184, 939, 'Penghasilan Neto Fiskal Setelah Fasilitas Pajak'], [592, 939, '('], [605, 939, '4', 6, 'tengah'], [622, 939, '-'], [639, 939, '5', 6, 'tengah'], [656, 939, '-'], [673, 939, '6', 6, 'tengah'], [685, 939, ')'], [835, 939, rp(d.neto), 6, 'kanan'],
    [174, 956, '8', 6, 'tengah'], [184, 956, 'Apakah terdapat kerugian fiskal yang dapat dikompensasikan?'], [620, 956, 'TIDAK', 5], [668, 956, 'YA', 5], [835, 956, rp(d.rugi || 0), 6, 'kanan'],
    [174, 982, '9', 6, 'tengah'], [184, 982, 'Penghasilan Kena Pajak'], [626, 982, '('], [639, 982, '7', 6, 'tengah'], [656, 982, '-'], [673, 982, '8', 6, 'tengah'], [685, 982, ')'], [835, 982, rp(d.neto - (d.rugi || 0)), 6, 'kanan'],
    [174, 1100, '12', 6, 'tengah'], [184, 1100, 'PPh Terutang'], [573, 1100, '('], [587, 1100, '11', 6, 'tengah'], [608, 1100, 'x'], [622, 1100, '('], [639, 1100, '9', 6, 'tengah'], [656, 1100, '-'], [673, 1100, '10', 6, 'tengah'], [685, 1100, '))'], [835, 1100, rp(d.pph), 6, 'kanan'], [150, 1128, 'E.  PENGURANG PPh TERUTANG', 6]];
  return { w: 595, h: 842, t: peta(148, 854, 335)(t) };
}

/* Induk Badan dua halaman, semua butir yang punya jumlah. d.v: {butir: jumlah}, d.tarif: 'a'..'d', d.ya: butir halaman 2 yang dijawab Ya */
function indukBadan(d) {
  const v = d.v, u = (y, k) => (v[k] == null ? [] : [[1041, y, rp(v[k]), 6, 'kanan']]), yt = (y, k, x = 743) => [...(d.ya ? [[(d.ya.includes(k) ? x + 76 : x + 10), y, 'X', 6, 'tengah']] : []), [x + 31, y, 'TIDAK', 5], [x + 92, y, 'YA', 5]], f = (y, L) => { const t = [[1041 - 330 - L.length * 40, y, '(']]; L.forEach((n, i) => { t.push([1041 - 310 - (L.length - i) * 40, y, n, 5]); if (i < L.length - 1) t.push([1041 - 290 - (L.length - i) * 40, y, '-', 5]); }); return [...t, [858, y, ')']]; };
  const B = (y, no, L, k, tanya, r) => [[212, y, no, 5], ...L.map((s, i) => [no.length > 2 ? 252 : 230, y + i * 13.5, s, 5]), ...(tanya ? yt(y + (tanya - 1) * 13.5, k) : []), ...(r ? f(y, r) : []), ...u(y + ((tanya || 1) - 1) * 13.5, k)];
  const t = [[575, 432, 'SPT TAHUNAN', 9], [575, 448, 'PAJAK PENGHASILAN (PPh)', 7], [575, 464, 'WAJIB PAJAK BADAN', 7], [981, 445, 'INDUK', 8, 'tengah'], [981, 463, 'HALAMAN 1', 5, 'tengah'], [201, 499, 'TAHUN PAJAK/BAGIAN TAHUN PAJAK', 5], [478, 499, 'PERIODE PEMBUKUAN', 5], [735, 499, 'STATUS', 5], [235, 539, 'BAGIAN TAHUN PAJAK', 5], [434, 539, 'BULAN MULAI', 5], ...[...String(d.tahun)].map((c, i) => [227 + i * 43, 570, c, 7, 'tengah']),
    [208, 623, '1.', 5], [230, 623, 'NPWP', 6], [703, 623, d.npwp, 6], [212, 720, '1', 5], [230, 720, 'Sektor Usaha Laporan Keuangan pada Lampiran 1', 5], [705, 720, d.sektor, 5],
    ...B(841, '1 a', ['Apakah Wajib Pajak menerima atau memperoleh penghasilan dari usaha dengan', 'peredaran bruto tertentu yang dikenakan PPh yang bersifat final?'], 'C1a', 1), ...B(885, 'b  ', ['Apakah penghasilan Wajib Pajak semata-mata hanya penghasilan dari usaha dengan', 'peredaran bruto tertentu yang dikenakan PPh yang bersifat final?'], 'C1b', 2), ...B(920, '2', ['Apakah Wajib Pajak menerima atau memperoleh penghasilan yang dikenakan PPh', 'yang bersifat final?'], 'C2', 1), ...B(965, '3', ['Apakah Wajib Pajak menerima atau memperoleh penghasilan yang tidak termasuk', 'objek pajak?'], 'C3', 1), [187, 1015, 'D.  PENGHITUNGAN PPh', 6],
    ...B(1035, '4', ['Penghasilan Neto Fiskal Sebelum Fasilitas Pajak', 'Diisi dari Lampiran 1 (sesuai sektor usaha) Bagian A Kolom (10)'], '4'), ...B(1065, '5', ['Apakah Wajib Pajak memperoleh Fasilitas Perpajakan dalam rangka', 'Penanaman Modal berupa pengurangan penghasilan neto?'], '5', 2), ...B(1109, '6', ['Apakah Wajib Pajak memperoleh Fasilitas Pengurangan Penghasilan Bruto atas', 'Kegiatan Praktik Kerja, Pemagangan, dan/atau Pembelajaran dalam rangka', 'Pembinaan dan Pengembangan Sumber Daya Manusia'], '6', 1), ...B(1171, '7', ['Penghasilan Neto Fiskal Setelah Fasilitas Pajak'], '7', 0, ['4', '5', '6']), ...B(1192, '8', ['Apakah terdapat kerugian fiskal yang dapat dikompensasikan?'], '8', 1), ...B(1225, '9', ['Penghasilan Kena Pajak'], '9', 0, ['7', '8']), ...B(1244, '10', ['Apakah Wajib Pajak memperoleh Fasilitas Pengurangan Penghasilan Bruto', 'untuk Kegiatan Penelitian dan Pengembangan Tertentu?'], '10', 2),
    [212, 1287, '11', 5], [230, 1287, 'Tarif Pajak: (pilih salah satu)', 5], [905, 1287, d.tarif, 6, 'tengah'], [234, 1302, 'a.', 5], [252, 1302, 'Tarif Ketentuan Umum sebagaimana Pasal 17 ayat (1) huruf b UU PPh', 5], [234, 1342, 'd.', 5], [252, 1342, 'Tarif Lainnya', 5], [747, 1342, 'Persentase tarif lainnya:', 5], ...(d.persen ? [[905, 1342, String(d.persen), 5, 'tengah']] : []), [920, 1342, '%', 5], ...B(1374, '12', ['PPh Terutang'], '12', 0, ['11', '9', '10']), [230, 1387, 'Jika pada angka 11 memilih huruf c, PPh Terutang diisi berdasarkan Lampiran 8', 3], [187, 1407, 'E.  PENGURANG PPh TERUTANG', 6],
    ...B(1430, '13', ['Apakah terdapat kredit pajak yang dibayarkan di luar negeri dan/atau dipotong/dipungut', 'oleh pihak lain?'], '13', 1), ...B(1474, '14', ['Angsuran PPh Pasal 25'], '14'), ...B(1497, '15', ['STP PPh Pasal 25 (hanya pokok pajak)'], '15'), ...B(1518, '16', ['Apakah Wajib Pajak memperoleh Fasilitas Pengurangan PPh Badan?'], '16', 1), ...B(1574, '17 a', ['PPh yang Kurang/Lebih Bayar'], '17a', 0, ['12', '13', '14', '15', '16']), ...B(1593, 'b  ', ['Apakah terdapat Surat Keputusan Persetujuan Pengangsuran atau Penundaan', 'Pembayaran Pajak?'], '17b', 2), ...B(1638, 'c  ', ['PPh yang masih harus dibayar atau lebih dibayar'], '17c', 0, ['17a', '17b']), [212, 1657, '18', 5], [230, 1657, 'Pembetulan (diisi apabila Status SPT adalah Pembetulan)', 5], ...B(1677, 'a  ', ['PPh yang Kurang/Lebih Bayar pada SPT yang dibetulkan'], '18a'), ...B(1698, 'b  ', ['PPh yang Kurang/Lebih Bayar karena pembetulan'], '18b', 0, ['17a', '18a'])];
  const H = (y, k, L) => [[230, y, k, 5], ...L.map((s, i) => [252, y + i * 16, s, 5]), ...yt(y + (L.length - 1) * 16, '21' + k, 895)];
  const t2 = [[981, 196, 'INDUK', 8, 'tengah'], [981, 215, 'HALAMAN 2', 5, 'tengah'], [252, 376, 'Lebih Bayar pada Angka 17 atau 18b mohon untuk: (pilih salah satu)', 5], [252, 456, 'Nomor Rekening', 5], [490, 456, '1234567890', 5], [212, 545, '20', 5], [230, 545, 'Apakah Wajib Pajak merupakan Wajib Pajak tertentu yang harus menyampaikan', 5], ...yt(543, '20'), ...u(543, '20'), ...H(640, 'a', ['Apakah terdapat transaksi yang dipengaruhi hubungan istimewa atau transaksi dengan pihak yang', 'merupakan penduduk tax haven country?']), ...H(797, 'e', ['Apakah Wajib Pajak membebankan biaya penyusutan dan/atau amortisasi fiskal?']), [252, 1000, 'Kelebihan PPh yang bersifat final atas penghasilan dari usaha dengan peredaran bruto tertentu yang dapat', 5], [252, 1018, 'diajukan pengembalian pajak', 5], ...u(1018, '21j'), [187, 1057, 'I.  LAMPIRAN LAINNYA', 6], [230, 1083, 'Laporan Keuangan', 5], [1025, 1083, '1', 5]];
  return [{ w: 595, h: 842, t: peta(185, 1067, 418)(t) }, { w: 595, h: 842, t: peta(185, 1067, 170)(t2) }];
}
/* Lampiran 1: isi dari susunan aplikasi, letak kolom menurut gambar Lampiran 1C. lr dan nr: {akun: [...]} termasuk jumlahnya */
function lampiran1(s, d, F, lr, nr) {
  const X = [555, 629, 704, 778, 852, 926, 1000, 1075], t = [[1001, 206, `LAMPIRAN 1${s}`, 9, 'tengah'], [448, 185, 'SPT TAHUNAN', 8], [448, 202, 'PAJAK PENGHASILAN (PPh) WAJIB PAJAK BADAN', 6], [448, 272, 'NPWP', 5], [505, 272, d.npwp, 5], [205, 302, 'A.  LAPORAN LABA RUGI', 5], [221, 363, '(1)', 4, 'tengah'], [360, 363, '(2)', 4, 'tengah'], ...['(3)', '(4)', '(5)', '(6) = (3)-(4)-(5)', '(7)', '(8)', '(9)', '(10)'].map((k, i) => [X[i] - 37, 363, k, 3.5, 'tengah'])];
  const J = s === 'B' ? 9.6 : 12;
  let y = 377;
  F.LR.bagian().forEach(b => { t.push([243, y, b.judul, 4]); y += J; b.baris.forEach(([a, , u]) => { const v = lr[a] || []; t.push([221, y, a, 4, 'tengah'], [243, y, u, 3.5]); v.forEach((n, i) => { if (n != null) t.push(i === 6 ? [X[6] - 37, y, n, 3, 'tengah'] : [X[i] - 3, y, rp(n), 3.5, 'kanan']); }); y += J; }); });
  t.push([205, y + 10, 'B.  LAPORAN POSISI KEUANGAN', 5], ...[[221, '(1)'], [400, '(2)'], [593, '(3)'], [723, '(1)'], [870, '(2)'], [1038, '(3)']].map(([x, k]) => [x, y + 30, k, 4, 'tengah']));
  const y0 = y + 44; let q = y0, kn = false;
  F.NR.bagian().forEach(b => { if (/^Liabilitas Jangka Pendek/.test(b.judul)) { q = y0; kn = true; } t.push([kn ? 745 : 243, q, b.judul, 4]); q += J; b.baris.forEach(([a, , u]) => { const v = (nr[a] || [])[0]; t.push([kn ? 723 : 221, q, a, 4, 'tengah'], [kn ? 745 : 243, q, u, 3]); if (v != null) t.push([kn ? 1070 : 626, q + 0.6, F.NR.kurung.includes(a) && v ? `( ${rp(v)} )` : rp(v), 3.5, 'kanan']); q += J; }); });
  return { w: 595, h: 842, t: peta(185, 1077, 170)(t) };
}

/* baris tabel: teks mulai dari tepi kiri kolom, angka rata kanan. w: tepi kolom */
const selBaris = (w, y, r, u = 4.5) => r.map((v, c) => (v == null || v === '' ? null : typeof v === 'number' ? [w[c + 1] - 4, y, rp(v), u, 'kanan'] : [w[c] + 3, y, v, u])).filter(Boolean);
/* Lampiran 3. A: [nama, negara, tanggal, jenis, neto, nilai, mata uang, valas, kredit], B: [nama, npwp, jenis, dpp, pph, nomor, tanggal]. j: angka di baris JUMLAH */
function lampiran3(d, A, B, j) {
  const a = [206, 227, 354, 417, 509, 578, 684, 790, 853, 959, 1065], b = [206, 227, 396, 509, 599, 726, 853, 980, 1065], kode = (w, y, titik = '') => w.slice(1).map((x, i) => [(x + w[i]) / 2, y, `(${i + 1})${titik}`, 4.5, 'tengah']);
  const t = [[422, 247, 'SPT TAHUNAN', 8], [422, 263, 'PAJAK PENGHASILAN (PPh) WAJIB PAJAK BADAN', 6], [980, 268, 'LAMPIRAN 3', 9, 'tengah'], [422, 305, 'DAFTAR PPh YANG DIPOTONG/DIPUNGUT OLEH PIHAK LAIN', 5], [913, 314, 'TAHUN PAJAK/BAGIAN TAHUN PAJAK', 4], [420, 338, 'NPWP', 5], [485, 338, d.npwp, 5],
    [190, 374, 'A.', 5], [210, 374, 'PENGHASILAN DARI LUAR NEGERI', 5], [216, 432, 'NO.', 4, 'tengah'], [322, 413, 'PEMOTONG PAJAK', 4, 'tengah'], [290, 451, 'NAMA', 4, 'tengah'], [385, 451, 'NEGARA', 4, 'tengah'], [631, 425, 'PENGHASILAN', 4, 'tengah'], [631, 439, 'NETO (Rp)', 4, 'tengah'], [1012, 425, 'KREDIT PAJAK', 4, 'tengah'], ...kode(a, 481, '.')];
  for (let i = 0; i < Math.max(9, A.length); i++) t.push([216, 510 + i * 38.8, String(i + 1), 4, 'tengah'], ...selBaris(a.slice(1), 510 + i * 38.8, A[i] || [], 4));
  t.push([209, 850, 'JUMLAH', 4.5], [948, 850, 'a', 4, 'tengah'], [680, 850, rp(j.neto || 0), 4, 'kanan'], [786, 850, rp(j.nilai || 0), 4, 'kanan'], [1061, 850, rp(j.a), 4, 'kanan'], [209, 869, 'PENGEMBALIAN/PENGURANGAN KREDIT PAJAK LUAR NEGERI (PPh Ps. 24) YANG TELAH DIPERHITUNGKAN TAHUN LALU', 4], [948, 869, 'b', 4, 'tengah'], [1061, 869, rp(j.kembali), 4, 'kanan'], [209, 888, 'JUMLAH KREDIT PAJAK LUAR NEGERI YANG DAPAT DIPERHITUNGKAN PADA TAHUN BERJALAN', 4], [850, 888, '( a - b )', 4], [948, 888, 'c', 4, 'tengah'], [1061, 888, rp(j.a - j.kembali), 4, 'kanan'],
    [190, 932, 'B.', 5], [210, 932, 'PPh YANG DIPOTONG/DIPUNGUT PIHAK LAIN', 5], [216, 980, 'NO.', 4, 'tengah'], [312, 1000, 'NAMA', 4, 'tengah'], [452, 1000, 'NPWP', 4, 'tengah'], [554, 980, 'JENIS PAJAK', 4, 'tengah'], [662, 973, 'DASAR PENGENAAN PAJAK', 4, 'tengah'], [662, 987, '(Rp)', 4, 'tengah'], [916, 1000, 'NOMOR', 4, 'tengah'], ...kode(b, 1019));
  for (let i = 0; i < Math.max(9, B.length); i++) t.push([216, 1048 + i * 38.8, String(i + 1), 4, 'tengah'], ...selBaris(b.slice(1), 1048 + i * 38.8, B[i] || [], 4));
  t.push([209, 1388, 'JUMLAH', 4.5], [588, 1388, 'a', 4, 'tengah'], [722, 1388, rp(j.dpp), 4, 'kanan'], [849, 1388, rp(j.b), 4, 'kanan'], [209, 1407, 'KREDIT PAJAK LUAR NEGERI (Diisi dari Bagian A.c Kolom (10))', 4], [714, 1407, 'b', 4, 'tengah'], [849, 1407, rp(j.a - j.kembali), 4, 'kanan'], [209, 1427, 'JUMLAH KREDIT PAJAK', 4], [614, 1427, '( a + b )', 4], [714, 1427, 'c', 4, 'tengah'], [849, 1427, rp(j.b + j.a - j.kembali), 4, 'kanan'], [209, 1446, 'Pindahkan JUMLAH KREDIT PAJAK kolom 6 field c ke Formulir Induk Bagian E. 13', 3.5]);
  return { w: 595, h: 842, t: peta(185, 1067, 227)(t) };
}
/* tabel umum: w tepi kolom, kolom pertama nomor baris */
const tabelNo = (w, y, R, tinggi, u = 4, mulai = 1) => [...w.slice(1).map((x, i) => [(x + w[i]) / 2, y, `(${i + 1})`, 4, 'tengah']), ...R.flatMap((r, i) => [[(w[0] + w[1]) / 2, y + tinggi * (i + 1), String(i + mulai), u, 'tengah'], ...selBaris(w.slice(1), y + tinggi * (i + 1), r, u)])];
const kepala = (d, n, judul) => [[428, 247, 'SPT TAHUNAN', 8], [428, 262, 'PAJAK PENGHASILAN (PPh) WAJIB PAJAK BADAN', 6], [986, 267, 'LAMPIRAN ' + n, 9, 'tengah'], [448, 300, judul, 5], [426, 343, 'NPWP', 5], [492, 343, d.npwp, 5]];
/* Lampiran 2. A: [nama, alamat, negara, npwp, jabatan, modal, persen, dividen], B: [nama, negara, npwp, modal, persen, utang, tahun, bunga, piutang, tahun, bunga], j: [modal, dividen, utang, piutang] */
function lampiran2(d, A, B, j) {
  const a = [211, 238, 453, 749, 856, 1071, 1286, 1501, 1555, 1743], b = [211, 238, 453, 534, 749, 937, 990, 1205, 1259, 1366, 1581, 1635, 1743], x = (v, X, y) => (v == null ? [] : [[X - 4, y, rp(v), 7, 'kanan']]);
  const pct = (w, R, K, y) => R.flatMap((r, i) => K.filter(c => r[c] != null && r[c] !== '').map(c => [w[c + 2] - 4, y + 24.6 * (i + 1), String(r[c]).replace('.', ',') + '%', 6, 'kanan'])), kosong = (R, K) => R.map(r => r.map((v, c) => (K.includes(c) ? null : v))), T = (X, y, s) => [X, y, s, 6, 'tengah'];
  const t = [[565, 191, 'SPT TAHUNAN', 9], [565, 213, 'PAJAK PENGHASILAN (PPh) WAJIB PAJAK BADAN', 7], [1634, 217, 'LAMPIRAN 2', 11, 'tengah'], [593, 266, 'DAFTAR KEPEMILIKAN', 7], [564, 308, 'NPWP', 7], [645, 308, d.npwp, 7], [189, 354, 'A.', 6], [214, 354, 'DAFTAR PEMEGANG SAHAM/PEMILIK MODAL DAN JUMLAH DIVIDEN/PEMBAGIAN LABA YANG DIBAGIKAN SERTA DAFTAR SUSUNAN PENGURUS DAN KOMISARIS', 6],
    T(224, 403, 'NO.'), T(346, 403, 'NAMA'), T(601, 403, 'ALAMAT'), T(1420, 392, 'MODAL DISETOR'), T(1393, 415, 'NILAI (Rp)'), T(1528, 415, '%'), T(1648, 394, 'DIVIDEN/PEMBAGIAN LABA'), ...tabelNo(a, 441, kosong(A, [6]), 24.6, 6), ...pct(a, A, [6], 441), T(750, 588, 'JUMLAH'), ...x(j[0], 1501, 588), T(1529, 588, '100%'), ...x(j[1], 1743, 588),
    [189, 640, 'B.', 6], [214, 640, 'DAFTAR PENYERTAAN MODAL, UTANG, DAN/ATAU PIUTANG PADA PERUSAHAAN AFILIASI', 6], T(224, 703, 'NO.'), T(346, 703, 'NAMA'), T(870, 678, 'PENYERTAAN MODAL'), T(1178, 678, 'UTANG'), T(1554, 678, 'PIUTANG'), ...tabelNo(b, 752, kosong(B, [4, 7, 10]), 24.6, 6), ...pct(b, B, [4, 7, 10], 752), T(601, 899, 'TOTAL'), ...x(j[2], 1205, 899), ...x(j[3], 1581, 899)];
  return { w: 842, h: 595, t: peta(185, 1743, 171, 842)(t) };
}
/* Lampiran 10A dan 10C: baris menurut kolom formulir. h: 1/0/null */
const kepala2 = (d, n, judul) => [[557, 189, 'SPT TAHUNAN', 9], [557, 210, 'PAJAK PENGHASILAN (PPh) WAJIB PAJAK BADAN', 7], [1601, 214, 'LAMPIRAN ' + n, 11, 'tengah'], [586, 259, judul, 7], [555, 297, 'NPWP', 7], [635, 297, d.npwp, 7]];
/* teks panjang dipecah jadi beberapa baris di dalam kotaknya: isi sel boleh larik */
const barisLipat = (w, y, R, tinggi, u) => R.flatMap((r, n) => [[(w[0] + w[1]) / 2, y + tinggi * (n + 1), String(n + 1), u, 'tengah'], ...r.flatMap((v, c) => (Array.isArray(v) ? v.map((t, i) => [w[c + 1] + 3, y + tinggi * (n + 1) + (i - (v.length - 1) / 2) * 11, t, u]) : selBaris(w.slice(1), y + tinggi * (n + 1), r.map((q, k) => (k === c ? q : null)), u)))]);
function lampiran10a(d, R) {
  const w = [185, 237, 447, 657, 736, 867, 1077, 1182, 1366, 1497, 1707];
  return { w: 842, h: 595, t: peta(185, 1707, 171, 842)([...kepala2(d, '10A', 'DAFTAR TRANSAKSI YANG DIPENGARUHI HUBUNGAN ISTIMEWA'), [211, 368, 'NO.', 6, 'tengah'], [342, 368, 'NAMA', 6, 'tengah'], [1430, 351, 'METODE PENENTUAN', 6, 'tengah'], ...tabelNo(w, 413, [], 45, 6), ...barisLipat(w, 413, R, 45.5, 4.5)]) };
}
function lampiran10c(d, R, h) {
  const w = [211, 263, 657, 1077, 1366, 1707];
  return { w: 842, h: 595, t: peta(185, 1707, 171, 842)([...kepala2(d, '10C', 'PERNYATAAN TRANSAKSI DENGAN PIHAK YANG MERUPAKAN PENDUDUK TAX HAVEN COUNTRY'), [194, 343, 'I.', 6], [217, 343, 'DALAM HAL WAJIB PAJAK DALAM TAHUN PAJAK INI MELAKUKAN TRANSAKSI DENGAN PIHAK-PIHAK YANG MERUPAKAN PENDUDUK TAX HAVEN COUNTRY', 6], [237, 386, 'NO.', 6, 'tengah'], [460, 386, 'NAMA MITRA TRANSAKSI', 6, 'tengah'], ...tabelNo(w, 421, [], 46, 6), ...barisLipat(w, 409, [...R, ...Array(10 - R.length).fill([])], 46.4, 6), [191, 932, 'II.', 6], [214, 932, 'PENENTUAN HARGA TRANSAKSI DI ATAS, DITENTUKAN DENGAN MENGGUNAKAN PRINSIP KEWAJARAN DAN KELAZIMAN USAHA', 6], ...(h == null ? [] : [[h ? 224 : 302, 964, 'X', 6, 'tengah']]), [240, 964, 'Ya', 6], [318, 964, 'Tidak', 6]]) };
}
/* Lampiran 10B. b: {'1a': 1, ...} */
function lampiran10b(d, b) {
  const J = { 1: [459, 'Mengenai Hubungan Istimewa'], 2: [659, 'Mengenai transaksi'], 3: [850, 'Mengenai Dokumentasi Penerapan Prinsip Kewajaran dan Kelaziman Usaha'], 4: [1122, 'Mengenai Dokumen Penentuan Harga Transfer'] };
  const Q = [['1a', 506, 'Transaksi dengan pihak yang memiliki hubungan istimewa karena kepemilikan saham/penyertaan'], ['1b', 540, 'Transaksi dengan pihak yang memiliki hubungan istimewa karena penguasaan'], ['1c', 575, 'Transaksi dengan pihak yang memiliki hubungan istimewa karena hubungan keluarga'], ['1d', 609, 'Transaksi yang dilakukan antarpihak yang tidak memiliki hubungan istimewa tetapi Pihak Afiliasi dari salah satu', 'yang bertransaksi tersebut menentukan lawan transaksi dan harga transaksi.'], ['2a', 706, 'berdasarkan keadaan yang sebenarnya.'], ['2b', 741, 'pada saat Penentuan Harga Transfer dan/ atau saat terjadinya Transaksi'], ['2c', 775, 'sesuai dengan', 'tahapan penerapan Prinsip Kewajaran dan Kelaziman Usaha; dan'], ['3a', 897, 'nilai peredaran bruto tahun pajak sebelumnya dalam satu tahun pajak lebih dari Rp50.000.000.000,00'], ['3b', 932, 'nilai Transaksi Afiliasi tahun pajak sebelumnya dalam satu tahun pajak lebih dari Rp20.000.000.000,00', 'untuk transaksi barang berwujud;'], ['3c', 986, 'nilai Transaksi Afiliasi tahun pajak sebelumnya dalam satu tahun pajak: lebih dari Rp5.000.000.000,00'], ['3d', 1037, 'Pihak Afiliasi yang berada di negara atau yurisdiksi dengan tarif pajak penghasilan lebih rendah'], ['3e', 1072, 'Grup Usaha dengan peredaran bruto konsolidasi paling sedikit Rp11.000.000.000.000,00'], ['4a', 1169, 'Dokumen Induk'], ['4b', 1206, 'Dokumen Lokal'], ['4c', 1240, 'Laporan per Negara']];
  return { w: 595, h: 842, t: peta(185, 1079, 227)([...kepala(d, '10B', 'PERNYATAAN TERKAIT TRANSAKSI YANG DIPENGARUHI HUBUNGAN ISTIMEWA'), ...Object.entries(J).flatMap(([n, [y, t]]) => [[212, y, n + '.', 5], [231, y, t, 5]]), ...Q.flatMap(([k, y, t, t2]) => { const z = k === '3b' ? y + 20 : y; return [[235, y, k[1] + '.', 5], [253, y, t, 4.5], ...(t2 ? [[253, y + 20, t2, 4.5]] : []), ...(b[k] == null ? [] : [[b[k] ? 958 : 1002, z, 'X', 5, 'tengah']]), [972, z, 'Ya', 5], [1016, z, 'Tidak', 5]]; })]) };
}
/* Lampiran 10D. b: {m1..m5, k1..k5, tgl1, tgl2: 'DDMMYYYY'} */
function lampiran10d(d, b) {
  const M = ['Struktur dan Bagan Kepemilikan Grup Usaha serta Negara atau Yurisdiksi Masing-Masing Anggota Grup Usaha', 'Kegiatan Usaha yang Dilakukan oleh Grup Usaha', 'Harta Tidak Berwujud yang Dimiliki Grup Usaha', 'Aktivitas Keuangan dan Pembiayaan dalam Grup Usaha', 'Laporan Keuangan Konsolidasi Entitas Induk dan Informasi Perpajakan terkait Transaksi Afiliasi'], K = ['Identitas dan Kegiatan Usaha yang Dilakukan Wajib Pajak', 'Informasi Transaksi Afiliasi dan Transaksi Independen yang Dilakukan Wajib Pajak', 'Penerapan Prinsip Kewajaran dan Kelaziman Usaha', 'Informasi Keuangan Wajib Pajak', 'Peristiwa-Peristiwa/Kejadian-Kejadian/Fakta-fakta Non Keuangan yang Mempengaruhi Pembentukan Harga atau Tingkat Laba'];
  const L = (T, h, y) => T.flatMap((t, i) => [...(b[h + (i + 1)] ? [[238, y + i * 33.5, 'X', 5, 'tengah']] : []), [273, y + i * 33.5, t, 4.5]]), X = [559, 581, 623, 645, 687, 709, 730, 752];
  return { w: 595, h: 842, t: peta(185, 1062, 199)([...kepala(d, '10D', 'IKHTISAR DOKUMEN INDUK DAN DOKUMEN LOKAL').map(([x, y, ...r]) => [x, y - 28, ...r]), [213, 359, 'I.', 5], [232, 359, 'IKHTISAR DOKUMEN INDUK', 5], [230, 374, 'Bahwasanya kami telah menyelenggarakan dokumen induk yang menjadi dasar penerapan Prinsip Kewajaran dan Kelaziman Usaha', 4], ...L(M, 'm', 424), [211, 595, 'II.', 5], [232, 595, 'IKHTISAR DOKUMEN LOKAL', 5], ...L(K, 'k', 660), [209, 832, 'III.', 5], [232, 832, 'PERNYATAAN PENYELENGGARAAN DAN PENYEDIAAN DOKUMEN INDUK DAN DOKUMEN LOKAL', 5], ...[['Induk', 890, b.tgl1], ['Lokal', 923, b.tgl2]].flatMap(([t, y, v], i) => [[235, y, i + 1 + '.', 5], [252, y, `dokumen ${t} telah tersedia pada tanggal`, 5], ...[...(v || '')].map((c, k) => [X[k], y, c, 6, 'tengah'])])]) };
}
/* Lampiran 14: R [tahun, sedia, [baris bentuk], t1..t4, jumlah, belum, lewat], j: [belum, lewat] */
function lampiran14(d, R, j) {
  const w = [171, 307, 565, 724, 828, 939, 1050, 1152, 1322, 1490, 1703], y = i => 560 + 51 * (i + 1);
  return { w: 842, h: 595, t: peta(171, 1703, 171, 842)([...kepala2(d, '14', 'PENGGUNAAN SISA LEBIH UNTUK PEMBANGUNAN DAN PENGADAAN SARANA'), [239, 447, 'TAHUN', 5, 'tengah'], [1237, 447, 'JUMLAH PENGGUNAAN', 4.5, 'tengah'], [1237, 470, 'SISA LEBIH', 4.5, 'tengah'], [776, 493, 'TAHUN KE-1', 4.5, 'tengah'], ...w.slice(1).map((v, i) => [(v + w[i]) / 2, 560, `(${i + 1})`, 4.5, 'tengah']),
    ...R.flatMap((r, i) => [...selBaris(w, y(i), r.map((v, c) => (c === 2 ? null : v)), 4.5), ...(r[2] || []).map((t, n) => [568, y(i) + (n - (r[2].length - 1) / 2) * 13, t, 4])]), [746, 846, 'JUMLAH', 5, 'tengah'], [1334, 847, 'a', 4, 'tengah'], [1501, 847, 'b', 4, 'tengah'], ...(j ? [[1486, 846, rp(j[0]), 4.5, 'kanan'], [1699, 846, rp(j[1]), 4.5, 'kanan']] : []), [747, 882, 'SISA LEBIH YANG DAPAT DIGUNAKAN KEMBALI', 5, 'tengah'], [1381, 884, 'a', 4, 'tengah'], [1427, 884, 'b', 4, 'tengah'], ...(j ? [[1699, 882, rp(j[0] - j[1]), 4.5, 'kanan']] : [])]) };
}
/* Lampiran 13A dan 13C: R baris tanpa nomor, j jumlah */
function lampiran13a(d, R, j) {
  const w = [185, 211, 289, 367, 446, 524, 602, 680, 759, 837, 915, 1020, 1098, 1202, 1307, 1385, 1463, 1541, 1620, 1698], u = 3.4;
  return { w: 842, h: 595, t: peta(185, 1698, 171, 842)([...kepala2(d, '13A', 'DAFTAR FASILITAS PENANAMAN MODAL'), [198, 392, 'NO.', 4, 'tengah'], [277, 344, 'KEPUTUSAN ATAU', 4, 'tengah'], [250, 415, 'NOMOR', 4, 'tengah'], ...tabelNo(w, 463, R.map(r => r.map((v, i) => (Array.isArray(v) || i === 11 ? null : v))), 47, u).map(q => (/^\(\d+\)$/.test(q[2]) && q[2] !== '(1)' ? [q[0], q[1], q[2].replace(')', ') .'), ...q.slice(3)] : q)),
    ...R.flatMap((r, i) => r.flatMap((v, c) => (Array.isArray(v) ? v.map((t, n) => [w[c + 1] + 3, 463 + 47 * (i + 1) + (n - (v.length - 1) / 2) * 9, t, 3]) : c === 11 && v != null ? [[w[c + 2] - 4, 463 + 47 * (i + 1), v + '%', u, 'kanan']] : []))), [884, 831, 'JUMLAH FASILITAS PENGURANGAN PENGHASILAN NETO', 5, 'tengah'], ...(j == null ? [] : [[1694, 831, rp(j), u, 'kanan']]), [188, 871, 'Pindahkan Jumlah Fasilitas Pengurangan Penghasilan Neto ke Induk Bagian D angka 5', 4.5]]) };
}
function lampiran13c(d, R, j) {
  const w = [185, 237, 367, 471, 602, 706, 810, 914, 1019, 1253, 1487, 1696];
  return { w: 842, h: 595, t: peta(185, 1696, 171, 842)([...kepala2(d, '13C', 'DAFTAR FASILITAS PENGURANGAN PPh BADAN'), [209, 378, 'NO.', 4, 'tengah'], [297, 403, 'NOMOR', 4, 'tengah'], ...tabelNo(w, 427, R.map(r => r.map((v, i) => (i === 6 ? null : v))), 49, 4.5), ...R.map((r, i) => [1015, 427 + 49 * (i + 1), r[6] + '%', 4.5, 'kanan']), [837, 907, 'JUMLAH FASILITAS PENGURANGAN PPh TERUTANG', 5, 'tengah'], ...(j == null ? [] : [[1690, 907, rp(j), 4.5, 'kanan']])]) };
}
/* Lampiran 13B. x: {A, b: [5 biaya, jumlah], C: [proposal, dari, sampai, biaya, haki, persen, tambahan], jC, d: [6 angka]} */
function lampiran13b(d, x) {
  const a = [206, 228, 442, 570, 849, 1064], c = [206, 399, 485, 570, 677, 849, 935, 1064], u = 4.5, dua = (y, no, L) => [[no.length > 1 || /\d/.test(no) ? 217 : 238, y, no, 4.5, 'tengah'], ...L.map((t, i) => [/\d/.test(no) ? 231 : 252, y + i * 14, t, 4.5])], nilai = (y, v) => (v == null ? [] : [[1058, y, rp(v), 5, 'kanan']]), b = x.b || [], n = x.d || [], C = x.C || [];
  const BB = [['a', 'BIAYA PENYEDIAAN FASILITAS FISIK KHUSUS BERUPA WORKSHOP ATAU TEMPAT', 'PELATIHAN SEJENIS LAINNYA TERKAIT PRAKTIK KERJA DAN/ATAU PEMAGANGAN'], ['b', 'BIAYA INSTRUKTUR ATAU PENGAJAR SEBAGAI TENAGA PEMBIMBING', 'PELAKSANAAN PRAKTIK KERJA, PEMAGANGAN, DAN/ATAU PEMBELAJARAN'], ['c', 'BARANG DAN/ATAU BAHAN UNTUK KEPERLUAN PELAKSANAAN PRAKTIK KERJA,', 'PEMAGANGAN, DAN/ATAU PEMBELAJARAN'], ['d', 'HONORARIUM ATAU PEMBAYARAN SEJENIS YANG DIBERIKAN KEPADA PESERTA', 'PRAKTIK KERJA DAN/ATAU PEMAGANGAN'], ['e', 'BIAYA SERTIFIKASI SERTA BIAYA LISTRIK, AIR, DAN BAHAN BAKAR UNTUK', 'KEPERLUAN PELAKSANAN PRAKTIK KERJA DAN/ATAU PEMAGANGAN']];
  const J = 'JUMLAH TAMBAHAN PENGURANGAN PENGHASILAN BRUTO PENELITIAN DAN', DD = [[J, 'PENGEMBANGAN'], [J, 'PENGEMBANGAN YANG TERMANFAATKAN TAHUN-TAHUN SEBELUMNYA'], [J, 'PENGEMBANGAN YANG BELUM TERMANFAATKAN TAHUN INI'], ['40% x PENGHASILAN KENA PAJAK SEBELUM FASILITAS'], ['TAMBAHAN PENGURANGAN PENGHASILAN BRUTO PENELITIAN DAN PENGEMBANGAN', 'YANG DAPAT DIBEBANKAN PADA TAHUN INI'], ['SISA TAMBAHAN PENGURANGAN PENGHASILAN BRUTO PENELITIAN DAN', 'PENGEMBANGAN YANG BELUM TERMANFAATKAN TAHUN INI']];
  return { w: 595, h: 842, t: peta(185, 1064, 199)([...kepala(d, '13B', 'DAFTAR TAMBAHAN PENGURANGAN PENGHASILAN BRUTO'), [190, 362, 'A.', 4.5], [208, 362, 'DALAM HAL PERUSAHAAN MENDAPAT FASILITAS PENGURANGAN PENGHASILAN BRUTO UNTUK KEGIATAN PRAKTIK KERJA, PEMAGANGAN, DAN/ATAU', 4], [208, 376, 'PEMBELAJARAN DALAM RANGKA PEMBINAAN DAN PENGEMBANGAN SUMBER DAYA MANUSIA BERBASIS KOMPETENSI TERTENTU', 4], [217, 398, 'NO.', 4, 'tengah'], [335, 408, 'NOMOR', 4, 'tengah'], ...tabelNo(a, 427, x.A || [], 19.4, u),
    [190, 563, 'B.', 4.5], [208, 563, 'REKAPITULASI BIAYA KEGIATAN PRAKTIK KERJA, PEMAGANGAN, DAN/ATAU PEMBELAJARAN DALAM RANGKA PEMBINAAN', 4], [208, 583, 'BERBASIS KOMPETENSI TERTENTU', 4], [956, 608, 'NILAI (Rp)', 4.5, 'tengah'], [217, 636, '1', 4.5, 'tengah'], [231, 636, 'BIAYA KEGIATAN PRAKTIK KERJA, PEMAGANGAN, DAN/ATAU PEMBELAJARAN DALAM RANGKA PEMBINAAN DAN PENGEMBANGAN', 4], [231, 652, 'SUMBER DAYA MANUSIA BERBASIS KOMPETENSI TERTENTU', 4], ...BB.flatMap(([k, ...L], i) => [...dua(677 + i * 39.5, k, L), ...nilai(684 + i * 39.5, b[i])]),
    ...dua(880, '2', ['JUMLAH BIAYA TERKAIT KEGIATAN PRAKTIK KERJA, PEMAGANGAN, DAN/ATAU', 'PEMBELAJARAN DALAM RANGKA PEMBINAAN DAN PENGEMBANGAN', 'SUMBER DAYA MANUSIA BERBASIS KOMPETENSI TERTENTU']), [632, 911, '(', 4], [645, 911, '1a', 4, 'tengah'], [817, 911, '1e', 4, 'tengah'], ...nilai(904, b[5]),
    [190, 948, 'C.', 4.5], [208, 948, 'DALAM HAL PERUSAHAAN MENDAPAT FASILITAS PENGURANGAN PENGHASILAN BRUTO UNTUK PENELITIAN DAN PENGEMBANGAN', 4], [301, 994, 'NOMOR PROPOSAL', 4, 'tengah'], ...c.slice(1).map((v, i) => [(v + c[i]) / 2, 1032, `(${i + 1})`, 4, 'tengah']), ...C.flatMap((r, i) => [...selBaris(c, 1032 + 19.4 * (i + 1), r.map((v, k) => (k === 5 ? null : v)), u), [931, 1032 + 19.4 * (i + 1), r[5] + '%', u, 'kanan']]), [570, 1110, 'JUMLAH TAMBAHAN PENGURANGAN PENGHASILAN BRUTO PENELITIAN DAN PENGEMBANGAN', 4, 'tengah'], ...nilai(1110, x.jC),
    [190, 1149, 'D.', 4.5], [208, 1149, 'PENGHITUNGAN TAMBAHAN PENGURANGAN PENGHASILAN BRUTO', 4], [956, 1175, 'NILAI (Rp)', 4.5, 'tengah'], ...DD.flatMap((L, i) => [...dua(L.length > 1 ? 1197 + i * 39.8 : 1323, String(i + 1), L), ...nilai(1205 + i * 39.8, n[i])]), [646, 1284, '1', 4, 'tengah'], [687, 1284, '2', 4, 'tengah'], [636, 1364, '( MAKSIMAL SEBESAR ANGKA', 4], [774, 1364, '4', 4, 'tengah'], [646, 1403, '3', 4, 'tengah'], [687, 1403, '5', 4, 'tengah']]) };
}
/* Lampiran 5. x: {A: [id, nama, alamat, desa, camat, kota, prov], T: [nama, 12 bulan, jumlah], bruto/terutang/setor/potong/selisih: 13 angka, lalu, karena} */
function lampiran5(d, x) {
  const a = [195, 447, 575, 885, 1090, 1296, 1502, 1734], b = [195, ...Array.from({ length: 13 }, (_, i) => 395 + i * 103), 1734], u = 4, kode = (w, y) => w.slice(1).map((v, i) => [(v + w[i]) / 2, y, `(${i + 1}).`, 4, 'tengah']);
  const isi = (w, y, R) => (R || []).flatMap((r, i) => selBaris(w, y + 22.6 * (i + 1), r, u)), angka = (y, r) => selBaris(b, y, [null, ...(r || [])], u), T = (y, t) => [295, y, t, 4, 'tengah'];
  return { w: 842, h: 595, t: peta(185, 1734, 171, 842)([...kepala2(d, '5', 'REKAPITULASI PEREDARAN BRUTO'), [188, 340, 'A. ALAMAT TEMPAT KEGIATAN USAHA', 5], [320, 374, 'NOMOR IDENTITAS', 4, 'tengah'], [320, 391, 'TEMPAT KEGIATAN USAHA', 4, 'tengah'], [510, 383, 'NAMA TKU', 4, 'tengah'], ...kode(a, 415), ...isi(a, 415, x.A),
    [188, 533, 'B. REKAPITULASI PEREDARAN BRUTO DAN PPh YANG TELAH DIBAYAR', 5], [295, 574, 'NAMA TKU', 4, 'tengah'], [446, 574, 'JANUARI', 4, 'tengah'], [1681, 574, 'JUMLAH', 4, 'tengah'], ...kode(b, 603), ...isi(b, 603, x.T),
    T(768, 'JUMLAH PEREDARAN BRUTO'), ...angka(768, x.bruto), [1650, 777, 'a.15', 4], T(794, 'JUMLAH PPh BERSIFAT FINAL'), T(811, 'TERUTANG'), ...angka(803, x.terutang), T(829, 'JUMLAH PPh BERSIFAT FINAL'), T(846, 'DISETOR SENDIRI'), ...angka(838, x.setor), T(869, 'JUMLAH PPh BERSIFAT FINAL'), T(886, 'DIPOTONG/DIPUNGUT PIHAK LAIN'), ...angka(877, x.potong), T(917, 'SELISIH'), ...angka(917, x.selisih), [198, 951, 'SELISIH PADA SPT YANG DIBETULKAN', 4], ...angka(951, [...Array(12).fill(null), x.lalu]), [198, 986, 'SELISIH KARENGA PEMBETULAN', 4], ...angka(986, [...Array(12).fill(null), x.karena])]) };
}
/* Lampiran 11B. x: {e: [4 angka], A: [id, nama, hubungan, 12 saldo, rata], M: [jenis, 12 saldo, rata], III: [nama, rata, bunga, boleh, tidak], jA, jM, j3: baris JUMLAH, ln} */
function lampiran11b(d, x) {
  const bln = [489, 533, 577, 620, 664, 707, 751, 794, 838, 882, 925, 969, 1012, 1078], a = [228, 315, 424, ...bln], b = [228, ...bln], c = [206, 359, 555, 729, 903, 1078], u = 2.2, kode = (w, y) => w.slice(1).map((v, i) => [(v + w[i]) / 2, y, `(${i + 1})`, 3.5, 'tengah']), isi = (w, y, R) => R.flatMap((r, i) => selBaris(w, y + 20 * (i + 1), r, u)), judul = (y, n, t) => [[212, y, n, 4.5], [233, y, t, 4.5]], e = x.e || [];
  const E = ['PENGHASILAN NETO KOMERSIAL', 'BEBAN PENYUSUTAN DAN AMORTISASI', 'BEBAN PAJAK PENGHASILAN', 'BEBAN BIAYA PINJAMAN', 'EBITDA', 'EBITDA (25%)'], nilai = e.length ? [...e, e.reduce((p, q) => p + q, 0), e.reduce((p, q) => p + q, 0) / 4] : [];
  return { w: 595, h: 940, t: peta(185, 1078, 227)([...kepala(d, '11B', 'PENGHITUNGAN BIAYA PINJAMAN YANG DAPAT DIBEBANKAN UNTUK'), [194, 372, 'I', 4.5], [209, 372, 'PENGHITUNGAN EBITDA', 4.5], [925, 420, 'JUMLAH (Rp)', 4, 'tengah'], ...E.flatMap((t, i) => [[218, 459 + i * 34.6, String(i + 1), 5, 'tengah'], [231, 459 + i * 34.6, t, 4.5], ...(nilai[i] == null ? [] : [[1050, 459 + i * 34.6, rp(nilai[i]), 5, 'kanan']])]),
    [190, 692, 'II.', 4.5], [209, 692, 'PERBANDINGAN ANTARA UTANG DAN MODAL (DEBT TO EQUITY RATIO)', 4.5], ...judul(719, 'A.', 'PENGHITUNGAN SALDO RATA-RATA UTANG'), [360, 756, 'PEMBERI PINJAMAN', 4, 'tengah'], [272, 783, 'NOMOR', 4, 'tengah'], ...kode(a, 826), ...isi(a, 826, x.A || []), [360, 945, 'JUMLAH', 4.5, 'tengah'], ...selBaris(a, 945, [null, null, null, ...(x.jA || [])], u),
    ...judul(986, 'B.', 'PENGHITUNGAN SALDO RATA-RATA MODAL'), [358, 1033, 'RINCIAN MODAL', 4, 'tengah'], ...kode(b, 1073), ...isi(b, 1073, x.M || []), ...(x.M ? [] : [[234, 1093, 'Modal Saham', 4], [232, 1113, '……….', 4], [234, 1212, 'Pinjaman Tanpa Bunga dari …', 4]]), [360, 1233, 'JUMLAH', 4.5, 'tengah'], ...selBaris(b, 1233, [null, ...(x.jM || [])], u),
    ...judul(1273, 'C.', 'PENGHITUNGAN BESARNYA PERBANDINGAN ANTARA UTANG DAN MODAL (DEBT TO EQUITY RATIO)'), [377, 1300, 'Jumlah Saldo Rata-Rata Utang', 4], [188, 1360, 'III.', 4.5], [212, 1360, 'PENGHITUNGAN BIAYA PINJAMAN', 4.5], [283, 1407, 'PEMBERI PINJAMAN', 4, 'tengah'], ...kode(c, 1447), ...isi(c, 1447, x.III || []), [283, 1567, 'JUMLAH', 4.5, 'tengah'], ...selBaris(c, 1567, [null, ...(x.j3 || [])], u),
    [209, 1606, 'Apakah Anda mempunyai utang swasta luar negeri? Jika "Ya", isilah Lampiran 11C', 4.5], ...(x.ln == null ? [] : [[x.ln ? 217 : 261, 1627, 'X', 5, 'tengah']]), [231, 1627, 'Ya', 4.5], [275, 1627, 'Tidak', 4.5]]) };
}
/* Lampiran 11C. j: jumlah [awal, tambah, kurang, akhir, bunga, biaya] */
function lampiran11c(d, R, j) {
  const w = [185, 211, 316, 420, 525, 603, 682, 813, 918, 1022, 1153, 1232, 1310, 1389, 1493, 1598, 1703], P = [5, 12];
  return { w: 842, h: 595, t: peta(185, 1703, 171, 842)([...kepala2(d, '11C', 'LAPORAN UTANG SWASTA LUAR NEGERI'), [198, 380, 'NO.', 5, 'tengah'], [368, 353, 'PEMBERI PINJAMAN', 5, 'tengah'], [264, 403, 'NAMA', 5, 'tengah'], ...tabelNo(w, 442, R.map(r => r.map((v, i) => (i === 11 ? null : v))), 42, 4.5), ...R.flatMap((r, i) => (r[11] == null ? [] : [[1385, 442 + 42 * (i + 1), String(r[11]).replace('.', ','), 4.5, 'kanan']])), [434, 895, 'JUMLAH', 6, 'tengah'], ...(j ? selBaris(w, 895, [null, null, null, null, null, null, j[0], j[1], j[2], j[3], null, null, null, j[4], j[5]], 4.5) : [])]) };
}
/* Lampiran 4. A: [npwp, nama, kode, objek, dpp, tarif, pph], B: [kode, jenis, sumber, bruto], j: [dpp, pph, bruto] */
function lampiran4(d, A, B, j) {
  const a = [206, 250, 337, 445, 532, 683, 857, 922, 1074], b = [206, 250, 380, 618, 878, 1074], t = [...kepala(d, 4, 'PENGHASILAN YANG DIKENAKAN PPh YANG BERSIFAT FINAL DAN'), [448, 316, 'PENGHASILAN YANG TIDAK TERMASUK OBJEK PAJAK', 5], [191, 380, 'A.', 5], [209, 380, 'PENGHASILAN YANG DIKENAKAN PPh YANG BERSIFAT FINAL', 5], [228, 420, 'NO.', 4, 'tengah'], [488, 412, 'KODE', 4, 'tengah'], [488, 427, 'OBJEK PAJAK', 4, 'tengah'], ...tabelNo(a, 450, A.map(r => r.map((v, i) => (i === 5 ? null : v))), 34.5), ...A.map((r, i) => [918, 450 + 34.5 * (i + 1), String(r[5]).replace('.', ','), 4, 'kanan']),
    [446, 717, 'JUMLAH', 5, 'tengah'], [639, 717, 'A.6', 5, 'tengah'], [853, 717, rp(j[0]), 4, 'kanan'], [1070, 717, rp(j[1]), 4, 'kanan'], [209, 745, 'Pindahkan hasil penjumlahan Bagian A kolom 4 (A.6) ke Formulir Induk Bagian C.2', 4], [191, 786, 'B.', 5], [211, 786, 'PENGHASILAN YANG TIDAK TERMASUK OBJEK PAJAK', 5], [228, 826, 'NO.', 4, 'tengah'], [315, 826, 'KODE JENIS PENGHASILAN', 4, 'tengah'], ...tabelNo(b, 857, B, 34.5), [511, 1123, 'JUMLAH', 5, 'tengah'], [850, 1125, 'B.5', 5, 'tengah'], [1070, 1123, rp(j[2]), 4, 'kanan'], [209, 1151, 'Pindahkan hasil penjumlahan Bagian B kolom 5 (B.5) ke Formulir Induk bagian C.3', 4]];
  return { w: 595, h: 842, t: peta(185, 1074, 227)(t) };
}
/* Lampiran 6. v: tujuh angka, null berarti kotaknya kosong */
function lampiran6(d, v, bulan = 12) {
  const rumus = { 2: ['1', '-', '2'], 3: ['Tarif', 'x', '3'], 5: ['4', '-', '5'], 6: [`1/${bulan}*)`, 'x', '6'] }, U = [['PENGHASILAN YANG MENJADI DASAR PENGHITUNGAN ANGSURAN'], ['KOMPENSASI KERUGIAN FISKAL', '(Diisi dari Formulir Lampiran 7 Jumlah Kompensasi Kerugian Fiskal', 'Tahun Pajak Berjalan)'], ['PENGHASILAN KENA PAJAK'], ['PPh YANG TERUTANG'], ['KREDIT PAJAK TAHUN PAJAK YANG LALU ATAS PENGHASILAN', 'YANG TERMASUK DALAM ANGKA 1 YANG', 'DIPOTONG/DIPUNGUT PIHAK LAIN'], ['PPh YANG HARUS DIBAYAR SENDIRI'], ['ANGSURAN PPh PASAL 25']];
  const t = [...kepala(d, 6, 'ANGSURAN PPh TAHUN PAJAK BERJALAN').map(([x, y, ...r]) => [x, y - 28, ...r]), [921, 357, 'NILAI (Rp)', 5, 'tengah'], ...U.flatMap((L, i) => { const y = 405 + i * 75.8; return [[231, y, String(i + 1), 5, 'tengah'], ...L.map((s, k) => [256, y + (k - (L.length - 1) / 2) * 16, s, 5]), ...(rumus[i] ? [[593, y, '(', 5], ...rumus[i].map((s, k) => [605 + k * 30, y, s, 5]), [691, y, ')', 5]] : []), ...(i === 6 ? [[791, y, '7', 5, 'tengah']] : []), ...(v[i] == null ? [] : [[1034, y, rp(v[i]), 5, 'kanan']])]; }), [806, 901, 'Pindahkan nilai pada angka 7 ke Formulir Induk bagian G', 4]];
  return { w: 595, h: 842, t: peta(185, 1063, 199)(t) };
}
/* Lampiran 11A. x: {I, II, III, A4, V: baris, B: {alamat, no1, tgl1, a..f, jml}} */
function lampiran11a(d, x) {
  const W = { I: [206, 228, 314, 400, 508, 573, 659, 724, 810, 897, 1069], II: [206, 228, 293, 400, 508, 573, 659, 746, 811, 918, 1004, 1069], III: [206, 228, 379, 465, 573, 681, 832, 939, 1069], A4: [228, 250, 379, 487, 616, 767, 918, 1069], V: [206, 228, 379, 530, 659, 767, 875, 983, 1069] }, b = x.B || {}, R = k => x[k] || [];
  const judul = (y, n, s, X = 209) => [[191, y, n, 5], [X, y, s, 5]], no = (y, X = 217) => [X, y, 'NO.', 4, 'tengah'], biaya = ['tempat tinggal, termasuk perumahan untuk pegawai dan keluarganya', 'pelayanan kesehatan', 'pendidikan bagi pegawai dan keluarganya', 'peribadatan', 'pengangkutan bagi pegawai dan keluarganya', 'olahraga bagi pegawai dan keluarganya, tidak termasuk golf, power boating, pacuan kuda, dan terbang layang'];
  const t = [...kepala(d, '11A', 'RINCIAN BIAYA TERTENTU').map(([X, y, ...r]) => [X, y - 28, ...r]), ...judul(344, 'I.', 'DAFTAR NOMINATIF BIAYA PROMOSI DAN PENJUALAN, SERTA PENGGANTIAN ATAU IMBALAN DALAM BENTUK NATURA DAN/ATAU KENIKMATAN'), no(390), ...tabelNo(W.I, 431, R('I'), 42, 2.6), ...judul(576, 'II.', 'DAFTAR NOMINATIF BIAYA ENTERTAINMENT'), no(612), ...tabelNo(W.II, 643, R('II'), 16, 2.4), ...judul(746, 'III.', 'DAFTAR PIUTANG YANG NYATA-NYATA TIDAK DAPAT DITAGIH', 214), no(783), ...tabelNo(W.III, 813, R('III'), 30, 3),
    ...judul(958, 'IV.', 'RINCIAN BAGI WAJIB PAJAK PEMBERI NATURA DAN/ATAU KENIKMATAN', 211), [208, 985, 'IV.A', 5], [233, 985, 'DAFTAR SARANA DAN FASILITAS SERTA PENYUSUTANNYA', 5], no(1021, 239), ...tabelNo(W.A4, 1052, R('A4'), 16, 3), [208, 1125, 'IV.B', 5], [233, 1125, 'RINCIAN PENGGANTIAN ATAU IMBALAN DALAM BENTUK NATURA DAN/ATAU KENIKMATAN YANG DIBERIKAN BERKENAAN DENGAN PELAKSANAAN', 4], [961, 1147, 'NILAI (Rp)', 4, 'tengah'],
    [239, 1169, '1', 4, 'tengah'], [252, 1169, 'Alamat Lokasi', 4], [518, 1169, ':', 4], [534, 1169, b.alamat || '', 4], ...[['Keputusan Penetapan Daerah Tertentu', 1], ['Keputusan Perpanjangan Penetapan Daerah Tertentu', 2]].flatMap(([s, n]) => { const y = 1169 + n * 19; return [[239, y, String(n + 1), 4, 'tengah'], [252, y, s, 4], [518, y, ':', 4], [533, y, 'Nomor', 4], [577, y, b['no' + n] || '', 4], [685, y, 'Tanggal', 4], [728, y, b['tgl' + n] || '', 4]]; }), [239, 1225, '4', 4, 'tengah'], [252, 1225, 'Biaya yang dikeluarkan untuk:', 4],
    ...biaya.flatMap((s, i) => { const y = 1244 + i * 19, k = 'abcdef'[i]; return [[259, y, k, 4, 'tengah'], [274, y, s, 4], ...(b[k] == null ? [] : [[1065, y, rp(b[k]), 4, 'kanan']])]; }), [252, 1360, 'Jumlah Biaya yang dikeluarkan', 4], [568, 1360, '( 4a + 4b + 4c + 4d + 4e + 4f )', 4], ...(b.jml == null ? [] : [[1065, 1360, rp(b.jml), 4, 'kanan']]), ...judul(1387, 'V.', 'DAFTAR DEBITUR NON-PERFORMING LOAN', 211), no(1433), ...tabelNo(W.V, 1474, R('V'), 40, 3)];
  return { w: 595, h: 900, t: peta(185, 1069, 199)(t) };
}
/* Lampiran 7. rows: [tahun, laba (rugi), Y-4, Y-3, Y-2, Y-1, tahun ini, tahun berjalan] */
function lampiran7(d, rows, j) {
  const w = [183, 209, 347, 477, 684, 891, 1098, 1305, 1512, 1720], t = [[585, 195, 'SPT TAHUNAN', 9], [585, 214, 'PAJAK PENGHASILAN (PPh) WAJIB PAJAK BADAN', 7], [1615, 222, 'LAMPIRAN 7', 9, 'tengah'], [619, 251, 'PENGHITUNGAN KOMPENSASI KERUGIAN FISKAL', 5], [584, 303, 'NPWP', 5], [660, 303, d.npwp, 5], [196, 378, 'NO.', 5, 'tengah'], [345, 355, 'LABA (RUGI) NETO FISKAL', 5, 'tengah'], [1098, 340, 'KOMPENSASI KERUGIAN FISKAL', 5, 'tengah'], ...[-4, -3, -2, -1, 0, 1].flatMap((n, i) => [[505 + i * 207, 367, 'TAHUN', 5], [600 + i * 207, 367, String(d.tahun + n), 5]]), [278, 396, 'TAHUN/BAGIAN', 5, 'tengah'], [278, 413, 'TAHUN PAJAK', 5, 'tengah'], [411, 405, 'NILAI (Rp)', 5, 'tengah'], ...w.slice(1).map((x, i) => [(x + w[i]) / 2, 439, `(${i + 1})`, 5, 'tengah'])];
  rows.forEach((r, i) => { const y = 466 + i * 30; t.push([196, y, String(i + 1), 5, 'tengah'], [278, y, String(r[0]), 5, 'tengah'], ...selBaris(w.slice(2), y, r.slice(1), 5)); });
  t.push([745, 761, 'JUMLAH', 5, 'tengah'], [1329, 761, '8', 5, 'tengah'], [1508, 761, rp(j[0]), 5, 'kanan'], [1536, 761, '9', 5, 'tengah'], [1716, 761, rp(j[1]), 5, 'kanan'], [186, 784, '*', 5], [212, 784, 'Jumlah Kolom (8) digunakan sebagai pengurang penghasilan neto pada Formulir Induk bagian D.8', 5]);
  return { w: 842, h: 595, t: peta(183, 1720, 171, 842)(t) };
}
/* Lampiran 8. v: [bruto, 2a, 2b, 3a, 3b, 4] */
function lampiran8(d, v) {
  const n = (y, x) => [1049, y, rp(x), 6, 'kanan'], U = 'Penghasilan Kena Pajak dari bagian peredaran', t = [[428, 277, 'SPT TAHUNAN', 8], [428, 294, 'PAJAK PENGHASILAN (PPh) WAJIB PAJAK BADAN', 6], [988, 300, 'LAMPIRAN 8', 9, 'tengah'], [448, 330, 'PENGHITUNGAN FASILITAS PENGURANGAN TARIF PPh BAGI WAJIB PAJAK BADAN DALAM', 4], [426, 376, 'NPWP', 5], [492, 376, d.npwp, 5], [922, 417, 'NILAI (Rupiah)', 5, 'tengah'],
    [216, 444, '1', 5, 'tengah'], [233, 444, 'PEREDARAN BRUTO', 5], [233, 477, 'Jumlah Peredaran Bruto', 5], n(477, v[0]), [216, 514, '2', 5, 'tengah'], [233, 514, 'PENGHASILAN KENA PAJAK', 5], [238, 538, 'a.', 5, 'tengah'], [252, 538, U + ' bruto yang memperoleh fasilitas**)', 5], n(547, v[1]), [252, 558, '((Rp4.800.000.000/Jumlah Peredaran Bruto) x Penghasilan Kena Pajak)', 5], [238, 585, 'b.', 5, 'tengah'], [252, 585, U + ' bruto yang tidak memperoleh fasilitas', 5], n(594, v[2]), [252, 605, '(Penghasilan Kena Pajak - Penghasilan Kena Pajak dari bagian peredaran bruto yang memperoleh fasilitas)', 5],
    [216, 639, '3', 5, 'tengah'], [233, 639, 'PPh TERUTANG', 5], [238, 663, 'a.', 5, 'tengah'], [252, 663, 'PPh Terutang atas ' + U + ' bruto yang memperoleh fasilitas', 5], n(682, v[3]), [244, 693, '( 50% x Tarif Ps. 17 ayat (1) huruf b UU PPh x', 5], [471, 686, U, 5], [471, 700, 'bruto yang memperoleh fasilitas', 5], [238, 730, 'b.', 5, 'tengah'], [252, 730, 'PPh Terutang atas ' + U + ' bruto yang tidak memperoleh fasilitas', 5], n(748, v[4]), [471, 767, 'bruto yang memperoleh fasilitas', 5], [217, 824, '4', 5, 'tengah'], [424, 824, 'JUMLAH PPh TERUTANG', 5, 'tengah'], [657, 824, '(', 5], [673, 824, '3a', 5, 'tengah'], [697, 824, '+', 5, 'tengah'], [716, 824, '3b', 5, 'tengah'], [730, 824, ')', 5], n(824, v[5]), [795, 864, 'Pindahkan Jumlah PPh Terutang ke Formulir Induk bagian D.12', 4], [187, 898, 'Keterangan:', 5], [209, 915, 'Penghitungan ini hanya dibuat oleh Wajib Pajak dengan peredaran bruto sampai dengan Rp50.000.000.000,00', 4]];
  return { w: 595, h: 842, t: peta(185, 1075, 255)(t) };
}
/* Lampiran 9. isi: {IA: [[kode, harta, bulan/tahun, biaya, sisa, metode komersial, metode fiskal, susut, ket]]}, j: {a, b, d, e} */
function lampiran9(d, isi, j) {
  const w = [185, 263, 499, 630, 840, 1050, 1181, 1312, 1528, 1712], K = ['Kelompok 1', 'Kelompok 2', 'Kelompok 3', 'Kelompok 4', 'Kelompok Lain'], t = [[556, 195, 'SPT TAHUNAN', 9], [556, 215, 'PAJAK PENGHASILAN (PPh) WAJIB PAJAK BADAN', 7], [1603, 225, 'LAMPIRAN 9', 9, 'tengah'], [583, 270, 'DAFTAR PENYUSUTAN DAN AMORTISASI FISKAL', 5], [555, 309, 'NPWP', 5], [635, 309, d.npwp, 5], [224, 362, 'KODE', 5, 'tengah'], [224, 378, 'HARTA', 5, 'tengah'], [381, 362, 'KELOMPOK/', 5, 'tengah'], [1420, 353, 'PENYUSUTAN/AMORTISASI', 5, 'tengah'], [1420, 370, 'FISKAL TAHUN INI', 5, 'tengah'], ...w.slice(1).map((x, i) => [(x + w[i]) / 2, 414, `(${i + 1})`, 5, 'tengah'])];
  let y = 433;
  const judul = (n, s) => { t.push([270, y, n + '.', 5], [292, y, s, 5]); y += 17.8; }, grup = (h, L) => L.forEach((n, i) => { t.push([298, y, 'ABCDE'[i] + '.', 5], [319, y, n, 5]); y += 17.8; const R = isi[h + 'ABCDE'[i]] || []; if (!R.length) { t.push([319, y, '1. .....................', 5]); y += 17.8; } R.forEach((r, q) => { t.push([224, y, r[0], 5, 'tengah'], ...selBaris(w.slice(1), y, [`${q + 1}. ${r[1]}`, ...r.slice(2)], 5)); y += 17.8; }); }), kaki = (h, s, v) => { t.push([193, y, h + '.', 5], [214, y, s, 5], [1524, y, rp(v), 5, 'kanan']); y += 17; };
  judul('I', 'HARTA BERWUJUD'); grup('I', K); judul('II', 'KELOMPOK BANGUNAN'); grup('II', ['Permanen', 'Tidak Permanen']);
  kaki('a', 'JUMLAH PENYUSUTAN FISKAL', j.a); kaki('b', 'JUMLAH PENYUSUTAN KOMERSIAL', j.b); kaki('c', 'SELISIH PENYUSUTAN (a - b)', j.a - j.b);
  judul('III', 'HARTA TAK BERWUJUD'); grup('III', K);
  kaki('d', 'JUMLAH AMORTISASI FISKAL', j.d); kaki('e', 'JUMLAH AMORTISASI KOMERSIAL', j.e); kaki('f', 'SELISIH AMORTISASI ( d - e )', j.d - j.e);
  return { w: 842, h: 595, t: peta(185, 1712, 171, 842)(t) };
}

/* d: {nomor, npwp, jenis, tahun, masa, status, terima} */
function bpe(d) {
  const t = [[540, 240, 'KEMENTERIAN KEUANGAN REPUBLIK INDONESIA', 9, 'tengah'], [535, 265, 'DIREKTORAT JENDERAL PAJAK', 9, 'tengah'], [535, 403, 'BUKTI PENERIMAAN ELEKTRONIK (BPE)', 9, 'tengah'], [450, 433, `NOMOR: ${d.nomor}`, 9], [450, 458, `TANGGAL: ${d.terima}`, 9],
    ...[['NPWP', d.npwp], ['Nama Wajib Pajak', 'PT CONTOH KARANGAN'], ['Jenis SPT', d.jenis], ['Tahun Pajak', String(d.tahun)], ['Masa Pajak', d.masa], ['Status SPT', d.status], ['Saluran', 'Portal Wajib Pajak'], ['Tanggal Terima SPT', d.terima]].flatMap(([a, v], i) => [[209, 498 + i * 36, a, 9], [408, 498 + i * 36, ':', 9], [420, 498 + i * 36, v, 9]])];
  return { w: 595, h: 842, t: peta(148, 862, 204)(t) };
}
module.exports = { lampiran14, lampiran13a, lampiran13b, lampiran13c, lampiran5, lampiran11b, lampiran11c, lampiran10a, lampiran10b, lampiran10c, lampiran10d, lampiran2, lampiran4, lampiran6, lampiran11a, lampiran7, lampiran8, lampiran3, lampiran9, indukBadan, lampiran1, induk21, daftar21, indukUni, daftarUni, ppn2, lampiran, pdf, ppn, unifikasi, pph21, badan, bpe };
