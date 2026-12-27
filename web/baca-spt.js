/* Membaca PDF SPT dan BPE dari Coretax menurut susunan formulir resmi (lampiran PER-11/PJ/2025 dan perubahannya, PER-12/PJ/2026).
   Masukan: potongan teks PDF [{p: halaman, x, y (turun), w, s}]. Tidak menyentuh layar dan tidak menyimpan apa pun.
   Angka yang tidak ditemukan dibiarkan kosong, bukan nol, dan tiap SPT diperiksa dengan rumus di formulirnya sendiri. */
(root => {
  'use strict';
  const BLN = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
  const rp = v => Math.round(v).toLocaleString('id-ID');
  const rapi = s => String(s || '').replace(/\s+/g, ' ').trim();

  /* 1.234.567 · 1.234.567,00 · 1,234,567.00 · (1.000) · -1.000 · Rp 1.000. Selain itu null */
  function angka(s) {
    let t = rapi(s).replace(/^Rp\.?\s*/i, '').replace(/\s/g, '');
    const min = /^\(.*\)$/.test(t) || /^-/.test(t);
    t = t.replace(/^\(|\)$/g, '').replace(/^-/, '').replace(/^Rp\.?/i, '');
    if (!/^\d[\d.,]*$/.test(t)) return null;
    const m = t.match(/^(.*)[.,](\d{1,2})$/), utuh = m ? m[1] : t;
    if (!/^\d+$/.test(utuh) && !/^\d{1,3}(?:[.,]\d{3})+$/.test(utuh)) return null;
    const v = +(utuh.replace(/[.,]/g, '') + (m ? `.${m[2]}` : ''));
    return min ? -v : v;
  }

  function tanggal(s) {
    const t = rapi(s).toLowerCase(), jadi = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '');
    let m = t.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m) return jadi(+m[1], +m[2], +m[3]);
    m = t.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
    if (m) return jadi(+m[3], +m[2], +m[1]);
    m = t.match(/(\d{1,2})[\s-]+([a-z]{3,})[\s-]+(\d{4})/);
    return m ? jadi(+m[3], bulan(m[2]), +m[1]) : '';
  }
  function bulan(s) {
    const t = String(s || '').toLowerCase().replace('march', 'maret').replace('may', 'mei').replace('aug', 'agu').replace('oct', 'okt').replace('dec', 'des');
    return t.length < 3 ? 0 : BLN.findIndex(b => t.slice(0, 3) === b.slice(0, 3)) + 1;
  }
  /* "Oktober 2026", "10-2026", "10 / 2026", "102026", "Oktober" */
  function masaDari(s) {
    const t = rapi(s).toLowerCase(), th = (t.match(/20\d{2}/) || [''])[0], nama = t.match(/[a-z]{3,}/g) || [];
    let m = nama.map(bulan).find(Boolean) || 0;
    if (!m) { const a = t.match(/(?:^|\D)(0?[1-9]|1[0-2])\s*[-/ ]*\s*(20\d{2})/) || t.match(/^\s*(0?[1-9]|1[0-2])\s*$/); m = a ? +a[1] : 0; }
    return { masa: m, tahun: +th || 0 };
  }

  function baris(items) {
    const L = [];
    items.filter(i => rapi(i.s)).map(i => ({ ...i, s: rapi(i.s), w: i.w || 0 })).sort((a, b) => a.p - b.p || a.y - b.y || a.x - b.x).forEach(i => {
      const b = L[L.length - 1];
      if (b && b.p === i.p && Math.abs(b.y - i.y) <= 2.5) b.i.push(i); else L.push({ p: i.p, y: i.y, i: [i] });
    });
    L.forEach(b => { b.i.sort((a, c) => a.x - c.x); b.t = b.i.map(i => i.s).join(' '); });
    return L;
  }
  const angkaBaris = b => b.i.map(i => ({ v: angka(i.s), x: i.x, c: i.x + i.w / 2, i })).filter(a => a.v !== null);
  /* isian di kanan label (sesudah titik dua) atau tepat di bawah judul kolomnya */
  function isian(L, pola, bawah) {
    for (const b of L) {
      const n = b.i.findIndex((_, k) => pola.test(b.i.slice(k).map(i => i.s).join(' ')) && pola.test(b.i[k].s + ' ' + ((b.i[k + 1] || {}).s || '')));
      if (n < 0) continue;
      if (bawah) {
        const a = b.i[n], tengah = a.x + a.w / 2, lebar = Math.max(45, a.w);
        const d = L.filter(c => c.p === b.p && c.y > b.y && c.y - b.y < 34).flatMap(c => c.i.map(i => ({ i, y: c.y }))).filter(o => Math.abs(o.i.x + o.i.w / 2 - tengah) < lebar);
        if (d.length) { const y0 = Math.min(...d.map(o => o.y)); return d.filter(o => o.y - y0 < 3).map(o => o.i.s).join(' '); }
      } else {
        const sisa = b.i.slice(n).map(i => i.s).join(' ').replace(pola, '').replace(/^[\s:]+/, '');
        if (sisa) return sisa;
      }
    }
    return '';
  }

  const JENIS = [
    ['SPT Tahunan PPh Badan', /tahunan.*badan|pph badan/i], ['SPT Masa PPh Unifikasi', /unifikasi/i],
    ['SPT Masa PPh 21/26', /pasal 21|pph 21|21\/26/i], ['SPT Masa PPN', /pertambahan nilai|\bppn\b/i]];
  const kenal = t => (JENIS.find(j => j[1].test(t)) || [''])[0];
  const npwpDari = t => { const a = (String(t).replace(/(\d)[.\-\s](?=\d)/g, '$1').match(/\d{15,16}/) || [''])[0]; return a.length === 15 ? `0${a}` : a; };
  const statusDari = t => { const m = String(t).match(/pembetulan(?:\s*ke)?[\s\-–:]*(\d+)?/i); return m ? +m[1] || 1 : /normal/i.test(t) ? 0 : null; };

  /* sejak PER-12/PJ/2026 status di induk cukup ditulis "Pembetulan", nomornya tidak ada */
  const tanpaNomor = t => /pembetulan/i.test(t) && !/pembetulan(?:\s*ke)?[\s\-–:]*\d/i.test(t);

  function bacaBpe(L) {
    const teks = L.map(b => b.t).join('\n'), jenis = kenal(isian(L, /^Jenis (?:SPT|Pajak|Surat Pemberitahuan)/i) || '');
    const nomor = (teks.match(/BPE-[A-Z0-9][A-Z0-9./-]+/i) || [''])[0] || rapi(isian(L, /^Nomor(?: BPE)?\s*:?/i)).split(' ')[0] || '';
    const th = isian(L, /^Tahun Pajak/i), ms = masaDari(isian(L, /^Masa(?:\/Tahun)? Pajak/i));
    return { dok: 'bpe', jenis, npwp: npwpDari(isian(L, /^(?:NPWP|NIK|NPWP\s*\/\s*NIK)\b(?!\s*\/)/i)), masa: jenis.includes('Tahunan') ? 0 : ms.masa, tahun: +((th.match(/20\d{2}/) || [''])[0]) || ms.tahun,
      pb: statusDari(isian(L, /^Status(?: SPT)?/i)), pbKira: tanpaNomor(isian(L, /^Status(?: SPT)?/i)), bpe: nomor.toUpperCase(), lapor: tanggal(isian(L, /^Tanggal (?:Terima|Penerimaan|Penyampaian|Lapor)(?: SPT)?/i)) || tanggal(isian(L, /^Tanggal\s*:?/i)) };
  }

  function kepala(L, jenis) {
    const satu = L.filter(b => b.p === L[0].p);
    /* formulir lama: isian di bawah judul kolom. SPT PPN sejak PER-12/PJ/2026: "Masa Pajak : 092026  Periode Pembukuan : 01-12" */
    const samping = pola => { for (const b of satu) { const k = b.i.findIndex((i, n) => pola.test(b.i.slice(n).map(q => q.s).join(' ')) && pola.test(i.s + ' ' + ((b.i[n + 1] || {}).s || ''))), t = k < 0 ? '' : b.i.slice(k).map(i => i.s).join(' ').replace(pola, ''); if (/^\s*:/.test(t)) return t.replace(/^[\s:]+/, '').replace(/\s*Periode Pembukuan.*$/i, ''); } return null; };
    const isi = pola => samping(pola) ?? isian(satu, pola, true), status = isi(/^(?:Status(?: SPT)?|Normal\s*\/\s*Pembetulan)/i);
    const ms = masaDari(isi(/^Masa Pajak/i)), th = (isian(satu, /^Tahun (?:Pajak|Buku)/i, true).match(/20\d{2}/) || [''])[0];
    return { dok: 'spt', jenis, npwp: npwpDari(isian(satu, /^(?:\d+[.\s]+)?NPWP(?:\s*\/\s*NIK)?(?!\s*Kantor)/i)), masa: ms.masa, tahun: ms.tahun || +th || 0,
      pb: statusDari(status), pbKira: tanpaNomor(status), nilai: {}, cek: [], catatan: [] };
  }
  const cek = (h, nama, kiri, kanan) => { if (kiri == null || kanan == null) return; h.cek.push({ nama, ok: Math.abs(kiri - kanan) <= 2, kiri, kanan }); };

  function bacaPpn(L) {
    const h = kepala(L, 'SPT Masa PPN'), p = L[0].p, satu = L.filter(b => b.p === p);
    const y = (pola, dari = 0) => { const b = satu.find(q => q.y >= dari && pola.test(q.t)); return b ? b.y : null; };
    const y1 = y(/PENYERAHAN BARANG DAN JASA/), y2 = y(/PEROLEHAN BARANG DAN JASA/), y3 = y(/PENGHITUNGAN PPN KURANG/);
    if (y1 == null || y2 == null || y3 == null) { h.catatan.push('Bagian I sampai III di induk SPT tidak ditemukan.'); return h; }
    /* titik tengah tiap kolom diambil dari judulnya */
    const judul = (a, b, pola) => { const o = satu.filter(q => q.y > a - 22 && q.y < b).flatMap(q => q.i).find(i => pola.test(i.s)); return o ? o.x + o.w / 2 : null; };
    const kolom = { dpp: judul(y1, y1 + 25, /^Harga/i) ?? judul(y1, y1 + 25, /Penggantian/i), nl: judul(y1, y1 + 25, /Nilai Lain/i), ppn: judul(y1, y1 + 25, /^PPN\b(?!BM)/), bm: judul(y1, y1 + 25, /^PPnBM/i) };
    const K = Object.entries(kolom).filter(k => k[1] != null);
    if (kolom.dpp == null || kolom.ppn == null) { h.catatan.push('Judul kolom DPP dan PPN di induk SPT tidak ditemukan.'); return h; }
    const N = satu.filter(b => b.y > y1).flatMap(b => angkaBaris(b).filter(a => a.x > kolom.dpp - 45).map(a => ({ ...a, y: b.y, k: K.reduce((m, k) => (Math.abs(k[1] - a.c) < Math.abs(m[1] - a.c) ? k : m))[0] })));
    const ambil = (pola, dari, sampai, k) => { const b = satu.find(q => q.y > dari && q.y < sampai && pola.test(q.t)); if (!b) return null; const a = N.filter(n => n.k === k && Math.abs(n.y - b.y) <= 5).sort((m, n) => Math.abs(m.y - b.y) - Math.abs(n.y - b.y))[0]; return a ? a.v : null; };
    const akhir = 1e9, jml = ambil(/Jumlah \(I\.A\.1/i, y1, y2, 'dpp'), yJ = y(/Jumlah \(I\.A\.1/i, y1), yA = y(/BKP\/JKP yang terutang PPN/i, y1) ?? y1;
    const per = k => N.filter(n => n.k === k && n.y > yA + 2 && yJ != null && n.y < yJ - 5).map(n => n.v);
    const rinci = per('dpp'), pmDpp = ambil(/Jumlah Pajak Masukan yang dapat diperhitungkan/i, y2, y3, 'dpp'), pm = ambil(/Jumlah Pajak Masukan yang dapat diperhitungkan/i, y2, y3, 'ppn'), komp = ambil(/Kompensasi kelebihan Pajak Masukan/i, y2, y3, 'ppn');
    const f = Object.fromEntries([['a', /Pajak Keluaran yang harus dipungut sendiri/i], ['b', /disetor di\s?muka/i], ['c', /Pajak Masukan yang dapat diperhitungkan/i], ['d', /Kelebihan pemungutan PPN/i], ['e', /kurang atau \(lebih\) bayar \(III\.A/i]].map(([k, q]) => [k, ambil(q, y3, akhir, 'ppn')]));
    /* pembanding peredaran usaha di buku: seluruh penyerahan (I.C), termasuk yang mendapat fasilitas dan yang tidak terutang */
    const tanpa = ambil(/barang\/jasa yang tidak terutang PPN/i, yJ ?? y1, y2, 'dpp'), semua = ambil(/Jumlah seluruh penyerahan/i, y1, y2, 'dpp');
    if (rinci.length === 9) {
      cek(h, 'Jumlah I.A = I.A.1 sampai I.A.9', rinci.reduce((s, v) => s + v, 0), jml);
      const bebas = rinci.slice(6).reduce((s, v) => s + v, 0);
      if (bebas) h.catatan.push(`DPP penyerahan sudah termasuk Rp${rp(bebas)} yang mendapat fasilitas (tidak dipungut atau dibebaskan).`);
    }
    if (jml != null) cek(h, 'I.C = I.A + I.B', jml + (tanpa || 0), semua);
    if (semua != null || jml != null) h.nilai.dppK = semua ?? jml;
    if (f.a != null) h.nilai.ppnK = f.a;
    if (pmDpp != null) h.nilai.dppM = pmDpp;
    if (pm != null) { h.nilai.ppnM = pm - (komp || 0); if (komp) h.catatan.push(`Kompensasi masa sebelumnya Rp${rp(komp)} dipisahkan dari PPN masukan.`); }
    cek(h, 'III.C = II.G', f.c, pm);
    if (f.a != null && f.c != null) cek(h, 'III.E = III.A - III.B - III.C - III.D', f.a - (f.b || 0) - f.c - (f.d || 0), f.e);
    h.kb = f.e;
    return h;
  }

  const PASAL = [['42', /PPh Pasal 4/i], ['15', /PPh Pasal 15/i], ['22', /PPh Pasal 22/i], ['23', /PPh Pasal 23/i], ['26', /PPh Pasal 26/i]];
  const pasalKode = k => (/^28-41/.test(k) || /^29/.test(k) ? '15' : { 28: '42', 24: '23', 22: '22', 27: '26' }[k.slice(0, 2)] || '');
  function bacaUni(L) {
    const h = kepala(L, 'SPT Masa PPh Unifikasi'), satu = L.filter(b => b.p === L[0].p), potong = {};
    let jumlah = 0, lengkap = true;
    PASAL.forEach(([k, pola]) => {
      const b = satu.find(q => pola.test(q.t)), a = b ? angkaBaris(b).slice(-6) : [];
      if (a.length < 6) { lengkap = false; return; }
      potong[k] = a[1].v; jumlah += a[3].v;
      if (k !== '15') h.nilai[`pph${k}`] = a[3].v;
      else if (a[3].v) h.catatan.push(`PPh Pasal 15 Rp${rp(a[3].v)} ada di SPT, tetapi belum punya kolom di aplikasi.`);
      cek(h, `PPh Pasal ${k === '42' ? '4 ayat 2' : k}: disetor = setor sendiri + dipotong - DTP`, a[0].v + a[1].v - a[2].v, a[3].v);
    });
    const t = satu.find(q => /Total Pajak/i.test(q.t)), nt = t ? satu.filter(q => Math.abs(q.y - t.y) <= 8).flatMap(angkaBaris).sort((a, b) => a.x - b.x) : [], ntb = nt.filter(a => a.x > (t.i[0].x + 40));
    if (lengkap && ntb.length >= 4) cek(h, 'Total = jumlah semua pasal', jumlah, ntb[3].v);
    if (!lengkap) h.catatan.push('Sebagian baris pasal di induk SPT tidak terbaca.');
    h.kb = lengkap ? jumlah : null;
    /* DPP hanya ada di DAFTAR-I; dipakai bila PPh-nya persis sama dengan induk */
    const dpp = {}, pph = {};
    const hal = [...new Set(L.filter(b => /DAFTAR-I\b(?!I)|TABEL I{1,2}\. BP/i.test(b.t)).map(b => b.p))];
    let kol = null;
    L.filter(b => hal.length && b.p >= hal[0]).forEach(b => {
      const a9 = b.i.find(i => /^[AB]\.9$/.test(i.s)), a11 = b.i.find(i => /^[AB]\.11$/.test(i.s));
      if (a9 && a11) { kol = [a9.x + a9.w / 2, a11.x + a11.w / 2]; return; }
      const kd = b.i.find(i => /^\d{2}-\d{3}-\d{2}$/.test(i.s));
      if (!kd || !kol || /batal/i.test(b.t)) return;
      const k = pasalKode(kd.s), A = angkaBaris(b), dekat = c => { const a = A.filter(q => q.x > kd.x).sort((m, n) => Math.abs(m.c - c) - Math.abs(n.c - c))[0]; return a && Math.abs(a.c - c) < 45 ? a.v : null; }, d = dekat(kol[0]), q = dekat(kol[1]);
      if (k && d != null && q != null) { dpp[k] = (dpp[k] || 0) + d; pph[k] = (pph[k] || 0) + q; }
    });
    let kosong = false;
    ['23', '42', '22', '26'].forEach(k => {
      if (h.nilai[`pph${k}`] === 0 && !dpp[k]) h.nilai[`dpp${k}`] = 0;
      else if (dpp[k] != null && Math.abs(pph[k] - potong[k]) <= 2) h.nilai[`dpp${k}`] = dpp[k];
      else if (h.nilai[`pph${k}`] != null) kosong = true;
    });
    if (kosong) h.catatan.push('Induk SPT Unifikasi tidak memuat DPP. Unggah PDF yang ada DAFTAR-I-nya, atau isi DPP sendiri.');
    return h;
  }

  function baca21(L) {
    const h = kepala(L, 'SPT Masa PPh 21/26'), satu = L.filter(b => b.p === L[0].p), v = {};
    const nilai = b => { const a = angkaBaris(b), l = b.i.reduce((m, i) => (/[a-z]{3}/i.test(i.s) ? Math.max(m, i.x + i.w) : m), 0), z = a.filter(q => q.x >= l - 1); return z.length ? z[z.length - 1].v : null; };
    ['21', '26'].forEach(p => {
      const c = (n, pola) => { const b = satu.find(q => new RegExp(`PPh Pasal ${p} ${pola}|${pola} PPh Pasal ${p}`, 'i').test(q.t)); v[p + n] = b ? nilai(b) : null; };
      c('a', 'yang Dipotong'); c('b', 'Kelebihan Penyetoran'); c('c', 'Pembayaran'); c('d', 'yang Kurang \\(Lebih\\) Disetor \\(1');
      if (v[p + 'a'] != null) cek(h, `PPh ${p}: baris 4 = 1 - 2 - 3`, v[p + 'a'] - (v[p + 'b'] || 0) - (v[p + 'c'] || 0), v[p + 'd']);
    });
    if (v['21a'] != null) h.nilai.pph = v['21a'] + (v['26a'] || 0);
    h.kb = v['21d'] == null ? null : v['21d'] + (v['26d'] || 0);
    if (v['21b']) h.catatan.push(`Kelebihan setor masa sebelumnya Rp${rp(v['21b'])} dipakai di SPT ini.`);
    /* penghasilan bruto ada di baris jumlah L-IA, L-IB, dan L-III; L-II itu rekap setahun */
    let form = '', bruto = 0, pot = 0, dtp = 0, ada = false;
    const lembar = {};
    L.forEach(b => {
      const f = b.i.map(i => i.s).find(s => /^L-(?:IA|IB|II|III)$/.test(s)); if (f) lembar[b.p] = f;
    });
    L.forEach(b => {
      if (b.p === L[0].p) return;
      form = lembar[b.p] || form;
      if (!/^L-(?:IA|IB|III)$/.test(form)) return;
      const a = angkaBaris(b).filter((q, i) => !(i === 0 && q.i === b.i[0]));
      if (/JUMLAH PENGHASILAN BRUTO.*DITANGGUNG PEMERINTAH/i.test(b.t) && a.length >= 2) dtp += a[a.length - 1].v;
      else if (/^(?:\d+ )?TOTAL.*PENGHASILAN BRUTO/i.test(b.t) && a.length >= 2) { bruto += a[a.length - 2].v; pot += a[a.length - 1].v; ada = true; }
    });
    if (ada && h.nilai.pph != null && Math.abs(pot - dtp - h.nilai.pph) <= 2) h.nilai.bruto = bruto;
    else if (h.nilai.pph === 0 && !ada) h.catatan.push('Penghasilan bruto tidak ada di induk SPT. Isi sendiri bila ada gaji yang dilaporkan.');
    else h.catatan.push(ada ? 'Jumlah PPh di lampiran tidak sama dengan induk, jadi penghasilan bruto tidak diisi otomatis.' : 'Induk SPT PPh 21 tidak memuat penghasilan bruto. Unggah PDF yang ada lampiran L-IA, L-IB, atau L-III, atau isi sendiri.');
    return h;
  }

  function bacaBadan(L) {
    const h = kepala(L, 'SPT Tahunan PPh Badan'), satu = L.filter(b => b.p === L[0].p);
    h.masa = 0;
    h.pb = null; h.pbKira = false; /* kotak centang tidak terbaca sebagai teks; status diambil dari BPE */
    if (!h.tahun) { const k = satu.find(b => /BULAN MULAI|BAGIAN TAHUN PAJAK/i.test(b.t)); const t = k && satu.filter(b => b.y >= k.y && b.y - k.y < 55).map(b => b.t.replace(/\s/g, '')).join(' ').match(/20\d{2}/); h.tahun = t ? +t[0] : 0; }
    /* angka rumus seperti ( 7 - 8 ) bukan isian: yang dipakai hanya angka di kanan kurung tutup terakhir */
    const nilai = pola => { const b = satu.find(q => pola.test(q.t)); if (!b) return null; const tutup = b.i.reduce((m, i) => (/\)$/.test(i.s) && angka(i.s) === null ? i.x + i.w : m), 0), huruf = b.i.reduce((m, i) => (/[a-z]{3}/i.test(i.s) ? i.x + i.w : m), 0), a = angkaBaris(b).filter(q => q.x >= Math.max(tutup, huruf) - 1); return a.length ? a[a.length - 1].v : null; };
    const n7 = nilai(/Penghasilan Neto Fiskal Setelah/i), n9 = nilai(/Penghasilan Kena Pajak/i), n12 = nilai(/PPh Terutang\b(?!.*PENGURANG)/), n8 = nilai(/kerugian fiskal yang dapat/i);
    if (n9 != null) h.nilai.pkp = n9;
    if (n12 != null) h.nilai.pph = n12;
    if (n7 != null) cek(h, 'Penghasilan kena pajak = neto fiskal - kompensasi rugi', n7 - (n8 || 0), n9);
    if (n9 != null && n12 != null) h.cek.push({ nama: 'PPh terutang tidak lebih dari 22% penghasilan kena pajak', ok: n12 <= Math.max(0, n9) * 0.22 + 2, kiri: n12, kanan: Math.max(0, n9) * 0.22 });
    return h;
  }

  /* satu PDF boleh memuat SPT dan BPE sekaligus. Hasil: [{dok, jenis, masa, tahun, pb, npwp, nilai, bpe, lapor, cek, catatan}] */
  function baca(items) {
    const L = baris(items || []);
    if (L.reduce((s, b) => s + b.t.length, 0) < 40) return { hasil: [], alasan: 'PDF ini berupa gambar (hasil scan atau foto), jadi teksnya tidak bisa dibaca. Unduh PDF aslinya dari Coretax.' };
    const hal = [...new Set(L.map(b => b.p))].map(p => ({ p, L: L.filter(b => b.p === p) })), hasil = [];
    hal.forEach(q => { if (q.L.slice(0, 30).some(b => /BUKTI PENERIMAAN ELEKTRONIK/i.test(b.t))) { q.bpe = true; hasil.push(bacaBpe(q.L)); } });
    const S = hal.filter(q => !q.bpe), atas = q => q.L.slice(0, 14).map(b => b.t).join(' ');
    const awal = S.findIndex(q => /SURAT PEMBERITAHUAN|SPT\s*TAHUNAN|S P T/i.test(atas(q)) && /INDUK/i.test(atas(q)) && !/HALAMAN 2/i.test(atas(q)));
    if (awal >= 0) {
      const t = atas(S[awal]), rapat = t.replace(/\s/g, ''), badan = /TAHUNAN/i.test(rapat) && /WAJIBPAJAKBADAN/i.test(rapat), X = S.slice(awal).flatMap(q => q.L), j = badan ? 'SPT Tahunan PPh Badan' : kenal(t);
      if (/PEMUNGUT(?:AN)? PPN(?! )|BAGI PEMUNGUT/i.test(t) && j === 'SPT Masa PPN') return { hasil, alasan: 'Ini SPT Masa PPN bagi pemungut, belum didukung.' };
      if (j) hasil.push((badan ? bacaBadan : j === 'SPT Masa PPN' ? bacaPpn : j === 'SPT Masa PPh Unifikasi' ? bacaUni : baca21)(X));
    }
    return { hasil, alasan: hasil.length ? '' : 'Tidak dikenali sebagai induk SPT atau BPE dari Coretax.' };
  }

  /* menyatukan induk SPT dengan BPE-nya. daftar: [{file, ...hasil}] */
  function pasangkan(daftar) {
    const sama = (a, b) => a.jenis === b.jenis && a.masa === b.masa && (!a.tahun || !b.tahun || a.tahun === b.tahun) && (!a.npwp || !b.npwp || a.npwp === b.npwp) && (a.pb == null || b.pb == null || a.pb === b.pb || (a.pb > 0 && b.pb > 0 && !!(a.pbKira || b.pbKira)));
    const bpe = daftar.filter(d => d.dok === 'bpe'), pakai = new Set(), out = [];
    daftar.filter(d => d.dok === 'spt').forEach(s => {
      const calon = bpe.filter(q => !pakai.has(q) && sama(s, q));
      /* nomor pembetulan tidak tertulis: hanya dipasangkan bila tidak ada kemungkinan lain */
      const ragu = calon.some(q => s.pbKira || q.pbKira) && (calon.length > 1 || daftar.some(d => d !== s && d.dok === 'spt' && sama(d, calon[0]))), b = ragu ? undefined : calon[0];
      if (b) pakai.add(b);
      out.push({ ...s, pb: (s.pbKira && b && b.pb) || (s.pb ?? (b ? b.pb : null) ?? 0), pbKira: !!s.pbKira && !(b && b.pb && !b.pbKira), catatan: ragu ? [...s.catatan, 'Ada beberapa pembetulan di masa ini dan nomornya tidak tertulis, jadi BPE-nya tidak dipasangkan otomatis. Isi nomor BPE dan tanggal lapornya sendiri.'] : s.catatan, tahun: s.tahun || (b ? b.tahun : 0), npwp: s.npwp || (b ? b.npwp : ''), bpe: b ? b.bpe : '', lapor: b ? b.lapor : '', files: [...new Set([s.file, b && b.file].filter(f => f != null))] });
    });
    bpe.filter(b => !pakai.has(b)).forEach(b => out.push({ ...b, pb: b.pb ?? 0, nilai: {}, cek: [], catatan: ['Baru BPE-nya yang terbaca. Unggah juga PDF SPT-nya, atau isi angkanya sendiri.'], files: b.file == null ? [] : [b.file] }));
    return out.sort((a, b) => a.masa - b.masa || a.jenis.localeCompare(b.jenis) || a.pb - b.pb);
  }
  const samaNpwp = (a, b) => { const n = v => { const t = String(v || '').replace(/\D/g, ''); return t.length === 15 ? `0${t}` : t.slice(0, 16); }; return n(a) === n(b); };

  root.BacaSpt = Object.freeze({ angka, tanggal, masaDari, baca, pasangkan, samaNpwp });
})(typeof window !== 'undefined' ? window : globalThis);
