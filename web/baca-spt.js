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
    bacaRinci(h, L, kolom);
    bacaLampiran(h, L);
    return h;
  }

  /* seluruh sel Induk halaman 1 dan 2: bagian dikenali dari judulnya, baris dari nomor di depannya */
  const BAGIAN = [['I', /PENYERAHAN BARANG DAN JASA/], ['II', /PEROLEHAN BARANG DAN JASA/], ['III', /PENGHITUNGAN PPN KURANG/], ['IV', /KEGIATAN MEMBANGUN SENDIRI/], ['V', /PEMBAYARAN KEMBALI PAJAK MASUKAN/], ['VI', /PAJAK PENJUALAN ATAS BARANG MEWAH/], ['VII', /PEMUNGUTAN PPN.*OLEH PEMUNGUT PPN/], ['VIII', /PEMUNGUTAN PPN.*OLEH PIHAK LAIN/], ['IX', /KELENGKAPAN/]];
  function bacaRinci(h, L, kolom) {
    const F = root.FormSpt, K = ['dpp', 'nl', 'ppn', 'bm'].map(k => kolom[k]);
    if (!F) return;
    const r = {}, hal = [L[0].p, (L.find(b => b.p !== L[0].p && BAGIAN[3][1].test(b.t)) || {}).p].filter(p => p != null);
    hal.forEach(p => {
      const B = L.filter(b => b.p === p), mulai = BAGIAN.map(([k, q]) => { const b = B.find(z => q.test(z.t)); return b && { k, y: b.y }; }).filter(Boolean).sort((a, b) => a.y - b.y);
      mulai.forEach((s, i) => {
        if (s.k === 'IX') return;
        const D = B.filter(b => b.y > s.y + 2 && b.y < (mulai[i + 1] ? mulai[i + 1].y - 2 : 1e9)), jangkar = [];
        let diA = s.k === 'I';
        D.forEach(b => {
          const no = (b.t.match(/^([A-J]|\d)\.(?:\s|$)/) || [])[1]; let k = '';
          if (s.k === 'IV') k = /^PPN terutang/i.test(b.t) ? 'IV' : ''; else if (s.k === 'V') k = /wajib dibayar kembali/i.test(b.t) ? 'V' : '';
          else if (s.k === 'I' && /^Jumlah \(I\.A\.1/i.test(b.t)) k = 'IAJ';
          else if (no && s.k === 'I') { if (/\d/.test(no)) k = diA ? `IA${no}` : ''; else { diA = no === 'A'; k = no === 'A' ? '' : `I${no}`; } } else if (no && !/\d/.test(no)) k = s.k + no;
          if (F.BARIS.some(q => q[0] === k) && !jangkar.some(j => j.k === k)) jangkar.push({ k, y: b.y });
        });
        if (jangkar.length) D.forEach(b => angkaBaris(b).filter(a => a.x > kolom.dpp - 45).forEach(a => {
          const j = jangkar.reduce((m, q) => (Math.abs(q.y - b.y) < Math.abs(m.y - b.y) ? q : m)), c = K.reduce((m, x, n) => (x != null && Math.abs(x - a.c) < Math.abs(K[m] - a.c) ? n : m), 0);
          if (Math.abs(j.y - b.y) <= 8 && F.BARIS.find(q => q[0] === j.k)[3].includes(c)) (r[j.k] = r[j.k] || [null, null, null, null])[c] = a.v;
        }));
      });
    });
    const n = F.nilai(r), sama = k => h.nilai[k] == null || Math.abs(n[k] - h.nilai[k]) <= 2;
    if (['dppK', 'ppnK', 'dppM', 'ppnM'].every(sama) && Object.keys(r).length > 5) h.rinci = r; else h.catatan.push('Rincian per baris di Induk tidak terbaca utuh, jadi hanya angka utamanya yang diambil.');
  }

  /* Formulir A1, A2, B1, B2, B3, C. Batas kolom diambil dari judul kolomnya; hanya dipakai bila jumlah barisnya sama dengan baris JUMLAH */
  function bacaKolom(B, kol, batas, akhirY, KD = /^[AB]\.\d{1,2}$/) {
    const iNo = B.findIndex(b => b.i.some(i => /^No\.?$/i.test(i.s))), no = iNo >= 0 && B[iNo].i.find(i => /^No\.?$/i.test(i.s));
    /* baris kode kolom A.1, A.2, ... di bawah judul (SPT Unifikasi) */
    const kd = B.find(b => b.i.filter(i => KD.test(i.s)).length >= Math.min(8, kol.length)), kode = kd && kd.i.filter(i => KD.test(i.s));
    const y0 = no ? B[iNo].y : kd ? kd.y : -1, kiriNo = no || (kode && kode[0]);
    const tepi = kiriNo ? kiriNo.x + kiriNo.w + 6 : batas ? batas[0][1] + 6 : 0;
    const J = B.filter(b => b.y > Math.max(y0, kd ? kd.y : -1) + 2 && /^\d{1,6}\.?$/.test(b.i[0].s) && b.i[0].x <= tepi);
    /* batas judul dan baris pertama = jarak antarbaris terlebar di antara "No." dan nomor 1 */
    let judulBawah = kd ? kd.y + 1 : 0;
    if (no || kd) {
      if (!kd) {
        const akhir = J[0] ? J[0].y : akhirY || y0 + 40, Q = B.filter(b => b.y >= y0 && b.y <= akhir).map(b => b.y);
        if (!J[0] && akhirY) Q.push(akhirY);
        judulBawah = Q.slice(1).reduce((m, y, i) => (y - Q[i] >= m.d ? { d: y - Q[i], y: (y + Q[i]) / 2 } : m), { d: 0, y: akhir - 1 }).y;
      }
      const S = no ? B.filter(b => b.y > y0 - 26 && b.y < judulBawah && !/NAMA PKP|NPWP\s*:|MASA(?: PAJAK)?\s*:|NORMAL\s*\/\s*PEMBETULAN|FORMULIR|TABEL|^DAFTAR/i.test(b.t)).flatMap(b => b.i).map(i => [i.x, i.x + i.w]).sort((a, b) => a[0] - b[0]) : [], G = [];
      S.forEach(s => { const g = G[G.length - 1]; if (g && s[0] <= g[1] + 0.5) g[1] = Math.max(g[1], s[1]); else G.push([...s]); });
      /* baris kode lebih pasti daripada judul: judul bertingkat menutupi dua kolom sekaligus */
      batas = kode && kode.length === kol.length + 1 ? kode.map(i => [i.x, i.x + i.w]) : G.length === kol.length + 1 ? G : null;
    }
    if (!batas) return { batas: null, rows: [], gagal: true };
    /* lebar kolom tidak tertulis di PDF: teks rata kiri mulai sesudah judul kolom sebelumnya, angka rata kanan berakhir sebelum judul kolom berikutnya */
    const thn = kol.map((k, c) => (k[2] === 'thn' ? c : -1)).filter(c => c >= 0), tengah = c => (batas[c + 1][0] + batas[c + 1][1]) / 2;
    const kolomDari = i => {
      /* tahun ditulis tanpa titik, jadi tidak tertukar dengan rupiah: cari kolom tahun yang terdekat */
      if (thn.length && /^(?:19|20)\d{2}$/.test(i.s)) return thn.reduce((m, c) => (Math.abs(tengah(c) - i.x - i.w / 2) < Math.abs(tengah(m) - i.x - i.w / 2) ? c : m));
      const kiri = batas.findIndex(b => i.x < b[1]), kanan = batas.reduce((n, b, k2) => (i.x + i.w > b[0] ? k2 : n), 0) - 1;
      return angka(i.s.replace('%', '')) !== null && kanan >= 0 && /^(rp|pct)$/.test(kol[kanan][2]) ? kanan : (kiri < 0 ? batas.length : kiri) - 1;
    };
    const sel = J.map(() => kol.map(() => []));
    let gagal = false;
    if (J.length) B.filter(b => b.y > judulBawah).forEach(b => {
      const n = J.reduce((m, q, i) => (Math.abs(q.y - b.y) < Math.abs(J[m].y - b.y) ? i : m), 0);
      b.i.forEach(i => { const c = kolomDari(i); if (c >= 0) sel[n][c].push(i.s); });
    });
    const rows = sel.map(s => {
      const o = {};
      kol.forEach(([k2, , j], c) => { const v = s[c].join(' '), n = /^(rp|pct)$/.test(j); o[k2] = n ? (v.replace(/[-%\s]/g, '') ? angka(v.replace('%', '')) : 0) : j === 'tgl' ? tanggal(v) : j === 'npwp' ? v.replace(/[.\-\s]/g, '') : j === 'nomor' ? v.replace(/\s/g, '') : v; if (n && o[k2] === null) gagal = true; });
      return o;
    });
    return { batas, rows, gagal, kolomDari, awal: J.map(b => ({ s: b.i[0].s, y: b.y })) };
  }

  /* DAFTAR-I (BPPU, BPNR), DAFTAR-II (setor sendiri, digunggung), dan LAMPIRAN-I SPT Unifikasi. Jumlahnya diperiksa dengan baris T.1 sampai T.4 di tiap daftar, atau dengan Induk bila baris itu tidak terbaca */
  function bacaDaftarUni(h, L) {
    const F = root.FormSpt && root.FormSpt.uni;
    if (!F) return;
    const T = {}, TT = {}; let d = '', f = '', batas = null;
    const olah = B => {
      if (!f || !B.length) return;
      const t = T[f] = T[f] || { rows: [], gagal: false }, H = bacaKolom(B, F.LAMPIRAN[f].kolom, batas);
      batas = H.batas; if (!batas) { t.gagal = true; return; }
      t.gagal = t.gagal || H.gagal;
      H.rows.filter(r => !/batal/i.test(r.status || '')).forEach(r => { if (F.lengkapi(r).length) t.gagal = true; t.rows.push(r); });
    };
    [...new Set(L.map(b => b.p))].slice(1).forEach(p => {
      let B = [];
      L.filter(b => b.p === p).forEach(b => {
        const j = (b.t.match(/^(DAFTAR-II|DAFTAR-I|LAMPIRAN-I)$/i) || [])[1], tb = (b.t.match(/^TABEL (II|I)\b/i) || [])[1];
        if (j) { olah(B); B = []; d = { 'DAFTAR-I': 'D1', 'DAFTAR-II': 'D2', 'LAMPIRAN-I': 'L1' }[j.toUpperCase()]; f = ''; batas = null; return; }
        if (tb && d) { olah(B); B = []; f = d === 'L1' ? 'L1' : d + (tb.toUpperCase() === 'I' ? 'A' : 'B'); batas = null; return; }
        if (/^JUMLAH\b/i.test(b.t)) { olah(B); B = []; const n = (b.t.match(/\bT\.(\d)/) || [])[1], a = angkaBaris(b); if (n && a.length) (TT[d] = TT[d] || {})[n] = a[a.length - 1].v; return; }
        B.push(b);
      });
      olah(B);
    });
    h.lamp = {};
    const S = (k, saring) => ((T[k] || {}).rows || []).filter(saring || (() => true)).reduce((s, r) => s + (r.pph || 0), 0), v = (q, n) => (TT[q] || {})[n], ada = (q, ...n) => n.every(x => v(q, x) != null);
    const pas = { D1: ada('D1', 4) ? S('D1A') + S('D1B') - (v('D1', 2) || 0) - (v('D1', 3) || 0) + (v('D1', 1) || 0) - v('D1', 4) : null, D2A: ada('D2', 2) ? S('D2A') - (v('D2', 1) || 0) - v('D2', 2) : null, D2B: ada('D2', 3) ? S('D2B') - v('D2', 3) : null, L1: ada('L1', 1) ? S('L1', r => !F.dtpKah(r)) - v('L1', 1) : null };
    const semua = Object.fromEntries(Object.entries(T).map(([k, t]) => [k, t.rows])), induk = h.rinci && F.cocokkan(h.rinci, semua).every(x => ['cocok', 'nihil'].includes(x.st));
    Object.entries(T).forEach(([k, t]) => {
      if (!t.gagal && !t.rows.length) return;
      const q = pas[k.startsWith('D1') ? 'D1' : k];
      if (!t.gagal && (q == null ? induk : Math.abs(q) <= 2)) h.lamp[k] = t.rows;
      else h.catatan.push(`${F.LAMPIRAN[k].label} ada di PDF, tetapi ${t.gagal ? 'susunan kolomnya tidak terbaca' : 'jumlah barisnya tidak sama dengan jumlah di formulirnya'}. Isi lampiran ini lewat Excel.`);
    });
  }
  /* seluruh sel Induk SPT Unifikasi: baris pasal diikuti baris KJS-nya, enam kolom B.3 sampai B.8 rata kanan */
  function bacaRinciUni(h, satu) {
    const F = root.FormSpt && root.FormSpt.uni;
    if (!F) return;
    const r = {}; let p = '', tepi = null;
    const isi = (a, tanpa) => { const o = [null, null, null, null, null, null]; a.forEach(q => { const e = q.x + q.i.w, c = tepi.reduce((m, x, n) => (Math.abs(x - e) < Math.abs(tepi[m] - e) ? n : m), 0); if (c !== tanpa) o[c] = q.v; }); return o; };
    satu.forEach(b => {
      const j = PASAL.find(q => q[1].test(b.t)), k = b.t.match(/KJS\s*:?\s*(\d{6}-\d{3})/i), A = angkaBaris(b);
      if (j) { const a = A.slice(-6); if (a.length < 6) return; p = j[0]; tepi = a.map(q => q.x + q.i.w); r[`P${p}`] = isi(a); } else if (k && p) { const x = b.i.find(i => /\d{6}-\d{3}/.test(i.s)); r[`K${p}:${k[1]}`] = isi(A.filter(q => q.x > x.x + x.w), 2); }
    });
    const t = satu.find(q => /Total Pajak/i.test(q.t));
    if (t && tepi) r.T = isi(satu.filter(q => Math.abs(q.y - t.y) <= 8).flatMap(angkaBaris).filter(q => q.x > t.i[0].x + 40), 5);
    const n = F.nilai(r), sama = Object.keys(n).every(k => h.nilai[k] == null || Math.abs(n[k] - h.nilai[k]) <= 2);
    if (PASAL.every(q => r[`P${q[0]}`]) && Object.keys(r).some(k => k[0] === 'K') && sama) h.rinci = r; else h.catatan.push('Rincian per kode jenis setoran di Induk tidak terbaca utuh, jadi hanya angka utamanya yang diambil.');
  }
  function bacaLampiran(h, L) {
    const F = root.FormSpt;
    if (!F) return;
    const T = {}; let f = '', batas = null;
    [...new Set(L.map(b => b.p))].forEach(p => {
      const B = L.filter(b => b.p === p), k = (B.slice(0, 8).map(b => b.t).join(' ').match(/FORMULIR\s*(A1|A2|B1|B2|B3|C)\b/i) || [])[1];
      if (k) { if (k.toUpperCase() !== f) batas = null; f = k.toUpperCase(); } else if (/INDUK/.test(B.slice(0, 8).map(b => b.t).join(' '))) f = '';
      if (!f) return;
      const kol = F.LAMPIRAN[f].kolom, t = T[f] = T[f] || { rows: [], jumlah: null, gagal: false };
      const jml = B.find(b => /^JUMLAH\b/i.test(b.t)), H = bacaKolom(jml ? B.filter(b => b.y < jml.y - 2) : B, kol, batas, jml && jml.y);
      batas = H.batas;
      if (!batas) { t.gagal = true; return; }
      t.rows.push(...H.rows); t.gagal = t.gagal || H.gagal;
      const kolomDari = H.kolomDari;
      if (jml) { t.jumlah = {}; angkaBaris(jml).forEach(a => { const c = kolomDari(a.i); if (c >= 0 && kol[c][2] === 'rp') t.jumlah[kol[c][0]] = a.v; }); }
    });
    h.lamp = {};
    Object.entries(T).forEach(([k, t]) => {
      const J = t.jumlah && Object.entries(t.jumlah), pas = J && J.length && J.every(([c, v]) => Math.abs(t.rows.reduce((s, r) => s + (r[c] || 0), 0) - v) <= 2);
      if (!t.gagal && !t.rows.length) return;
      if (!t.gagal && pas) h.lamp[k] = t.rows;
      else h.catatan.push(`Formulir ${k} ada di PDF, tetapi ${J && !t.gagal ? 'jumlah barisnya tidak sama dengan baris JUMLAH' : 'susunan kolomnya tidak terbaca'}. Isi lampiran ini lewat Excel.`);
    });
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
    bacaRinciUni(h, satu);
    bacaDaftarUni(h, L);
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

  /* L-IA, L-IB, L-II, dan L-III. Baris nomor 21 ke atas di kaki tabel adalah jumlah, bukan orang */
  function bacaDaftar21(h, L, lembar) {
    const F = root.FormSpt && root.FormSpt.p21, K = { 'L-IA': 'L1A', 'L-IB': 'L1B', 'L-II': 'L2', 'L-III': 'L3' };
    if (!F) return;
    const T = {}; let f = '', batas = null;
    [...new Set(L.map(b => b.p))].slice(1).forEach(p => {
      const k = K[lembar[p]] || f; if (k !== f) batas = null; f = k; if (!f) return;
      const B = L.filter(b => b.p === p), kaki = B.findIndex(b => /^(?:\d+ )?(?:JUMLAH PENGHASILAN|TOTAL)\b/i.test(b.t)), t = T[f] = T[f] || { rows: [], total: [], gagal: false };
      const H = bacaKolom(kaki < 0 ? B : B.slice(0, kaki), F.LAMPIRAN[f].kolom, batas, kaki < 0 ? 0 : B[kaki].y);
      (kaki < 0 ? [] : B.slice(kaki)).filter(b => /^(?:\d+ )?TOTAL\b/i.test(b.t)).forEach(b => { const a = angkaBaris(b).filter(q => q.i !== b.i[0]); if (a.length >= 2) t.total.push([a[a.length - 2].v, a[a.length - 1].v]); });
      batas = H.batas; if (!batas) { t.gagal = true; return; }
      t.gagal = t.gagal || H.gagal;
      H.rows.filter(r => (r.no || r.nama || r.npwp || r.bruto || r.pph) && !/batal/i.test(r.status || '')).forEach(r => { if (F.lengkapi(f, r).length) t.gagal = true; t.rows.push(r); });
    });
    h.lamp = {};
    const induk = h.rinci && F.cocokkan(h.rinci, Object.fromEntries(Object.entries(T).map(([k, t]) => [k, t.rows]))).every(x => ['cocok', 'nihil'].includes(x.st));
    Object.entries(T).forEach(([k, t]) => {
      if (!t.gagal && !t.rows.length && t.total.every(a => !a[0] && !a[1])) return;
      const S = q => t.rows.reduce((s, r) => s + (r[q] || 0), 0), sama = a => Math.abs(S('bruto') - a[0]) <= 2 && Math.abs(S('pph') - a[1]) <= 2, n = t.total.length;
      /* jumlah bisa tertulis di tiap halaman, atau sekali di halaman terakhir */
      if (!t.gagal && (n ? sama(t.total[n - 1]) || sama([0, 1].map(c => t.total.reduce((s, a) => s + a[c], 0))) : k !== 'L2' && induk)) h.lamp[k] = t.rows;
      else h.catatan.push(`${F.LAMPIRAN[k].label} ada di PDF, tetapi ${t.gagal ? 'susunan kolomnya tidak terbaca' : 'jumlah barisnya tidak sama dengan baris TOTAL'}. Isi lampiran ini lewat Excel.`);
    });
  }
  function bacaRinci21(h, satu, nilai, v) {
    const F = root.FormSpt && root.FormSpt.p21;
    if (!F) return;
    const r = {};
    [['B', '21', /^C\. ?PAJAK/i], ['C', '26', /^D\. ?PERNYATAAN/i]].forEach(([q, p, akhir]) => {
      const cari = pola => { const b = satu.find(x => pola.test(x.t)); return b ? nilai(b) : null; };
      [v[p + 'a'], v[p + 'b'], v[p + 'c'], v[p + 'd'], cari(new RegExp(`PPh Pasal ${p} yang Kurang \\(Lebih\\) Disetor pada SPT`, 'i')), cari(new RegExp(`PPh Pasal ${p} yang Kurang \\(Lebih\\) Disetor Karena`, 'i'))].forEach((x, i) => { r[q + (i + 1)] = [x == null ? null : x]; });
      /* bagian II tidak punya baris bila tidak ada PPh ditanggung pemerintah */
      const a = satu.findIndex(b => new RegExp(`^II\\..*PASAL ${p} DITANGGUNG`, 'i').test(b.t)), n = a < 0 ? [] : satu.slice(a + 1), e = n.findIndex(b => akhir.test(b.t));
      r[`${q}D`] = [n.slice(0, e < 0 ? 0 : e).filter(b => /[a-z]{3}/i.test(b.t) && !/URAIAN/i.test(b.t)).reduce((s, b) => s + (nilai(b) || 0), 0)];
    });
    if (['B1', 'B4', 'C1', 'C4'].every(k => r[k][0] != null)) h.rinci = r; else h.catatan.push('Baris Induk tidak terbaca semuanya, jadi hanya angka utamanya yang diambil.');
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
    bacaRinci21(h, satu, nilai, v);
    bacaDaftar21(h, L, lembar);
    return h;
  }

  /* Induk PPh Badan: tiap angka milik butir terakhir yang judulnya ada di atas atau sebaris dengannya, karena judul satu butir bisa dua sampai tiga baris */
  const BUTIR = [['C1a', /memperoleh penghasilan dari usaha/], ['C1b', /semata-mata/], ['C2', /memperoleh penghasilan yang dikenakan/], ['C3', /memperoleh penghasilan yang tidak termasuk/], ['4', /Neto Fiskal Sebelum/], ['5', /Fasilitas Perpajakan dalam rangka/], ['6', /Pengurangan Penghasilan Bruto atas/], ['7', /Neto Fiskal Setelah/], ['8', /kerugian fiskal yang dapat/], ['9', /Penghasilan Kena Pajak/], ['10', /Fasilitas Pengurangan Penghasilan Bruto(?! atas)/], ['11', /Tarif Pajak\s*:/], ['12', /PPh Terutang\b/], ['13', /kredit pajak yang dibayarkan/], ['14', /Angsuran PPh Pasal 25\s*(?:$|[\d.]+$)/], ['15', /STP PPh Pasal 25/], ['16', /Fasilitas Pengurangan PPh Badan/], ['17a', /PPh yang Kurang\/Lebih Bayar(?! pada| karena)/], ['17b', /Surat Keputusan Persetujuan/], ['17c', /masih harus dibayar/], ['18', /Pembetulan \(diisi/], ['18a', /Lebih Bayar pada SPT/], ['18b', /karena pembetulan/]];
  const BUTIR2 = [['19', /Lebih Bayar pada Angka/], ['20', /harus menyampaikan/], ['21a', /dipengaruhi hubungan istimewa/], ['21b', /Dokumen Penentuan/], ['21c', /penanaman modal pada perusahaan/], ['21d', /utang dari pemilik/], ['21e', /biaya penyusutan/], ['21f', /biaya promosi/], ['21g', /fasilitas perpajakan dalam rangka penanaman/], ['21h', /sisa lebih/], ['21i', /dividen dari luar negeri/], ['21j', /Kelebihan PPh/], ['I', /LAMPIRAN LAINNYA/]];
  function bacaRinciBadan(h, L) {
    const F = root.SptBadan;
    if (!F) return;
    const r = {}, taruh = (k, c, v) => { (r[k] = r[k] || [null, null])[c] = v; }, ada = Object.fromEntries(F.bagian({}).flatMap(b => b.baris.map(q => [q[0], q[3]])));
    const hal = [...new Set(L.map(b => b.p))].slice(0, 2).filter((q, n) => !n || L.some(b => b.p === q && /HALAMAN 2/i.test(b.t)));
    hal.forEach((q, n) => {
      let k = '';
      L.filter(b => b.p === q).forEach(b => {
        const j = (n ? BUTIR2 : BUTIR).find(x => x[1].test(b.t)); if (j) k = j[0];
        const s = b.t.match(/Lampiran 1\s+(.+)$/); if (!n && /Sektor Usaha/i.test(b.t) && s) { const i = F.SEKTOR.findIndex(x => x[1].toLowerCase() === s[1].trim().toLowerCase()); if (i >= 0) taruh('B1', 0, i + 1); }
        const m = b.i.find(i => /^[xXvV✓✔√☒☑]$/.test(i.s) && b.i.some(t => /^(TIDAK|YA)$/i.test(t.s))), t = m && b.i.find(i => /^(TIDAK|YA)$/i.test(i.s) && i.x >= m.x);
        if (t && ada[k] && ada[k].includes(0)) taruh(k, 0, /^YA$/i.test(t.s) ? 1 : 0);
        const kiri = b.i.reduce((v, i) => ((/\)$/.test(i.s) && angka(i.s) === null) || /[a-z]{2}/i.test(i.s) ? Math.max(v, i.x + i.w) : v), 0), a = angkaBaris(b).filter(x => x.x >= kiri - 1 && x.x > b.i[0].x + 200);
        if (k === '11') { const w = b.i.find(i => /^[a-d]\.?$/i.test(i.s) && i.x > b.i[0].x + 200); if (w) taruh('11', 0, 'abcd'.indexOf(w.s[0].toLowerCase()) + 1); if (a.length && /Persentase/i.test(b.t)) taruh('11p', 1, a[a.length - 1].v); return; }
        if (a.length && ada[k] && ada[k].includes(1)) taruh(k, 1, a[a.length - 1].v);
      });
    });
    /* jawaban yang kotaknya tidak terbaca: pasti Ya bila jumlahnya terisi */
    Object.keys(r).forEach(k => { if (k !== '11' && k !== '20' && (ada[k] || []).length === 2 && r[k][0] == null && r[k][1]) r[k][0] = 1; });
    if (['4', '7', '9', '12', '17a'].every(k => r[k] && r[k][1] != null)) { h.rinci = r; F.rumus(r).filter(x => x.k !== '9').forEach(x => h.cek.push({ nama: x.nama, ok: false, kiri: x.tertulis, kanan: x.seharusnya })); } else h.catatan.push('Baris Induk tidak terbaca semuanya, jadi hanya angka utamanya yang diambil.');
  }
  /* Lampiran 1A sampai 1D: baris dikenali dari kode akun empat angka, kolom dari baris (1) (2) (3) di bawah judul. Angka diambil hanya bila semua jumlahnya cocok */
  function bacaL1(h, L) {
    const F = root.SptBadan;
    if (!F) return;
    let s = '', D = null, kepalaL = [], kepalaN = []; const isi = { LR: {}, NR: {} };
    [...new Set(L.map(b => b.p))].slice(1).forEach(p => {
      const B = L.filter(b => b.p === p), j = B.slice(0, 14).map(b => (b.t.match(/LAMPIRAN\s+(\d{1,2})\s*([A-L])?\b/) || [])).find(m => m[1]);
      if (j) { if (j[1] !== '1') { D = null; return; } if (!F.L1[j[2]]) { h.catatan.push(`Lampiran 1${j[2] || ''} belum bisa dibaca. Yang bisa baru Lampiran 1A sampai 1D.`); D = null; return; } s = j[2]; D = F.L1[s]; }
      if (!D) return;
      const no = i => +(i.s.match(/^\((\d{1,2})\)/) || [])[1];
      B.forEach(b => { const K = b.i.filter(i => no(i)); if (K.length >= 8) kepalaL = K; else if (K.length >= 5 && K.filter(i => no(i) === 1).length === 2) kepalaN = K; });
      const I = B.flatMap(b => b.i), kode = I.filter(i => /^\d{4}$/.test(i.s) && (D.LR.semua.includes(i.s) || D.NR.semua.includes(i.s)));
      const kiri = kode.length ? Math.min(...kode.map(i => i.x)) : 0, kanan = kepalaN.length ? kepalaN.filter(i => no(i) === 1)[1].x - 14 : Infinity;
      const N = kode.filter(i => i.x < kiri + 14 || (D.NR.semua.includes(i.s) && i.x > kanan && i.x < kanan + 40)).map(i => ({ i, t: D.LR.semua.includes(i.s) ? 'LR' : 'NR' })), milik = N.map(q => q.i);
      const urut = {}; if (kepalaL.length) { let n = 3; kepalaL.forEach(i => { if (no(i) === n) urut[n++] = i; }); }
      I.filter(i => !milik.includes(i)).forEach(i => {
        const v = angka(i.s), kod = /^F[PN]O|^\d{3}$|^[A-Z]{1,4}[-. ]?\d/i.test(i.s);
        if (v === null && !kod) return;
        const d = N.filter(q => q.t === 'LR' || (q.i.x > kanan) === (i.x > kanan)).filter(q => i.x > q.i.x + 20).map(q => [Math.abs(q.i.y - i.y), q]).sort((a, b) => a[0] - b[0])[0];
        if (!d || d[0] > 5) return;
        const q = d[1], T = isi[q.t][q.i.s] = isi[q.t][q.i.s] || [];
        if (q.t === 'NR') { if (v !== null) T[0] = q.i.s === '1611' ? Math.abs(v) : v; return; }
        const akhir = i.x + i.w, c = Object.keys(urut).map(Number).filter(n => urut[n].x < akhir).pop(); if (!c) return;
        const tengah = Object.keys(urut).map(Number).reduce((m, n) => (Math.abs(urut[n].x + urut[n].w / 2 - i.x - i.w / 2) < Math.abs(urut[m].x + urut[m].w / 2 - i.x - i.w / 2) ? n : m), 3);
        if (tengah === 9 && (kod || v === null)) T[6] = T[6] ? `${T[6]}, ${i.s}` : i.s; else if (v !== null) T[c - 3] = v;
      });
    });
    if (!s) return;
    const l1 = { s }, D1 = F.L1[s], rapat = (j, n) => Object.fromEntries(Object.entries(isi[j]).map(([a, v]) => [a, Array.from({ length: n }, (_, c) => v[c] ?? null)]));
    [['LR', 8, ['4800'], 'laba rugi'], ['NR', 1, ['1700', '3300'], 'posisi keuangan']].forEach(([j, n, wajib, nama]) => {
      const r = rapat(j, n);
      if (!Object.keys(r).length) return;
      /* jumlah yang tertulis harus sama dengan hitungan dari akunnya, dan akunnya sendiri harus terbaca */
      const hit = D1[j].hitung(r), utuh = wajib.every(a => r[a] && r[a][0] != null) && D1[j].semua.filter(a => !D1[j].akun.includes(a)).every(a => !r[a] || r[a].every((v, c) => typeof v !== 'number' || (hit[a][c] == null ? !v : Math.abs(hit[a][c] - v) <= 2)));
      if (utuh && !D1[j].rumus(r).length) l1[j] = r; else h.catatan.push(`Lampiran 1${s} bagian ${nama} ada di PDF, tetapi jumlahnya tidak cocok dengan rincian akunnya. Isi bagian ini lewat Excel.`);
    });
    if (l1.LR || l1.NR) h.l1 = l1;
  }
  /* Lampiran 2 (kepemilikan), 3 (kredit pajak), 4 (final dan bukan objek), 5 (peredaran bruto), 6 (angsuran), 7 (kompensasi rugi), 8 (Pasal 31E), 9 (penyusutan), 10A sampai 10D (hubungan istimewa), 11A (biaya tertentu), 11B (biaya pinjaman), 11C (utang luar negeri), 13A sampai 13C (fasilitas), dan 14 (sisa lebih). Diambil hanya bila jumlah barisnya sama dengan baris JUMLAH di formulir */
  function bacaLampiranBadan(h, L) {
    const F = root.SptBadan;
    if (!F) return;
    const T = {}, J = {}, batas = {}; let lam = '', bag = '', kel = '';
    const akhir = b => { const k = b.i.reduce((m, i) => (/[a-z]/i.test(i.s) ? Math.max(m, i.x) : m), 0), a = angkaBaris(b).filter(x => x.x > k); return a.length ? a[a.length - 1].v : null; };
    const olah = (f, B, tanda, kolX) => {
      if (!B.length) return;
      const t = T[f] = T[f] || { rows: [], gagal: false }, kol = (kolX || F.DAFTAR[f].kolom).filter(k => k[0] !== 'kel' && k[0] !== 'kode').map(k => [k[0], k[1], k[2] === 'va' ? 'rp' : k[2]]);
      const H = bacaKolom(B, kol, batas[f], 0, /^\(\d{1,2}\)\s*\.?$/);
      batas[f] = H.batas; if (!H.batas) { t.gagal = true; return; }
      t.gagal = t.gagal || H.gagal;
      H.rows.forEach((r, i) => {
        if (f === 'L9') { const a = H.awal[i]; Object.assign(r, { kode: F.kodeHarta(a.s), kel: tanda(a.y), harta: r.harta.replace(/^\d+\.\s*/, ''), peroleh: F.bulanTahun(r.peroleh), mk: F.metode(r.mk, F.METODE) || '', mf: F.metode(r.mf, F.METODEF) || '' }); } else if (kol.every(([k]) => !r[k])) return;
        F.DAFTAR[f].kolom.forEach(([k, , j]) => { if (F.BAKU[j]) r[k] = F.baku(j, r[k]) ?? r[k]; });
        F.DAFTAR[f].kolom.forEach(([k, , j]) => { if (j === 'thn' && r[k] != null) r[k] = +(/(?:19|20)\d{2}/.exec(r[k]) || [0])[0]; });
        if (f === 'L14' && !r.tahun && t.rows.length) r.tahun = t.rows[t.rows.length - 1].tahun;
        if (F.kurangIsi(f, r).length) t.gagal = true;
        t.rows.push(r);
      });
    };
    /* tabel tanpa kolom nomor (Lampiran 11B): baris yang berisi angka diberi nomor sendiri supaya bisa dibaca bacaKolom */
    const kiri0 = {}, beriNo = (f, B, lipat, awalBaris) => {
      const KD = /^\(\d{1,2}\)\s*\.?$/, n = B.findIndex(b => b.i.filter(i => KD.test(i.s)).length >= 5), X = B.slice(n + 1);
      if (n >= 0) kiri0[f] = Math.min(B[n].i[0].x, ...X.map(b => b.i[0].x)) - 14;
      if (kiri0[f] == null) return [];
      const no = (b, t) => ({ ...b, i: [{ s: t, x: kiri0[f], y: b.y, w: 2 }, ...b.i] }); let k = 0;
      return [...(n >= 0 ? [no(B[n], '(0)')] : []), ...X.filter(b => !/^[.…\s]*$/.test(b.t)).flatMap(b => ((awalBaris ? awalBaris(b) : angkaBaris(b).some(a => a.x > kiri0[f] + 60)) ? [no(b, String(++k))] : lipat ? [b] : []))];
    };
    [...new Set(L.map(b => b.p))].slice(1).forEach(p => {
      const B = L.filter(b => b.p === p), j = B.slice(0, 14).map(b => b.t.match(/LAMPIRAN\s+(\d{1,2})\s*([A-L])?\b/) || []).find(m => m[1]);
      if (j) { const l = j[1] + (j[2] || ''); if (l !== lam) { bag = ''; kel = ''; } lam = l; }
      if (lam === '2') {
        let isi = []; const tutup = () => { if (/^[AB]$/.test(bag)) olah('L2' + bag, isi); isi = []; };
        B.forEach(b => {
          const m = b.t.match(/^([AB])\.\s*DAFTAR (?:PEMEGANG|PENYERTAAN)/i);
          if (m) { tutup(); bag = m[1].toUpperCase(); return; }
          if (/^(?:JUMLAH|TOTAL)\b/i.test(b.t) && /^[AB]$/.test(bag)) {
            const a = angkaBaris(b).filter(x => !/%/.test(x.i.s)), f = bag; tutup(); bag = '-';
            /* angka yang sendirian dibagi menurut letaknya: kolom persen di Bagian A, kolom nilai piutang di Bagian B */
            const t = f === 'A' ? (b.i.find(i => /%$/.test(i.s)) || {}).x ?? ((batas.L2A || [])[7] || [])[0] : ((batas.L2B || [])[9] || [])[0];
            a.forEach(x => { J[(f === 'A' ? ['mA', 'dA'] : ['uB', 'pB'])[t != null && x.x + (f === 'A' ? 0 : x.i.w) > t ? 1 : 0]] = x.v; });
            return;
          }
          isi.push(b);
        });
        tutup();
      } else if (lam === '4') {
        let isi = []; const tutup = () => { if (/^[AB]$/.test(bag)) olah('L4' + bag, isi); isi = []; };
        B.forEach(b => {
          const m = b.t.match(/^([AB])\.\s*PENGHASILAN YANG (?:DIKENAKAN|TIDAK)/i);
          if (m) { tutup(); bag = m[1].toUpperCase(); return; }
          if (/^JUMLAH\b/i.test(b.t) && /^[AB]$/.test(bag)) { const k = b.i.reduce((q, i) => (/[a-z]/i.test(i.s) ? Math.max(q, i.x) : q), 0), a = angkaBaris(b).filter(x => x.x > k); if (a.length) { J['f' + bag] = a[0].v; if (bag === 'A' && a[1]) J.fP = a[a.length - 1].v; } tutup(); bag = '-'; return; }
          isi.push(b);
        });
        tutup();
      } else if (lam === '5') {
        const RT = ['rata', '', 'rp'], kode = b => b.i.filter(i => /^\(\d{1,2}\)\.?$/.test(i.s)); let isi = [];
        const tutup = () => {
          if (bag === 'A') { const Q = beriNo('L5A', isi, true, b => b.i[0].s.replace(/\D/g, '').length >= 15); if (Q.length) olah('L5A', Q); }
          if (bag === 'B') { const Q = beriNo('L5B', isi, true); if (Q.length) olah('L5B', Q, null, [...F.DAFTAR.L5B.kolom, RT]); }
          if (bag === 'J' && isi.length) {
            /* judul baris jumlah bisa dua baris, jadi angkanya dicocokkan ke tengah judulnya */
            const D = J.lima = {}, dua = b => isi.filter(q => /^JUMLAH PPh/i.test(q.t) && q.y < b.y - 0.5).pop(), P = [];
            isi.forEach(b => [['bruto', /^JUMLAH PEREDARAN/i], ['terutang', /TERUTANG\b/i, 1], ['setor', /DISETOR SENDIRI/i, 1], ['potong', /PIHAK LAIN/i, 1], ['lalu', /^SELISIH PADA SPT/i], ['karena', /^SELISIH KAREN/i], ['selisih', /^SELISIH(?! *(PADA|KAREN))/i]].forEach(([k, re, n]) => { if (!re.test(b.t)) return; const a = n && !/^JUMLAH PPh/i.test(b.t) ? dua(b) : null; P.push([k, a ? (a.y + b.y) / 2 : b.y]); }));
            isi.forEach(b => angkaBaris(b).filter(a => a.x > J.kode5[0] + 20).forEach(a => {
              const c = J.kode5.reduce((m, x, i) => (Math.abs(x - a.c) < Math.abs(J.kode5[m] - a.c) ? i : m), 0), k = P.length ? P.reduce((m, q) => (Math.abs(q[1] - b.y) < Math.abs(m[1] - b.y) ? q : m))[0] : '';
              if (k && c) (D[k] = D[k] || {})[c] = a.v;
            }));
          }
          isi = [];
        };
        B.forEach(b => {
          const m = [[/^A\.\s*ALAMAT TEMPAT/i, 'A'], [/^B\.\s*REKAPITULASI/i, 'B']].find(x => x[0].test(b.t));
          if (m) { tutup(); bag = m[1]; return; }
          if (bag === 'B') { const K = kode(b); if (K.length === 14) J.kode5 = K.map(i => i.x + i.w / 2); if (/^JUMLAH PEREDARAN/i.test(b.t) && J.kode5) { tutup(); bag = 'J'; } }
          isi.push(b);
        });
        tutup(); if (bag === 'J') bag = '';
      } else if (lam === '6') {
        const X = [/PENGHASILAN YANG MENJADI DASAR/i, /KOMPENSASI KERUGIAN FISKAL/i, /PENGHASILAN KENA PAJAK/i, /PPh YANG TERUTANG/i, /KREDIT PAJAK TAHUN PAJAK YANG LALU/i, /PPh YANG HARUS DIBAYAR SENDIRI/i, /ANGSURAN PPh PASAL 25/i]; let k = 0;
        B.some(b => {
          if (/^Pindahkan/i.test(b.t)) return true;
          const n = X.findIndex((x, i) => i === k && x.test(b.t)); if (n >= 0) k = n + 1;
          if (k === 7) { const m = b.t.match(/1\s*\/\s*(\d{1,2})/); if (m) J.bulan = +m[1]; }
          const kiri = b.i.reduce((m, i) => (/[a-z]/i.test(i.s) || (/\)$/.test(i.s) && angka(i.s) === null) ? Math.max(m, i.x) : m), 0), a = angkaBaris(b).filter(x => x.x > kiri && !(k === 7 && x.i.s === '7'));
          if (k && a.length && J['s' + k] == null && !(a.length === 1 && a[0].i === b.i[0])) J['s' + k] = a[a.length - 1].v;
          return false;
        });
      } else if (lam === '10A') olah('L10A', B);
      else if (lam === '10B' || lam === '10C' || lam === '10D') {
        const D = J.nyata = J.nyata || {}, tanda = b => b.i.find(i => /^[xXvV✓✔√☒☑]$/.test(i.s)), n = lam === '10C' ? B.findIndex(b => /^II\.\s*PENENTUAN HARGA/i.test(b.t)) : -1;
        if (lam === '10C') olah('L10C', n < 0 ? B : B.slice(0, n)); else J['hal' + lam] = true;
        (lam === '10C' ? (n < 0 ? [] : B.slice(n)) : B).forEach(b => {
          const m = tanda(b), yt = m && b.i.find(i => /^(TIDAK|YA)$/i.test(i.s) && i.x >= m.x), v = yt ? (/^YA$/i.test(yt.s) ? 1 : 0) : null;
          if (lam === '10C') { if (v != null) D.h = v; return; }
          if (lam === '10B') { const a = b.t.match(/^([1-4])\.\s*Mengenai/i), h = b.t.match(/^([a-e])\.?\s/); if (a) { bag = a[1]; kel = ''; return; } if (h) kel = h[1]; if (v != null && bag && kel) D[bag + kel] = v; return; }
          const a = b.t.match(/^(III|II|I)\.\s*(?:IKHTISAR|PERNYATAAN)/i); if (a) { bag = a[1].toUpperCase(); return; }
          if (bag === 'III') { const d = b.t.match(/dokumen (Induk|Lokal) telah tersedia pada tanggal\s*(.*)$/i), q = d && d[2].replace(/\D/g, ''); if (q && q.length === 8) D[/induk/i.test(d[1]) ? 'tgl1' : 'tgl2'] = tanggal(`${q.slice(0, 2)}-${q.slice(2, 4)}-${q.slice(4)}`); return; }
          const P = { I: [/Struktur dan Bagan/i, /Kegiatan Usaha yang Dilakukan oleh/i, /Harta Tidak Berwujud/i, /Aktivitas Keuangan/i, /Laporan Keuangan Konsolidasi/i], II: [/Identitas dan Kegiatan/i, /Informasi Transaksi Afiliasi/i, /Penerapan Prinsip Kewajaran dan Kelaziman Usaha$/i, /Informasi Keuangan/i, /Peristiwa/i] }[bag];
          const c = m && P ? P.findIndex(x => x.test(b.t)) : -1; if (c >= 0) D[(bag === 'I' ? 'm' : 'k') + (c + 1)] = 1;
        });
      } else if (lam === '11B') {
        const D = J.pinjam = J.pinjam || {}, RT = ['rata', '', 'rp'], sampai = { A: [...F.DAFTAR.LUA.kolom.slice(0, -1), RT], M: [...F.DAFTAR.LUM.kolom, RT], 3: null }; let isi = [];
        const tutup = () => { if (sampai[bag] !== undefined) { const f = bag === '3' ? 'LU3' : 'LU' + bag, Q = beriNo(f, isi, bag !== 'M'); if (Q.length) olah(f, Q, null, sampai[bag]); } isi = []; };
        B.forEach(b => {
          const m = [[/^I\.?\s+PENGHITUNGAN EBITDA/i, 'E'], [/^A\.\s*PENGHITUNGAN SALDO/i, 'A'], [/^B\.\s*PENGHITUNGAN SALDO/i, 'M'], [/^C\.\s*PENGHITUNGAN BESARNYA/i, '-'], [/^III\.\s*PENGHITUNGAN BIAYA/i, '3'], [/^Apakah Anda mempunyai utang swasta/i, 'Q']].find(x => x[0].test(b.t));
          if (m) { tutup(); bag = m[1]; return; }
          if (bag === 'E') { const k = [/NETO KOMERSIAL/i, /PENYUSUTAN DAN AMORTISASI/i, /BEBAN PAJAK/i, /BIAYA PINJAMAN/i].findIndex(x => x.test(b.t)), v = k < 0 ? null : akhir(b); if (v) D['e' + (k + 1)] = v; return; }
          if (bag === 'Q') { const x = b.i.find(i => /^[xXvV✓✔√☒☑]$/.test(i.s)), y = x && b.i.find(i => /^(TIDAK|YA)$/i.test(i.s) && i.x >= x.x); if (y) D.ln = /^YA$/i.test(y.s) ? 1 : 0; return; }
          if (/^JUMLAH\b/i.test(b.t) && sampai[bag] !== undefined) { const a = angkaBaris(b).map(x => x.v); if (a.length) J['pj' + bag] = a; tutup(); bag = '-'; return; }
          isi.push(b);
        });
        tutup();
      } else if (lam === '14') {
        const k = B.findIndex(b => b.i.filter(i => /^\(\d{1,2}\)\s*\.?$/.test(i.s)).length >= 5), n = B.findIndex((b, i) => i > k && /^JUMLAH\b/i.test(b.t)), K = F.DAFTAR.L14.kolom, Q = beriNo('L14', n < 0 ? B : B.slice(0, n), true);
        if (Q.length) olah('L14', Q, null, [...K.slice(0, 7), ['jml', '', 'rp'], ['sisa', '', 'rp'], K[7]]);
        if (n >= 0) { const a = angkaBaris(B[n]).map(x => x.v); if (a.length) J.j14 = a; }
      } else if (lam === '13A' || lam === '13C') {
        const n = B.findIndex(b => /^JUMLAH FASILITAS/i.test(b.t)), v = n < 0 ? null : akhir(B[n]);
        olah('L' + lam, n < 0 ? B : B.slice(0, n)); if (v != null) J['f' + lam] = v;
      } else if (lam === '13B') {
        /* kotak nilainya di tengah judul dua baris, jadi angka diambil dari judul yang paling dekat */
        const D = J.f13B = J.f13B || {}; let isi = [], nilai = null, P = [];
        const tutup = () => {
          if (bag === 'A') olah('L13P', isi);
          if (bag === 'C') { const Q = beriNo('L13R', isi, true); if (Q.length) olah('L13R', Q); }
          if (/^[BD]$/.test(bag) && nilai != null && P.length) isi.forEach(b => angkaBaris(b).filter(a => a.x > nilai).forEach(a => { D[P.reduce((m, q) => (Math.abs(q[1] - b.y) < Math.abs(m[1] - b.y) ? q : m))[0]] = a.v; }));
          isi = []; nilai = null; P = [];
        };
        B.forEach(b => {
          const m = [[/^A\.?\s*DALAM HAL PERUSAHAAN/i, 'A'], [/^B\.?\s*REKAPITULASI BIAYA/i, 'B'], [/^C\.?\s*DALAM HAL PERUSAHAAN/i, 'C'], [/^D\.?\s*PENGHITUNGAN TAMBAHAN/i, 'D']].find(x => x[0].test(b.t));
          if (m) { tutup(); bag = m[1]; return; }
          const q = /^[BD]$/.test(bag) && b.i.find(i => /^NILAI \(Rp\)$/i.test(i.s)); if (q) { nilai = q.x - q.w * 2.2; return; }
          if (bag === 'B') { const t = b.t.replace(/^[a-e2]\s+/i, ''), k = [/^BIAYA PENYEDIAAN/i, /^BIAYA INSTRUKTUR/i, /^BARANG DAN/i, /^HONORARIUM/i, /^BIAYA SERTIFIKASI/i].findIndex(x => x.test(t)); if (k >= 0) P.push(['abcde'[k], b.y + 4]); else if (/^JUMLAH BIAYA TERKAIT/i.test(t)) P.push(['jml', b.y + 15]); }
          if (bag === 'D' && /^(?:[1-6]\s+)?(?:JUMLAH TAMBAHAN|40\s*%|TAMBAHAN PENG|SISA TAMBAHAN)/i.test(b.t)) P.push(['d' + (P.length + 1), b.y + 4]);
          if (bag === 'C' && /^JUMLAH TAMBAHAN/i.test(b.t)) { const v = akhir(b); if (v != null) J.f13R = v; tutup(); bag = '-'; return; }
          isi.push(b);
        });
        tutup();
      } else if (lam === '11C') {
        const n = B.findIndex(b => /^JUMLAH\b/i.test(b.t) && b.i[0].x < 400);
        olah('LUC', n < 0 ? B : B.slice(0, n)); if (n >= 0) { const a = angkaBaris(B[n]).map(x => x.v).filter(Boolean); if (a.length) J.pjC = a; }
      } else if (lam === '11A') {
        let isi = []; const tutup = () => { if (bag && bag !== 'B') olah('L11' + bag, isi); isi = []; };
        B.forEach(b => {
          const m = b.t.match(/^(IV\.A|IV\.B|III|II|IV|I|V)\.?\s+(?:DAFTAR|RINCIAN)/i);
          if (m) { tutup(); bag = { 'IV.A': 'A4', 'IV.B': 'B', IV: '' }[m[1].toUpperCase()] ?? m[1].toUpperCase(); return; }
          if (bag !== 'B') { isi.push(b); return; }
          const D = J.daerah = J.daerah || {}, sesudah = (re, akhiri) => { const i = b.i.findIndex(q => re.test(q.s)), z = akhiri ? b.i.findIndex(q => akhiri.test(q.s)) : -1; return i < 0 ? '' : b.i.slice(i + 1, z < 0 ? undefined : z).map(q => q.s).join(' ').replace(/^:\s*/, ''); };
          if (/Alamat Lokasi/i.test(b.t)) D.alamat = sesudah(/:/) || '';
          else if (/Keputusan (Perpanjangan )?Penetapan/i.test(b.t)) { const n = /Perpanjangan/i.test(b.t) ? 2 : 1; D['no' + n] = sesudah(/^Nomor$/i, /^Tanggal$/i); D['tgl' + n] = tanggal(sesudah(/^Tanggal$/i)); } else {
            const q = F.DAERAH.find(x => b.t.toLowerCase().includes(x[1].slice(0, 14))), v = akhir(b); if (v != null) { if (/^Jumlah Biaya/i.test(b.t)) J.jmlDaerah = v; else if (q) D[q[0]] = v; }
          }
        });
        tutup();
      } else if (lam === '3') {
        let isi = []; const tutup = () => { if (bag) olah('L3' + bag, isi); isi = []; };
        B.forEach(b => {
          if (/^A\.\s*PENGHASILAN DARI LUAR/i.test(b.t)) { tutup(); bag = 'A'; return; }
          if (/^B\.\s*PPh YANG/i.test(b.t)) { tutup(); bag = 'B'; return; }
          const k = bag && (/^PENGEMBALIAN\/PENGURANGAN/i.test(b.t) ? 'kembali' : /^JUMLAH KREDIT PAJAK LUAR/i.test(b.t) ? 'ln' : /^JUMLAH KREDIT/i.test(b.t) ? 'kredit' : /^KREDIT PAJAK LUAR/i.test(b.t) ? 'ln2' : /^JUMLAH\b/i.test(b.t) ? 'jml' + bag : /^Pindahkan/i.test(b.t) ? 'x' : '');
          if (k) { const v = akhir(b); if (v != null) J[k] = v; if (k.startsWith('jml')) { tutup(); bag = bag === 'A' ? '-' : '='; } return; }
          if (/^[AB]$/.test(bag)) isi.push(b);
        });
        if (/^[AB]$/.test(bag)) tutup();
      } else if (lam === '7') {
        const n = B.findIndex(b => /^JUMLAH\b/i.test(b.t));
        olah('L7', n < 0 ? B : B.slice(0, n));
        if (n >= 0) { const a = angkaBaris(B[n]), t9 = a.find(x => x.i.s === '9'), v = a.filter(x => !/^[89]$/.test(x.i.s)); if (v.length > 1) [J.k0, J.kb] = v.slice(-2).map(x => x.v); else if (v.length) J[t9 && v[0].x > t9.x ? 'kb' : 'k0'] = v[0].v; }
      } else if (lam === '8') {
        let z = '', k = '';
        B.some(b => {
          if (/^(Pindahkan|Keterangan)/i.test(b.t)) return true;
          if (/JUMLAH PPh TERUTANG/i.test(b.t)) k = 'p4'; else if (/^(?:2\s+)?PENGHASILAN KENA PAJAK$/i.test(b.t)) { z = '2'; k = ''; } else if (/^(?:3\s+)?PPh TERUTANG$/i.test(b.t)) { z = '3'; k = ''; } else if (/^Jumlah Peredaran Bruto/i.test(b.t)) k = 'p1'; else if (z && /^[ab]\.?\s/i.test(b.t)) k = 'p' + z + b.t[0].toLowerCase();
          const v = k ? akhir(b) : null; if (v != null) J[k] = v;
          return false;
        });
      } else if (lam === '9') {
        const isi = [], ganti = [{ y: -1, k: kel }]; let g = /^III/.test(kel) ? 'III' : /^II/.test(kel) ? 'II' : kel ? 'I' : '';
        B.forEach(b => {
          const u = b.t.match(/^(III|II|I)\.\s*(?:HARTA|KELOMPOK)/i), q = b.t.match(/^([A-E])\.\s*(?:Kelompok|Permanen|Tidak Permanen)/i), n = b.t.match(/(JUMLAH|SELISIH)\s+(PENYUSUTAN|AMORTISASI)\s*(FISKAL|KOMERSIAL)?/i);
          if (u) { g = u[1].toUpperCase(); return; }
          if (q) { kel = g + q[1].toUpperCase(); ganti.push({ y: b.y, k: kel }); return; }
          if (n && /^(?:[a-f]\.?\s*)?(JUMLAH|SELISIH)/i.test(b.t)) { const v = akhir(b); if (v != null && /JUMLAH/i.test(n[1])) J[(/PENY/i.test(n[2]) ? 'p' : 'a') + (/FISKAL/i.test(n[3]) ? 'F' : 'K')] = v; return; }
          if (!/^\d+\.[\s.…]*$/.test(b.t)) isi.push(b);
        });
        olah('L9', isi, y => ganti.filter(x => x.y < y).pop().k);
      }
    });
    const lb = {}, S = (f, k, saring) => ((T[f] || {}).rows || []).filter(saring || (() => true)).reduce((s, r) => s + (r[k] || 0), 0), pas = (a, b) => b == null || Math.abs(a - b) <= 2, tolak = (n, t) => h.catatan.push(`${n} ada di PDF, tetapi ${t ? 'susunan kolomnya tidak terbaca' : 'jumlah barisnya tidak sama dengan baris JUMLAH'}. Isi lampiran ini lewat Excel.`);
    if (T.L3A || T.L3B) {
      const l = { A: (T.L3A || { rows: [] }).rows, B: (T.L3B || { rows: [] }).rows, kembali: J.kembali || 0 }, n = F.jumlah3(l), rusak = (T.L3A || {}).gagal || (T.L3B || {}).gagal, i13 = ((h.rinci || {})['13'] || [])[1], ada = J.kredit ?? J.jmlB ?? i13;
      if (l.A.length || l.B.length || rusak || ada) { if (!rusak && ada != null && pas(n.a, J.jmlA) && pas(n.b, J.jmlB) && pas(n.kredit, J.kredit)) lb.L3 = l; else tolak('Lampiran 3', rusak); }
    }
    if (T.L9 && (T.L9.rows.length || J.pF || J.aF)) {
      const III = r => /^III/.test(r.kel), t = T.L9;
      if (!t.gagal && (J.pF != null || J.aF != null) && pas(S('L9', 'susut', r => !III(r)), J.pF) && pas(S('L9', 'susut', III), J.aF)) lb.L9 = { rows: t.rows, b: J.pK ?? null, e: J.aK ?? null }; else tolak('Lampiran 9', t.gagal);
    }
    if (T.L7 && (T.L7.rows.length || J.k0 || J.kb)) {
      const n = F.jumlah7(T.L7); if (!T.L7.gagal && J.k0 != null && pas(n.k0, J.k0) && pas(n.kb, J.kb ?? n.kb)) lb.L7 = { rows: T.L7.rows }; else tolak('Lampiran 7', T.L7.gagal);
    }
    if (J.p1 || J.p4) {
      const pkp = (J.p2a || 0) + (J.p2b || 0), n = F.hitung8({ bruto: J.p1, pkp }), u = n && F.hitung8({ bruto: J.p1, pkp, a2: J.p2a || 0 });
      if (n && Math.abs(n.a - (J.p2a || 0)) <= 1000 && Math.abs(u.jml - J.p4) <= 222) lb.L8 = { bruto: J.p1, pkp, a2: n.a === J.p2a ? null : J.p2a || 0 }; else h.catatan.push('Lampiran 8 ada di PDF, tetapi angkanya tidak sesuai rumus formulir. Isi lampiran ini sendiri.');
    }
    if (T.L2A || T.L2B) {
      const l = { A: (T.L2A || { rows: [] }).rows, B: (T.L2B || { rows: [] }).rows }, n = F.jumlah2(l), rusak = (T.L2A || {}).gagal || (T.L2B || {}).gagal, sama = (v, j) => (j == null ? !v : pas(v, j));
      if (l.A.length || l.B.length || rusak || J.mA || J.dA || J.uB || J.pB) {
        if (!rusak && sama(n.modal, J.mA) && sama(n.dividen, J.dA) && sama(n.utang, J.uB) && sama(n.piutang, J.pB)) { lb.L2 = l; if (n.sertaan) h.catatan.push('Jumlah penyertaan modal di Lampiran 2 Bagian B tidak ada di formulirnya, jadi bandingkan kolom itu dengan PDF.'); } else tolak('Lampiran 2', rusak);
      }
    }
    if (T.L10A || T.L10C || J.nyata) {
      const R = ['L10A', 'L10C'].map(f => { const t = T[f] || { rows: [] }; if (t.gagal && t.rows.length) { tolak(F.DAFTAR[f].label, true); return []; } return t.rows; }), D = J.nyata || {};
      if (R[0].length || R[1].length || Object.keys(D).length) {
        lb.L10 = { A: R[0], C: R[1], B: D };
        if (R[0].length || R[1].length) h.catatan.push('Lampiran 10A dan 10C tidak punya baris jumlah di formulirnya, jadi bandingkan isinya dengan PDF.');
      }
      const buta = [['10B', k => /^[1-4][a-e]$/.test(k)], ['10D', k => /^[mk][1-5]$/.test(k)]].filter(([n, re]) => J['hal' + n] && !Object.keys(D).some(re)).map(x => x[0]);
      if (buta.length && R[0].length) h.catatan.push(`Kotak centang Lampiran ${buta.join(' dan ')} tidak terbaca. Isi jawabannya sendiri.`);
    }
    if (T.L14 && (T.L14.rows.length || T.L14.gagal)) {
      const t = T.L14, R = t.rows.map(({ jml, sisa, ...r }) => r), n = F.hitung14({ rows: R.map(r => ({ ...r, lewat: 0 })) }, h.tahun), b = (J.j14 || [])[1] || 0;
      if (t.gagal || !J.j14 || !pas(n.sisa, J.j14[0]) || !pas(S('L14', 'jml'), n.pakai) || !pas(S('L14', 'lewat'), b)) tolak('Lampiran 14', t.gagal);
      else {
        /* angka lewat 4 tahun disimpan hanya bila berbeda dari hitungan */
        if (pas(n.lewat, b)) R.forEach(r => { r.lewat = 0; }); else h.catatan.push('Sisa lebih yang lewat 4 tahun di Lampiran 14 tidak sama dengan hitungan aplikasi. Periksa tahun dan jumlahnya.');
        lb.L14 = { rows: R };
      }
    }
    if (T.L13A || T.L13P || T.L13R || T.L13C || J.f13B) {
      const l = { A: [], P: [], R: [], C: [], B: {} }, D = J.f13B || {}, satu = (f, k, j, n) => { const t = T[f] || { rows: [] }; if (!t.rows.length && !t.gagal && !j) return []; if (t.gagal || j == null || !pas(S(f, k), j)) { tolak(n, t.gagal); return []; } return t.rows; };
      l.A = satu('L13A', 'jumlah', J.f13A, 'Lampiran 13A'); l.R = satu('L13R', 'tambahan', J.f13R, 'Lampiran 13B Bagian C'); l.C = satu('L13C', 'fasil', J.f13C, 'Lampiran 13C');
      if ((T.L13P || {}).gagal) tolak('Lampiran 13B Bagian A', true); else l.P = (T.L13P || { rows: [] }).rows;
      const v = F.VOKASI.reduce((t, [k]) => t + (D[k] || 0), 0);
      if (v || D.jml) { if (pas(v, D.jml ?? null) && D.jml != null) F.VOKASI.forEach(([k]) => { if (D[k]) l.B[k] = D[k]; }); else tolak('Lampiran 13B Bagian B'); }
      if (l.R.length) {
        if (D.d2) l.B.lalu = D.d2;
        const p = ((h.rinci || {})['9'] || [])[1]; if (D.d4 != null && (p == null || Math.abs(Math.max(0, p) * 0.4 - D.d4) > 400)) l.B.d4 = D.d4;
        const n = F.hitung13(l, h.rinci); if (D.d5 != null && Math.abs((n.d5 ?? D.d5) - D.d5) > 400) h.catatan.push('Lampiran 13B Bagian D angka 5 tidak sesuai rumus formulir. Yang dipakai hitungan aplikasi.');
      }
      if (l.A.length || l.P.length || l.R.length || l.C.length || Object.keys(l.B).length) lb.L13 = l;
    }
    if (T.L5A || T.L5B || J.lima) {
      const R = f => (T[f] || { rows: [] }).rows, rusak = k => (T[k] || {}).gagal, D = J.lima || {}, dekat = (a, b, n = 2) => Math.abs((a || 0) - (b || 0)) <= n, jml = k => (D[k] || {})[13], jb = k => F.NAMA_BULAN.reduce((t, _, i) => t + ((D[k] || {})[i + 1] || 0), 0);
      const l = { A: [], T: [], P: [], B: {} };
      if (rusak('L5A')) tolak('Lampiran 5 Bagian A', true); else l.A = R('L5A');
      const isi = Object.keys(D).some(k => Object.values(D[k]).some(Boolean));
      if (R('L5B').length || rusak('L5B') || isi) {
        const T5 = R('L5B').map(({ rata, ...r }) => r), n = F.hitung5({ T: T5, P: [], B: {} });
        if (rusak('L5B') || !n.tku.every((t, i) => dekat(t.jumlah, R('L5B')[i].rata)) || !dekat(n.bruto, jml('bruto')) || !n.bulan.every((b, i) => dekat(b.bruto, (D.bruto || {})[i + 1]))) tolak('Lampiran 5 Bagian B', rusak('L5B'));
        else {
          l.T = T5;
          if (!['setor', 'potong'].every(k => dekat(jb(k), jml(k))) || !dekat(jml('selisih'), (jml('terutang') || 0) - (jml('setor') || 0) - (jml('potong') || 0))) h.catatan.push('PPh final di Lampiran 5 Bagian B tidak terbaca atau jumlahnya tidak sama. Isi PPh final yang sudah dibayar sendiri.');
          else {
            l.P = F.NAMA_BULAN.map((bl, i) => ({ bl, setor: (D.setor || {})[i + 1] || 0, potong: (D.potong || {})[i + 1] || 0 })).filter(r => r.setor || r.potong);
            if (D.lalu && D.lalu[13] != null || (D.karena || {})[13]) l.B.lalu = (D.lalu || {})[13] || 0;
            if (!dekat(jml('terutang'), n.terutang, 1000)) h.catatan.push('PPh final terutang di Lampiran 5 tidak sama dengan 0,5% dari peredaran brutonya. Yang dipakai hitungan 0,5%.');
          }
        }
      }
      if (l.A.length || l.T.length) lb.L5 = l;
    }
    if (T.LUA || T.LUM || T.LU3 || T.LUC || J.pinjam) {
      const R = f => (T[f] || { rows: [] }).rows, rusak = k => (T[k] || {}).gagal, l = { A: [], M: [], C: [], B: { ...(J.pinjam || {}) } }, dekat = (a, b, n) => Math.abs(a - b) <= n + 2, S1 = (rows, k) => rows.reduce((t, r) => t + (r[k] || 0), 0), saldo = r => S1(F.BULAN12.map(([k]) => ({ v: r[k] })), 'v');
      /* banyaknya bulan dibaca dari jumlah saldo dibagi rata-ratanya */
      const satu = [...R('LUA'), ...R('LUM')].find(r => r.rata && saldo(r)), bulan = satu ? Math.min(12, Math.max(1, Math.round(saldo(satu) / satu.rata))) : 12; if (bulan !== 12) l.B.bulan = bulan;
      const cocok = (f, q) => R(f).every(r => dekat(saldo(r) / bulan, r.rata, 1)) && J['pj' + q] && dekat(S1(R(f), 'rata'), J['pj' + q][J['pj' + q].length - 1], R(f).length), bersih = ({ rata, ...r }) => r;
      if (R('LUA').length || rusak('LUA')) {
        const t = R('LU3'), j3 = J.pj3 || [];
        if (rusak('LUA') || !cocok('LUA', 'A')) tolak('Lampiran 11B Bagian II.A', rusak('LUA'));
        else {
          l.A = R('LUA').map(r => ({ ...bersih(r), bunga: 0 }));
          const ada = t.map((r, i) => { const k = l.A.findIndex((a, n) => a.boleh === undefined && a.nama.toLowerCase() === r.nama.toLowerCase()); if (k >= 0) Object.assign(l.A[k], { bunga: r.bunga, boleh: r.boleh }); return k >= 0; });
          if (rusak('LU3') || (t.length || j3.length) && (!ada.every(Boolean) || !dekat(S1(t, 'bunga'), j3[1] || 0, 0) || t.some(r => !dekat(r.boleh + r.tidak, r.bunga, 0)))) { l.A.forEach(r => { r.bunga = 0; delete r.boleh; }); h.catatan.push('Lampiran 11B Bagian III tidak terbaca atau jumlahnya tidak sama. Isi biaya pinjamannya sendiri.'); }
        }
      }
      if (R('LUM').length || rusak('LUM')) { if (rusak('LUM') || !cocok('LUM', 'M')) tolak('Lampiran 11B Bagian II.B', rusak('LUM')); else l.M = R('LUM').map(bersih); }
      if (R('LUC').length || rusak('LUC')) { const n = Object.values(F.jumlahLU({ C: R('LUC') })).filter(Boolean); if (rusak('LUC') || !J.pjC || n.length !== J.pjC.length || n.some((v, i) => !dekat(v, J.pjC[i], 0))) tolak('Lampiran 11C', rusak('LUC')); else l.C = R('LUC'); }
      if (l.A.length || l.M.length || l.C.length || Object.keys(l.B).length) lb.LU = l;
    }
    if (T.L4A || T.L4B) {
      const l = { A: (T.L4A || { rows: [] }).rows, B: (T.L4B || { rows: [] }).rows }, n = F.jumlah4(l), rusak = (T.L4A || {}).gagal || (T.L4B || {}).gagal;
      if (l.A.length || l.B.length || rusak || J.fA || J.fB) { if (!rusak && (!l.A.length || J.fA != null) && (!l.B.length || J.fB != null) && pas(n.dpp, J.fA) && pas(n.pph, J.fP) && pas(n.bruto, J.fB)) lb.L4 = l; else tolak('Lampiran 4', rusak); }
    }
    if ([1, 4, 5, 6, 7].some(k => J['s' + k])) {
      const [s1, s2, s3, s4, s5, s6, s7] = [1, 2, 3, 4, 5, 6, 7].map(k => J['s' + k] || 0), bulan = J.bulan || 12, dekat = (a, b) => Math.abs(a - b) <= 2;
      if ((dekat(s3, s1 - s2) || (s1 < s2 && !s3) || (s3 % 1000 === 0 && Math.abs(s1 - s2 - s3) < 1000)) && dekat(s6, s4 - s5) && dekat(s7, Math.max(0, s6) / bulan)) lb.L6 = { dasar: s1, rugi: s2, pph: s4, kredit: s5, bulan }; else h.catatan.push('Lampiran 6 ada di PDF, tetapi angkanya tidak sesuai rumus formulir. Isi lampiran ini sendiri.');
    }
    {
      const K = ['I', 'II', 'III', 'A4', 'V'], D = J.daerah || {}, isiD = Object.values(D).some(Boolean), rusak = K.filter(k => (T['L11' + k] || {}).gagal), l = Object.fromEntries(K.map(k => [k, rusak.includes(k) ? [] : (T['L11' + k] || { rows: [] }).rows]));
      rusak.forEach(k => tolak(F.DAFTAR['L11' + k].label, true));
      const cocokD = !isiD || pas(F.jumlahDaerah(D), J.jmlDaerah); if (!cocokD) tolak('Lampiran 11A Bagian IV.B', false);
      if (K.some(k => l[k].length) || (isiD && cocokD)) { lb.L11 = { ...l, B: cocokD ? D : {} }; h.catatan.push('Lampiran 11A tidak punya baris jumlah di formulirnya, jadi bandingkan isinya dengan PDF.'); }
    }
    if (Object.keys(lb).length) h.lb = lb;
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
    /* rugi menjadi nol, dan pembulatan ke bawah dalam ribuan boleh sudah dipakai di angka 9 */
    if (n7 != null) { const v = n7 - (n8 || 0), b = v < 0 && n9 === 0 ? 0 : v; cek(h, 'Penghasilan kena pajak = neto fiskal - kompensasi rugi', n9 != null && b - n9 > 0 && b - n9 < 1000 ? n9 : b, n9); }
    if (n9 != null && n12 != null) h.cek.push({ nama: 'PPh terutang tidak lebih dari 22% penghasilan kena pajak', ok: n12 <= Math.max(0, n9) * 0.22 + 2, kiri: n12, kanan: Math.max(0, n9) * 0.22 });
    bacaRinciBadan(h, L);
    bacaL1(h, L);
    bacaLampiranBadan(h, L);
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
  /* PDF yang sama terunggah dua kali cukup satu kartu; normal dan pembetulan tetap dua */
  function tanpaDobel(L) {
    const isi = p => JSON.stringify(Object.entries(p.nilai || {}).filter(([, v]) => v != null).sort()), kosong = p => isi(p) === '[]';
    const wakil = (a, b) => a.jenis === b.jenis && a.masa === b.masa && a.tahun === b.tahun && a.pb === b.pb && (!b.bpe || a.bpe === b.bpe) && (kosong(b) ? !!b.bpe : isi(a) === isi(b));
    return L.filter((p, i) => !L.some((q, j) => j !== i && wakil(q, p) && (j < i || !wakil(p, q))));
  }
  const samaNpwp = (a, b) => { const n = v => { const t = String(v || '').replace(/\D/g, ''); return t.length === 15 ? `0${t}` : t.slice(0, 16); }; return n(a) === n(b); };

  /* ---------- bukti setor (BPN) ----------
     Bentuknya berbeda-beda di tiap bank, jadi yang dicari labelnya, bukan letaknya. Yang tidak ketemu dibiarkan kosong. */
  function pajakDariKap(kap, kjs) {
    if (/^[35]/.test(kjs || '')) return null; /* STP, SKP, dan sejenisnya bukan setoran masa */
    if (kap === '411128') return kjs === '420' ? 'PPh final 0,5%' : 'PPh 4(2)';
    if (kap === '411126') return kjs === '200' ? 'PPh 29' : kjs === '100' ? 'PPh 25' : null;
    if (kap === '411211') return /^9/.test(kjs || '') ? null : kjs === '101' || kjs === '102' ? 'PPN JLN' : 'PPN';
    return { 411121: 'PPh 21', 411122: 'PPh 22', 411124: 'PPh 23', 411127: 'PPh 26' }[kap] || null;
  }
  /* 02022026 dan 0202-2026 = Februari 2026; 01122025 = satu tahun, masa 0 */
  function masaSetor(s) {
    const t = rapi(s), a = t.match(/(?:^|\D)(0[1-9]|1[0-2])\s*[-/ ]?\s*(0[1-9]|1[0-2])\s*[-/ ]?\s*(20\d{2})(?!\d)/) || t.match(/^(0[1-9]|1[0-2])\s*[-/]?\s*(0[1-9]|1[0-2])$/);
    if (a) return { masa: a[1] === a[2] ? +a[1] : 0, tahun: +a[3] || 0 };
    return masaDari(t);
  }
  function bacaSetor(items) {
    const L = baris(items), T = L.map(b => b.t), semua = T.join('\n');
    const sisa = pola => { /* isi di kanan label, atau baris di bawahnya kalau kanannya kosong */
      for (let i = 0; i < T.length; i++) { const m = pola.exec(T[i]); if (m) { const s = T[i].slice(m.index + m[0].length).replace(/^[\s:.)-]+/, ''); return s || T[i + 1] || ''; } }
      return ''; };
    const uang = s => { const L2 = [...String(s).matchAll(/(?:^|[\s:Rp.])(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\d{4,})(?![\d.,]*\d)/g)].map(m => angka(m[1])).filter(v => v > 0); return L2.length ? L2[L2.length - 1] : null; };
    const npwp = ((sisa(/\bNPWP\b(?:\s*(?:16|15)\s*digit)?/i).match(/\d[\d.\- ]{13,26}\d/) || [''])[0]).replace(/\D/g, '');
    const kode = s => (String(s).toUpperCase().match(/(?<![A-Z0-9])[A-Z0-9]{16}(?![A-Z0-9])/g) || []).find(k => /\d/.test(k) && k !== npwp) || '';
    let ntpn = '';
    T.forEach((t, i) => { if (ntpn) return; const m = /\bNTPN\b|Nomor Transaksi Penerimaan Negara/i.exec(t); if (m) ntpn = kode(t.slice(m.index + m[0].length)) || kode(T[i + 1] || ''); });
    let tgl = '';
    for (const p of [/tanggal\s*(?:dan|\/|&)?\s*(?:jam|waktu)?\s*(?:bayar|pembayaran|setor|penyetoran|transaksi)/i, /tgl\.?\s*(?:\/?\s*jam)?\s*(?:bayar|pembayaran|setor|transaksi|trx)/i, /(?:waktu|tanggal|tgl\.?)\s*(?:penerimaan|terima|buku)/i]) tgl = tgl || tanggal(sisa(p));
    const thn = +(sisa(/tahun\s*pajak/i).match(/20\d{2}/) || [0])[0], ms = masaSetor(sisa(/masa\s*(?:\/\s*tahun\s*)?pajak|masa\s*setoran/i)), M = { masa: ms.masa, tahun: ms.tahun || thn };
    const nilai1 = uang(sisa(/(?:jumlah|nilai|total)\s*(?:setoran|setor|pembayaran|bayar|disetor|nominal)|nominal/i)) || uang(sisa(/\b(?:jumlah|total)\b/i));
    /* satu bukti bisa memuat beberapa kode akun pajak: tiap baris tabel yang punya kode dan nilai jadi satu setoran */
    const pol = /(?<!\d)(41[1-9]\d{3})(?!\d)(?:\s*[-/ ]?\s*(\d{3})(?![\d.,]))?/;
    let R = T.map(t => { const m = pol.exec(t); if (!m) return null; const s = t.slice(m.index + m[0].length), q = masaSetor(s); return { kap: m[1], kjs: m[2] || '', nilai: uang(s.replace(/(?:^|\s)(?:0[1-9]|1[0-2]){2}[-/ ]?20\d{2}(?=\s|$)/g, ' ')), masa: q.tahun ? q.masa : M.masa, tahun: q.tahun || M.tahun }; }).filter(r => r && r.nilai > 0);
    if (!R.length) { const m = pol.exec(semua); if (m) R = [{ kap: m[1], kjs: m[2] || (sisa(/kode\s*jenis\s*setoran|\bKJS\b/i).match(/(?<!\d)\d{3}(?!\d)/) || [''])[0], nilai: nilai1, ...M }]; }
    return { ada: /\bNTPN\b|penerimaan negara|bukti\s*(?:setor|bayar)|kode\s*billing/i.test(semua), npwp, ntpn, tgl, rows: R.map(r => ({ ...r, pajak: pajakDariKap(r.kap, r.kjs) })) };
  }

  root.BacaSpt = Object.freeze({ angka, tanggal, masaDari, baca, pasangkan, tanpaDobel, samaNpwp, bacaSetor, pajakDariKap });
})(typeof window !== 'undefined' ? window : globalThis);
