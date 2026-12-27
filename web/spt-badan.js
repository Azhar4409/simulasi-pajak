/* Susunan SPT Tahunan PPh Badan menurut lampiran PER-11/PJ/2025: Induk dan Lampiran 1A sampai 1D (Umum, Manufaktur, Dagang, Jasa). Angka, kolom, dan nama akunnya sama di PER-12/PJ/2026.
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

  /* Induk dibandingkan dengan Lampiran 1. l1: {s, LR, NR} */
  function cocokkan(r, l1) {
    const d = l1 && L1[l1.s], h = d && l1.LR ? d.LR.hitung(l1.LR) : null, n = d && l1.NR ? d.NR.hitung(l1.NR) : null, ada = h && ambil(h, '4800', FIS) != null, lap = c => (ada ? ambil(h, '4800', c) || 0 : null);
    const st = (a, b) => (a == null && b == null ? 'kosong' : a == null ? 'induk' : b == null ? 'lampiran' : Math.abs(a - b) <= 2 ? (a || b ? 'cocok' : 'nihil') : 'beda');
    const X = [['Penghasilan neto fiskal', 'Induk angka 4', ambil(r, '4', RP), 'Lampiran 1, akun 4800 nilai fiskal', lap(FIS)], ['Penghasilan yang dikenakan PPh final', 'Induk C angka 2', ambil(r, 'C2', RP), 'Lampiran 1, akun 4800 kolom final', lap(FINAL)], ['Penghasilan bukan objek pajak', 'Induk C angka 3', ambil(r, 'C3', RP), 'Lampiran 1, akun 4800 kolom bukan objek', lap(BUKAN)], ['Neraca seimbang', 'Jumlah aset (1700)', n ? ambil(n, '1700', 0) : null, 'Jumlah liabilitas dan ekuitas (3300)', n ? ambil(n, '3300', 0) : null]];
    return X.map(([nama, a, x, b, y]) => ({ nama, a, induk: x, b, lampiran: y, n: y == null ? 0 : 1, st: st(x, y) }));
  }
  function dariLampiran(l1) {
    const h = l1 && l1.LR && L1[l1.s] ? L1[l1.s].LR.hitung(l1.LR)['4800'] : null, r = {};
    if (!h || h[FIS] == null) return { rinci: r };
    r.B1 = [SEKTOR.findIndex(s => s[0] === l1.s) + 1, null]; r['4'] = [null, h[FIS]];
    [['C2', FINAL], ['C3', BUKAN]].forEach(([k, c]) => { r[k] = [h[c] ? 1 : 0, h[c] || 0]; });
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
  root.SptBadan = Object.freeze({ kolom: ['Jawaban', 'Jumlah'], jenis: ['yt', 'rp'], PILIHAN, SEKTOR, bagian: INDUK, LAMPIRAN: {}, KET: {}, L1, hitung, nilai, rumus, tol, cocokkan, dariLampiran, dariTabel });
})(typeof window !== 'undefined' ? window : globalThis);
