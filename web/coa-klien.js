/* Daftar akun (COA) klien: membaca baris Excel/CSV menjadi [{kode, nama, induk}]. Tanpa layar dan tanpa penyimpanan. */
(root => {
  'use strict';
  const teks = v => String(v ?? '').replace(/\s+/g, ' ').trim();
  const KODE = /^[A-Za-z]{0,3}\d[\w.\-/]*$/;
  const JUDUL = {
    kode: /^(kode|code|no\.?|nomor)$|(kode|no\.?|nomor)\s*(akun|perkiraan|rekening|coa|gl)|account\s*(no|code|number)|^coa$/,
    nama: /^(nama|name|perkiraan|deskripsi|description|uraian|keterangan)$|nama\s*(akun|perkiraan|rekening|coa)|account\s*name|(akun|account)\s*description/,
    tipe: /^(tipe|type|jenis|level|status|header|h\/d)$|(tipe|jenis|type)\s*(akun|perkiraan|account)|(account|akun)\s*type|header\s*\/\s*detail/
  };
  const INDUK = /^(h|header|induk|akun induk|parent|group|grup|kelompok|judul|total)$/i;
  const GABUNG = /^([A-Za-z]{0,3}\d[\w.\-/]*)\s+[-–]?\s*(\D.*)$/;

  function kolom(rows) {
    for (let r = 0; r < Math.min(rows.length, 20); r++) {
      const h = rows[r].map(c => teks(c).toLowerCase()), ix = {};
      for (const k of ['kode', 'nama', 'tipe']) {
        const i = h.findIndex((c, j) => JUDUL[k].test(c) && !Object.values(ix).includes(j));
        if (i >= 0) ix[k] = i;
      }
      if (ix.kode !== undefined && ix.nama !== undefined) return { mulai: r + 1, ix };
    }
    /* tanpa judul: dua kolom bersebelahan, kode lalu nama */
    const isi = rows.filter(r => r.some(c => teks(c)));
    const lebar = Math.max(0, ...isi.map(r => r.length));
    for (let i = 0; i + 1 < lebar; i++) {
      const cocok = isi.filter(r => KODE.test(teks(r[i])) && /[A-Za-z]{2}/.test(teks(r[i + 1]))).length;
      if (cocok >= 2 && cocok >= isi.length * 0.6) return { mulai: 0, ix: { kode: i, nama: i + 1 } };
    }
    return null;
  }

  /* hasil: { akun, dobel: [kode yang namanya berbeda], lewat: jumlah baris tanpa kode/nama } */
  function baca(rows) {
    const data = (rows || []).map(r => Array.from(r || []));
    const k = kolom(data), peta = new Map(), dobel = new Set();
    let lewat = 0;
    const tambah = (kode, nama, tipe) => {
      const ada = peta.get(kode);
      if (ada) { if (ada.nama.toLowerCase() !== nama.toLowerCase()) dobel.add(kode); return; }
      peta.set(kode, { kode, nama, induk: INDUK.test(tipe) });
    };
    if (k) {
      for (const r of data.slice(k.mulai)) {
        const kode = teks(r[k.ix.kode]), nama = teks(r[k.ix.nama]);
        if (!kode && !nama) continue;
        if (!KODE.test(kode) || !nama) { lewat++; continue; }
        tambah(kode, nama, k.ix.tipe === undefined ? '' : teks(r[k.ix.tipe]));
      }
    } else { /* kode dan nama menyatu dalam satu sel: "110-01 Kas Besar" */
      for (const r of data) {
        const isi = r.map(teks).filter(Boolean), m = isi.length ? GABUNG.exec(isi[0]) : null;
        if (m) tambah(m[1], teks(m[2]), ''); else if (isi.length) lewat++;
      }
    }
    const akun = [...peta.values()];
    /* akun yang kodenya menjadi awalan akun lain (1-10 dan 1-10.01) biasanya hanya judul kelompok */
    const awalan = new Set();
    for (const { kode } of akun) for (let i = 1; i < kode.length; i++) if (/[.\-/]/.test(kode[i])) awalan.add(kode.slice(0, i));
    akun.forEach(a => { if (awalan.has(a.kode)) a.induk = true; });
    return { akun, dobel: [...dobel], lewat };
  }

  root.CoaKlien = Object.freeze({ baca });
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CoaKlien;
})(typeof window === 'undefined' ? globalThis : window);
