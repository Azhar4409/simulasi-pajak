/* Piutang dan utang per nama lawan, dari baris jurnal buku besar. Layarnya di tools/addon-umur.js.
   Jumlah semua nama selalu sama dengan saldo buku besar, karena sumbernya baris yang sama. */
((root, make) => { if (typeof module === 'object' && module.exports) module.exports = make(); else root.PerNama = make(); })(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const rapi = v => String(v ?? '').replace(/\s+/g, ' ').trim();
  const nama = v => { const s = rapi(v); return /[a-z0-9]/i.test(s) ? s : ''; };
  /* PT, CV, UD dan tanda baca tidak membedakan nama */
  const inti = s => rapi(s).toLowerCase().replace(/[.,]/g, ' ').replace(/\b(pt|cv|ud|tbk|toko|bapak|bpk|bp|ibu|sdr)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const mirip = (a, b) => { const p = inti(a), q = inti(b); if (!p || !q) return false; const [x, y] = p.length <= q.length ? [p, q] : [q, p]; return x === y || (x.length >= 4 && y.startsWith(x + ' ')); };

  /* J: baris jurnal {tgl, vch, ket, src, a, d, k}. o: {akun: Set, sisi: 1 piutang | -1 utang, awal: [{mitra, no, tgl, v}] rincian saldo awal} */
  function susun(J, o) {
    const P = new Map();
    const catat = (n, b) => { const key = n.toLowerCase(), q = P.get(key) || { key, nama: n, tambah: 0, kurang: 0, sisa: 0, baris: [] }; const v = o.sisi * (b.d - b.k); if (v > 0) q.tambah += v; else q.kurang -= v; q.sisa += v; q.baris.push({ tgl: b.tgl, vch: b.vch, ket: b.ket, v }); P.set(key, q); };
    let rinci = (o.awal || []).filter(x => +x.v);
    J.forEach(j => {
      if (!o.akun.has(j.a)) return;
      if (j.vch === 'SA' && rinci.length) {
        let sisa = o.sisi * (j.d - j.k);
        rinci.forEach(x => { sisa -= +x.v; catat(nama(x.mitra), { tgl: j.tgl, vch: 'SA', ket: 'Saldo awal' + (x.no ? ' ' + x.no : ''), d: o.sisi > 0 ? +x.v : 0, k: o.sisi > 0 ? 0 : +x.v }); });
        rinci = []; if (Math.abs(sisa) >= 0.5) catat('', { tgl: j.tgl, vch: 'SA', ket: 'Saldo awal tanpa rincian', d: Math.max(0, o.sisi * sisa), k: Math.max(0, -o.sisi * sisa) }); return;
      }
      catat(nama(j.src && typeof j.src === 'object' ? j.src.mitra : ''), j);
    });
    const semua = [...P.values()], L = semua.filter(q => Math.abs(q.sisa) >= 0.5).sort((p, q) => (!p.key) - (!q.key) || Math.abs(q.sisa) - Math.abs(p.sisa));
    L.forEach(q => { if (!q.key) return; const m = L.filter(z => z !== q && z.key && mirip(z.nama, q.nama)).map(z => z.nama); if (m.length) q.mirip = m; });
    return { semua, daftar: L, lunas: semua.length - L.length, total: L.reduce((s, q) => s + q.sisa, 0), minus: L.filter(q => q.key && q.sisa < 0), tanpa: L.find(q => !q.key) || null };
  }
  return Object.freeze({ susun, mirip });
});
