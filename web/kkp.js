/* Kertas kerja pajak (KKP): angka SPT disandingkan dengan angka Penelaah (pembukuan + pajak yang seharusnya ada).
   Koreksi = Penelaah - SPT, jadi plus berarti ada yang kurang dilaporkan. Tidak menyentuh layar dan tidak menyimpan apa pun.
   SPT yang belum ada ditulis null, bukan nol, supaya tidak pernah disebut sama. */
(root => {
  'use strict';
  const jml = (L, f) => L.reduce((s, x) => s + (+f(x) || 0), 0);
  const kosong = v => v == null || v === '';
  const koreksi = (spt, penelaah) => (kosong(spt) || kosong(penelaah) ? null : penelaah - spt);

  /* PPN setahun. buku[m] = {dppK, ppnK, dppM, ppnM}; spt[m] = null atau isi yang sama, boleh dengan komp (kompensasi dari Induk);
     setor[m] = PPN yang sudah disetor; awal = lebih bayar dari tahun lalu. Indeks 1 s.d. 12.
     Kompensasi SPT: dari Induk bila diisi, kalau tidak dari SPT masa sebelumnya. Bila SPT sebelumnya tidak ada, dipakai kompensasi menurut buku. */
  function ppn({ buku, spt, setor, awal }) {
    const out = [null];
    let kb = +awal || 0, ks = kb, tahu = true;
    const hitung = (v, komp, s) => {
      const kurang = v.ppnK - v.ppnM - komp;
      return { ...v, komp, kb: kurang, setor: s, sisa: Math.max(0, kurang) - s };
    };
    for (let m = 1; m <= 12; m++) {
      const s = +(setor || [])[m] || 0, b = {}, q = (spt || [])[m];
      ['dppK', 'ppnK', 'dppM', 'ppnM'].forEach(k => { b[k] = +((buku || [])[m] || {})[k] || 0; });
      const P = hitung(b, kb, s);
      let S = null, dari = '';
      if (q) {
        const ada = !kosong(q.ppnK) && !kosong(q.ppnM);
        dari = !kosong(q.komp) ? 'induk' : tahu ? 'spt' : 'buku';
        const komp = dari === 'induk' ? +q.komp : dari === 'spt' ? ks : kb, v = {};
        ['dppK', 'ppnK', 'dppM', 'ppnM'].forEach(k => { v[k] = kosong(q[k]) ? null : +q[k]; });
        S = ada ? hitung(v, komp, s) : { ...v, komp: kosong(q.komp) ? null : +q.komp, kb: null, setor: s, sisa: null };
        tahu = ada; ks = ada ? Math.max(0, -S.kb) : 0;
      } else tahu = false;
      kb = Math.max(0, -P.kb);
      out.push({ m, spt: S, penelaah: P, kompDari: dari });
    }
    return out;
  }

  /* Satu baris ringkasan untuk beberapa masa. L = [{m, spt: angka | null, penelaah: angka}].
     Yang dijumlahkan hanya masa yang SPT-nya ada, di kedua sisi, supaya Penelaah - SPT selalu sama dengan Koreksi;
     masa lain yang punya pajak disebut di `belum`. Tanpa SPT sama sekali, Penelaah dijumlahkan semua. */
  function jumlah(L) {
    const A = L.filter(x => !kosong(x.spt)), belum = L.filter(x => kosong(x.spt) && Math.abs(+x.penelaah || 0) >= .5).map(x => x.m);
    return { spt: A.length ? jml(A, x => x.spt) : null, penelaah: jml(A.length ? A : L, x => x.penelaah), koreksi: A.length ? jml(A, x => x.penelaah - x.spt) : null, belum };
  }

  /* hasil satu pajak dari beberapa barisnya */
  function hasil(baris, batas) {
    if (baris.some(b => b.koreksi != null && Math.abs(b.koreksi) > batas)) return 'koreksi';
    if (baris.some(b => (b.belum || []).length || (b.koreksi == null && Math.abs(+b.penelaah || 0) >= .5))) return 'belum';
    return baris.some(b => Math.abs(+b.penelaah || 0) >= .5 || Math.abs(+b.spt || 0) >= .5) ? 'sama' : 'nihil';
  }

  /* Ekualisasi peredaran usaha dengan DPP PPN. dok = [{omzet, dpp, ...}] per transaksi.
     omzet + luar - tanpa + beda selalu sama dengan jumlah dpp. */
  function ekualisasi(dok, dppPenelaah, dppSpt) {
    const nol = v => Math.abs(+v || 0) < .5, D = dok.filter(d => Math.abs((+d.dpp || 0) - (+d.omzet || 0)) >= 1);
    const luar = D.filter(d => nol(d.omzet)), tanpa = D.filter(d => !nol(d.omzet) && nol(d.dpp)), beda = D.filter(d => !nol(d.omzet) && !nol(d.dpp));
    const omzet = jml(dok, d => d.omzet), v = { luar: jml(luar, d => d.dpp), tanpa: jml(tanpa, d => d.omzet), beda: jml(beda, d => d.dpp - d.omzet) };
    const lain = dppPenelaah - (omzet + v.luar - v.tanpa + v.beda);
    return { omzet, luar, tanpa, beda, nilai: { ...v, lain: Math.abs(lain) < 1 ? 0 : lain }, penelaah: dppPenelaah, spt: kosong(dppSpt) ? null : dppSpt, koreksi: koreksi(dppSpt, dppPenelaah) };
  }

  root.Kkp = Object.freeze({ koreksi, ppn, jumlah, hasil, ekualisasi });
  if (typeof module !== 'undefined') module.exports = root.Kkp;
})(typeof window !== 'undefined' ? window : globalThis);
