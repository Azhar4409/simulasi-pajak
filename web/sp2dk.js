/* Potensi SP2DK dan surat tanggapannya.
   Tidak menyentuh layar, tidak menyimpan, tidak mengubah jurnal, dan tidak mengirim apa pun.
   Semua nilai adalah perkiraan untuk ditinjau orang, bukan ketetapan pajak. */
(root => {
  'use strict';
  const TAHAP = Object.freeze({ draft: 'Draft', setuju: 'Disetujui', kirim: 'Sudah dikirim', selesai: 'Selesai', batal: 'Dibatalkan' });
  const CARA = Object.freeze(['Akun Coretax', 'Email', 'Pos atau kurir', 'Faksimile', 'Diserahkan langsung']);
  const KIRIM = Object.freeze(['Akun Coretax', 'Pos atau kurir', 'Diserahkan langsung ke KPP']);
  const JENIS = Object.freeze(['Penjelasan', 'Pemotongan atau pemungutan pajak', 'Pembayaran atau penyetoran pajak', 'Pelaporan SPT', 'Pengukuhan sebagai PKP']);
  const HARI_JAWAB = 14, HARI_TAMBAH = 7, MULAI_PMK111 = '2026-01-01';
  const KOSONG = /\[lengkapi/i;
  const gagal = pesan => { throw new Error(pesan); };
  const rapi = v => String(v ?? '').trim().replace(/[ \t]+/g, ' ');
  const nomor = v => rapi(v).toUpperCase().replace(/\s+/g, '');
  const tglSah = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(Date.parse(v)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
  const geser = (t, n) => new Date(Date.parse(`${t}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
  const beda = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const bulat = Math.round, jml = (L, f) => L.reduce((s, x) => s + (+f(x) || 0), 0);
  const rp = v => `${v < 0 ? '-' : ''}Rp${Math.abs(bulat(v)).toString().replace(/\B(?=(\d{3})+$)/g, '.')}`;

  /* ---------- indikasi ----------
     b: {sel: [{k, m, b, s, d, st}], lapor: [], bayar: [], per, hari, bunga (tarif per bulan, atau fungsi dari tanggal jatuh tempo), jatuh(k, m), lain: []}.
     dh: nomor di koleksi aturan atau nama pajak di daftar dasar hukum; teksnya diambil layar, tidak pernah ditulis di sini. */
  const PASANG = [
    { g: 'K', a: 'pered', p: 'ppnk', pajak: 'PPN', judul: 'Penjualan dan PPN keluaran berbeda dengan SPT', spt: 'SPT Masa PPN', dh: ['PPN keluaran', 5] },
    { g: 'M', a: 'dppm', p: 'ppnm', pajak: 'PPN', judul: 'PPN masukan berbeda dengan SPT', spt: 'SPT Masa PPN', dh: ['PPN masukan', 5], balik: true },
    { g: '21', a: 'gaji', p: 'pph21', pajak: 'PPh 21', judul: 'Biaya gaji dan PPh 21 berbeda dengan SPT', spt: 'SPT Masa PPh 21/26', dh: ['PPh 21', 9, 5] },
    ...[['23', 'PPh 23'], ['42', 'PPh 4(2)'], ['22', 'PPh 22'], ['26', 'PPh 26']].map(([c, n]) => ({ g: c, a: `jasa${c}`, p: `pot${c}`, pajak: n, judul: `${n} berbeda dengan SPT Unifikasi`, spt: 'SPT Masa PPh Unifikasi', dh: [n, 5] }))
  ];
  const DENDA = jenis => (/PPN/.test(jenis) ? 500000 : /Tahunan/.test(jenis) ? 1000000 : 100000); /* UU KUP Pasal 7 ayat (1) */
  /* bagian bulan dihitung penuh, paling lama 24 bulan (UU KUP Pasal 9 ayat 2a) */
  const bulanTelat = (due, tgl) => { const [y, m, d] = due.split('-').map(Number), [y1, m1, d1] = tgl.split('-').map(Number); return Math.min(24, Math.max(1, (y1 - y) * 12 + m1 - m + (d1 > d ? 1 : 0))); };
  function indikasi(b) {
    const out = [], bulan = due => (due && due < b.hari ? bulanTelat(due, b.hari) : 0), tarif = due => (typeof b.bunga === 'function' ? b.bunga(due) : b.bunga);
    const cari = (k, m) => b.sel.find(c => c.k === k && c.m === m);
    const masalah = c => c && (c.st === 'TELUSURI' || c.st === 'DIJELASKAN');
    for (let m = 1; m <= b.per; m++) PASANG.forEach(q => {
      const dasar = cari(q.a, m), pajak = cari(q.p, m);
      if (!masalah(dasar) && !masalah(pajak)) return;
      const d = (pajak && pajak.d) || 0, dd = (dasar && dasar.d) || 0, pokok = Math.max(0, q.balik ? -d : d), jelas = ![dasar, pajak].some(c => c && c.st === 'TELUSURI');
      const naik = pokok > 0 || (!q.balik && dd > 0);
      let risiko = q.g === 'K' && (pokok >= 1e6 || Math.abs(dd) >= 5e7) ? 'Tinggi' : q.g === 'K' || pokok > 0 ? 'Sedang' : 'Rendah';
      if (jelas && risiko === 'Tinggi') risiko = 'Sedang';
      const tindakan = q.g === 'K' ? (naik ? 'Cek faktur yang belum dibuat, lalu betulkan SPT bila memang kurang lapor.' : 'SPT lebih besar dari buku. Cari penjualan yang belum dicatat.')
        : q.g === 'M' ? (pokok ? 'SPT mengkreditkan lebih banyak dari buku. Cek faktur masukannya.' : 'Cek faktur yang belum dikreditkan.')
          : pokok ? 'Lengkapi bukti potongnya, lalu betulkan SPT bila memang kurang.' : 'Cek bukti potong dan dasar pengenaannya.';
      out.push({ id: `eq:${q.g}:${m}`, jenis: 'selisih', judul: q.judul, pajak: q.pajak, spt: q.spt, m, risiko, pokok, bunga: bulat(pokok * tarif(b.jatuh(q.pajak, m)) * bulan(b.jatuh(q.pajak, m))), denda: 0, jelas, tindakan, ke: 'ekualisasi', pos: masalah(pajak) ? q.p : q.a, dh: q.dh, angka: { dasar, pajak } });
    });
    b.lapor.filter(r => (r.masa || 1) <= b.per && r.due < b.hari && (r.denda || r.st === 'Belum lapor')).forEach(r => out.push({
      id: `lapor:${r.jenis}:${r.masa}`, jenis: 'lapor', judul: `${r.jenis} ${r.lapor ? 'terlambat dilaporkan' : 'belum dilaporkan'}`, pajak: r.jenis, spt: r.jenis, m: r.masa, risiko: 'Sedang', pokok: 0, bunga: 0, denda: r.denda || DENDA(r.jenis),
      tindakan: r.lapor ? 'Siapkan bukti lapor. Dendanya ditagih lewat STP.' : 'Laporkan SPT-nya.', ke: r.masa ? 'spt-masa' : 'lapor', dh: [3, 4], fakta: { due: r.due, lapor: r.lapor || '', bpe: r.bpe || '' }
    }));
    b.bayar.filter(r => r.masa <= b.per && r.due < b.hari).forEach(r => {
      const kurang = Math.max(0, r.v - (r.paid || 0)), belum = r.st === 'Belum setor' || /^Kurang/.test(r.st);
      if (!belum && !r.bunga) return;
      out.push({
        id: `bayar:${r.pajak}:${r.masa}`, jenis: 'bayar', judul: `${r.pajak} ${belum ? (r.paid ? 'kurang disetor' : 'belum disetor') : 'terlambat disetor'}`, pajak: r.pajak, m: r.masa, risiko: belum ? 'Tinggi' : 'Sedang',
        pokok: belum ? kurang : 0, bunga: belum ? bulat(kurang * tarif(r.due) * bulan(r.due)) : r.bunga, denda: 0, tindakan: belum ? 'Setor kekurangannya, lalu catat NTPN.' : 'Siapkan bukti setor. Bunganya ditagih lewat STP.', ke: 'bayar', dh: [3, 5],
        fakta: { due: r.due, wajib: r.v, disetor: r.paid || 0, tgl: r.tgl || '', ntpn: r.ntpn || '' }
      });
    });
    (b.lain || []).forEach(x => out.push({ jenis: 'lain', m: 0, pajak: 'PPh Badan', pokok: 0, bunga: 0, denda: 0, dh: [], ...x }));
    const U = { Tinggi: 0, Sedang: 1, Rendah: 2 };
    return out.map((x, i) => ({ ...x, i })).sort((x, y) => U[x.risiko] - U[y.risiko] || (y.pokok + y.bunga + y.denda) - (x.pokok + x.bunga + x.denda) || x.i - y.i);
  }
  /* Kurang lapor dan kurang setor untuk pajak dan masa yang sama adalah uang yang sama, jadi dihitung sekali. */
  function ringkas(L) {
    const G = new Map();
    L.filter(x => x.jenis === 'selisih' || x.jenis === 'bayar').forEach(x => { const k = `${x.pajak}|${x.m}`, g = G.get(k) || { selisih: 0, bayar: 0 }; g[x.jenis] += x.pokok + x.bunga; G.set(k, g); });
    const potensi = jml([...G.values()], g => Math.max(g.selisih, g.bayar)) + jml(L, x => x.denda) + jml(L.filter(x => x.jenis === 'lain'), x => x.pokok);
    const n = r => L.filter(x => x.risiko === r).length, skor = Math.min(100, n('Tinggi') * 25 + n('Sedang') * 10 + n('Rendah') * 3);
    return { potensi: bulat(potensi), skor, tingkat: skor >= 40 ? 'Tinggi' : skor >= 20 ? 'Sedang' : 'Rendah', tinggi: n('Tinggi'), jelas: L.filter(x => x.jelas).length };
  }

  /* ---------- draf jawaban: hanya fakta yang ada di data. Yang belum diketahui ditandai [Lengkapi: ...] ---------- */
  function jawab(x, { masa, tgl = t => t, penjelasan = '', nama = {} }) {
    const f = x.fakta || {}, di = x.m ? ` masa ${masa}` : '';
    if (x.jenis === 'selisih') {
      const baris = [x.angka.dasar, x.angka.pajak].filter(c => c && c.s != null).map(c => `${nama[c.k] || 'Nilai'} menurut pembukuan ${rp(c.b)}, sedangkan di ${x.spt} ${rp(c.s)}, selisih ${rp(Math.abs(c.d))}.`);
      return [`Untuk${di}:`, ...baris, penjelasan ? `Penyebab selisih: ${penjelasan}` : '[Lengkapi: penyebab selisih dan tindak lanjutnya]'].join('\n');
    }
    if (x.jenis === 'lapor') return f.lapor ? `${x.spt}${di} disampaikan tanggal ${tgl(f.lapor)}${f.bpe ? ` dengan nomor BPE ${f.bpe}` : ''}. Batas pelaporannya ${tgl(f.due)}.\n[Lengkapi: alasan keterlambatan]` : `${x.spt}${di} belum disampaikan. Batas pelaporannya ${tgl(f.due)}.\n[Lengkapi: alasan dan rencana pelaporannya]`;
    if (x.jenis === 'bayar') return `${x.pajak}${di} menurut pembukuan ${rp(f.wajib)}. ${f.disetor ? `Yang sudah disetor ${rp(f.disetor)}${f.tgl ? `, terakhir tanggal ${tgl(f.tgl)}` : ''}${f.ntpn ? ` dengan NTPN ${f.ntpn}` : ''}.` : 'Belum ada setoran yang tercatat.'} Batas setornya ${tgl(f.due)}.\n[Lengkapi: ${x.pokok ? 'alasan dan rencana penyetoran' : 'alasan keterlambatan'}]`;
    return `${x.judul}.\n[Lengkapi: penjelasannya]`;
  }

  /* ---------- batas waktu (PMK 111/2025: 14 hari, perpanjangan paling lama 7 hari) ---------- */
  function batas(s, hari) {
    if (!tglSah(s.mulai)) return null;
    const normal = geser(s.mulai, HARI_JAWAB), akhir = s.panjang ? geser(normal, HARI_TAMBAH) : normal, sisa = beda(hari, akhir), terbuka = s.st === 'draft' || s.st === 'setuju';
    return { normal, akhir, sisa, lewat: terbuka && sisa < 0, bisaPanjang: terbuka && !s.panjang && s.tgl >= MULAI_PMK111 && hari <= normal };
  }

  /* ---------- surat ----------
     Isi hanya bisa diubah saat draft. Setelah disetujui harus dibuka lagi (dengan alasan) sebelum diubah. */
  const catat = (s, a, o, ket) => ({ ...s, riwayat: [...(s.riwayat || []), { a, st: s.st, oleh: o.oleh || '', waktu: o.waktu || '', ...(ket ? { ket } : {}) }] });
  function kepala(d, o) {
    const no = rapi(d.no), kpp = rapi(d.kpp);
    if (nomor(no).length < 5) gagal('Isi nomor SP2DK sesuai suratnya.');
    if (!tglSah(d.tgl) || d.tgl > o.hari) gagal('Tanggal SP2DK tidak valid atau melewati hari ini.');
    if (!CARA.includes(d.cara)) gagal('Pilih cara SP2DK diterima.');
    if (!tglSah(d.mulai) || d.mulai < d.tgl || d.mulai > o.hari) gagal('Tanggal terbit, kirim, atau serah tidak boleh sebelum tanggal surat atau melewati hari ini.');
    if (kpp.length < 5) gagal('Isi nama KPP yang menerbitkan.');
    const m1 = +d.m1, m2 = +d.m2;
    if (!(m1 >= 1 && m2 <= 12 && m1 <= m2)) gagal('Rentang masa pajak tidak valid.');
    if ((o.nomorLain || []).some(n => nomor(n) === nomor(no))) gagal('Nomor SP2DK ini sudah dicatat.');
    return { no, tgl: d.tgl, cara: d.cara, mulai: d.mulai, kpp, m1, m2 };
  }
  const baru = (d, o) => catat({ id: o.id, ...kepala(d, o), tahun: o.tahun, st: 'draft', poin: [], pj: {}, riwayat: [] }, 'catat', o);
  function isiPoin(d) {
    const judul = rapi(d.judul), teks = String(d.jawab ?? '').replace(/\r/g, '').trim();
    if (judul.length < 5) gagal('Tulis hal yang ditanyakan.');
    if (!JENIS.includes(d.jenis)) gagal('Pilih jenis tanggapan.');
    if (teks.length > 5000) gagal('Jawaban terlalu panjang. Pindahkan rinciannya ke lampiran.');
    const djp = rapi(d.djp).replace(/^rp/i, '').replace(/[.\s]/g, '');
    if (djp && !/^\d+$/.test(djp)) gagal('Nilai menurut DJP diisi angka saja.');
    return { judul, jenis: d.jenis, jawab: teks, djp: djp ? +djp : null, dok: String(d.dok ?? '').split('\n').map(rapi).filter(Boolean).slice(0, 30) };
  }
  function periksa(s) {
    const P = [], w = teks => P.push(teks);
    if (!(s.poin || []).length) w('Belum ada poin jawaban.');
    (s.poin || []).forEach((p, i) => {
      if (KOSONG.test(p.jawab)) w(`Poin ${i + 1} masih punya bagian [Lengkapi].`);
      else if (p.jawab.length < 20) w(`Jawaban poin ${i + 1} terlalu pendek.`);
    });
    if (rapi((s.pj || {}).nama).length < 3 || !rapi((s.pj || {}).jabatan)) w('Nama dan jabatan penanda tangan belum diisi.');
    return P;
  }
  function ubah(s, aksi, d, o) {
    const alasan = rapi(d.alasan), draft = () => { if (s.st !== 'draft') gagal('Surat yang sudah disetujui harus dibuka lagi sebelum diubah.'); };
    const perluAlasan = () => { if (alasan.length < 5) gagal('Tulis alasannya.'); };
    switch (aksi) {
      case 'kepala': draft(); return catat({ ...s, ...kepala(d, o) }, 'kepala', o);
      case 'pj': {
        draft();
        const pj = { nama: rapi(d.nama), jabatan: rapi(d.jabatan), kota: rapi(d.kota), noSurat: rapi(d.noSurat), tambahan: String(d.tambahan ?? '').trim().slice(0, 2000) };
        if (pj.nama.length < 3 || !pj.jabatan) gagal('Isi nama dan jabatan penanda tangan.');
        return catat({ ...s, pj }, 'pj', o);
      }
      case 'poin': {
        draft();
        const isi = isiPoin(d), lama = s.poin.find(p => p.id === d.id);
        if (!lama && s.poin.some(p => d.ind && p.ind === d.ind)) gagal('Hal ini sudah ada di surat.');
        const poin = lama ? s.poin.map(p => (p === lama ? { ...p, ...isi, ...(d.angka !== undefined ? { angka: d.angka } : {}) } : p))
          : [...s.poin, { id: Math.max(0, ...s.poin.map(p => p.id)) + 1, ...(d.ind ? { ind: d.ind, m: d.m || 0 } : {}), ...(d.angka ? { angka: d.angka } : {}), ...isi }];
        return catat({ ...s, poin }, lama ? 'poin-ubah' : 'poin-tambah', o, isi.judul);
      }
      case 'poin-hapus': {
        draft();
        const p = s.poin.find(x => x.id === d.id);
        if (!p) gagal('Poin tidak ditemukan.');
        return catat({ ...s, poin: s.poin.filter(x => x !== p) }, 'poin-hapus', o, p.judul);
      }
      case 'panjang': {
        const b = batas(s, o.hari);
        if (!['draft', 'setuju'].includes(s.st) || s.panjang) gagal('Perpanjangan tidak bisa dicatat lagi.');
        if (s.tgl < MULAI_PMK111) gagal('Perpanjangan baru diatur sejak 1 Januari 2026.');
        if (!tglSah(d.tgl) || d.tgl < s.mulai || d.tgl > o.hari) gagal('Tanggal pemberitahuan tidak valid.');
        if (d.tgl > b.normal) gagal('Pemberitahuan harus diterima KPP sebelum batas 14 hari berakhir.');
        if (rapi(d.bukti).length < 3) gagal('Isi nomor bukti penerimaan pemberitahuannya.');
        return catat({ ...s, panjang: { tgl: d.tgl, bukti: rapi(d.bukti) } }, 'panjang', o, rapi(d.bukti));
      }
      case 'setuju': {
        draft();
        const P = periksa(s);
        if (P.length) gagal(P[0]);
        if (d.ok !== true) gagal('Centang pernyataan bahwa isi surat sudah diperiksa.');
        const { setuju, ...x } = s;
        return catat({ ...x, st: 'setuju', setuju: { oleh: o.oleh || '', waktu: o.waktu || '' } }, 'setuju', o);
      }
      case 'buka': {
        if (s.st !== 'setuju') gagal('Hanya surat yang disetujui dan belum dikirim yang bisa dibuka lagi.');
        perluAlasan();
        const { setuju, ...x } = s;
        return catat({ ...x, st: 'draft' }, 'buka', o, alasan);
      }
      case 'kirim': {
        if (s.st !== 'setuju') gagal('Surat harus disetujui dulu sebelum dicatat terkirim.');
        if (d.ok !== true) gagal('Centang pernyataan bahwa surat sudah dikirim.');
        if (!tglSah(d.tgl) || d.tgl < s.mulai || d.tgl > o.hari) gagal('Tanggal kirim tidak valid.');
        if (!KIRIM.includes(d.cara)) gagal('Pilih cara pengiriman.');
        if (rapi(d.bukti).length < 3) gagal('Isi nomor bukti penerimaan atau resi.');
        return catat({ ...s, st: 'kirim', kirim: { tgl: d.tgl, cara: d.cara, bukti: rapi(d.bukti) } }, 'kirim', o, rapi(d.bukti));
      }
      case 'selesai': {
        if (s.st !== 'kirim') gagal('Hasil baru bisa dicatat setelah tanggapan dikirim.');
        if (!tglSah(d.tgl) || d.tgl < s.kirim.tgl || d.tgl > o.hari) gagal('Tanggal hasil tidak valid.');
        if (rapi(d.teks).length < 10) gagal('Tulis hasil dari KPP minimal 10 huruf.');
        return catat({ ...s, st: 'selesai', hasil: { tgl: d.tgl, teks: rapi(d.teks) } }, 'selesai', o);
      }
      case 'batal':
        if (!['draft', 'setuju'].includes(s.st)) gagal('Surat yang sudah dikirim tidak bisa dibatalkan.');
        perluAlasan();
        return catat({ ...s, st: 'batal' }, 'batal', o, alasan);
      default: return gagal('Tindakan tidak dikenal.');
    }
  }

  /* ---------- bantuan AI (opsional): nama dan nomor disamarkan, hasilnya ditolak bila mengubah fakta ---------- */
  function samarkan(teks, rahasia = []) {
    const peta = [], ganti = asli => { let i = peta.indexOf(asli); if (i < 0) i = peta.push(asli) - 1; return `{{${String.fromCharCode(65 + (i % 26))}${i >= 26 ? 'X'.repeat(Math.floor(i / 26)) : ''}}}`; };
    let t = String(teks);
    [...new Set(rahasia.map(rapi).filter(x => x.length >= 3))].sort((a, b) => b.length - a.length).forEach(n => { t = t.split(n).join(ganti(n)); });
    /* NPWP, NIK, nomor faktur, NTPN, BPE: deret angka panjang atau kode huruf dan angka. Nilai rupiah memakai titik, jadi tidak ikut. */
    [/\b\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}\b/g, /\b\d{10,}\b/g, /\b(?=[A-Z0-9\-/.]*\d)(?=[A-Z0-9\-/.]*[A-Z])[A-Z0-9][A-Z0-9\-/.]{6,}[A-Z0-9]\b/g].forEach(re => { t = t.replace(re, ganti); });
    return { teks: t, kembali: h => peta.reduce((s, asli) => s.split(ganti(asli)).join(asli), String(h)) };
  }
  const RUJUKAN = /\b(?:pasal|ayat|pmk|undang-undang|uu|pp|per|se|kmk|kep|perppu)\b[\s\-./]*[\w()./\-]*\d[\w()./\-]*/gi;
  const KLAIM = /\b(?:telah|sudah|akan|segera)\s+(?:kami\s+)?(?:di)?(?:setor\w*|bayar\w*|lapor\w*|betul\w*|lunas\w*|terbit\w*|perbaiki\w*|menyetor\w*|membayar\w*|melapor\w*|membetul\w*)/gi;
  const ambil = (t, re) => (String(t).match(re) || []).map(x => x.toLowerCase().replace(/\s+/g, ' ').replace(/[.,;:]+$/, ''));
  function periksaAi(asal, hasil) {
    const t = String(hasil || '').trim();
    if (t.length < 20) return { ok: false, sebab: 'Jawaban AI kosong atau terlalu pendek.' };
    if (/NEEDS_REVIEW/.test(t)) return { ok: false, sebab: 'AI tidak bisa merapikan teks ini.' };
    const angka = s => ambil(s, /\d[\d.,]*/g).sort().join('|');
    if (angka(asal) !== angka(t)) return { ok: false, sebab: 'AI mengubah, menambah, atau menghapus angka.' };
    const baru = re => ambil(t, re).filter(x => !ambil(asal, re).includes(x));
    if (baru(RUJUKAN).length) return { ok: false, sebab: 'AI menambahkan dasar hukum yang tidak ada di teks asal.' };
    if (baru(KLAIM).length) return { ok: false, sebab: 'AI menambahkan pernyataan yang tidak ada di teks asal.' };
    const k = s => (String(s).match(/\{\{[A-Z]+\}\}/g) || []).sort().join('|');
    if (k(asal) !== k(t)) return { ok: false, sebab: 'AI menghilangkan nama atau nomor.' };
    if (KOSONG.test(asal) !== KOSONG.test(t)) return { ok: false, sebab: 'AI mengubah bagian [Lengkapi].' };
    return { ok: true, teks: t };
  }

  /* ---------- isi surat, urutannya mengikuti pokok Lampiran II PMK 111/2025 ---------- */
  function surat(s, wp, tgl) {
    const B = [], p = (t, x) => B.push({ t: 'p', teks: t, ...x }), pj = s.pj || {}, blank = '........................';
    const [y, m, h] = String(s.kirim ? s.kirim.tgl : wp.hari).split('-');
    p(wp.nama, { tebal: true, tengah: true, besar: true });
    p([wp.alamat, wp.telp && `Telepon ${wp.telp}`, wp.email && `Email ${wp.email}`].filter(Boolean).join(' · ') || blank, { tengah: true });
    if (s.st === 'draft') p('DRAFT, BELUM DISETUJUI', { tebal: true, tengah: true });
    if (s.st === 'batal') p('DIBATALKAN', { tebal: true, tengah: true });
    B.push({ t: 'data', baris: [['Nomor', pj.noSurat || blank], ['Tanggal', tgl(`${y}-${m}-${h}`)], ['Lampiran', `${new Set(s.poin.flatMap(x => x.dok)).size} dokumen`], ['Hal', 'Tanggapan atas Surat Permintaan Penjelasan atas Data dan/atau Keterangan']] });
    p(`Yth. Kepala ${s.kpp}`);
    p('Dengan hormat,');
    p(`Sehubungan dengan Surat Permintaan Penjelasan atas Data dan/atau Keterangan nomor ${s.no} tanggal ${tgl(s.tgl)} untuk ${wp.rentang}, kami:`);
    B.push({ t: 'data', baris: [['Nama', wp.nama], ['NPWP', wp.npwp || blank], ['Alamat', wp.alamat || blank], ['Telepon', wp.telp || blank], ['Email', wp.email || blank]] });
    p('menyampaikan tanggapan sebagai berikut.');
    s.poin.forEach((x, i) => {
      p(`${i + 1}. ${x.judul}`, { tebal: true });
      p(`Bentuk tanggapan: ${x.jenis}${x.djp != null ? `. Nilai menurut SP2DK: ${rp(x.djp)}` : ''}.`);
      String(x.jawab).split('\n').filter(Boolean).forEach(t => p(t));
    });
    if (pj.tambahan) { p('Keterangan tambahan', { tebal: true }); pj.tambahan.split('\n').filter(Boolean).forEach(t => p(t)); }
    const dok = [...new Set(s.poin.flatMap(x => x.dok))];
    p('Dokumen pendukung', { tebal: true });
    if (dok.length) dok.forEach((t, i) => p(`${i + 1}. ${t}`)); else p('Tidak ada.');
    p('Demikian tanggapan ini kami sampaikan sesuai keadaan yang sebenarnya.');
    p(`${pj.kota || blank}, ${tgl(`${y}-${m}-${h}`)}`, { atas: true });
    p(wp.nama); p(''); p(''); p('');
    p(pj.nama || blank, { tebal: true }); p(pj.jabatan || blank);
    return B;
  }

  /* ---------- berkas Word (.docx) tanpa pustaka luar ---------- */
  const TABEL = (() => { const T = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[i] = c >>> 0; } return T; })();
  const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TABEL[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(berkas) {
    const E = new TextEncoder(), bagian = [], pusat = [];
    let pos = 0;
    const tulis = (sig, isi) => { const u = new Uint8Array(4 + isi.reduce((n, [p]) => n + p, 0)), v = new DataView(u.buffer); v.setUint32(0, sig, true); let o = 4; isi.forEach(([p, x]) => { if (p === 2) v.setUint16(o, x, true); else v.setUint32(o, x, true); o += p; }); return u; };
    berkas.forEach(([nama, isi]) => {
      const n = E.encode(nama), d = E.encode(isi), k = crc(d), umum = [[2, 20], [2, 0x0800], [2, 0], [2, 0], [2, 0x5C21], [4, k], [4, d.length], [4, d.length], [2, n.length], [2, 0]];
      const kepalaLokal = tulis(0x04034B50, umum);
      pusat.push([tulis(0x02014B50, [[2, 20], ...umum, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]]), n]);
      bagian.push(kepalaLokal, n, d);
      pos += kepalaLokal.length + n.length + d.length;
    });
    const awal = pos;
    pusat.forEach(([h, n]) => { bagian.push(h, n); pos += h.length + n.length; });
    bagian.push(tulis(0x06054B50, [[2, 0], [2, 0], [2, berkas.length], [2, berkas.length], [4, pos - awal], [4, awal], [2, 0]]));
    const out = new Uint8Array(jml(bagian, b => b.length));
    let o = 0;
    bagian.forEach(b => { out.set(b, o); o += b.length; });
    return out;
  }
  const xml = v => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function docx(B) {
    const run = (t, x = {}) => `<w:r><w:rPr>${x.tebal ? '<w:b/>' : ''}${x.besar ? '<w:sz w:val="28"/>' : ''}</w:rPr><w:t xml:space="preserve">${xml(t)}</w:t></w:r>`;
    const par = (t, x = {}) => `<w:p><w:pPr>${x.tebal && !x.tengah ? '<w:keepNext/>' : ''}<w:spacing${x.atas ? ' w:before="360"' : ''} w:after="${x.rapat ? 40 : 120}"/>${x.tengah ? '<w:jc w:val="center"/>' : ''}</w:pPr>${run(t, x)}</w:p>`;
    const sel = (t, w) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr>${par(t, { rapat: true })}</w:tc>`;
    const isi = B.map(b => (b.t === 'data'
      ? `<w:tbl><w:tblPr><w:tblW w:w="9070" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="1700"/><w:gridCol w:w="7370"/></w:tblGrid>${b.baris.map(([k, v]) => `<w:tr>${sel(k, 1700)}${sel(`: ${v}`, 7370)}</w:tr>`).join('')}</w:tbl>${par('')}`
      : par(b.teks, b))).join('');
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', P = 'http://schemas.openxmlformats.org/package/2006';
    const J = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
    return zip([
      ['[Content_Types].xml', `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${J}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${J}styles+xml"/></Types>`],
      ['_rels/.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`],
      ['word/_rels/document.xml.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ['word/styles.xml', `${H}<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`],
      ['word/document.xml', `${H}<w:document xmlns:w="${W}"><w:body>${isi}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`]
    ]);
  }

  /* ---------- bantuan ekualisasi ---------- */
  const teksCatatan = q => (typeof q === 'string' ? q : (q && q.teks) || '');
  /* tarif untuk perkiraan, selalu dari tax.js: PPN efektif, lapisan terendah Pasal 17, dan PPh Badan */
  function tarif(tgl) {
    const ambilAturan = (jenis, objectCode) => { const r = root.resolveTaxRule(jenis, { date: tgl, objectCode }); return r.ok ? r.rule : null; };
    const p = ambilAturan('PPN', 'NL'), b = ambilAturan('PPh Badan', 'UMUM');
    return { ppn: p ? p.rate * p.baseFactor : 0, pph21: root.progressivePasal17(1e6, tgl) / 1e6, badan: b ? b.rate : 0 };
  }
  /* uang masuk dari penjualan dan pelunasan yang dicatat lewat jurnal bebas atau Upload GL */
  const kasJurnal = L => jml(L.filter(x => x.jenis === 'Lain' && !x.auto && x.J), x => {
    const kas = jml(x.J.filter(j => /^110/.test(j.a)), j => j.d - j.k), lawan = jml(x.J.filter(j => /^(40|1122|2191-01)/.test(j.a)), j => j.k - j.d);
    return kas > 0 && x.J.some(j => /^(40|1122)/.test(j.a) && j.k > j.d) ? Math.min(kas, Math.max(0, lawan)) : 0;
  });

  /* uang muka pelanggan yang diterima, dikurangi retur penjualan yang uangnya dikembalikan.
     Uang muka tanpa PPN baru masuk peredaran saat dipakai, jadi dihitung di saat itu */
  const kasMuka = L => jml(L, x => x.um && x.um.arah === 'J' ? (x.um.ppn ? !x.um.pakai : x.um.pakai) ? x.um.dpp + (x.um.ppn || 0) : 0
    : x.retur && x.retur.arah === 'J' && x.retur.sel !== 'potong' ? -(x.retur.dpp + (x.retur.ppn || 0)) : 0);

  root.Eku = { teks: teksCatatan, tarif, kasJurnal, kasMuka };
  root.Sp2dk = Object.freeze({ TAHAP, CARA, KIRIM, JENIS, PASANG, HARI_JAWAB, HARI_TAMBAH, indikasi, ringkas, jawab, batas, baru, ubah, periksa, samarkan, periksaAi, surat, docx, nomor, rp });
})(typeof window !== 'undefined' ? window : globalThis);
