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

  /* PPh 21 per orang: hitungan buku disandingkan dengan lampiran SPT.
     buku = [{n, id, ptkp, st, b, p, t}], spt = [{n, id, st, b, p}]; satu orang boleh muncul berkali-kali, dijumlahkan dulu.
     Dicocokkan lewat NIK/NPWP, lalu lewat nama bila orang bernama itu hanya satu di tiap sisi. */
  function pegawai(buku, spt) {
    const nama = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const nomor = s => { const d = /[*x]/i.test(String(s || '')) ? '' : String(s || '').replace(/\D/g, ''); return d.length >= 15 ? d.replace(/^0(?=\d{15}$)/, '') : ''; };
    const satu = L => {
      const M = new Map();
      L.forEach(x => {
        const id = nomor(x.id), k = (id || nama(x.n)) + '|' + (x.st === 'Bukan pegawai' ? 1 : 0), o = M.get(k);
        if (!o) M.set(k, { ...x, kunci: id, nm: nama(x.n), b: +x.b || 0, p: +x.p || 0 });
        else { o.b += +x.b || 0; o.p += +x.p || 0; if (x.t !== o.t) o.t = null; }
      });
      return [...M.values()];
    };
    const B = satu(buku || []), T = satu(spt || []), pakai = new Set();
    const ambil = f => { const C = T.filter(s => !pakai.has(s) && f(s)); return C.length === 1 ? C[0] : null; };
    const pasang = new Map();
    B.forEach(o => { const s = o.kunci && ambil(z => z.kunci === o.kunci); if (s) { pakai.add(s); pasang.set(o, s); } });
    B.forEach(o => {
      if (pasang.has(o) || !o.nm || B.filter(z => !pasang.has(z) && z.nm === o.nm).length !== 1) return;
      const s = ambil(z => z.nm === o.nm); if (s) { pakai.add(s); pasang.set(o, s); }
    });
    const isi = x => (x ? { b: x.b, p: x.p } : null);
    return [...B.map(o => ({ n: o.n, id: o.id || '', ptkp: o.ptkp || '', st: o.st, t: o.t == null ? null : o.t, th: !!o.th, buku: isi(o), spt: isi(pasang.get(o)) })),
      ...T.filter(s => !pakai.has(s)).map(s => ({ n: s.n, id: s.id || '', ptkp: '', st: s.st, t: null, th: false, buku: null, spt: isi(s) }))];
  }

  /* PPh Badan setahun. spt = null atau {r: isian Induk {'9': [jawaban, jumlah]}, nilai: {pkp, pph}, l1: baris 4800 Lampiran 1 [komersial, bukan objek, final, objek, positif, negatif, kode, fiskal]}
     P = {laba, pos, neg, fiskal, komp, pkp, pph, dipotong, pph25, kb}. SPT yang dicatat ringkas hanya punya penghasilan kena pajak dan PPh terutang. */
  function badan(spt, P) {
    const v = x => (kosong(x) ? null : +x), S = spt || {}, r = S.r || {}, n = S.nilai || {}, l = S.l1 || [];
    const g = k => v((r[k] || [])[1]), nol = k => (spt && S.r ? g(k) || 0 : null), ribuan = x => (x == null ? null : Math.floor(Math.max(0, x) / 1000) * 1000);
    const pph = g('12') ?? v(n.pph), neto = g('4') ?? v(l[7]), kurangi = l.length ? (v(l[1]) || 0) + (v(l[2]) || 0) + (v(l[5]) || 0) : null;
    const fas = (g('5') || 0) + (g('6') || 0), stp = g('15') || 0, potong = g('16') || 0;
    const kb = g('17a') ?? (S.r && pph != null ? pph - nol('13') - nol('14') - stp - potong : null);
    return [
      { k: 'laba', spt: v(l[0]), penelaah: P.laba }, { k: 'pos', spt: l.length ? v(l[4]) || 0 : null, penelaah: P.pos }, { k: 'neg', spt: kurangi, penelaah: P.neg },
      { k: 'fiskal', spt: neto, penelaah: P.fiskal }, ...(fas ? [{ k: 'fas', spt: fas, penelaah: 0 }] : []),
      { k: 'komp', spt: nol('8'), penelaah: P.komp }, { k: 'pkp', spt: ribuan(g('9') ?? v(n.pkp)), penelaah: P.pkp }, { k: 'pph', spt: pph, penelaah: P.pph },
      ...(potong ? [{ k: 'potong', spt: potong, penelaah: 0 }] : []), { k: 'dipotong', spt: nol('13'), penelaah: P.dipotong }, { k: 'pph25', spt: nol('14'), penelaah: P.pph25 },
      ...(stp ? [{ k: 'stp', spt: stp, penelaah: 0 }] : []), { k: 'kb', spt: kb, penelaah: P.kb }
    ].map(b => ({ ...b, koreksi: koreksi(b.spt, b.penelaah) }));
  }

  /* ---------- laporan untuk klien: kalimatnya saja ---------- */
  /* p = baris pajak, d = baris DPP/bruto, belum = nama masa yang SPT-nya belum ada */
  function hasilKlien(p, d, batas, belum) {
    if (p.spt == null) return 'SPT belum ada';
    const beda = b => b && b.koreksi != null && Math.abs(b.koreksi) > batas;
    return (beda(p) ? 'Ada koreksi' : beda(d) ? 'Pajak sama, dasar pengenaannya berbeda' : 'Sesuai') + (belum ? '. SPT ' + belum + ' belum ada' : '');
  }
  /* [3,4,5,8] jadi [[3,5],[8,8]]; dua bulan berurutan tetap ditulis satu-satu */
  function rentang(L) {
    const O = [];
    [...new Set(L)].sort((a, b) => a - b).forEach(m => { const z = O[O.length - 1]; if (z && z[1] === m - 1) z[1] = m; else O.push([m, m]); });
    return O.flatMap(([a, b]) => (b - a === 1 ? [[a, a], [b, b]] : [[a, b]]));
  }
  /* yang perlu dilakukan klien untuk satu baris Monitoring; kosong = tidak ada */
  function tugasKlien(r) {
    const setor = r.jalur === 'setor';
    if (r.st === 'hitung') return 'Kirim data pegawai supaya pajaknya bisa dihitung';
    if (r.st === 'bukti') return 'Kirim bukti setornya (NTPN)';
    if (r.st === 'lewat' || r.st === 'segera') return setor ? (r.bayar ? 'Setor kekurangannya, lalu kirim bukti setornya (NTPN)' : 'Setor, lalu kirim bukti setornya (NTPN)') : 'Lapor di Coretax. Kalau sudah, kirim bukti lapornya (BPE)';
    return r.sanksi > 0 ? 'Sudah ' + (setor ? 'disetor' : 'dilapor') + (r.st === 'telat' ? ' terlambat' : '') + '. Sanksinya dibayar setelah ada STP' : '';
  }
  function simpulKlien(x) {
    const L = ['Kami membandingkan pembukuan dengan SPT untuk masa ' + x.masa + '.'];
    if (!x.ada && !x.koreksi) L.push('SPT-nya belum kami terima, jadi hasilnya belum bisa disimpulkan.');
    else if (!x.koreksi) L.push(x.sebagian ? 'Dari SPT yang sudah ada, tidak ada koreksi.' : 'Tidak ada koreksi. Angka SPT sesuai dengan pembukuan.');
    else L.push('Ada ' + x.koreksi + ' koreksi: ' + [[x.putus, 'masih kami periksa'], [x.buka, 'sedang diperbaiki'], [x.jelas, 'sudah dijelaskan dan tidak perlu dikoreksi'], [x.selesai, 'sudah selesai']].filter(a => a[0]).map(a => a.join(' ')).join(', ') + '.');
    if (x.belum.length) L.push('Yang belum dilapor atau belum kami terima: ' + x.belum.join('; ') + '.');
    if (x.lewat) L.push('Ada ' + x.lewat + ' kewajiban setor atau lapor yang sudah lewat batas waktu.');
    if (x.sanksi) L.push('Perkiraan sanksi seluruhnya Rp' + x.sanksi + '.');
    return [L.join(' ')];
  }

  root.Kkp = Object.freeze({ rentang, hasilKlien, tugasKlien, simpulKlien, koreksi, ppn, jumlah, hasil, ekualisasi, pegawai, badan });
  if (typeof module !== 'undefined') module.exports = root.Kkp;
})(typeof window !== 'undefined' ? window : globalThis);
