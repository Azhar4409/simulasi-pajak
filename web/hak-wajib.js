/* Hak dan kewajiban pajak per transaksi: akun + jenis transaksi menentukan jenis pajak dan tarifnya,
   lalu pajak seharusnya dibandingkan dengan pajak yang sudah dijurnal. Tidak membuat jurnal dan tidak menyimpan apa pun.
   Status baris: pasti (dihitung), tanya (isi akunnya bercampur, menunggu dipilih orang), kecuali (dikeluarkan dengan alasan).
   Hanya baris "pasti" yang dijumlahkan. */
(root => {
  'use strict';
  const bulat = v => Math.round(v);
  /* t = tarif persen; 0 berarti tetap dilaporkan tetapi pajaknya nol; null berarti dihitung di tempat lain */
  const JENIS = [
    { k: '21', g: 'wajib', pj: 'PPh 21', n: 'PPh 21: gaji, upah, honor orang pribadi', t: null },
    { k: '23j', g: 'wajib', pj: 'PPh 23', n: 'PPh 23: jasa 2%', t: 2 },
    { k: '23s', g: 'wajib', pj: 'PPh 23', n: 'PPh 23: sewa alat atau kendaraan 2%', t: 2 },
    { k: '23b', g: 'wajib', pj: 'PPh 23', n: 'PPh 23: bunga atau royalti 15%', t: 15 },
    { k: '42s', g: 'wajib', pj: 'PPh 4(2)', n: 'PPh 4(2): sewa tanah atau bangunan 10%', t: 10 },
    { k: '42k1', g: 'wajib', pj: 'PPh 4(2)', n: 'PPh 4(2): konstruksi, usaha kecil bersertifikat 1,75%', t: 1.75 },
    { k: '42k2', g: 'wajib', pj: 'PPh 4(2)', n: 'PPh 4(2): konstruksi, usaha menengah atau besar 2,65%', t: 2.65 },
    { k: '42k3', g: 'wajib', pj: 'PPh 4(2)', n: 'PPh 4(2): konstruksi, tanpa sertifikat 4%', t: 4 },
    { k: '42k4', g: 'wajib', pj: 'PPh 4(2)', n: 'PPh 4(2): konsultan konstruksi bersertifikat 3,5%', t: 3.5 },
    { k: '42k5', g: 'wajib', pj: 'PPh 4(2)', n: 'PPh 4(2): konsultan konstruksi tanpa sertifikat 6%', t: 6 },
    { k: '22', g: 'wajib', pj: 'PPh 22', n: 'PPh 22', t: null, dalam: 1 },
    { k: '26', g: 'wajib', pj: 'PPh 26', n: 'PPh 26: dibayar ke luar negeri 20%', t: 20 },
    { k: 'ppn', g: 'jual', pj: 'PPN keluaran', n: 'PPN keluaran', t: null },
    { k: 'eks', g: 'jual', pj: 'PPN keluaran', n: 'Ekspor, PPN 0%', t: 0 },
    { k: 'tdk', g: 'jual', pj: 'PPN keluaran', n: 'PPN tidak dipungut atau dibebaskan', t: 0 },
    { k: 'h23', g: 'hak', pj: 'PPh 23 dipotong pelanggan', n: 'PPh 23 dipotong pelanggan 2%', t: 2 },
    { k: 'h22', g: 'hak', pj: 'PPh 22 dipungut pihak lain', n: 'PPh 22 dipungut instansi atau BUMN 1,5%', t: 1.5 },
    { k: 'h00', g: 'hak', pj: 'PPh dipotong pihak lain', n: 'PPh dipotong pihak lain', t: null, dalam: 1 },
    { k: 'tidak', g: '', pj: '', n: 'Tidak kena pajak', t: null }
  ];
  const J = Object.fromEntries(JENIS.map(j => [j.k, j]));
  const KOL = { 'PPh 21': '21', 'PPh 23': '23', 'PPh 4(2)': '42', 'PPh 22': '22', 'PPh 26': '26' };
  const pilihan = g => JENIS.filter(j => !j.dalam && (j.g === g || j.k === 'tidak')).map(j => [j.k, j.n]);

  const BANGUNAN = /\b(ruko|rukan|toko|kios|gudang|kantor|gedung|rumah|tanah|lahan|bangunan|pabrik|ruang(an)?|tempat|parkir|apartemen|mess|lapak|gerai|workshop)\b/i;
  const ALAT = /\b(mobil|motor|truk|truck|pick ?up|kendaraan|forklift|alat|mesin|genset|excavator|ekskavator|crane|molen|scaffolding|steger|komputer|laptop|printer|fotokopi|tenda|peralatan|kontainer|container)\b/i;
  const GAJI = /^(5311-|5050-0[124]|5051-0[12]|5101-01)/;
  /* akun beban dan aset yang tidak pernah menjadi objek potong */
  const BUKAN = /^(500[89]|50(21|32|58|90|99)|5001-05|5(314|318|405|409|421|499)|15(22|24|30|51|99)|5399-0[124]|5322-02|5312)/;
  const BUKAN_NAMA = /bpjs|asuransi|penyusutan|amortisasi|persediaan|\bretur\b|potongan|\bpph\b|^pajak\b|\b(beban|biaya|by\.?|denda) pajak\b|denda|sanksi|sumbangan|donasi/i;
  const OBJEK = /^(5|1421|15)/;
  const KATA = /\b(sewa|konsultan|jasa|honor|komisi|fee|kontraktor|subkon\w*|borongan|maklon|upah|tukang|renovasi)\b/i;
  const KATA_BUKAN = /jasa giro|\bbunga\b|\badm(in|inistrasi)?\b|biaya transfer/i;

  /* jenis pajak bawaan satu akun beban: kode jenis, '?' bila isinya bisa bercampur, '' bila tidak berobjek.
     nama = nama akun klien (kalau ada), karena akun klien sering lebih rinci daripada akun aplikasinya */
  function bawaan({ app, nama = '', ci = {} }) {
    const a = String(ci.a || app);
    if (!OBJEK.test(app) && !OBJEK.test(a)) return '';
    /* satu akun untuk upah sekaligus belanja barang: tidak bisa disamaratakan */
    if (/\b(upah|gaji|jasa|sewa|honor)\b/i.test(nama) && /\b(bahan|barang|material|keperluan|sparepart|suku cadang)\b/i.test(nama)) return '?';
    if (GAJI.test(a)) return '21';
    if (BUKAN.test(a) || BUKAN_NAMA.test(nama)) return '';
    if (/\bsewa\b/i.test(nama)) {
      const b = BANGUNAN.test(nama), l = ALAT.test(nama);
      if (b !== l) return b ? '42s' : '23s';
    }
    if (/\bbunga\b/i.test(nama) && /\b(bank|kur|kredit lokal|time loan)\b/i.test(nama)) return ''; /* bunga ke bank tidak dipotong: Pasal 23 ayat (4) huruf a */
    if (/maklon/i.test(nama)) return '23j';
    if (/subkon|kontraktor|borongan/i.test(nama)) return '?';
    if (/\b(gaji|honor(arium)?|lembur|thr)\b/i.test(nama)) return '21';
    const t = String(ci.pph || ''), kop = String(ci.kop || '');
    const satu = /^\d\d-\d{3}-\d\d$/.test(kop) && !/\/ ?PPh|PPh 26|bila tenaga/i.test(t.replace(/PPh 26 bila ke luar negeri/, ''));
    if (satu) {
      if (/^21-/.test(kop)) return '21';
      if (/^24-104-18/.test(kop)) return '?'; /* komisi: marketplace memotong sendiri, perantara lain dipotong perusahaan */
      if (/^24-102/.test(kop)) return '?'; /* bunga: ke bank tidak dipotong, ke pihak lain dipotong */
      if (/^24-100/.test(kop)) return '23s';
      if (/^24-10[13]/.test(kop)) return '23b';
      if (/^24-104/.test(kop)) return '23j';
      if (/^28-403/.test(kop)) return '42s';
    }
    if (/^5313-02$/.test(a)) return '23j';
    if (/PPh (2[1236]|4\(2\))/.test(t)) return '?';
    if (/\b(sewa|jasa|konsultan|komisi|fee)\b/i.test(nama)) return '?';
    return '';
  }
  /* penjualan: PPN keluaran, ekspor, atau tidak dipungut */
  const bawaanJual = app => (!/^40(0[1-4]|1)/.test(app) ? '' : /^(4003-|4004-04)/.test(app) ? 'eks' : app === '4002-05' ? 'tdk' : 'ppn');
  const bawaanHak = ({ app, nama = '' }) => (/^4004-0[12]$|^4002-0[36]$/.test(app) || (/^400[14]/.test(app) && /\bjasa\b/i.test(nama) && app !== '4004-03' && app !== '4004-04') ? '?' : '');

  const tarif = (k, tgl) => {
    const P = root.PajakInti;
    if (k === 'ppn') { const p = P && P.ppn(tgl); return p ? p.tarif * p.frac : 11; }
    const kop = { '23j': '24-104-01', '23s': '24-100-02', '23b': '24-102-01', '42s': '28-403-02' }[k];
    const v = kop && P ? P.tarifKop(kop, tgl) : null;
    return v == null ? J[k].t : v;
  };
  /* jenis dari pajak yang sudah dicatat: tarif yang paling dekat dengan yang dipakai */
  function dariTarif(pj, persen, utama) {
    const L = JENIS.filter(j => j.pj === pj);
    if (L.length < 2 || !(persen > 0)) return L.some(j => j.k === utama) ? utama : (L[0] || {}).k;
    const sah = L.slice().sort((a, b) => Math.abs(a.t - persen) - Math.abs(b.t - persen))[0];
    return L.some(j => j.k === utama && Math.abs(j.t - sah.t) < 0.001) ? utama : sah.k;
  }

  /* docs: [{id,tgl,vch,nama,ket,auto,balik,kor,hkw,ke,
       L:[{key,kode,nm,app,ci:{a,pph,kop},v}]            v = debit dikurangi kredit per akun (akun klien bila ada)
       T:{21,23,42,22,26}                                 pajak yang dijurnal di transaksi itu
       ppnK:{dasar,ppn}, ppnM:{dasar,ppn}, bebasPpn       PPN yang dicatat; bebasPpn = barangnya ditandai tanpa PPN
       form:{pphJ,persen,dasar}|null, g21:{app:pajak|null}, dipotong:[{k,v,dasar}]}] */
  function susun({ docs, peta = {}, trx = {}, pkp = null, pkpTgl = '' }) {
    const ada = new Set(docs.map(x => x.id)), rows = [], lepas = [], akun = new Map(), kolam = new Map(), jumlahKe = new Map();
    const tujuan = x => { const k = (trx[x.id] || {}).ke || x.ke; return k && k !== x.id && ada.has(k) ? k : null; };
    const catat = (key, l, dasar) => {
      let r = akun.get(key);
      if (!r) akun.set(key, r = { key, g: key.startsWith('p|') ? 'jual' : key.startsWith('h|') ? 'hak' : 'wajib', kode: l.kode, nm: l.nm, app: l.app, bawaan: dasar, n: 0, v: 0 });
      r.n += 1; r.v += Math.abs(l.v);
    };
    const putus = (x, key) => ((trx[x.id] || {}).p || {})[key];

    docs.forEach(x => {
      if (x.auto || x.hkw) return;
      const nama = x.nama || (trx[x.id] || {}).nama || '', dasarRow = l => ({ doc: x.id, tgl: x.tgl, vch: x.vch, nama, namaIsi: !x.nama && !!nama, ket: x.ket, kode: l.kode, nm: l.nm, app: l.app });
      /* pemakaian biaya dibayar di muka atau persediaan bukan pembayaran baru */
      let muka = x.L.reduce((s, l) => s + (/^1(40|421)/.test(l.app) && l.v < 0 ? -l.v : 0), 0);
      const L = [];
      x.L.forEach(l => {
        if (!OBJEK.test(l.app) || /^15(22|24|30)/.test(l.app)) return;
        let v = l.v;
        if (v < 0 && !(x.balik || x.kor)) return;
        if (v > 0 && muka > 0 && /^5/.test(l.app)) { const p = Math.min(v, muka); v -= p; muka -= p; }
        if (Math.abs(v) >= 0.5) L.push({ ...l, v });
      });
      const R = L.map(l => {
        const b = bawaan({ app: l.app, nama: l.nm, ci: l.ci }), p = putus(x, l.key), r = { ...dasarRow(l), id: `${x.id}|${l.key}`, key: l.key, g: 'wajib', dasar: l.v, bawaan: b };
        catat(l.key, l, b);
        if (p) return { ...r, k: p.k, al: p.al || '', st: p.k === 'tidak' ? 'kecuali' : 'pasti', sendiri: 1 };
        if (x.form && x.form.pphJ) return { ...r, k: dariTarif(x.form.pphJ, x.form.persen, peta[l.key] || b), st: 'pasti' };
        if (peta[l.key]) return { ...r, k: peta[l.key], st: peta[l.key] === 'tidak' ? 'bukan' : 'pasti', dipeta: 1 };
        if (b === '?') return { ...r, k: '', st: 'tanya', sebab: 'campur' };
        if (b) return { ...r, k: b, st: 'pasti' };
        const m = BUKAN.test(String((l.ci || {}).a || l.app)) || BUKAN_NAMA.test(l.nm) || KATA_BUKAN.test(x.ket) ? null : String(x.ket || '').match(KATA);
        return m ? { ...r, k: '', st: 'tanya', sebab: 'kata', kata: m[0].toLowerCase() } : { ...r, k: '', st: 'bukan' };
      });
      if (x.form && x.form.dasar && R.length === 1) R[0].dasar = x.form.dasar;
      R.forEach(r => { r.g21 = (x.g21 || {})[r.app]; });
      rows.push(...R);
      kolam.set(x.id, { x, R, T: { ...(x.T || {}) } });

      /* ----- PPN keluaran ----- */
      const jual = x.L.filter(l => /^40(0[1-4]|1)/.test(l.app)), oms = -jual.reduce((s, l) => s + l.v, 0), k = x.ppnK || {}, U = jual.slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
      const wajibPpn = pkp !== false && !(pkpTgl && x.tgl < pkpTgl);
      jual.forEach(l => { const b = bawaanJual(l.app); if (b) catat('p|' + l.key, l, b); });
      if (Math.abs(+k.ppn || 0) >= 0.5) {
        const l = U || { key: '2191-01', kode: '2191-01', nm: 'Utang PPN', app: '2191-01', v: 0 }, r = { ...dasarRow(l), id: `${x.id}|p|${l.key}`, key: 'p|' + l.key, g: 'jual', k: 'ppn', st: 'pasti' };
        const penuh = U && x.jurnal ? bulat(oms * tarif('ppn', x.tgl) / 100) : null;
        rows.push(penuh !== null && Math.abs(oms) >= 0.5 ? { ...r, dasar: oms, dij: k.ppn, seh: Math.abs(penuh - k.ppn) <= 2 ? k.ppn : penuh } : { ...r, dasar: k.dasar, dij: k.ppn, seh: k.ppn });
      } else if (wajibPpn && U && Math.abs(oms) >= 0.5) {
        const key = 'p|' + U.key, p = putus(x, key), b = peta[key] || bawaanJual(U.app), r = { ...dasarRow(U), id: `${x.id}|${key}`, key, g: 'jual', dasar: oms, dij: 0 };
        if (p) rows.push({ ...r, k: p.k, al: p.al || '', st: p.k === 'tidak' ? 'kecuali' : 'pasti', sendiri: 1 });
        else if (x.bebasPpn && !peta[key]) rows.push({ ...r, k: '', st: 'tanya', sebab: 'tanpaPpn' });
        else if (b === 'ppn' && pkp !== true && !peta[key]) rows.push({ ...r, k: '', st: 'tanya', sebab: 'pkp' });
        else if (b && b !== 'tidak') rows.push({ ...r, k: b, st: 'pasti' });
      }

      /* ----- hak: PPN masukan dan PPh yang dipotong pihak lain ----- */
      const m = x.ppnM || {};
      if (Math.abs(+m.ppn || 0) >= 0.5) {
        const l = x.L.filter(z => /^(5|14(?!23)|15|16)/.test(z.app)).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0] || { key: '1423-01', kode: '1423-01', nm: 'PPN Masukan', app: '1423-01' };
        rows.push({ ...dasarRow(l), id: `${x.id}|m|${l.key}`, key: 'm|' + l.key, g: 'hak', pj: 'PPN masukan', k: 'ppnm', st: 'pasti', dasar: m.dasar, seh: m.ppn, dij: m.ppn });
      }
      const D = (x.dipotong || []).filter(d => Math.abs(d.v) >= 0.5), kh = U && 'h|' + U.key, bh = U ? bawaanHak({ app: U.app, nama: U.nm }) : '';
      if (bh) catat(kh, U, bh);
      const ph = U && putus(x, kh), jh = ph ? ph.k : U && peta[kh];
      if (D.length) D.forEach((d, i) => {
        const l = U || { key: d.app, kode: d.app, nm: d.nm, app: d.app }, kj = d.k, dasar = d.dasar || (U && oms) || null, seh = !i && jh === kj && dasar ? bulat(dasar * J[kj].t / 100) : d.v;
        rows.push({ ...dasarRow(l), id: `${x.id}|h|${l.key}|${i}`, key: 'h|' + l.key, g: 'hak', k: kj, st: 'pasti', dasar, seh, dij: d.v });
      });
      else if (U && oms >= 0.5 && (bh || jh)) {
        const r = { ...dasarRow(U), id: `${x.id}|${kh}`, key: kh, g: 'hak', dasar: oms, dij: 0 };
        if (ph) rows.push({ ...r, k: ph.k, al: ph.al || '', st: ph.k === 'tidak' ? 'kecuali' : 'pasti', sendiri: 1 });
        else if (jh) { if (jh !== 'tidak') rows.push({ ...r, k: jh, st: 'pasti' }); }
        else rows.push({ ...r, k: '', st: 'tanya', sebab: 'potong' });
      }
    });

    /* pajak yang dijurnal terpisah dipasangkan ke transaksi asalnya */
    docs.forEach(x => {
      const ke = tujuan(x), T = x.T || {};
      if (!ke || !kolam.has(ke)) return;
      const milik = kolam.get(x.id);
      if (milik && milik.R.some(r => r.st === 'pasti') && !(trx[x.id] || {}).ke) return;
      const K = kolam.get(ke);
      Object.keys(KOL).forEach(pj => { const c = KOL[pj]; if (T[c]) { K.T[c] = (K.T[c] || 0) + T[c]; if (milik) milik.T[c] = 0; } });
      if (x.ppnK && x.ppnK.ppn) {
        const r = rows.find(z => z.doc === ke && z.g === 'jual');
        if (r) { r.dij = (r.dij || 0) + x.ppnK.ppn; const i = rows.findIndex(z => z.doc === x.id && z.g === 'jual'); if (i >= 0) rows.splice(i, 1); }
      }
      if (!x.hkw) jumlahKe.set(ke, (jumlahKe.get(ke) || 0) + 1);
    });
    docs.filter(x => (x.auto || x.hkw) && !tujuan(x)).forEach(x => kolam.set(x.id, { x, R: [], T: { ...(x.T || {}) } }));

    kolam.forEach(({ x, R, T }) => Object.keys(KOL).forEach(pj => {
      const v = +T[KOL[pj]] || 0;
      let L = R.filter(r => r.st === 'pasti' && J[r.k] && J[r.k].pj === pj);
      if (Math.abs(v) < 0.5) return;
      if (!L.length) { /* jurnalnya sendiri yang menunjukkan jenis pajaknya */
        const c = R.filter(r => r.st === 'tanya')[0] || R.filter(r => !r.terpakai && r.st !== 'pasti').sort((a, b) => Math.abs(b.dasar) - Math.abs(a.dasar))[0];
        if (!c) { lepas.push({ doc: x.id, tgl: x.tgl, vch: x.vch, ket: x.ket, nama: x.nama || '', pj, v }); return; }
        c.k = dariTarif(pj, c.dasar ? v / c.dasar * 100 : 0, c.bawaan); c.st = 'pasti'; c.terpakai = 1; c.sebab = '';
        L = [c];
      }
      const bobot = L.map(r => Math.abs(r.dasar * (tarif(r.k, r.tgl) || 1))), tot = bobot.reduce((s, b) => s + b, 0) || 1;
      let sisa = v;
      L.forEach((r, i) => { r.dij = i === L.length - 1 ? sisa : bulat(v * bobot[i] / tot); sisa -= r.dij; });
    }));

    rows.forEach(r => {
      const j = J[r.k];
      if (j) { r.pj = r.pj || j.pj; r.t = tarif(r.k, r.tgl); }
      r.dij = r.dij || 0;
      if (r.st !== 'pasti') { r.seh = null; r.belum = null; return; }
      if (r.seh === undefined) {
        if (r.k === '21') r.seh = r.g21 == null ? null : r.g21; /* Desember bisa minus: lebih potong, dikembalikan ke pegawai */
        else if (r.t == null) r.seh = r.dij;
        else {
          r.seh = bulat(r.dasar * r.t / 100);
          /* tanpa NPWP tarif PPh 23 dua kali lipat, jadi potongan yang lebih besar bukan kekurangan */
        }
      }
      if (r.seh === null) { r.belum = null; return; }
      const d = r.seh - r.dij;
      r.belum = Math.abs(d) <= 2 ? 0 : r.dasar < 0 || r.seh < 0 ? Math.min(d, 0) : Math.max(d, 0);
      r.lebih = r.dasar >= 0 && d < -2 ? -d : 0;
    });
    const U = (a, b) => (a.tgl < b.tgl ? -1 : a.tgl > b.tgl ? 1 : String(a.id).localeCompare(String(b.id), 'en', { numeric: true }));
    return { rows: rows.filter(r => r.st !== 'bukan').sort(U), lepas: lepas.sort(U), akun: [...akun.values()].sort((a, b) => String(a.kode).localeCompare(String(b.kode), 'en', { numeric: true })) };
  }

  const URUT = ['PPN keluaran', 'PPh 21', 'PPh 23', 'PPh 4(2)', 'PPh 22', 'PPh 26', 'PPh 25', 'PPh final 0,5%', 'PPN masukan', 'PPh 23 dipotong pelanggan', 'PPh 22 dipungut pihak lain', 'PPh dipotong pihak lain', 'PPh 25 sudah disetor'];
  /* satu baris per jenis pajak; hanya yang pasti */
  function ringkas(rows) {
    const G = new Map();
    rows.filter(r => r.st === 'pasti').forEach(r => {
      if (!G.has(r.pj)) G.set(r.pj, { pj: r.pj, rows: [], dasar: 0, seh: 0, dij: 0, belum: 0, lebih: 0, kosong: 0 });
      const o = G.get(r.pj);
      o.rows.push(r); o.dasar += +r.dasar || 0; o.seh += r.seh || 0; o.dij += r.dij; o.belum += r.belum || 0; o.lebih += r.lebih || 0;
      if (r.seh === null) o.kosong += 1;
    });
    return [...G.values()].sort((a, b) => URUT.indexOf(a.pj) - URUT.indexOf(b.pj));
  }
  /* yang perlu dipilih orang, dikumpulkan per akun dan sebabnya */
  function tanya(rows) {
    const G = new Map();
    rows.filter(r => r.st === 'tanya').forEach(r => {
      const id = r.key + '~' + r.sebab;
      if (!G.has(id)) G.set(id, { id, key: r.key, g: r.g, sebab: r.sebab, kode: r.kode, nm: r.nm, app: r.app, rows: [], v: 0 });
      const o = G.get(id);
      o.rows.push(r); o.v += r.dasar;
    });
    return [...G.values()].sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  }

  /* per jenis pajak dan masa: berapa yang belum dijurnal. Jurnal pajak yang belum dipasangkan (lepas) sudah ada di buku,
     jadi mengurangi kekurangannya supaya tidak dihitung dua kali */
  function perMasa(rows, lepas, masa) {
    const H = {}, isi = (pj, m) => { const A = H[pj] = H[pj] || []; return A[m] = A[m] || { n: 0, seh: 0, dij: 0, belum: 0, kosong: 0 }; };
    rows.filter(r => r.st === 'pasti').forEach(r => {
      const o = isi(r.pj, masa(r));
      o.n += 1; o.seh += r.seh || 0; o.dij += r.dij; o.belum += r.belum || 0;
      if (r.seh === null) o.kosong += 1;
    });
    (lepas || []).forEach(z => { const o = (H[z.pj] || [])[masa(z)]; if (o) o.belum = Math.max(0, o.belum - z.v); });
    return H;
  }
  /* PPN kurang bayar tiap masa sesudah kompensasi; K dan M berindeks 1 s.d. 12 */
  function kurangBayar(K, M, awal) {
    let komp = +awal || 0;
    const out = [0];
    for (let m = 1; m <= 12; m++) { const kb = (+K[m] || 0) - (+M[m] || 0); out.push(Math.max(0, kb - komp)); komp = Math.max(0, komp - kb); }
    return out;
  }

  const UTANG = /^(2102|2103|2111|2192|2195|2228)-/, PIUTANG = /^112[23]-/, AKUN = { 'PPh 21': '2191-04', 'PPh 23': '2191-05', 'PPh 4(2)': '2191-06', 'PPh 26': '2191-08', 'PPN keluaran': '2191-01' };
  /* jurnal usulan untuk satu baris yang belum dijurnal. Yang masih utang mengurangi utangnya;
     yang sudah dibayar penuh ditagih ke lawan transaksinya atau ditanggung perusahaan, sesuai pilihan orang */
  function usulan(r, jl, lunas) {
    const v = r.belum, a = AKUN[r.pj];
    if (!a || !(v > 0)) return null;
    const cari = (re, i) => (jl || []).filter(j => re.test(j[0]) && (+j[i] || 0) >= v).sort((p, q) => q[i] - p[i])[0];
    const lawan = r.pj === 'PPN keluaran' ? cari(PIUTANG, 1) : cari(UTANG, 2);
    return { jl: [[lawan ? lawan[0] : lunas === 'beban' ? '5399-03' : '1124-01', v, 0], [a, 0, v]], utang: !!lawan };
  }

  root.HakWajib = Object.freeze({ JENIS, J, pilihan, bawaan, bawaanJual, bawaanHak, tarif, susun, ringkas, tanya, perMasa, kurangBayar, usulan, AKUN });
  if (typeof module !== 'undefined') module.exports = root.HakWajib;
})(typeof window !== 'undefined' ? window : globalThis);
