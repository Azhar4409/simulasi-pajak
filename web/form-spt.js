/* Susunan formulir SPT Masa PPN, SPT Masa PPh Unifikasi, dan SPT Masa PPh 21/26 menurut lampiran PER-11/PJ/2025. Kolom dan rumusnya tidak berubah di PER-12/PJ/2026; yang berubah hanya kepala Induk PPN.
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
    /* baris karena pembetulan dikosongkan bila angka SPT sebelumnya semuanya kosong atau 0, seperti di SPT normal */
    const betul = ['IIIF', 'VID', 'VIIB', 'VIIIB'].some(k => [H, L, P, M].some(c => g(k, c))), lama = (k, c) => (betul ? g(k, c) : null);
    const A = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `IA${i}`), S = ['IA2', 'IA3', 'IA4', 'IA5'], B = ['IIA', 'IIB', 'IIC', 'IID'];
    set('IAJ', { [H]: semua(A, H), [P]: semua(A, P), [M]: semua(A, M) });
    set('IC', { [H]: jumlah([g('IAJ', H), g('IB', H)]) });
    set('IIG', { [H]: semua(B, H), [P]: semua([...B, 'IIE', 'IIF'], P) });
    set('IIJ', { [H]: jumlah([g('IIG', H), g('IIH', H), g('III', H)]) });
    set('IIIA', { [P]: semua(S, P) });
    set('IIIC', { [P]: g('IIG', P) });
    set('IIIE', { [P]: kurang(g('IIIA', P), g('IIIB', P), g('IIIC', P), g('IIID', P)) });
    set('IIIG', { [P]: lama('IIIF', P) == null ? null : kurang(g('IIIE', P), g('IIIF', P)) });
    set('VIA', { [M]: semua(S, M) });
    set('VIC', { [M]: kurang(g('VIA', M), g('VIB', M)) });
    set('VIE', { [M]: lama('VID', M) == null ? null : kurang(g('VIC', M), g('VID', M)) });
    ['VII', 'VIII'].forEach(b => set(`${b}C`, Object.fromEntries([H, L, P, M].map(c => [c, lama(`${b}B`, c) == null ? null : kurang(g(`${b}A`, c), g(`${b}B`, c))]))));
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
  /* beres(baris) melengkapi satu baris dan mengembalikan nama isian yang masih kurang */
  function bacaTabel(F, f, tabel, pola, beres) {
    const B = root.BacaSpt, kNo = F.kolom.some(k => k[0] === 'nfp') ? 'nfp' : 'no', bertgl = F.kolom.some(k => k[0] === 'tgl'), nilaiK = F.kolom.filter(k => k[2] === 'rp').map(k => k[0]);
    let ix = null, awal = -1;
    for (let r = 0; r < Math.min(tabel.length, 20) && !ix; r++) {
      const h = (tabel[r] || []).map(c => teks(c).toLowerCase()), o = {};
      pola.forEach(([k, re, hanya]) => { if (hanya && hanya !== f) return; const i = h.findIndex((c, j) => c && re.test(c) && !Object.values(o).includes(j)); if (i >= 0) o[k] = i; });
      if ((!bertgl || o.tgl != null) && nilaiK.some(k => o[k] != null) && Object.keys(o).length >= 3) { ix = o; awal = r; }
    }
    if (!ix) throw new Error('Judul kolomnya tidak dikenali. Pakai Unduh format sebagai contoh.');
    const g = (r, k) => (ix[k] == null ? '' : r[ix[k]]), tgl = v => (v instanceof Date ? `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}` : typeof v === 'number' && v > 20000 && v < 80000 ? new Date(Date.UTC(1899, 11, 30) + v * 864e5).toISOString().slice(0, 10) : B.tanggal(v));
    const rows = [], salah = [];
    tabel.slice(awal + 1).forEach((r, i) => {
      if (!r || !r.some(c => teks(c)) || r.some(c => /^(jumlah|total)$/i.test(teks(c))) || /batal|cancel/i.test(teks(g(r, 'status')))) return;
      const b = {}, rusak = [];
      F.kolom.forEach(([k, , j]) => {
        const v = g(r, k === kNo ? 'no' : k);
        if (j === 'rp' || j === 'pct') { const n = typeof v === 'number' ? v : ['', '-'].includes(teks(v).replace('%', '')) ? 0 : B.angka(teks(v).replace('%', '')); if (n == null) rusak.push('angka'); b[k] = n || 0; } else if (j === 'tgl') b[k] = tgl(v); else if (j === 'npwp') b[k] = teks(v).replace(/[.\-\s]/g, ''); else if (j === 'nomor') b[k] = teks(v).replace(/\s/g, ''); else b[k] = teks(v);
      });
      if (!b.tgl && !nilaiK.some(k => b[k])) return;
      if (bertgl && !b.tgl) rusak.push('tanggal');
      if (beres) rusak.push(...beres(b));
      if (rusak.length) salah.push(`baris ${awal + i + 2} (${[...new Set(rusak)].join(', ')})`); else rows.push(b);
    });
    return { rows, salah };
  }
  const dariTabel = (f, tabel) => bacaTabel(LAMPIRAN[f], f, tabel, POLA);

  /* ================= SPT Masa PPh Unifikasi =================
     Isian Induk: {'K23:411124-100': [setor sendiri, dipotong, DTP, harus disetor, telah disetor, kurang (lebih)], P23: [...], T: [...]} */
  const UKOL = ['Setor sendiri', 'Pemotongan dan/atau pemungutan', 'PPh ditanggung pemerintah', 'Jumlah PPh yang harus disetor', 'Telah disetor pada SPT yang dibetulkan', 'Kurang (lebih) setor karena pembetulan'];
  const PASAL = [['42', 'PPh Pasal 4 ayat 2', ['411128-100', '411128-402', '411128-403']], ['15', 'PPh Pasal 15', ['411128-600', '411129-600']], ['22', 'PPh Pasal 22', ['411122-100', '411122-900', '411122-910']], ['23', 'PPh Pasal 23', ['411124-100']], ['26', 'PPh Pasal 26', ['411127-110']]];
  const NP = { 42: 'PPh 4(2)', 15: 'PPh 15', 22: 'PPh 22', 23: 'PPh 23', 26: 'PPh 26' };
  /* kode objek pajak lebih pasti daripada tulisan jenis pajaknya. '' bila tidak dikenali */
  const pasalDari = (kop, jenis) => { const k = String(kop || ''), j = String(jenis || ''); return /^28-41|^29-/.test(k) ? '15' : { 28: '42', 22: '22', 24: '23', 27: '26' }[/^\d{2}-/.test(k) ? k.slice(0, 2) : ''] || (/4\s*\(\s*2|4\s*ayat/i.test(j) ? '42' : (j.match(/(?:pph|pasal)\s*(15|22|23|26)\b/i) || [])[1] || ''); };
  /* kode jenis setoran satu baris; tebak: true bila tidak tertulis dan diambil dari kode objeknya */
  function setoran(b) {
    const p = pasalDari(b.kop, b.jenis), t = String(b.kjs || '').replace(/\s/g, ''), a = PASAL.find(q => q[0] === p);
    if (!p) return { p: '', kjs: '', tebak: true };
    if (/^\d{6}-?\d{3}$/.test(t)) return { p, kjs: `${t.slice(0, 6)}-${t.slice(-3)}`, tebak: false };
    if (/^\d{3}$/.test(t)) return { p, kjs: `${p === '15' && /^29-/.test(b.kop || '') ? '411129' : a[2][0].slice(0, 6)}-${t}`, tebak: false };
    const m = (String(b.kop || '').match(/^28-(402|403)-/) || [])[1];
    return { p, kjs: m ? `411128-${m}` : p === '15' && /^29-/.test(b.kop || '') ? '411129-600' : a[2][0], tebak: true };
  }
  const kunciK = (r, p) => { const a = PASAL.find(q => q[0] === p)[2].map(k => `K${p}:${k}`); return [...a, ...Object.keys(r || {}).filter(k => k.startsWith(`K${p}:`) && !a.includes(k)).sort()]; };
  const uBagian = r => [{ no: 'B', judul: 'Pajak Penghasilan', baris: [...PASAL.flatMap(([p, n], i) => [[`P${p}`, `${i + 1}.`, n, [0, 1, 2, 3, 4, 5], [0, 1, 3, 4, 5], 1], ...kunciK(r, p).map(k => [k, '', `KJS: ${k.split(':')[1]}`, [0, 1, 3, 4, 5], [3, 5]])]), ['T', '6.', 'Total Pajak Penghasilan', [0, 1, 2, 3, 4], 1, 1]] }];
  function uHitung(rinci) {
    /* kolom karena pembetulan hanya dihitung bila ada yang sudah disetor sebelumnya; di SPT normal kolom itu kosong atau 0 */
    const r = {}, P = PASAL.map(q => q[0]), betul = P.some(p => kunciK(rinci, p).some(k => ambil(rinci, k, 4))), selisih = (h, t) => (!betul || t == null || h == null ? null : h - t);
    P.forEach(p => {
      const K = kunciK(rinci, p), dtp = ambil(rinci, `P${p}`, 2), isiK = K.filter(k => ambil(rinci, k, 0) != null || ambil(rinci, k, 1) != null);
      K.forEach(k => { const s = ambil(rinci, k, 0), q = ambil(rinci, k, 1), t = ambil(rinci, k, 4), h = jumlah([s, q]) == null ? null : !dtp ? jumlah([s, q]) : isiK.length === 1 ? jumlah([s, q]) - dtp : null; r[k] = [s, q, null, h, t, selisih(h, t)]; });
      const S = c => jumlah(K.map(k => r[k][c])), t = S(4), h = kurang(jumlah([S(0), S(1)]), dtp);
      r[`P${p}`] = [S(0), S(1), dtp, h, t, selisih(h, t)];
    });
    r.T = [0, 1, 2, 3, 4].map(c => jumlah(P.map(p => r[`P${p}`][c]))).concat(null);
    return r;
  }
  const uNilai = r => Object.fromEntries(['23', '42', '22', '26'].map(p => [`pph${p}`, ambil(r, `P${p}`, 3) || 0]));
  function uRumus(rinci) {
    const h = uHitung(rinci), out = [];
    uBagian(rinci)[0].baris.forEach(([k, , u, kol]) => kol.forEach(c => {
      if (c === 5 && !ambil(rinci, k, 4)) return;
      const a = ambil(rinci, k, c), b = h[k][c], p = k === 'T' ? '' : k.slice(1, 3);
      if (a != null && b != null && Math.abs(a - b) > 2) out.push({ k, c, nama: `${p && k[0] === 'K' ? `${NP[p]} ` : ''}${u}, ${UKOL[c].toLowerCase()}`, tertulis: a, seharusnya: b });
    }));
    return out;
  }
  const bupot = (id, nama) => [['npwp', id, U.npwp], ['nama', nama, U.nama], ['no', 'Nomor Bukti Pemotongan/Pemungutan', U.no], ['tgl', 'Tanggal Bukti Pemotongan/Pemungutan', U.tgl], ['jenis', 'Jenis Pajak', U.nama], ['kop', 'Kode Objek Pajak', U.no], ['objek', 'Objek Pajak', U.nama], ['dpp', 'Dasar Pengenaan Pajak (Rp)', U.rp], ['tarif', 'Tarif (%)', 'pct'], ['pph', 'Pajak Penghasilan (Rp)', U.rp], ['fas', 'Fasilitas Perpajakan', U.nama],
    ['up', 'Uang Persediaan/Pembayaran Langsung (untuk WP Instansi Pemerintah dengan Dana APBN)', U.nama], ['nitku', 'NITKU/Subunit Organisasi', U.npwp], ['status', 'Status', U.nama], ['kjs', 'Kode Jenis Setoran', U.no]];
  const D1 = bupot('NIK/NPWP', 'Nama'), D2 = D1.filter(k => !['npwp', 'nama', 'no', 'tgl', 'up'].includes(k[0]));
  const ULAMP = {
    D1A: { label: 'Daftar-I BPPU', nama: 'Bukti potong dalam negeri', judul: 'Daftar Bukti Pemotongan dan/atau Pemungutan PPh Unifikasi Berformat Standar, Tabel I BPPU', kolom: D1 },
    D1B: { label: 'Daftar-I BPNR', nama: 'Bukti potong luar negeri', judul: 'Daftar Bukti Pemotongan dan/atau Pemungutan PPh Unifikasi Berformat Standar, Tabel II BPNR (non residen)', kolom: D1 },
    D2A: { label: 'Daftar-II setor sendiri', nama: 'Dibayar atau disetor sendiri', judul: 'Daftar PPh yang Dibayar dan/atau Disetor Sendiri', kolom: D2 },
    D2B: { label: 'Daftar-II digunggung', nama: 'Disetor secara digunggung', judul: 'Daftar PPh yang Disetor secara Digunggung', kolom: D2 },
    L1: { label: 'Lampiran-I', nama: 'Dokumen yang dipersamakan', judul: 'Daftar Dokumen yang Dipersamakan dengan Bukti Pemotongan dan/atau Pemungutan PPh Unifikasi Berformat Standar', kolom: [['npwp', 'NPWP Penerima Penghasilan', U.npwp], ['nama', 'Nama Penerima Penghasilan', U.nama], ['akun', 'Identitas Akun Penerima Penghasilan', U.nama], ['npwpB', 'NPWP Pemberi Penghasilan', U.npwp], ['namaB', 'Nama Pemberi Penghasilan', U.nama], ['akunB', 'Identitas Akun Pemberi Penghasilan', U.nama], ['kop', 'Kode Objek Pajak', U.no], ['no', 'Nomor Dokumen', U.no], ['tgl', 'Tanggal Dokumen', U.tgl], ...D2.slice(3)] } };
  const lengkapi = b => { const p = pasalDari(b.kop, b.jenis); if (!p) return ['jenis pajak atau kode objek pajak']; b.jenis = NP[p]; return []; };
  const UPOLA = [['status', /^status/], ['tgl', /tanggal/], ['npwpB', /npwp pemberi/, 'L1'], ['namaB', /nama pemberi/, 'L1'], ['akunB', /akun pemberi/, 'L1'], ['akun', /akun penerima/, 'L1'], ['npwp', /npwp|\bnik\b|\btin\b/], ['nama', /^nama/], ['kop', /kode objek/], ['kjs', /kode jenis setoran|\bkjs\b/], ['nitku', /nitku|subunit/], ['objek', /^objek/], ['dpp', /dasar pengenaan|^dpp|bruto/], ['tarif', /^tarif/], ['fas', /fasilitas/], ['up', /uang persediaan/], ['pph', /pajak penghasilan|^pph/], ['jenis', /jenis (pajak|pph)|pasal/], ['no', /nomor|no\.? ?bu/]];
  const dtpKah = b => /ditanggung pemerintah|\bDTP\b/i.test(b.fas || '');
  function uDariLampiran(lamp) {
    const r = {}; let tebak = 0;
    const dtp = {};
    Object.keys(ULAMP).forEach(f => ((lamp || {})[f] || []).forEach(b => {
      const { p, kjs, tebak: t } = setoran(b); if (!p) return;
      if (t) tebak++;
      const v = r[`K${p}:${kjs}`] = r[`K${p}:${kjs}`] || [null, null, null, null, null, null], c = /^D2/.test(f) ? 0 : 1;
      v[c] = (v[c] || 0) + (+b.pph || 0);
      if (dtpKah(b)) dtp[p] = (dtp[p] || 0) + (+b.pph || 0);
    }));
    Object.keys(dtp).forEach(p => { r[`P${p}`] = [null, null, dtp[p], null, null, null]; });
    return { rinci: r, tebak };
  }
  /* per pasal: PPh di Induk (setor sendiri + dipotong) dibandingkan dengan semua daftar dan lampirannya */
  function uCocokkan(rinci, lamp) {
    return PASAL.map(([p, n]) => {
      const per = f => ((lamp || {})[f] || []).filter(b => pasalDari(b.kop, b.jenis) === p), S = L_ => L_.reduce((s, b) => s + (+b.pph || 0), 0), F = Object.keys(ULAMP), semua = F.flatMap(per), i = jumlah([ambil(rinci, `P${p}`, 0), ambil(rinci, `P${p}`, 1)]), l = S(semua);
      const st = i == null ? (semua.length ? 'induk' : 'kosong') : !semua.length ? (Math.abs(i) < 1 ? 'nihil' : 'lampiran') : Math.abs(i - l) <= 2 ? 'cocok' : 'beda';
      return { p, nama: n, induk: i, d1: S([...per('D1A'), ...per('D1B')]), d2: S([...per('D2A'), ...per('D2B')]), l1: S(per('L1')), n: semua.length, lampiran: semua.length ? l : null, dpp: semua.reduce((s, b) => s + (+b.dpp || 0), 0), st };
    });
  }
  const uni = Object.freeze({ kolom: UKOL, bagian: uBagian, LAMPIRAN: ULAMP, KET: {}, hitung: uHitung, nilai: uNilai, rumus: uRumus, dariLampiran: uDariLampiran, cocokkan: uCocokkan, dariTabel: (f, t) => bacaTabel(ULAMP[f], f, t, UPOLA, lengkapi), pasalDari, setoran, lengkapi, dtpKah });

  /* ================= SPT Masa PPh 21/26 =================
     Isian Induk satu kolom: B1 sampai B6 dan BD (ditanggung pemerintah) untuk Pasal 21, C1 sampai C6 dan CD untuk Pasal 26 */
  const BAG21 = [['B', '21', '411121-100'], ['C', '26', '411127-100']].flatMap(([h, n, kap]) => [
    { no: `${h}.I`, judul: `PPh Pasal ${n} yang dilakukan pemotongan (KAP-KJS ${kap})`, baris: [
      [`${h}1`, '1.', `PPh Pasal ${n} yang dipotong`, [0]],
      [`${h}2`, '2.', `Kelebihan penyetoran PPh Pasal ${n} dari Masa Pajak sebelumnya`, [0]],
      [`${h}3`, '3.', `Pembayaran PPh Pasal ${n} dengan SP2D (hanya untuk Instansi Pemerintah)`, [0]],
      [`${h}4`, '4.', `PPh Pasal ${n} yang kurang (lebih) disetor (1 - 2 - 3)`, [0], 1],
      [`${h}5`, '5.', `PPh Pasal ${n} yang kurang (lebih) disetor pada SPT yang dibetulkan`, [0]],
      [`${h}6`, '6.', `PPh Pasal ${n} yang kurang (lebih) disetor karena pembetulan (4 - 5)`, [0], 1]] },
    { no: `${h}.II`, judul: `PPh Pasal ${n} ditanggung pemerintah`, baris: [[`${h}D`, '1.', `PPh Pasal ${n} ditanggung pemerintah`, [0]]] }]);
  function hitung21(rinci) {
    const g = k => ambil(rinci, k, 0), r = {}, betul = ['B5', 'C5'].some(g);
    ['B', 'C'].forEach(h => {
      ['1', '2', '3', '5', 'D'].forEach(n => { r[h + n] = [g(h + n)]; });
      const v = jumlah([1, 2, 3].map(n => g(h + n))) == null ? null : kurang(g(`${h}1`) || 0, g(`${h}2`), g(`${h}3`));
      r[`${h}4`] = [v]; r[`${h}6`] = [!betul || v == null || g(`${h}5`) == null ? null : v - g(`${h}5`)];
    });
    return r;
  }
  function rumus21(rinci) {
    const h = hitung21(rinci), out = [];
    BAG21.forEach(b => b.baris.forEach(([k, no, u]) => {
      const a = ambil(rinci, k, 0), v = h[k][0];
      if (/6$/.test(k) && !ambil(rinci, `${k[0]}5`, 0)) return;
      if (a != null && v != null && Math.abs(a - v) > 2) out.push({ k, c: 0, nama: `${b.no} butir ${no} ${u}`, tertulis: a, seharusnya: v });
    }));
    return out;
  }
  const K21 = { npwp: ['npwp', 'NPWP/NIK', U.npwp], nama: ['nama', 'Nama', U.nama], no: ['no', 'Nomor Bukti Pemotongan', U.no], tgl: ['tgl', 'Tanggal Bukti Pemotongan', U.tgl], kop: ['kop', 'Kode Objek Pajak', U.no], bruto: ['bruto', 'Penghasilan Bruto (Rp)', U.rp], tarif: ['tarif', 'Tarif Pajak (%)', 'pct'], pph: ['pph', 'PPh Terutang (Rp)', U.rp], fas: ['fas', 'Fasilitas Perpajakan', U.nama], neg: ['neg', 'Kode Negara', U.nama],
    nitku: ['nitku', 'NITKU/Nomor Identitas Subunit Organisasi', U.npwp], kjs: ['kjs', 'KAP-KJS', U.no], status: ['status', 'Status', U.nama], masa: ['masa', 'Masa Perolehan Penghasilan', U.nama], jenis: ['jenis', 'Jenis PPh', U.nama], objek: ['objek', 'Objek Pajak', U.nama] }, kol21 = t => t.split(' ').map(k => K21[k]);
  const LAMP21 = {
    L1A: { label: 'L-IA', nama: 'Pemotongan bulanan pegawai tetap', judul: 'Daftar Pemotongan Bulanan PPh Pasal 21 bagi Pegawai Tetap dan Pensiunan', kolom: kol21('npwp nama no tgl kop bruto tarif pph fas neg nitku kjs status') },
    L1B: { label: 'L-IB', nama: 'Pemotongan Masa Pajak terakhir', judul: 'Daftar Pemotongan PPh Pasal 21 bagi Pegawai Tetap dan Pensiunan untuk Masa Pajak Terakhir', kolom: kol21('npwp nama no tgl kop bruto pph fas neg nitku kjs status') },
    L2: { label: 'L-II', nama: 'Pemotongan satu tahun pajak', judul: 'Daftar Pemotongan Satu Tahun Pajak atau Bagian Tahun Pajak bagi Pegawai Tetap dan Pensiunan', kolom: kol21('npwp nama no tgl kop bruto pph masa neg nitku status') },
    L3: { label: 'L-III', nama: 'Pemotongan selain pegawai tetap', judul: 'Daftar Pemotongan PPh Pasal 21 dan/atau Pasal 26 selain Pegawai Tetap atau Pensiunan', kolom: kol21('npwp nama jenis no tgl kop objek bruto pph fas nitku kjs status') } };
  const POLA21 = [['status', /^status/], ['tgl', /tanggal/], ['nitku', /nitku|subunit|tempat kegiatan/], ['npwp', /npwp|\bnik\b/], ['nama', /^nama/], ['kop', /kode objek/], ['neg', /negara/], ['kjs', /kap|kode jenis setoran|\bkjs\b/], ['masa', /masa perolehan/], ['objek', /^objek/], ['bruto', /bruto/], ['tarif', /tarif/], ['fas', /fasilitas/], ['jenis', /^jenis/], ['pph', /^pph|pajak penghasilan/], ['no', /nomor|no\.? ?bu/]];
  /* L-IA, L-IB, dan L-II selalu Pasal 21. L-III memuat keduanya, dibedakan kode objek atau jenis PPh-nya */
  const pasal21 = (f, b) => { const k = String(b.kop || ''); return f !== 'L3' ? '21' : /^21-/.test(k) ? '21' : /^27-/.test(k) ? '26' : (String(b.jenis || '').match(/\b(21|26)\b/) || [])[1] || ''; };
  const lengkapi21 = f => b => { if (f !== 'L3') return []; const n = pasal21(f, b); if (!n) return ['jenis PPh atau kode objek pajak']; b.jenis = `PPh ${n}`; return []; };
  /* L-II rekap setahun: tidak ikut dijumlahkan ke Induk masa ini */
  const MASUK = ['L1A', 'L1B', 'L3'], BUTIR = [['B1', '21', false, 'PPh 21 dipotong'], ['BD', '21', true, 'PPh 21 ditanggung pemerintah'], ['C1', '26', false, 'PPh 26 dipotong'], ['CD', '26', true, 'PPh 26 ditanggung pemerintah']];
  const pilih21 = (lamp, f, n, d) => ((lamp || {})[f] || []).filter(b => pasal21(f, b) === n && dtpKah(b) === d), S21 = (L, k = 'pph') => L.reduce((t, b) => t + (+b[k] || 0), 0);
  function dariLampiran21(lamp) {
    const rinci = {};
    BUTIR.forEach(([k, n, d]) => { const L = MASUK.flatMap(f => pilih21(lamp, f, n, d)); if (L.length) rinci[k] = [S21(L)]; });
    return { rinci };
  }
  const bruto21 = lamp => { const L = MASUK.flatMap(f => (lamp || {})[f] || []); return L.length ? S21(L, 'bruto') : null; };
  function cocokkan21(rinci, lamp) {
    return BUTIR.map(([k, n, d, nama]) => {
      const L = MASUK.map(f => pilih21(lamp, f, n, d)), semua = L.flat(), i = ambil(rinci, k, 0), l = S21(semua);
      const st = i == null ? (semua.length ? 'induk' : 'kosong') : !semua.length ? (Math.abs(i) < 1 ? 'nihil' : 'lampiran') : Math.abs(i - l) <= 2 ? 'cocok' : 'beda';
      return { p: k, nama, induk: i, l1a: S21(L[0]), l1b: S21(L[1]), l3: S21(L[2]), n: semua.length, lampiran: semua.length ? l : null, dpp: S21(semua, 'bruto'), st };
    });
  }
  const p21 = Object.freeze({ kolom: ['Jumlah'], bagian: () => BAG21, LAMPIRAN: LAMP21, KET: {}, hitung: hitung21, nilai: r => ({ pph: (ambil(r, 'B1', 0) || 0) + (ambil(r, 'C1', 0) || 0) }), rumus: rumus21, dariLampiran: dariLampiran21, cocokkan: cocokkan21, bruto: bruto21, dariTabel: (f, t) => bacaTabel(LAMP21[f], f, t, POLA21, lengkapi21(f)), lengkapi: (f, b) => lengkapi21(f)(b), dtpKah });

  Object.entries(LAMPIRAN).forEach(([k, l]) => { l.label = `Formulir ${k}`; });
  const ppn = Object.freeze({ kolom: ['Harga jual / DPP', 'DPP Nilai Lain / DPP', 'PPN', 'PPnBM'], bagian: () => INDUK, LAMPIRAN, KET, hitung, nilai, rumus, dariLampiran, cocokkan, dariTabel });
  root.FormSpt = Object.freeze({ INDUK, BARIS, LAMPIRAN, KET, hitung, nilai, dariLampiran, cocokkan, rumus, dariTabel, kode, ppn, uni, p21 });
})(typeof window !== 'undefined' ? window : globalThis);
