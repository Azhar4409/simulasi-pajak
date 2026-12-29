/* Laporan ke PDF tanpa pustaka luar, supaya angka klien tidak keluar dari browser. Layarnya di tools/addon-unduh.js.
   Satu laporan: {usaha, judul, periode, lebar, kolom:[{t, r, p}], baris:[{g, i, s:[..]}], ttd:{jabatan, nama}}
   r: kolom angka, p: lebar pas isi (tanggal, kode). sambung: diteruskan di halaman yang sama, bab: judul bagian, teks: paragraf sebelum tabel (kolom boleh tidak ada). g: hd judul kelompok, sub subjumlah, tot jumlah, ket catatan. i: menjorok. */
((root, make) => { if (typeof module === 'object' && module.exports) module.exports = make(); else root.LaporanPdf = make(); })(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  /* lebar huruf Helvetica dan Helvetica-Bold, karakter 32 sampai 126, per seribu ukuran huruf */
  const W = ['278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584',
    '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'].map(s => s.split(' ').map(Number));
  const GANTI = { '–': '-', '—': '-', '−': '-', '‘': "'", '’': "'", '“': '"', '”': '"', '…': '...', '•': '-', '→': '->', '\u00a0': ' ' };
  /* huruf di luar Latin-1 tidak ada di huruf bawaan PDF */
  const bersih = s => [...String(s ?? '').replace(/\s+/g, ' ')].map(c => GANTI[c] ?? (c.charCodeAt(0) < 256 && c >= ' ' ? c : c.normalize('NFKD').replace(/[^\x20-\x7e]/g, '') || '?')).join('');
  const lebarTeks = (s, z, b) => { let n = 0; for (const c of s) n += W[b ? 1 : 0][c.charCodeAt(0) - 32] ?? 556; return n * z / 1000; };
  const angka = v => { const n = Math.round(v), t = String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, '.'); return n < 0 ? '(' + t + ')' : t; };
  const teks = v => typeof v === 'number' ? angka(v) : bersih(v).trim();
  function potong(s, lebar, z, b) {
    const L = []; let k = ''; lebar += 0.01; /* lebar kolom sering persis sama dengan katanya */
    for (let w of s.split(' ')) {
      if (k && lebarTeks(k + ' ' + w, z, b) <= lebar) { k += ' ' + w; continue; }
      if (k) L.push(k);
      while (lebarTeks(w, z, b) > lebar && w.length > 1) { let n = w.length - 1; while (n > 1 && lebarTeks(w.slice(0, n), z, b) > lebar) n--; L.push(w.slice(0, n)); w = w.slice(n); }
      k = w;
    }
    if (k || !L.length) L.push(k);
    return L;
  }
  const PAD = 4, TEPI = 42;
  const tebal = g => g === 'hd' || g === 'sub' || g === 'tot';
  /* kolom angka dan kode selebar isinya; sisanya untuk kolom teks. Huruf dikecilkan bila kolom teks terlalu sempit. */
  function ukur(R, ruang) {
    for (let z = 9; ; z -= .5) {
      const alami = R.kolom.map((k, c) => { let m = Math.max(...(R.kolom.length < 4 ? [bersih(k.t)] : bersih(k.t).split(' ')).map(w => lebarTeks(w, z, 1))); for (const b of R.baris) if (b.g !== 'hd' && b.g !== 'ket') m = Math.max(m, lebarTeks(teks(b.s[c]), z, tebal(b.g)) + (c === 0 && b.i ? 10 : 0)); return m + 2 * PAD; });
      const pas = R.kolom.map(k => k.r || k.p), bebas = alami.filter((_, c) => !pas[c]), sisa = ruang - alami.reduce((s, a, c) => s + (pas[c] ? a : 0), 0), jml = bebas.reduce((s, a) => s + a, 0);
      /* kolom teks paling sempit selebar kata terpanjangnya, supaya kata tidak terpotong di tengah */
      const kata = R.kolom.map((k, c) => (pas[c] ? 0 : Math.min(100, 2 * PAD + Math.max(...bersih(k.t).split(' ').map(w => lebarTeks(w, z, 1)), ...R.baris.filter(b => b.g !== 'hd' && b.g !== 'ket').flatMap(b => teks(b.s[c]).split(' ').map(w => lebarTeks(w, z, tebal(b.g))))) + (c === 0 ? 10 : 0)))), muat = kata.reduce((s, a) => s + a, 0) <= sisa;
      if (z > 5.5 && (sisa < Math.min(jml, 90 * bebas.length) || !muat)) continue;
      if (muat && jml > sisa) {
        const rata = Math.min(60, sisa / bebas.length), D = kata.map((a, c) => (pas[c] ? 0 : Math.max(a, Math.min(rata, alami[c])))), pakai = D.reduce((s, a) => s + a, 0) <= sisa ? D : kata, luang = sisa - pakai.reduce((s, a) => s + a, 0), butuh = alami.reduce((s, a, c) => s + (pas[c] ? 0 : Math.max(0, a - pakai[c])), 0) || 1;
        return { z, lebar: alami.map((a, c) => (pas[c] ? a : pakai[c] + Math.max(0, a - pakai[c]) / butuh * luang)) };
      }
      if (!muat && sisa > 0) {
        /* ruang tetap kurang: kolom dengan kata terpanjang yang dipersempit lebih dulu */
        const U = kata.filter((_, c) => !pas[c]).sort((a, b) => a - b); let ruas = sisa, batas = 0;
        U.some((a, i) => { batas = ruas / (U.length - i); if (a > batas) return true; ruas -= a; return false; });
        return { z, lebar: alami.map((a, c) => (pas[c] ? a : Math.min(kata[c], batas))) };
      }
      const dasar = Math.min(60, sisa / Math.max(1, bebas.length));
      const lebih = bebas.reduce((s, a) => s + Math.max(0, a - dasar), 0) || 1;
      const lebar = alami.map((a, c) => pas[c] ? a : jml <= sisa ? a + (sisa - jml) / bebas.length : dasar + Math.max(0, a - dasar) / lebih * (sisa - dasar * bebas.length));
      return { z, lebar };
    }
  }

  function buat(daftar) {
    const hal = []; let h, y;
    const esc = s => s.replace(/[\\()]/g, '\\$&');
    for (const R of daftar) {
      const [PW, PH] = R.lebar ? [842, 595] : [595, 842], ruang = PW - 2 * TEPI, { z, lebar } = R.kolom ? ukur(R, ruang) : { z: 9, lebar: [] }, tg = z * 1.3;
      const x0 = lebar.map((_, c) => TEPI + lebar.slice(0, c).reduce((s, a) => s + a, 0)), nama = bersih(R.usaha), judul = bersih(R.judul);
      const tulis = (s, x, yy, u, b) => { if (s) h.isi.push(`BT /F${b ? 2 : 1} ${u} Tf ${x.toFixed(2)} ${yy.toFixed(2)} Td (${esc(s)}) Tj ET`); };
      const garis = (yy, t) => h.isi.push(`${t} w ${TEPI} ${yy.toFixed(2)} m ${PW - TEPI} ${yy.toFixed(2)} l S`);
      const tengah = (s, u, b) => potong(bersih(s), ruang, u, b).forEach(t => { tulis(t, (PW - lebarTeks(t, u, b)) / 2, y, u, b); y -= u * 1.35; });
      /* tinggi baris = sel yang paling banyak lipatannya */
      const sel = (b, c, tb) => { const k = R.kolom[c] || {}, t = teks(b.s[c]), dalam = c === 0 && b.i ? 10 : 0; return k.r ? [t] : potong(t, lebar[c] - 2 * PAD - dalam, z, tb); };
      const kepala = () => {
        const S = R.kolom.map((k, c) => potong(bersih(k.t), lebar[c] - 2 * PAD, z, 1)), n = Math.max(...S.map(s => s.length));
        h.isi.push(`0.92 0.94 0.97 rg ${TEPI} ${(y - n * tg - 5).toFixed(2)} ${ruang} ${(n * tg + 5).toFixed(2)} re f 0 g`);
        S.forEach((s, c) => s.forEach((t, i) => tulis(t, R.kolom[c].r ? x0[c] + lebar[c] - PAD - lebarTeks(t, z, 1) : x0[c] + PAD, y - tg * (i + 1) + 1, z, 1)));
        y -= n * tg + 5; garis(y, .8); y -= 2;
      };
      const baru = pertama => {
        h = { PW, PH, isi: [] }; hal.push(h); y = PH - TEPI - 8;
        if (pertama) { tengah(R.usaha, 13, 1); tengah(R.judul, 11.5, 1); tengah(R.periode, 9.5, 0); y -= 8; }
        else { const t = nama + ' - ' + judul + ' (lanjutan)'; tulis(potong(t, ruang, 8.5, 0)[0], TEPI, y, 8.5, 0); y -= 12; }
      };
      const BAWAH = TEPI + 14;
      if (!R.sambung || !h) baru(true); else y -= 12;
      /* bagian penutup pindah halaman bersama tanda tangannya */
      if (R.sambung && R.ttd && !R.kolom) { const t = 131 + (R.teks || []).reduce((n, s) => n + potong(teks(s), ruang, 9.5, 0).length * 13 + 3, 0); if (y - t < TEPI && t < PH - 2 * TEPI - 30) baru(false); }
      if (R.bab) { if (y - 60 < BAWAH) baru(false); tulis(potong(bersih(R.bab), ruang, 11, 1)[0], TEPI, y - 9, 11, 1); y -= 17; }
      (R.teks || []).forEach(s => { potong(teks(s), ruang, 9.5, 0).forEach(t => { if (y - 13 < BAWAH) baru(false); tulis(t, TEPI, y - 9, 9.5, 0); y -= 13; }); y -= 3; });
      if (R.kolom) kepala();
      (R.kolom ? R.baris : []).forEach((b, n) => {
        const tb = tebal(b.g), penuh = b.g === 'hd' || b.g === 'ket', S = penuh ? [potong(teks(b.s[0]), ruang - 2 * PAD, z, tb)] : R.kolom.map((_, c) => sel(b, c, tb));
        const t = Math.max(...S.map(s => s.length)) * tg + (b.g === 'hd' ? 6 : 2.5);
        /* judul kelompok tidak ditinggal sendirian di bawah halaman */
        if (y - t - (b.g === 'hd' ? 2 * tg : 0) < BAWAH) { baru(false); kepala(); }
        if ((b.g === 'sub' || b.g === 'tot') && n) garis(y, b.g === 'tot' ? .8 : .3);
        const atas = y - (b.g === 'hd' ? 3.5 : 0);
        S.forEach((s, c) => s.forEach((x, i) => tulis(x, !penuh && R.kolom[c].r ? x0[c] + lebar[c] - PAD - lebarTeks(x, z, tb) : x0[c] + PAD + (c === 0 && b.i ? 10 : 0), atas - tg * (i + 1) + 2, z, tb)));
        y -= t;
        if (b.g === 'tot') { garis(y, .8); garis(y - 1.8, .8); y -= 5; }
      });
      if (R.ttd) {
        if (y - 114 < TEPI) baru(false);
        const x = PW - TEPI - 200, w = 200, T = (s, d, b) => { const p = potong(bersih(s), w, 9.5, b)[0]; tulis(p, x + (w - lebarTeks(p, 9.5, b)) / 2, y - d, 9.5, b); };
        T('.........................., ..........................', 28, 0); T(R.ttd.usaha || R.usaha, 42, 1); T(R.ttd.nama || '(.......................................)', 100, 1); T(R.ttd.jabatan, 113, 0);
      }
    }
    hal.forEach((h, i) => { const t = `Halaman ${i + 1} dari ${hal.length}`; h.isi.push(`BT /F1 8 Tf ${(h.PW - TEPI - lebarTeks(t, 8, 0)).toFixed(2)} ${TEPI - 10} Td (${t}) Tj ET`); });
    /* susunan berkas PDF: katalog, daftar halaman, dua huruf, lalu tiap halaman dan isinya */
    const O = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${hal.length}/Kids[${hal.map((_, i) => 5 + 2 * i + ' 0 R').join(' ')}]>>`, ...['Helvetica', 'Helvetica-Bold'].map(f => `<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`)];
    hal.forEach((h, i) => { const s = h.isi.join('\n'); O.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${h.PW} ${h.PH}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${6 + 2 * i} 0 R>>`, `<</Length ${s.length}>>stream\n${s}\nendstream`); });
    const B = ['%PDF-1.4\n']; let n = B[0].length; const letak = [];
    O.forEach((o, i) => { const s = `${i + 1} 0 obj\n${o}\nendobj\n`; letak.push(n); n += s.length; B.push(s); });
    B.push(`xref\n0 ${O.length + 1}\n0000000000 65535 f \n${letak.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${O.length + 1}/Root 1 0 R>>\nstartxref\n${n}\n%%EOF\n`);
    const semua = B.join(''), out = new Uint8Array(semua.length);
    for (let i = 0; i < semua.length; i++) out[i] = semua.charCodeAt(i);
    return out;
  }
  return Object.freeze({ buat, angka });
});
