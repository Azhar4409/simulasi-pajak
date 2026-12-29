/* Inti pajak tampilan web: membaca pajak dari jurnal bebas dan memeriksa tarif.
   Tidak menyentuh layar dan tidak menyimpan apa pun. Aturan dan tarif selalu dari tax.js. */
(root => {
  'use strict';
  const BULAN = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
  const AKUN_PPH = { '2191-04': 'PPh 21', '2191-05': 'PPh 23', '2191-06': 'PPh 4(2)', '2191-07': 'PPh 22', '2191-08': 'PPh 26' };
  const PPN_KELUAR = '2191-01', PPN_MASUK = '1423-01', PPH_25 = '1423-03', PPN_JLN = '2191-09';
  const KOLOM = { 'PPh 21': ['bruto21', 'pph21'], 'PPh 23': ['dpp23', 'pph23'], 'PPh 4(2)': ['dpp42', 'pph42'], 'PPh 22': ['dpp22', 'pph22'], 'PPh 26': ['dpp26', 'pph26'] };
  /* jurnal tanpa keterangan pajak per baris; form lain sudah membawa data pajaknya sendiri */
  const JURNAL_BEBAS = new Set(['Jurnal manual', 'Jurnal penyesuaian', 'Jurnal koreksi', 'Jurnal balik']);
  const bulat = Math.round;

  /* ---------- aturan ---------- */
  const simpanan = new Map();
  function aturan(jenis, tgl, objek) {
    const kunci = `${jenis}|${tgl}|${objek || ''}`;
    if (!simpanan.has(kunci)) {
      const hasil = root.resolveTaxRule(jenis, { date: tgl, ...(objek ? { objectCode: objek } : {}) });
      simpanan.set(kunci, hasil.ok ? hasil.rule : null);
    }
    return simpanan.get(kunci);
  }
  /* tarif PPN bawaan: {tarif: persen, frac: bagian DPP yang dikenai} */
  function ppn(tgl, mewah) {
    const r = (mewah && aturan('PPN', tgl, 'FULL')) || aturan('PPN', tgl, 'NL');
    if (!r) return null;
    return { tarif: bulat(r.rate * 1e6) / 1e4, frac: r.baseFactor, aturan: r };
  }
  /* kode objek pajak Coretax → objek di tax.js */
  const objekDariKop = kop => (/^28-403/.test(kop) ? ['PPh 4(2)', 'SEWA_TB'] : /^24-10[123]/.test(kop) ? ['PPh 23', 'MODAL'] : /^24-/.test(kop) ? ['PPh 23', 'JASA_SEWA'] : null);
  function tarifKop(kop, tgl) {
    const o = objekDariKop(kop), r = o && aturan(o[0], tgl, o[1]);
    return r ? bulat(r.rate * 1e6) / 1e4 : null;
  }
  /* aturan yang tarifnya sama dengan tarif di transaksi; `sah` berisi semua tarif yang berlaku pada tanggal itu */
  function cocokkanTarif(jenis, tgl, tarif) {
    const berlaku = root.getTaxRuleHistory(jenis).filter(r => r.effectiveStart <= tgl && (!r.effectiveEnd || tgl <= r.effectiveEnd) && r.rate != null);
    return { aturan: berlaku.find(r => Math.abs(r.rate - tarif) < 0.00005) || null, sah: [...new Set(berlaku.map(r => r.rate))].sort((a, b) => a - b) };
  }

  /* ---------- membaca jurnal ---------- */
  const barisJurnal = jl => (jl || []).map(b => (Array.isArray(b) ? { a: String(b[0] || ''), d: +b[1] || 0, k: +b[2] || 0 } : { a: String(b.a || ''), d: +b.d || 0, k: +b.k || 0 }));
  function masaDari(teks, tahun) {
    const t = String(teks || '').toLowerCase();
    const m = t.match(new RegExp(`masa\\s+(?:pajak\\s+)?(${BULAN.join('|')})(?:\\s+(\\d{4}))?`));
    if (!m) return null;
    if (m[2] && +m[2] !== tahun) return +m[2] === tahun - 1 && m[1] === 'desember' ? 0 : null;
    return BULAN.indexOf(m[1]) + 1;
  }

  /* Hasil: ppnK/ppnM {dpp, ppn}, pph [{jenis, akun, dpp, pph}], hak [{akun, pph}], setor [{pajak, masa, nilai}],
     komp (PPN masukan yang sudah dipindahbukukan), pend, beli, ragu [catatan yang perlu diperiksa orang]. */
  function bacaJurnal({ tgl, ket = '', no = '', jl, koreksi }) {
    const N = {};
    barisJurnal(jl).forEach(b => { N[b.a] = (N[b.a] || 0) + b.d - b.k; });
    const akun = Object.keys(N);
    const debit = re => akun.reduce((s, a) => s + (re.test(a) && N[a] > 0 ? N[a] : 0), 0);
    const kredit = re => akun.reduce((s, a) => s + (re.test(a) && N[a] < 0 ? -N[a] : 0), 0);
    const h = { ppnK: { dpp: 0, ppn: 0 }, ppnM: { dpp: 0, ppn: 0 }, pph: [], hak: [], setor: [], komp: 0, jln: 0, pend: 0, beli: 0, ragu: [] };
    /* jurnal saldo awal 1 Januari berisi utang dan hak pajak tahun lalu, bukan pajak masa Januari */
    if (/-01-01$/.test(String(tgl)) && /saldo[\s_-]*awal/i.test(no + ' ' + ket) && akun.every(a => /^[123]/.test(a))) return h;
    /* koreksi hasil Buku vs Coretax: pajak dan dasarnya dibaca apa adanya, termasuk pengurangan */
    if (koreksi) {
      const bersih = re => debit(re) - kredit(re);
      h.pend = -bersih(/^40/);
      h.beli = bersih(/^(5001|1401)/);
      if (N[PPN_KELUAR]) h.ppnK = { dpp: h.pend, ppn: -N[PPN_KELUAR] };
      if (N[PPN_MASUK]) h.ppnM = { dpp: bersih(/^(5|14(?!23)|15|16)/), ppn: N[PPN_MASUK] };
      Object.entries(AKUN_PPH).forEach(([a, jenis]) => { if (N[a]) h.pph.push({ jenis, akun: a, dpp: 0, pph: -N[a] }); });
      return h;
    }
    const tahun = +String(tgl).slice(0, 4), masa = masaDari(ket, tahun);
    let kas = Math.max(0, kredit(/^1101/) - debit(/^1101/));
    const setor = (pajak, nilai) => {
      h.setor.push({ pajak, masa, nilai });
      kas -= nilai;
      if (masa == null) h.ragu.push(`Setoran ${pajak} belum menyebut masa pajaknya`);
    };
    const P = ppn(tgl), efektif = P ? P.tarif / 100 * P.frac : 0;
    const dppDari = nilai => (efektif ? bulat(nilai / efektif) : 0);

    /* jurnal penutup / ekuitas bukan peredaran */
    const tutup = akun.some(a => /^3/.test(a) && Math.abs(N[a]) >= 1);
    if (!tutup) {
      h.pend = kredit(/^40/) - debit(/^40/);
      h.beli = debit(/^(5001|1401)/) - kredit(/^(5001|1401)/);
    }

    let keluar = -(N[PPN_KELUAR] || 0), masuk = N[PPN_MASUK] || 0;
    if (keluar < 0 && masuk < 0) { h.komp = Math.min(-keluar, -masuk); keluar += h.komp; masuk += h.komp; }
    if (keluar < 0 && debit(/^40/) < 1) {
      if (kas >= 1) { const v = Math.min(-keluar, kas); setor('PPN', v); keluar += v; }
      if (keluar <= -1) { h.ragu.push('Akun utang PPN berkurang tanpa kas, retur, atau PPN masukan'); keluar = 0; }
    }
    const hanyaKas = a => akun.every(z => z === a || /^1101/.test(z) || Math.abs(N[z]) < 1);
    if (keluar >= 1 && hanyaKas(PPN_KELUAR)) { h.ragu.push('Uang masuk langsung ke akun utang PPN'); keluar = 0; }
    if (Math.abs(keluar) >= 1) {
      const omzet = tutup ? 0 : h.pend;
      h.ppnK = { dpp: Math.abs(omzet) >= 1 ? omzet : dppDari(keluar), ppn: keluar };
      if (Math.abs(omzet) < 1) h.ragu.push('PPN keluaran tanpa akun penjualan; DPP dihitung balik dari tarif');
    }
    if (Math.abs(masuk) >= 1) {
      const dasar = masuk > 0 ? debit(/^(5|14(?!23)|15|16)/) : -kredit(/^(5|14(?!23)|15|16)/);
      const pas = Math.abs(dasar * efektif - masuk) <= Math.max(2, Math.abs(masuk) * 0.001) || (P && Math.abs(dasar * P.tarif / 100 - masuk) <= 2);
      h.ppnM = { dpp: pas ? dasar : dppDari(masuk), ppn: masuk };
      if (!pas) h.ragu.push('DPP PPN masukan dihitung balik dari tarif karena nilai jurnalnya bercampur');
    }

    const potong = Object.keys(AKUN_PPH).filter(a => (N[a] || 0) <= -1);
    const biaya = debit(/^(5|14(?!23)|15|16)/);
    Object.entries(AKUN_PPH).forEach(([a, jenis]) => {
      const v = -(N[a] || 0);
      if (v >= 1) {
        const dpp = jenis === 'PPh 21' && potong.length > 1 ? debit(/^5311/) : potong.length === 1 ? biaya : 0;
        h.pph.push({ jenis, akun: a, dpp, pph: v });
        if (!dpp) h.ragu.push(`Dasar ${jenis} tidak bisa dipastikan dari jurnalnya`);
      } else if (v <= -1) {
        const balik = kredit(/^(5|15)/);
        if (balik >= 1) h.pph.push({ jenis, akun: a, dpp: -balik, pph: v });
        else if (kas >= 1) setor(jenis, Math.min(-v, kas));
        else h.ragu.push(`Akun utang ${jenis} berkurang tanpa kas`);
      }
    });
    const jln = -(N[PPN_JLN] || 0);
    if (jln >= 1) h.jln = jln;
    else if (jln <= -1) {
      if (kas >= 1) setor('PPN JLN', Math.min(-jln, kas));
      else h.jln = jln; /* pembatalan atau jurnal balik */
    }
    if ((N[PPH_25] || 0) >= 1 && kas >= 1) setor('PPh 25', Math.min(N[PPH_25], kas));
    /* kurang bayar SPT Tahunan tahun lalu. Akunnya bisa juga dipakai untuk angsuran, jadi keterangannya harus menyebut PPh 29 atau tahunan */
    const thn29 = (/\b20\d\d\b/.exec(ket) || [])[0];
    if ((N['2191-03'] || 0) >= 1 && kas >= 1 && /pph[\s.]*(pasal\s*|ps\.?\s*)?29\b|tahunan|pph\s+badan/i.test(ket) && !/angsuran|pph[\s.]*(pasal\s*)?25\b/i.test(ket) && (!thn29 || +thn29 === tahun - 1)) {
      const v = Math.min(N['2191-03'], kas); h.setor.push({ pajak: 'PPh 29', masa: 0, nilai: v }); kas -= v;
    }
    ['1423-02', '1423-04', '1423-05'].forEach(a => { if (Math.abs(N[a] || 0) >= 1) h.hak.push({ akun: a, pph: N[a] }); });
    return h;
  }
  const bebas = x => !!x && x.jenis === 'Lain' && !x.auto && JURNAL_BEBAS.has(x.sub);
  /* jurnal pajak susulan membawa dasar pengenaan transaksi asalnya (x.hkw), karena bebannya sudah dijurnal di sana */
  function bacaDokumen(x) {
    const h = bacaJurnal({ tgl: x.tgl, ket: x.ket, no: x.no, jl: x.jl, koreksi: x.src === 'Buku vs Coretax' });
    if (x.hkw) {
      h.pph.forEach(p => { if (p.jenis === x.hkw.pj) p.dpp = +x.hkw.dpp || 0; });
      if (x.hkw.pj === 'PPN keluaran' && h.ppnK.ppn) h.ppnK.dpp = +x.hkw.dpp || 0;
      h.ragu = [];
    }
    return h;
  }

  /* PPN atas jasa luar negeri yang disetor sendiri; berlaku juga untuk bukan PKP */
  const ppnJln = x => (x.sub === 'Jurnal universal'
    ? (x.jlm || []).reduce((s, b) => s + (b && b.auto === 'PPN' && b.side === 'JLN' ? +b.ppn || 0 : 0), 0)
    : bebas(x) || (x.jenis === 'Lain' && x.sub === 'Jurnal balik') ? bacaDokumen(x).jln : 0);

  /* dipakai taxOf(): menambah rekap masa dari satu jurnal bebas */
  function tambahRekap(x, T, m, bukanPkp) {
    if (!(bebas(x) || (x.jenis === 'Lain' && x.sub === 'Jurnal balik'))) return;
    const h = bacaDokumen(x);
    T.pend[m] += h.pend;
    T.beli[m] += h.beli;
    if (!bukanPkp) {
      T.dppK[m] += h.ppnK.ppn ? h.ppnK.dpp : x.src === 'Upload GL' ? h.pend : 0;
      T.ppnK[m] += h.ppnK.ppn;
      T.dppM[m] += h.ppnM.dpp;
      T.ppnM[m] += h.ppnM.ppn;
    }
    h.pph.forEach(p => { const [d, n] = KOLOM[p.jenis]; T[d][m] += p.dpp; T[n][m] += p.pph; });
  }
  /* PPN masukan masa m yang sudah dipindahbukukan di jurnal unggahan, supaya tidak dijurnal dua kali */
  const sudahKompensasi = (list, m) => list.filter(x => bebas(x) && +x.tgl.slice(5, 7) === m).reduce((s, x) => s + bacaDokumen(x).komp, 0);
  const setoranJurnal = list => list.filter(bebas).flatMap(x => bacaDokumen(x).setor.filter(s => s.masa != null)
    .map(s => ({ pajak: s.pajak, masa: s.masa, tgl: x.tgl, nilai: s.nilai, ntpn: x.ntpn || '' })));

  const NAMA_BUPOT = { 'PPh 21': 'BPMP (PPh 21)', 'PPh 23': 'BPPU (PPh 23)', 'PPh 4(2)': 'BPPU (PPh 4(2))', 'PPh 22': 'BPPU (PPh 22)', 'PPh 26': 'BPNR (PPh 26)' };
  /* PPh yang dipotong di form jurnal lengkap dan jurnal bebas (form Biaya sudah dibaca mesin utama) */
  function bupotJurnal(list) {
    return list.flatMap(x => {
      if (x.jenis !== 'Lain' || x.auto || x.src === 'Buku vs Coretax') return []; /* bukti potongnya sudah ada di transaksi asal */
      const L = x.sub === 'Jurnal universal'
        ? (x.jlm || []).filter(b => b && b.auto === 'PPh' && b.side === 'pot' && +b.pph).map(b => ({ jenis: b.pphJ, dpp: +b.dpp || 0, pph: +b.pph }))
        : bebas(x) ? bacaDokumen(x).pph.filter(p => p.pph > 0) : [];
      return L.map(p => ({ arah: 'Dibuat', jenis: NAMA_BUPOT[p.jenis] || p.jenis, no: x.nbp || '(belum terbit)', tgl: x.tgl, masa: +x.tgl.slice(5, 7), mitra: x.mitra && x.mitra !== '–' ? x.mitra : '', dpp: p.dpp, pph: p.pph, docId: x.id }));
    });
  }

  /* ---------- pemeriksaan ---------- */
  const digit = v => String(v || '').replace(/\D/g, '');
  const samarkan = v => { const d = digit(v); return d.length < 8 ? (d ? '••••' : '') : `${d.slice(0, 4)}••••••••${d.slice(-4)}`; };

  /* membandingkan pajak yang dibaca mesin (T = rekap satu dokumen) dengan akun pajak di jurnalnya */
  function selisihBuku(x, T, m, bukanPkp) {
    const N = {};
    barisJurnal(x.J || x.jl).forEach(b => { N[b.a] = (N[b.a] || 0) + b.d - b.k; });
    let setor = {}, komp = 0;
    if (x.sub === 'Bayar pajak') return [];
    if (bebas(x)) { const h = bacaDokumen(x); komp = h.komp; h.setor.forEach(s => { setor[s.pajak] = (setor[s.pajak] || 0) + s.nilai; }); }
    const out = [];
    const banding = (pajak, buku, mesin) => { if (Math.abs(buku - mesin) > 1) out.push({ pajak, buku, mesin }); };
    if (!bukanPkp) {
      banding('PPN keluaran', -(N[PPN_KELUAR] || 0) + (setor.PPN || 0) + komp, T.ppnK[m]);
      banding('PPN masukan', (N[PPN_MASUK] || 0) + komp, T.ppnM[m]);
    }
    Object.entries(AKUN_PPH).forEach(([a, jenis]) => banding(jenis, -(N[a] || 0) + (setor[jenis] || 0), T[KOLOM[jenis][1]][m]));
    return out;
  }

  /* konteks: {setup, tahun, posisi, dokumen (yang dihitung), semua (S.docs), draf, mitra, belumPeta, rekap(x), masa(x)} */
  function periksaKesiapan(k) {
    const out = [], s = k.setup || {}, bukanPkp = s.pkp === false;
    const tambah = (kunci, status, judul, isi, ke, docs = []) => out.push({ kunci, status, judul, isi, ke, docs });
    const npwp = digit(s.npwp);
    tambah('npwp', npwp.length === 15 || npwp.length === 16 ? 'OK' : 'PERIKSA', 'NPWP perusahaan',
      npwp.length === 15 || npwp.length === 16 ? `Terisi (${samarkan(npwp)})` : npwp ? `Jumlah angkanya ${npwp.length}, seharusnya 15 atau 16` : 'Belum diisi', 'profil');
    const ppnSebelum = !bukanPkp && s.pkpTgl ? k.dokumen.filter(x => x.tgl < s.pkpTgl && (k.rekap(x).ppnK[k.masa(x)] || k.rekap(x).ppnM[k.masa(x)])) : [];
    if (bukanPkp) tambah('pkp', 'OK', 'Status PKP', 'Bukan PKP: tidak memungut PPN dan tidak wajib SPT Masa PPN', 'profil');
    else if (!s.pkpTgl) tambah('pkp', 'PERHATIAN', 'Status PKP', 'PKP, tetapi tanggal pengukuhannya belum diisi', 'profil');
    else tambah('pkp', ppnSebelum.length ? 'PERIKSA' : 'OK', 'Status PKP', ppnSebelum.length ? `${ppnSebelum.length} transaksi ber-PPN bertanggal sebelum pengukuhan PKP` : 'PKP dan tanggal pengukuhan terisi', 'profil', ppnSebelum);
    tambah('klu', s.klu ? 'OK' : 'PERHATIAN', 'Kode KLU', s.klu ? 'Terisi' : 'Belum diisi; dibutuhkan di SPT Tahunan', 'profil');
    tambah('coa', k.belumPeta.length ? 'PERHATIAN' : 'OK', 'Akun terhubung ke pos pajak', k.belumPeta.length ? `${k.belumPeta.length} akun bersaldo belum dipetakan: ${k.belumPeta.slice(0, 5).join(', ')}` : 'Semua akun bersaldo sudah dipetakan', 'coa-peta');

    const luar = k.semua.filter(x => !x.tgl || x.tgl.slice(0, 4) !== String(k.tahun) || x.tgl > k.posisi);
    tambah('luar', luar.length ? 'PERIKSA' : 'OK', 'Tanggal transaksi', luar.length ? `${luar.length} transaksi di luar periode yang dihitung, jadi pajaknya belum masuk` : 'Semua transaksi masuk periode yang dihitung', 'daftar', luar);

    const beda = k.dokumen.filter(x => !x.auto && selisihBuku(x, k.rekap(x), k.masa(x), bukanPkp).length);
    tambah('buku', beda.length ? 'PERIKSA' : 'OK', 'Pajak sama dengan jurnal', beda.length ? `${beda.length} transaksi: pajak di rekap berbeda dengan akun pajak di jurnalnya` : 'Pajak tiap transaksi sama dengan akun pajak di jurnalnya', 'daftar', beda);

    const ragu = k.dokumen.filter(x => bebas(x) && bacaDokumen(x).ragu.length);
    tambah('ragu', ragu.length ? 'PERHATIAN' : 'OK', 'Jurnal bebas dan hasil Upload GL', ragu.length ? `${ragu.length} jurnal perlu dicek: ${[...new Set(ragu.flatMap(x => bacaDokumen(x).ragu))].slice(0, 2).join('; ')}` : 'Semua jurnal pajak terbaca jelas', 'daftar', ragu);

    const tarif = k.dokumen.filter(x => { const c = cekTarif(x); return c && !c.ok; });
    tambah('tarif', tarif.length ? 'PERIKSA' : 'OK', 'Tarif PPh', tarif.length ? `${tarif.length} transaksi memakai tarif yang tidak ada di aturan pada tanggalnya` : 'Tarif PPh sesuai aturan pada tanggal transaksi', 'daftar', tarif);

    const lihat = new Map();
    k.dokumen.filter(x => !x.auto && /^(Penjualan|Pembelian|Biaya)$/.test(x.jenis) && x.no && x.no !== x.vch).forEach(x => {
      const kode = [x.jenis, String(x.no).trim().toLowerCase(), String(x.mitra || '').trim().toLowerCase()].join('|');
      lihat.set(kode, [...(lihat.get(kode) || []), x]);
    });
    const dobel = [...lihat.values()].filter(L => L.length > 1).flat();
    tambah('dobel', dobel.length ? 'PERIKSA' : 'OK', 'Nota dobel', dobel.length ? `${dobel.length} transaksi memakai nomor nota yang sama untuk partner yang sama` : 'Tidak ada nomor nota yang sama', 'daftar', dobel);

    const id = new Map(k.mitra.map(z => [z.n, digit(z.id)]));
    const tanpaId = [...new Set(k.dokumen.filter(x => ((x.jenis === 'Biaya' && x.pph) || (bebas(x) && bacaDokumen(x).pph.some(p => p.pph > 0))) && ![15, 16].includes((id.get(x.mitra) || '').length)).map(x => (x.mitra && x.mitra !== '–' ? x.mitra : `${x.no || x.vch} (tanpa nama)`)))];
    tambah('identitas', tanpaId.length ? 'PERHATIAN' : 'OK', 'NPWP/NIK pihak yang dipotong', tanpaId.length ? `Belum lengkap: ${tanpaId.slice(0, 4).join(', ')}` : 'Semua pihak yang dipotong PPh punya NPWP/NIK', 'identitas-lt');
    if (!bukanPkp) {
      const tanpaFaktur = k.dokumen.filter(x => k.rekap(x).ppnM[k.masa(x)] > 0 && !x.nfp);
      tambah('faktur', tanpaFaktur.length ? 'PERHATIAN' : 'OK', 'Nomor faktur masukan', tanpaFaktur.length ? `${tanpaFaktur.length} pembelian ber-PPN belum punya nomor faktur; PPN-nya belum tentu bisa dikreditkan` : 'Pembelian ber-PPN sudah punya nomor faktur', 'faktur-masukan', tanpaFaktur);
    }
    tambah('draf', k.draf ? 'PERHATIAN' : 'OK', 'Kotak verifikasi', k.draf ? `${k.draf} transaksi belum disetujui, jadi belum ikut dihitung` : 'Tidak ada transaksi yang menunggu', 'verifikasi');
    return out;
  }

  /* tarif PPh di form Biaya. PPh 21 memakai tarif efektif per pegawai, diperiksa di kartu PPh 21 */
  function cekTarif(x) {
    if (x.jenis !== 'Biaya' || !x.pphJ || x.pphJ === 'PPh 21' || !+x.pphT) return null;
    const c = cocokkanTarif(x.pphJ, x.tgl, +x.pphT);
    return { ok: !!c.aturan, tarif: +x.pphT, sah: c.sah, aturan: c.aturan };
  }

  /* saldo dan mutasi akun pajak dari buku besar. 2191 = kewajiban (bertambah di kredit), 1423 = hak (bertambah di debit).
     J tanpa saldo awal; awal = saldo awal tahun (debit positif). bayar = pengurang yang uangnya keluar atau masuk kas/bank, lain = sisanya. */
  function mutasiPajak({ J, awal, dari, sampai, masa, tampil }) {
    const kena = a => /^(2191|1423)-/.test(a), kas = new Set(J.filter(j => /^1101-/.test(j.a)).map(j => j.vch)), M = new Map();
    const buat = a => { if (!M.has(a)) M.set(a, { a, g: a[0] === '2' ? 'wajib' : 'hak', awal: (a[0] === '2' ? -1 : 1) * (+awal[a] || 0), tambah: 0, bayar: 0, lain: 0, J: [] }); return M.get(a); };
    (tampil || []).forEach(buat);
    Object.keys(awal).filter(kena).forEach(buat);
    J.forEach(j => {
      const m = masa(j);
      if (!kena(j.a) || m > sampai) return;
      const r = buat(j.a), naik = r.g === 'wajib' ? +j.k || 0 : +j.d || 0, turun = r.g === 'wajib' ? +j.d || 0 : +j.k || 0;
      if (m < dari) { r.awal += naik - turun; return; }
      r.tambah += naik; r[kas.has(j.vch) ? 'bayar' : 'lain'] += turun; r.J.push(j);
    });
    return [...M.values()].map(r => ({ ...r, awal: r.awal || 0, akhir: (r.awal + r.tambah - r.bayar - r.lain) || 0 }))
      .filter(r => (tampil || []).includes(r.a) || r.J.length || Math.abs(r.awal) >= 0.5).sort((x, y) => (x.a < y.a ? -1 : 1));
  }

  /* ---------- PPh 21 pegawai di masa pajak terakhir (Desember, atau bulan berhenti bekerja): pajak setahun Pasal 17 dikurangi yang sudah dipotong ----------
     PP 58/2023 dan PMK 168/2023. bulan = lama bekerja di tahun itu; hasil kurang bisa minus (lebih potong, dikembalikan ke pegawai) */
  const PTKP21 = Object.freeze({ 'TK/0': 54e6, 'TK/1': 585e5, 'TK/2': 63e6, 'TK/3': 675e5, 'K/0': 585e5, 'K/1': 63e6, 'K/2': 675e5, 'K/3': 72e6 });
  const LAPIS17 = [[6e7, 5], [25e7, 15], [5e8, 25], [5e9, 30], [Infinity, 35]];
  /* Iuran JHT 2% dan jaminan pensiun 1% yang dibayar pegawai lewat pemberi kerja (PMK 168/2023 Pasal 10).
     Pensiun dihitung dari upah paling tinggi menurut BPJS Ketenagakerjaan, berubah tiap Maret. Iuran bagian perusahaan bukan pengurang. */
  const BATAS_JP = [['2023-03', 9559600], ['2024-03', 10042300], ['2025-03', 10547400], ['2026-03', 11086300]];
  const batasJP = ym => { let v = BATAS_JP[0][1]; BATAS_JP.forEach(([d, n]) => { if (ym >= d) v = n; }); return v; };
  /* set = {j: 'jht' | 'jp' (JHT dan pensiun) | 'isi', dasar: upah sebulan, isi: {tahun: jumlah setahun}}, gaji = Map bulan -> gaji (tanpa THR, bonus, lembur) */
  function iuran21(set, gaji, tahun) {
    if (!set || !set.j) return 0;
    if (set.j === 'isi') return Math.max(0, Math.round(+(set.isi || {})[tahun] || 0));
    return [...gaji].reduce((s, [m, g]) => { const u = +set.dasar || g, b = batasJP(tahun + '-' + String(m).padStart(2, '0')); return s + Math.round(u * 0.02) + (set.j === 'jp' ? Math.round(Math.min(u, b) * 0.01) : 0); }, 0);
  }
  /* Premi JKK, JKM, dan BPJS Kesehatan yang dibayar perusahaan menambah bruto pegawai (PMK 168/2023 Pasal 5 ayat 3).
     JHT dan pensiun bagian perusahaan tidak. set = {tk, kes, dasar}, gaji = gaji sebulan tanpa THR, bonus, lembur, jkk = persen */
  const BATAS_KES = 12e6;
  function premi21(set, gaji, jkk) {
    if (!set) return 0; const u = +set.dasar || +gaji || 0;
    return (set.tk ? Math.round(u * (+jkk || 0) / 100) + Math.round(u * 0.003) : 0) + (set.kes ? Math.round(Math.min(u, BATAS_KES) * 0.04) : 0);
  }
  function pph21Setahun({ bruto, bulan, ptkp, sudah, iuran = 0 }) {
    const jabatan = Math.min(Math.round(bruto * 0.05), 5e5 * bulan), neto = bruto - jabatan - iuran, batas = PTKP21[ptkp] || PTKP21['TK/0'];
    const pkp = Math.max(0, Math.floor((neto - batas) / 1000) * 1000);
    let pajak = 0, bawah = 0;
    for (const [atas, t] of LAPIS17) { if (pkp <= bawah) break; pajak += (Math.min(pkp, atas) - bawah) * t / 100; bawah = atas; }
    pajak = Math.floor(pajak + 1e-6);
    return { bruto, bulan, jabatan, iuran, neto, ptkp: batas, pkp, pajak, sudah, kurang: pajak - sudah };
  }
  /* R12 = baris gaji masa m (bawaan Desember), LALU = [[bulan, baris], ...] bulan-bulan sebelumnya (susunan g21).
     iur(nama) = pengaturan iuran21 pegawai itu. ujung(nama) = bulan terakhir bekerja di tahun itu, 12 bila tidak berhenti; hanya pegawai yang ujungnya m yang dihitung.
     Mengubah l.p, l.t, r.p, r.kurang di R12. Mengembalikan {ragu: [bulan], orang: [...], berhenti: [...]} */
  function akhirTahun21(R12, LALU, nama, m0 = 12, ujung = () => 12, iur = () => null, tahun = 0) {
    const tetap = l => l.st !== 'Bukan pegawai', jml = (L, f) => L.reduce((s, x) => s + (+f(x) || 0), 0);
    const ragu = LALU.filter(([, R]) => R.some(r => r.v > .5 && (r.cara === 'anggapan' || r.cara === 'kosong' || (r.cara === 'buku' && !r.L.length)))).map(([m]) => m), O = new Map();
    const catat = (m, r, l, p) => {
      const k = nama(l.n); if (ujung(k) !== m0) return;
      const o = O.get(k) || { n: l.n, bruto: 0, sudah: 0, B: new Set(), D: [], R: [] };
      O.set(k, o); o.bruto += l.b; o.B.add(m); o.R.push({ m, b: l.b - (l.pr || 0), pr: l.pr || 0, a: r.a || '', ket: (r.x && r.x.ket) || '', tgl: (r.x && r.x.tgl) || '' }); if (m === m0) { o.D.push([r, l]); o.ptkp = l.ptkp; } else o.sudah += p;
    };
    if (ragu.length) return { ragu, orang: [], berhenti: [] };
    LALU.forEach(([m, R]) => R.forEach(r => {
      const P = jml(r.L, l => l.p), B = jml(r.L, l => l.b);
      r.L.filter(tetap).forEach(l => catat(m, r, l, r.cara === 'buku' && r.pot > P && !r.L.some(x => x.th) ? Math.round(r.pot * (P ? l.p / P : B ? l.b / B : 0)) : l.p));
    }));
    R12.filter(r => /^(isi|master|deskripsi|buku)$/.test(r.cara)).forEach(r => r.L.filter(tetap).forEach(l => catat(m0, r, l)));
    const orang = [];
    [...O.values()].filter(o => o.D.length).forEach(o => {
      const G = new Map([...o.B].map(m => [m, 0])); o.R.forEach(r => { if (golongGaji(r.a, r.ket)[0] === 'SalaryPensionJhtTht') G.set(r.m, G.get(r.m) + r.b); });
      const set = iur(nama(o.n)), h = pph21Setahun({ iuran: iuran21(set, G, tahun), bruto: o.bruto, bulan: o.B.size, ptkp: o.ptkp, sudah: o.sudah }), B = jml(o.D, d => d[1].b);
      let sisa = h.kurang;
      o.D.forEach(([, l], i) => { l.p = i === o.D.length - 1 ? sisa : Math.round(h.kurang * l.b / B); sisa -= l.p; l.t = l.b ? l.p / l.b * 100 : 0; l.th = h; });
      orang.push({ n: o.n, kode: o.ptkp, awal: Math.min(...o.B), akhir: m0, R: o.R, iurAda: !!set, ...h });
    });
    R12.forEach(r => { if (!r.L.some(l => l.th)) return; const p = jml(r.L, l => l.p); if (r.cara === 'buku') r.kurang = p - r.pot; else r.p = p; });
    return { ragu, orang, berhenti: [...O.values()].filter(o => !o.D.length).map(o => ({ n: o.n, bulan: Math.max(...o.B) })) };
  }

  /* PPh 21 sebulan bisa minus (pegawai berhenti dan lebih potong). Kelebihannya mengurangi setoran bulan-bulan sesudahnya.
     v[1..12] = PPh 21 per masa. bayar = yang harus disetor, pakai = kompensasi yang dipakai, sisa = yang dibawa ke masa berikut */
  function kompensasi21(v) {
    const bayar = [0], pakai = [0], sisa = [0];
    for (let m = 1; m <= 12; m++) {
      const x = +v[m] || 0, ada = sisa[m - 1];
      pakai[m] = Math.min(ada, Math.max(0, x)); bayar[m] = Math.max(0, x) - pakai[m]; sisa[m] = ada - pakai[m] + Math.max(0, -x);
    }
    return { bayar, pakai, sisa };
  }

  /* ---------- BPA1 ----------
     Kolom menurut template DJP "BPA1 Excel to XML" (sheet DATA, urutan Excel) dan nama elemennya di skema A1Bulk.
     Urutan XML berbeda satu tempat: StatusOfWithholding sebelum CounterpartPosition dan TaxObjectCode. */
  const BPA1_KOLOM = [['Pemberi Kerja Selanjutnya', 'WorkForSecondEmployer'], ['Masa Pajak Awal', 'TaxPeriodMonthStart'], ['Masa Pajak Akhir', 'TaxPeriodMonthEnd'], ['Tahun Pajak', 'TaxPeriodYear'], ['WNI/WNA', 'CounterpartOpt'], ['No. Paspor', 'CounterpartPassport'], ['NPWP', 'CounterpartTin'], ['Status PTKP', 'TaxExemptOpt'], ['Posisi', 'CounterpartPosition'], ['Kode Objek Pajak', 'TaxObjectCode'], ['Status Bukti Potong', 'StatusOfWithholding'], ['Jumlah Bulan Bekerja', 'NumberOfMonths'], ['Gaji', 'SalaryPensionJhtTht'], ['Opsi Gross Up', 'GrossUpOpt'], ['Tunjangan PPh', 'IncomeTaxBenefit'], ['Tunjangan Lainnya / Lembur', 'OtherBenefit'], ['Honorarium', 'Honorarium'], ['Asuransi', 'InsurancePaidByEmployer'], ['Natura', 'Natura'], ['Tantiem, Bonus, Gratifikasi, THR', 'TantiemBonusThr'], ['Iuran Pensiun atau Biaya THT/JHT', 'PensionContributionJhtThtFee'], ['Zakat', 'Zakat'], ['Nomor Bukti Potong Sebelumnya', 'PrevWhTaxSlip'], ['Fasilitas Pajak', 'TaxCertificate'], ['PPh Pasal 21*', 'Article21IncomeTax'], ['ID TKU Pemotong', 'IDPlaceOfBusinessActivity'], ['Tanggal Pemotongan', 'WithholdingDate']];
  const BPA1_XML = (() => { const u = BPA1_KOLOM.map(k => k[1]), i = u.indexOf('StatusOfWithholding'); u.splice(i, 1); u.splice(u.indexOf('CounterpartPosition'), 0, 'StatusOfWithholding'); return u; })();
  /* jenis penghasilan dari keterangan transaksi, lalu dari akunnya. pasti = false bila hanya tebakan dari akun campuran */
  function golongGaji(akun, ket) {
    const t = String(ket || '').toLowerCase(), campur = /^5311-02/.test(akun);
    if (!/\bgaji\b|\bupah\b/.test(t)) for (const [k, re] of [['InsurancePaidByEmployer', /\b(jkk|jkm|bpjs|asuransi)\b/], ['Natura', /natura|kenikmatan/], ['TantiemBonusThr', /\bthr\b|hari raya|bonus|tantiem|gratifikasi/], ['OtherBenefit', /tunjangan|lembur|transport|uang makan|insentif|komisi/], ['Honorarium', /honor/]]) if (re.test(t)) return [k, true];
    return campur ? ['TantiemBonusThr', false] : ['SalaryPensionJhtTht', true];
  }
  /* orang = hasil akhirTahun21, cari(nama) = data pegawai. galat = yang membuat XML ditolak, catatan = perlu diperiksa */
  function bpa1({ orang, cari, npwp, tahun, tku }) {
    const galat = [], catatan = [], baris = [], pemotong = String(npwp || '').replace(/\D/g, ''), BL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    if (!/^\d{15,16}$/.test(pemotong) || /^0+$/.test(pemotong)) galat.push('NPWP perusahaan belum 16 digit');
    (orang || []).forEach(o => {
      const p = cari(o.n) || null;
      if (p && p.st === 'Tidak tetap') { catatan.push(o.n + ' berstatus tidak tetap: memakai BP21, bukan BPA1'); return; }
      const nik = String((p && p.nik) || '').replace(/\D/g, ''), v = {}, penuh = o.awal === 1 && o.akhir === 12;
      if (!p) galat.push(o.n + ' belum ada di Pihak lain > Karyawan'); else if (!/^\d{16}$/.test(nik) || /^0+$/.test(nik)) galat.push(o.n + ': NIK belum 16 digit');
      if (!/^(TK|K|HB)\/[0-3]$/.test(o.kode)) galat.push(o.n + ': status PTKP ' + (o.kode || 'kosong') + ' tidak dikenal Coretax');
      if (p && !p.pos) catatan.push(o.n + ': posisi kosong, diisi "Pegawai"');
      if (o.bulan !== o.akhir - o.awal + 1) catatan.push(o.n + ': gaji hanya tercatat ' + o.bulan + ' bulan dari masa ' + BL[o.awal - 1] + ' sampai ' + BL[o.akhir - 1] + '. Hitungan biaya jabatan di Coretax bisa berbeda');
      if (p && !o.iurAda) catatan.push(o.n + ': iuran JHT dan pensiun belum diisi, dianggap tidak ikut');
      BPA1_KOLOM.forEach(k => v[k[1]] = 0); v.PensionContributionJhtThtFee = o.iuran || 0;
      let bulat = 0;
      o.R.forEach(r => { const [k, pasti] = golongGaji(r.a, r.ket); v[k] += r.b; v.InsurancePaidByEmployer += r.pr || 0; if (!pasti) catatan.push(o.n + ': "' + (r.ket || 'tanpa keterangan') + '" ' + BL[r.m - 1] + ' dimasukkan ke kolom Tantiem, Bonus, THR'); });
      ['SalaryPensionJhtTht', 'OtherBenefit', 'Honorarium', 'InsurancePaidByEmployer', 'Natura', 'TantiemBonusThr'].forEach(k => { v[k] = Math.round(v[k]); bulat += v[k]; });
      const d = Math.round(o.bruto) - bulat; if (d) v.SalaryPensionJhtTht += d;
      Object.assign(v, { WorkForSecondEmployer: 'No', TaxPeriodMonthStart: o.awal, TaxPeriodMonthEnd: o.akhir, TaxPeriodYear: +tahun, CounterpartOpt: 'Resident', CounterpartPassport: null, CounterpartTin: nik, TaxExemptOpt: o.kode, CounterpartPosition: (p && p.pos) || 'Pegawai', TaxObjectCode: (p && /^21-100-(01|02|32)$/.test(p.kop) && p.kop) || '21-100-01', StatusOfWithholding: penuh ? 'FullYear' : 'PartialYear', GrossUpOpt: 'No', PrevWhTaxSlip: null, TaxCertificate: 'N/A', IDPlaceOfBusinessActivity: tku || pemotong + '000000', WithholdingDate: o.R.filter(r => r.m === o.akhir).map(r => r.tgl).sort().pop() || '' });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.WithholdingDate)) galat.push(o.n + ': tanggal pemotongan kosong');
      baris.push({ n: o.n, bruto: Math.round(o.bruto), v });
    });
    const S = new Map(); baris.forEach(b => { const k = b.v.CounterpartTin; if (/^\d{16}$/.test(k)) { if (S.has(k)) galat.push('NIK ' + S.get(k) + ' dan ' + b.n + ' sama'); S.set(k, b.n); } });
    const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const xml = galat.length || !baris.length ? '' : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<A1Bulk xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">\n\t<TIN>' + pemotong + '</TIN>\n\t<ListOfA1>\n' + baris.map(b => '\t\t<A1>\n' + BPA1_XML.map(k => '\t\t\t' + (b.v[k] == null ? '<' + k + ' xsi:nil="true"/>' : '<' + k + '>' + x(b.v[k]) + '</' + k + '>')).join('\n') + '\n\t\t</A1>').join('\n') + '\n\t</ListOfA1>\n</A1Bulk>\n';
    return { baris, galat: [...new Set(galat)], catatan: [...new Set(catatan)], xml };
  }

  /* Tarif bunga per bulan UU KUP Pasal 8 ayat (2) dan (2a) serta Pasal 9 ayat (2a) dan (2b), ditetapkan KMK tiap bulan.
     Yang dipakai adalah tarif bulan saat sanksi mulai dihitung (tanggal jatuh tempo), lalu tetap sampai pajaknya disetor.
     Tambah satu baris setiap ada KMK baru: tahun-bulan: [persen, nomor KMK]. */
  const TARIF_KMK = Object.freeze({
    '2026-01': [0.93, '10/MK/EF/2025'], '2026-02': [0.92, '2/MK/EF/2026'], '2026-03': [0.95, '9/MK/EF.2/2026'], '2026-04': [0.98, '14/MK/EF.2/2026'],
    '2026-05': [0.97, '19/MK/EF.2/2026'], '2026-06': [0.98, '24/MK/EF.2/2026'], '2026-07': [1, '29/MK/EF.2/2026'], '2026-08': [1.02, '35/MK/EF.2/2026'],
    '2026-09': [1.02, '40/MK/EF.2/2026'], '2026-10': [1.01, '47/MK/EF.2/2026'], '2026-11': [1.02, '52/MK/EF.2/2026'], '2026-12': [1.05, '57/MK/EF.2/2026']
  });
  /* bulan yang belum ada di daftar memakai 1,05% dan ditandai perkiraan */
  const tarifKMK = due => { const t = TARIF_KMK[String(due || '').slice(0, 7)]; return t ? { v: t[0] / 100, no: t[1], pasti: true } : { v: 0.0105, no: '', pasti: false }; };

  /* Bagi satu kewajiban setor menjadi bagian Pasal 9 (pajak yang dilaporkan di SPT normal) dan Pasal 8 (tambahan yang baru muncul lewat pembetulan).
     normal: pajak menurut SPT normal, null bila SPT belum dilapor. Setoran dipakai menutup bagian SPT normal lebih dulu. */
  function pisahPasal(wajib, normal, setoran) {
    const n = normal == null || wajib - normal <= 1000 ? wajib : Math.max(0, normal), p9 = [], p8 = [];
    let sisa = n;
    [...setoran].sort((a, b) => (a.tgl < b.tgl ? -1 : 1)).forEach(s => {
      const v = Math.min(sisa, s.nilai); sisa -= v;
      if (v > 0) p9.push({ tgl: s.tgl, nilai: v });
      if (s.nilai - v > 0) p8.push({ tgl: s.tgl, nilai: s.nilai - v });
    });
    return { p9: { wajib: n, setoran: p9 }, p8: { wajib: wajib - n, setoran: p8 } };
  }

  root.PajakInti = Object.freeze({
    TARIF_KMK, tarifKMK, pisahPasal,
    pph21Setahun, akhirTahun21, kompensasi21, iuran21, batasJP, premi21, golongGaji, bpa1, BPA1_KOLOM,
    mutasiPajak,
    AKUN_PPH, aturan, ppn, tarifKop, objekDariKop, cocokkanTarif, bebas, bacaJurnal, bacaDokumen, tambahRekap,
    ppnJln, sudahKompensasi, setoranJurnal, bupotJurnal, selisihBuku, periksaKesiapan, cekTarif, samarkan
  });
})(typeof window !== 'undefined' ? window : globalThis);
