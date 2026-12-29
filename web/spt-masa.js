/* Alur satu SPT Masa: draft → siap ekspor → diunggah → dilaporkan (atau ditolak), termasuk pembetulan dan kode billing.
   Tidak menyentuh layar dan tidak menyimpan apa pun. "Dibayar" dihitung dari setoran di buku; "dilaporkan" wajib bernomor BPE. */
(root => {
  'use strict';
  const JENIS = Object.freeze(['SPT Masa PPN', 'SPT Masa PPh Unifikasi', 'SPT Masa PPh 21/26']);
  const STATUS = Object.freeze({ draft: 'Draft', siap: 'Siap ekspor', unggah: 'Diunggah ke Coretax', bayar: 'Dibayar, belum dilaporkan', lapor: 'Dilaporkan', nobpe: 'Nomor BPE belum dicatat', tolak: 'Ditolak' });
  const TOLERANSI = 1000;
  const rp = v => Math.round(v).toLocaleString('id-ID');
  const teksBpe = v => String(v || '').trim().toUpperCase().replace(/\s+/g, ' ');
  const kode = (jenis, masa, pb) => `${jenis}|${masa}|${pb || 0}`;
  const contohBpe = v => /^BPE-CONTOH-/i.test(String(v || ''));

  /* catatan yang sedang berjalan = pembetulan paling akhir */
  function terakhir(alur, jenis, masa) {
    let pb = -1;
    Object.keys(alur || {}).forEach(k => { const p = k.split('|'); if (p[0] === jenis && +p[1] === masa && +p[2] > pb) pb = +p[2]; });
    return pb < 0 ? { pb: 0, rec: null } : { pb, rec: alur[kode(jenis, masa, pb)] };
  }

  /* k: {jenis, masa, alur, spt (catatan lapor atau null), nilai (menurut buku), kb (kurang bayar menurut buku), disetor, contoh} */
  function baca(k) {
    const t = terakhir(k.alur, k.jenis, k.masa), rec = t.rec || {};
    const palsu = !!(k.spt && !k.contoh && contohBpe(k.spt.bpe));
    const pb = t.rec ? t.pb : k.spt ? +k.spt.pb || 0 : 0;
    let status = t.rec ? t.rec.st || 'draft' : k.spt ? 'lapor' : 'draft';
    if (status === 'lapor' && (!k.spt || !teksBpe(k.spt.bpe) || palsu)) status = 'nobpe';
    const kurang = Math.max(0, k.kb - k.disetor);
    if (status === 'unggah' && k.kb > 0 && kurang <= TOLERANSI) status = 'bayar';
    const lunas = k.kb <= 0 ? 'nihil' : kurang <= TOLERANSI ? 'lunas' : k.disetor > 0 ? 'sebagian' : 'belum';
    const acuan = status === 'lapor' || status === 'nobpe' ? k.spt && k.spt.nilai : rec.nilai;
    const beda = acuan ? Object.keys(k.nilai).filter(q => acuan[q] != null && Math.abs((+k.nilai[q] || 0) - (+acuan[q] || 0)) > (k.ambang ?? TOLERANSI)) : [];
    return { ...k, pb, rec, status, palsu, kurang, lunas, beda, billing: rec.billing || [], riwayat: rec.riwayat || [] };
  }

  /* status satu dokumen di satu masa. ada = datanya sudah dicatat; berkas = berkasnya sudah diunggah; mulai = hari terakhir masa pajaknya */
  function statusDokumen({ perlu, ada, kurang, berkas, mulai, due, hariIni }) {
    if (ada) return { st: 'lengkap' };
    if (!perlu) return { st: berkas ? 'catat' : 'tidak' };
    if (berkas) return { st: 'catat' };
    if (kurang) return { st: 'kurang', teks: kurang };
    if (hariIni <= mulai) return { st: 'tunggu' };
    return { st: hariIni > due ? 'lewat' : 'belum' };
  }

  /* tepat/telat = sudah dipenuhi; lewat = belum padahal batasnya lewat; segera = masanya berakhir, batasnya belum; nanti = masanya belum berakhir */
  const statusMonitor = ({ tgl, due, akhir, hariIni, telat }) => (tgl ? (tgl > due || telat ? 'telat' : 'tepat') : hariIni > due ? 'lewat' : hariIni > akhir ? 'segera' : 'nanti');

  /* Coretax baru menerbitkan BPE setelah kurang bayar SPT-nya dibayar. Jadi kekurangan setoran yang sudah masuk SPT ber-BPE berarti
     tinggal buktinya yang belum dicatat. k9 = kekurangan atas pajak di SPT normal, k8 = kekurangan atas pajak yang baru ada di pembetulan */
  const buktiSetor = ({ bpe, lapor, normal, pembetulan, wajib, k9, k8 }) => {
    const ada = !!(String(bpe || '').trim() && lapor);
    return { b9: ada && normal != null ? k9 : 0, b8: ada && pembetulan != null && wajib - pembetulan <= 1000 ? k8 : 0 };
  };

  /* k tambahan: {npwp, akhirMasa, hariIni, draf, dikunci, bupotDraft, belumDipotong, fakturKeluar, fakturMasuk} */
  function periksa(r, k) {
    const out = [], wajib = (kunci, teks, ke) => out.push({ kunci, berat: 'wajib', teks, ke }), cek = (kunci, teks, ke) => out.push({ kunci, berat: 'cek', teks, ke });
    const npwp = String(k.npwp || '').replace(/\D/g, '');
    if (npwp.length !== 16) wajib('npwp', npwp ? `NPWP perusahaan ${npwp.length} angka, Coretax memakai 16` : 'NPWP perusahaan belum diisi', 'profil');
    if (k.akhirMasa >= k.hariIni) wajib('masa', 'Masa pajaknya belum berakhir');
    if (k.bupotDraft) wajib('bupot', `${k.bupotDraft} bukti potong masih draft`, 'bukti-potong');
    if (k.belumDipotong) cek('potong', `${k.belumDipotong} biaya kena PPh belum dipotong`, 'rincian-pajak');
    if (k.draf) cek('draf', `${k.draf} transaksi masa ini belum disetujui, jadi belum ikut dihitung`, 'verifikasi');
    if (k.fakturKeluar) cek('keluar', `${k.fakturKeluar} penjualan ber-PPN belum punya nomor faktur`, 'simpan-balik');
    if (k.fakturMasuk) cek('masuk', `${k.fakturMasuk} pembelian ber-PPN belum punya nomor faktur, jadi belum tentu bisa dikreditkan`, 'faktur-masukan');
    if (!k.dikunci) cek('kunci', 'Bulan ini belum dikunci, jadi angkanya masih bisa berubah', 'tutup');
    return out;
  }

  /* kurang bayar menurut angka SPT yang diisi; kompensasi PPN ikut buku */
  const kbSpt = (r, nilai) => (r.jenis === 'SPT Masa PPN' ? Math.max(0, (+nilai.ppnK || 0) - (+nilai.ppnM || 0) - (r.kompensasi || 0)) : +nilai.pph || 0);

  /* mengembalikan {kunci, rec, spt}; spt hanya ada bila catatan lapor ikut berubah (null = dihapus) */
  function ubah(r, aksi, d, k) {
    const gagal = t => { throw new TypeError(t); };
    const kunci = kode(r.jenis, r.masa, r.pb), lama = r.rec || {};
    const hasil = (st, isi, catat) => ({ ...lama, st, ...isi, riwayat: [...(lama.riwayat || []), { t: k.waktu, oleh: k.oleh, dari: r.status, ke: st, ...catat }] });
    const tanggal = (v, awal, nama) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) gagal(`Isi tanggal ${nama}.`);
      if (v > k.hariIni) gagal(`Tanggal ${nama} masih di depan.`);
      if (awal && v <= awal) gagal(`Tanggal ${nama} harus sesudah masa pajak berakhir.`);
      return v;
    };
    if (aksi === 'siap') {
      if (r.status !== 'draft' && r.status !== 'tolak') gagal('Hanya draft atau yang ditolak yang bisa ditandai siap.');
      const kurang = periksa(r, k).filter(p => p.berat === 'wajib');
      if (kurang.length) gagal(`Belum bisa: ${kurang.map(p => p.teks).join('; ')}.`);
      return { kunci, rec: hasil('siap', { nilai: { ...r.nilai } }) };
    }
    if (aksi === 'draft') {
      if (r.status !== 'siap' && r.status !== 'tolak') gagal('SPT ini tidak bisa dikembalikan ke draft.');
      return { kunci, rec: hasil('draft') };
    }
    if (aksi === 'unggah') {
      if (r.status !== 'siap') gagal('Tandai siap ekspor dulu.');
      const tgl = tanggal(d.tgl, k.akhirMasa, 'unggah');
      if (d.konfirmasi !== true) gagal('Beri tanda bahwa datanya sudah diterima Coretax.');
      return { kunci, rec: hasil('unggah', { tglUnggah: tgl }, { tgl }) };
    }
    if (aksi === 'tolak') {
      if (r.status !== 'unggah' && r.status !== 'bayar') gagal('Hanya SPT yang sudah diunggah yang bisa dicatat ditolak.');
      const alasan = String(d.alasan || '').trim();
      if (alasan.length < 5) gagal('Tulis alasan penolakan dari Coretax.');
      return { kunci, rec: hasil('tolak', {}, { alasan }) };
    }
    if (aksi === 'lapor' || aksi === 'langsung') {
      if (aksi === 'lapor' && !['unggah', 'bayar', 'nobpe'].includes(r.status)) gagal('Catat dulu bahwa SPT ini sudah diunggah ke Coretax.');
      const tgl = tanggal(d.tgl, k.akhirMasa, 'lapor'), bpe = teksBpe(d.bpe), nilai = d.nilai || {};
      if (aksi === 'lapor' && lama.tglUnggah && tgl < lama.tglUnggah) gagal('Tanggal lapor lebih awal dari tanggal unggah.');
      if (bpe.length < 6 || contohBpe(bpe)) gagal('Isi nomor BPE seperti yang tertulis di bukti penerimaan elektronik.');
      if (k.bpeDipakai(bpe, r)) gagal(`Nomor BPE ${bpe} sudah dipakai SPT lain.`);
      if (Object.values(nilai).some(v => !Number.isFinite(+v))) gagal('Angka SPT belum benar.');
      if (d.konfirmasi !== true) gagal('Beri tanda bahwa status SPT di Coretax sudah dilaporkan.');
      const kb = kbSpt(r, nilai);
      if (aksi === 'lapor' && kb > TOLERANSI && !(r.disetor > 0)) gagal(`SPT ini kurang bayar Rp${rp(kb)}. Catat setorannya dulu.`);
      const spt = r.spt, ulang = r.status === 'nobpe', pb = aksi === 'langsung' && spt && teksBpe(spt.bpe) && !r.palsu ? Math.max(r.pb, +spt.pb || 0) + (r.status === 'lapor' ? 1 : 0) : r.pb;
      const baru = { ...(spt || {}), jenis: r.jenis, masa: r.masa, nilai: { ...nilai }, bpe, file: 'Dicatat dari Coretax' };
      /* tanggal lapor pertama tetap dipakai untuk menilai keterlambatan */
      if (spt && pb > (+spt.pb || 0)) {
        baru.lama = [...(spt.lama || []), { pb: +spt.pb || 0, bpe: spt.bpe, lapor: spt.tglPb || spt.lapor, nilai: spt.nilai }];
        baru.pb = pb; baru.tglPb = tgl;
      } else if (!spt || ulang || r.palsu) baru.lapor = tgl;
      const kunciBaru = kode(r.jenis, r.masa, pb), dasar = kunciBaru === kunci ? lama : {};
      const rec = { ...dasar, st: 'lapor', bpe, tglLapor: tgl, riwayat: [...(dasar.riwayat || []), { t: k.waktu, oleh: k.oleh, dari: r.status, ke: 'lapor', no: bpe, tgl, ...(aksi === 'langsung' ? { langsung: true } : {}) }] };
      return { kunci: kunciBaru, rec, spt: baru };
    }
    if (aksi === 'betul') {
      if (r.status !== 'lapor') gagal('Pembetulan hanya untuk SPT yang sudah dilaporkan.');
      const alasan = String(d.alasan || '').trim();
      if (alasan.length < 5) gagal('Tulis alasan pembetulannya.');
      return { kunci: kode(r.jenis, r.masa, r.pb + 1), rec: { st: 'draft', riwayat: [{ t: k.waktu, oleh: k.oleh, dari: 'lapor', ke: 'draft', alasan }] } };
    }
    if (aksi === 'hapus-lapor') {
      if (!r.spt) gagal('Belum ada catatan lapor.');
      const alasan = String(d.alasan || '').trim();
      if (alasan.length < 5) gagal('Tulis alasan menghapus catatan lapor.');
      const L = r.spt.lama || [], sebelum = L[L.length - 1];
      const spt = sebelum && r.pb === (+r.spt.pb || 0) ? { ...r.spt, nilai: sebelum.nilai, bpe: sebelum.bpe, lama: L.slice(0, -1), pb: sebelum.pb, tglPb: sebelum.pb ? sebelum.lapor : '' } : null;
      const rec = hasil('draft', {}, { alasan, no: r.spt.bpe, hapus: true });
      delete rec.bpe; delete rec.tglLapor;
      return { kunci, rec, spt };
    }
    if (aksi === 'billing') {
      const kd = String(d.kode || '').replace(/\D/g, ''), nilai = Math.round(+d.nilai || 0);
      if (r.status === 'lapor') gagal('SPT ini sudah dilaporkan. Buat pembetulan bila ada tambahan setoran.');
      if (kd.length !== 15) gagal('Kode billing terdiri dari 15 angka.');
      if (!d.pajak) gagal('Pilih jenis pajaknya.');
      if (!(nilai > 0)) gagal('Isi nilai kode billing.');
      if (d.aktif && !/^\d{4}-\d{2}-\d{2}$/.test(d.aktif)) gagal('Tanggal masa aktif belum benar.');
      if (k.billingDipakai(kd, d.pajak, r)) gagal(`Kode billing ${kd} sudah dicatat.`);
      return { kunci, rec: hasil(lama.st || 'draft', { billing: [...(lama.billing || []), { kode: kd, pajak: d.pajak, nilai, aktif: d.aktif || '' }] }, { billing: kd, nilai }) };
    }
    if (aksi === 'hapus-billing') {
      const b = (lama.billing || [])[d.i];
      if (!b) gagal('Kode billing tidak ditemukan.');
      if (r.status === 'lapor') gagal('SPT ini sudah dilaporkan.');
      return { kunci, rec: hasil(lama.st || 'draft', { billing: lama.billing.filter((_, i) => i !== d.i) }, { billing: b.kode, hapus: true }) };
    }
    return gagal('Tindakan tidak dikenal.');
  }

  /* nomor resmi dari daftar Coretax hanya diisi bila pasangannya tidak meragukan. pasangan: [{d, r, st}] */
  function nomorPasti(pasangan, dokumen, baris, o) {
    const isi = [], ragu = [], sudah = new Set(dokumen.map(o.no).filter(Boolean).map(String));
    pasangan.forEach(p => {
      const no = String(o.rno(p.r) || '').toUpperCase().replace(/\s/g, '');
      if (o.no(p.d) || !no) return;
      const kembarD = dokumen.filter(x => !o.no(x) && x.mitra === p.d.mitra && Math.abs(o.v(x) - o.v(p.d)) <= 1).length;
      const kembarR = baris.filter(x => x.nama === p.r.nama && Math.abs(o.rv(x) - o.rv(p.r)) <= 1).length;
      if (p.st === 'Sama' && p.yakin !== false && o.pola.test(no) && !sudah.has(no) && kembarD === 1 && kembarR === 1) { isi.push({ id: p.d.id, no }); sudah.add(no); } else ragu.push(p.d);
    });
    return { isi, ragu };
  }

  root.SptMasa = Object.freeze({ JENIS, STATUS, statusDokumen, statusMonitor, buktiSetor, kode, terakhir, baca, periksa, ubah, kbSpt, nomorPasti, contohBpe, teksBpe });
})(typeof window !== 'undefined' ? window : globalThis);
