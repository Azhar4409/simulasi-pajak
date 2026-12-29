/* Membandingkan angka pajak menurut buku dengan yang dilaporkan di Coretax, sampai ke transaksi penyebabnya.
   Tidak menyentuh layar, tidak menyimpan, dan tidak mengubah jurnal. Usulan koreksi hanya berupa isian yang harus disetujui orang. */
(root => {
  'use strict';
  const AMBANG = 1000, AMBANG_MAKS = 1000000, SUMBER = 'Buku vs Coretax';
  const KATEGORI = Object.freeze(['Beda waktu pengakuan', 'Sudah dibetulkan di masa lain', 'Kesalahan di Coretax, pembetulan diproses', 'Pembulatan', 'Bukan objek pajak ini', 'Lainnya']);
  const JUDUL = Object.freeze({
    nilai: 'Nilainya berbeda', nomor: 'Nomornya berbeda', masa: 'Beda masa pajak', buku: 'Ada di buku, tidak di Coretax', coretax: 'Ada di Coretax, tidak di buku',
    'dobel-buku': 'Mungkin tercatat dua kali di buku', 'dobel-coretax': 'Nomor dobel di daftar Coretax', induk: 'Angka SPT tidak sama dengan daftarnya'
  });
  const digit = v => String(v || '').replace(/\D/g, '');
  const kode = v => String(v || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  const hari = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  const jml = (L, f) => L.reduce((s, x) => s + (+f(x) || 0), 0);
  const gagal = pesan => { throw new Error(pesan); };

  const ambang = v => (Number.isInteger(v) && v >= 1 && v <= AMBANG_MAKS ? v : AMBANG);
  function periksaAmbang(teks) {
    const s = String(teks ?? '').trim(), v = Number(s);
    if (!/^\d+$/.test(s) || v < 1 || v > AMBANG_MAKS) gagal('Isi batas selisih dengan angka 1 sampai 1.000.000.');
    return v;
  }

  /* Dokumen buku yang pasangannya satu faktur atau nota retur di Coretax. Uang muka yang dipakai di masa notanya mengurangi faktur nota itu
     (faktur uang muka dan faktur pelunasan dibuat terpisah). Retur tetap berdiri sendiri dan nilainya minus. */
  function dokFaktur(L, masa) {
    const pakai = x => !!(x.um && x.um.pakai), out = L.filter(x => !pakai(x)).map(x => ({ ...x }));
    L.filter(pakai).forEach(p => {
      const n = out.find(x => x.jenis === p.potJ && x.no === p.potRef && x.mitra === p.mitra && masa(x) === masa(p));
      if (n) { n.ppn += p.ppn; n.dpp += p.dpp; }
    });
    return out.filter(x => x.ppn >= .5 || (x.retur && x.ppn <= -.5));
  }

  /* ---------- pasangan dokumen buku dengan baris Coretax ----------
     o: {no(d), rno(r), v(d), rv(r), sama(d, r), tanpaNama(d), md(d), mr(r)}. Hasil pairs: {d, r, how, yakin} */
  function pasangkan(D, R, o) {
    const pd = new Set(), pr = new Set(), pairs = [];
    const bebasR = () => R.filter(r => !pr.has(r)), bebasD = () => D.filter(d => !pd.has(d));
    const ambil = (d, r, how, yakin) => { pd.add(d); pr.add(r); pairs.push({ d, r, how, yakin }); };
    const semasa = (d, r) => o.md(d) === o.mr(r), pas = (d, r) => Math.abs(o.rv(r) - o.v(d)) <= 1;
    const dekat = (d, L) => L.slice().sort((a, b) => (semasa(d, b) - semasa(d, a)) || hari(a.tgl, d.tgl) - hari(b.tgl, d.tgl))[0];
    /* 1. nomor resmi */
    D.forEach(d => { const n = kode(o.no(d)); if (!n) return; const r = dekat(d, bebasR().filter(x => kode(o.rno(x)) === n)); if (r) ambil(d, r, 'nomor', true); });
    /* 2-4. pihak dan nilai sama; semasa dulu, baru masa lain */
    const nilai = cocok => D.forEach(d => {
      if (pd.has(d)) return;
      const L = bebasR().filter(r => cocok(d, r));
      if (L.length) ambil(d, dekat(d, L), 'nilai', L.length === 1 && bebasD().filter(x => cocok(x, L[0])).length === 1);
    });
    nilai((d, r) => semasa(d, r) && o.sama(d, r) && pas(d, r) && hari(r.tgl, d.tgl) <= 45);
    /* transaksi tanpa nama pihak: hanya bila nilainya cocok dengan tepat satu baris */
    D.forEach(d => {
      if (pd.has(d) || !o.tanpaNama(d)) return;
      const f = (x, r) => semasa(x, r) && pas(x, r), L = bebasR().filter(r => f(d, r));
      if (L.length === 1 && bebasD().filter(x => f(x, L[0])).length === 1) ambil(d, L[0], 'tanpa nama', false);
    });
    nilai((d, r) => o.sama(d, r) && pas(d, r) && hari(r.tgl, d.tgl) <= 45);
    /* 5. pihak sama, tanggal berdekatan, nilai berbeda */
    D.forEach(d => {
      if (pd.has(d)) return;
      const f = (x, r) => o.sama(x, r) && hari(r.tgl, x.tgl) <= 10 && (o.rv(r) < 0) === (o.v(x) < 0), L = bebasR().filter(r => f(d, r));
      if (!L.length) return;
      const r = L.slice().sort((a, b) => Math.abs(o.rv(a) - o.v(d)) - Math.abs(o.rv(b) - o.v(d)))[0];
      const besar = Math.max(Math.abs(o.rv(r)), Math.abs(o.v(d)));
      ambil(d, r, 'mirip', L.length === 1 && bebasD().filter(x => f(x, r)).length === 1 && Math.abs(o.rv(r) - o.v(d)) <= besar / 2);
    });
    return { pairs, dU: bebasD(), rU: bebasR() };
  }

  /* 1-3 transaksi yang jumlahnya tepat sama dengan selisih; hanya dipakai bila jawabannya satu */
  function tebak(D, selisih) {
    const L = D.filter(d => d.v > 0), pas = v => Math.abs(v - selisih) <= 1;
    if (!(selisih > 0) || L.length > 60) return [];
    let h = L.filter(d => pas(d.v)).map(d => [d]);
    if (!h.length) L.forEach((a, x) => L.slice(x + 1).forEach(b => { if (pas(a.v + b.v)) h.push([a, b]); }));
    if (!h.length) L.forEach((a, x) => L.slice(x + 1).forEach((b, y) => L.slice(x + y + 2).forEach(c => { if (pas(a.v + b.v + c.v)) h.push([a, b, c]); })));
    return h.length === 1 ? h[0] : [];
  }

  /* ---------- penyebab selisih ----------
     k: {masa, buku, coretax, ambang, D (dokumen buku), R (baris Coretax), pairs, dU, rU, adaDaftar}
     dokumen {id, tgl, m, mitra, no, v}, baris {id, tgl, m, nama, no, v}.
     Jumlah semua `efek` + `sisa` selalu sama dengan buku - coretax. */
  function sebab(k) {
    const m = k.masa, selisih = k.buku - k.coretax, out = [];
    if (!k.adaDaftar) {
      const mungkin = Math.abs(selisih) > k.ambang ? tebak(k.D.filter(d => d.m === m), selisih) : [];
      return { selisih, sebab: [], sisa: selisih, mungkin, sama: 0, adaDaftar: false };
    }
    let sama = 0;
    const tambah = (jenis, efek, x) => out.push({ jenis, judul: JUDUL[jenis], efek, ...x });
    k.pairs.forEach(p => {
      const d = p.d, r = p.r, beda = d.v - r.v;
      if (d.m === m && r.m === m) {
        if (Math.abs(beda) > 1) tambah('nilai', beda, { d, r, yakin: p.yakin });
        else if (kode(d.no) && kode(r.no) && kode(d.no) !== kode(r.no)) tambah('nomor', beda, { d, r });
        else sama++;
      } else if (d.m === m) tambah('masa', d.v, { d, r, lain: r.m });
      else if (r.m === m) tambah('masa', -r.v, { d, r, lain: d.m });
    });
    k.dU.filter(d => d.m === m).forEach(d => {
      const kembar = k.D.find(x => x !== d && x.mitra === d.mitra && Math.abs(x.v - d.v) <= 1 && hari(x.tgl, d.tgl) <= 3 && !k.dU.includes(x));
      tambah(kembar ? 'dobel-buku' : 'buku', d.v, { d, kembar });
    });
    k.rU.filter(r => r.m === m).forEach(r => {
      const kembar = kode(r.no) && k.R.find(x => x !== r && kode(x.no) === kode(r.no));
      tambah(kembar ? 'dobel-coretax' : 'coretax', -r.v, { r, kembar: kembar || null });
    });
    const diBuku = jml(k.D.filter(d => d.m === m), d => d.v), diDaftar = jml(k.R.filter(r => r.m === m), r => r.v);
    const tanpaDokumen = k.buku - diBuku, diSpt = k.coretax - diDaftar;
    if (Math.abs(tanpaDokumen - diSpt) > Math.max(1, k.ambang)) tambah('induk', tanpaDokumen - diSpt, { tanpaDokumen, diSpt });
    out.sort((a, b) => Math.abs(b.efek) - Math.abs(a.efek));
    const sisa = selisih - jml(out, x => x.efek);
    return { selisih, sebab: out, sisa: Math.abs(sisa) < .5 ? 0 : sisa, mungkin: [], sama, adaDaftar: true };
  }

  /* ---------- saran: selalu tindakan untuk orang, bukan perubahan otomatis ---------- */
  const DOK = { ppnK: 'faktur', ppnM: 'faktur', pph: 'bukti potong' };
  function saran(s, pos) {
    const dok = DOK[pos] || 'dokumen';
    if (/^ppn/.test(pos) && s.efek && ((s.jenis === 'buku' && s.d.v < 0) || (s.jenis === 'coretax' && s.r.v < 0))) {
      if (s.jenis === 'buku') return pos === 'ppnM' ? 'Buat nota returnya di Coretax, lalu buat pembetulan SPT.' : 'Minta pembeli membuat nota retur di Coretax, lalu buat pembetulan SPT.';
      return pos === 'ppnM' ? 'Nota retur Anda belum tercatat. Bila memang terjadi, catat retur pembeliannya.' : 'Pembeli sudah membuat nota retur. Bila memang terjadi, catat retur penjualannya.';
    }
    switch (s.jenis) {
      case 'nilai': return pos === 'ppnM' ? 'Cek tagihan dan faktur pemasok. Bila buku yang salah, buat usulan koreksi. Bila fakturnya salah, minta faktur pengganti.'
        : `Cek ${dok}nya. Bila buku yang salah, buat usulan koreksi. Bila ${dok}nya salah, betulkan di Coretax lalu buat pembetulan SPT.`;
      case 'nomor': return `Nilainya sama. Betulkan nomor ${dok} di transaksi supaya bisa ditelusuri.`;
      case 'masa': return 'Biasanya cukup dijelaskan sebagai beda waktu. Pastikan tidak dilaporkan dua kali.';
      case 'buku': return pos === 'ppnM' ? 'Minta faktur dari pemasok. Tanpa faktur, PPN ini belum bisa dikreditkan.' : `Buat ${dok}nya di Coretax, lalu buat pembetulan SPT.`;
      case 'coretax': return pos === 'ppnK' ? 'Cari penjualannya. Bila memang terjadi, catat di buku. Bila tidak, batalkan fakturnya di Coretax.'
        : pos === 'ppnM' ? 'Tanyakan ke pemasok. Bila pembeliannya memang ada, catat di buku.' : 'Cari biayanya. Bila memang dipotong, catat di buku. Bila tidak, batalkan bukti potongnya di Coretax.';
      case 'dobel-buku': return 'Ada transaksi lain dengan pihak, nilai, dan tanggal yang hampir sama. Bila memang dobel, buat jurnal koreksi.';
      case 'dobel-coretax': return 'Nomor yang sama muncul lebih dari sekali. Periksa file yang diunggah, lalu unggah ulang.';
      default: return pos === 'ppnK' ? 'Bandingkan penjualan tanpa faktur (eceran) dan retur di buku dengan SPT.' : 'Pastikan daftar yang diunggah lengkap dan masanya benar.';
    }
  }

  /* ---------- penjelasan selisih ----------
     Penjelasan berlaku untuk nilai selisih saat ditulis. Bila selisihnya berubah, statusnya kembali "Beda". */
  function status(r, jelas, batas) {
    if (r.c == null) return { st: r.b ? 'Belum lapor' : 'Tidak ada', teks: '' };
    const d = r.b - r.c, teks = typeof jelas === 'string' ? jelas : (jelas && jelas.teks) || '';
    if (Math.abs(d) <= batas) return { st: 'Sama', teks };
    if (!teks) return { st: 'Beda', teks };
    const berlaku = typeof jelas === 'object' && Number.isFinite(jelas.selisih) && Math.abs(jelas.selisih - d) <= batas;
    return { st: berlaku ? 'Dijelaskan' : 'Beda', teks, basi: !berlaku };
  }
  /* hasil uji untuk layar. perlu = SPT-nya wajib ada walaupun pajak di buku nol; tanpa angka Coretax tidak pernah disebut cocok */
  const hasilUji = ({ b, c, st, perlu, berakhir }) => c == null ? (!berakhir ? (b || perlu ? 'nanti' : 'tidak') : b || perlu ? 'belum' : 'tidak') : st === 'Beda' ? 'beda' : st === 'Dijelaskan' ? 'jelas' : b || c || perlu ? 'cocok' : 'tidak';
  function jelaskan(lama, d) {
    const teks = String(d.teks || '').trim();
    if (!KATEGORI.includes(d.kat)) gagal('Pilih alasan selisihnya.');
    if (teks.length < 10) gagal('Tulis penjelasan minimal 10 huruf supaya bisa dipahami nanti.');
    if (!Number.isFinite(d.selisih)) gagal('Selisih belum bisa dihitung.');
    const dulu = typeof lama === 'string' ? [{ teks: lama }] : (lama && lama.riwayat) || [];
    const isi = { kat: d.kat, teks, selisih: Math.round(d.selisih), oleh: d.oleh || '', waktu: d.waktu || '' };
    return { ...isi, riwayat: [...dulu, isi] };
  }
  function cabut(lama, d) {
    const dulu = typeof lama === 'string' ? [{ teks: lama }] : (lama && lama.riwayat) || [];
    return { teks: '', riwayat: [...dulu, { cabut: true, oleh: d.oleh || '', waktu: d.waktu || '' }] };
  }

  /* ---------- tindak lanjut KKP ----------
     Keputusan untuk satu koreksi: disimpan bersama nilai selisihnya, jadi kalau nilainya berubah harus ditinjau lagi. */
  const PUTUSAN = Object.freeze({ spt: 'Pembetulan SPT', jurnal: 'Betulkan jurnal', dua: 'Betulkan jurnal dan SPT', jelas: 'Dijelaskan, tidak dikoreksi' });
  function putuskan(lama, d) {
    const sebab = String(d.sebab || '').trim(), siapa = String(d.siapa || '').trim(), batas = String(d.batas || '');
    if (!Object.hasOwn(PUTUSAN, d.putusan)) gagal('Pilih keputusannya.');
    if (sebab.length < 10) gagal('Tulis penyebabnya minimal 10 huruf supaya bisa dipahami nanti.');
    if (d.putusan !== 'jelas' && !siapa) gagal('Isi siapa yang mengerjakan.');
    if (batas && !/^\d{4}-\d{2}-\d{2}$/.test(batas)) gagal('Batas waktunya belum benar.');
    if (!Number.isFinite(d.selisih)) gagal('Selisih belum bisa dihitung.');
    const isi = { putusan: d.putusan, sebab, siapa: d.putusan === 'jelas' ? '' : siapa, batas: d.putusan === 'jelas' ? '' : batas, selisih: Math.round(d.selisih), oleh: d.oleh || '', waktu: d.waktu || '' };
    return { ...isi, riwayat: [...((lama && lama.riwayat) || []), isi] };
  }
  const batalkan = (lama, d) => ({ riwayat: [...((lama && lama.riwayat) || []), { batal: true, oleh: d.oleh || '', waktu: d.waktu || '' }] });
  /* ada = selisihnya masih ada, v = nilainya sekarang. Selesai tidak diisi manual: terjadi sendiri begitu selisihnya hilang */
  function statusTL(ada, v, r, hariIni, batasSelisih) {
    const isi = r && r.putusan;
    if (!ada) return isi ? 'selesai' : '';
    if (!isi) return 'belum';
    if (Math.abs((+r.selisih || 0) - v) > ambang(batasSelisih)) return 'tinjau';
    if (r.putusan === 'jelas') return 'jelas';
    return r.batas && r.batas < hariIni ? 'lewat' : 'proses';
  }

  /* ---------- usulan koreksi ----------
     Menyesuaikan satu transaksi dengan nilai di Coretax. d: {dpp, pajak, J (jurnal asal), jenis}, r: {dpp, pajak}. Hasil: baris [akun, debit, kredit] */
  const UTANG_PPH = { 23: '2191-05', 42: '2191-06', 22: '2191-07', 26: '2191-08' };
  function koreksi(pos, d, r, pasal) {
    const L = (d.J || []).map(b => (Array.isArray(b) ? { a: b[0], d: +b[1] || 0, k: +b[2] || 0 } : { a: b.a, d: +b.d || 0, k: +b.k || 0 }));
    const besar = (re, sisi) => (L.filter(b => re.test(b.a) && b[sisi] > 0).sort((a, b) => b[sisi] - a[sisi])[0] || {}).a;
    const dt = Math.round(r.pajak - d.pajak), out = [];
    if (Math.abs(dt) < 1) gagal('Nilai pajaknya sudah sama.');
    /* kolom DPP di Coretax bisa berisi DPP nilai lain (11/12); samakan dulu dasarnya */
    const rasio = (p, v) => (v ? p / v : 0), kd = rasio(d.pajak, d.dpp), kr = rasio(r.pajak, r.dpp);
    const rDpp = Math.abs(kr - .12) < .001 && Math.abs(kd - .11) < .001 ? r.dpp * 12 / 11 : r.dpp;
    const dd = r.dpp ? Math.round(rDpp - d.dpp) : 0;
    const baris = (a, v) => { if (v) out.push(v > 0 ? [a, v, 0] : [a, 0, -v]); };
    if (pos === 'ppnK') { baris(besar(/^1122/, 'd') || '1122-01', dt + dd); baris(besar(/^4/, 'k') || '4002-01', -dd); baris('2191-01', -dt); }
    else if (pos === 'ppnM') { baris(besar(/^(5|14(?!23)|15|16)/, 'd') || '5001-01', dd); baris('1423-01', dt); baris(besar(/^210/, 'k') || '2102-01', -(dt + dd)); }
    else if (UTANG_PPH[pasal]) { baris(besar(/^210/, 'k') || '2102-01', dt); baris(UTANG_PPH[pasal], -dt); }
    else gagal('Koreksi untuk pajak ini dibuat manual.');
    return out;
  }

  root.CocokCoretax = Object.freeze({ AMBANG, SUMBER, KATEGORI, ambang, periksaAmbang, dokFaktur, pasangkan, tebak, sebab, saran, status, hasilUji, jelaskan, cabut, PUTUSAN, putuskan, batalkan, statusTL, koreksi, kode, digit });
})(typeof window !== 'undefined' ? window : globalThis);
