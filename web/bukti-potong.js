/* Bukti potong yang dibuat perusahaan: daftar dari transaksi, pemeriksaan kelengkapan, dan perubahan status.
   Tidak menyentuh layar dan tidak menyimpan apa pun. Nomor resmi hanya berasal dari Coretax; tidak pernah dibuat di sini. */
(root => {
  'use strict';
  const PI = root.PajakInti;
  const digit = v => String(v || '').replace(/\D/g, '');
  const rapi = v => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const nomor = v => String(v || '').toUpperCase().replace(/\s/g, '');
  const AWALAN = { 'PPh 21': '21-', 'PPh 22': '22-', 'PPh 23': '24-', 'PPh 4(2)': '28-', 'PPh 26': '27-' };
  const POLA_KOP = /^\d{2}-\d{3}-\d{2}$/;
  const POLA_NOMOR = /^[0-9A-Z]{6,}$/;
  const STATUS = Object.freeze({ draft: 'Draft', siap: 'Siap diterbitkan', nomor: 'Nomor belum dikonfirmasi', terbit: 'Diterbitkan', batal: 'Dibatalkan' });

  /* kode objek dari COA Coretax: hanya dipakai bila tepat satu yang cocok dengan pasalnya */
  function kopDariTeks(teks, jenis) {
    const semua = (String(teks || '').match(/\d{2}-\d{3}-(?:\d{2}|xx)/g) || []).filter(k => k.startsWith(AWALAN[jenis] || '?'));
    return { satu: semua.length === 1 && POLA_KOP.test(semua[0]) ? semua[0] : '', pilihan: semua.filter(k => POLA_KOP.test(k)) };
  }
  const akunDasar = x => {
    const L = [...new Set((x.jl || []).map(b => (Array.isArray(b) ? b : [b.a, b.d])).filter(b => +b[1] > 0 && /^(5|14(?!23)|15|16)/.test(b[0])).map(b => b[0]))];
    return L.length === 1 ? L[0] : '';
  };

  /* satu transaksi bisa berisi beberapa pasal, dan satu pembayaran gaji berisi beberapa pegawai */
  function pecah(x, k) {
    if (x.auto) return [];
    /* PPh 21 yang nihil atau lebih potong tetap ada bukti potongnya */
    if (x.jenis === 'Biaya' && x.pphJ && (+x.pph > 0 || (x.pphJ === 'PPh 21' && x.pphT != null && x.pphT !== ''))) {
      const dasar = { jenis: x.pphJ, akun: x.kat, dpp: +x.dpp || 0, pph: +x.pph, tarif: +x.pphT || null };
      return x.pphJ === 'PPh 21' ? pegawaiDari(x, dasar, k) : [dasar];
    }
    if (x.jenis !== 'Lain') return [];
    if (x.sub === 'Jurnal universal') {
      return (x.jlm || []).filter(b => b && b.auto === 'PPh' && b.side === 'pot' && +b.pph > 0)
        .map(b => ({ jenis: b.pphJ, akun: '', kop: b.kop || '', dpp: +b.dpp || 0, pph: +b.pph, tarif: null }));
    }
    if (!PI.bebas(x) || x.src === 'Buku vs Coretax') return []; /* koreksi nilai, bukti potongnya di transaksi asal */
    return PI.bacaDokumen(x).pph.filter(p => p.pph > 0).flatMap(p => {
      const dasar = { jenis: p.jenis, akun: akunDasar(x), dpp: p.dpp, pph: p.pph, tarif: null };
      return p.jenis === 'PPh 21' ? pegawaiDari(x, dasar, k) : [dasar];
    });
  }
  function pegawaiDari(x, dasar, k) {
    const L = k.gaji ? k.gaji(x) : [];
    if (!L.length) return [dasar];
    const jumlah = L.reduce((s, l) => s + (+l.p || 0), 0);
    if (L.length === 1) return [{ ...dasar, ...(L[0].pr ? { dpp: dasar.dpp + L[0].pr, tarif: null } : {}), nama: L[0].n, st: L[0].st, ptkp: L[0].ptkp }];
    if (Math.abs(jumlah - dasar.pph) > L.length) return [{ ...dasar, bedaRincian: jumlah }];
    return L.map(l => ({ ...dasar, nama: l.n, st: l.st, ptkp: l.ptkp, dpp: +l.b || 0, pph: +l.p || 0, orang: true }));
  }

  /* k: {dokumen, catatan, mitra(nama), pegawai(nama), gaji(x), teksKop(akun), saranKop(akun, jenis), nomorContoh(x)}
     saranKop hanya ditampilkan sebagai kemungkinan; pengguna yang memilih */
  function daftar(k) {
    const catatan = k.catatan || {}, out = [];
    k.dokumen.forEach(x => {
      const bagian = pecah(x, k), hitung = {};
      bagian.forEach(b => {
        const kunciDasar = `${x.id}|${b.jenis}${b.orang ? '|' + rapi(b.nama) : ''}`;
        const n = hitung[kunciDasar] = (hitung[kunciDasar] || 0) + 1;
        const kunci = n > 1 ? `${kunciDasar}|${n}` : kunciDasar;
        const rec = catatan[kunci] || {};
        const nama = b.nama && !/^Pegawai \d+ \(/.test(b.nama) ? b.nama : x.mitra && x.mitra !== '–' && !b.orang ? x.mitra : b.nama || '';
        const m = k.mitra(nama) || {}, p = (b.jenis === 'PPh 21' && k.pegawai(nama)) || null;
        let st = p ? p.st : b.st;
        const teks = b.kop ? { satu: b.kop, pilihan: [b.kop] } : b.jenis === 'PPh 21' && st === 'Tetap' ? { satu: '21-100-01', pilihan: ['21-100-01'] } : kopDariTeks(k.teksKop(b.akun), b.jenis);
        if (!st && teks.satu === '21-100-01') st = 'Tetap'; /* akun gaji pegawai tetap */
        const satu = bagian.length === 1;
        const no = nomor(satu ? x.nbp : rec.no), contoh = !no && satu && k.nomorContoh ? k.nomorContoh(x) : '';
        const status = no ? (rec.st === 'terbit' && rec.konfirmasi && nomor(rec.no) === no ? 'terbit' : 'nomor') : contoh ? 'terbit' : rec.st === 'batal' ? 'batal' : rec.st === 'siap' ? 'siap' : 'draft';
        const row = {
          kunci, id: x.id, x, satu, jenis: b.jenis, akun: b.akun, orang: !!b.orang, tgl: x.tgl, masa: +x.tgl.slice(5, 7), nama,
          bukti: b.jenis === 'PPh 21' ? (st === 'Tetap' ? (+x.tgl.slice(5, 7) === 12 || (p && p.akhir === x.tgl.slice(0, 7)) ? 'BPA1' : 'BPMP') : 'BP21') : b.jenis === 'PPh 26' ? 'BPNR' : 'BPPU',
          identitas: digit((p && p.nik) || m.id), negara: m.negara || '', pegawai: p, ptkp: (p && p.ptkp) || b.ptkp || '', st,
          kop: rec.kop || teks.satu, kopDipilih: !!rec.kop, kopPilihan: teks.pilihan.length || !k.saranKop ? teks.pilihan : k.saranKop(b.akun, b.jenis), dpp: b.dpp, pph: b.pph,
          tarif: b.tarif != null ? b.tarif : b.dpp ? b.pph / b.dpp : 0, bedaRincian: b.bedaRincian || 0,
          dasarNo: x.no || x.vch || '', no: no || contoh, contoh: !!contoh, status, rec
        };
        row.berubah = (status === 'terbit' || status === 'nomor' || status === 'siap') && rec.dasar ? bedaDasar(rec.dasar, dasarDari(row)) : [];
        out.push(row);
      });
    });
    return out;
  }
  const dasarDari = r => ({ nama: r.nama, identitas: r.identitas.slice(-4), kop: r.kop, tgl: r.tgl, dpp: Math.round(r.dpp), pph: Math.round(r.pph) });
  const NAMA_DASAR = { nama: 'nama', identitas: 'NPWP/NIK', kop: 'kode objek', tgl: 'tanggal', dpp: 'dasar pajak', pph: 'nilai PPh' };
  const bedaDasar = (a, b) => Object.keys(NAMA_DASAR).filter(q => String(a[q] ?? '') !== String(b[q] ?? '')).map(q => NAMA_DASAR[q]);

  /* nomor sudah tercatat, tetapi transaksinya dihapus atau isinya berubah sampai tidak dikenali */
  const yatim = (rows, catatan) => {
    const ada = new Set(rows.map(r => r.kunci));
    return Object.entries(catatan || {}).filter(([kunci, r]) => !ada.has(kunci) && r && r.no && r.st === 'terbit').map(([kunci, r]) => ({ kunci, ...r }));
  };

  /* wajib = belum boleh ditandai siap; cek = boleh, tetapi perlu dilihat */
  function periksa(r, k) {
    const out = [], wajib = (kunci, teks, ke) => out.push({ kunci, berat: 'wajib', teks, ke }), cek = (kunci, teks, ke) => out.push({ kunci, berat: 'cek', teks, ke });
    const pemotong = digit(k.npwp);
    if (pemotong.length !== 16) wajib('pemotong', pemotong ? `NPWP perusahaan ${pemotong.length} angka, Coretax memakai 16` : 'NPWP perusahaan belum diisi', 'profil');
    const ke = r.jenis === 'PPh 21' ? 'pihak-lain' : 'identitas-lt';
    if (r.bedaRincian) wajib('rincian', 'Jumlah PPh per pegawai tidak sama dengan yang dipotong di buku', 'kewajiban');
    if (!r.nama || /^Pegawai \d+ \(/.test(r.nama)) wajib('nama', 'Nama penerima belum diisi', r.jenis === 'PPh 21' ? 'kewajiban' : ke);
    else if (r.jenis === 'PPh 26') {
      if (!r.identitas) wajib('identitas', 'Nomor pajak luar negeri penerima belum diisi', ke);
      if (!r.negara || r.negara === 'IDN') wajib('negara', 'Negara penerima belum diisi', ke);
    } else if (r.identitas.length !== 16) wajib('identitas', r.identitas ? `NPWP/NIK penerima ${r.identitas.length} angka, seharusnya 16` : 'NPWP/NIK penerima belum diisi', ke);
    if (r.jenis === 'PPh 21' && r.nama && !r.pegawai) (r.bukti !== 'BP21' ? wajib : cek)('pegawai', 'Belum ada di data pegawai, jadi status dan PTKP belum pasti', 'pihak-lain');
    if (!AWALAN[r.jenis]) wajib('jenis', 'Jenis PPh tidak dikenali');
    if (!r.kop) wajib('kop', r.kopPilihan.length ? 'Kode objek pajak belum pasti, pilih yang sesuai' : 'Kode objek pajak belum dipilih');
    else if (!POLA_KOP.test(r.kop) || !r.kop.startsWith(AWALAN[r.jenis] || '?')) wajib('kop', `Kode objek ${r.kop} bukan untuk ${r.jenis}`);
    if (!(r.dpp > 0)) wajib('dpp', 'Dasar pajak belum bisa dipastikan dari transaksinya');
    if (!(r.pph > 0) && (r.jenis !== 'PPh 21' || r.bukti === 'BP21')) wajib('pph', 'Nilai PPh nol');
    if (r.dpp > 0 && r.pph > 0 && r.jenis !== 'PPh 21') {
      const c = PI.cocokkanTarif(r.jenis, r.tgl, Math.round(r.tarif * 1e4) / 1e4), persen = v => (v * 100).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '%';
      if (Math.abs(r.dpp * r.tarif - r.pph) > 2) wajib('hitung', 'Dasar pajak × tarif tidak sama dengan nilai PPh');
      if (!c.aturan) (r.jenis === 'PPh 26' ? cek : wajib)('tarif', `Tarif ${persen(r.tarif)} tidak ada di aturan ${r.jenis} pada tanggal itu${c.sah.length ? ` (yang ada: ${c.sah.map(persen).join(', ')})` : ''}`);
      else {
        const t = r.kop ? PI.tarifKop(r.kop, r.tgl) : null;
        if (t != null && Math.abs(t - r.tarif * 100) > 0.005) wajib('tarif', `Kode objek ${r.kop} bertarif ${persen(t / 100)}, di transaksi ${persen(r.tarif)}`);
      }
    }
    if (!r.x.no) cek('dasar', 'Nomor invoice belum diisi; yang dipakai nomor voucher');
    if (r.tgl > k.hariIni) wajib('tanggal', 'Tanggal pemotongan masih di depan');
    if (r.ganda) cek('ganda', 'Pegawai ini punya beberapa pembayaran di masa yang sama. Di Coretax biasanya digabung menjadi satu bukti potong');
    return out;
  }
  const tandaiGanda = rows => {
    const N = new Map(), kode = r => `${r.masa}|${rapi(r.nama)}`;
    rows.filter(r => r.bukti === 'BPMP' && r.nama).forEach(r => N.set(kode(r), (N.get(kode(r)) || 0) + 1));
    rows.forEach(r => { r.ganda = r.bukti === 'BPMP' && N.get(kode(r)) > 1; });
    return rows;
  };

  /* satu nomor satu bukti potong; pengecualian: satu BPMP untuk beberapa pembayaran pegawai yang sama di masa yang sama */
  function pemakai(rows, catatan, no, r) {
    const n = nomor(no);
    const lain = rows.find(z => z.kunci !== r.kunci && !z.contoh && nomor(z.no) === n && !(z.bukti === 'BPMP' && r.bukti === 'BPMP' && z.masa === r.masa && rapi(z.nama) === rapi(r.nama)));
    if (lain) return lain.dasarNo || lain.nama;
    const batal = Object.values(catatan || {}).some(c => (c.riwayat || []).some(h => h.ke === 'batal' && nomor(h.no) === n));
    return batal ? 'bukti potong yang sudah dibatalkan' : '';
  }

  /* mengembalikan {rec, nbp}; nbp undefined berarti nomor di transaksi tidak disentuh */
  function ubah(r, aksi, d, k) {
    const gagal = t => { throw new TypeError(t); };
    const lama = r.rec || {}, jejak = (ke, isi = {}) => [...(lama.riwayat || []), { t: k.waktu, oleh: k.oleh, dari: r.status, ke, ...isi }];
    const simpan = (st, isi, catat) => ({ ...(lama.kop ? { kop: lama.kop } : {}), st, ...isi, riwayat: jejak(st, catat) });
    if (r.contoh) gagal('Ini bukti potong data contoh. Statusnya tidak bisa diubah.');
    if (aksi === 'kop') {
      if (r.status !== 'draft' && r.status !== 'batal') gagal('Kembalikan ke draft dulu sebelum mengganti kode objek.');
      const kop = String(d.kop || '').trim();
      if (kop && (!POLA_KOP.test(kop) || !kop.startsWith(AWALAN[r.jenis] || '?'))) gagal(`Kode objek ${r.jenis} harus berbentuk ${AWALAN[r.jenis] || ''}xxx-xx.`);
      const rec = { ...lama, st: lama.st || 'draft', kop, riwayat: jejak(lama.st || 'draft', { kop }) };
      if (!kop) delete rec.kop;
      return { rec };
    }
    if (aksi === 'siap') {
      if (r.status !== 'draft') gagal('Hanya draft yang bisa ditandai siap.');
      const kurang = periksa(r, k).filter(p => p.berat === 'wajib');
      if (kurang.length) gagal(`Belum lengkap: ${kurang.map(p => p.teks).join('; ')}.`);
      return { rec: simpan('siap', { dasar: dasarDari(r) }) };
    }
    if (aksi === 'draft') {
      if (r.status !== 'siap' && r.status !== 'batal') gagal('Bukti potong ini tidak bisa dikembalikan ke draft.');
      return { rec: simpan('draft') };
    }
    if (aksi === 'terbit') {
      if (r.status !== 'siap' && r.status !== 'nomor') gagal('Tandai siap dulu sebelum mencatat nomornya.');
      const no = nomor(d.no), tgl = String(d.tgl || '');
      if (!POLA_NOMOR.test(no)) gagal('Nomor bukti potong minimal 6 huruf atau angka, sesuai yang tampil di Coretax.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) gagal('Isi tanggal bukti potong.');
      if (tgl < r.tgl) gagal('Tanggal bukti potong lebih awal dari tanggal pemotongan.');
      if (tgl > k.hariIni) gagal('Tanggal bukti potong masih di depan.');
      if (d.konfirmasi !== true) gagal('Beri tanda bahwa nomor ini sudah terlihat di Coretax.');
      const lain = k.pemakai(no, r);
      if (lain) gagal(`Nomor ${no} sudah dipakai ${lain}.`);
      return { rec: simpan('terbit', { no, tgl, konfirmasi: true, dasar: dasarDari(r) }, { no }), nbp: r.satu ? no : undefined };
    }
    if (aksi === 'batal') {
      if (r.status !== 'terbit' && r.status !== 'nomor') gagal('Hanya bukti potong yang sudah punya nomor yang bisa dibatalkan.');
      const alasan = String(d.alasan || '').trim();
      if (alasan.length < 5) gagal('Tulis alasan pembatalannya.');
      if (d.konfirmasi !== true) gagal('Beri tanda bahwa pembatalannya sudah dilakukan di Coretax.');
      return { rec: simpan('batal', {}, { no: r.no, alasan }), nbp: r.satu ? '' : undefined };
    }
    return gagal('Tindakan tidak dikenal.');
  }

  root.BuktiPotong = Object.freeze({ STATUS, AWALAN, daftar: k => tandaiGanda(daftar(k)), yatim, periksa, pemakai, ubah, kopDariTeks, nomor });
})(typeof window !== 'undefined' ? window : globalThis);
