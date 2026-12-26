/* Daftar akun (COA) klien: membaca baris Excel/CSV menjadi [{kode, nama, induk, ragu}], mengenali rekening bank dan istilah Inggris.
   Tanpa layar dan tanpa penyimpanan. */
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

  /* judul kelompok: semua katanya istilah umum, misalnya "Current Assets" atau "Beban Operasional" */
  const POKOK = /^(aset|aktiva|harta|assets?|kewajiban|liabilitas|liabilit(y|ies)|utang|hutang|ekuitas|modal|equity|capital|pendapatan|penghasilan|revenues?|incomes?|sales|penjualan|beban|biaya|expenses?|costs?)$/;
  const SIFAT = /^(dan|and|&|of|total|lancar|tetap|tidak|non|bukan|current|fixed|lain|lainnya|others?|jangka|panjang|pendek|long|short|term|usaha|operasional|operating|operational|umum|administrasi|general|administrative|admin|bersih|net|pemilik|owners?|shareholders?|goods|sold|pokok)$/;
  const KASBANK = /^(kas|cash)\s*(dan|&|and|\/)\s*(setara kas|bank|(cash )?equivalents?)$/;
  function judulKelompok(nama) {
    const n = teks(nama).toLowerCase(), kata = n.split(/[\s\-/,()]+/).filter(Boolean);
    return KASBANK.test(n) || (kata.some(k => POKOK.test(k)) && kata.every(k => POKOK.test(k) || SIFAT.test(k)));
  }
  /* 1100 menaungi 1101, 1110, dst.: nol di belakang diganti angka lain, panjang kode sama */
  function turunan(kode, semua) {
    const d = kode.replace(/[.\-/]/g, ''), pokok = /^\d+$/.test(d) ? d.replace(/0+$/, '') : '';
    if (!pokok || pokok === d) return 0;
    return semua.filter(k => k !== d && k.length === d.length && k.startsWith(pokok)).length;
  }

  /* rekening bank: ada nama bank, dan bukan utang, biaya, atau bunga bank */
  const BANK = /\b(bank|bca|bri|bni|btn|bsi|bjb|mandiri|cimb|niaga|ocbc|nisp|danamon|maybank|uob|hsbc|dbs|citibank|bukopin|btpn|jenius|muamalat|panin|permata bank|sinarmas|commonwealth|standard chartered|bpd|bpr|seabank|jago|rekening|giro)\b/;
  const BUKAN = /\b(h?utang|loans?|pinjaman|kredit|credit|biaya|beban|by|adm\w*|bunga|interest|jasa giro|piutang|receivables?|expenses?|charges?|fees?|incomes?|pendapatan|cek|wesel|provisi|garansi|jaminan|deposito|uang muka)\b/;
  const rekeningBank = (kode, nama) => { const n = teks(nama).toLowerCase(); return BANK.test(n) && !BUKAN.test(n) && !/^[2-9]/.test(teks(kode)); };

  /* istilah Inggris yang umum di daftar akun, supaya saran berbahasa Indonesia tetap jalan */
  const KAMUS = [[/accumulated depreciation/, 'akumulasi penyusutan'], [/(accounts?|trade) receivables?/, 'piutang usaha'], [/(accounts?|trade) payables?/, 'utang usaha'], [/retained earnings?/, 'laba ditahan'],
    [/cost of (goods sold|sales)|\bcogs\b/, 'harga pokok penjualan'], [/petty cash|cash on hand|\bcash\b/, 'kas'], [/inventor(y|ies)/, 'persediaan'], [/bank (charges?|fees?|admin\w*)/, 'administrasi bank'],
    [/advances?( payments?)?|down payments?/, 'uang muka'], [/prepaid (tax|pph)/, 'uang muka pph'], [/vat in\b|input vat/, 'ppn masukan'], [/vat out\b|output vat/, 'utang ppn'], [/depreciation( expenses?)?/, 'beban penyusutan'],
    [/salar(y|ies)|wages?|payroll/, 'gaji'], [/\brent(al)?\b/, 'sewa'], [/electricity/, 'listrik'], [/telephone|phone/, 'telepon'], [/advertising|marketing/, 'promosi iklan'], [/freight|delivery|shipping/, 'pengiriman'],
    [/repairs?|maintenance/, 'pemeliharaan'], [/office suppl(y|ies)|stationer(y|ies)/, 'perlengkapan atk'], [/fuel|gasoline|parking/, 'bbm parkir'], [/interest expenses?/, 'beban bunga'], [/interest income/, 'pendapatan bunga'],
    [/professional fees?|consult(ing|ant) fees?/, 'jasa profesional'], [/vehicles?/, 'kendaraan'], [/equipments?|machiner(y|ies)/, 'peralatan'], [/buildings?/, 'bangunan'], [/\bland\b/, 'tanah'], [/purchases?/, 'pembelian'], [/sales|revenues?/, 'penjualan'],
    [/(paid[- ]up|share) capital/, 'modal disetor'], [/dividends?/, 'dividen'], [/bank loans?/, 'utang bank'], [/insurance/, 'asuransi'], [/donations?/, 'sumbangan'], [/\bexpenses?\b/, 'beban'], [/payables?/, 'utang'], [/receivables?/, 'piutang']];
  function indonesia(nama) {
    const asal = teks(nama);
    const hasil = KAMUS.reduce((s, [re, id]) => s.replace(re, id), asal.toLowerCase());
    return hasil === asal.toLowerCase() ? asal : hasil;
  }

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
    const angka = akun.map(a => a.kode.replace(/[.\-/]/g, ''));
    akun.forEach(a => {
      const anak = turunan(a.kode, angka);
      if (awalan.has(a.kode) || (anak && judulKelompok(a.nama))) a.induk = true;
      else if (anak >= 2 && !/\bpph\b.*\d/i.test(a.nama)) a.ragu = true; /* bisa jadi judul kelompok, bisa jadi akun biasa */
    });
    return { akun, dobel: [...dobel], lewat };
  }

  root.CoaKlien = Object.freeze({ baca, rekeningBank, indonesia });
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CoaKlien;
})(typeof window === 'undefined' ? globalThis : window);
