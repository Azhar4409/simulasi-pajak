/* Buku besar dan neraca saldo menurut akun klien.
   Sumbernya jurnal aplikasi yang sama, hanya dibagi ulang ke kode akun klien, jadi totalnya selalu sama dengan buku aplikasi:
   - transaksi yang membawa kode klien (hasil Upload GL / TB, atau dipindah di layar) menyimpannya di doc.kl = [[kode, akun aplikasi, debit dikurangi kredit], ...]
   - selebihnya masuk ke akun utama, yaitu akun klien yang dipilih (coaKlien[kode].u) atau yang kodenya paling kecil
   - akun aplikasi tanpa pasangan klien tampil dengan kode aplikasinya
   saKlien = {kode: saldo awal} hanya untuk akun klien yang berbagi satu akun aplikasi. */
(root => {
  'use strict';
  const NOL = 0.005;
  const urut = (a, b) => (a === b ? 0 : String(a).localeCompare(String(b), 'en', { numeric: true }) || (a < b ? -1 : 1));

  /* akun aplikasi -> kode klien yang berpasangan dengannya, akun utama di urutan pertama */
  function kelompok(coa = {}, map = {}) {
    const G = {};
    Object.keys(coa).filter(k => !coa[k].x && map[k]).sort(urut).forEach(k => (G[map[k]] = G[map[k]] || []).push(k));
    Object.values(G).forEach(L => { const i = L.findIndex(k => coa[k].u); if (i > 0) L.unshift(L.splice(i, 1)[0]); });
    return G;
  }

  function susun({ J, ds = [], coa = {}, map = {}, saKlien = {} }) {
    const G = kelompok(coa, map), baris = [], utama = a => (G[a] || [])[0] || '';
    const awal = Object.entries(saKlien || {}).filter(([k, v]) => +v && coa[k] && !coa[k].x && map[k]).map(([k, v]) => [k, map[k], +v]);
    const isi = (j, kode, d, k, bagi) => baris.push({ kode: kode || j.a, klien: !!kode, app: j.a, tgl: j.tgl, vch: j.vch, ket: j.ket, src: j.src, d, k, bagi });
    const neto = (j, kode, n, bagi) => isi(j, kode, n > 0 ? n : 0, n < 0 ? -n : 0, bagi);
    /* satu transaksi dan satu akun aplikasi dibagi sekali untuk semua barisnya */
    const kumpul = new Map(), kunci = j => (j.src && typeof j.src === 'object' ? j.src : j.vch === 'SA' ? 'SA' : null);
    J.forEach(j => {
      const s = kunci(j);
      if (!s) return;
      if (!kumpul.has(s)) kumpul.set(s, new Map());
      const m = kumpul.get(s);
      m.set(j.a, (m.get(j.a) || 0) + j.d - j.k);
    });
    const bagian = (s, a) => (s === 'SA' ? awal : s && Array.isArray(s.kl) ? s.kl : []).filter(e => Array.isArray(e) && e[1] === a && e[0]);
    const sudah = new Map();
    J.forEach(j => {
      const s = kunci(j), B = s ? bagian(s, j.a) : [];
      if (!B.length) return isi(j, utama(j.a), j.d, j.k, false);
      /* seluruhnya satu akun klien: ikut nilainya, juga bila transaksinya kemudian diubah */
      if (s !== 'SA' && new Set(B.map(e => e[0])).size === 1) return isi(j, String(B[0][0]), j.d, j.k, true);
      if (!sudah.has(s)) sudah.set(s, new Set());
      if (sudah.get(s).has(j.a)) return undefined;
      sudah.get(s).add(j.a);
      let sisa = kumpul.get(s).get(j.a);
      B.forEach(e => { sisa -= +e[2] || 0; if (+e[2]) neto(j, String(e[0]), +e[2], true); });
      if (Math.abs(sisa) >= NOL) neto(j, utama(j.a), sisa, false);
      return undefined;
    });
    /* pemindahan antar akun klien di dalam satu akun aplikasi: di buku aplikasi nilainya nol, di buku klien tetap terlihat */
    const nol = (s, B, dasar) => {
      const T = {};
      B.forEach(e => { if (!(kumpul.get(s) && kumpul.get(s).has(e[1]))) (T[e[1]] = T[e[1]] || []).push(e); });
      Object.entries(T).forEach(([a, L]) => { if (Math.abs(L.reduce((t, e) => t + (+e[2] || 0), 0)) < NOL) L.forEach(e => { if (+e[2]) neto({ ...dasar, a }, String(e[0]), +e[2], true); }); });
    };
    ds.forEach(x => { if (Array.isArray(x.kl) && x.kl.length) nol(x, x.kl, { tgl: x.tgl, vch: x.vch, ket: x.ket || '', src: x }); });
    const sa = J.find(j => j.vch === 'SA');
    if (sa) nol('SA', awal, sa);
    const no = b => (b.vch === 'SA' ? 0 : 1);
    baris.sort((p, q) => no(p) - no(q) || (p.tgl < q.tgl ? -1 : p.tgl > q.tgl ? 1 : 0));

    const A = new Map(), akun = (kode, klien, app) => { const id = (klien ? 'K' : 'A') + kode; if (!A.has(id)) A.set(id, { id, kode, klien, app: new Set(), sebelum: 0, jp: 0, saldo: 0, n: 0 }); const o = A.get(id); if (app) o.app.add(app); return o; };
    Object.entries(G).forEach(([a, L]) => L.forEach(k => akun(k, true, a)));
    baris.forEach(b => {
      const o = akun(b.kode, b.klien, b.app), v = b.d - b.k;
      b.id = o.id; o.n += 1; o.saldo += v;
      if (b.src === 'JP') o.jp += v; else o.sebelum += v;
    });
    const daftar = [...A.values()].map(o => ({ ...o, app: [...o.app], nama: o.klien ? (coa[o.kode] || {}).n || '' : '' })).sort((p, q) => (p.klien === q.klien ? urut(p.kode, q.kode) : p.klien ? -1 : 1));
    return { baris, akun: daftar, kelompok: G, utama };
  }

  /* saldo akhir per kode klien, hanya untuk akun neraca yang dipakai bersama; menjadi saKlien tahun berikutnya */
  function tutup(opsi) {
    const H = susun(opsi), out = {};
    H.akun.forEach(o => {
      if (!o.klien || o.app.length !== 1 || o.app[0] === '3200-02' /* dividen pindah ke laba ditahan */ || !/^[123]/.test(o.app[0]) || (H.kelompok[o.app[0]] || []).length < 2 || (opsi.map || {})[o.kode] !== o.app[0]) return;
      if (Math.abs(o.saldo) >= 0.5) out[o.kode] = o.saldo;
    });
    return out;
  }

  /* memindahkan bagian satu transaksi dari akun klien `dari` ke `ke`; `total` = nilai akun aplikasi `a` di transaksi itu */
  function pindah(kl, { a, dari, ke, total, bagi }) {
    const L = (Array.isArray(kl) ? kl : []).map(e => [...e]), sendiri = L.filter(e => e[1] === a);
    if (!sendiri.length) L.push([ke, a, total]);
    else if (bagi) sendiri.forEach(e => { if (String(e[0]) === dari) e[0] = ke; });
    else L.push([ke, a, total - sendiri.reduce((t, e) => t + (+e[2] || 0), 0)]);
    const G = new Map();
    L.forEach(e => { const k = e[1] + '|' + e[0]; if (G.has(k)) G.get(k)[2] += +e[2] || 0; else G.set(k, e); });
    return [...G.values()];
  }

  const API = Object.freeze({ susun, tutup, pindah, kelompok, urut });
  root.BukuKlien = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window === 'undefined' ? globalThis : window);
