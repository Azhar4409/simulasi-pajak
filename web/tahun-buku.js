/* Tahun buku: satu perusahaan bisa punya beberapa tahun dalam satu buku.
   - Tahun pertama memakai kolom buku seperti biasa.
   - Data yang hanya berlaku setahun (SPT, rekonsiliasi, stok opname, ...) untuk tahun berikutnya disimpan di book.tahunBuku[tahun].
   - Saldo awal tahun berikutnya TIDAK disimpan: selalu dihitung dari saldo akhir tahun sebelumnya, jadi tidak bisa dobel atau basi. */
(root => {
  'use strict';
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const KOSONG = { opname: null, spt: [], sptAlur: {}, tutup: {}, rekon: {}, fiskal: {}, cocok: {}, eqNote: {}, kursAkhir: {}, uploads: [], glImp: [], ulang: [] };
  const KHUSUS = Object.keys(KOSONG);
  const SALDO = ['sa', 'saInv', 'saRinci', 'saKlien', 'aset'];
  const SETUP_SALDO = ['saTgl', 'saLR', 'saPajak', 'saSpt', 'saKunci'];
  const SETUP_TAHUN = ['pph25', 'skema'];
  const TAHUN_BAWAAN = 2026;
  const MUNDUR = 5;
  const info = new WeakMap();
  const salin = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const kosong = v => v === undefined || v === null || v === '' || v === 0 || (typeof v === 'object' && !Object.values(v).some(x => !kosong(x)));

  /* tahun buku pertama: tahun sesudah tanggal saldo awal, atau tahun itu sendiri bila mulai di tengah tahun */
  function awal(book) {
    const t = String(((book || {}).setup || {}).saTgl || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return TAHUN_BAWAAN;
    return +t.slice(0, 4) + (t.endsWith('-12-31') ? 1 : 0);
  }
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const pendek = t => `${+t.slice(8)} ${BLN[+t.slice(5, 7) - 1]}`;
  /* keadaan tanggal untuk satu perusahaan. Data contoh dikunci supaya status jatuh temponya bisa dicoba. */
  function tanggal({ contoh, pertama = TAHUN_BAWAAN, pilih, sekarang = new Date() }) {
    const hari = contoh ? '2026-12-14' : iso(sekarang);
    const kini = +hari.slice(0, 4), mulai = contoh ? 2026 : Math.min(pertama, kini);
    const Y = contoh ? 2026 : Math.min(kini, Math.max(mulai, +pilih || kini));
    const POS = Y < kini ? `${Y}-12-31` : hari;
    return {
      Y, POS, hari, lalu: Y - 1, depan: Y + 1, pertama: mulai, contoh: !!contoh, bulan: +POS.slice(5, 7),
      posTxt: `${pendek(POS)} ${Y}`, posPendek: pendek(POS), sebut: contoh ? 'tanggal simulasi' : Y < kini ? 'akhir tahun buku' : 'hari ini',
      keHari: Math.round((Date.parse(POS) - Date.parse(`${Y}-01-01`)) / 864e5) + 1,
      pilihan: Array.from({ length: kini - mulai + 1 }, (_, i) => kini - i),
      /* tahun sebelum pembukuan dimulai yang masih bisa dibuka, sampai lima tahun ke belakang */
      sebelum: Array.from({ length: Math.max(0, mulai - (kini - MUNDUR)) }, (_, i) => mulai - 1 - i)
    };
  }

  const berlaku = (book, y, kunci) => {
    let v = book.setup[kunci];
    for (let t = awal(book) + 1; t <= y; t++) {
      const s = ((book.tahunBuku || {})[t] || {}).setup || {};
      if (s[kunci] !== undefined) v = s[kunci];
    }
    return v;
  };

  /* buku tersimpan -> tampilan tahun y. tutup(book, y) memberi saldo akhir tahun y. */
  function sajikan(book, y, tutup) {
    if (!book || book.pid === 'contoh' || y <= awal(book)) return book;
    const akhir = tutup(book, y - 1), th = (book.tahunBuku || {})[y] || {};
    const dasar = { setup: {}, awal: new Map() };
    const S = { ...book, setup: { ...book.setup }, barang: salin(book.barang || []) };
    [...KHUSUS, ...SALDO].forEach(k => { dasar[k] = book[k]; });
    KHUSUS.forEach(k => { S[k] = salin(th[k] === undefined ? KOSONG[k] : th[k]); });
    S.sa = akhir.sa; S.saInv = akhir.saInv; S.saRinci = []; S.saKlien = akhir.saKlien || {}; S.aset = akhir.aset;
    S.barang.forEach(b => {
      const a = akhir.barang[b.n] || { awal: 0 };
      dasar.awal.set(b, b.awal);
      b.awal = a.awal;
      if (a.hb !== undefined) b.hbA = a.hb;
      if (a.lapis) b.lapis = a.lapis;
    });
    [...SETUP_SALDO, ...SETUP_TAHUN].forEach(k => { dasar.setup[k] = book.setup[k]; delete S.setup[k]; });
    dasar.turun = {};
    SETUP_TAHUN.forEach(k => {
      dasar.turun[k] = berlaku(book, y - 1, k);
      const v = berlaku(book, y, k);
      if (v !== undefined) S.setup[k] = v;
    });
    Object.assign(S.setup, {
      saTgl: `${y - 1}-12-31`, saPajak: { ppnLb: akhir.ppnLb, rugi: akhir.rugi },
      saKunci: { jab: 'otomatis', oleh: `saldo akhir ${y - 1}`, t: `31 Des ${y - 1}` }
    });
    if (th.setup && th.setup.saSpt) S.setup.saSpt = salin(th.setup.saSpt);
    info.set(S, { y, dasar, akhir });
    return S;
  }

  /* tampilan -> bentuk tersimpan. Kebalikan persis dari sajikan() bila tidak ada yang diubah. */
  function bakukan(S) {
    const i = info.get(S);
    if (!i) return S;
    const { y, dasar } = i, book = { ...S, setup: { ...S.setup } }, th = {};
    KHUSUS.forEach(k => { if (!kosong(S[k])) th[k] = S[k]; });
    const setup = {};
    if (!kosong(S.setup.saSpt)) setup.saSpt = S.setup.saSpt;
    SETUP_TAHUN.forEach(k => { if ((S.setup[k] || '') !== (dasar.turun[k] || '')) setup[k] = S.setup[k] === undefined ? '' : S.setup[k]; });
    if (Object.keys(setup).length) th.setup = setup;
    [...KHUSUS, ...SALDO].forEach(k => { if (dasar[k] === undefined) delete book[k]; else book[k] = dasar[k]; });
    [...SETUP_SALDO, ...SETUP_TAHUN].forEach(k => { if (dasar.setup[k] === undefined) delete book.setup[k]; else book.setup[k] = dasar.setup[k]; });
    book.barang = S.barang.map(b => {
      const { hbA, lapis, ...x } = b;
      if (dasar.awal.has(b)) { if (dasar.awal.get(b) === undefined) delete x.awal; else x.awal = dasar.awal.get(b); } else x.awal = 0;
      return x;
    });
    const semua = { ...(S.tahunBuku || {}) };
    if (Object.keys(th).length) semua[y] = th; else delete semua[y];
    if (Object.keys(semua).length) book.tahunBuku = semua; else delete book.tahunBuku;
    return book;
  }

  /* sudah ada saldo awal: angkanya milik tanggal saldo awal yang sekarang, jadi tidak boleh ikut mundur diam-diam */
  const adaSaldoAwal = book => [...SALDO, 'saKunci'].some(k => !kosong(k === 'saKunci' ? book.setup[k] : book[k])) ||
    !kosong(book.setup.saLR) || !kosong(book.setup.saPajak) || (book.barang || []).some(b => +b.awal);

  /* Memajukan mulai pembukuan ke tanggal saldo awal yang lebih lama. Data setahun milik tahun pertama yang lama
     dipindah ke tahunBuku[tahun itu], supaya tidak terbaca sebagai data tahun yang baru dibuka. Mengubah `book` langsung. */
  function mundur(book, saTgl) {
    const lama = awal(book);
    if (awal({ setup: { saTgl } }) < lama) {
      const th = {}, setup = {};
      KHUSUS.forEach(k => { if (!kosong(book[k])) th[k] = book[k]; if (book[k] !== undefined) book[k] = salin(KOSONG[k]); });
      ['saSpt', 'pph25'].forEach(k => { if (!kosong(book.setup[k])) { setup[k] = book.setup[k]; delete book.setup[k]; } });
      if (Object.keys(setup).length) th.setup = setup;
      if (Object.keys(th).length) book.tahunBuku = { ...(book.tahunBuku || {}), [lama]: th };
    }
    book.setup.saTgl = saTgl;
    return book;
  }

  /* laba rugi tahun lalu untuk kolom pembanding; perusahaan tanpa data tahun lalu bernilai 0 */
  const CONTOH_LALU = { pj: 1984500000, hpp: 1658200000, beban: 268400000, lain: 1520000, laba: 59420000 };
  const NOL = { pj: 0, hpp: 0, beban: 0, lain: 0, laba: 0 };
  const pembanding = S => (info.get(S) ? info.get(S).akhir.LR : (S || {}).pid === 'contoh' ? CONTOH_LALU : NOL);

  /* stok opname setahun, urut tanggal. Bentuk sekarang {1: {tgl, qty, wip}, 2: ...}; bentuk lama satu {tgl, qty, wip} untuk setahun */
  const daftarOpname = S => {
    const o = (S || {}).opname;
    if (!o || typeof o !== 'object') return [];
    return (typeof o.tgl === 'string' ? [o] : Object.values(o)).filter(x => x && x.tgl && x.qty).sort((a, b) => (a.tgl < b.tgl ? -1 : a.tgl > b.tgl ? 1 : 0));
  };

  root.TahunBuku = Object.freeze({ awal, daftarOpname, tanggal, adaSaldoAwal, mundur, sajikan, bakukan, pembanding, turunan: S => info.has(S), info: S => info.get(S), KHUSUS, SETUP_TAHUN });
})(typeof window === 'undefined' ? globalThis : window);
