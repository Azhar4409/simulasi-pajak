/* Unggah rekap: membaca rekap klien (per bulan, setahun, atau saldo) dan menyusunnya jadi jurnal. Layarnya di tools/addon-rekap.js.
   Lawan setiap jurnal adalah akun selisih, jadi rekap yang laba rugi dan neracanya cocok berakhir dengan selisih nol. */
((root, make) => { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Rekap = make(); })(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const SELISIH = '1499-02', SUMBER = 'Upload rekap';
  const teks = v => String(v ?? '').replace(/\s+/g, ' ').trim(), kecil = v => teks(v).toLowerCase(), R = Math.round;
  /* angka, atau null bila sel bukan angka */
  function angka(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v !== 'string') return null;
    let s = v.replace(/rp\.?|idr|\s/gi, ''); if (/^[-–]$/.test(s)) return 0;
    const min = /^\(.*\)$/.test(s) || /^[-–]/.test(s) || /-$/.test(s); s = s.replace(/[()\-–]/g, '');
    if (!/^\d[\d.,]*$/.test(s)) return null;
    const t = s.lastIndexOf('.'), k = s.lastIndexOf(',');
    if (t >= 0 && k >= 0) s = t > k ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
    else if (t >= 0) { if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); }
    else if (k >= 0) s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
    const n = Number(s); return Number.isFinite(n) ? (min ? -n : n) : null;
  }
  const BULAN = [/^jan/, /^(feb|peb)/, /^mar/, /^apr/, /^(mei|may)/, /^jun/, /^jul/, /^(agu|ags|agt|aug)/, /^sep/, /^(okt|oct)/, /^(nov|nop)/, /^(des|dec)/];
  const bulan = v => { if (v instanceof Date) return new Date(v.getTime() + 12 * 36e5).getMonth(); const s = kecil(v); return s.length <= 18 && /^[a-z]+\.?([\s\-/']*\d{2,4})?$/.test(s) ? BULAN.findIndex(r => r.test(s)) : -1; };
  const JUDUL = { kode: /^(kode|no\.?) ?(akun|perkiraan|rekening)?$|^kode/, nama: /^(nama )?(akun|perkiraan|rekening)$|nama (akun|perkiraan)|^(uraian|keterangan|deskripsi|pos|account name|description)$/, jenis: /^(jenis|tipe|kelompok|type)/ };
  const KEL = [['5', /biaya|beban|harga pokok|\bhpp\b|expense|cost/], ['4', /pendapatan|penjualan|penghasilan|income|revenue/], ['2', /\b(hutang|utang)\b|kewajiban|liabilit/], ['3', /modal|ekuitas|equity/], ['1', /aset|aktiva|harta|asset/]];
  const kelompok = s => (KEL.find(([, r]) => r.test(kecil(s))) || [''])[0];
  /* kelompok akun dari namanya, bila rekap tidak menulis jenis atau judul kelompoknya */
  function tebak(nama, jenisSheet) {
    const n = kecil(nama);
    if (jenisSheet === 'bulanan') return /biaya|beban/.test(n) ? '5' : /penjualan|pendapatan|penerimaan|setoran|jasa giro|penghasilan|oms[ez]t/.test(n) ? '4' : '5';
    if (/\bdi ?bayar (di ?)?muka|piutang|ppn masuk/.test(n)) return '1';
    if (/\b(hutang|utang)\b|masih harus|ppn keluar|kewajiban/.test(n)) return '2';
    if (/^(biaya|beban)|harga pokok|\bhpp\b|^(gaji|upah|pembelian)/.test(n)) return '5';
    if (/\bmodal\b|laba|prive|ekuitas/.test(n)) return '3';
    if (/^(penjualan|pendapatan|retur penjualan|potongan penjualan)/.test(n)) return '4';
    if (/\bkas\b|bank|persediaan|uang muka|aset|aktiva|tanah|bangunan|gedung|kendaraan|mobil|motor|peralatan|inventaris|mesin|akum|deposito|jaminan/.test(n)) return '1';
    return jenisSheet === 'saldo' ? '1' : '';
  }
  const JUMLAH = /^(sub ?)?(total|jumlah)\b|^(laba|rugi)( ?[/(&]? ?rugi\)?)? ?(kotor|bersih|usaha|operasi|operasional|komersial|sebelum|setelah|sesudah|tahun berjalan|tahun ini|berjalan|periode)|^penghasilan kena pajak|^(pendapatan|penjualan) bersih|^barang jadi\b|^tersedia|^tarif\b|^pph (terutang|terhutang|badan|kurang)|^pajak penghasilan|^contoh\b/;
  /* baris induk di neraca: angkanya jumlah dari baris di bawahnya */
  const INDUK = /^(aktiva|aset|harta|assets?)( (lancar|tetap|tidak lancar|tetap bersih))?$|^(hutang|utang|kewajiban|liabilitas|pasiva|ekuitas)( (lancar|jangka (panjang|pendek)))?$/;
  const HPP = /^(harga pokok|hpp)\b/, RINCI_HPP = /^(pembelian|persediaan (awal|akhir)|upah|bahan baku)/;
  /* laba yang tertulis di laporan, untuk mencocokkan hasil pembacaan */
  const LABA = /^(total )?(laba|rugi)\b(?!.*(ditahan|kotor|setelah|sesudah|kurs|penjualan))/;
  /* di dalam laba rugi, nama akun mengalahkan judul di atasnya: "Beban bank" bisa berada di bawah "Pendapatan di luar usaha" */
  const arahkan = (nm, kel) => (/^[45]$/.test(kel) ? (/^(biaya|beban)/.test(nm) ? '5' : /^pendapatan/.test(nm) ? '4' : kel) : kel);
  const rapikan = L => { const rinci = L.some(b => RINCI_HPP.test(kecil(b.nama))); return rinci ? L.filter(b => !HPP.test(kecil(b.nama))) : L; };
  const isiSheet = (nama, rows) => { for (const s of [kecil(nama), rows.slice(0, 15).map(r => (r || []).map(c => (typeof c === 'string' ? kecil(c) : '')).join(' ')).join(' ')]) { if (/neraca|balance sheet/.test(s)) return 'neraca'; if (/laba|rugi|\bl\/?r\b|profit/.test(s)) return 'lr'; } return ''; };

  /* laporan tanpa judul kolom: nama di kiri, angka pertama di kanannya. Neraca boleh dua sisi */
  function bacaLaporan(nama, rows, isi) {
    if (!isi) return null; const P = [];
    /* laporan bermata uang asing: yang dipakai kolom hasil konversi ke rupiah */
    let kv = -1; rows.slice(0, 15).forEach(c => { if (kv < 0) kv = (c || []).findIndex(x => /^(konversi|(dalam )?(rupiah|idr))$/.test(kecil(x))); });
    rows.forEach((c, r) => { let t = null; (c || []).forEach((x, i) => { const n = typeof x === 'number' ? x : t ? angka(x) : null;
      if (n != null) { if (t) { if (i === kv && n && t.v != null) { t.rp = n; } else if (t.v == null) { t.v = n; t.nc = i; } else if (n && Math.abs(n - t.v) >= 1) t.banyak = true; } } else if (/[a-z]{2}/i.test(teks(x))) { t = { r, tc: i, nama: teks(x), v: null, nc: null }; P.push(t); } }); });
    let laba = null; P.forEach(p => { if (LABA.test(kecil(p.nama)) && p.v) laba = p.v; });
    const hit = {}; P.forEach(p => { if (p.v) hit[p.nc] = (hit[p.nc] || 0) + 1; });
    const urut = Object.keys(hit).map(Number).sort((a, b) => hit[b] - hit[a]); if (!urut.length || hit[urut[0]] < 3) return null;
    const utama = urut[0], sisi2 = isi === 'neraca' ? urut.slice(1).find(n => hit[n] >= 3 && P.some(p => p.nc === n && p.tc > Math.min(utama, n)) && hit[n] >= hit[utama] * 0.3) : undefined;
    /* angka catatan jauh di kanan laporan tidak ikut */
    const kena = {}; P.forEach(p => { if (p.v && p.tc < utama) kena[p.nc] = (kena[p.nc] || 0) + 1; });
    if (sisi2 == null) P.forEach(p => { if (p.nc > utama && kena[p.nc] < 3) { p.v = null; p.nc = null; } });
    const batas = sisi2 == null ? [[0, utama]] : [[0, Math.min(utama, sisi2)], [Math.min(utama, sisi2) + 1, Math.max(utama, sisi2)]];
    P.forEach(p => { if (p.rp != null) { p.v = p.rp; p.banyak = false; } });
    const baris = [];
    batas.forEach(([kiri, kanan]) => { let kel = '';
      P.filter(p => p.tc >= kiri && p.tc < kanan).forEach(p => { const n = kecil(p.nama).replace(/\s*:$/, '');
        if (INDUK.test(n) || p.v == null || (sisi2 != null && p.nc > kanan)) { const k = kelompok(n); if (k && !JUMLAH.test(n)) kel = k; return; }
        if (JUMLAH.test(n) || !p.v) return;
        baris.push({ kode: '', nama: teks(p.nama.replace(/\s*:$/, '')), kel: arahkan(n, kel) || tebak(n, isi === 'neraca' ? 'saldo' : 'bulanan'), akhir: p.v, ...(p.banyak && isi === 'lr' ? { banyak: true } : {}) }); }); });
    /* kolom kedua yang isinya sama dengan kolom pertama (komersial dan fiskal) bukan tanda bahaya */
    return baris.length >= 2 ? { nama, jenis: 'nilai', isi, baris: rapikan(baris), beda: 0, laba, tebak: true } : null;
  }

  /* satu sheet -> {jenis, baris} atau null bila bukan rekap */
  function bacaSheet(nama, rows) {
    const isi = isiSheet(nama, rows);
    for (let r = 0; r < Math.min(rows.length, 40); r++) {
      const H = rows[r] || [], M = [], ix = {};
      /* buku jurnal dan neraca lajur bukan rekap */
      if (H.some(c => /^(tanggal|tgl|date)\b/.test(kecil(c))) && H.some(c => /^(debit|debet|kredit|total|jumlah|nilai)/.test(kecil(c)))) return null;
      if (H.filter(c => /^(debit|debet)\b/.test(kecil(c))).length > 1) return null;
      H.forEach((c, i) => { const b = bulan(c), s = kecil(c); if (b >= 0 && M[b] == null) M[b] = i; else if (s) for (const k of ['kode', 'nama', 'jenis']) if (ix[k] == null && JUDUL[k].test(s)) { ix[k] = i; break; } });
      const cari = re => { const i = H.findIndex((c, i) => i !== ix.nama && i !== ix.kode && i !== ix.jenis && re.test(kecil(c))); return i < 0 ? null : i; };
      const nb = M.filter(x => x != null).length;
      const kol = nb >= 2 ? { jenis: 'bulanan', M, total: cari(/^(total|jumlah|setahun)/) }
        : (() => { const aw = cari(/awal|\b0?1 ?(jan|\/0?1)/), ak = cari(/akhir|\b31 ?(des|\/12)/), d = cari(/^(debit|debet|dr)$/), k = cari(/^(kredit|credit|cr)$/);
          if (ix.nama == null) return null;
          if (d != null && k != null) return { jenis: 'nilai', d, k };
          if (aw != null && ak != null) return { jenis: 'saldo', aw, ak };
          const v = ak ?? cari(/^(nilai|jumlah|total|saldo|nominal|rupiah|rp|(tahun )?20\d\d)\b/); return v != null ? { jenis: 'nilai', v } : null; })();
      if (!kol) continue;
      if (ix.nama == null) { const batas = Math.min(...M.filter(x => x != null)), n = Array(batas).fill(0); rows.slice(r + 1).forEach(c => { for (let i = 0; i < batas; i++) if (/[a-z]{3}/i.test(teks(c && c[i]))) n[i]++; }); const i = n.indexOf(Math.max(...n)); if (!batas || !n[i]) continue; ix.nama = i; if (ix.kode === i) delete ix.kode; }
      const baris = []; let kel = '', beda = 0, laba = null, kas = false;
      for (const c of rows.slice(r + 1)) {
        if (!c) continue; const g = i => (i == null ? null : angka(c[i]));
        let nm = teks(c[ix.nama]); if (!nm) nm = teks(c.slice(0, Math.min(...[...(kol.M || []), kol.d, kol.aw, kol.v].filter(x => x != null))).filter(x => /[a-z]{3}/i.test(teks(x)))[0]);
        if (!nm || !/[a-z]/i.test(nm)) continue;
        const v = kol.jenis === 'bulanan' ? { m: Array.from({ length: 12 }, (_, i) => g(kol.M[i])) } : kol.d != null ? { d: g(kol.d), k: g(kol.k) } : kol.jenis === 'saldo' ? { awal: g(kol.aw), akhir: g(kol.ak) } : { akhir: g(kol.v) };
        const sel = v.m || Object.values(v), jn = ix.jenis != null ? kelompok(c[ix.jenis]) : '';
        if (sel.every(x => x == null)) { const k = kelompok(nm); if (k && !JUMLAH.test(kecil(nm))) kel = k; continue; }
        if (kol.jenis === 'bulanan' && /^saldo (awal|akhir)/.test(kecil(nm))) kas = true;
        if (LABA.test(kecil(nm))) laba = v.m ? v.m.reduce((s, x) => s + (x || 0), 0) : v.akhir != null ? v.akhir : laba;
        if (INDUK.test(kecil(nm))) { kel = kelompok(nm) || kel; continue; }
        if (JUMLAH.test(kecil(nm)) || sel.every(x => !x)) continue;
        const kd = ix.kode != null ? teks(c[ix.kode]) : '', b = { kode: /\d/.test(kd) ? kd : '', nama: nm, kel: jn || (/^[1-6]/.test(kd) ? (kd[0] === '6' ? '5' : kd[0]) : '') || arahkan(kecil(nm), kel) || tebak(nm, kol.jenis) };
        if (v.m) { b.m = v.m.map(x => x || 0); const t = g(kol.total); if (t != null && Math.abs(t - b.m.reduce((s, x) => s + x, 0)) >= 1) beda++; }
        else if (kol.d != null) { b.akhir = (v.d || 0) - (v.k || 0); b.dk = true; }
        else { if (v.awal != null) b.awal = v.awal; b.akhir = v.akhir || 0; }
        baris.push(b);
      }
      if (baris.length) return { nama, jenis: kol.jenis, isi: isiSheet(nama, []) || (kol.jenis === 'nilai' ? isi : ''), baris: rapikan(baris), beda, laba, ...(kas ? { kas } : {}) };
    }
    return bacaLaporan(nama, rows, isi);
  }
  /* sheet yang dipakai sejak awal; sisanya bisa dipilih sendiri supaya angka yang sama tidak masuk dua kali */
  function pilihAwal(L) {
    const B = L.filter(s => s.jenis === 'bulanan' && !s.kas), b = B.find(s => /laba|rugi|\bl\/?r\b|rekap/i.test(s.nama)) || (L.some(s => s.isi === 'lr') ? null : B[0]), s = L.find(x => x.jenis === 'saldo'), n = L.filter(x => x.jenis === 'nilai').sort((p, q) => /konsol|gabung/i.test(q.nama) - /konsol|gabung/i.test(p.nama));
    const lr = n.find(x => x.isi === 'lr'), nr = n.find(x => x.isi === 'neraca');
    return new Set([b, s, ...(b ? [] : [lr]), ...(s ? [] : [nr]), ...(b || s || lr || nr ? [] : [n[0]])].filter(Boolean).map(x => x.nama));
  }
  function gabung(sheets) {
    const P = new Map();
    sheets.forEach(s => s.baris.forEach(b => {
      const key = b.kode || b.kel + '|' + kecil(b.nama), o = P.get(key);
      if (!o) { P.set(key, { key, ...b, ...(b.m ? { m: b.m.slice() } : {}) }); return; }
      if (b.m) o.m = b.m.map((x, i) => x + ((o.m || [])[i] || 0));
      for (const f of ['awal', 'akhir']) if (b[f] != null) o[f] = (o[f] || 0) + b[f];
      if (b.dk) o.dk = true;
      if (b.banyak) o.banyak = true;
    }));
    return [...P.values()];
  }

  /* akun yang saldonya berlawanan dengan kelompoknya; di laporan sering ditulis positif maupun negatif */
  const LAWAN = /^(1131|1524|1530|1601|3298|4011|4012|5009|5032|5099|5029|5022-07|5001-0[34])/;
  const sisi = a => (/^[15]/.test(a) ? 1 : -1) * (LAWAN.test(a) ? -1 : 1);
  const nilai = (b, x) => (b.dk ? x : LAWAN.test(b.a) ? sisi(b.a) * Math.abs(x) : sisi(b.a) * x);

  /* L: baris yang sudah punya akun a. o: {tahun, tgl(m) akhir bulan, akhir tanggal penutup, saldo(a) saldo awal yang sudah ada di aplikasi atau null} */
  function susun(L, o) {
    /* prive di neraca ada yang ditulis mengurangi, ada yang ikut dijumlah; dipakai yang membuat neraca cocok */
    const P = L.filter(b => /^3298/.test(b.a) && !b.dk); if (!P.length) return hitung(L, o);
    const a = hitung(L, o), b = hitung(L.map(x => (P.includes(x) ? { ...x, dk: true, ...Object.fromEntries(['awal', 'akhir'].filter(f => x[f] != null).map(f => [f, -x[f]])) } : x)), o);
    return Math.abs(b.selisih) < Math.abs(a.selisih) ? b : a;
  }
  function hitung(L, o) {
    const D = [], hasil = { pendapatan: 0, biaya: 0, selisihAwal: 0, selisih: 0 };
    const buat = (tgl, no, ket, I) => {
      const J = {}, kl = {}; I.forEach(([b, v]) => { const n = R(v); if (!n) return; J[b.a] = (J[b.a] || 0) + n; if (b.kode) { const q = kl[b.kode] || (kl[b.kode] = [b.kode, b.a, 0]); q[2] += n; } });
      const s = 0 - Object.values(J).reduce((t, x) => t + x, 0); if (s) J[SELISIH] = (J[SELISIH] || 0) + s;
      const jl = Object.entries(J).filter(([, n]) => n).map(([a, n]) => (n > 0 ? [a, n, 0] : [a, 0, -n]));
      if (jl.length) D.push({ tgl, no, ket, jl, kl: Object.values(kl).filter(q => q[2]) });
      return s;
    };
    const arus = L.filter(b => /^[45]/.test(b.a)), neraca = L.filter(b => /^[123]/.test(b.a));
    if (!o.saldo) { hasil.selisihAwal = buat(o.tahun + '-01-01', 'REKAP-AWAL', 'Saldo awal menurut rekap klien', neraca.filter(b => b.awal).map(b => [b, nilai(b, b.awal)])); hasil.selisih += hasil.selisihAwal; }
    for (let m = 0; m < 12; m++) { const I = arus.filter(b => b.m && b.m[m]).map(b => [b, nilai(b, b.m[m])]); if (I.length) hasil.selisih += buat(o.tgl(m + 1), 'REKAP-' + String(m + 1).padStart(2, '0'), 'Rekap pendapatan dan biaya bulan ' + (m + 1), I); }
    const I = arus.filter(b => !b.m && b.akhir).map(b => [b, nilai(b, b.akhir)]); if (I.length) hasil.selisih += buat(o.akhir, 'REKAP-LR', 'Rekap pendapatan dan biaya setahun', I);
    /* saldo akhir: yang dijurnal hanya perubahannya. Akun neraca di rekap bulanan memakai saldo bulan terakhir */
    const tujuan = b => (b.akhir != null ? b.akhir : b.m ? b.m.filter(Boolean).slice(-1)[0] || 0 : null), N = neraca.filter(b => tujuan(b) != null);
    if (N.length) {
      let isi = N.map(b => [b, nilai(b, tujuan(b)) - (!o.saldo && b.awal ? nilai(b, b.awal) : 0)]);
      if (o.saldo) { const T = {}; isi.forEach(([b, v]) => { T[b.a] = (T[b.a] || 0) + v; }); isi = Object.entries(T).map(([a, v]) => [{ a }, v - (o.saldo(a) || 0)]); }
      hasil.selisih += buat(o.akhir, 'REKAP-NERACA', 'Perubahan saldo menurut rekap klien', isi);
    }
    arus.forEach(b => { const v = R(nilai(b, b.m ? b.m.reduce((s, x) => s + x, 0) : b.akhir || 0)); if (b.a[0] === '4') hasil.pendapatan -= v; else hasil.biaya += v; });
    hasil.laba = hasil.pendapatan - hasil.biaya; hasil.adaNeraca = N.length > 0;
    return { jurnal: D, ...hasil };
  }
  /* kode untuk akun klien yang tidak punya kode; nama yang sama mendapat kode yang sama pada unggahan berikutnya */
  function beriKode(L, coa) {
    const pakai = new Set([...Object.keys(coa || {}), ...L.map(b => b.kode).filter(Boolean)]), lama = {};
    Object.entries(coa || {}).forEach(([k, v]) => { lama[k[0] + '|' + kecil(v.n)] = k; });
    return L.map(b => { if (b.kode || !b.a) return b; const g = b.a[0], ada = lama[g + '|' + kecil(b.nama)]; if (ada) return { ...b, kode: ada };
      let n = 1; while (pakai.has(g + String(n).padStart(3, '0'))) n++; const kode = g + String(n).padStart(3, '0'); pakai.add(kode); return { ...b, kode }; });
  }
  const PERLU = [[/entertain|jamuan|promosi/, 'Minta daftar penerimanya. Tanpa daftar, biayanya tidak boleh mengurangi pajak'], [/sumbang|donasi/, 'Biasanya tidak boleh mengurangi pajak. Koreksi di Rekonsiliasi fiskal'], [/\bppn\b|pajak|\bpph\b/, 'Cek ini pajak apa. PPN dan pajak penghasilan bukan biaya'],
    [/lain|rupa/, 'Minta rinciannya. Sering berisi pajak, cicilan, atau uang pemilik'], [/sewa/, 'Cek masa sewanya dan pajak yang harus dipotong']];
  /* D: [{nama, a, n}] nilai setahun, debit positif */
  function periksa(D) {
    const total = D.filter(x => x.a[0] === '5').reduce((s, x) => s + Math.max(0, x.n), 0), out = [];
    D.forEach(x => {
      const n = kecil(x.nama);
      if (/pemegang saham|direksi|direktur|pemilik|prive|berelasi/.test(n) && /^[123]/.test(x.a)) { out.push({ ...x, sebab: 'Minta rincian transaksi dengan pemilik' }); return; }
      if (x.a[0] !== '5' || x.n <= 0) return;
      const h = PERLU.find(([r]) => r.test(n)); if (h) out.push({ ...x, sebab: h[1] }); else if (x.n > total * 0.1 && !/^50/.test(x.a) && !/gaji|upah/.test(n)) out.push({ ...x, sebab: 'Nilainya besar dibanding biaya lain. Minta rinciannya' });
    });
    return out.sort((p, q) => Math.abs(q.n) - Math.abs(p.n));
  }
  return Object.freeze({ SELISIH, SUMBER, angka, bulan, bacaSheet, pilihAwal, gabung, sisi, nilai, susun, beriKode, periksa });
});
