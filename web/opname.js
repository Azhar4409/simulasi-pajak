/* Membaca hasil stok opname dari Excel atau CSV. Layarnya di tools/addon-opname.js.
   rows = isi sheet (larik per baris), barang = [{n, kode}]. Hasil: {tgl, q:{nama: jumlah}, asing:[{n, v, baris}], salah:[{n, baris}], kosong, gabung:[nama]} atau null bila tabelnya tidak ada. */
(root => {
  'use strict';
  const N = s => String(s ?? '').replace(/\u00a0/g, ' ').trim().toLowerCase().replace(/\s+/g, ' ');
  /* 1.250 = seribu dua ratus lima puluh, 12,5 = dua belas setengah. null = kosong, NaN = bukan jumlah */
  function angka(v) {
    if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : NaN;
    let s = String(v ?? '').replace(/\s/g, '');
    if (!s || s === '-' || s === '–') return null;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(,\d{3}){2,}(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
    else s = s.replace(',', '.');
    return /^\d+(\.\d+)?$/.test(s) ? +s : NaN;
  }
  /* nomor tanggal Excel, 31/03/2026, atau 2026-03-31 */
  function tanggal(v) {
    if (typeof v === 'number' && v > 36526 && v < 73050) return new Date(Math.round((Math.floor(v) - 25569) * 864e5)).toISOString().slice(0, 10);
    const s = String(v ?? '').trim(); let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s), a = m && [m[1], m[2], m[3]];
    if (!a && (m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) a = [m[3], m[2].padStart(2, '0'), m[1].padStart(2, '0')];
    if (!a) return '';
    const t = a.join('-'), d = new Date(t + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === t ? t : '';
  }
  const BUKAN = /harga|nilai|rupiah|\brp\b|buku|sistem|seharusnya|awal|selisih|masuk|keluar|catatan/;
  function kepala(r) {
    const H = r.map(N), JUMLAH = /jumlah|jml|qty|kuantitas|satuan|harga|nilai|kode/;
    const fisik = H.findIndex(h => /fisik|opname|hitung/.test(h) && !BUKAN.test(h) && !/tanggal|petugas|oleh/.test(h));
    const qty = fisik >= 0 ? fisik : H.findIndex(h => /^(jumlah|jml|qty|kuantitas|banyaknya|stok|stock|sisa)/.test(h) && !BUKAN.test(h));
    const nama = H.findIndex((h, c) => c !== qty && /barang|produk|item|^nama$/.test(h) && !JUMLAH.test(h));
    return qty >= 0 && nama >= 0 ? { nama, qty, kode: H.findIndex((h, c) => c !== qty && /kode|sku/.test(h)) } : null;
  }
  function baca(rows, barang) {
    const R = (rows || []).map(r => r || []), i = R.slice(0, 40).findIndex(kepala);
    if (i < 0) return null;
    const K = kepala(R[i]), out = { tgl: '', q: {}, asing: [], salah: [], kosong: 0, gabung: [] };
    R.slice(0, i).some(r => { const c = r.findIndex(v => /tanggal|^tgl/.test(N(v))); if (c >= 0) for (const v of r.slice(c + 1)) if ((out.tgl = tanggal(v))) return true; return false; });
    const nm = new Map(barang.map(b => [N(b.n), b.n])), kd = new Map(barang.filter(b => N(b.kode)).map(b => [N(b.kode), b.n]));
    R.slice(i + 1).forEach((r, x) => {
      const n = String(r[K.nama] ?? '').trim(), k = K.kode >= 0 ? N(r[K.kode]) : '';
      if (!n && !k) return;
      const b = nm.get(N(n)) || kd.get(k), v = angka(r[K.qty]), baris = i + x + 2;
      if (!b && /^(jumlah|total|grand total|dihitung|diperiksa|petugas|catatan)\b/.test(N(n))) return;
      if (v === null) { if (b) out.kosong++; return; }
      if (Number.isNaN(v)) { out.salah.push({ n: b || n || k, baris }); return; }
      if (!b) { out.asing.push({ n: n || k, v, baris }); return; }
      if (b in out.q) { out.q[b] = Math.round((out.q[b] + v) * 1e6) / 1e6; if (!out.gabung.includes(b)) out.gabung.push(b); } else out.q[b] = v;
    });
    /* barang yang salah satu barisnya tidak terbaca tidak diisi, supaya jumlahnya tidak kurang */
    out.salah.forEach(s => { delete out.q[s.n]; });
    return out;
  }
  const format = (barang, usaha, bulan, tgl) => [['Stok opname ' + bulan], [usaha], ['Tanggal opname', tgl.split('-').reverse().join('/')], [], ['Kode', 'Nama barang', 'Satuan', 'Jumlah fisik', 'Catatan'], ...barang.map(b => [b.kode || '', b.n, b.sat || '', '', ''])];
  root.OpnameExcel = Object.freeze({ angka, tanggal, baca, format });
  if (typeof module === 'object' && module.exports) module.exports = root.OpnameExcel;
})(typeof window === 'undefined' ? globalThis : window);
