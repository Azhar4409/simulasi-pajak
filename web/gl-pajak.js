/* GL disandingkan dengan SPT: tiap objek pajak dicari di masa SPT mana ia dilaporkan. Layarnya di tools/addon-glpajak.js.
   O   = [{id, m, dpp, v, no, nama, npwp, dij}]   v = nilai yang dicocokkan (PPN: pajaknya, lainnya: DPP), dij = pajaknya sudah dijurnal
   SPT = {masa: {dpp, rinci: [{no, npwp, nama, v, dpp}]}}   dpp = jumlah di SPT, null bila tidak diketahui
   Hasil: tiap objek mendapat lap = {masa: DPP yang dilaporkan} dan cara = nomor | nama | jumlah; sisa = {masa: DPP di SPT yang tidak ketemu di GL}. */
(root => {
  'use strict';
  const kode = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''), jml = (L, f) => L.reduce((s, x) => s + (+f(x) || 0), 0), bulat = v => Math.round(v);
  /* rincian yang jumlahnya melebihi SPT berarti memuat faktur yang belum dilaporkan. Kalau lebihnya tepat satu baris, baris itu dilepas; kalau tidak, rinciannya tidak dipakai */
  function percaya(s) {
    const L = s.rinci || [], x = jml(L, r => r.dpp) - s.dpp;
    if (s.dpp == null || x <= 2) return L;
    const satu = L.filter(r => Math.abs(r.dpp - x) <= 2);
    return satu.length === 1 ? L.filter(r => r !== satu[0]) : [];
  }
  function bagi(O, SPT, sama) {
    const H = O.map(o => ({ o, sisa: +o.v || 0, lap: {}, cara: '', no: '' })), sisa = {}, G = [];
    Object.entries(SPT).forEach(([m, s]) => percaya(s).forEach(r => G.push({ m: +m, r, sisa: +r.v || 0 })));
    const searah = (h, g) => h.sisa * g.sisa > 0 && Math.abs(h.sisa) >= 0.5 && Math.abs(g.sisa) >= 0.5;
    const pakai = (h, g, cara) => {
      const penuh = Math.abs(h.sisa - g.sisa) <= 2, n = penuh ? h.sisa : Math.sign(h.sisa) * Math.min(Math.abs(h.sisa), Math.abs(g.sisa));
      h.lap[g.m] = (h.lap[g.m] || 0) + n / h.o.v * h.o.dpp; h.sisa -= n; g.sisa = penuh ? 0 : g.sisa - n; h.cara = h.cara || cara; h.no = h.no || g.r.no || '';
    };
    const putar = (cocok, cara) => H.forEach(h => G.forEach(g => { if (searah(h, g) && cocok(h, g)) pakai(h, g, cara); }));
    const pihak = (h, g) => !!h.o.nama && sama(h.o, g.r), pas = (h, g) => Math.abs(h.sisa - g.sisa) <= 2;
    putar((h, g) => kode(h.o.no) && kode(h.o.no) === kode(g.r.no), 'nomor');
    putar((h, g) => g.m === h.o.m && pihak(h, g) && pas(h, g), 'nama');
    putar((h, g) => g.m > h.o.m && pihak(h, g) && pas(h, g), 'nama');
    putar((h, g) => g.m === h.o.m && pihak(h, g), 'nama');
    /* sisanya dari jumlah SPT yang tidak punya rincian. Yang pajaknya sudah dijurnal didahulukan */
    Object.entries(SPT).forEach(([k, s]) => {
      const m = +k, L = G.filter(g => g.m === m);
      if (s.dpp == null) return;
      let ada = s.dpp - jml(L, g => g.r.dpp);
      const terbuka = h => h.o.m === m && Math.abs(h.o.dpp) >= 0.5 && !h.cara, isi = (h, n) => { h.lap[m] = n; h.cara = 'jumlah'; ada -= n; if (Math.abs(n - h.o.dpp) < 1) h.sisa = 0; };
      if (Math.abs(ada) > 2) [1, 0].forEach(d => {
        let T = H.filter(h => terbuka(h) && !!h.o.dij === !!d);
        const tot = jml(T, h => h.o.dpp);
        if (tot > ada + 2) { const satu = T.filter(h => Math.abs(h.o.dpp - (tot - ada)) <= 2); if (satu.length === 1) T = T.filter(h => h !== satu[0]); }
        T.filter(h => h.o.dpp < 0).forEach(h => isi(h, h.o.dpp));
        T.filter(h => h.o.dpp > 0).forEach(h => { if (ada > 2) isi(h, Math.min(h.o.dpp, Math.abs(ada - h.o.dpp) <= 2 ? h.o.dpp : ada)); });
      });
      /* yang tersisa: baris rincian yang tidak ada pasangannya + jumlah yang tidak punya rincian */
      const x = ada + jml(L, g => (g.r.v ? g.sisa / g.r.v * g.r.dpp : 0));
      if (Math.abs(x) > 2) sisa[m] = bulat(x);
    });
    return {
      sisa, hasil: H.map(h => {
        const lap = Object.fromEntries(Object.entries(h.lap).map(([m, v]) => [m, bulat(v)]).filter(x => x[1])), n = jml(Object.values(lap), v => v);
        return { id: h.o.id, lap, sudah: n, belum: Math.abs(bulat(h.o.dpp) - n) <= 2 ? 0 : bulat(h.o.dpp) - n, cara: h.cara, no: h.no };
      })
    };
  }
  /* yang perlu diperhatikan untuk satu objek pajak. adaSpt = SPT masanya sudah ada */
  function isu(o, h, x) {
    const L = [];
    if (x.belumJurnal > 0) L.push('Pajaknya belum dijurnal Rp' + bulat(x.belumJurnal).toLocaleString('id-ID'));
    if (x.kosong) L.push('Pajaknya belum bisa dihitung');
    if (h) {
      const M = Object.keys(h.lap).map(Number), lain = M.filter(m => m !== o.m);
      if (h.belum && M.length) L.push('Baru sebagian dilaporkan');
      else if (h.belum) L.push(x.adaSpt ? 'Tidak ada di SPT' : 'SPT belum ada');
      if (lain.length) L.push('Dilaporkan di masa ' + lain.map(x.bulan).join(', '));
    }
    if (x.perluNo && !o.no && o.dij) L.push('Nomor bukti potong belum ada');
    return L;
  }
  root.GlPajak = Object.freeze({ bagi, isu, kode });
  if (typeof module === 'object' && module.exports) module.exports = root.GlPajak;
})(typeof window === 'undefined' ? globalThis : window);
