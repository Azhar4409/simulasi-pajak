/* Susunan SPT Tahunan PPh Badan menurut lampiran PER-11/PJ/2025: Induk, Lampiran 1A sampai 1D (Umum, Manufaktur, Dagang, Jasa), Lampiran 2, 3, 4, 6, 7, 8, 9, 10A sampai 10D, dan 11A sampai 11C. Angka, kolom, dan nama akunnya sama di PER-12/PJ/2026.
   Tidak menyentuh layar dan tidak menyimpan apa pun. null berarti belum diisi, berbeda dengan 0.
   Tiap lembar: kolom (judul), jenis (rp, yt, teks), bagian(isi) = baris [kunci, nomor, uraian, kolom yang ada, kolom yang dihitung, tebal], hitung(isi), rumus(isi). */
(root => {
  'use strict';
  const ambil = (r, k, c) => { const v = ((r || {})[k] || [])[c]; return v == null || v === '' ? null : +v; };
  const jumlah = L => { const A = L.filter(v => v != null); return A.length ? A.reduce((s, v) => s + v, 0) : null; };
  const teks = v => String(v ?? '').replace(/\s+/g, ' ').trim();
  const ribuan = v => Math.floor(Math.max(0, v) / 1000) * 1000;

  /* ================= Induk ================= */
  const SEKTOR = [['A', 'Umum'], ['B', 'Manufaktur'], ['C', 'Dagang'], ['D', 'Jasa'], ['E', 'Bank Konvensional'], ['F', 'Dana Pensiun'], ['G', 'Asuransi'], ['H', 'Properti'], ['I', 'Bank Syariah'], ['J', 'Infrastruktur'], ['K', 'Sekuritas'], ['L', 'Pembiayaan']];
  const PILIHAN = {
    B1: SEKTOR.map(([h, n], i) => [i + 1, `${n} (Lampiran 1${h})`]),
    B2o: ['Wajar Tanpa Pengecualian', 'Wajar Tanpa Pengecualian dengan Paragraf Penjelasan', 'Wajar Dengan Pengecualian', 'Tidak Wajar', 'Tidak Menyatakan Pendapat'].map((t, i) => [i + 1, t]),
    11: ['a. Tarif umum, Pasal 17 ayat (1) huruf b (22%)', 'b. Tarif fasilitas, Pasal 17 ayat (2b) (19%)', 'c. Tarif fasilitas, Pasal 31E ayat (1)', 'd. Tarif lainnya'].map((t, i) => [i + 1, t]) };
  const YT = 0, RP = 1;
  const tarif = r => ({ 1: 0.22, 2: 0.19, 4: ambil(r, '11p', RP) == null ? null : ambil(r, '11p', RP) / 100 }[ambil(r, '11', YT)] ?? null);
  const INDUK = r => [
    { no: 'B', judul: 'Informasi laporan keuangan', baris: [['B1', '1.', 'Sektor usaha laporan keuangan pada Lampiran 1', [YT]], ['B2', '2.', 'Laporan keuangan diaudit akuntan publik?', [YT]], ['B2o', '', 'Opini auditor', [YT]]] },
    { no: 'C', judul: 'Penghasilan yang dikenakan PPh final dan yang tidak termasuk objek pajak', baris: [['C1a', '1a.', 'Ada penghasilan usaha dengan peredaran bruto tertentu yang dikenakan PPh final? (Lampiran 5)', [YT]], ['C1b', '1b.', 'Penghasilannya hanya dari usaha dengan peredaran bruto tertentu itu?', [YT]], ['C2', '2.', 'Penghasilan yang dikenakan PPh final (Lampiran 4 Bagian A)', [YT, RP]], ['C3', '3.', 'Penghasilan yang tidak termasuk objek pajak (Lampiran 4 Bagian B)', [YT, RP]]] },
    { no: 'D', judul: 'Penghitungan PPh', baris: [['4', '4.', 'Penghasilan neto fiskal sebelum fasilitas pajak (Lampiran 1)', [RP]], ['5', '5.', 'Fasilitas penanaman modal berupa pengurangan penghasilan neto (Lampiran 13A)', [YT, RP]], ['6', '6.', 'Fasilitas pengurangan penghasilan bruto atas praktik kerja, pemagangan, atau pembelajaran (Lampiran 13B)', [YT, RP]], ['7', '7.', 'Penghasilan neto fiskal setelah fasilitas pajak (4 - 5 - 6)', [RP], 1], ['8', '8.', 'Kerugian fiskal yang dapat dikompensasikan (Lampiran 7)', [YT, RP]], ['9', '9.', 'Penghasilan kena pajak (7 - 8)', [RP], 1], ['10', '10.', 'Fasilitas pengurangan penghasilan bruto atas penelitian dan pengembangan (Lampiran 13B)', [YT, RP]], ['11', '11.', 'Tarif pajak', [YT]], ['11p', '', 'Persentase tarif lainnya (%)', [RP]], ['12', '12.', ambil(r, '11', YT) === 3 ? 'PPh terutang (dari Lampiran 8)' : 'PPh terutang (11 x (9 - 10))', [RP], [1, 2, 4].includes(ambil(r, '11', YT)) ? 1 : 0, 1]] },
    { no: 'E', judul: 'Pengurang PPh terutang', baris: [['13', '13.', 'Kredit pajak yang dibayar di luar negeri atau dipotong pihak lain (Lampiran 3)', [YT, RP]], ['14', '14.', 'Angsuran PPh Pasal 25', [RP]], ['15', '15.', 'STP PPh Pasal 25 (hanya pokok pajak)', [RP]], ['16', '16.', 'Fasilitas pengurangan PPh Badan (Lampiran 13C)', [YT, RP]]] },
    { no: 'F', judul: 'PPh kurang/lebih bayar', baris: [['17a', '17a.', 'PPh yang kurang/lebih bayar (12 - 13 - 14 - 15 - 16)', [RP], 1], ['17b', '17b.', 'Jumlah yang diangsur atau ditunda menurut Surat Keputusan', [YT, RP]], ['17c', '17c.', 'PPh yang masih harus dibayar atau lebih dibayar (17a - 17b)', [RP], 1], ['18a', '18a.', 'PPh yang kurang/lebih bayar pada SPT yang dibetulkan', [RP]], ['18b', '18b.', 'PPh yang kurang/lebih bayar karena pembetulan (17a - 18a)', [RP], 1]] },
    { no: 'G', judul: 'Penghitungan angsuran PPh Pasal 25 tahun berjalan', baris: [['20', '20.', 'Termasuk Wajib Pajak tertentu yang harus menyampaikan laporan penghitungan angsuran PPh Pasal 25? (Tidak: Lampiran 6)', [YT, RP]]] },
    { no: 'H', judul: 'Pernyataan transaksi', baris: [['21a', '21a.', 'Transaksi dengan pihak berhubungan istimewa atau penduduk tax haven country? (Lampiran 10A, 10B, 10C)', [YT]], ['21b', '21b.', 'Wajib menyampaikan Dokumen Penentuan Harga Transfer? (Lampiran 10D)', [YT]], ['21c', '21c.', 'Penanaman modal pada perusahaan afiliasi? (Lampiran 2 Bagian B)', [YT]], ['21d', '21d.', 'Utang dari atau piutang ke pemilik modal atau perusahaan afiliasi? (Lampiran 2 Bagian B)', [YT]], ['21e', '21e.', 'Membebankan biaya penyusutan atau amortisasi fiskal? (Lampiran 9)', [YT]], ['21f', '21f.', 'Membebankan biaya promosi, natura, entertainment, atau piutang tak tertagih? (Lampiran 11A)', [YT]], ['21g', '21g.', 'Fasilitas penanaman modal selain pengurangan penghasilan neto? (Lampiran 13A)', [YT]], ['21h', '21h.', 'Sisa lebih untuk pembangunan sarana dan prasarana? (Lampiran 14)', [YT]], ['21i', '21i.', 'Dividen luar negeri yang dilaporkan bukan objek pajak?', [YT]], ['21j', '21j.', 'Kelebihan PPh final peredaran bruto tertentu yang dapat diminta kembali (Lampiran 5)', [RP]]] }];
  function hitung(r) {
    const o = {}, g = k => ambil(o, k, RP), kurang = (a, ...b) => (g(a) == null ? null : b.reduce((s, k) => s - (g(k) || 0), g(a)));
    INDUK(r).forEach(b => b.baris.forEach(([k, , , kol]) => { o[k] = [YT, RP].map(c => (kol.includes(c) ? ambil(r, k, c) : null)); }));
    o['7'][RP] = kurang('4', '5', '6');
    { const v = kurang('7', '8'); o['9'][RP] = v == null ? null : Math.max(0, v); }
    /* tarif dikenakan atas penghasilan kena pajak yang dibulatkan ke bawah dalam ribuan rupiah */
    if (tarif(r) != null) o['12'][RP] = g('9') == null ? null : Math.round(tarif(r) * Math.max(0, ribuan(g('9')) - (g('10') || 0)));
    o['17a'][RP] = kurang('12', '13', '14', '15', '16');
    o['17c'][RP] = kurang('17a', '17b');
    o['18b'][RP] = g('18a') ? kurang('17a', '18a') : null;
    return o;
  }
  /* penghasilan kena pajak boleh tertulis sebelum atau sesudah dibulatkan ke ribuan */
  const TOL = { 9: 1000, 12: 222 }, tol = { pkp: 1000, pph: 222 };
  function rumus(r) {
    const h = hitung(r), out = [];
    INDUK(r).forEach(b => b.baris.forEach(([k, no, u, , auto]) => {
      const a = ambil(r, k, RP), v = ambil(h, k, RP);
      if (!auto || a == null || v == null || (k === '9' && v === 0 && a < 0)) return;
      if (Math.abs(a - v) > (TOL[k] || 2)) out.push({ k, c: RP, nama: `angka ${no.replace('.', '')} ${u}`, tertulis: a, seharusnya: v });
    }));
    /* Pasal 31E: antara separuh tarif sampai tarif penuh */
    const p = ambil(r, '9', RP), t = ambil(r, '12', RP);
    if (ambil(r, '11', YT) === 3 && p != null && t != null && (t < ribuan(p) * 0.11 - 222 || t > ribuan(p) * 0.22 + 2)) out.push({ k: '12', c: RP, nama: 'angka 12, tarif Pasal 31E seharusnya antara 11% dan 22% dari penghasilan kena pajak', tertulis: t, seharusnya: Math.round(ribuan(p) * (t < ribuan(p) * 0.11 ? 0.11 : 0.22)) });
    return out;
  }
  const nilai = r => ({ pkp: Math.max(0, ambil(r, '9', RP) || 0), pph: ambil(r, '12', RP) || 0 });

  /* ================= Lampiran 1: laba rugi dan posisi keuangan =================
     Baris '# judul' = kepala, '= kode' = jumlah dengan [arah, akun pertama, akun terakhir], '-' = pengurang di kelompoknya */
  const JUAL = ['# Penjualan', '4002 Penjualan Domestik', '4003 Penjualan Ekspor', '=4004 Penjualan Bruto|+4002:4003', '# Dikurangi', '-4011 Retur', '-4012 Potongan Penjualan', '-4013 Penyesuaian Penjualan', '=4020 Penjualan Bersih|+4002:4013'];
  const DAGANG = ['# Harga Pokok Penjualan (HPP)', '5001 Pembelian', '5003 Beban Pengangkutan', '5007 Beban Lainnya', '5008 Persediaan - Awal', '-5009 Dikurangi: Persediaan - Akhir', '=5020 Jumlah HPP|-5001:5009'];
  const PABRIK = ['# Harga Pokok Produksi: biaya bahan baku', '5021 Persediaan Awal Bahan Baku', '5022 Pembelian Bahan Baku', '-5029 (Retur Pembelian Bahan Baku)', '=5030 Jumlah Pembelian Bahan Baku|-5022:5029', '=5031 Bahan Baku yang Tersedia untuk Produksi|-5021:5029', '-5032 (Persediaan Akhir Bahan Baku)', '=5040 Jumlah Biaya Bahan Baku|-5021:5032', '5050 Biaya Tenaga Kerja Langsung',
    '# Biaya Pabrikasi', '5051 Biaya Tenaga Kerja Tidak Langsung', '5052 Biaya Pemeliharaan dan Perbaikan Mesin', '5058 Biaya Penyusutan dan Amortisasi', '5059 Biaya Utilitas', '5069 Biaya Pabrikasi Lainnya (termasuk pita cukai)', '=5070 Jumlah Biaya Pabrikasi|-5051:5069', '=5080 Jumlah Biaya Produksi|-5021:5069', '5090 Persediaan Awal Barang Dalam Proses', '-5099 (Persediaan Akhir Barang Dalam Proses)', '=5100 Jumlah Harga Pokok Produksi|-5021:5099', '5008 Persediaan Awal Barang Jadi', '-5009 (Persediaan Akhir Barang Jadi)', '=5020 Jumlah Harga Pokok Penjualan|-5021:5009'];
  const BEBAN = ['5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb', '5312 Beban Imbalan Kerja Lainnya', '5313 Beban Transportasi', '5314 Beban Penyusutan dan Amortisasi', '5315 Beban Sewa', '5316 Beban Bunga', '5317 Beban Sehubungan dengan Jasa', '5318 Beban Penurunan Nilai', '5319 Beban Royalti', '5320 Beban Pemasaran atau Promosi', '5321 Beban Entertainment', '5322 Beban Umum dan Administrasi', '5399 Beban Usaha Lainnya'];
  const bawah = (a, z, beban) => [`=4300 Laba Kotor|+${a}:${z}`, '4199 Pendapatan Usaha Lainnya', '# Beban Usaha', ...beban, '=5400 Jumlah Beban Usaha|-5311:5399', `=4500 Laba (Rugi) Usaha|+${a}:5399`, '# Pendapatan Non Usaha', '4501 Keuntungan Selisih Kurs', '4503 Keuntungan Penjualan Aset selain Persediaan', '4511 Pendapatan Bunga', '4599 Pendapatan Non Usaha Lainnya', '=4600 Jumlah Pendapatan Non Usaha|+4501:4599', '# Beban Non Usaha', '5405 Kerugian Penjualan Aset selain Persediaan', '5409 Sumbangan', '5421 Kerugian Selisih Kurs', '5499 Beban Non Usaha Lainnya', '=5500 Jumlah Beban Non Usaha|-5405:5499', '=4700 Laba (Rugi) Non Usaha|+4501:5499', `=4800 Laba (Rugi) Sebelum Pajak|+${a}:5499`];
  const LABA = {
    A: [...JUAL, ...DAGANG, ...bawah('4002', '5009', BEBAN)], B: [...JUAL, ...PABRIK, ...bawah('4002', '5009', BEBAN)], C: [...JUAL, ...DAGANG, ...bawah('4002', '5009', BEBAN)],
    D: ['# Pendapatan', '4021 Pendapatan Jasa', '-4013 Penyesuaian Penjualan', '5020 Biaya Pokok Jasa', ...bawah('4021', '5020', BEBAN.filter(b => !/^5322/.test(b)))] };
  const PH = 'Pihak yang Mempunyai Hubungan Istimewa', N = {
    1101: 'Kas dan Setara Kas', 1122: 'Piutang Usaha - Pihak Ketiga', 1123: `Piutang Usaha - ${PH}`, 1124: 'Piutang Lainnya - Pihak Ketiga', 1125: `Piutang Lainnya - ${PH}`, 1131: 'Cadangan Kerugian Penurunan Nilai - Aset Lancar', 1181: 'Aset Kontrak', 1200: 'Investasi', 1401: 'Persediaan', 1402: 'Persediaan Bahan Baku', 1403: 'Persediaan Barang Dalam Proses', 1404: 'Persediaan Barang Jadi', 1405: 'Aset yang Dimiliki untuk Dijual', 1421: 'Beban Dibayar di Muka', 1422: 'Uang Muka', 1423: 'Pajak Dibayar di Muka', 1499: 'Aset Lancar Lainnya',
    1501: 'Piutang Jangka Panjang', 1520: 'Properti Investasi', 1521: 'Aset Tetap dan Inventaris', 1522: 'Dikurangi: Akumulasi Penyusutan Aset Tetap dan Inventaris', 1523: 'Tanah dan Bangunan', 1524: 'Dikurangi: Akumulasi Penyusutan - Tanah dan Bangunan', 1525: 'Peralatan', 1526: 'Dikurangi: Akumulasi Penyusutan - Peralatan', 1527: 'Mesin', 1528: 'Dikurangi: Akumulasi Penyusutan - Mesin', 1529: 'Aset Tetap Lainnya', 1530: 'Dikurangi: Akumulasi Penyusutan - Aset Tetap Lainnya', 1531: 'Aset Biologis', 1533: 'Aset Hak Guna', 1534: 'Dikurangi: Akumulasi Penyusutan - Aset Hak Guna', 1551: 'Investasi pada Perusahaan Asosiasi, Ventura Bersama, dan Anak Perusahaan', 1599: 'Investasi Jangka Panjang Lainnya', 1600: 'Aset Tak Berwujud', 1601: 'Dikurangi: Akumulasi Amortisasi - Aset Tak Berwujud', 1611: 'Aset Pajak Tangguhan', 1651: 'Klaim atas Pengembalian Pajak', 1658: 'Cadangan Kerugian Penurunan Nilai - Aset Tidak Lancar', 1698: 'Aset Tidak Lancar Lainnya',
    2102: 'Utang Usaha - Pihak Ketiga', 2103: `Utang Usaha - ${PH}`, 2111: 'Utang Bunga', 2186: 'Liabilitas Kontrak', 2187: 'Liabilitas Sewa Jangka Pendek', 2191: 'Utang Pajak', 2192: 'Utang Dividen', 2195: 'Beban yang Masih Harus Dibayar', 2201: 'Utang Bank Jangka Pendek', 2202: 'Utang Jangka Panjang yang Jatuh Tempo dalam Satu Tahun', 2203: 'Pendapatan Diterima di Muka', 2228: 'Liabilitas Jangka Pendek Lainnya', 2301: 'Utang Bank Jangka Panjang', 2303: 'Utang Jangka Panjang - Pihak Ketiga', 2304: `Utang Jangka Panjang - ${PH}`, 2312: 'Liabilitas Sewa Jangka Panjang', 2321: 'Liabilitas Pajak Tangguhan', 2322: 'Liabilitas Imbalan Kerja', 2998: 'Liabilitas Jangka Panjang Lainnya', 3102: 'Modal Saham', 3120: 'Tambahan Modal Disetor', 3200: 'Laba Ditahan', 3297: 'Pendapatan Komprehensif Lainnya', 3298: 'Ekuitas Lainnya' };
  const AKUMULASI = [1131, 1522, 1524, 1526, 1528, 1530, 1534, 1601, 1658].map(String), nr = t => t.split(' ').map(k => `${AKUMULASI.includes(k) ? '-' : ''}${k} ${N[k]}`);
  const NERACA = Object.fromEntries(Object.entries({
    A: ['1101 1122 1123 1124 1125 1131 1181 1200 1401 1421 1423 1405 1422 1499', '1501 1520 1523 1524 1529 1530 1531 1533 1534 1551 1599 1600 1601 1611 1651 1658 1698', '2102 2103 2111 2186 2187 2191 2192 2195 2201 2202 2203 2228', '2301 2303 2304 2312 2322 2321 2998'],
    B: ['1101 1122 1123 1124 1125 1131 1181 1200 1402 1403 1404 1405 1421 1422 1423 1499', '1501 1520 1523 1524 1525 1526 1527 1528 1529 1530 1533 1534 1551 1599 1600 1601 1611 1651 1658 1698', '2102 2103 2111 2186 2187 2191 2192 2195 2201 2202 2203 2228', '2301 2303 2304 2312 2321 2322 2998'],
    C: ['1101 1200 1122 1123 1124 1125 1181 1131 1401 1423 1421 1422 1499', '1501 1520 1523 1524 1529 1530 1533 1534 1551 1599 1600 1601 1611 1651 1658 1698', '2102 2103 2111 2191 2186 2187 2192 2195 2201 2202 2203 2228', '2301 2303 2304 2312 2322 2321 2998'],
    D: ['1101 1122 1123 1124 1125 1131 1181 1200 1401 1421 1422 1423 1499', '1501 1521 1522 1551 1599 1600 1601 1611 1651 1658 1698', '2102 2103 2111 2186 2187 2191 2192 2195 2201 2202 2203 2228', '2301 2303 2304 2312 2321 2322 2998'] }).map(([s, [a, b, c, d]]) => [s, [
    '# Aset Lancar', ...nr(a), ...(s === 'C' ? ['=1500 Jumlah Aset Lancar|+1101:1499'] : []), '# Aset Tidak Lancar', ...nr(b), ...(s === 'C' ? ['=1699 Jumlah Aset Tidak Lancar|+1501:1698'] : []), '=1700 Jumlah Aset|+1101:1698',
    '# Liabilitas Jangka Pendek', ...nr(c), ...(s === 'C' ? ['=2229 Jumlah Liabilitas Jangka Pendek|+2102:2228'] : []), '# Liabilitas Jangka Panjang', ...nr(d), '=2999 Jumlah Liabilitas|+2102:2998', '# Ekuitas', ...nr('3102 3120 3200 3297 3298'), '=3299 Jumlah Ekuitas|+3102:3298', '=3300 Jumlah Liabilitas dan Ekuitas|+2102:3298']]));

  /* kolom laba rugi */
  const [KOM, BUKAN, FINAL, OBJ, POS, NEG, KODE, FIS] = [0, 1, 2, 3, 4, 5, 6, 7];
  const KL = ['Nilai (komersial)', 'Tidak termasuk objek pajak', 'Dikenakan PPh bersifat final', 'Objek pajak tidak final', 'Penyesuaian fiskal positif', 'Penyesuaian fiskal negatif', 'Kode penyesuaian fiskal', 'Nilai fiskal (sebelum fasilitas perpajakan)'];
  function urai(L, laba) {
    const B = L.map(t => { const m = /^([#=-]?)\s*(\d{4})?\s*([^|]+)(?:\|([+-])(\d{4}):(\d{4}))?$/.exec(t); return { g: m[1], a: m[2], n: m[3].trim(), arah: m[4] === '-' ? -1 : 1, dari: m[5], sampai: m[6] }; });
    const isi = B.filter(b => b.a && b.g !== '='), letak = a => isi.findIndex(b => b.a === a);
    B.filter(b => b.g === '=').forEach(b => { b.akun = isi.slice(letak(b.dari), letak(b.sampai) + 1); });
    /* pengaruh satu baris ke laba atau ke jumlahnya. Pengurang boleh tertulis positif atau minus, hasilnya sama */
    const arah = (b, v) => { const s = laba && /^5/.test(b.a) ? -1 : 1; return b.g === '-' ? ((v || 0) < 0 ? s : -s) : s; };
    const bagian = [];
    B.forEach(b => {
      if (b.g === '#') { bagian.push({ no: '', judul: b.n, baris: [] }); return; }
      const total = b.g === '=', hasil = /^4/.test(b.a) && b.g !== '-';
      const kol = !laba ? [0] : b.a === '4800' ? [KOM, BUKAN, FINAL, OBJ, POS, NEG, FIS] : total ? [KOM, OBJ, FIS] : hasil ? [KOM, BUKAN, FINAL, OBJ, POS, NEG, KODE, FIS] : [KOM, OBJ, POS, NEG, KODE, FIS];
      bagian[bagian.length - 1].baris.push([b.a, b.a, b.n, kol, total ? 1 : laba ? [OBJ, FIS] : 0]);
    });
    function hitungL(r) {
      const o = {}, ada = (k, c) => ambil(r, k, c);
      isi.forEach(b => {
        const v = ada(b.a, KOM); if (!laba) { o[b.a] = [v]; return; }
        const hasil = /^4/.test(b.a) && b.g !== '-', q = hasil ? [ada(b.a, BUKAN), ada(b.a, FINAL)] : [null, null], p = ada(b.a, POS), n = ada(b.a, NEG), obj = v == null ? null : v - (q[0] || 0) - (q[1] || 0);
        o[b.a] = [v, ...q, obj, p, n, teks(((r || {})[b.a] || [])[KODE]) || null, obj == null && p == null && n == null ? null : (obj || 0) + arah(b, v) * ((p || 0) - (n || 0))];
      });
      B.filter(b => b.g === '=').forEach(b => {
        const S = c => { const j = jumlah(b.akun.map(x => (o[x.a][c] == null ? null : arah(x, o[x.a][KOM]) * o[x.a][c]))); return j == null ? null : b.arah * j || 0; }, T = c => jumlah(b.akun.map(x => o[x.a][c]));
        o[b.a] = !laba ? [S(0)] : b.a === '4800' ? [S(KOM), T(BUKAN), T(FINAL), S(OBJ), T(POS), T(NEG), null, S(FIS)] : [S(KOM), null, null, S(OBJ), null, null, null, S(FIS)];
      });
      return o;
    }
    function rumusL(r) {
      const h = hitungL(r), out = [];
      B.filter(b => b.a).forEach(b => (laba ? [KOM, BUKAN, FINAL, OBJ, POS, NEG, FIS] : [0]).forEach(c => { const a = ambil(r, b.a, c), v = h[b.a][c]; if (a != null && v != null && Math.abs(a - v) > 2) out.push({ k: b.a, c, nama: `akun ${b.a} ${b.n}${laba ? `, ${KL[c].toLowerCase()}` : ''}`, tertulis: a, seharusnya: v }); }));
      return out;
    }
    return Object.freeze({ kolom: laba ? KL : ['Nilai'], jenis: laba ? KL.map((_, c) => (c === KODE ? 'teks' : 'rp')) : ['rp'], bagian: () => bagian, hitung: hitungL, rumus: rumusL, akun: isi.map(b => b.a), semua: B.filter(b => b.a).map(b => b.a), kurung: laba ? [] : AKUMULASI });
  }
  const L1 = Object.freeze(Object.fromEntries(Object.keys(LABA).map(s => [s, Object.freeze({ LR: urai(LABA[s], true), NR: urai(NERACA[s], false) })])));

  /* ================= Lampiran 3 dan Lampiran 9 =================
     Lampiran 3: {A: baris, B: baris, kembali}. Lampiran 9: {rows, b: penyusutan komersial, e: amortisasi komersial} */
  const KEL = [...['Kelompok 1', 'Kelompok 2', 'Kelompok 3', 'Kelompok 4', 'Kelompok lain'].map((n, i) => ['I' + 'ABCDE'[i], n, 'Harta berwujud']), ['IIA', 'Permanen', 'Kelompok bangunan'], ['IIB', 'Tidak permanen', 'Kelompok bangunan'], ...['Kelompok 1', 'Kelompok 2', 'Kelompok 3', 'Kelompok 4', 'Kelompok lain'].map((n, i) => ['III' + 'ABCDE'[i], n, 'Harta tak berwujud'])].map(([k, n, g]) => ({ k, n, g, l: `${g} - ${n}` }));
  const METODE = ['Garis Lurus', 'Jumlah Angka Tahun', 'Saldo Menurun', 'Saldo Menurun Ganda', 'Jumlah Jam Jasa', 'Jumlah Satuan Produksi', 'Metode Lainnya'], METODEF = ['Garis Lurus', 'Saldo Menurun', 'Jumlah Satuan Produksi'];
  const HARTA = { '0401': 'Sepeda', '0402': 'Motor', '0403': 'Mobil Penumpang', '0404': 'Bus', '0405': 'Kendaraan Angkutan', '0406': 'Kendaraan Khusus', '0407': 'Kereta', '0408': 'Pesawat Terbang', '0409': 'Kapal Laut', '0410': 'Mesin', '0411': 'Gerobak/Troli', '0412': 'Kapal Pesiar', '0413': 'Peralatan', '0499': 'Aset Bergerak Lainnya', '0707': 'Peralatan Olahraga Khusus', '0708': 'Peralatan Elektronik', '0709': 'Rumah Tangga/Furnitur', '0710': 'Peralatan Lainnya', '0711': 'Jet Ski', '0799': 'Aset Lainnya', '0502': 'Bangunan untuk tempat tinggal', '0503': 'Bangunan untuk usaha', '0504': 'Bangunan yang disewakan', '0505': 'Apartemen', '0599': 'Aset tidak Bergerak Lainnya', '0601': 'Paten', '0602': 'Royalti', '0603': 'Merek dagang', '0604': 'Hak Guna Bangunan', '0605': 'Hak Guna Usaha', '0606': 'Hak Pakai', '0607': 'Goodwill', '0608': 'Hak Pengusahaan Hutan', '0609': 'Pengeluaran untuk Memperoleh Hak di Bidang Migas', '0610': 'Hak Pengusahaan Sumber Daya Alam', '0699': 'Harta Tidak Berwujud Lainnya' };
  /* kolom: [kunci, judul, jenis, wajib, pola judul Excel]. jenis: teks, npwp, nomor, tgl, bln, thn, rp, pct, va (uang asing), kel, serta bh, jt, mt (pilihan baku Lampiran 10) */
  const BULAN12 = Array.from({ length: 12 }, (_, i) => [`s${i + 1}`, `Bulan ke-${i + 1}`, 'rp', 0, new RegExp(`^bulan ke-?\\s*${i + 1}$`)]);
  const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const DAFTAR = {
    L14: { label: 'Lampiran 14', judul: 'Penggunaan sisa lebih untuk sarana dan prasarana', kolom: [['tahun', 'Tahun sisa lebih diperoleh', 'thn', 1, /^tahun (sisa|pajak)|^tahun$/], ['sedia', 'Sisa lebih yang disediakan (Rp)', 'rp', 0, /penyediaan|disediakan/], ['bentuk', 'Bentuk penanaman', 'bs', 0, /^bentuk/], ...[1, 2, 3, 4].map(n => ['t' + n, `Dipakai tahun ke-${n} (Rp)`, 'rp', 0, new RegExp('tahun ke-?\\s*' + n)]), ['lewat', 'Lewat 4 tahun (Rp)', 'rp', 0, /lewat/]] },
    L13A: { label: 'Lampiran 13A', judul: 'Fasilitas penanaman modal', kolom: [['no1', 'Nomor keputusan pemberian', 'nomor', 1, /^nomor.*pemberi/], ['tgl1', 'Tanggal keputusan pemberian', 'tgl', 0, /^tanggal.*pemberi/], ['no2', 'Nomor keputusan pemanfaatan', 'nomor', 0, /^nomor.*pemanfaat/], ['tgl2', 'Tanggal keputusan pemanfaatan', 'tgl', 0, /^tanggal.*pemanfaat/], ['asing', 'Modal disetujui dalam mata uang asing', 'va', 0, /mata uang asing/], ['ekui', 'Ekuivalen rupiahnya (Rp)', 'rp', 0, /ekuivalen/], ['rupiah', 'Modal disetujui dalam rupiah (Rp)', 'rp', 0, /dalam rupiah/], ['setuju', 'Jumlah modal disetujui (Rp)', 'rp', 0, /^jumlah modal|disetujui \(rp\)$/], ['bentuk', 'Bentuk penanaman modal', 'bm', 0, /^bentuk/], ['bidang', 'Bidang (KBLI) dan/atau daerah', 'teks', 0, /^bidang|^di bidang/], ['fas', 'Fasilitas yang diberikan', 'fm', 1, /^fasilitas.*diberi/], ['persen', 'Persentase pengurangan neto (%)', 'pct', 0, /persentase/], ['tambah', 'Tambahan kompensasi rugi (tahun)', 'va', 0, /kompensasi/], ['akum', 'Realisasi s.d. tahun ini (Rp)', 'rp', 0, /akumulasi|realisasi s/], ['real', 'Realisasi saat mulai produksi (Rp)', 'rp', 0, /^realisasi.*(produksi|komersial)/], ['mulai', 'Tanggal mulai produksi komersial', 'tgl', 0, /mulai/], ['ke', 'Pemanfaatan tahun ke-', 'va', 0, /tahun ke/], ['jumlah', 'Pengurangan penghasilan neto (Rp)', 'rp', 0, /^pengurangan penghasilan|^jumlah \(rp\)$/]] },
    L13P: { label: 'Lampiran 13B Bagian A', judul: 'Perjanjian praktik kerja, pemagangan, dan/atau pembelajaran', kolom: [['no1', 'Nomor perjanjian kerja sama', 'nomor', 1, /^nomor/], ['tgl1', 'Tanggal perjanjian', 'tgl', 0, /^tanggal/], ['mitra', 'Mitra kegiatan', 'teks', 1, /mitra/], ['ket', 'Keterangan', 'teks', 0, /keterangan/]] },
    L13R: { label: 'Lampiran 13B Bagian C', judul: 'Fasilitas penelitian dan pengembangan', kolom: [['no1', 'Nomor proposal', 'nomor', 1, /^nomor|proposal/], ['dari', 'Dari tahun', 'thn', 0, /^dari/], ['sampai', 'Sampai tahun', 'thn', 0, /^sampai/], ['biaya', 'Jumlah biaya (Rp)', 'rp', 1, /biaya/], ['haki', 'Tahun HAKI/komersialisasi', 'thn', 0, /haki|komersialisasi/], ['persen', 'Persentase fasilitas (%)', 'pct', 0, /persentase/], ['tambahan', 'Tambahan pengurangan (Rp)', 'rp', 0, /^tambahan/]] },
    L13C: { label: 'Lampiran 13C', judul: 'Fasilitas pengurangan PPh badan', kolom: [['no1', 'Nomor keputusan pemberian', 'nomor', 1, /^nomor.*pemberi/], ['tgl1', 'Tanggal keputusan pemberian', 'tgl', 0, /^tanggal.*pemberi/], ['no2', 'Nomor keputusan pemanfaatan', 'nomor', 0, /^nomor.*pemanfaat/], ['tgl2', 'Tanggal keputusan pemanfaatan', 'tgl', 0, /^tanggal.*pemanfaat/], ['lama', 'Jangka waktu (tahun)', 'va', 0, /jangka/], ['ke', 'Pemanfaatan tahun ke-', 'va', 0, /tahun ke/], ['persen', 'Persentase pengurangan PPh (%)', 'pct', 0, /persentase/], ['pkp', 'Penghasilan kena pajak (Rp)', 'rp', 0, /penghasilan kena/], ['pph', 'PPh terutang (Rp)', 'rp', 0, /^pph terutang/], ['fasil', 'Pengurangan PPh (Rp)', 'rp', 0, /^pengurangan pph|^besar/]] },
    L5A: { label: 'Lampiran 5 Bagian A', judul: 'Alamat tempat kegiatan usaha', kolom: [['id', 'Nomor identitas tempat usaha (NITKU)', 'nomor', 0, /identitas|nitku/], ['nama', 'Nama tempat usaha', 'teks', 1, /^nama/], ['alamat', 'Alamat', 'teks', 0, /alamat/], ['desa', 'Kelurahan/desa', 'teks', 0, /kelurahan|desa/], ['camat', 'Kecamatan', 'teks', 0, /kecamatan/], ['kota', 'Kota/kabupaten', 'teks', 0, /kota|kabupaten/], ['prov', 'Provinsi', 'teks', 0, /provinsi/]] },
    L5B: { label: 'Lampiran 5 Bagian B', judul: 'Peredaran bruto tiap bulan (Rp)', kolom: [['nama', 'Nama tempat usaha', 'teks', 1, /^nama/], ...NAMA_BULAN.map((b, i) => [`s${i + 1}`, b, 'rp', 0, new RegExp(`^${b.toLowerCase()}`)])] },
    L5P: { label: 'Lampiran 5 Bagian B, PPh final', judul: 'PPh final yang sudah dibayar tiap bulan (Rp)', kolom: [['bl', 'Bulan', 'bl', 1, /^bulan|masa/], ['setor', 'Disetor sendiri (Rp)', 'rp', 0, /setor/], ['potong', 'Dipotong/dipungut pihak lain (Rp)', 'rp', 0, /potong|pungut/]] },
    L3A: { label: 'Lampiran 3 Bagian A', judul: 'Penghasilan dari luar negeri', kolom: [['nama', 'Nama pemotong pajak', 'teks', 1, /nama/], ['negara', 'Negara', 'teks', 1, /negara/], ['tgl', 'Tanggal pajak terutang/dibayar/dipotong', 'tgl', 1, /tanggal|tgl/], ['jenis', 'Jenis penghasilan', 'teks', 0, /jenis/], ['neto', 'Penghasilan neto (Rp)', 'rp', 0, /neto/], ['nilai', 'Pajak di luar negeri (Rp)', 'rp', 0, /luar negeri \(rp|nilai \(rp|^nilai$/], ['mata', 'Mata uang', 'teks', 0, /^mata uang/], ['valas', 'Pajak dalam mata uang asing', 'va', 0, /asing/], ['kredit', 'Kredit pajak yang dapat diperhitungkan (Rp)', 'rp', 1, /kredit/]] },
    L3B: { label: 'Lampiran 3 Bagian B', judul: 'PPh yang dipotong/dipungut pihak lain', kolom: [['nama', 'Nama pemotong/pemungut', 'teks', 1, /nama/], ['npwp', 'NPWP', 'npwp', 0, /npwp|nik/], ['jenis', 'Jenis pajak', 'teks', 1, /jenis|pasal/], ['dpp', 'Dasar pengenaan pajak (Rp)', 'rp', 0, /dasar|dpp|bruto/], ['pph', 'PPh yang dipotong/dipungut (Rp)', 'rp', 1, /^pph|pajak penghasilan|jumlah pph/], ['no', 'Nomor bukti', 'nomor', 1, /nomor|^no\.? ?bukti/], ['tgl', 'Tanggal bukti', 'tgl', 1, /tanggal|tgl/]] },
    L2A: { label: 'Lampiran 2 Bagian A', judul: 'Daftar pemegang saham/pemilik modal dan dividen yang dibagikan, serta susunan pengurus dan komisaris', kolom: [['nama', 'Nama', 'teks', 1, /nama/], ['alamat', 'Alamat', 'teks', 0, /alamat/], ['negara', 'Negara', 'teks', 0, /negara/], ['npwp', 'NPWP/NIK', 'npwp', 0, /npwp|nik/], ['jabatan', 'Jabatan', 'teks', 0, /jabatan/], ['modal', 'Modal disetor (Rp)', 'rp', 0, /^(?!.*(%|persen)).*(modal|nilai)/], ['persen', 'Modal disetor (%)', 'pct', 0, /%|persen/], ['dividen', 'Dividen/pembagian laba (Rp)', 'rp', 0, /dividen|laba/]] },
    L2B: { label: 'Lampiran 2 Bagian B', judul: 'Daftar penyertaan modal, utang, dan/atau piutang pada perusahaan afiliasi', kolom: [['nama', 'Nama', 'teks', 1, /nama/], ['negara', 'Negara', 'teks', 0, /negara/], ['npwp', 'NPWP/NIK', 'npwp', 0, /npwp|nik/], ['modal', 'Penyertaan modal (Rp)', 'rp', 0, /^penyertaan(?!.*(%|persen))/], ['persen', 'Penyertaan modal (%)', 'pct', 0, /^(penyertaan.*(%|persen)|%|persen)/], ['utang', 'Utang (Rp)', 'rp', 0, /^(nilai )?utang/], ['ut', 'Tenor utang (tahun)', 'va', 0, /(waktu|tenor|tahun) utang/], ['ub', 'Bunga utang (% setahun)', 'pct', 0, /bunga utang/], ['piutang', 'Piutang (Rp)', 'rp', 0, /^(nilai )?piutang/], ['pt', 'Tenor piutang (tahun)', 'va', 0, /(waktu|tenor|tahun) piutang/], ['pb', 'Bunga piutang (% setahun)', 'pct', 0, /bunga piutang/]] },
    L10A: { label: 'Lampiran 10A', judul: 'Daftar transaksi yang dipengaruhi hubungan istimewa', kolom: [['nama', 'Nama', 'teks', 1, /nama/], ['npwp', 'NPWP/TIN', 'npwp', 0, /npwp|tin\b/], ['negara', 'Negara', 'teks', 0, /negara/], ['hub', 'Bentuk hubungan', 'bh', 1, /hubungan/], ['usaha', 'Kegiatan usaha', 'teks', 0, /usaha/], ['jenis', 'Jenis transaksi', 'jt', 1, /^jenis/], ['nilai', 'Nilai transaksi (Rp)', 'rp', 1, /nilai/], ['metode', 'Metode penentuan harga', 'mt', 0, /^metode/], ['alasan', 'Alasan penggunaan metode', 'teks', 0, /alasan/]] },
    L10C: { label: 'Lampiran 10C', judul: 'Transaksi dengan pihak yang merupakan penduduk tax haven country', kolom: [['nama', 'Nama mitra transaksi', 'teks', 1, /nama/], ['jenis', 'Jenis transaksi', 'jt', 1, /^jenis/], ['negara', 'Negara', 'teks', 1, /negara/], ['nilai', 'Nilai transaksi (Rp)', 'rp', 1, /nilai/]] },
    LUA: { label: 'Lampiran 11B Bagian II.A', judul: 'Saldo utang tiap akhir bulan (Rp) dan biaya pinjamannya', kolom: [['id', 'Nomor identitas (NPWP/NIK/lainnya)', 'nomor', 0, /identitas|npwp|nik/], ['nama', 'Nama pemberi pinjaman', 'teks', 1, /nama|pemberi/], ['hb', 'Hubungan', 'hb', 1, /hubungan/], ...BULAN12, ['bunga', 'Biaya pinjaman setahun (Rp)', 'rp', 0, /biaya|bunga/]] },
    LUM: { label: 'Lampiran 11B Bagian II.B', judul: 'Saldo modal tiap akhir bulan (Rp)', kolom: [['jenis', 'Rincian modal', 'teks', 1, /rincian|modal|jenis/], ...BULAN12] },
    LU3: { label: 'Lampiran 11B Bagian III', judul: 'Penghitungan biaya pinjaman', kolom: [['nama', 'Pemberi pinjaman', 'teks', 1, /pemberi|nama/], ['rata', 'Saldo rata-rata utang (Rp)', 'rp', 0, /saldo|rata/], ['bunga', 'Biaya pinjaman (Rp)', 'rp', 0, /^biaya pinjaman \((rp|bunga)/], ['boleh', 'Dapat diperhitungkan (Rp)', 'rp', 0, /^dapat|yang dapat/], ['tidak', 'Tidak dapat diperhitungkan (Rp)', 'rp', 0, /tidak/]] },
    LUC: { label: 'Lampiran 11C', judul: 'Laporan utang swasta luar negeri', kolom: [['nama', 'Nama pemberi pinjaman', 'teks', 1, /nama/], ['alamat', 'Alamat', 'teks', 0, /alamat/], ['negara', 'Negara/yurisdiksi', 'teks', 1, /negara|yurisdiksi/], ['mata', 'Kode mata uang', 'teks', 1, /mata uang$/], ['kurs', 'Kurs akhir tahun', 'va', 0, /kurs/], ['awal', 'Pokok utang awal tahun (Rp)', 'rp', 0, /awal/], ['tambah', 'Penambahan (Rp)', 'rp', 0, /penambahan/], ['kurang', 'Pengurangan (Rp)', 'rp', 0, /pengurangan/], ['akhir', 'Pokok utang akhir tahun (Rp)', 'rp', 0, /^pokok.*akhir/], ['mulai', 'Tanggal mulai', 'tgl', 0, /mulai/], ['tempo', 'Tanggal jatuh tempo', 'tgl', 0, /tempo/], ['persen', 'Tingkat bunga (%)', 'pct', 0, /tingkat/], ['bunga', 'Jumlah bunga (Rp)', 'rp', 0, /^jumlah bunga/], ['biaya', 'Biaya selain bunga (Rp)', 'rp', 0, /selain bunga/], ['untuk', 'Peruntukan pinjaman', 'teks', 0, /peruntukan/]] },
    L4A: { label: 'Lampiran 4 Bagian A', judul: 'Penghasilan yang dikenakan PPh bersifat final', kolom: [['npwp', 'NPWP pemotong', 'npwp', 0, /npwp|nik/], ['nama', 'Nama pemotong/penyetor', 'teks', 1, /nama/], ['kop', 'Kode objek pajak', 'nomor', 0, /kode/], ['objek', 'Objek pajak', 'teks', 1, /objek|jenis/], ['dpp', 'Dasar pengenaan pajak (Rp)', 'rp', 1, /dasar|dpp|bruto/], ['tarif', 'Tarif (%)', 'pct', 0, /tarif/], ['pph', 'PPh terutang (Rp)', 'rp', 0, /^pph|pajak penghasilan/]] },
    L4B: { label: 'Lampiran 4 Bagian B', judul: 'Penghasilan yang tidak termasuk objek pajak', kolom: [['kjp', 'Kode jenis penghasilan', 'nomor', 0, /kode/], ['jenis', 'Jenis penghasilan', 'teks', 1, /^jenis/], ['sumber', 'Sumber penghasilan', 'teks', 0, /sumber|nama/], ['bruto', 'Penghasilan bruto (Rp)', 'rp', 1, /bruto|nilai|jumlah/]] },
    L11I: { label: 'Lampiran 11A Bagian I', judul: 'Daftar nominatif biaya promosi dan penjualan, serta natura dan/atau kenikmatan', kolom: [['id', 'Nomor identitas (NPWP/NIK/lainnya)', 'nomor', 0, /identitas|npwp|nik/], ['nama', 'Nama penerima', 'teks', 1, /nama/], ['alamat', 'Alamat', 'teks', 0, /alamat/], ['tgl', 'Tanggal', 'tgl', 1, /tanggal|tgl/], ['jenis', 'Jenis biaya', 'teks', 1, /jenis/], ['nilai', 'Nilai (Rp)', 'rp', 1, /^nilai/], ['ket', 'Keterangan', 'teks', 0, /keterangan/], ['pph', 'Jumlah PPh (Rp)', 'rp', 0, /pph/], ['bupot', 'Nomor bukti pemotongan', 'nomor', 0, /bukti|bupot/]] },
    L11II: { label: 'Lampiran 11A Bagian II', judul: 'Daftar nominatif biaya entertainment', kolom: [['tgl', 'Tanggal', 'tgl', 1, /tanggal|tgl/], ['tempat', 'Tempat', 'teks', 1, /tempat/], ['alamat', 'Alamat', 'teks', 0, /alamat/], ['jenis', 'Jenis entertainment', 'teks', 0, /^jenis(?! usaha)/], ['nilai', 'Nilai (Rp)', 'rp', 1, /^nilai|^jumlah/], ['nama', 'Nama relasi', 'teks', 1, /^nama(?! perusahaan)/], ['jabatan', 'Jabatan', 'teks', 0, /jabatan/], ['usaha', 'Nama perusahaan', 'teks', 0, /perusahaan/], ['bidang', 'Jenis usaha', 'teks', 0, /usaha/], ['ket', 'Keterangan', 'teks', 0, /keterangan/]] },
    L11III: { label: 'Lampiran 11A Bagian III', judul: 'Daftar piutang yang nyata-nyata tidak dapat ditagih', kolom: [['id', 'Nomor identitas (NPWP/NIK/lainnya)', 'nomor', 0, /identitas|npwp|nik/], ['nama', 'Nama debitur', 'teks', 1, /nama/], ['alamat', 'Alamat', 'teks', 0, /alamat/], ['plafon', 'Plafon piutang (Rp)', 'rp', 0, /plafon/], ['piutang', 'Piutang tidak tertagih (Rp)', 'rp', 1, /^piutang|tertagih|ditagih/], ['metode', 'Metode pembebanan', 'mp', 0, /metode/], ['dok', 'Dokumen pembuktian', 'teks', 0, /dokumen/]] },
    L11A4: { label: 'Lampiran 11A Bagian IV.A', judul: 'Daftar sarana dan fasilitas serta penyusutannya', kolom: [['harta', 'Jenis harta berwujud', 'teks', 1, /harta/], ['tahun', 'Tahun perolehan', 'thn', 1, /tahun perolehan/], ['nilai', 'Nilai perolehan (Rp)', 'rp', 1, /nilai/], ['lalu', 'Penyusutan s.d. tahun lalu (Rp)', 'rp', 0, /tahun lalu/], ['ini', 'Penyusutan tahun ini (Rp)', 'rp', 0, /^penyusutan tahun ini/], ['sd', 'Penyusutan s.d. tahun ini (Rp)', 'rp', 0, /s\.?d\.? tahun ini/]] },
    L11V: { label: 'Lampiran 11A Bagian V', judul: 'Daftar debitur non-performing loan', kolom: [['id', 'Nomor identitas (NPWP/NIK/lainnya)', 'nomor', 0, /identitas|npwp|nik/], ['nama', 'Nama debitur', 'teks', 1, /nama/], ['alamat', 'Alamat', 'teks', 0, /alamat/], ['awal', 'Kredit kurang lancar awal tahun (Rp)', 'rp', 0, /awal/], ['akhir', 'Kredit kurang lancar akhir tahun (Rp)', 'rp', 0, /akhir/], ['bunga', 'Bunga tahun buku, akrual (Rp)', 'rp', 0, /bunga/], ['kategori', 'Kategori', 'teks', 0, /kategori/]] },
    L9: { label: 'Lampiran 9', judul: 'Daftar penyusutan dan amortisasi fiskal', kolom: [['kel', 'Kelompok', 'kel', 1, /^kelompok/], ['kode', 'Kode harta', 'nomor', 0, /kode/], ['harta', 'Jenis harta', 'teks', 1, /jenis harta|nama/], ['peroleh', 'Bulan/tahun perolehan', 'bln', 1, /bulan|tahun perolehan|tanggal/], ['biaya', 'Biaya perolehan (Rp)', 'rp', 1, /biaya|harga/], ['sisa', 'Nilai sisa buku fiskal awal tahun (Rp)', 'rp', 0, /sisa/], ['mk', 'Metode komersial', 'mk', 0, /komersial/], ['mf', 'Metode fiskal', 'mf', 1, /metode.*fiskal|^fiskal$/], ['susut', 'Penyusutan/amortisasi fiskal tahun ini (Rp)', 'rp', 0, /tahun ini|^penyusutan/], ['ket', 'Keterangan', 'teks', 0, /keterangan/]] },
    L7: { label: 'Lampiran 7', judul: 'Penghitungan kompensasi kerugian fiskal', kolom: [['tahun', 'Tahun pajak', 'thn', 1, /^tahun/], ['nilai', 'Laba (rugi) neto fiskal (Rp)', 'rp', 1, /laba|^nilai/], ...[4, 3, 2, 1].map(n => ['k' + n, `Kompensasi (Y-${n})`, 'rp', 0, new RegExp('y-' + n)]), ['k0', 'Kompensasi (tahun ini)', 'rp', 0, /(tahun|pajak) ini/], ['kb', 'Kompensasi (tahun berjalan)', 'rp', 0, /berjalan/]] } };
  const metode = (v, L) => { const t = teks(v).toLowerCase(); if (!t) return ''; if (/^\d$/.test(t)) return L[+t - 1] || null; if (t === 'gl') return L[0]; if (t === 'sm') return 'Saldo Menurun'; return L.find(m => m.toLowerCase() === t) || null; };
  function kelompok(v, kode) {
    const t = teks(v).toLowerCase(), m = /^(iii|ii|i)[.\s]*([a-e])$/.exec(t);
    if (m) { const k = (m[1] + m[2]).toUpperCase(); return KEL.some(x => x.k === k) ? k : null; }
    if (/bangunan|permanen/.test(t)) return /tidak permanen|non.?permanen|semi/.test(t) ? 'IIB' : 'IIA';
    const n = (/[1-4]/.exec(t) || [])[0], h = n ? 'ABCD'[n - 1] : /lain/.test(t) ? 'E' : '';
    return h ? (/(tak|tidak) ?berwujud|amortisasi/.test(t) || /^06/.test(kode || '') ? 'III' : 'I') + h : null;
  }
  const kodeHarta = v => { const t = teks(v).replace(/\D/g, ''); return t ? t.padStart(4, '0') : ''; };
  const dua = n => String(n).padStart(2, '0'), hariDari = v => (v instanceof Date ? v : typeof v === 'number' && v > 20000 && v < 80000 ? new Date(Date.UTC(1899, 11, 30) + v * 864e5 + 432e5) : null), iso = d => `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
  /* "03/2023", "Maret 2023", "15-03-2023", dan tanggal Excel menjadi 2023-03 */
  function bulanTahun(v) {
    const d = hariDari(v); if (d) return iso(d).slice(0, 7);
    const t = teks(v), m = /^(\d{4})-(\d{1,2})$/.exec(t) || (x => x && [0, x[2], x[1]])(/^(\d{1,2})\s*[-/.]\s*(\d{4})$/.exec(t)); if (m) return +m[2] >= 1 && +m[2] <= 12 ? `${m[1]}-${dua(m[2])}` : '';
    const h = root.BacaSpt.tanggal(t); if (h) return h.slice(0, 7);
    const b = root.BacaSpt.masaDari(/[a-z]/i.test(t) ? t : ''), th = /(?:19|20)\d{2}/.exec(t); return b.masa && th ? `${th[0]}-${dua(b.masa)}` : '';
  }
  /* pilihan baku Lampiran 10 menurut petunjuk PER-11: [teks, pola] */
  const BAKU = {
    bs: [['Sarana prasarana dipakai sendiri', /sendiri/], ['Sarana prasarana fasilitas umum', /fasilitas\s*umum|fasum/], ['Diberikan ke badan/lembaga lain', /diberikan|lembaga\s*lain/], ['Dana abadi', /abadi/]],
    bm: [['Baru', /baru/], ['Perluasan', /perluasan/]],
    fm: [['Pengurangan penghasilan neto', /penghasilan\s*neto/], ['Penyusutan/amortisasi dipercepat', /dipercepat|penyusutan/], ['Tambahan waktu kompensasi rugi', /kompensasi/], ['PPh dividen luar negeri 10%', /dividen/]],
    bl: NAMA_BULAN.map((b, i) => [b, new RegExp(`^${b.slice(0, 3).toLowerCase()}|^0?${i + 1}$`)]),
    hb: [['Independen', /independen|tidak|bukan/], ['Afiliasi', /afiliasi|istimewa/]],
    bh: [['Kepemilikan saham/penyertaan', /saham|penyertaan|kepemilikan/], ['Penguasaan', /penguasaan/], ['Hubungan keluarga', /keluarga/], ['Lawan dan harga transaksi ditentukan pihak afiliasi', /ditentukan|menentukan|tidak memiliki hubungan/]],
    jt: ['Penjualan barang berwujud', 'Pembelian barang berwujud', 'Penjualan barang modal, termasuk aktiva tetap', 'Pembelian barang modal, termasuk aktiva tetap', 'Penyerahan barang tidak berwujud', 'Pemanfaatan barang tidak berwujud', 'Pendapatan bunga', 'Biaya bunga', 'Penyerahan jasa', 'Pemanfaatan jasa', 'Penyerahan instrumen keuangan', 'Perolehan instrumen keuangan', 'Transaksi penjualan atau penyerahan lainnya', 'Transaksi pembelian atau pemanfaatan lainnya'].map(t => [t, new RegExp('^' + t.toLowerCase().split(',')[0].replace(/ /g, '\\s*'))]),
    mt: [['Perbandingan harga antarpihak independen (CUP)', /uncontrolled\s*price|\bcup\b|perbandingan\s*harga/], ['Biaya-plus (cost plus)', /cost\s*-?\s*plus|biaya\s*-?\s*plus/], ['Harga penjualan kembali (resale price)', /resale|penjualan\s*kembali/], ['Laba bersih transaksional (TNMM)', /net\s*margin|tnmm|laba\s*bersih/], ['Pembagian laba (profit split)', /profit\s*split|pembagian\s*laba/], ['Perbandingan transaksi independen (CUT)', /uncontrolled\s*transaction|\bcut\b|perbandingan\s*transaksi/], ['Penilaian harta berwujud/tidak berwujud', /asset|harta/], ['Penilaian bisnis', /bisnis|business/], ['Metode lainnya', /lainnya/]] };
  /* teks bebas menjadi pilihan baku. Bentuk hubungan boleh lebih dari satu. null berarti tidak dikenali */
  const GANDA = ['bh', 'fm', 'bs'];
  function baku(j, v) { const t = teks(v).toLowerCase(); if (!t) return ''; const L = BAKU[j].filter(x => x[1].test(t)).map(x => x[0]); return !L.length ? null : GANDA.includes(j) ? L.join('; ') : L[0]; }
  /* satu sel menurut jenis kolomnya. undefined berarti tidak terbaca */
  function sel(j, v, kode) {
    const t = teks(v);
    if (j === 'rp' || j === 'va') return typeof v === 'number' ? v : t === '' || t === '-' ? 0 : root.BacaSpt.angka(t) ?? undefined;
    if (j === 'pct') return typeof v === 'number' ? v : t === '' || t === '-' ? 0 : root.BacaSpt.angka(t.replace('%', '')) ?? undefined;
    if (j === 'tgl') { const d = hariDari(v); return d ? iso(d) : t ? root.BacaSpt.tanggal(t) || undefined : ''; }
    if (j === 'thn') { const d = hariDari(typeof v === 'number' && v < 3000 ? null : v), m = /(?:19|20)\d{2}/.exec(t); return d ? d.getFullYear() : m ? +m[0] : t ? undefined : ''; }
    if (j === 'bln') return t ? bulanTahun(v) || undefined : '';
    if (j === 'kel') return t ? kelompok(v, kode) || undefined : '';
    if (BAKU[j]) return baku(j, v) ?? undefined;
    if (j === 'mk' || j === 'mf') { const m = metode(v, j === 'mk' ? METODE : METODEF); return m === null ? undefined : m; }
    return j === 'npwp' ? t.replace(/[.\-\s]/g, '') : j === 'nomor' ? t.replace(/\s/g, '') : t;
  }
  const kurangIsi = (f, r) => DAFTAR[f].kolom.filter(k => k[3] && !r[k[0]]).map(k => k[1].toLowerCase());
  function daftarDari(f, tabel) {
    const K = DAFTAR[f].kolom; let ix = null, awal = -1;
    for (let n = 0; n < Math.min(tabel.length, 20) && !ix; n++) {
      const h = (tabel[n] || []).map(c => teks(c).toLowerCase()), o = {}, bebas = i => !Object.values(o).includes(i);
      K.forEach(([k, l]) => { const i = h.indexOf(l.toLowerCase()); if (i >= 0) o[k] = i; });
      K.forEach(([k, , , , re]) => { if (o[k] != null) return; const i = h.findIndex((c, q) => c && bebas(q) && re.test(c)); if (i >= 0) o[k] = i; });
      if (K.filter(k => k[3]).every(k => o[k[0]] != null)) { ix = o; awal = n; }
    }
    if (!ix) throw new Error('Judul kolomnya tidak dikenali. Pakai Unduh format sebagai contoh.');
    const rows = [], salah = [];
    tabel.slice(awal + 1).forEach((q, i) => {
      if (!q || !q.some(c => teks(c)) || q.some(c => /^(jumlah|total)\b/i.test(teks(c)))) return;
      const r = {}, rusak = [], kd = ix.kode == null ? '' : kodeHarta(q[ix.kode]);
      K.forEach(([k, l, j]) => { const v = k === 'kode' ? kd : sel(j, ix[k] == null ? '' : q[ix[k]], kd); if (v === undefined) rusak.push(l.toLowerCase()); r[k] = v ?? ''; });
      rusak.push(...kurangIsi(f, r).filter(x => !rusak.includes(x)));
      if (rusak.length) salah.push(`baris ${awal + i + 2} (${rusak.join(', ')})`); else rows.push(r);
    });
    /* sel berformat persen di Excel datang sebagai pecahan: 60% menjadi 0,6 */
    if (/^L13[ARC]$/.test(f)) rows.forEach(r => { if (r.persen > 0 && r.persen <= 2) r.persen = Math.round(r.persen * 1e6) / 1e4; });
    if (f === 'L2A' && rows.length && Math.abs(rows.reduce((s, r) => s + r.persen, 0) - 1) < 0.005) rows.forEach(r => { r.persen = Math.round(r.persen * 1e6) / 1e4; });
    return { rows, salah };
  }
  const total = (L, k) => (L || []).reduce((s, r) => s + (+r[k] || 0), 0);
  const jumlah3 = l => { const a = total(l.A, 'kredit'), ln = a - (+l.kembali || 0), b = total(l.B, 'pph'); return { a, kembali: +l.kembali || 0, ln, neto: total(l.A, 'neto'), nilai: total(l.A, 'nilai'), dpp: total(l.B, 'dpp'), b, kredit: b + ln }; };
  function jumlah9(l) {
    const w = (l.rows || []).filter(r => !/^III/.test(r.kel)), t = (l.rows || []).filter(r => /^III/.test(r.kel)), a = total(w, 'susut'), d = total(t, 'susut'), n = v => (v == null || v === '' ? null : +v), b = n(l.b), e = n(l.e);
    return { a, b, c: b == null ? null : a - b, d, e, f: e == null ? null : d - e };
  }
  /* penyusutan menurut tarif Pasal 11 dan 11A UU PPh. null bila tidak ada tarif baku (kelompok lain, satuan produksi) */
  function susutWajar(r, tahun) {
    const u = { IA: 4, IB: 8, IC: 16, ID: 20, IIA: 20, IIB: 10, IIIA: 4, IIIB: 8, IIIC: 16, IIID: 20 }[r.kel], m = /^(\d{4})-(\d{2})$/.exec(r.peroleh || '');
    if (!u || !m || !/^(Garis Lurus|Saldo Menurun)$/.test(r.mf) || (r.mf === 'Saldo Menurun' && /^II[AB]$/.test(r.kel))) return null;
    const N = u * 12, awal = (tahun - m[1]) * 12 + 1 - m[2], bulan = Math.max(0, Math.min(N, awal + 12) - Math.max(0, awal)), modal = +m[1] === tahun ? +r.biaya || 0 : +r.sisa || 0;
    if (!bulan) return 0;
    return Math.round(r.mf === 'Garis Lurus' ? Math.min(modal, (+r.biaya || 0) / N * bulan) : awal + 12 >= N ? modal : modal * 2 / u * bulan / 12);
  }

  /* Lampiran 7. Rugi boleh dikompensasikan paling lama lima tahun berikutnya (UU PPh Pasal 6 ayat (2)) */
  const jumlah7 = l => ({ k0: total(l.rows, 'k0'), kb: total(l.rows, 'kb') });
  function cekRugi(l, tahun, neto) {
    const out = [], K = [['k4', -4], ['k3', -3], ['k2', -2], ['k1', -1], ['k0', 0], ['kb', 1]];
    l.rows.forEach(r => {
      const isi = K.filter(([k]) => +r[k]), pakai = isi.reduce((s, [k]) => s + +r[k], 0);
      if (!isi.length) return;
      if (r.nilai > 0) { out.push(`Tahun ${r.tahun} tertulis laba, tetapi ada kompensasinya. Kalau itu rugi, tulis dengan tanda minus.`); return; }
      if (pakai - Math.abs(r.nilai) > 2) out.push(`Kompensasi rugi tahun ${r.tahun} berjumlah ${Math.round(pakai).toLocaleString('id-ID')}, lebih besar dari ruginya ${Math.round(Math.abs(r.nilai)).toLocaleString('id-ID')}.`);
      const luar = isi.map(([, n]) => tahun + n).filter(t => t <= r.tahun || t > +r.tahun + 5);
      if (luar.length) out.push(`Rugi tahun ${r.tahun} dipakai di tahun ${luar.join(', ')}. Yang boleh hanya tahun ${+r.tahun + 1} sampai ${+r.tahun + 5}.`);
    });
    const k0 = jumlah7(l).k0;
    if (neto != null && k0 > Math.max(0, neto) + 2) out.push(`Kompensasi tahun ini ${Math.round(k0).toLocaleString('id-ID')} lebih besar dari penghasilan neto di Induk angka 7.`);
    return out;
  }
  /* Lampiran 8: {bruto, pkp, a2}. a2 hanya ada bila angka di PDF dibulatkan berbeda */
  const hitung8 = l => {
    if (!l || !(l.bruto > 0) || l.pkp == null) return null;
    const pkp = Math.max(0, l.pkp), a = l.a2 ?? (l.bruto <= 4.8e9 ? pkp : Math.round(4.8e9 / l.bruto * pkp)), b = pkp - a, pa = Math.round(a * 0.11), pb = Math.round(b * 0.22);
    return { a, b, pa, pb, jml: pa + pb };
  };
  const pkpInduk = r => { const v = ambil(r, '9', RP); return v == null ? null : Math.max(0, ribuan(v) - (ambil(r, '10', RP) || 0)); };
  /* peredaran bruto Pasal 31E: semua penghasilan usaha dan luar usaha sesudah retur dan potongan, termasuk yang final dan bukan objek */
  function brutoL1(l1) {
    const d = l1 && l1.LR && L1[l1.s]; if (!d) return null;
    const h = d.LR.hitung(l1.LR), v = a => (h[a] ? h[a][KOM] : null);
    return jumlah([v('4002'), v('4003'), v('4021'), ...['4011', '4012', '4013'].map(a => (v(a) == null ? null : -Math.abs(v(a)))), v('4199'), v('4600')]);
  }

  /* Lampiran 6: {dasar, rugi, pph, kredit, bulan}. rugi dan pph yang kosong diambil dari Lampiran 7 dan tarif di Induk */
  function pphTarif(pkp, r, bruto) {
    const k = ambil(r, '11', YT) ?? 1, v = Math.max(0, ribuan(pkp));
    if (k === 3) { const u = hitung8({ bruto, pkp: v }); return u ? u.jml : null; }
    const t = tarif({ ...r, 11: [k] }); return t == null ? null : Math.round(t * v);
  }
  function hitung6(l, r, lain) {
    if (!l || l.dasar == null) return null;
    const L7 = (lain || {}).L7, rugi = l.rugi ?? (L7 ? jumlah7(L7).kb : 0), pkp = Math.max(0, l.dasar - rugi), hit = pphTarif(pkp, r || {}, ((lain || {}).L8 || {}).bruto), pph = l.pph ?? hit, bulan = +l.bulan || 12, sendiri = pph == null ? null : pph - (+l.kredit || 0);
    return { rugi, pkp, hit, pph, kredit: +l.kredit || 0, sendiri, bulan, angsuran: sendiri == null ? null : Math.max(0, Math.round(sendiri / bulan)) };
  }
  const jumlah2 = l => ({ modal: total(l.A, 'modal'), persen: Math.round(total(l.A, 'persen') * 1e4) / 1e4, dividen: total(l.A, 'dividen'), sertaan: total(l.B, 'modal'), utang: total(l.B, 'utang'), piutang: total(l.B, 'piutang') });
  /* yang perlu diperiksa di Lampiran 2 Bagian A. Badan tanpa penyertaan modal (yayasan) cukup mengisi pengurus */
  function cekPemilik(l) {
    const n = jumlah2(l), X = []; if (!l.A.length) return X;
    if (n.modal || n.persen) {
      if (Math.abs(n.persen - 100) > 0.05) X.push(`Jumlah persentase modalnya ${n.persen.toLocaleString('id-ID')}%, seharusnya 100%.`);
      else if (n.modal) l.A.forEach(r => { const w = r.modal / n.modal * 100; if (Math.abs(w - r.persen) > 0.05) X.push(`${r.nama}: tertulis ${(+r.persen || 0).toLocaleString('id-ID')}%, menurut modal disetornya ${(Math.round(w * 100) / 100).toLocaleString('id-ID')}%.`); });
    }
    l.A.filter(r => r.dividen && !r.modal && !r.persen).forEach(r => X.push(`${r.nama} menerima dividen, tetapi modal disetornya kosong.`));
    const id = l.A.filter(r => !String(r.npwp || '').replace(/0/g, '')).length; if (id) X.push(`${id} orang atau badan belum ada NPWP/NIK-nya.`);
    return X;
  }
  /* Lampiran 10B, 10C Bagian II, dan 10D disimpan di L10.B: 1a..4c dan h = 1/0, m1..m5 dan k1..k5 = centang dokumen induk dan lokal, tgl1, tgl2 */
  const NYATA = [['1', 'Mengenai hubungan istimewa. Kami melakukan:', [['1a', 'Transaksi dengan pihak yang memiliki hubungan istimewa karena kepemilikan saham/penyertaan'], ['1b', 'Transaksi dengan pihak yang memiliki hubungan istimewa karena penguasaan'], ['1c', 'Transaksi dengan pihak yang memiliki hubungan istimewa karena hubungan keluarga'], ['1d', 'Transaksi antarpihak tanpa hubungan istimewa, tetapi pihak afiliasi salah satu atau keduanya menentukan lawan dan harga transaksi']]],
    ['2', 'Mengenai transaksi. Kami telah menerapkan prinsip kewajaran dan kelaziman usaha:', [['2a', 'Berdasarkan keadaan yang sebenarnya'], ['2b', 'Pada saat penentuan harga transfer dan/atau saat terjadinya transaksi'], ['2c', 'Sesuai dengan tahapan penerapannya, termasuk tahapan pendahuluan untuk transaksi tertentu']]],
    ['3', 'Mengenai dokumentasi. Kami memiliki:', [['3a', 'Peredaran bruto tahun pajak sebelumnya lebih dari Rp50 miliar'], ['3b', 'Transaksi afiliasi barang berwujud tahun pajak sebelumnya lebih dari Rp20 miliar'], ['3c', 'Transaksi afiliasi jasa, bunga, barang tidak berwujud, atau lainnya tahun pajak sebelumnya lebih dari Rp5 miliar untuk masing-masing jenis'], ['3d', 'Pihak afiliasi di negara atau yurisdiksi dengan tarif pajak penghasilan lebih rendah'], ['3e', 'Grup usaha dengan peredaran bruto konsolidasi tahun pajak sebelumnya paling sedikit Rp11 triliun']]],
    ['4', 'Mengenai dokumen penentuan harga transfer. Kami telah menyelenggarakan:', [['4a', 'Dokumen induk'], ['4b', 'Dokumen lokal'], ['4c', 'Laporan per negara']]]];
  const IKHTISAR = [['m', 'Dokumen induk', 'I', ['Struktur dan bagan kepemilikan grup usaha serta negara atau yurisdiksi masing-masing anggota', 'Kegiatan usaha yang dilakukan oleh grup usaha', 'Harta tidak berwujud yang dimiliki grup usaha', 'Aktivitas keuangan dan pembiayaan dalam grup usaha', 'Laporan keuangan konsolidasi entitas induk dan informasi perpajakan terkait transaksi afiliasi']],
    ['k', 'Dokumen lokal', 'II', ['Identitas dan kegiatan usaha yang dilakukan Wajib Pajak', 'Informasi transaksi afiliasi dan transaksi independen yang dilakukan Wajib Pajak', 'Penerapan prinsip kewajaran dan kelaziman usaha', 'Informasi keuangan Wajib Pajak', 'Peristiwa, kejadian, atau fakta nonkeuangan yang memengaruhi pembentukan harga atau tingkat laba']]];
  const ada10D = b => Object.keys(b || {}).some(k => /^([mk][1-5]|tgl[12])$/.test(k) && b[k]);
  function cek10(l, r, L2, tahun) {
    const b = l.B || {}, X = [], dijawab = NYATA.some(q => q[2].some(([k]) => b[k] != null)), sama = t => teks(t).toLowerCase().replace(/[^a-z0-9]/g, ''), j = k => (r || {})[k] && r[k][0];
    if (j('21a') === 1 && !l.A.length && !l.C.length) X.push('Di Induk angka 21a dijawab Ya, jadi Lampiran 10A, 10B, dan 10C harus diisi sesuai transaksinya.');
    if (l.A.length && !dijawab) X.push('Lampiran 10A sudah ada isinya, tetapi pernyataan di Lampiran 10B belum dijawab.');
    if (dijawab) BAKU.bh.forEach(([t], i) => {
      const k = '1' + 'abcd'[i], ada = l.A.some(q => String(q.hub || '').split('; ').includes(t));
      if (ada && b[k] !== 1) X.push(`Di Lampiran 10A ada bentuk hubungan "${t}", jadi 10B angka ${k} seharusnya Ya.`);
      if (!ada && b[k] === 1) X.push(`Lampiran 10B angka ${k} dijawab Ya, tetapi bentuk hubungan "${t}" tidak ada di Lampiran 10A.`);
    });
    const kosong = l.A.filter(q => !q.metode).length; if (kosong) X.push(`${kosong} transaksi di Lampiran 10A belum ada metode penentuan harganya.`);
    ((L2 || {}).B || []).filter(q => (q.utang && q.ub) || (q.piutang && q.pb)).forEach(q => { if (!l.A.some(a => sama(a.nama) === sama(q.nama) && /bunga/i.test(a.jenis))) X.push(`${q.nama} punya utang atau piutang berbunga di Lampiran 2 Bagian B, tetapi bunganya tidak ada di Lampiran 10A.`); });
    l.C.filter(q => b['3d'] !== 1 && l.A.some(a => sama(a.nama) === sama(q.nama))).slice(0, 1).forEach(q => X.push(`${q.nama} ada di Lampiran 10A dan 10C, jadi periksa jawaban 10B angka 3d.`));
    if (l.C.length && b.h == null) X.push('Lampiran 10C Bagian II belum dijawab.');
    if (l.C.length && b.h === 0) X.push('Lampiran 10C Bagian II dijawab Tidak, artinya harga transaksinya diakui belum wajar. Pastikan koreksi fiskalnya sudah dibuat.');
    const syarat = ['3a', '3b', '3c', '3d'].filter(k => b[k] === 1), wajib = dijawab && syarat.length > 0 && (l.A.length > 0 || j('21a') === 1);
    if (wajib) {
      if (j('21b') === 0) X.push(`Lampiran 10B angka ${syarat.join(', ')} dijawab Ya, jadi dokumen induk dan dokumen lokal wajib dibuat. Induk angka 21b seharusnya Ya.`);
      const tidak = [['4a', 'dokumen induk'], ['4b', 'dokumen lokal']].filter(([k]) => b[k] !== 1); if (tidak.length) X.push(`Dokumen wajib dibuat, tetapi 10B angka ${tidak.map(x => x[0]).join(' dan ')} (${tidak.map(x => x[1]).join(' dan ')}) belum dijawab Ya.`);
    }
    if (b['3e'] === 1 && b['4c'] !== 1) X.push('Lampiran 10B angka 3e dijawab Ya, jadi periksa apakah laporan per negara wajib dibuat.');
    IKHTISAR.forEach(([h, nama, no], i) => {
      if (!wajib && j('21b') !== 1 && b['4' + 'ab'[i]] !== 1 && !ada10D(b)) return;
      const n = [1, 2, 3, 4, 5].filter(q => !b[h + q]).length, tgl = b['tgl' + (i + 1)];
      if (n) X.push(`Lampiran 10D Bagian ${no}: ${n} dari 5 isi ${nama.toLowerCase()} belum dicentang.`);
      if (!tgl) X.push(`Tanggal tersedianya ${nama.toLowerCase()} di Lampiran 10D belum diisi.`); else if (tgl > `${+tahun + 1}-04-30`) X.push(`${nama} tersedia lewat dari 4 bulan sesudah akhir tahun pajak (30 April ${+tahun + 1}).`);
    });
    return X;
  }
  /* Lampiran 11B dan 11C disimpan di LU: {A: utang, M: modal, C: utang luar negeri, B: {e1..e4, bulan, kena, ln}}.
     Batas 4:1 dan pembagiannya mengikuti PMK 169/PMK.010/2015 beserta contohnya. boleh = angka menurut SPT bila dari PDF, hit = menurut rumus */
  const rataBulan = (r, n) => BULAN12.slice(0, n).reduce((t, [k]) => t + (+r[k] || 0), 0) / n;
  function hitungLU(l) {
    const b = l.B || {}, n = Math.min(12, Math.max(1, +b.bulan || 12)), bulat = Math.round, U = l.A.reduce((t, r) => t + rataBulan(r, n), 0), M = l.M.reduce((t, r) => t + rataBulan(r, n), 0), bebas = b.kena === 0;
    const der = l.M.length && M > 0 ? U / M : null, rasio = bebas ? 1 : !l.M.length ? null : M <= 0 ? 0 : der > 4 ? 4 / der : 1;
    const rows = l.A.map(r => { const bunga = +r.bunga || 0, hit = rasio == null ? null : bulat(bunga * rasio), boleh = r.boleh ?? hit; return { nama: r.nama, rata: bulat(rataBulan(r, n)), bunga, hit, boleh, tidak: boleh == null ? null : bunga - boleh }; });
    const j = k => rows.some(r => r[k] == null) ? null : rows.reduce((t, r) => t + r[k], 0), e = ['e1', 'e2', 'e3', 'e4'].map(k => +b[k] || 0), ebitda = e.reduce((t, v) => t + v, 0);
    return { n, U: bulat(U), M: bulat(M), der, rasio, bebas, rows, bunga: j('bunga'), hit: j('hit'), boleh: j('boleh'), tidak: j('tidak'), ebitda, ebitda25: bulat(ebitda * 0.25), rataM: l.M.map(r => bulat(rataBulan(r, n))) };
  }
  const jumlahLU = l => Object.fromEntries(['awal', 'tambah', 'kurang', 'akhir', 'bunga', 'biaya'].map(k => [k, total(l.C, k)]));
  /* angka Bagian I dari Lampiran 1 dan Induk angka 12 */
  function isiEbitda(l, l1, r) {
    const d = l1 && l1.LR && L1[l1.s], h = d ? d.LR.hitung(l1.LR) : null, a = k => (h ? ambil(h, k, KOM) || 0 : 0), bunga = l.A.reduce((t, x) => t + (+x.bunga || 0), 0);
    return h ? { e1: a('4800'), e2: a('5314') + a('5058'), e3: ambil(r || {}, '12', RP) || 0, e4: bunga || a('5316') } : null;
  }
  function cekLU(l, { l1, L2, L10 } = {}) {
    const b = l.B || {}, h = hitungLU(l), X = [], u = v => 'Rp' + Math.round(v).toLocaleString('id-ID'), sama = (p, q) => { const f = t => teks(t).toLowerCase().replace(/[^a-z0-9]/g, ''); return f(p) === f(q); };
    if (l.A.length && !l.M.length && !h.bebas) X.push('Bagian II.B belum diisi, jadi perbandingan utang dan modalnya belum bisa dihitung.');
    if (!h.bebas && l.A.length && l.M.length && h.M <= 0) X.push('Saldo rata-rata modalnya nol atau minus, jadi seluruh biaya pinjaman tidak dapat dibebankan.');
    if (!h.bebas && h.der > 4) X.push(`Perbandingan utang dan modalnya ${(Math.round(h.der * 100) / 100).toLocaleString('id-ID')} : 1, melebihi batas 4 : 1. Biaya pinjaman yang tidak dapat dibebankan ${u(h.bunga - h.hit)}.`);
    if (h.hit != null && h.boleh != null && Math.abs(h.hit - h.boleh) > Math.max(1000, h.bunga * 0.005)) X.push(`Biaya pinjaman yang dapat diperhitungkan di SPT ${u(h.boleh)}, sedangkan menurut batas 4 : 1 ${u(h.hit)}.`);
    const d = l1 && l1.LR && L1[l1.s], pos = d ? ambil(d.LR.hitung(l1.LR), '5316', POS) || 0 : null;
    if (pos != null && h.tidak != null && h.tidak - pos > 2) X.push(`Biaya pinjaman yang tidak dapat diperhitungkan ${u(h.tidak)}, tetapi koreksi positif beban bunga (akun 5316) di Lampiran 1 baru ${u(pos)}.`);
    l.A.filter(r => !+r.bunga).forEach(r => X.push(r.hb === 'Afiliasi' ? `Utang ke ${r.nama} tidak ada bunganya. Pinjaman tanpa bunga dari pihak afiliasi masuk ke modal (Bagian II.B), bukan utang.` : `Utang ke ${r.nama} belum ada biaya pinjamannya. Utang dagang yang tidak dibebani bunga tidak ikut dihitung.`));
    if (L10) l.A.filter(r => r.hb === 'Afiliasi' && +r.bunga && !L10.A.some(a => sama(a.nama, r.nama) && /bunga/i.test(a.jenis))).forEach(r => X.push(`Bunga ke ${r.nama} (afiliasi) tidak ada di Lampiran 10A.`));
    ((L2 || {}).B || []).filter(q => q.utang && q.ub && l.A.length && !l.A.some(a => sama(a.nama, q.nama))).forEach(q => X.push(`${q.nama} punya utang berbunga di Lampiran 2 Bagian B, tetapi tidak ada di Bagian II.A.`));
    if (b.ln === 1 && !l.C.length) X.push('Dijawab punya utang swasta luar negeri, tetapi Lampiran 11C kosong. Kalau tidak dilaporkan, biaya pinjamannya tidak dapat dibebankan.');
    if (l.C.length && b.ln !== 1) X.push('Lampiran 11C ada isinya, jadi pertanyaan utang swasta luar negeri di Lampiran 11B seharusnya Ya.');
    l.C.forEach(r => {
      if (l.A.length && (+r.bunga || +r.biaya) && !l.A.some(a => sama(a.nama, r.nama))) X.push(`${r.nama} ada di Lampiran 11C, tetapi tidak ada di Bagian II.A.`);
      if (/^(idr|rupiah)$/i.test(r.mata) && Math.abs(r.awal + r.tambah - r.kurang - r.akhir) > 2) X.push(`${r.nama}: pokok utang akhir tahun tidak sama dengan awal + penambahan - pengurangan.`);
      if (r.mulai && r.tempo && r.tempo < r.mulai) X.push(`${r.nama}: tanggal jatuh temponya sebelum tanggal mulai.`);
    });
    return X;
  }
  /* Lampiran 5: {A: tempat usaha, T: peredaran bruto per tempat usaha, P: PPh final yang dibayar per bulan, B: {lalu, pb}}.
     Selisih = terutang - disetor sendiri - dipotong pihak lain. Minus berarti kelebihan, masuk ke Induk angka 21j */
  const FINAL5 = 0.005, BATAS5 = 4.8e9;
  function hitung5(l) {
    const b = l.B || {}, bulan = NAMA_BULAN.map((nama, i) => {
      const P = l.P.filter(r => r.bl === nama), bruto = total(l.T, `s${i + 1}`), terutang = Math.round(bruto * FINAL5), setor = total(P, 'setor'), potong = total(P, 'potong');
      return { nama, bruto, terutang, setor, potong, selisih: terutang - setor - potong };
    }), j = Object.fromEntries(['bruto', 'terutang', 'setor', 'potong', 'selisih'].map(k => [k, total(bulan, k)]));
    const lalu = b.lalu == null || b.lalu === '' ? null : +b.lalu, karena = lalu == null ? null : j.selisih - lalu;
    return { bulan, ...j, lalu, karena, lebih: Math.max(0, -(karena ?? j.selisih)), tku: l.T.map(r => ({ nama: r.nama, jumlah: NAMA_BULAN.reduce((t, _, i) => t + (+r[`s${i + 1}`] || 0), 0) })) };
  }
  function cek5(l, r) {
    const X = [], h = hitung5(l), u = v => 'Rp' + Math.round(v).toLocaleString('id-ID'), rapi = t => teks(t).toLowerCase().replace(/[^a-z0-9]/g, ''), punya = (L, n) => L.some(q => rapi(q.nama) === rapi(n));
    const kurang = h.bulan.filter(b => b.selisih > 1000);
    if (kurang.length) X.push(`PPh final kurang dibayar ${u(total(kurang, 'selisih'))}: ${kurang.map(b => `${b.nama} ${u(b.selisih)}`).join(', ')}.`);
    const lebih = h.bulan.filter(b => b.selisih < -1000);
    if (lebih.length) X.push(`PPh final lebih dibayar ${u(-total(lebih, 'selisih'))}: ${lebih.map(b => `${b.nama} ${u(-b.selisih)}`).join(', ')}. Periksa apakah masa pajaknya tertukar.`);
    if (h.bruto > BATAS5) X.push(`Peredaran bruto setahun ${u(h.bruto)}, melebihi Rp4,8 miliar. Mulai tahun berikutnya perusahaan memakai tarif umum.`);
    if (l.A.length) l.T.filter(q => !punya(l.A, q.nama)).forEach(q => X.push(`${q.nama} ada di Bagian B, tetapi tidak ada di Bagian A.`));
    if (l.T.length) l.A.filter(q => !punya(l.T, q.nama)).forEach(q => X.push(`${q.nama} ada di Bagian A, tetapi belum ada peredaran brutonya di Bagian B.`));
    l.T.filter((q, i) => l.T.findIndex(z => rapi(z.nama) === rapi(q.nama)) !== i).forEach(q => X.push(`${q.nama} tertulis dua kali di Bagian B.`));
    const c = r ? ambil(r, 'C1a', YT) : null, ada = l.T.length > 0;
    if (c === 0 && ada) X.push('Induk C angka 1a dijawab Tidak, padahal Lampiran 5 ada isinya.');
    if (c === 1 && !ada) X.push('Induk C angka 1a dijawab Ya, tetapi peredaran bruto di Lampiran 5 masih kosong.');
    return X;
  }
  /* Lampiran 13: {A: 13A, P: perjanjian 13B, R: litbang 13B, C: 13C, B: {a..e: biaya vokasi, lalu: litbang yang sudah dipakai, d4}} */
  const VOKASI = [['a', 'Fasilitas fisik khusus: workshop atau tempat pelatihan'], ['b', 'Instruktur atau pengajar'], ['c', 'Barang dan/atau bahan'], ['d', 'Honorarium atau pembayaran sejenis untuk peserta'], ['e', 'Sertifikasi, listrik, air, dan bahan bakar']];
  const neto13 = r => (+r.persen && (!r.ke || (r.ke >= 1 && r.ke <= 6)) ? Math.round(r.real * r.persen / 600) : 0);
  /* kolom hasil hitungan yang dikosongkan diisi menurut rumus di petunjuk PER-11 */
  function lengkapi(f, r) {
    if (f === 'L13A') return { ...r, setuju: r.setuju || (+r.ekui || 0) + (+r.rupiah || 0), jumlah: r.jumlah || neto13(r) };
    if (f === 'L13R') return { ...r, tambahan: r.tambahan || Math.round(r.biaya * r.persen / 100) };
    if (f === 'L13C') { const pph = r.pph || Math.round(ribuan(r.pkp) * 0.22); return { ...r, pph, fasil: r.fasil || Math.round(pph * r.persen / 100) }; }
    return r;
  }
  /* 40% x penghasilan kena pajak diambil dari Induk angka 9 selama d4 tidak diisi sendiri */
  function hitung13(l, r) {
    const b = l.B || {}, p = ambil(r || {}, '9', RP), kosong = b.d4 == null || b.d4 === '', d1 = total(l.R, 'tambahan'), d2 = +b.lalu || 0, d3 = Math.max(0, d1 - d2), d4 = kosong ? (p == null ? null : Math.round(Math.max(0, p) * 0.4)) : +b.d4, d5 = d4 == null ? null : Math.min(d3, d4);
    return { neto: total(l.A, 'jumlah'), vokasi: VOKASI.reduce((t, [k]) => t + (+b[k] || 0), 0), d1, d2, d3, d4, d5, d6: d5 == null ? null : d3 - d5, pph: total(l.C, 'fasil') };
  }
  function cek13(l, r, tahun) {
    const X = [], b = l.B || {}, h = hitung13(l, r), u = v => 'Rp' + Math.round(v || 0).toLocaleString('id-ID'), ya = k => ambil(r || {}, k, YT), beda = (p, q, n = 1000) => Math.abs((+p || 0) - (+q || 0)) > n;
    l.A.forEach(q => {
      const n = `Lampiran 13A nomor ${q.no1}`, thn = +String(q.mulai || '').slice(0, 4), ke = thn && tahun ? tahun - thn + 1 : 0;
      if (+q.jumlah && (q.ke < 1 || q.ke > 6)) X.push(`${n}: pengurangan penghasilan neto hanya untuk tahun ke-1 sampai ke-6.`);
      else if (+q.persen && beda(q.jumlah, neto13(q))) X.push(`${n}: pengurangannya ${u(q.jumlah)}, sedangkan menurut rumus (persentase x realisasi : 6) ${u(neto13(q))}.`);
      if (ke > 0 && +q.ke && +q.ke !== ke) X.push(`${n}: tertulis tahun ke-${q.ke}, padahal menurut tanggal mulai produksi tahun ke-${ke}.`);
      if (ke < 0 || (thn && tahun && ke === 0)) X.push(`${n}: tanggal mulai produksinya sesudah tahun pajak ${tahun}.`);
      if (+q.jumlah && !/penghasilan neto/i.test(q.fas)) X.push(`${n}: ada pengurangan penghasilan neto, tetapi fasilitas itu tidak dipilih.`);
      if ((+q.ekui || +q.rupiah) && beda(q.setuju, (+q.ekui || 0) + (+q.rupiah || 0), 2)) X.push(`${n}: jumlah modal disetujui tidak sama dengan ekuivalen + rupiah.`);
    });
    if (h.vokasi && !l.P.length) X.push('Biaya vokasi di Lampiran 13B Bagian B terisi, tetapi perjanjian kerja samanya di Bagian A kosong.');
    if (l.P.length && !h.vokasi) X.push('Perjanjian kerja sama di Lampiran 13B Bagian A terisi, tetapi biayanya di Bagian B kosong.');
    l.R.forEach(q => {
      const n = `Lampiran 13B proposal ${q.no1}`;
      if (beda(q.tambahan, q.biaya * q.persen / 100)) X.push(`${n}: tambahan pengurangannya ${u(q.tambahan)}, sedangkan biaya x persentase ${u(q.biaya * q.persen / 100)}.`);
      if (![25, 50, 75, 100, 125, 150, 175, 200].includes(+q.persen)) X.push(`${n}: persentasenya ${(+q.persen || 0).toLocaleString('id-ID')}%, tidak ada di daftar PER-11 (25% sampai 200%, kelipatan 25%).`);
      if (q.dari && q.sampai && (q.sampai < q.dari || q.sampai - q.dari > 4)) X.push(`${n}: jangka waktu biayanya ${q.dari} sampai ${q.sampai}, seharusnya paling lama 5 tahun.`);
    });
    if (h.d2 > h.d1) X.push('Litbang yang sudah dimanfaatkan tahun sebelumnya lebih besar dari jumlah tambahan pengurangannya.');
    const t = tarif(r || {}) ?? 0.22;
    l.C.forEach(q => {
      const n = `Lampiran 13C nomor ${q.no1}`;
      if (+q.lama && +q.ke > +q.lama) X.push(`${n}: dimanfaatkan tahun ke-${q.ke}, melebihi jangka waktu ${q.lama} tahun.`);
      if (+q.pkp && beda(q.pph, ribuan(q.pkp) * t)) X.push(`${n}: PPh terutangnya ${u(q.pph)}, sedangkan penghasilan kena pajak x ${(t * 100).toLocaleString('id-ID')}% = ${u(ribuan(q.pkp) * t)}.`);
      if (beda(q.fasil, q.pph * q.persen / 100)) X.push(`${n}: pengurangan PPh-nya ${u(q.fasil)}, sedangkan PPh terutang x persentase ${u(q.pph * q.persen / 100)}.`);
    });
    const p = ambil(r || {}, '9', RP), w = ambil(r || {}, '12', RP);
    if (l.C.length && p != null && total(l.C, 'pkp') - p > 1000) X.push('Penghasilan kena pajak di Lampiran 13C lebih besar dari Induk angka 9.');
    if (l.C.length && w != null && h.pph - w > 222) X.push('Pengurangan PPh di Lampiran 13C lebih besar dari PPh terutang di Induk angka 12.');
    const lainnya = l.A.some(q => /dipercepat|kompensasi|dividen/i.test(q.fas));
    [['5', h.neto, '13A'], ['6', h.vokasi, '13B Bagian A dan B'], ['10', l.R.length, '13B Bagian C dan D'], ['16', h.pph, '13C'], ['21g', lainnya, '13A']].forEach(([k, isi, n]) => {
      if (ya(k) === 1 && !isi) X.push(`Induk angka ${k} dijawab Ya, tetapi Lampiran ${n} ${k === '21g' ? 'belum memuat fasilitas selain pengurangan penghasilan neto' : 'masih kosong'}.`);
      if (ya(k) === 0 && isi) X.push(`Induk angka ${k} dijawab Tidak, padahal Lampiran ${n} ada isinya.`);
    });
    return X;
  }
  /* Lampiran 14: {rows, B: {sos}}. Satu tahun boleh beberapa baris, satu baris untuk tiap bentuk penanaman.
     Sisa lebih tahun Y dipakai paling lambat akhir Y+4. Yang tersisa menjadi penghasilan di SPT tahun Y+4
     (PMK 68/PMK.03/2020 Pasal 7, PMK 18/PMK.03/2021 Pasal 51 dan Lampiran XIII) */
  const pakai14 = r => ['t1', 't2', 't3', 't4'].reduce((t, k) => t + (+r[k] || 0), 0);
  function hitung14(l, tahun) {
    const Y = [...new Set(l.rows.map(r => r.tahun))].sort((a, b) => a - b).map(t => {
      const R = l.rows.filter(r => r.tahun === t), sedia = total(R, 'sedia'), pakai = R.reduce((s, r) => s + pakai14(r), 0), sisa = sedia - pakai;
      return { tahun: t, batas: t + 4, sedia, pakai, sisa, lewat: total(R, 'lewat') || (tahun >= t + 4 ? Math.max(0, sisa) : 0), R };
    }), j = Object.fromEntries(['sedia', 'pakai', 'sisa', 'lewat'].map(k => [k, total(Y, k)]));
    return { Y, ...j, dapat: j.sisa - j.lewat };
  }
  /* baris untuk ditampilkan: angka lewat 4 tahun hasil hitungan ditaruh di baris terakhir tahun itu */
  function baris14(l, tahun) {
    const Y = hitung14(l, tahun).Y;
    return l.rows.map(r => { const y = Y.find(q => q.tahun === r.tahun); return { ...r, lewat: total(y.R, 'lewat') ? +r.lewat || 0 : y.R[y.R.length - 1] === r ? y.lewat : 0 }; });
  }
  function cek14(l, r, tahun, l1) {
    const X = [], h = hitung14(l, tahun), u = v => 'Rp' + Math.round(v).toLocaleString('id-ID'), ya = ambil(r || {}, '21h', YT);
    h.Y.forEach(y => {
      const n = `Sisa lebih ${y.tahun}`;
      if (y.tahun > tahun) X.push(`${n}: tahunnya sesudah tahun pajak ${tahun}.`);
      if (y.sisa < -2) X.push(`${n}: yang dipakai ${u(y.pakai)}, lebih besar dari yang disediakan ${u(y.sedia)}.`);
      [1, 2, 3, 4].filter(k => y.tahun <= tahun && y.tahun + k > tahun && total(y.R, 't' + k)).forEach(k => X.push(`${n}: kolom tahun ke-${k} terisi, padahal tahun ${y.tahun + k} belum berjalan di SPT ini.`));
      if (y.R.some(q => pakai14(q) && !q.bentuk)) X.push(`${n}: bentuk penanamannya belum diisi.`);
      if (y.lewat && tahun > y.batas) X.push(`${n}: ${u(y.lewat)} seharusnya sudah diakui sebagai penghasilan di SPT tahun ${y.batas}.`);
      else if (y.lewat) X.push(`${n}: ${u(y.lewat)} tidak ditanamkan sampai batas 4 tahun, jadi harus dilaporkan sebagai penghasilan di SPT tahun ${y.batas} lewat koreksi fiskal positif.`);
      else if (y.sisa > 0 && y.batas === tahun + 1) X.push(`${n}: sisa ${u(y.sisa)} harus ditanamkan paling lambat akhir ${y.batas}.`);
      /* lembaga sosial dan keagamaan: sarana prasarana paling sedikit 25%. Baris yang bentuknya campur tidak bisa dipisah */
      const abadi = y.R.filter(q => pakai14(q) && /abadi/i.test(q.bentuk)), sarana = y.pakai - abadi.reduce((t, q) => t + pakai14(q), 0);
      if ((l.B || {}).sos === 1 && abadi.length && abadi.every(q => q.bentuk === 'Dana abadi') && y.sedia * 0.25 - sarana > 2 && (tahun >= y.batas || y.sisa <= 2)) X.push(`${n}: untuk sarana prasarana baru ${u(sarana)}, kurang dari syarat 25% (${u(y.sedia * 0.25)}).`);
    });
    const d = l1 && l1.LR && L1[l1.s], pos = d ? ambil(d.LR.hitung(l1.LR), '4800', POS) || 0 : null, kini = total(h.Y.filter(y => y.batas === tahun), 'lewat');
    if (pos != null && kini - pos > 2) X.push(`Sisa lebih yang lewat 4 tahun ${u(kini)}, tetapi jumlah koreksi positif di Lampiran 1 baru ${u(pos)}.`);
    if (ya === 1 && !l.rows.length) X.push('Induk angka 21h dijawab Ya, tetapi Lampiran 14 masih kosong.');
    if (ya === 0 && l.rows.length) X.push('Induk angka 21h dijawab Tidak, padahal Lampiran 14 ada isinya.');
    return X;
  }
  const jumlah4 = l => ({ dpp: total(l.A, 'dpp'), pph: total(l.A, 'pph'), bruto: total(l.B, 'bruto') });
  /* baris yang PPh-nya tidak sama dengan dasar pengenaan x tarif */
  const cekFinal = l => l.A.filter(r => r.tarif && Math.abs(r.dpp * r.tarif / 100 - r.pph) > 1000);
  /* Lampiran 11A: {I, II, III, A4, V, B: {alamat, no1, tgl1, no2, tgl2, a..f}} */
  const DAERAH = [['a', 'tempat tinggal, termasuk perumahan untuk pegawai dan keluarganya'], ['b', 'pelayanan kesehatan'], ['c', 'pendidikan bagi pegawai dan keluarganya'], ['d', 'peribadatan'], ['e', 'pengangkutan bagi pegawai dan keluarganya'], ['f', 'olahraga bagi pegawai dan keluarganya, tidak termasuk golf, power boating, pacuan kuda, dan terbang layang']];
  const jumlahDaerah = b => DAERAH.reduce((s, [k]) => s + (+(b || {})[k] || 0), 0);
  /* biaya promosi dan entertainment yang dibebankan secara fiskal harus punya daftar nominatif */
  function cekNominatif(l, l1) {
    const d = l1 && l1.LR && L1[l1.s]; if (!d) return {};
    const h = d.LR.hitung(l1.LR), out = {};
    [['I', '5320', 'Biaya promosi'], ['II', '5321', 'Biaya entertainment']].forEach(([f, a, n]) => { const v = ambil(h, a, FIS), t = total((l || {})[f], 'nilai'); if (v != null && v - t > 2) out[f] = { nama: n, akun: a, biaya: v, daftar: t }; });
    return out;
  }

  /* Induk dibandingkan dengan lampirannya. l1: {s, LR, NR}, lain: {L2, L3, L4, L5, L6, L7, L8, L9, L10, L11, L13, LU} */
  function cocokkan(r, l1, lain) {
    const d = l1 && L1[l1.s], h = d && l1.LR ? d.LR.hitung(l1.LR) : null, n = d && l1.NR ? d.NR.hitung(l1.NR) : null, ada = h && ambil(h, '4800', FIS) != null, lap = c => (ada ? ambil(h, '4800', c) || 0 : null);
    const st = (a, b) => (a == null && b == null ? 'kosong' : a == null ? 'induk' : b == null ? 'lampiran' : Math.abs(a - b) <= 2 ? (a || b ? 'cocok' : 'nihil') : 'beda');
    const X = [['Penghasilan neto fiskal', 'Induk angka 4', ambil(r, '4', RP), 'Lampiran 1, akun 4800 nilai fiskal', lap(FIS)], ['Penghasilan yang dikenakan PPh final', 'Induk C angka 2', ambil(r, 'C2', RP), 'Lampiran 1, akun 4800 kolom final', lap(FINAL)], ['Penghasilan bukan objek pajak', 'Induk C angka 3', ambil(r, 'C3', RP), 'Lampiran 1, akun 4800 kolom bukan objek', lap(BUKAN)], ['Neraca seimbang', 'Jumlah aset (1700)', n ? ambil(n, '1700', 0) : null, 'Jumlah liabilitas dan ekuitas (3300)', n ? ambil(n, '3300', 0) : null]];
    if (lain) {
      const k3 = lain.L3 ? jumlah3(lain.L3).kredit : null, j = lain.L9 ? jumlah9(lain.L9) : null, dep = c => { const A = ['5314', '5058'].map(a => (h ? ambil(h, a, c) : null)); return jumlah(A); };
      X.push(['Kredit pajak', 'Induk angka 13', ambil(r, '13', RP), 'Lampiran 3, jumlah kredit pajak', k3, 'Lampiran 3 belum diisi']);
      X.push(['Penyusutan dan amortisasi fiskal', 'Lampiran 1, akun 5314 dan 5058 nilai fiskal', dep(FIS), 'Lampiran 9, huruf a + d', j ? j.a + j.d : null, 'Lampiran 9 belum diisi', 'Lampiran 1 belum diisi']);
      X.push(['Penyusutan dan amortisasi komersial', 'Lampiran 1, akun 5314 dan 5058 komersial', dep(KOM), 'Lampiran 9, huruf b + e', j ? jumlah([j.b, j.e]) : null, 'Jumlah komersial di Lampiran 9 belum diisi', 'Lampiran 1 belum diisi']);
    }
    const tutup = {};
    if (lain) {
      const L7 = lain.L7, L8 = lain.L8, r8 = ambil(r, '8', RP), u = hitung8(L8);
      const L2 = lain.L2, j2 = L2 ? jumlah2(L2) : null, akun = (...A) => (n ? A.reduce((s, a) => s + (ambil(n, a, 0) || 0), 0) : null);
      [['Modal disetor', ['3102'], 'A', 'modal', 'jumlah modal disetor'], ['Penyertaan modal ke afiliasi', ['1551'], 'B', 'sertaan', 'jumlah penyertaan modal'], ['Utang ke pihak afiliasi', ['2103', '2304'], 'B', 'utang', 'jumlah utang'], ['Piutang ke pihak afiliasi', ['1123', '1125'], 'B', 'piutang', 'jumlah piutang']].forEach(([m, A, b, k, t]) => {
        const v = akun(...A), y = j2 && L2[b].length ? j2[k] : null; if (v || y) X.push([m, `Lampiran 1 neraca, akun ${A.join(' dan ')}`, v, `Lampiran 2 Bagian ${b}, ${t}`, y, `Lampiran 2 Bagian ${b} belum diisi`, 'Neraca Lampiran 1 belum diisi']);
      });
      const LU = lain.LU; if (LU && LU.A.length) X.push(['Biaya pinjaman', 'Lampiran 1, akun 5316 komersial', h ? ambil(h, '5316', KOM) || 0 : null, 'Lampiran 11B Bagian III, jumlah biaya pinjaman', hitungLU(LU).bunga, '', 'Lampiran 1 belum diisi']);
      if (LU && LU.M.length && hitungLU(LU).n === 12) X.push(['Modal akhir tahun', 'Lampiran 1 neraca, jumlah ekuitas (3299)', akun('3299'), 'Lampiran 11B Bagian II.B, bulan ke-12 tanpa pinjaman tanpa bunga', LU.M.filter(q => !/tanpa bunga/i.test(q.jenis)).reduce((t, q) => t + (+q.s12 || 0), 0), '', 'Neraca Lampiran 1 belum diisi']);
      const h5 = lain.L5 && lain.L5.T.length ? hitung5(lain.L5) : null, r21 = ambil(r, '21j', RP);
      if (h5 && ambil(r, 'C1b', YT) === 1) X.push(['Peredaran bruto', 'Lampiran 1, semua penghasilan sesudah retur', brutoL1(l1), 'Lampiran 5 Bagian B, jumlah peredaran bruto', h5.bruto, '', 'Lampiran 1 belum diisi']);
      if (r21 || h5 && h5.lebih > 2) X.push(['Kelebihan PPh final', 'Induk angka 21j', r21, 'Lampiran 5 Bagian B, selisih lebih', h5 ? h5.lebih : null, 'Lampiran 5 belum diisi']);
      const h13 = lain.L13 ? hitung13(lain.L13, r) : null;
      [['5', 'neto', 'Fasilitas penanaman modal', '13A, jumlah pengurangan penghasilan neto'], ['6', 'vokasi', 'Fasilitas vokasi', '13B Bagian B, angka 2'], ['10', 'd5', 'Fasilitas litbang', '13B Bagian D, angka 5'], ['16', 'pph', 'Pengurangan PPh badan', '13C, jumlah pengurangan PPh']].forEach(([k, q, n, b]) => { const v = ambil(r, k, RP), y = h13 ? h13[q] : null; if (v || y) X.push([n, `Induk angka ${k}`, v, `Lampiran ${b}`, y, `Lampiran ${b.slice(0, 3)} belum diisi`]); });
      const L4 = lain.L4, L6 = lain.L6, j4 = L4 ? jumlah4(L4) : null, r20 = ambil(r, '20', RP);
      [['C2', 'dpp', 'final', 'C angka 2', 'A, jumlah dasar pengenaan pajak'], ['C3', 'bruto', 'bukan objek', 'C angka 3', 'B, jumlah penghasilan bruto']].forEach(([k, q, n, a, b]) => { const v = ambil(r, k, RP); if (v || j4) X.push([`Rincian penghasilan ${n}`, `Induk ${a}`, v, `Lampiran 4 Bagian ${b}`, j4 ? j4[q] : null, 'Lampiran 4 belum diisi']); });
      if (L6 || r20) X.push(['Angsuran PPh Pasal 25', 'Induk angka 20', r20, 'Lampiran 6, angka 7', L6 ? hitung6(L6, r, lain).angsuran : null, 'Lampiran 6 belum diisi']);
      if (L6 && L6.rugi != null && L7) X.push(['Kompensasi tahun berjalan', 'Lampiran 6, angka 2', L6.rugi, 'Lampiran 7, jumlah kolom (9)', jumlah7(L7).kb]);
      if (L7 || r8 != null) X.push(['Kompensasi kerugian', 'Induk angka 8', r8, 'Lampiran 7, jumlah kolom (8)', L7 ? jumlah7(L7).k0 : null, 'Lampiran 7 belum diisi']);
      if (L8 || ambil(r, '11', YT) === 3) {
        X.push(['PPh terutang Pasal 31E', 'Induk angka 12', ambil(r, '12', RP), 'Lampiran 8, angka 4', u ? u.jml : null, 'Lampiran 8 belum diisi']); tutup[X.length - 1] = 222;
        if (L8) { X.push(['Penghasilan kena pajak', 'Induk angka 9 - 10, dibulatkan ke ribuan', pkpInduk(r), 'Lampiran 8, angka 2a + 2b', L8.pkp, 'Lampiran 8 belum diisi']); tutup[X.length - 1] = 1000;
          X.push(['Peredaran bruto', 'Lampiran 1, semua penghasilan sesudah retur', brutoL1(l1), 'Lampiran 8, angka 1', L8.bruto, 'Lampiran 8 belum diisi', 'Lampiran 1 belum diisi']); }
      }
    }
    /* lampiran memang tidak dibuat bila angka di Induk nol */
    return X.map((q, i) => { const o = susun(q); if (i >= 4 && o.induk === 0 && o.lampiran == null) o.st = 'nihil'; if (tutup[i] && o.st === 'beda' && Math.abs(o.induk - o.lampiran) <= tutup[i]) o.st = 'cocok'; return o; });
    function susun([nama, a, x, b, y, tb = 'Lampiran 1 belum diisi', ta = 'Baris Induk belum diisi']) { return { nama, a, induk: x, b, lampiran: y, n: y == null ? 0 : 1, st: st(x, y), belum: x == null ? ta : tb }; }
  }
  function dariLampiran(l1, lain) {
    const L3 = (lain || {}).L3, L9 = (lain || {}).L9, h = l1 && l1.LR && L1[l1.s] ? L1[l1.s].LR.hitung(l1.LR)['4800'] : null, r = {};
    if (L3) { const k = jumlah3(L3).kredit; r['13'] = [k ? 1 : 0, k]; }
    if ((lain || {}).L7) { const k = jumlah7(lain.L7).k0; r['8'] = [k ? 1 : 0, k]; }
    if ((lain || {}).L5 && lain.L5.T.length) { r.C1a = [1, null]; r['21j'] = [null, hitung5(lain.L5).lebih]; }
    if ((lain || {}).L13) {
      const l = lain.L13, k = hitung13(l, null);
      if (l.A.length) { r['5'] = [k.neto ? 1 : 0, k.neto]; r['21g'] = [l.A.some(q => /dipercepat|kompensasi|dividen/i.test(q.fas)) ? 1 : 0, null]; }
      if (k.vokasi) r['6'] = [1, k.vokasi];
      if (l.C.length) r['16'] = [k.pph ? 1 : 0, k.pph];
    }
    if ((lain || {}).L14 && lain.L14.rows.length) r['21h'] = [1, null];
    if (L9 && L9.rows.length) r['21e'] = [1, null];
    if ((lain || {}).L10) { const l = lain.L10; if (l.A.length || l.C.length) r['21a'] = [1, null]; if (ada10D(l.B)) r['21b'] = [1, null]; }
    if ((lain || {}).L2) { const j = jumlah2(lain.L2); if (j.sertaan) r['21c'] = [1, null]; if (j.utang || j.piutang) r['21d'] = [1, null]; }
    const L4 = (lain || {}).L4, L11 = (lain || {}).L11, j4 = L4 ? jumlah4(L4) : null;
    if (L11 && [L11.I, L11.II, L11.III].some(x => x && x.length)) r['21f'] = [1, null];
    if (j4) { r.C2 = [j4.dpp ? 1 : 0, j4.dpp]; r.C3 = [j4.bruto ? 1 : 0, j4.bruto]; }
    if (!h || h[FIS] == null) return { rinci: r };
    r.B1 = [SEKTOR.findIndex(s => s[0] === l1.s) + 1, null]; r['4'] = [null, h[FIS]];
    [['C2', FINAL], ['C3', BUKAN]].forEach(([k, c]) => { if (!j4) r[k] = [h[c] ? 1 : 0, h[c] || 0]; });
    return { rinci: r };
  }
  /* Lampiran 1 dari Excel: dikenali dari kode akunnya, jumlah tidak dipakai karena dihitung sendiri */
  function dariTabel(s, j, tabel) {
    const F = L1[s][j], A = root.BacaSpt.angka, laba = j === 'LR';
    const POLA = laba ? [[KODE, /kode penyesuaian/], [OBJ, /tidak final/], [BUKAN, /tidak termasuk/], [FINAL, /final/], [POS, /positif/], [NEG, /negatif/], [FIS, /nilai fiskal/], [KOM, /komersial|^nilai/]] : [[0, /^nilai|^jumlah|^saldo/]];
    let kol = null, awal = -1, ka = -1;
    for (let r = 0; r < Math.min(tabel.length, 20) && !kol; r++) {
      const h = (tabel[r] || []).map(c => teks(c).toLowerCase()), o = {};
      ka = h.findIndex(c => /kode akun|^kode$|no\.? ?akun/.test(c)); if (ka < 0) continue;
      POLA.forEach(([k, re]) => { const i = h.findIndex((c, n) => n !== ka && c && re.test(c) && !Object.values(o).includes(n)); if (i >= 0) o[k] = i; });
      if (o[0] != null) { kol = o; awal = r; }
    }
    if (!kol) throw new Error('Judul kolomnya tidak dikenali. Pakai Unduh format sebagai contoh.');
    const isi = {}, salah = [];
    tabel.slice(awal + 1).forEach((r, i) => {
      const a = teks((r || [])[ka]); if (!/^\d{4}$/.test(a)) return;
      const baris = `baris ${awal + i + 2} (akun ${a}`, v = Object.entries(kol).filter(([c]) => ![OBJ, FIS].includes(+c) || !laba).map(([c, n]) => { const x = r[n]; if (laba && +c === KODE) return [KODE, teks(x) || null]; const t = teks(x); return [+c, typeof x === 'number' ? x : t === '' || t === '-' ? null : A(t) ?? NaN]; });
      if (v.some(x => Number.isNaN(x[1]))) { salah.push(`${baris}, angka)`); return; }
      if (!F.semua.includes(a)) { if (v.some(x => x[1])) salah.push(`${baris} tidak ada di Lampiran 1${s})`); return; }
      if (!F.akun.includes(a) || v.every(x => x[1] == null)) return;
      if (isi[a]) { salah.push(`${baris} dobel)`); return; }
      isi[a] = F.kolom.map((_, c) => (v.find(x => x[0] === c) || [])[1] ?? null);
    });
    return { rows: Object.keys(isi).length ? Object.entries(isi) : [], isi, salah };
  }
  root.SptBadan = Object.freeze({ kolom: ['Jawaban', 'Jumlah'], jenis: ['yt', 'rp'], PILIHAN, SEKTOR, bagian: INDUK, LAMPIRAN: {}, KET: {}, L1, hitung, nilai, rumus, tol, cocokkan, dariLampiran, dariTabel, DAFTAR, KEL, METODE, METODEF, HARTA, daftarDari, kurangIsi, kodeHarta, bulanTahun, metode, jumlah3, jumlah9, susutWajar, jumlah7, cekRugi, hitung8, pkpInduk, brutoL1, hitung6, jumlah2, cekPemilik, BAKU, baku, GANDA, NYATA, IKHTISAR, ada10D, cek10, BULAN12, hitungLU, jumlahLU, isiEbitda, cekLU, NAMA_BULAN, hitung5, cek5, VOKASI, lengkapi, hitung13, cek13, hitung14, baris14, cek14, jumlah4, cekFinal, DAERAH, jumlahDaerah, cekNominatif });
})(typeof window !== 'undefined' ? window : globalThis);
