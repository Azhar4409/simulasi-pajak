/* Susunan formulir SPT Masa PPN menurut lampiran PER-11/PJ/2025. Kolom dan rumusnya tidak berubah di PER-12/PJ/2026; yang berubah hanya kepala Induk.
   Berisi susunan baris dan kolom, rumus jumlah, dan pemeriksaan Induk terhadap lampirannya. Tidak menyentuh layar dan tidak menyimpan apa pun.
   Isian Induk: {IA1: [harga, nilai lain, PPN, PPnBM], ...}. Sel yang tidak diisi bernilai null, bukan nol. */
(root => {
  'use strict';
  const H = 0, L = 1, P = 2, M = 3;
  /* [kunci, nomor, uraian, kolom yang ada di formulir, dihitung sendiri] */
  const INDUK = [
    { no: 'I', judul: 'Penyerahan barang dan jasa', harga: 'Harga jual / penggantian / nilai ekspor / DPP', baris: [
      ['', 'A.', 'Penyerahan BKP/JKP yang terutang PPN:', []],
      ['IA1', '1.', 'Ekspor BKP/BKP Tidak Berwujud/JKP', [H]],
      ['IA2', '2.', 'Dipungut sendiri dengan DPP Nilai Lain atau Besaran Tertentu (faktur kode 04 dan 05)', [H, L, P, M]],
      ['IA3', '3.', 'Dipungut sendiri kepada turis sesuai Pasal 16E UU PPN (faktur kode 06)', [H, L, P, M]],
      ['IA4', '4.', 'Dipungut sendiri lainnya (faktur kode 01, 09, dan 10)', [H, P, M]],
      ['IA5', '5.', 'Dipungut sendiri dengan faktur yang dilaporkan secara digunggung', [H, L, P, M]],
      ['IA6', '6.', 'Dipungut oleh Pemungut PPN (faktur kode 02 dan 03)', [H, L, P, M]],
      ['IA7', '7.', 'Mendapat fasilitas PPN atau PPnBM Tidak Dipungut (faktur kode 07)', [H, L, P, M]],
      ['IA8', '8.', 'Mendapat fasilitas PPN atau PPnBM Dibebaskan (faktur kode 08)', [H, L, P, M]],
      ['IA9', '9.', 'Mendapat fasilitas dengan faktur yang dilaporkan secara digunggung', [H, L, P, M]],
      ['IAJ', '', 'Jumlah (I.A.1 sampai I.A.9)', [H, P, M], 1],
      ['IB', 'B.', 'Penyerahan barang/jasa yang tidak terutang PPN', [H]],
      ['IC', 'C.', 'Jumlah seluruh penyerahan barang dan jasa (I.A + I.B)', [H], 1]] },
    { no: 'II', judul: 'Perolehan barang dan jasa', harga: 'Harga jual / penggantian / nilai impor / DPP', baris: [
      ['IIA', 'A.', 'Impor BKP, pemanfaatan BKP Tidak Berwujud dan/atau JKP dari luar Daerah Pabean yang Pajak Masukannya dapat dikreditkan', [H, P, M]],
      ['IIB', 'B.', 'Perolehan dalam negeri dengan DPP Nilai Lain atau Besaran Tertentu yang dapat dikreditkan (faktur kode 04 dan 05)', [H, L, P, M]],
      ['IIC', 'C.', 'Perolehan dalam negeri selain dengan DPP Nilai Lain yang dapat dikreditkan (faktur kode 01, 09, dan 10)', [H, P, M]],
      ['IID', 'D.', 'Perolehan dalam negeri sebagai Pemungut PPN yang dapat dikreditkan (faktur kode 02 dan 03)', [H, L, P, M]],
      ['IIE', 'E.', 'Kompensasi kelebihan Pajak Masukan', [P]],
      ['IIF', 'F.', 'Hasil penghitungan kembali Pajak Masukan yang telah dikreditkan', [P]],
      ['IIG', 'G.', 'Jumlah Pajak Masukan yang dapat diperhitungkan (II.A sampai II.F)', [H, P], 1],
      ['IIH', 'H.', 'Impor atau perolehan yang Pajak Masukannya tidak dikreditkan dan/atau mendapat fasilitas', [H, L, P, M]],
      ['III', 'I.', 'Impor atau perolehan dengan faktur digunggung dan barang/jasa yang tidak terutang PPN', [H]],
      ['IIJ', 'J.', 'Jumlah perolehan (II.A + II.B + II.C + II.D + II.H + II.I)', [H], 1]] },
    { no: 'III', judul: 'Penghitungan PPN kurang bayar/lebih bayar', baris: [
      ['IIIA', 'A.', 'Pajak Keluaran yang harus dipungut sendiri (I.A.2 + I.A.3 + I.A.4 + I.A.5)', [P], 1],
      ['IIIB', 'B.', 'PPN disetor di muka dalam Masa Pajak yang sama', [P]],
      ['IIIC', 'C.', 'Pajak Masukan yang dapat diperhitungkan (II.G)', [P], 1],
      ['IIID', 'D.', 'Kelebihan pemungutan PPN oleh Pemungut PPN', [P]],
      ['IIIE', 'E.', 'PPN kurang atau (lebih) bayar (III.A - III.B - III.C - III.D)', [P], 1],
      ['IIIF', 'F.', 'PPN kurang atau (lebih) bayar pada SPT yang dibetulkan sebelumnya', [P]],
      ['IIIG', 'G.', 'PPN kurang atau (lebih) bayar karena pembetulan SPT (III.E - III.F)', [P], 1]] },
    { no: 'IV', judul: 'PPN terutang atas kegiatan membangun sendiri', harga: 'DPP', baris: [['IV', '', 'PPN terutang', [H, P]]] },
    { no: 'V', judul: 'Pembayaran kembali Pajak Masukan yang tidak dapat dikreditkan', baris: [['V', '', 'PPN yang wajib dibayar kembali', [P]]] },
    { no: 'VI', judul: 'Pajak Penjualan atas Barang Mewah', baris: [
      ['VIA', 'A.', 'PPnBM yang harus dipungut sendiri (I.A.2 + I.A.3 + I.A.4 + I.A.5)', [M], 1],
      ['VIB', 'B.', 'Kelebihan pemungutan PPnBM oleh Pemungut PPN', [M]],
      ['VIC', 'C.', 'PPnBM kurang atau (lebih) bayar (VI.A - VI.B)', [M], 1],
      ['VID', 'D.', 'PPnBM kurang atau (lebih) bayar pada SPT yang dibetulkan sebelumnya', [M]],
      ['VIE', 'E.', 'PPnBM kurang atau (lebih) bayar karena pembetulan SPT (VI.C - VI.D)', [M], 1]] },
    { no: 'VII', judul: 'Pemungutan PPN atau PPN dan PPnBM oleh Pemungut PPN', harga: 'Harga jual / penggantian / DPP', baris: [
      ['VIIA', 'A.', 'Jumlah PPN dan PPnBM yang dipungut', [H, L, P, M]],
      ['VIIB', 'B.', 'PPN dan PPnBM kurang atau (lebih) bayar pada SPT yang dibetulkan sebelumnya', [H, L, P, M]],
      ['VIIC', 'C.', 'PPN dan PPnBM kurang atau (lebih) bayar karena pembetulan SPT (VII.A - VII.B)', [H, L, P, M], 1]] },
    { no: 'VIII', judul: 'Pemungutan PPN atau PPN dan PPnBM oleh Pihak Lain', harga: 'Harga jual / penggantian / DPP', baris: [
      ['VIIIA', 'A.', 'Jumlah PPN dan PPnBM yang dipungut', [H, L, P, M]],
      ['VIIIB', 'B.', 'PPN dan PPnBM kurang atau (lebih) bayar pada SPT yang dibetulkan sebelumnya', [H, L, P, M]],
      ['VIIIC', 'C.', 'PPN dan PPnBM kurang atau (lebih) bayar karena pembetulan SPT (VIII.A - VIII.B)', [H, L, P, M], 1]] }];
  const BARIS = INDUK.flatMap(b => b.baris).filter(b => b[0]);

  /* kolom lampiran: [kunci data, judul di formulir, jenis isi]. Urutannya sama dengan formulir, tanpa kolom No. */
  const U = { nama: 'teks', npwp: 'npwp', no: 'nomor', tgl: 'tgl', rp: 'rp' };
  const faktur = (lawan, id, harga, ganti) => [['nama', lawan, U.nama], ['npwp', id, U.npwp], ['nfp', 'Faktur Pajak/Dokumen Tertentu/Nota Retur/Nota Pembatalan - Nomor', U.no], ['tgl', 'Faktur Pajak/Dokumen Tertentu/Nota Retur/Nota Pembatalan - Tanggal', U.tgl],
    ['dpp', harga, U.rp], ['nl', 'DPP Nilai Lain/DPP (Rupiah)', U.rp], ['ppn', 'PPN (Rupiah)', U.rp], ['bm', 'PPnBM (Rupiah)', U.rp], ['ganti', ganti, U.no]];
  const PENJUAL = 'Nama Penjual BKP/BKP Tidak Berwujud/Pemberi JKP', PEMBELI = 'Nama Pembeli BKP/Penerima Manfaat BKP Tidak Berwujud/Penerima JKP';
  const LAMPIRAN = {
    A1: { nama: 'Ekspor', judul: 'Daftar Ekspor BKP Berwujud, BKP Tidak Berwujud, dan/atau JKP', induk: 'I.A.1', kolom: [['nama', PEMBELI, U.nama], ['no', 'Dokumen Tertentu - Nomor', U.no], ['tgl', 'Dokumen Tertentu - Tanggal', U.tgl], ['dpp', 'DPP (Rupiah)', U.rp], ['ket', 'Keterangan', U.nama]] },
    A2: { nama: 'Pajak keluaran', judul: 'Daftar Pajak Keluaran atas Penyerahan Dalam Negeri dengan Faktur Pajak', induk: 'I.A.2, 3, 4, 6, 7, 8', kolom: faktur(PEMBELI, 'NPWP/NIK/Nomor Paspor', 'Harga Jual/Penggantian/DPP (Rupiah)', 'Kode dan Nomor Seri Faktur Pajak Diganti/Diretur') },
    B1: { nama: 'Pajak masukan impor', judul: 'Daftar Pajak Masukan yang Dapat Dikreditkan atas Impor BKP dan Pemanfaatan BKP Tidak Berwujud/JKP dari Luar Daerah Pabean', induk: 'II.A', kolom: [['nama', PENJUAL, U.nama], ['npwp', 'NPWP', U.npwp], ['no', 'Dokumen Tertentu - Nomor', U.no], ['tgl', 'Dokumen Tertentu - Tanggal', U.tgl], ['dpp', 'DPP (Rupiah)', U.rp], ['ppn', 'PPN (Rupiah)', U.rp], ['bm', 'PPnBM (Rupiah)', U.rp], ['ket', 'Keterangan', U.nama]] },
    B2: { nama: 'Pajak masukan dalam negeri', judul: 'Daftar Pajak Masukan yang Dapat Dikreditkan atas Perolehan BKP/JKP Dalam Negeri', induk: 'II.B, C, D', kolom: faktur(PENJUAL, 'NPWP', 'Harga Jual/Penggantian/DPP (Rupiah)', 'Kode dan Nomor Seri Faktur Pajak yang Diganti/Diretur') },
    B3: { nama: 'Pajak masukan tidak dikreditkan', judul: 'Daftar Pajak Masukan yang Tidak Dikreditkan atau yang Mendapat Fasilitas', induk: 'II.H', kolom: faktur(PENJUAL, 'NPWP', 'Harga Jual/Penggantian/Nilai Impor/DPP (Rupiah)', 'Kode dan Nomor Seri Faktur Pajak yang Diganti/Diretur') },
    C: { nama: 'Dipungut pihak lain', judul: 'Daftar PPN dan PPnBM yang Dipungut oleh Pihak Lain', induk: 'VIII.A', kolom: [['npwp', 'NPWP/Tax Identification Number/NIK/Nomor Identitas Lainnya Penjual BKP/BKP Tidak Berwujud/Pemberi JKP', U.npwp], ['nama', PENJUAL, U.nama], ['npwpB', 'Nomor Identitas Pembeli BKP/Penerima Manfaat BKP Tidak Berwujud/Penerima JKP', U.npwp], ['namaB', PEMBELI, U.nama], ['tipe', 'Tipe Transaksi PPN yang Dipungut', U.nama], ['no', 'Faktur Pajak/Dokumen Tertentu - Nomor', U.no], ['tgl', 'Faktur Pajak/Dokumen Tertentu - Tanggal', U.tgl], ['ganti', 'Kode dan Nomor Seri Faktur Pajak/Dokumen Tertentu yang Diganti', U.no],
      ['dpp', 'Harga Jual/DPP (Rupiah)', U.rp], ['nl', 'DPP Nilai Lain/DPP (Rupiah)', U.rp], ['ppn', 'PPN (Rupiah)', U.rp], ['bm', 'PPnBM (Rupiah)', U.rp], ['ket', 'Keterangan', U.nama]] } };
  const KET = { A1: ['01-Ekspor BKP', '02-Ekspor BKP Tidak Berwujud', '03-Ekspor JKP'] };

  const isi = v => (v === '' || v == null || !Number.isFinite(+v) ? null : +v);
  const ambil = (r, k, c) => isi(((r || {})[k] || [])[c]);
  /* null bila tidak ada satu pun yang diisi, supaya kosong tidak berubah menjadi nol */
  const jumlah = L_ => { const a = L_.filter(v => v != null); return a.length ? a.reduce((s, v) => s + v, 0) : null; };
  const kurang = (a, ...b) => (a == null && b.every(v => v == null) ? null : (a || 0) - b.reduce((s, v) => s + (v || 0), 0));

  /* mengisi baris jumlah menurut rumus formulir; baris lain tidak diubah */
  function hitung(rinci) {
    const r = {};
    BARIS.forEach(([k, , , kol, auto]) => { if (!auto) r[k] = [H, L, P, M].map(c => (kol.includes(c) ? ambil(rinci, k, c) : null)); });
    const g = (k, c) => ambil(r, k, c), semua = (K, c) => jumlah(K.map(k => g(k, c))), set = (k, o) => { r[k] = [H, L, P, M].map(c => (c in o ? o[c] : null)); };
    const A = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `IA${i}`), S = ['IA2', 'IA3', 'IA4', 'IA5'], B = ['IIA', 'IIB', 'IIC', 'IID'];
    set('IAJ', { [H]: semua(A, H), [P]: semua(A, P), [M]: semua(A, M) });
    set('IC', { [H]: jumlah([g('IAJ', H), g('IB', H)]) });
    set('IIG', { [H]: semua(B, H), [P]: semua([...B, 'IIE', 'IIF'], P) });
    set('IIJ', { [H]: jumlah([g('IIG', H), g('IIH', H), g('III', H)]) });
    set('IIIA', { [P]: semua(S, P) });
    set('IIIC', { [P]: g('IIG', P) });
    set('IIIE', { [P]: kurang(g('IIIA', P), g('IIIB', P), g('IIIC', P), g('IIID', P)) });
    set('IIIG', { [P]: g('IIIF', P) == null ? null : kurang(g('IIIE', P), g('IIIF', P)) });
    set('VIA', { [M]: semua(S, M) });
    set('VIC', { [M]: kurang(g('VIA', M), g('VIB', M)) });
    set('VIE', { [M]: g('VID', M) == null ? null : kurang(g('VIC', M), g('VID', M)) });
    ['VII', 'VIII'].forEach(b => set(`${b}C`, Object.fromEntries([H, L, P, M].map(c => [c, g(`${b}B`, c) == null ? null : kurang(g(`${b}A`, c), g(`${b}B`, c))]))));
    return r;
  }

  /* empat angka utama yang dipakai Monitoring dan Uji kewajiban. Kompensasi dipisah dari pajak masukan masa ini */
  function nilai(r) {
    return { dppK: ambil(r, 'IC', H) || 0, ppnK: ambil(r, 'IIIA', P) || 0, dppM: ambil(r, 'IIG', H) || 0, ppnM: (ambil(r, 'IIG', P) || 0) - (ambil(r, 'IIE', P) || 0) };
  }

  /* baris lampiran -> baris Induk menurut kode transaksi faktur (petunjuk pengisian Formulir A2 dan B2) */
  const KODE = { A2: { '04': 'IA2', '05': 'IA2', '06': 'IA3', '01': 'IA4', '09': 'IA4', 10: 'IA4', '02': 'IA6', '03': 'IA6', '07': 'IA7', '08': 'IA8' }, B2: { '04': 'IIB', '05': 'IIB', '01': 'IIC', '09': 'IIC', 10: 'IIC', '02': 'IID', '03': 'IID' } };
  const kode = r => { const n = [r.nfp, r.ganti].map(v => String(v || '').replace(/\D/g, '')).find((v, i) => /^\d{16,17}$/.test(v) && (i || !/[a-z]/i.test(r.nfp || ''))); return n ? n.slice(0, 2) : ''; };
  const TUJUAN = { A1: ['IA1'], A2: ['IA2', 'IA3', 'IA4', 'IA6', 'IA7', 'IA8'], B1: ['IIA'], B2: ['IIB', 'IIC', 'IID'], B3: ['IIH'], C: ['VIIIA'] };
  function dariLampiran(lamp) {
    const r = {}, tanpa = { A2: 0, B2: 0 };
    Object.entries(TUJUAN).forEach(([f, T]) => ((lamp || {})[f] || []).forEach(b => {
      const k = KODE[f] ? KODE[f][kode(b)] : T[0];
      if (!k) { tanpa[f]++; return; }
      const kol = BARIS.find(x => x[0] === k)[3], v = r[k] = r[k] || [null, null, null, null];
      [b.dpp, b.nl, b.ppn, b.bm].forEach((x, c) => { if (kol.includes(c)) v[c] = (v[c] || 0) + (+x || 0); });
    }));
    return { rinci: r, tanpa };
  }

  /* Induk dibandingkan dengan jumlah lampirannya. st: cocok | beda | nihil | lampiran (belum ada) | induk (belum diisi) */
  function cocokkan(rinci, lamp) {
    return Object.entries(TUJUAN).map(([f, T]) => {
      const c = f === 'A1' ? H : P, rows = (lamp || {})[f] || [], i = jumlah(T.map(k => ambil(rinci, k, c))), l = rows.reduce((s, b) => s + (+(f === 'A1' ? b.dpp : b.ppn) || 0), 0);
      const st = i == null ? (rows.length ? 'induk' : 'kosong') : !rows.length ? (Math.abs(i) < 1 ? 'nihil' : 'lampiran') : Math.abs(i - l) <= 2 ? 'cocok' : 'beda';
      return { f, apa: f === 'A1' ? 'DPP' : 'PPN', baris: LAMPIRAN[f].induk, n: rows.length, induk: i, lampiran: rows.length ? l : null, st };
    });
  }
  /* rumus di dalam Induk sendiri; hanya memeriksa sel yang memang terisi */
  const SEBELUM = { IIIG: 'IIIF', VIE: 'VID', VIIC: 'VIIB', VIIIC: 'VIIIB' };
  function rumus(rinci) {
    const h = hitung(rinci), out = [];
    /* baris "karena pembetulan" berisi nol di SPT normal */
    BARIS.filter(b => b[4]).forEach(([k, , u, kol]) => kol.forEach(c => { if (SEBELUM[k] && !ambil(rinci, SEBELUM[k], c)) return; const a = ambil(rinci, k, c), b = h[k][c]; if (a != null && b != null && Math.abs(a - b) > 2) out.push({ k, c, nama: u, tertulis: a, seharusnya: b }); }));
    return out;
  }

  /* ---------- lampiran dari Excel: baris pertama yang judul kolomnya dikenali ---------- */
  const POLA = [['ganti', /diganti|diretur/], ['status', /^status/], ['nl', /nilai lain/], ['bm', /ppn ?bm|barang mewah/], ['tgl', /tanggal/], ['npwpB', /(npwp|identitas).*pembeli/, 'C'], ['npwp', /npwp|identitas|\bnik\b/], ['namaB', /^nama.*pembeli/, 'C'], ['tipe', /^tipe/], ['ppn', /^(jumlah )?ppn\b/], ['dpp', /harga jual|penggantian|nilai (impor|ekspor)|^dpp\b|dasar pengenaan/], ['nama', /^nama|^penjual|^pembeli/], ['no', /nomor|nsfp|no\.? ?(faktur|dokumen)/], ['ket', /^keterangan/]];
  const teks = v => String(v ?? '').replace(/\s+/g, ' ').trim();
  function dariTabel(f, tabel) {
    const F = LAMPIRAN[f], B = root.BacaSpt, kNo = F.kolom.some(k => k[0] === 'nfp') ? 'nfp' : 'no';
    let ix = null, awal = -1;
    for (let r = 0; r < Math.min(tabel.length, 20) && !ix; r++) {
      const h = (tabel[r] || []).map(c => teks(c).toLowerCase()), o = {};
      POLA.forEach(([k, re, hanya]) => { if (hanya && hanya !== f) return; const i = h.findIndex((c, j) => c && re.test(c) && !Object.values(o).includes(j)); if (i >= 0) o[k] = i; });
      if (o.tgl != null && (o.dpp != null || o.ppn != null) && Object.keys(o).length >= 3) { ix = o; awal = r; }
    }
    if (!ix) throw new Error('Judul kolomnya tidak dikenali. Pakai Unduh format sebagai contoh.');
    const g = (r, k) => (ix[k] == null ? '' : r[ix[k]]), tgl = v => (v instanceof Date ? `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}` : typeof v === 'number' && v > 20000 && v < 80000 ? new Date(Date.UTC(1899, 11, 30) + v * 864e5).toISOString().slice(0, 10) : B.tanggal(v));
    const rows = [], salah = [];
    tabel.slice(awal + 1).forEach((r, i) => {
      if (!r || !r.some(c => teks(c)) || r.some(c => /^(jumlah|total)$/i.test(teks(c))) || /batal|cancel/i.test(teks(g(r, 'status')))) return;
      const b = {}, rusak = [];
      F.kolom.forEach(([k, , j]) => {
        const v = g(r, k === kNo ? 'no' : k);
        if (j === 'rp') { const n = typeof v === 'number' ? v : teks(v) === '' || teks(v) === '-' ? 0 : B.angka(v); if (n == null) rusak.push('angka'); b[k] = n || 0; } else if (j === 'tgl') b[k] = tgl(v); else if (j === 'npwp') b[k] = teks(v).replace(/[.\-\s]/g, ''); else if (j === 'nomor') b[k] = teks(v).replace(/\s/g, ''); else b[k] = teks(v);
      });
      if (!b.tgl && !b.dpp && !b.ppn) return;
      if (!b.tgl) rusak.push('tanggal');
      if (rusak.length) salah.push(`baris ${awal + i + 2} (${[...new Set(rusak)].join(', ')})`); else rows.push(b);
    });
    return { rows, salah };
  }

  root.FormSpt = Object.freeze({ INDUK, BARIS, LAMPIRAN, KET, hitung, nilai, dariLampiran, cocokkan, rumus, dariTabel, kode });
})(typeof window !== 'undefined' ? window : globalThis);
