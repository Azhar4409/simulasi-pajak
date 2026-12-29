/* Dibuat oleh tools/build-ui.mjs dari "Simulasi web akuntansi dan pajak (2) (1).html". Jangan diedit manual. */
'use strict';
function buatMesin() {
/* ====== MESIN SIMULASI: data di browser, hitung ulang tiap simpan ====== */
window.TAHUN=window.TAHUN||TahunBuku.tanggal({contoh:true});
let Y=TAHUN.Y,POS=TAHUN.POS;const POSD=+POS.slice(8),HARI=TAHUN.hari;
const BLN=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const BLNL=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const pad=n=>String(n).padStart(2,'0');
const D=(m,d,y=Y)=>{if(m>12){m-=12;y++}return `${y}-${pad(m)}-${pad(d)}`};
const lastDay=(m,y=Y)=>{if(m>12){m-=12;y++}return new Date(y,m,0).getDate()};
const R=Math.round;
const rp=n=>(n<0?'(':'')+Math.abs(R(n)).toLocaleString('id-ID')+(n<0?')':'');
const rps=n=>{const a=Math.abs(n),s=n<0?'−':'';if(a>=1e9)return s+(a/1e9).toLocaleString('id-ID',{maximumFractionDigits:2})+' M';if(a>=1e6)return s+(a/1e6).toLocaleString('id-ID',{maximumFractionDigits:1})+' jt';if(a>=1e3)return s+R(a/1e3).toLocaleString('id-ID')+' rb';return s+R(a)};
const pct=v=>(v*100).toLocaleString('id-ID',{maximumFractionDigits:1})+'%';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fd=d=>{if(!d)return '–';const [y,m,dd]=d.split('-');return +dd+' '+BLN[+m-1]+' '+y};
const fds=d=>{if(!d)return '–';const [y,m,dd]=d.split('-');return dd+'/'+m+'/'+y};
const addD=(d,n)=>{const x=new Date(d+'T00:00:00');x.setDate(x.getDate()+n);return x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate())};
const dDiff=(a,b)=>R((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5);
const mon=d=>+d.slice(5,7);

/* COA induk per jenis usaha (coa-dan-formulir-djp/COA_Induk_Per_Jenis_Usaha.xlsx). Kolom: kode, nama, berlaku (U umum, D dagang, M manufaktur, X dagang & manufaktur, J jasa), baris Lampiran 1 per jenis [U, M/X, D, J] */
const COA_INDUK=[["1101-01","Kas/Bank 01 (nama rekening diisi pengguna)","UDMXJ",["1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas"]],["1101-02","Kas/Bank 02 (nama rekening diisi pengguna)","UDMXJ",["1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas"]],["1101-03","Kas/Bank 03 (nama rekening diisi pengguna)","UDMXJ",["1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas"]],["1101-04","Kas/Bank 04 (nama rekening diisi pengguna)","UDMXJ",["1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas"]],["1101-05","Kas/Bank 05 (nama rekening diisi pengguna)","UDMXJ",["1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas"]],["1101-06","Kas/Bank 06 (nama rekening diisi pengguna)","UDMXJ",["1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas"]],["1101-07","Kas/Bank 07 (nama rekening diisi pengguna)","UDMXJ",["1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas"]],["1101-08","Kas/Bank 08 (nama rekening diisi pengguna)","UDMXJ",["1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas"]],["1101-09","Kas/Bank 09 (nama rekening diisi pengguna)","UDMXJ",["1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas"]],["1101-10","Kas/Bank 10 (nama rekening diisi pengguna)","UDMXJ",["1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas","1101 Kas dan Setara Kas"]],["1122-01","Piutang Usaha - Pelanggan","UDMXJ",["1122 Piutang Usaha Pihak Ketiga","1122 Piutang Usaha Pihak Ketiga","1122 Piutang Usaha Pihak Ketiga","1122 Piutang Usaha Pihak Ketiga"]],["1122-02","Piutang Usaha - Marketplace/EDC/Kartu Kredit","UDMXJ",["1122 Piutang Usaha Pihak Ketiga","1122 Piutang Usaha Pihak Ketiga","1122 Piutang Usaha Pihak Ketiga","1122 Piutang Usaha Pihak Ketiga"]],["1122-03","Piutang Giro/Wesel Tagih","UDMXJ",["1122 Piutang Usaha Pihak Ketiga","1122 Piutang Usaha Pihak Ketiga","1122 Piutang Usaha Pihak Ketiga","1122 Piutang Usaha Pihak Ketiga"]],["1123-01","Piutang Usaha Pihak Berelasi","UDMXJ",["1123 Piutang Usaha Pihak Berelasi","1123 Piutang Usaha Pihak Berelasi","1123 Piutang Usaha Pihak Berelasi","1123 Piutang Usaha Pihak Berelasi"]],["1124-01","Piutang Lain-lain","UDMXJ",["1124 Piutang Lain-lain Pihak Ketiga","1124 Piutang Lain-lain Pihak Ketiga","1124 Piutang Lain-lain Pihak Ketiga","1124 Piutang Lain-lain Pihak Ketiga"]],["1125-01","Piutang Lain-lain Pihak Berelasi","UDMXJ",["1125 Piutang Lain-lain Pihak Berelasi","1125 Piutang Lain-lain Pihak Berelasi","1125 Piutang Lain-lain Pihak Berelasi","1125 Piutang Lain-lain Pihak Berelasi"]],["1131-01","Cadangan Kerugian Penurunan Nilai Aset Keuangan","UDMXJ",["1131 Cadangan Kerugian Penurunan Nilai Aset Keuangan","1131 Cadangan Kerugian Penurunan Nilai Aset Keuangan","1131 Cadangan Kerugian Penurunan Nilai Aset Keuangan","1131 Cadangan Kerugian Penurunan Nilai Aset Keuangan"]],["1181-01","Aset Kontrak","UDMXJ",["1181 Aset Kontrak","1181 Aset Kontrak","1181 Aset Kontrak","1181 Aset Kontrak"]],["1200-01","Investasi","UDMXJ",["1200 Investasi","1200 Investasi","1200 Investasi","1200 Investasi"]],["1401-01","Persediaan Barang Dagangan","UDX",["1401 Persediaan *","1401 Persediaan","1401 Persediaan",""]],["1401-02","Persediaan Barang Dalam Perjalanan","UDX",["1401 Persediaan *","1401 Persediaan","1401 Persediaan",""]],["1401-03","Persediaan Barang Konsinyasi (dititipkan ke pihak lain)","UDX",["1401 Persediaan *","1401 Persediaan","1401 Persediaan",""]],["1401-04","Persediaan Bahan Kemasan","UDX",["1401 Persediaan *","1401 Persediaan","1401 Persediaan",""]],["1402-01","Persediaan Bahan Baku","MX",["","1402 Persediaan Bahan Baku","",""]],["1402-02","Persediaan Bahan Penolong/Pembantu","MX",["","1402 Persediaan Bahan Baku","",""]],["1402-03","Persediaan Bahan Kemasan","MX",["","1402 Persediaan Bahan Baku","",""]],["1402-04","Persediaan Bahan Dalam Perjalanan","MX",["","1402 Persediaan Bahan Baku","",""]],["1403-01","Persediaan Barang Dalam Proses","MX",["","1403 Persediaan Barang Dalam Proses","",""]],["1404-01","Persediaan Barang Jadi","MX",["","1404 Persediaan Barang Jadi","",""]],["1404-02","Persediaan Barang Jadi di Pihak Lain (Konsinyasi/Gudang Luar)","MX",["","1404 Persediaan Barang Jadi","",""]],["1421-01","Beban Dibayar di Muka","UDMXJ",["1421 Beban Dibayar di Muka","1421 Beban Dibayar di Muka","1421 Beban Dibayar di Muka","1421 Beban Dibayar di Muka"]],["1421-02","Sewa Gudang/Toko Dibayar di Muka","UDMXJ",["1421 Beban Dibayar di Muka","1421 Beban Dibayar di Muka","1421 Beban Dibayar di Muka","1421 Beban Dibayar di Muka"]],["1421-03","Asuransi Dibayar di Muka","UDMXJ",["1421 Beban Dibayar di Muka","1421 Beban Dibayar di Muka","1421 Beban Dibayar di Muka","1421 Beban Dibayar di Muka"]],["1422-01","Uang Muka Pembelian","UDMXJ",["1422 Uang Muka","1422 Uang Muka","1422 Uang Muka","1422 Uang Muka"]],["1422-02","Uang Muka Karyawan/Perjalanan Dinas","UDMXJ",["1422 Uang Muka","1422 Uang Muka","1422 Uang Muka","1422 Uang Muka"]],["1423-01","PPN Masukan","UDMXJ",["1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka"]],["1423-02","PPh Dipotong/Dipungut Pihak Lain","UDMXJ",["1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka"]],["1423-03","PPh Pasal 25","UDMXJ",["1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka"]],["1423-04","PPh Pasal 22 Dibayar di Muka (dipungut/impor)","UDMXJ",["1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka"]],["1423-05","PPh Pasal 23 Dipotong Pelanggan","UDMXJ",["1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka"]],["1423-06","PPN Lebih Bayar (dikompensasikan)","UDMXJ",["1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka","1423 Pajak Dibayar di Muka"]],["1499-01","Aset Lancar Lainnya","UDMXJ",["1499 Aset Lancar Lainnya","1499 Aset Lancar Lainnya","1499 Aset Lancar Lainnya","1499 Aset Lancar Lainnya"]],["1501-01","Piutang Jangka Panjang","UDMXJ",["1501 Piutang Jangka Panjang","1501 Piutang Jangka Panjang","1501 Piutang Jangka Panjang","1501 Piutang Jangka Panjang"]],["1521-01","Aset Tetap dan Inventaris","UDMXJ",["1521 Aset Tetap dan Inventaris","1521 Aset Tetap dan Inventaris","1521 Aset Tetap dan Inventaris","1521 Aset Tetap dan Inventaris"]],["1522-01","Akumulasi Penyusutan Aset Tetap dan Inventaris","UDMXJ",["1522 Akumulasi Penyusutan Aset Tetap dan Inventaris","1522 Akumulasi Penyusutan Aset Tetap dan Inventaris","1522 Akumulasi Penyusutan Aset Tetap dan Inventaris","1522 Akumulasi Penyusutan Aset Tetap dan Inventaris"]],["1523-01","Tanah","UDMXJ",["1523 Tanah dan Bangunan","1523 Tanah dan Bangunan","1523 Tanah dan Bangunan","1523 Tanah dan Bangunan"]],["1523-02","Bangunan","UDMXJ",["1523 Tanah dan Bangunan","1523 Tanah dan Bangunan","1523 Tanah dan Bangunan","1523 Tanah dan Bangunan"]],["1523-02-01","Bangunan - Bahan & Material","UDMXJ",["1523 Tanah dan Bangunan","1523 Tanah dan Bangunan","1523 Tanah dan Bangunan","1523 Tanah dan Bangunan"]],["1523-02-02","Bangunan - Jasa Konstruksi","UDMXJ",["1523 Tanah dan Bangunan","1523 Tanah dan Bangunan","1523 Tanah dan Bangunan","1523 Tanah dan Bangunan"]],["1524-01","Akumulasi Penyusutan Bangunan","UDMXJ",["1524 Akumulasi Penyusutan Tanah dan Bangunan","1524 Akumulasi Penyusutan Tanah dan Bangunan","1524 Akumulasi Penyusutan Tanah dan Bangunan","1524 Akumulasi Penyusutan Tanah dan Bangunan"]],["1529-01","Peralatan & Inventaris (Kelompok 1)","UDMXJ",["1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya"]],["1529-01-01","Peralatan & Inventaris - Harga Barang","UDMXJ",["1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya"]],["1529-01-02","Peralatan & Instalasi - Jasa Pemasangan","UDMXJ",["1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya"]],["1529-02","Kendaraan & Mebel Logam (Kelompok 2)","UDMXJ",["1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya"]],["1529-03","Mesin (Kelompok 3/4)","UDMXJ",["1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya"]],["1529-03-01","Mesin - Harga Perolehan Barang","UDMXJ",["1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya"]],["1529-03-02","Mesin - Jasa Instalasi/Pemasangan","UDMXJ",["1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya","1529 Aset Tetap Lainnya"]],["1530-01","Akumulasi Penyusutan Aset Tetap Lainnya","UDMXJ",["1530 Akumulasi Penyusutan Aset Tetap Lainnya","1530 Akumulasi Penyusutan Aset Tetap Lainnya","1530 Akumulasi Penyusutan Aset Tetap Lainnya","1530 Akumulasi Penyusutan Aset Tetap Lainnya"]],["1551-01","Investasi pada Asosiasi, Ventura Bersama, dan Anak Perusahaan","UDMXJ",["1551 Investasi pada Asosiasi, Ventura Bersama, dan Anak Perusahaan","1551 Investasi pada Asosiasi, Ventura Bersama, dan Anak Perusahaan","1551 Investasi pada Asosiasi, Ventura Bersama, dan Anak Perusahaan","1551 Investasi pada Asosiasi, Ventura Bersama, dan Anak Perusahaan"]],["1599-01","Investasi Jangka Panjang Lainnya","UDMXJ",["1599 Investasi Jangka Panjang Lainnya","1599 Investasi Jangka Panjang Lainnya","1599 Investasi Jangka Panjang Lainnya","1599 Investasi Jangka Panjang Lainnya"]],["1600-01","Aset Tak Berwujud","UDMXJ",["1600 Aset Tak Berwujud","1600 Aset Tak Berwujud","1600 Aset Tak Berwujud","1600 Aset Tak Berwujud"]],["1601-01","Akumulasi Amortisasi Aset Tak Berwujud","UDMXJ",["1601 Akumulasi Amortisasi Aset Tak Berwujud","1601 Akumulasi Amortisasi Aset Tak Berwujud","1601 Akumulasi Amortisasi Aset Tak Berwujud","1601 Akumulasi Amortisasi Aset Tak Berwujud"]],["1611-01","Aset Pajak Tangguhan","UDMXJ",["1611 Aset Pajak Tangguhan","1611 Aset Pajak Tangguhan","1611 Aset Pajak Tangguhan","1611 Aset Pajak Tangguhan"]],["1651-01","Klaim atas Pengembalian Pajak","UDMXJ",["1651 Klaim atas Pengembalian Pajak","1651 Klaim atas Pengembalian Pajak","1651 Klaim atas Pengembalian Pajak","1651 Klaim atas Pengembalian Pajak"]],["1658-01","Cadangan Penurunan Nilai Aset Tidak Lancar","UDMXJ",["1658 Cadangan Penurunan Nilai Aset Tidak Lancar","1658 Cadangan Penurunan Nilai Aset Tidak Lancar","1658 Cadangan Penurunan Nilai Aset Tidak Lancar","1658 Cadangan Penurunan Nilai Aset Tidak Lancar"]],["1698-01","Aset Tidak Lancar Lainnya","UDMXJ",["1698 Aset Tidak Lancar Lainnya","1698 Aset Tidak Lancar Lainnya","1698 Aset Tidak Lancar Lainnya","1698 Aset Tidak Lancar Lainnya"]],["2102-01","Utang Usaha - Pemasok","UDMXJ",["2102 Utang Usaha Pihak Ketiga","2102 Utang Usaha Pihak Ketiga","2102 Utang Usaha Pihak Ketiga","2102 Utang Usaha Pihak Ketiga"]],["2102-02","Utang Usaha - Impor (Valas)","UDMXJ",["2102 Utang Usaha Pihak Ketiga","2102 Utang Usaha Pihak Ketiga","2102 Utang Usaha Pihak Ketiga","2102 Utang Usaha Pihak Ketiga"]],["2102-03","Utang Giro/Wesel Bayar","UDMXJ",["2102 Utang Usaha Pihak Ketiga","2102 Utang Usaha Pihak Ketiga","2102 Utang Usaha Pihak Ketiga","2102 Utang Usaha Pihak Ketiga"]],["2103-01","Utang Usaha Pihak Berelasi","UDMXJ",["2103 Utang Usaha Pihak Berelasi","2103 Utang Usaha Pihak Berelasi","2103 Utang Usaha Pihak Berelasi","2103 Utang Usaha Pihak Berelasi"]],["2111-01","Utang Bunga","UDMXJ",["2111 Utang Bunga","2111 Utang Bunga","2111 Utang Bunga","2111 Utang Bunga"]],["2186-01","Liabilitas Kontrak","UDMXJ",["2186 Liabilitas Kontrak","2186 Liabilitas Kontrak","2186 Liabilitas Kontrak","2186 Liabilitas Kontrak"]],["2187-01","Liabilitas Sewa Jangka Pendek","UDMXJ",["2187 Liabilitas Sewa Jangka Pendek","2187 Liabilitas Sewa Jangka Pendek","2187 Liabilitas Sewa Jangka Pendek","2187 Liabilitas Sewa Jangka Pendek"]],["2191-01","Utang PPN (PPN Keluaran)","UDMXJ",["2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak"]],["2191-02","Utang PPh gabungan (akun lama)","",["2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak"]],["2191-03","Utang PPh Badan (Pasal 29)","UDMXJ",["2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak"]],["2191-04","Utang PPh Pasal 21","UDMXJ",["2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak"]],["2191-05","Utang PPh Pasal 23","UDMXJ",["2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak"]],["2191-06","Utang PPh Pasal 4 ayat (2)","UDMXJ",["2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak"]],["2191-07","Utang PPh Pasal 22","UDMXJ",["2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak"]],["2191-08","Utang PPh Pasal 26","UDMXJ",["2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak"]],["2191-09","Utang PPN JLN/PMSE (dipungut sendiri)","UDMXJ",["2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak","2191 Utang Pajak"]],["2192-01","Utang Dividen","UDMXJ",["2192 Utang Dividen","2192 Utang Dividen","2192 Utang Dividen","2192 Utang Dividen"]],["2195-01","Beban yang Masih Harus Dibayar","UDMXJ",["2195 Beban yang Masih Harus Dibayar","2195 Beban yang Masih Harus Dibayar","2195 Beban yang Masih Harus Dibayar","2195 Beban yang Masih Harus Dibayar"]],["2195-02","Utang Gaji & Upah","UDMXJ",["2195 Beban yang Masih Harus Dibayar","2195 Beban yang Masih Harus Dibayar","2195 Beban yang Masih Harus Dibayar","2195 Beban yang Masih Harus Dibayar"]],["2195-03","Utang BPJS","UDMXJ",["2195 Beban yang Masih Harus Dibayar","2195 Beban yang Masih Harus Dibayar","2195 Beban yang Masih Harus Dibayar","2195 Beban yang Masih Harus Dibayar"]],["2201-01","Utang Bank Jangka Pendek","UDMXJ",["2201 Utang Bank Jangka Pendek","2201 Utang Bank Jangka Pendek","2201 Utang Bank Jangka Pendek","2201 Utang Bank Jangka Pendek"]],["2202-01","Utang Jangka Panjang Jatuh Tempo","UDMXJ",["2202 Utang Jangka Panjang Jatuh Tempo","2202 Utang Jangka Panjang Jatuh Tempo","2202 Utang Jangka Panjang Jatuh Tempo","2202 Utang Jangka Panjang Jatuh Tempo"]],["2203-01","Uang Muka Pelanggan","UDMXJ",["2203 Pendapatan Diterima di Muka","2203 Pendapatan Diterima di Muka","2203 Pendapatan Diterima di Muka","2203 Pendapatan Diterima di Muka"]],["2228-01","Liabilitas Jangka Pendek Lainnya","UDMXJ",["2228 Liabilitas Jangka Pendek Lainnya","2228 Liabilitas Jangka Pendek Lainnya","2228 Liabilitas Jangka Pendek Lainnya","2228 Liabilitas Jangka Pendek Lainnya"]],["2301-01","Utang Bank Jangka Panjang (KUR, dll.)","UDMXJ",["2301 Utang Bank Jangka Panjang","2301 Utang Bank Jangka Panjang","2301 Utang Bank Jangka Panjang","2301 Utang Bank Jangka Panjang"]],["2303-01","Utang Jangka Panjang Pihak Ketiga","UDMXJ",["2303 Utang Jangka Panjang Pihak Ketiga","2303 Utang Jangka Panjang Pihak Ketiga","2303 Utang Jangka Panjang Pihak Ketiga","2303 Utang Jangka Panjang Pihak Ketiga"]],["2304-01","Pinjaman Pemegang Saham/Pihak Berelasi","UDMXJ",["2304 Utang Jangka Panjang Pihak Berelasi","2304 Utang Jangka Panjang Pihak Berelasi","2304 Utang Jangka Panjang Pihak Berelasi","2304 Utang Jangka Panjang Pihak Berelasi"]],["2312-01","Liabilitas Sewa Jangka Panjang","UDMXJ",["2312 Liabilitas Sewa Jangka Panjang","2312 Liabilitas Sewa Jangka Panjang","2312 Liabilitas Sewa Jangka Panjang","2312 Liabilitas Sewa Jangka Panjang"]],["2321-01","Liabilitas Pajak Tangguhan","UDMXJ",["2321 Liabilitas Pajak Tangguhan","2321 Liabilitas Pajak Tangguhan","2321 Liabilitas Pajak Tangguhan","2321 Liabilitas Pajak Tangguhan"]],["2322-01","Liabilitas Imbalan Kerja","UDMXJ",["2322 Liabilitas Imbalan Kerja","2322 Liabilitas Imbalan Kerja","2322 Liabilitas Imbalan Kerja","2322 Liabilitas Imbalan Kerja"]],["2998-01","Liabilitas Jangka Panjang Lainnya","UDMXJ",["2998 Liabilitas Jangka Panjang Lainnya","2998 Liabilitas Jangka Panjang Lainnya","2998 Liabilitas Jangka Panjang Lainnya","2998 Liabilitas Jangka Panjang Lainnya"]],["3102-01","Modal Disetor","UDMXJ",["3102 Modal Saham","3102 Modal Saham","3102 Modal Saham","3102 Modal Saham"]],["3120-01","Tambahan Modal Disetor","UDMXJ",["3120 Tambahan Modal Disetor","3120 Tambahan Modal Disetor","3120 Tambahan Modal Disetor","3120 Tambahan Modal Disetor"]],["3200-01","Laba Ditahan","UDMXJ",["3200 Laba Ditahan","3200 Laba Ditahan","3200 Laba Ditahan","3200 Laba Ditahan"]],["3297-01","Pendapatan Komprehensif Lainnya","UDMXJ",["3297 Pendapatan Komprehensif Lainnya","3297 Pendapatan Komprehensif Lainnya","3297 Pendapatan Komprehensif Lainnya","3297 Pendapatan Komprehensif Lainnya"]],["3298-01","Prive / Pengambilan Pribadi","UDMXJ",["3298 Ekuitas Lainnya","3298 Ekuitas Lainnya","3298 Ekuitas Lainnya","3298 Ekuitas Lainnya"]],["4001-01","Pendapatan Usaha (Umum)","U",["4001 Pendapatan Usaha (L1-A) *","","",""]],["4002-01","Penjualan Domestik","UDMX",["4002 Penjualan Domestik *","4002 Penjualan Domestik","4002 Penjualan Domestik",""]],["4002-02","Penjualan Eceran (Konsumen Akhir)","UDMX",["4002 Penjualan Domestik *","4002 Penjualan Domestik","4002 Penjualan Domestik",""]],["4002-03","Penjualan ke Pemungut (Instansi/BUMN)","UDMX",["4002 Penjualan Domestik *","4002 Penjualan Domestik","4002 Penjualan Domestik",""]],["4002-04","Penjualan Online/Marketplace","UDMX",["4002 Penjualan Domestik *","4002 Penjualan Domestik","4002 Penjualan Domestik",""]],["4002-05","Penjualan ke Kawasan Berikat/KITE (PPN Tidak Dipungut)","MX",["","4002 Penjualan Domestik","",""]],["4002-06","Pendapatan Jasa Maklon (Toll Manufacturing)","MX",["","4002 Penjualan Domestik","",""]],["4003-01","Penjualan Ekspor","UDMX",["4003 Penjualan Ekspor *","4003 Penjualan Ekspor","4003 Penjualan Ekspor",""]],["4004-01","Pendapatan Jasa","J",["","","","4004 Pendapatan Jasa (L1-D) *"]],["4004-02","Pendapatan Jasa ke Pemungut (Instansi/BUMN)","J",["","","","4004 Pendapatan Jasa (L1-D) *"]],["4004-03","Pendapatan Jasa Konstruksi (PPh Final)","J",["","","","4004 Pendapatan Jasa (L1-D) *"]],["4004-04","Pendapatan Jasa ke Luar Negeri (Ekspor JKP)","J",["","","","4004 Pendapatan Jasa (L1-D) *"]],["4011-01","Retur","UDMX",["4011 Retur *","4011 Retur","4011 Retur",""]],["4012-01","Potongan Penjualan","UDMX",["4012 Potongan Penjualan *","4012 Potongan Penjualan","4012 Potongan Penjualan",""]],["4012-02","Potongan Penjualan - Promo/Voucher","UDMX",["4012 Potongan Penjualan *","4012 Potongan Penjualan","4012 Potongan Penjualan",""]],["4013-01","Penyesuaian Penjualan","UDMX",["4013 Penyesuaian Penjualan *","4013 Penyesuaian Penjualan","4013 Penyesuaian Penjualan",""]],["4199-01","Pendapatan Dividen","UDMXJ",["4199 Pendapatan Usaha Lainnya *","4199 Pendapatan Usaha Lainnya","4199 Pendapatan Usaha Lainnya","4199 Pendapatan Usaha Lainnya *"]],["4199-02","Pendapatan Usaha Lainnya","UDMXJ",["4199 Pendapatan Usaha Lainnya *","4199 Pendapatan Usaha Lainnya","4199 Pendapatan Usaha Lainnya","4199 Pendapatan Usaha Lainnya *"]],["4199-03","Penjualan Sisa Produksi/Scrap","MX",["","4199 Pendapatan Usaha Lainnya","",""]],["4501-01","Keuntungan Selisih Kurs","UDMXJ",["4501 Keuntungan Selisih Kurs *","4501 Keuntungan Selisih Kurs","4501 Keuntungan Selisih Kurs","4501 Keuntungan Selisih Kurs *"]],["4503-01","Keuntungan (Kerugian) Penjualan Aset","UDMXJ",["4503 Keuntungan Penjualan Aset selain Persediaan *","4503 Keuntungan Penjualan Aset selain Persediaan","4503 Keuntungan Penjualan Aset selain Persediaan","4503 Keuntungan Penjualan Aset selain Persediaan *"]],["4511-01","Pendapatan Bunga Bank/Jasa Giro","UDMXJ",["4511 Pendapatan Bunga *","4511 Pendapatan Bunga","4511 Pendapatan Bunga","4511 Pendapatan Bunga *"]],["4599-01","Pendapatan Sewa (PPh Final)","UDMXJ",["4599 Pendapatan Non Usaha Lainnya *","4599 Pendapatan Non Usaha Lainnya","4599 Pendapatan Non Usaha Lainnya","4599 Pendapatan Non Usaha Lainnya *"]],["4599-02","Pendapatan Non Usaha Lainnya","UDMXJ",["4599 Pendapatan Non Usaha Lainnya *","4599 Pendapatan Non Usaha Lainnya","4599 Pendapatan Non Usaha Lainnya","4599 Pendapatan Non Usaha Lainnya *"]],["5000-01","Beban Pokok Pendapatan (Umum)","U",["5000 Beban Pokok Pendapatan (L1-A) *","","",""]],["5001-01","Pembelian Barang Dagangan","UDX",["5001 Pembelian *","5001 Pembelian","5001 Pembelian",""]],["5001-02","Pembelian Barang Impor","UDX",["5001 Pembelian *","5001 Pembelian","5001 Pembelian",""]],["5001-03","Retur Pembelian","UDX",["5001 Pembelian *","5001 Pembelian","5001 Pembelian",""]],["5001-04","Potongan Pembelian","UDX",["5001 Pembelian *","5001 Pembelian","5001 Pembelian",""]],["5003-01","Ongkos Angkut Pembelian","UDX",["5003 Beban Pengangkutan *","5003 Beban Pengangkutan","5003 Beban Pengangkutan",""]],["5007-01","Biaya Lain Terkait Pembelian","UDX",["5007 Beban Lainnya *","5007 Beban Lainnya","5007 Beban Lainnya",""]],["5007-02","Bea Masuk & Biaya Kepabeanan","UDX",["5007 Beban Lainnya *","5007 Beban Lainnya","5007 Beban Lainnya",""]],["5008-01","Persediaan Awal","UDX",["5008 Persediaan - Awal *","5008 Persediaan - Awal","5008 Persediaan - Awal",""]],["5009-01","Persediaan Akhir","UDX",["5009 Dikurangi: Persediaan - Akhir *","5009 Dikurangi: Persediaan - Akhir","5009 Dikurangi: Persediaan - Akhir",""]],["5021-01","Persediaan Awal Bahan (Baku, Penolong, Kemasan)","MX",["","5021 Persediaan Awal Bahan Baku","",""]],["5022-01","Pembelian Bahan Baku Lokal","MX",["","5022 Pembelian Bahan Baku","",""]],["5022-02","Pembelian Bahan Baku Impor","MX",["","5022 Pembelian Bahan Baku","",""]],["5022-03","Pembelian Bahan Penolong Lokal","MX",["","5022 Pembelian Bahan Baku","",""]],["5022-04","Pembelian Bahan Kemasan","MX",["","5022 Pembelian Bahan Baku","",""]],["5022-05","Ongkos Angkut Pembelian Bahan","MX",["","5022 Pembelian Bahan Baku","",""]],["5022-06","Bea Masuk & Biaya Lain Pembelian Bahan","MX",["","5022 Pembelian Bahan Baku","",""]],["5022-07","Potongan Pembelian Bahan","MX",["","5022 Pembelian Bahan Baku","",""]],["5022-08","Pembelian Bahan Penolong Impor","MX",["","5022 Pembelian Bahan Baku","",""]],["5029-01","Retur Pembelian Bahan","MX",["","5029 Retur Pembelian Bahan Baku","",""]],["5032-01","Persediaan Akhir Bahan (Baku, Penolong, Kemasan)","MX",["","5032 Persediaan Akhir Bahan Baku","",""]],["5050-01","Upah Tenaga Kerja Langsung","MX",["","5050 Biaya Tenaga Kerja Langsung","",""]],["5050-02","Tunjangan, Lembur, Bonus & THR TK Langsung","MX",["","5050 Biaya Tenaga Kerja Langsung","",""]],["5050-03","BPJS & Imbalan Kerja TK Langsung","MX",["","5050 Biaya Tenaga Kerja Langsung","",""]],["5050-04","Upah Borongan/Harian Produksi","MX",["","5050 Biaya Tenaga Kerja Langsung","",""]],["5051-01","Gaji TK Tidak Langsung (mandor, QC, gudang, teknisi)","MX",["","5051 Biaya Tenaga Kerja Tidak Langsung","",""]],["5051-02","Tunjangan & BPJS TK Tidak Langsung","MX",["","5051 Biaya Tenaga Kerja Tidak Langsung","",""]],["5052-01","Pemeliharaan Mesin Produksi","MX",["","5052 Biaya Pemeliharaan dan Perbaikan Mesin","",""]],["5052-01-01","Pemeliharaan Mesin Produksi - Sparepart","MX",["","5052 Biaya Pemeliharaan dan Perbaikan Mesin","",""]],["5052-01-02","Pemeliharaan Mesin Produksi - Jasa Pemeliharaan","MX",["","5052 Biaya Pemeliharaan dan Perbaikan Mesin","",""]],["5052-02","Pemeliharaan Bangunan & Instalasi Pabrik (dulu: Suku Cadang Mesin)","MX",["","5052 Biaya Pemeliharaan dan Perbaikan Mesin","",""]],["5052-02-01","Pemeliharaan Bangunan & Instalasi Pabrik - Bahan","MX",["","5052 Biaya Pemeliharaan dan Perbaikan Mesin","",""]],["5052-02-02","Pemeliharaan Bangunan & Instalasi Pabrik - Jasa","MX",["","5052 Biaya Pemeliharaan dan Perbaikan Mesin","",""]],["5058-01","Penyusutan Aset Pabrik","MX",["","5058 Biaya Penyusutan dan Amortisasi","",""]],["5059-01","Listrik Pabrik","MX",["","5059 Biaya Utilitas","",""]],["5059-02","Air, Gas & BBM Pabrik","MX",["","5059 Biaya Utilitas","",""]],["5069-01","Sewa Pabrik/Mesin","MX",["","5069 Biaya Pabrikasi Lainnya (termasuk pita cukai)","",""]],["5069-02","Asuransi Pabrik & Mesin","MX",["","5069 Biaya Pabrikasi Lainnya (termasuk pita cukai)","",""]],["5069-03","Jasa Maklon/Subkontrak Produksi","MX",["","5069 Biaya Pabrikasi Lainnya (termasuk pita cukai)","",""]],["5069-03-01","Jasa Maklon/Subkontrak Produksi","MX",["","5069 Biaya Pabrikasi Lainnya (termasuk pita cukai)","",""]],["5069-03-02","Bahan dari Pemaklon (ditagih terpisah)","MX",["","5069 Biaya Pabrikasi Lainnya (termasuk pita cukai)","",""]],["5069-04","Pita Cukai","MX",["","5069 Biaya Pabrikasi Lainnya (termasuk pita cukai)","",""]],["5069-05","Pengolahan Limbah & Lingkungan","MX",["","5069 Biaya Pabrikasi Lainnya (termasuk pita cukai)","",""]],["5069-06","Biaya Pabrikasi Lainnya","MX",["","5069 Biaya Pabrikasi Lainnya (termasuk pita cukai)","",""]],["5090-01","Persediaan Awal Barang Dalam Proses","MX",["","5090 Persediaan Awal Barang Dalam Proses","",""]],["5099-01","Persediaan Akhir Barang Dalam Proses","MX",["","5099 Persediaan Akhir Barang Dalam Proses","",""]],["5101-01","Gaji Tenaga Langsung Jasa/Proyek","J",["","","","5101 Beban Pokok Jasa (L1-D) *"]],["5101-02","Subkontraktor / Jasa Pihak Ketiga Proyek","J",["","","","5101 Beban Pokok Jasa (L1-D) *"]],["5101-03","Bahan Habis Pakai Proyek","J",["","","","5101 Beban Pokok Jasa (L1-D) *"]],["5101-04","Perjalanan & Akomodasi Proyek","J",["","","","5101 Beban Pokok Jasa (L1-D) *"]],["5101-05","Penyusutan Peralatan Proyek","J",["","","","5101 Beban Pokok Jasa (L1-D) *"]],["5101-06","Sewa Alat/Kendaraan Proyek","J",["","","","5101 Beban Pokok Jasa (L1-D) *"]],["5311-01","Gaji & Upah","UDMXJ",["5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb *","5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb","5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb","5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb *"]],["5311-02","Tunjangan, Bonus & THR","UDMXJ",["5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb *","5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb","5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb","5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb *"]],["5311-03","Honorarium & Upah Harian","UDMXJ",["5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb *","5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb","5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb","5311 Gaji, Tunjangan, Bonus, Honorarium, THR, dsb *"]],["5312-01","BPJS & Imbalan Kerja","UDMXJ",["5312 Beban Imbalan Kerja Lainnya *","5312 Beban Imbalan Kerja Lainnya","5312 Beban Imbalan Kerja Lainnya","5312 Beban Imbalan Kerja Lainnya *"]],["5313-01","Transportasi & BBM","UDMXJ",["5313 Beban Transportasi *","5313 Beban Transportasi","5313 Beban Transportasi","5313 Beban Transportasi *"]],["5313-01-01","BBM, Tol & Parkir","UDMXJ",["5313 Beban Transportasi *","5313 Beban Transportasi","5313 Beban Transportasi","5313 Beban Transportasi *"]],["5313-01-02","Jasa Angkutan/Ekspedisi","UDMXJ",["5313 Beban Transportasi *","5313 Beban Transportasi","5313 Beban Transportasi","5313 Beban Transportasi *"]],["5313-02","Ongkos Kirim Penjualan","UDMXJ",["5313 Beban Transportasi *","5313 Beban Transportasi","5313 Beban Transportasi","5313 Beban Transportasi *"]],["5313-02-01","Ongkos Kirim Penjualan - Jasa Ekspedisi/Kurir","UDMXJ",["5313 Beban Transportasi *","5313 Beban Transportasi","5313 Beban Transportasi","5313 Beban Transportasi *"]],["5313-02-02","Ongkos Kirim Penjualan - Bahan Pengiriman","UDMXJ",["5313 Beban Transportasi *","5313 Beban Transportasi","5313 Beban Transportasi","5313 Beban Transportasi *"]],["5314-01","Penyusutan Aset Tetap","UDMXJ",["5314 Beban Penyusutan dan Amortisasi *","5314 Beban Penyusutan dan Amortisasi","5314 Beban Penyusutan dan Amortisasi","5314 Beban Penyusutan dan Amortisasi *"]],["5315-01","Sewa","UDMXJ",["5315 Beban Sewa *","5315 Beban Sewa","5315 Beban Sewa","5315 Beban Sewa *"]],["5315-01-01","Sewa Kendaraan/Alat/Harta Selain Tanah-Bangunan","UDMXJ",["5315 Beban Sewa *","5315 Beban Sewa","5315 Beban Sewa","5315 Beban Sewa *"]],["5315-01-02","Sewa Tanah dan/atau Bangunan","UDMXJ",["5315 Beban Sewa *","5315 Beban Sewa","5315 Beban Sewa","5315 Beban Sewa *"]],["5315-02","Sewa Gudang/Toko","UDMXJ",["5315 Beban Sewa *","5315 Beban Sewa","5315 Beban Sewa","5315 Beban Sewa *"]],["5316-01","Bunga Pinjaman","UDMXJ",["5316 Beban Bunga *","5316 Beban Bunga","5316 Beban Bunga","5316 Beban Bunga *"]],["5317-01","Jasa Profesional","UDMXJ",["5317 Beban Sehubungan dengan Jasa *","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa *"]],["5317-01-01","Jasa Konsultan","UDMXJ",["5317 Beban Sehubungan dengan Jasa *","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa *"]],["5317-01-02","Jasa Hukum","UDMXJ",["5317 Beban Sehubungan dengan Jasa *","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa *"]],["5317-01-03","Jasa Akuntansi & Pembukuan","UDMXJ",["5317 Beban Sehubungan dengan Jasa *","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa *"]],["5317-01-04","Jasa Teknik","UDMXJ",["5317 Beban Sehubungan dengan Jasa *","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa *"]],["5317-01-05","Jasa Manajemen","UDMXJ",["5317 Beban Sehubungan dengan Jasa *","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa *"]],["5317-01-06","Tenaga Ahli Orang Pribadi","UDMXJ",["5317 Beban Sehubungan dengan Jasa *","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa","5317 Beban Sehubungan dengan Jasa *"]],["5318-01","Beban Penurunan Nilai","UDMXJ",["5318 Beban Penurunan Nilai *","5318 Beban Penurunan Nilai","5318 Beban Penurunan Nilai","5318 Beban Penurunan Nilai *"]],["5319-01","Royalti","UDMXJ",["5319 Beban Royalti *","5319 Beban Royalti","5319 Beban Royalti","5319 Beban Royalti *"]],["5320-01","Iklan & Promosi","UDMXJ",["5320 Beban Pemasaran atau Promosi *","5320 Beban Pemasaran atau Promosi","5320 Beban Pemasaran atau Promosi","5320 Beban Pemasaran atau Promosi *"]],["5320-01-01","Barang Promosi & Cetakan (dibeli jadi)","UDMXJ",["5320 Beban Pemasaran atau Promosi *","5320 Beban Pemasaran atau Promosi","5320 Beban Pemasaran atau Promosi","5320 Beban Pemasaran atau Promosi *"]],["5320-01-02","Jasa Pembuatan Sarana Promosi","UDMXJ",["5320 Beban Pemasaran atau Promosi *","5320 Beban Pemasaran atau Promosi","5320 Beban Pemasaran atau Promosi","5320 Beban Pemasaran atau Promosi *"]],["5320-01-03","Jasa Media/Space Iklan","UDMXJ",["5320 Beban Pemasaran atau Promosi *","5320 Beban Pemasaran atau Promosi","5320 Beban Pemasaran atau Promosi","5320 Beban Pemasaran atau Promosi *"]],["5320-01-04","Jasa Event Organizer","UDMXJ",["5320 Beban Pemasaran atau Promosi *","5320 Beban Pemasaran atau Promosi","5320 Beban Pemasaran atau Promosi","5320 Beban Pemasaran atau Promosi *"]],["5320-02","Komisi Penjualan & Biaya Marketplace","UDMXJ",["5320 Beban Pemasaran atau Promosi *","5320 Beban Pemasaran atau Promosi","5320 Beban Pemasaran atau Promosi","5320 Beban Pemasaran atau Promosi *"]],["5321-01","Entertainment & Jamuan","UDMXJ",["5321 Beban Entertainment *","5321 Beban Entertainment","5321 Beban Entertainment","5321 Beban Entertainment *"]],["5321-02","Jamuan Tanpa Daftar Nominatif","UDMXJ",["5321 Beban Entertainment *","5321 Beban Entertainment","5321 Beban Entertainment","5321 Beban Entertainment *"]],["5322-01","Listrik, Air, Telepon & Internet","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-02","PBB & Pajak Daerah","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-03","ATK & Perlengkapan","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-04","Perbaikan & Pemeliharaan","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-04-01","Pemeliharaan Gedung/Bangunan - Bahan & Material","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-04-02","Pemeliharaan Gedung/Bangunan - Jasa Perbaikan","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-04-03","Pemeliharaan Kendaraan - Suku Cadang & Oli","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-04-04","Pemeliharaan Kendaraan - Jasa Bengkel","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-04-05","Pemeliharaan Peralatan & Mesin Kantor - Suku Cadang","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-04-06","Pemeliharaan Peralatan & Mesin Kantor - Jasa","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-04-07","Pemeliharaan Instalasi Listrik/AC/Air - Bahan","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-04-08","Pemeliharaan Instalasi Listrik/AC/Air - Jasa","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-04-09","Pemeliharaan Komputer & Software - Perangkat/Suku Cadang","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-04-10","Pemeliharaan Komputer & Software - Jasa","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-05","Administrasi Bank","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-06","Kemasan & Pembungkus","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-07","Asuransi","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-08","Keamanan & Kebersihan","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-08-01","Jasa Kebersihan (Cleaning Service)","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-08-02","Jasa Keamanan","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-08-03","Perlengkapan Kebersihan & Keamanan","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-09","Konsumsi & Rapat","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-09-01","Konsumsi - Beli Makanan/Minuman Jadi","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-09-02","Konsumsi - Jasa Katering","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-10","Software, Lisensi & Layanan TI","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-10-01","Lisensi/Langganan Software","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-10-02","Jasa TI (Pengembangan, Perawatan Sistem)","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5322-10-03","Jasa Internet","UDMXJ",["5322 Beban Umum dan Administrasi *","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi","5322 Beban Umum dan Administrasi *"]],["5399-01","Sanksi/Denda Pajak","UDMXJ",["5399 Beban Usaha Lainnya *","5399 Beban Usaha Lainnya","5399 Beban Usaha Lainnya","5399 Beban Usaha Lainnya *"]],["5399-02","Beban PPh Final","UDMXJ",["5399 Beban Usaha Lainnya *","5399 Beban Usaha Lainnya","5399 Beban Usaha Lainnya","5399 Beban Usaha Lainnya *"]],["5399-03","Beban Usaha Lainnya","UDMXJ",["5399 Beban Usaha Lainnya *","5399 Beban Usaha Lainnya","5399 Beban Usaha Lainnya","5399 Beban Usaha Lainnya *"]],["5399-04","Selisih/Kehilangan Persediaan (stock opname)","UDMXJ",["5399 Beban Usaha Lainnya *","5399 Beban Usaha Lainnya","5399 Beban Usaha Lainnya","5399 Beban Usaha Lainnya *"]],["5405-01","Kerugian Penjualan Aset selain Persediaan","UDMXJ",["5405 Kerugian Penjualan Aset selain Persediaan *","5405 Kerugian Penjualan Aset selain Persediaan","5405 Kerugian Penjualan Aset selain Persediaan","5405 Kerugian Penjualan Aset selain Persediaan *"]],["5409-01","Sumbangan","UDMXJ",["5409 Sumbangan *","5409 Sumbangan","5409 Sumbangan","5409 Sumbangan *"]],["5421-01","Kerugian Selisih Kurs","UDMXJ",["5421 Kerugian Selisih Kurs *","5421 Kerugian Selisih Kurs","5421 Kerugian Selisih Kurs","5421 Kerugian Selisih Kurs *"]],["5499-01","Denda Non Pajak","UDMXJ",["5499 Beban Non Usaha Lainnya *","5499 Beban Non Usaha Lainnya","5499 Beban Non Usaha Lainnya","5499 Beban Non Usaha Lainnya *"]],["5499-02","Beban Non Usaha Lainnya","UDMXJ",["5499 Beban Non Usaha Lainnya *","5499 Beban Non Usaha Lainnya","5499 Beban Non Usaha Lainnya","5499 Beban Non Usaha Lainnya *"]]];
const COA={};const COA_NAMA={'1101-01':'Kas tunai','1101-02':'Bank BCA'};
const COA_EXTRA={'2191-10':['Utang Denda & Sanksi Pajak','Utang Pajak','tambahan: padanan 2191-03, denda dan bunga pajak yang belum dibayar'],'3200-02':['Dividen / Pembagian Laba','Laba Ditahan','tambahan: padanan 3200-01, pindah ke 3200-01 saat ganti tahun'],'5001-05':['HPP barang dagangan (perpetual)','Harga Pokok Penjualan','tambahan: padanan 5001-01'],'1523-03':['Bangunan Dalam Penyelesaian (CIP)','Tanah dan Bangunan','tambahan: padanan 1523-02, belum disusutkan'],'1423-07':['PPh Pasal 21 Dibayar di Muka','Pajak Dibayar di Muka','tambahan: padanan 1499-01, bukan kredit PPh Badan'],'1423-08':['PPh Pasal 4 Ayat 2 Dibayar di Muka','Pajak Dibayar di Muka','tambahan: padanan 1499-01, pajak final bukan kredit PPh Badan'],'1530-02':['Akumulasi Penyusutan Peralatan & Inventaris (Kelompok 1)','Akumulasi Penyusutan Aset Tetap Lainnya','tambahan: padanan 1530-01'],'1530-03':['Akumulasi Penyusutan Kendaraan & Mebel Logam (Kelompok 2)','Akumulasi Penyusutan Aset Tetap Lainnya','tambahan: padanan 1530-01'],'1530-04':['Akumulasi Penyusutan Mesin (Kelompok 3/4)','Akumulasi Penyusutan Aset Tetap Lainnya','tambahan: padanan 1530-01'],'5314-02':['Beban Penyusutan Peralatan & Inventaris (Kelompok 1)','Beban Penyusutan dan Amortisasi','tambahan: padanan 5314-01'],'5314-03':['Beban Penyusutan Kendaraan & Mebel Logam (Kelompok 2)','Beban Penyusutan dan Amortisasi','tambahan: padanan 5314-01'],'5314-04':['Beban Penyusutan Mesin (Kelompok 3/4)','Beban Penyusutan dan Amortisasi','tambahan: padanan 5314-01'],'5314-05':['Beban Penyusutan Bangunan','Beban Penyusutan dan Amortisasi','tambahan: padanan 5314-01'],'5399-05':['Beban Perjalanan Dinas','Beban Usaha Lainnya','tambahan: padanan 5399-03'],'1499-02':['Selisih Rekap, Perlu Dicek','Aset Lancar Lainnya','tambahan: padanan 1499-01, harus nol sebelum lapor']};
/* penyusutan per kelompok aset: akun aset -> [beban, akumulasi]. Akun lain, atau kode yang sudah dipakai akun sendiri, tetap ke akun umum */
const SUSUT_AK={'1529-01':['5314-02','1530-02'],'1529-02':['5314-03','1530-03'],'1529-03':['5314-04','1530-04'],'1523-02':['5314-05','1524-01']};
const susutAk=ak=>{const o=(S&&S.ext&&S.ext.coa)||{},g=SUSUT_AK[String(ak||'').slice(0,7)]||[],p=(k,u)=>k&&COA[k]&&!o[k]?k:u;return [p(g[0],'5314-01'),p(g[1],'1530-01')]};
window.__susutAk=susutAk;
const COA_WAJIB=['1101-01','1101-02','1122-01','1401-01','1422-01','1423-01','1423-03','1529-01','1529-02','1530-01','2102-01','2191-01','2191-04','2191-05','2191-06','2301-01','3102-01','3200-01','3298-01','4002-01','4002-02','4002-04','4511-01','4599-02','5001-01','5008-01','5009-01','5311-01','5313-02','5314-01','5315-02','5317-01','5320-02','5322-01','5322-05','5399-02','5399-03','5409-01','4501-01','5421-01','1423-04','1423-05'];
let COA_J=null;
function setCoaJenis(j,used){j=j||'D';const ix={U:0,M:1,X:1,D:2,J:3}[j];const keep=new Set([...COA_WAJIB,...(used||[])]);const all=new Set(COA_INDUK.map(r=>r[0]));
 if(COA_J!==j)Object.keys(COA).forEach(k=>{if(all.has(k)&&!keep.has(k))delete COA[k]});COA_J=j;
 const RN=(()=>{try{return (S&&S.setup&&S.setup.rekNama)||{}}catch(e){return {}}})();
 COA_INDUK.forEach(([c,n,f,l])=>{if(f.includes(j)||keep.has(c))COA[c]=[RN[c]||COA_NAMA[c]||n,String(l[ix??2]||l[2]||'').replace(/^\d+\s*/,'')||'Lainnya']});Object.entries(COA_EXTRA).forEach(([c,v])=>{const i=/^(1530|5314)-/.test(c)&&COA[c.slice(0,5)+'01'];COA[c]=[RN[c]||v[0],i?i[1]:v[1],v[2]]})}
setCoaJenis('D');
const an=a=>a+' '+(COA[a]?COA[a][0]:'');
/* tarif PPN per tanggal (Template Gabungan): efektif 11% mulai 2025 (12% × DPP 11/12), mewah 12% */
const ppnBawaan=(tgl,mewah)=>PajakInti.ppn(tgl,mewah)||{tarif:10,frac:1};
const ppnRate=(tgl,mewah)=>{const P=ppnBawaan(tgl,mewah);return Math.round(P.tarif*P.frac*1e4)/1e6};
/* DPP / DPP nilai lain & tarif per nota: x.dppM ''|nl|penuh|lain (x.dppP %), x.tarifM ''|12|11|10 */
const ppnPar=(x,l)=>{const t=x.tgl||'';const TL={nl12:[12,11/12],p12:[12,1],p11:[11,1],p10:[10,1]}[l&&l.tarifL];if(TL)return {tarif:TL[0],frac:TL[1],r:TL[0]/100*TL[1]};const B0=ppnBawaan(t,!!(l&&l.mewah));const tarif=+x.tarifM||B0.tarif;const dm=x.dppM||'';const frac=dm==='penuh'?1:dm==='nl'?11/12:dm==='lain'?Math.min(100,Math.max(0.01,+x.dppP||100))/100:(tarif===B0.tarif?B0.frac:1);return {tarif,frac,r:tarif/100*frac}};
/* RUMUS PPN SATU TEMPAT: PPN = tarif × DPP nilai lain; DPP nilai lain = DPP × pecahan (11/12 atau 100%) */
const ppnHitung=(dpp,P)=>{const nl=R(dpp*P.frac);return {nl,ppn:R(nl*P.tarif/100)}};
const PPH_AK={'PPh 21':'2191-04','PPh 23':'2191-05','PPh 4(2)':'2191-06','PPh 22':'2191-07','PPh 26':'2191-08'};
const PAJAK_AK={'PPN':'2191-01','PPh 21':'2191-04','PPh 23':'2191-05','PPh 4(2)':'2191-06','PPh 25':'1423-03'};
/* ===== 2026-12-18: SPT Unifikasi per pasal. Coretax: SATU SPT Masa PPh Unifikasi per masa, tetapi induknya merinci per pasal
   dan setoran/kode billing per KAP-KJS. Di simulasi: nilai SPT disimpan dpp23/pph23, dpp42/pph42, dpp22/pph22, dpp26/pph26 (+ dpp/pph total). ===== */
PAJAK_AK['PPN JLN']='2191-09';PAJAK_AK['PPh 29']='2191-03';PAJAK_AK['PPh final 0,5%']='5399-02';PAJAK_AK['PPh 22']='2191-07';PAJAK_AK['PPh 26']='2191-08';
const UNI=['23','42','22','26'],UNIN={'23':'PPh 23','42':'PPh 4(2)','22':'PPh 22','26':'PPh 26'},UNIK={'23':'411124','42':'411128','22':'411122','26':'411127'};
const KAPP={'PPN':'411211','PPh 21':'411121','PPh 23':'411124','PPh 4(2)':'411128','PPh 22':'411122','PPh 26':'411127','PPh 25':'411126','PPh 29':'411126','PPh final 0,5%':'411128'};
window.UNI=UNI;window.UNIN=UNIN;window.UNIK=UNIK;window.__kap=p=>KAPP[p]||'–';
window.__uniC=j=>{j=String(j||'');return /4\s*\(\s*2\s*\)|4\s*ayat|^28-/i.test(j)?'42':/PPh\s*22|^22-/i.test(j)?'22':/PPh\s*26|^27-/i.test(j)?'26':'23'};
window.__uniSpt=s=>{const v=(s&&s.nilai)||{},o={};const has=UNI.some(c=>v['pph'+c]!=null||v['dpp'+c]!=null);
 if(has){UNI.forEach(c=>o[c]={dpp:+v['dpp'+c]||0,pph:+v['pph'+c]||0});o.est=false;return o}
 const m=s?s.masa:0,g=(k,c)=>(TX[k+c]||[])[m]||0;const bd=UNI.reduce((a,c)=>a+g('dpp',c),0),bp=UNI.reduce((a,c)=>a+g('pph',c),0);
 UNI.forEach(c=>o[c]={dpp:bd?Math.round((+v.dpp||0)*g('dpp',c)/bd):(c==='23'?+v.dpp||0:0),pph:bp?Math.round((+v.pph||0)*g('pph',c)/bp):(c==='23'?+v.pph||0:0)});o.est=true;return o};
window.__uniTot=o=>{o.dpp=UNI.reduce((a,c)=>a+(+o['dpp'+c]||0),0);o.pph=UNI.reduce((a,c)=>a+(+o['pph'+c]||0),0);return o};
window.__uniFromBuku=m=>{const o={};UNI.forEach(c=>{o['dpp'+c]=(TX['dpp'+c]||[])[m]||0;o['pph'+c]=(TX['pph'+c]||[])[m]||0});return window.__uniTot(o)};
window.__uniFromRows=rows=>{const o={};UNI.forEach(c=>{const r=rows.filter(x=>window.__uniC(x.jenis)===c);o['dpp'+c]=r.reduce((a,x)=>a+(+x.dpp||0),0);o['pph'+c]=r.reduce((a,x)=>a+(+x.pph||0),0)});return window.__uniTot(o)};
window.__uniAktif=()=>{const a=['23','42'];['22','26'].forEach(c=>{let on=false;for(let m=1;m<=12;m++)if(((TX['pph'+c]||[])[m]||0)||((TX['dpp'+c]||[])[m]||0))on=true;
 if(!on)on=SPT.some(s=>s.jenis==='SPT Masa PPh Unifikasi'&&(+(s.nilai||{})['pph'+c]||0));if(on)a.push(c)});return a};
window.__uniSpLines=m=>{const L=[];let t=0;window.__uniAktif().forEach(c=>{const d=(TX['dpp'+c]||[])[m]||0,p=(TX['pph'+c]||[])[m]||0;t+=p;L.push(['DPP '+UNIN[c],d],[UNIN[c]+' dipotong <small class="hint">KAP '+UNIK[c]+'</small>',p])});L.push(['<b>Jumlah PPh (satu SPT)</b>',t]);return L};
window.__uniEq=()=>{const o=[];UNI.forEach(c=>{const J=UNIN[c],opt=c==='22'||c==='26'?()=>window.__uniAktif().includes(c):null,obj=c==='23'||c==='42';
 o.push({k:'jasa'+c,n:'Biaya objek '+J+' vs DPP '+J+' di SPT Unifikasi',b:m=>obj&&window.__eqJasaP?window.__eqJasaP(m,J):(TX['dpp'+c][m]||0),s:x=>{const n=x.nilai||{};return n['pph'+c]!=null&&n['dpp'+c]==null?null:window.__uniSpt(x)[c].dpp},j:'SPT Masa PPh Unifikasi',opt},
  {k:'pot'+c,n:J+' seharusnya dipotong vs '+J+' di SPT Unifikasi',b:m=>obj&&window.__eqPotP?window.__eqPotP(m,J):(TX['pph'+c][m]||0),s:x=>window.__uniSpt(x)[c].pph,j:'SPT Masa PPh Unifikasi',opt})});return o};
window.__uniCardRows=(s,m)=>{const u=s?window.__uniSpt(s):null;return `<div><span><b>Isian induk per pasal</b><br><small class="hint">${window.__uniAktif().map(c=>`${UNIN[c]} (KAP ${UNIK[c]}): ${u?'DPP '+rp(u[c].dpp)+' · PPh '+rp(u[c].pph):'–'}`).join('<br>')}${u&&u.est?'<br><i>SPT lama belum dirinci per pasal: dibagi sebanding buku. Isi ulang per pasal di Isi SPT.</i>':''}</small></span><b>${u?rp(UNI.reduce((a,c)=>a+u[c].pph,0)):''}</b></div>`};

const KEY='sim-web-akpajak-v1';

/* ====== wadah hasil hitung (diisi ulang di tempat setiap rebuild) ====== */
const Z0={get:(t,k)=>typeof k==='string'&&!(k in t)&&/^\d{4}-\d{2}$/.test(k)?0:t[k]};
const BRG=[],MITRA=[],docs=[],SA=new Proxy({},Z0),TX={},PPNKB=[],SETOR=[],ASET=[],EM=[],MON=[],SPT=[],BUPOT=[],DRAFT=[];
let S=null;
const clone=o=>JSON.parse(JSON.stringify(o));

/* hitung nilai satu dokumen */
const SIMR=v=>R(v);
function calc(x){if(window.__calcFx&&!calc.__in){calc.__in=1;try{return window.__calcFx(x,calc)}finally{calc.__in=0}}
 if(x.lines){const inkl=!!x.inkl;const R=x.cur&&x.cur!=='IDR'&&x.jenis!=='Biaya'?v=>Math.round((+v+Number.EPSILON)*100)/100:SIMR;x.lines.forEach(l=>{const g0=(+l.qty||0)*(+l.harga||0);const g=g0*(1-(+l.disc||0)/100);const P=ppnPar(x,l),r=l.ppn?P.r:0;l.dpp=R(inkl&&l.ppn?g/(1+r):g);l.pot=+l.disc?R(inkl&&l.ppn?g0/(1+r):g0)-l.dpp:0;l.tarifP=P.tarif;l.dppF=P.frac;{const H=r?ppnHitung(l.dpp,P):{nl:0,ppn:0};l.dppNL=H.nl;l.ppn=H.ppn}l.ppnOn=!!r});
  x.dpp=x.lines.reduce((a,l)=>a+l.dpp,0);x.pot=x.lines.reduce((a,l)=>a+(l.pot||0),0);x.ppn=x.lines.reduce((a,l)=>a+l.ppn,0);x.dppNL=x.lines.reduce((a,l)=>a+(l.dppNL||0),0);x.pph=x.jenis==='Biaya'&&x.pphJ?R(x.dpp*(+x.pphT||0)):0;x.total=x.dpp+x.ppn-x.pph}
 else if(x.jenis==='Lain'){x.total=x.retur?x.retur.dpp+x.retur.ppn:x.jualAset?(+x.jualAset.harga||0)+(+x.jualAset.ppn||0):(x.jl||[]).reduce((a,j)=>a+(+j[1]||0),0)}
 else x.total=+x.total||0;
 return x}
/* baris raw (ppn boolean) dari hasil hitung */
const rawLine=l=>({brg:l.brg,qty:l.qty,harga:l.harga,disc:l.disc||0,ppn:!!l.ppnOn||l.ppn===true,mewah:!!l.mewah,...(l.tarifL?{tarifL:l.tarifL}:{})});

/* ====== DATA CONTOH (fiktif) ====== */
function genSeed(){
const BR=[{n:'Beras Premium 5 kg',sat:'Karung',hb:62000,hj:76000,ppn:false,awal:1080,kode:'100630'},
 {n:'Minyak Goreng 2 L',sat:'Karton',hb:190000,hj:228000,ppn:true,awal:360,kode:'151190'},
 {n:'Gula Pasir 1 kg',sat:'Pcs',hb:14200,hj:17300,ppn:false,awal:7200,kode:'170199'},
 {n:'Tepung Terigu 1 kg',sat:'Pcs',hb:11000,hj:14000,ppn:true,awal:5400,kode:'110100'}];
const MT=[
 {n:'CV Maju Bersama',p:'Pelanggan',id:'0123456789012346',pkp:true,t:30},
 {n:'Toko Berkah Abadi',p:'Pelanggan',id:'0213456789012340',pkp:true,t:14},
 {n:'Pembeli umum',p:'Pelanggan',id:'(NIK pembeli)',pkp:false,t:0},
 {n:'Marketplace Online',p:'Pelanggan',id:'0312345678901230',pkp:true,t:0},
 {n:'PT Sumber Pangan Nusantara',p:'Pemasok',id:'0987654321098765',pkp:true,t:14},
 {n:'PT Minyak Sejahtera',p:'Pemasok',id:'0876543210987654',pkp:true,t:30},
 {n:'PT Ekspedisi Cepat',p:'Pemasok jasa',id:'0765432109876543',pkp:true,t:0},
 {n:'Konsultan Pajak Mitra',p:'Pemasok jasa',id:'0456789012345678',pkp:true,t:0},
 {n:'Hendra (pemilik ruko)',p:'Pemasok jasa',id:'3201010101800004',pkp:false,t:0},
 {n:'Karyawan toko (4 orang)',p:'Karyawan',id:'NIK masing-masing',pkp:false,t:0},
 {n:'CV Etalase Prima',p:'Pemasok',id:'0654321098765432',pkp:true,t:0},
 {n:'Bank BCA',p:'Bank',id:'0011223344556677',pkp:true,t:0},
 {n:'Kas negara',p:'Pemerintah',id:'–',pkp:false,t:0}];
const F=[.84,.8,1.3,1.06,.95,.9,.96,1.02,.94,1.04,1.1,1.2];
let sd=11;const rnd=()=>(sd=(sd*9301+49297)%233280)/233280;
const ds=[];let nid=0;
const brg=n=>BR.find(b=>b.n===n);const mt=n=>MT.find(x=>x.n===n)||{t:0};
const push=x=>{x.id=++nid;calc(x);ds.push(x);return x};
function jual(m,d,mitra,items,cara,kat,ref){const tgl=D(m,d);if(tgl>POS)return;
 push({jenis:'Penjualan',tgl,no:ref,mitra,kat:kat||'4002-01',cara,termin:cara==='Kredit'?mt(mitra).t:0,fp:'Sudah',lines:items.filter(x=>x[1]>0).map(([n,q])=>{const b=brg(n);return {brg:n,qty:q,harga:b.hj,ppn:b.ppn}})})}
function beli(m,d,mitra,items,ref){const tgl=D(m,d);if(tgl>POS)return;
 push({jenis:'Pembelian',tgl,no:ref,mitra,kat:'5001-01',cara:'Kredit',termin:mt(mitra).t,lines:items.map(([n,q])=>{const b=brg(n);return {brg:n,qty:q,harga:R(b.hb*(1+(m-1)*0.004)),ppn:b.ppn}})})}
function biaya(m,d,mitra,akun,nilai,ppn,pphJ,pphT,ket,ref){const tgl=D(m,d);if(tgl>POS)return;
 push({jenis:'Biaya',tgl,no:ref,mitra,kat:akun,cara:'Bank',ket,pphJ,pphT:pphT||0,lines:[{brg:ket,qty:1,harga:nilai,ppn}]})}
function lain(tgl,sub,mitra,jl,ket,pre,extra){if(tgl>POS)return;push(Object.assign({jenis:'Lain',sub,tgl,mitra,jl,ket,pre},extra||{}))}
const K=6;const q10=v=>Math.max(1,R(v/10)*10),q50=v=>Math.max(50,R(v/50)*50);
let ni=0;const nINV=()=>'INV-'+String(++ni).padStart(4,'0');
for(let m=1;m<=12;m++){const f=F[m-1];
 beli(m,2,'PT Sumber Pangan Nusantara',[['Beras Premium 5 kg',q10(100*f*K)],['Gula Pasir 1 kg',q50(680*f*K)]],'SPN/'+pad(m)+'/'+(100+m));
 beli(m,9,'PT Minyak Sejahtera',[['Minyak Goreng 2 L',R(22*f*K)],['Tepung Terigu 1 kg',q50(455*f*K)]],'MS-26'+pad(m)+'-0'+(m+3));
 jual(m,5,'CV Maju Bersama',[['Beras Premium 5 kg',q10(48*f*K)],['Minyak Goreng 2 L',R(10*f*K)]],'Kredit','4002-01',nINV());
 jual(m,12,'Toko Berkah Abadi',[['Gula Pasir 1 kg',q50(380*f*K)],['Tepung Terigu 1 kg',q50(260*f*K)]],'Kredit','4002-01',nINV());
 jual(m,19,'CV Maju Bersama',[['Beras Premium 5 kg',q10(38*f*K)],['Gula Pasir 1 kg',q50(190*f*K)]],'Kredit','4002-01',nINV());
 [3,10,17,24].forEach(d=>jual(m,d,'Pembeli umum',[['Beras Premium 5 kg',R((7+rnd()*4)*f*3)],['Minyak Goreng 2 L',R((3+rnd()*2)*f*3)],['Gula Pasir 1 kg',R((55+rnd()*20)*f*3)],['Tepung Terigu 1 kg',R((40+rnd()*20)*f*3)]],'Kas','4002-02','ECR-'+pad(m)+pad(d)));
 jual(m,27,'Marketplace Online',[['Tepung Terigu 1 kg',q10(110*f*K)],['Minyak Goreng 2 L',R(5*f*K)]],'Bank','4002-04','MP-'+pad(m)+'27');
 biaya(m,1,'Hendra (pemilik ruko)','5315-02',5000000,false,'PPh 4(2)',0.10,'Sewa ruko '+BLNL[m-1],'SW-'+pad(m));
 biaya(m,15,'PT Ekspedisi Cepat','5313-02',R(1500000*f*2/1000)*1000,true,'PPh 23',0.02,'Ongkos kirim '+BLNL[m-1],'EKS/'+pad(m)+'/26');
 biaya(m,20,'PLN & penyedia internet','5322-01',1250000+R(rnd()*300)*1000,false,'',0,'Listrik & internet','PLN-'+pad(m));
 biaya(m,25,'Karyawan toko (4 orang)','5311-01',14000000,false,'PPh 21',0.01,'Gaji '+BLNL[m-1],'GJ-'+pad(m));
 if(m%3===0)biaya(m,10,'Konsultan Pajak Mitra','5317-01',5000000,true,'PPh 23',0.02,'Jasa pembukuan & pajak triwulan '+(m/3),'KPM/'+pad(m));
 if(m===7)biaya(7,15,'Panitia HUT RI warga','5409-01',2000000,false,'',0,'Sumbangan HUT RI','SMB-07');
 const mp=ds.find(x=>x.tgl===D(m,27)&&x.mitra==='Marketplace Online');if(mp)biaya(m,28,'Marketplace Online','5320-02',R(mp.total*0.05),false,'',0,'Komisi marketplace','MPF-'+pad(m));
 lain(D(m,28),'Bunga bank','Bank BCA',[['1101-02',120000,0],['5399-02',30000,0],['4511-01',0,150000]],'Bunga jasa giro (PPh final 20% dipotong bank)','KM',{bunga:150000,pphf:30000});
 {const ec=ds.filter(x=>x.cara==='Kas'&&mon(x.tgl)===m).reduce((a,x)=>a+x.total,0);if(ec)lain(D(m,29),'Pindah dana','Kas → Bank BCA',[['1101-02',ec,0],['1101-01',0,ec]],'Setor kas penjualan eceran ke bank','PD')}
 lain(D(m,28),'Biaya admin bank','Bank BCA',[['5322-05',25000,0],['1101-02',0,25000]],'Biaya administrasi bank','KK');
 if(m===5)lain(D(5,6),'Beli aset','CV Etalase Prima',[['1529-01',24000000,0],['1423-01',2640000,0],['1101-02',0,26640000]],'Rak besi & freezer','AT',{aset:{n:'Rak besi & freezer',ak:'1529-01',h:24000000,u:4,kel:'Kelompok 1 (4 th)',ppn:2640000}});
 lain(D(m,15),'Bayar pajak','Kas negara',[['1423-03',1250000,0],['1101-02',0,1250000]],'Angsuran PPh 25 '+BLNL[m-1],'KK',{pajak:'PPh 25',masa:m,ntpn:'NTPN'+String(70000000+m*1311).slice(0,8)+'25'});
}
ds.filter(x=>x.no==='ECR-0817'||x.no==='ECR-1124').forEach(x=>x.fp='Belum');
/* pelunasan pada jatuh tempo */
ds.filter(x=>(x.jenis==='Penjualan'||x.jenis==='Pembelian')&&x.cara==='Kredit').forEach(x=>{const due=addD(x.tgl,x.termin);
 let amt=x.total;if(x.no==='INV-0024')return;if(x.no==='INV-0028')amt=R(x.total/2);
 if(due<=POS)push({jenis:x.jenis==='Penjualan'?'Terima':'Bayar',tgl:due,mitra:x.mitra,ref:x.no,total:amt,rek:'Bank',no:'TRF-'+due.replace(/-/g,'').slice(2)})});
push({jenis:'Terima',tgl:'2026-01-10',mitra:'CV Maju Bersama',ref:'Saldo awal',total:18500000,rek:'Bank',no:'TRF-260110'});
push({jenis:'Bayar',tgl:'2026-01-08',mitra:'PT Sumber Pangan Nusantara',ref:'Saldo awal',total:22000000,rek:'Bank',no:'TRF-260108'});
/* setoran pajak dari hitungan buku */
const T=taxOf(ds);let komp=0;const KB=[0];for(let m=1;m<=12;m++){const kb=T.ppnK[m]-T.ppnM[m];KB[m]=Math.max(0,kb-komp);komp=Math.max(0,komp-kb)}
const st=(pj,masa,tgl,nilai)=>{if(tgl>POS||!nilai)return;push({jenis:'Lain',sub:'Bayar pajak',tgl,mitra:'Kas negara',jl:[[PAJAK_AK[pj],nilai,0],['1101-02',0,nilai]],ket:'Setor '+pj+' masa '+(masa?BLNL[masa-1]:'Desember 2025'),pre:'KK',pajak:pj,masa,ntpn:'0'+String(4821000+masa*97+pj.length*13)+'A'+pad(masa)+'B'+(pj.length+3)})};
st('PPN',0,'2026-01-28',3100000);st('PPh 21',0,'2026-01-12',140000);st('PPh 23',0,'2026-01-12',30000);st('PPh 4(2)',0,'2026-01-12',500000);
for(let m=1;m<=12;m++){st('PPN',m,D(m+1,27),KB[m]);st('PPh 21',m,D(m+1,12),T.pph21[m]);st('PPh 23',m,m===9?D(11,20):D(m+1,12),T.pph23[m]);st('PPh 4(2)',m,D(m+1,12),T.pph42[m])}
/* SPT yang sudah dilapor (contoh hasil unggah Coretax) */
const spt=[];const ecr=ds.find(x=>x.no==='ECR-0817');const okt=ds.find(x=>x.jenis==='Pembelian'&&x.tgl===D(10,9));
for(let m=1;m<=12;m++){const lpPPN=m===3?'2026-05-04':D(m+1,24),lpPPh=m===6?'2026-07-23':D(m+1,18);
 if(lpPPN<=POS){let dk=T.dppK[m],pk=T.ppnK[m],dm=T.dppM[m],pm=T.ppnM[m];
  if(m===8&&ecr){dk-=ecr.dpp;pk-=ecr.ppn}if(m===10&&okt){dm-=okt.lines.filter(l=>l.ppn).reduce((a,l)=>a+l.dpp,0);pm-=okt.ppn}
  spt.push({jenis:'SPT Masa PPN',masa:m,lapor:lpPPN,nilai:{dppK:dk,ppnK:pk,dppM:dm,ppnM:pm},bpe:'BPE-PPN-2026'+pad(m)+'-'+(4100+m),file:'SPT_PPN_'+pad(m)+'2026.xml'})}
 if(lpPPh<=POS){spt.push({jenis:'SPT Masa PPh Unifikasi',masa:m,lapor:lpPPh,nilai:{dpp23:T.dpp23[m],pph23:T.pph23[m],dpp42:T.dpp42[m],pph42:T.pph42[m],dpp22:T.dpp22[m],pph22:T.pph22[m],dpp26:T.dpp26[m],pph26:T.pph26[m],dpp:T.dpp23[m]+T.dpp42[m]+T.dpp22[m]+T.dpp26[m],pph:T.pph23[m]+T.pph42[m]+T.pph22[m]+T.pph26[m]},bpe:'BPE-UNI-2026'+pad(m)+'-'+(5200+m),file:'SPT_Unifikasi_'+pad(m)+'2026.pdf'});
  spt.push({jenis:'SPT Masa PPh 21/26',masa:m,lapor:lpPPh,nilai:{bruto:T.bruto21[m],pph:T.pph21[m]},bpe:'BPE-21-2026'+pad(m)+'-'+(6300+m),file:'SPT_PPh21_'+pad(m)+'2026.pdf'})}}
spt.push({jenis:'SPT Tahunan PPh Badan 2025',masa:0,lapor:'2026-04-24',nilai:{pkp:142500000,pph:15675000},bpe:'BPE-BDN-2025-0091',file:'SPT_Badan_2025.pdf'});
spt.forEach((s,i)=>s.id=i+1);
/* bentuk raw: buang hasil hitung */
const raw=ds.map(x=>{const y=clone(x);if(y.lines)y.lines=x.lines.map(rawLine);delete y.dpp;delete y.ppn;delete y.pph;if(y.jenis!=='Terima'&&y.jenis!=='Bayar')delete y.total;return y});
const persAwal=BR.reduce((a,b)=>a+b.awal*b.hb,0);
const sa={'1101-01':15000000,'1101-02':320000000,'1122-01':18500000,'1401-01':persAwal,'1529-02':180000000,'1530-01':-45000000,
 '2102-01':-22000000,'2191-01':-3100000,'2191-04':-140000,'2191-05':-30000,'2191-06':-500000,'3102-01':-400000000};
sa['3200-01']=-Object.values(sa).reduce((a,b)=>a+b,0);
const drafts=[
 {id:++nid,jenis:'Penjualan',tgl:'2026-12-14',no:'ECR-1214',mitra:'Pembeli umum',kat:'4002-02',cara:'Kas',termin:0,fp:'Sudah',lines:[{brg:'Beras Premium 5 kg',qty:30,harga:76000,ppn:false},{brg:'Minyak Goreng 2 L',qty:8,harga:228000,ppn:true}],src:'Form',by:'Staf toko'},
 {id:++nid,jenis:'Pembelian',tgl:'2026-12-12',no:'SPN/12/1299',mitra:'PT Sumber Pangan Nusantara',kat:'5001-01',cara:'Kredit',termin:14,lines:[{brg:'Gula Pasir 1 kg',qty:500,harga:14600,ppn:false}],src:'Scan nota',by:'Scan (dibaca otomatis 97%)'},
 {id:++nid,jenis:'Biaya',tgl:'2026-12-13',no:'BBM-1213',mitra:'SPBU',kat:'5313-02',cara:'Kas',ket:'BBM pikap antar barang',pphJ:'',pphT:0,lines:[{brg:'BBM pikap antar barang',qty:1,harga:450000,ppn:false}],src:'Form',by:'Staf toko'}];
return {v:1,coaV:2,setup:{nama:'Toko Sinar Jaya',npwp:'0123456789012345',metode:'Periodik',auto:false,pph25:1250000,bentuk:'CV'},sa,mitra:MT,barang:BR,
 aset:[{n:'Mobil pikap Grand Max',ak:'1529-02',tgl:'2024-01-15',h:180000000,u:8,kel:'Kelompok 2 (8 th)'}],docs:raw,drafts,spt,opname:null,nid,log:[{t:'2026-12-14 08:00',u:'Sistem',a:'Isi data contoh',d:'Toko Sinar Jaya 2026 (fiktif)'}]};
}
function emptyTotal(){const s=emptyState();const now=new Date();const p=n=>String(n).padStart(2,'0');
 s.setup={nama:'Usaha baru',npwp:'',metode:'Periodik',auto:false,pph25:0,bentuk:'CV',saTgl:(now.getFullYear()-1)+'-12-31'};
 s.mitra=[];s.barang=[];s.sa={};s.saInv=[];s.saRinci=[];s.pegawai=[];s.ext={mitra:{},barang:{},aset:{}};
 s.rkRules=[];s.ulang=[];s.kwExtra=[];s.petaPajak={};s.pajakTrx={};s.glMap={};s.glImp=[];s.rekon={};s.rkInit=1;s.tutup={};s.uploads=[];s.eqNote={};s.fiskal={};s.cocok={fm:[],bp:[],fmUp:{},bpUp:{}};s.bukti={};s.kursAkhir={};s.nid=0;
 s.log=[{t:now.getFullYear()+'-'+p(now.getMonth()+1)+'-'+p(now.getDate())+' '+p(now.getHours())+':'+p(now.getMinutes()),u:'Sistem',a:'Kosongkan total',d:'Semua data contoh dihapus; tinggal COA & pengaturan bawaan'}];return s}
window.__emptyTotal=()=>emptyTotal();
function emptyState(){const s=genSeed();s.docs=[];s.drafts=[];s.spt=[];s.opname=null;s.aset=[];s.log=[{t:'2026-12-14 08:00',u:'Sistem',a:'Kosongkan data',d:'Master & saldo awal tetap'}];
 s.barang.forEach(b=>b.awal=0);s.sa={'1101-01':10000000,'1101-02':90000000,'3102-01':-100000000};s.setup.nama='Usaha baru (simulasi)';return s}

/* ====== pajak per masa dari buku ====== */
const z=()=>Array(13).fill(0);
function taxOf(list){const npkp=!!(S&&S.setup&&S.setup.pkp===false);const T={dppK:z(),ppnK:z(),dppM:z(),ppnM:z(),bruto21:z(),pph21:z(),dpp23:z(),pph23:z(),dpp42:z(),pph42:z(),dpp22:z(),pph22:z(),dpp26:z(),pph26:z(),jln:z(),pend:z(),beli:z(),bunga:z()};
 list.forEach(x=>{const m=mon(x.tgl);if(+x.tgl.slice(0,4)!==Y)return;
  if(x.jenis==='Penjualan'){T.dppK[m]+=(x.dppP??x.dpp);T.ppnK[m]+=x.ppn;T.pend[m]+=x.dpp}
  if(x.jenis==='Pembelian'){T.beli[m]+=x.dpp;if(x.ppn&&!npkp){T.dppM[m]+=x.lines.filter(l=>l.ppn).reduce((a,l)=>a+(l.dppP??l.dpp),0);T.ppnM[m]+=x.ppn}}
  if(x.jenis==='Biaya'){if(x.ppn&&!npkp){T.dppM[m]+=x.lines.filter(l=>l.ppn).reduce((a,l)=>a+(l.dppP??l.dpp),0);T.ppnM[m]+=x.ppn}
   if(x.pphJ==='PPh 21'){T.bruto21[m]+=x.dpp;T.pph21[m]+=x.pph}if(x.pphJ==='PPh 23'){T.dpp23[m]+=x.dpp;T.pph23[m]+=x.pph}if(x.pphJ==='PPh 4(2)'){T.dpp42[m]+=x.dpp;T.pph42[m]+=x.pph}if(x.pphJ==='PPh 22'){T.dpp22[m]+=x.dpp;T.pph22[m]+=x.pph}if(x.pphJ==='PPh 26'){T.dpp26[m]+=x.dpp;T.pph26[m]+=x.pph}}
  if(x.aset&&x.aset.ppn&&!npkp){T.dppM[m]+=x.aset.h;T.ppnM[m]+=x.aset.ppn}
  if(x.retur){const r=x.retur;if(r.arah==='J'){T.pend[m]-=r.dpp;if(!npkp&&r.ppn){T.dppK[m]-=r.dpp;T.ppnK[m]-=r.ppn}}else{T.beli[m]-=r.dpp;if(!npkp&&r.ppn){T.dppM[m]-=r.dpp;T.ppnM[m]-=r.ppn}}}
  if(x.um&&x.um.ppn&&!npkp){const s=x.um.pakai?-1:1;if(x.um.arah==='J'){T.dppK[m]+=s*x.um.dpp;T.ppnK[m]+=s*x.um.ppn}else{T.dppM[m]+=s*x.um.dpp;T.ppnM[m]+=s*x.um.ppn}}
  if(x.jualAset&&+x.jualAset.ppn&&!npkp){T.dppK[m]+=+x.jualAset.harga;T.ppnK[m]+=+x.jualAset.ppn}
  if(x.sub==='Jurnal universal'&&window.__taxUni)window.__taxUni(x,T,m,npkp);
  PajakInti.tambahRekap(x,T,m,npkp);T.jln[m]+=PajakInti.ppnJln(x);
  if(x.bunga)T.bunga[m]+=x.bunga});return T}

/* ====== JURNAL OTOMATIS ====== */
const rekAk=c=>c==='Kas'?'1101-01':/^1101-\d\d$/.test(c||'')?c:'1101-02';
const rekDoc=x=>x.cara==='Bank'&&x.rekB?x.rekB:rekAk(x.cara);
function jurnalDocLama(x,fifo){const L=[];const npkp=!!(S&&S.setup&&S.setup.pkp===false);
 const kasAk=x.cara==='Kas'||x.cara==='Bank'?rekDoc(x):x.jenis==='Penjualan'?'1122-01':'2102-01';
 if(x.jenis==='Penjualan'){L.push([kasAk,x.total,0]);L.push([x.kat||'4002-01',0,x.dpp+(x.pot||0)]);if(x.pot)L.push(['4012-01',x.pot,0]);if(x.ppn)L.push(['2191-01',0,x.ppn]);if(fifo&&x.hpp)L.push(['5001-05',x.hpp,0],['1401-01',0,x.hpp])}
 else if(x.jenis==='Pembelian'){const pt=fifo?0:(x.pot||0);L.push([akBeli(x,fifo),x.dpp+pt+(npkp?x.ppn||0:0),0]);if(pt)L.push([akPotBeli(x),0,pt]);if(x.ppn&&!npkp)L.push(['1423-01',x.ppn,0]);L.push([kasAk,0,x.total])}
 else if(x.jenis==='Biaya'){const ka=x.cara==='Kredit'?'2102-01':rekDoc(x);L.push([x.kat,x.dpp+(npkp?x.ppn||0:0),0]);if(x.ppn&&!npkp)L.push(['1423-01',x.ppn,0]);if(x.pph)L.push(x.pph<0?[PPH_AK[x.pphJ],-x.pph,0]:[PPH_AK[x.pphJ],0,x.pph]);L.push([ka,0,x.total])}
 else if(x.jenis==='Terima'){const s=+x.selisih||0,pp=+x.pphPel||0;L.push([rekAk(x.rek),x.total+s-pp,0]);if(pp)L.push([x.pphPelJ==='PPh 22'?'1423-04':'1423-05',pp,0]);L.push(['1122-01',0,x.total]);if(s>0)L.push(['4501-01',0,s]);if(s<0)L.push(['5421-01',-s,0])}
 else if(x.jenis==='Bayar'){const s=+x.selisih||0;L.push(['2102-01',x.total,0]);if(s>0)L.push(['5421-01',s,0]);if(s<0)L.push(['4501-01',0,-s]);L.push([rekAk(x.rek),0,x.total+s])}
 else if(x.retur){const r=x.retur;const lw=r.sel==='potong'?(r.arah==='J'?'1122-01':'2102-01'):rekAk(r.sel);
  if(r.arah==='J'){L.push(['4011-01',r.dpp,0]);if(r.ppn)L.push(['2191-01',r.ppn,0]);L.push([lw,0,r.dpp+r.ppn]);if(fifo&&x.hpp)L.push(['1401-01',x.hpp,0],['5001-05',0,x.hpp])}
  else{L.push([lw,r.dpp+r.ppn,0]);L.push([akRetur(r,fifo),0,r.dpp+(npkp?r.ppn:0)]);if(r.ppn&&!npkp)L.push(['1423-01',0,r.ppn])}}
 else if(x.jualAset){const j=x.jualAset;const inf=asetJual(j.key,x.tgl);if(inf){const h=+j.harga||0,p=+j.ppn||0;const lr=R(h-inf.nb);
  if(h+p)L.push([rekAk(j.rek||'Bank'),h+p,0]);if(inf.ak)L.push([susutAk(inf.a.ak)[1],inf.ak,0]);if(lr<0)L.push(['5405-01',-lr,0]);L.push([inf.a.ak,0,inf.a.h]);if(p)L.push(['2191-01',0,p]);if(lr>0)L.push(['4503-01',0,lr])}}
 else{(x.jl||[]).forEach((j,i)=>L.push([window.__uniAk?window.__uniAk(x,i,j[0],fifo):j[0],+j[1]||0,+j[2]||0]));if(fifo&&x.mv&&x.hpp)L.push(['5001-05',x.hpp,0],['1401-01',0,x.hpp])}
 return L.filter(l=>l[1]||l[2]).map(([a,d,k])=>({a,d,k}));}
/* ====== MESIN JURNAL UNIVERSAL (2026-12-18): satu mesin untuk semua cara input ======
   - rumus PPN satu tempat: ppnHitung (form jual/beli/biaya, valas, scan, upload Excel, form universal, aset)
   - Jual/Beli/Biaya diubah ke baris jurnal universal (uniDari) lalu diposting uniMesin, sama dengan form universal
   - jurnalDocLama disimpan hanya untuk uji pembanding */
const UNI_KODE={'0.11':'nl12','0.12':'p12','0.11p':'p11','0.1':'p10'};
const kodeDariPar=(t,f)=>t===12&&Math.abs(f-11/12)<1e-9?'0.11':t===12&&f>=1?'0.12':t===11&&f>=1?'0.11p':t===10&&f>=1?'0.1':'';
function uniPpnK(tgl,dpp,k){const tl=UNI_KODE[k];return tl?ppnHitung(dpp,ppnPar({tgl:tgl||''},{tarifL:tl})).ppn:R(dpp*(+k||0))}
const ppnTgl=(tgl,dpp)=>ppnHitung(dpp,ppnPar({tgl:tgl||POS},{})).ppn;
const UNI_CFG={lama:false};
function uniMesin(u){const npkp=!!(S&&S.setup&&S.setup.pkp===false);const nmA=a=>COA[a]?COA[a][0]:a;const pAk=j=>PPH_AK[j];
 const cur=u.cur||'IDR';const fxOn=cur!=='IDR';const kurs=fxOn?(+u.kurs||0):1,kursP=fxOn?((+u.kursP)||kurs):1;
 const jl=[],jlm=[];let sD=0,sK=0,vD=0,vK=0;const push=(a,d,k,m,fv)=>{if(!(d||k))return;jl.push([a,R(d),R(k)]);if(fxOn&&fv){m.fx=Math.round(fv*100)/100;m.kurs=m.auto==='PPN'||m.auto==='PPh'?kursP:kurs;m.kursP=kursP;if(d)vD+=fv;else vK+=fv}jlm.push(m);sD+=R(d);sK+=R(k)};
 (u.ul||[]).forEach(l=>{const B=BRG.find(b=>b.n===l.brg);const nilai=+l.nilai||0;const rpN=l.rp!=null?l.rp:R(nilai*kurs),dppP=l.dppP!=null?l.dppP:R(nilai*kursP);
  const ppnV=l.ppnT&&!(npkp&&l.dk==='K')?nilai*l.ppnT:0,pphV=l.pphJ&&l.pphT?nilai*l.pphT:0;
  const ppn=l.ppnRp!=null?l.ppnRp:ppnV?uniPpnK(u.tgl,dppP,l.ppnK||String(l.ppnT)):0,pph=l.pphRp!=null?l.pphRp:R(dppP*(pphV?l.pphT:0));
  const base={ket:l.ket,brg:l.brg,qty:l.qty||'',sat:B?B.sat:'',harga:l.harga||'',dpp:dppP,ppnT:l.ppnT||'',ppn:ppn||'',pphJ:l.pphJ,pphT:l.pphT||'',pph:pph||'',tag:l.tag,dk:l.dk,jns:l.jns||'',kop:l.kop||''};
  if(l.dk==='D'){push(l.a,rpN+(npkp?ppn:0),0,base,nilai+(npkp?ppnV:0));if(ppn&&!npkp)push('1423-01',ppn,0,{ket:'PPN masukan '+(l.ket||nmA(l.a)),dpp:dppP,ppnT:l.ppnT,ppn,tag:l.tag,auto:'PPN',side:'M',jln:!!l.jln},ppnV);if(ppn&&l.jln)push('2191-09',0,ppn,{ket:'PPN JLN dipungut sendiri atas '+(l.ket||nmA(l.a)),dpp:dppP,ppnT:l.ppnT,ppn,tag:l.tag,auto:'PPN',side:'JLN'},ppnV);if(pph)push(pAk(l.pphJ),0,pph,{ket:l.pphJ+' dipotong atas '+(l.ket||nmA(l.a)),dpp:dppP,pphJ:l.pphJ,pphT:l.pphT,pph,tag:l.tag,auto:'PPh',side:'pot',kop:l.kop||''},pphV)}
  else{push(l.a,0,rpN,base,nilai);if(ppn)push('2191-01',0,ppn,{ket:'PPN keluaran '+(l.ket||nmA(l.a)),dpp:dppP,ppnT:l.ppnT,ppn,tag:l.tag,auto:'PPN',side:'K'},ppnV);if(pph)push(l.pphJ==='PPh 22'?'1423-04':l.pphJ==='PPh 23'?'1423-05':'1423-02',pph,0,{ket:l.pphJ+' dipotong pihak lain atas '+(l.ket||nmA(l.a)),dpp:dppP,pphJ:l.pphJ,pphT:l.pphT,pph,tag:l.tag,auto:'PPh',side:'dipot',kop:l.kop||''},pphV)}});
 (u.extra||[]).forEach(([a,d,k,m])=>push(a,d,k,Object.assign({},m),0));
 const lw=u.lawan;if(lw&&Math.abs(sD-sK)>=1){const dif=sD-sK;const fv=Math.abs(vD-vK);push(lw,dif<0?-dif:0,dif>0?dif:0,{ket:'Penyeimbang · '+nmA(lw),auto:'Lawan'},fv);if(fxOn&&fv){const m=jlm[jlm.length-1];m.kurs=Math.round(Math.abs(dif)/fv*100)/100}}
 return {jl,jlm}}
/* dokumen form (sudah dihitung calc) -> dokumen jurnal universal (nilai Rp & pajak dari calc) */
/* akun pembelian: metode perpetual selalu ke persediaan; selain itu mengikuti jenis transaksi yang tersimpan di dokumennya (jt, kat) */
function akBeli(x,fifo){return fifo?'1401-01':x&&x.jt&&x.kat&&COA[x.kat]?x.kat:'5001-01'}
/* golongan barang (barang.gol) untuk usaha manufaktur: tiap golongan punya akun persediaan dan akun pembelian sendiri.
   Tanpa golongan = barang dagangan. Metode perpetual belum memisahkan golongan. */
const GOL_BRG={baku:['1402-01','5022-01','Bahan baku'],penolong:['1402-02','5022-03','Bahan penolong'],kemasan:['1402-03','5022-04','Bahan kemasan'],jadi:['1404-01','5001-01','Barang jadi']};
const AK_BAHAN=['1402-01','1402-02','1402-03','1404-01'];/* akun persediaan selain barang dagangan */
const akBarang=b=>{const g=b&&GOL_BRG[b.gol];return g&&!/^(FIFO|Average)$/.test(S.setup.metode)?g[0]:'1401-01'};
const isBahan=n=>/^1402/.test(akBarang(BRG.find(b=>b.n===n)));
const nilaiPers=(L,hb)=>{const o={};L.forEach(b=>{const a=akBarang(b);o[a]=(o[a]||0)+(+b.awal||0)*(+hb(b)||0)});return o};
const PERS_LAMA={};
/* saldo awal yang masih menumpuk di 1401-01 dipindah ke akun bahan sesuai golongan barangnya; totalnya sama */
function saBahan(sa){const N=nilaiPers(BRG,b=>b.hbA??b.hb);let o=sa;AK_BAHAN.forEach(a=>{const v=R(N[a]||0),ada=o['1401-01']||0;if(v>0&&!o[a]&&ada>=v-1){o={...o,[a]:Math.min(v,ada),'1401-01':ada-Math.min(v,ada)}}});return o}
/* harga pokok barang jadi = biaya produksi sebenarnya di buku (bahan terpakai, upah, biaya pabrik, barang dalam proses) dibagi hasil produksi.
   Hasil produksi per barang = terjual + sisa - awal - dibeli. Beberapa barang jadi berbagi biaya menurut jumlah x harga pokok di master. */
function hitungJadi(items,J,ds){const n=re=>J.reduce((t,j)=>re.test(j.a)?t+j.d-j.k:t,0),FG=items.filter(i=>akBarang(BRG.find(b=>b.n===i.n))==='1404-01'),hb=i=>+(BRG.find(b=>b.n===i.n)||{}).hb||0;
 const P={bahan:n(/^50(2|3)/),tk:n(/^5050/),pabrik:n(/^50(5[1-9]|6)/),wipAwal:n(/^5090/),wipAkhir:-n(/^5099/),items:[]};
 /* nota yang akunnya belum sejalan dengan golongan barangnya tetap dihitung menurut barangnya */
 const np=S.setup.pkp===false,geser=(L,bhn,sg)=>(L||[]).forEach(l=>{if(BRG.some(b=>b.n===l.brg)&&isBahan(l.brg)!==bhn)P.bahan+=(bhn?-1:1)*sg*(l.dpp+(np?+l.ppn||0:0))});
 ds.forEach(x=>{if(x.jenis==='Pembelian')geser(x.lines,/^5022/.test(akBeli(x)),1);else if(x.retur&&x.retur.arah!=='J')geser(x.retur.lines,akRetur(x.retur)==='5029-01',-1)});
 P.total=P.bahan+P.tk+P.pabrik+P.wipAwal-P.wipAkhir;
 FG.forEach(i=>{i.qty=Math.max(0,i.qty);i.prod=Math.max(0,i.jual+i.qty-i.awal-i.beli)});
 const W=FG.reduce((t,i)=>t+i.prod*hb(i),0),U=FG.reduce((t,i)=>t+i.prod,0),bagi=P.total>0&&U>0;P.unit=U;
 FG.forEach(i=>{const b=BRG.find(z=>z.n===i.n);i.biaya=!i.prod?0:bagi?P.total*(W?i.prod*hb(i)/W:i.prod/U):i.prod*hb(i);const q=i.awal+i.beli+i.prod;if(q)i.avg=(i.awal*(b.hbA??b.hb)+i.vb+i.biaya)/q;
  i.buku=q-i.jual;i.nilai=R(i.qty*i.avg);if(i.prod)P.items.push({n:i.n,sat:i.sat,unit:i.prod,biaya:i.biaya,per:i.biaya/i.prod})});P.nyata=bagi;return P}
/* penutupan persediaan (periodik) per golongan: awal ke HPP, akhir ke neraca. Barang jadi terakhir, karena nilainya menunggu bahan dan barang dalam proses */
function tutupStok(cut,op,items,add,J,ds){let prod=null;const sa=saBahan(SA),vjp='JP 9'+cut.slice(5,7)+'/'+cut.slice(8)+'/'+cut.slice(5,7)+'/'+Y;
 const tutupWip=()=>{if(!op||op.wip==null||op.wip==='')return;const v=J.reduce((t,j)=>j.a==='1403-01'?t+j.d-j.k:t,0),w=+op.wip||0;
  if(v)add(cut,vjp,'Tutup barang dalam proses awal (periodik)','JP',[{a:'5090-01',d:v>0?v:0,k:v<0?-v:0},{a:'1403-01',d:v<0?-v:0,k:v>0?v:0}]);
  if(w)add(cut,vjp,'Barang dalam proses akhir (stok opname '+fd(op.tgl)+')','JP',[{a:'1403-01',d:w,k:0},{a:'5099-01',d:0,k:w}])};
 const gol=['1401-01',...AK_BAHAN].filter(a=>a==='1401-01'||BRG.some(b=>akBarang(b)===a)).map(a=>{const bhn=/^1402/.test(a),jadi=a==='1404-01';if(jadi){tutupWip();prod=hitungJadi(items,J,ds)}const B=new Set(BRG.filter(b=>akBarang(b)===a).map(b=>b.n)),I=items.filter(i=>B.has(i.n));
  const paB=R(nilaiPers(BRG,b=>b.hbA??b.hb)[a]||0),pa=TahunBuku.turunan(S)&&Math.abs(paB-(sa[a]||0))>=1?paB:sa[a]||0,akhir=I.reduce((s,i)=>s+i.nilai,0),nm=bhn||jadi?' '+Object.values(GOL_BRG).find(g=>g[0]===a)[2].toLowerCase():'';
  if(pa)add(cut,vjp,'Tutup persediaan awal'+nm+' (periodik)','JP',[{a:bhn?'5021-01':'5008-01',d:pa,k:0},{a,d:0,k:pa}]);
  if(akhir)add(cut,vjp,'Persediaan akhir'+nm+(op?' (stok opname '+fd(op.tgl)+' × harga rata-rata)':' (saldo buku × harga rata-rata)'),'JP',[{a,d:akhir,k:0},{a:bhn?'5032-01':'5009-01',d:0,k:akhir}]);
  return {a,awal:pa,beli:I.reduce((s,i)=>s+(i.vb||0)+(i.biaya||0),0),akhir}});
 if(!prod)tutupWip();return {gol,prod}}
/* retur mengikuti akun pembelian nota asalnya */
const akRetur=(r,fifo)=>fifo?'1401-01':/^5022/.test(akBeli(((S&&S.docs)||[]).find(d=>d.id===r.refId)))?'5029-01':'5001-03';
const akPotBeli=x=>/^5022/.test(akBeli(x))?'5022-07':'5001-04';
function uniDari(x,fifo){const J=x.jenis;
 const lawan=J==='Biaya'?(x.cara==='Kredit'?'2102-01':rekDoc(x)):x.cara==='Kas'||x.cara==='Bank'?rekDoc(x):J==='Penjualan'?'1122-01':'2102-01';
 const dk=J==='Penjualan'?'K':'D';const a0=J==='Pembelian'?akBeli(x,fifo):J==='Penjualan'?(x.kat||'4002-01'):x.kat;
 const pt=J==='Penjualan'||(J==='Pembelian'&&!fifo)?(x.pot||0):0;
 const ul=(x.lines||[]).map((l,i)=>({src:i,a:a0,dk,jns:window.__jenisOf?window.__jenisOf(a0,l.brg):'',brg:J==='Biaya'?'':l.brg,ket:J==='Biaya'?l.brg:'',qty:l.qty,harga:l.harga,nilai:l.dppV??l.dpp,
  rp:l.dpp+(pt?(l.pot||0):0),dppP:l.dppP??l.dpp,ppnRp:l.ppn||0,pphRp:0,ppnT:l.ppn?(l.tarifP||0)/100:'',ppnK:l.ppn?kodeDariPar(l.tarifP,l.dppF):'',pphJ:'',pphT:0}));
 if(J==='Biaya'&&x.pph&&ul.length){const L=ul[ul.length-1];L.pphRp=x.pph;L.pphJ=x.pphJ;L.pphT=x.pphT}
 const extra=[];if(pt)extra.push(J==='Penjualan'?['4012-01',pt,0,{ket:'Potongan penjualan',auto:'Potongan'}]:[akPotBeli(x),0,pt,{ket:'Potongan pembelian',auto:'Potongan'}]);
 if(J==='Penjualan'&&fifo&&x.hpp)extra.push(['5001-05',x.hpp,0,{ket:'Harga pokok penjualan',auto:'HPP'}],['1401-01',0,x.hpp,{ket:'Harga pokok penjualan',auto:'HPP'}]);
 return {asal:J,id:x.id,tgl:x.tgl,mitra:x.mitra,no:x.no,ket:x.ket||'',cur:'IDR',lawan,lawanDulu:J==='Penjualan',ul,extra}}
/* jurnal dokumen form lewat mesin universal; baris akun yang sama digabung seperti satu voucher */
function jurnalUni(x,fifo){const u=uniDari(x,fifo);const r=uniMesin(u);
 const rank=m=>m.auto==='Lawan'?(u.lawanDulu?0:9):!m.auto?1:m.auto==='Potongan'?2:m.auto==='PPN'?3:m.auto==='PPh'?4:5;
 const idx=r.jl.map((j,i)=>i).sort((p,q)=>rank(r.jlm[p])-rank(r.jlm[q])||p-q);const out=[];
 idx.forEach(i=>{const [a,d,k]=r.jl[i];const s=d?'D':'K',rk=rank(r.jlm[i]);const e=out.find(o=>o.a===a&&o.s===s&&o.rk===rk);if(e){e.d+=d;e.k+=k}else out.push({a,d,k,s,rk})});
 return out.filter(l=>l.d||l.k).map(({a,d,k})=>({a,d,k}))}
function jurnalDoc(x,fifo){if(!UNI_CFG.lama&&x.lines&&(x.jenis==='Penjualan'||x.jenis==='Pembelian'||x.jenis==='Biaya'))return jurnalUni(x,fifo);return jurnalDocLama(x,fifo)}

const PRE={Penjualan:'PJ',Pembelian:'PB',Biaya:'BY',Terima:'KM',Bayar:'KK'};
/* FIFO: lapisan harga per barang, HPP per baris penjualan */
function fifoRun(list,cut){const lay={};BRG.forEach(b=>lay[b.n]=b.lapis?clone(b.lapis):b.awal>0?[{q:b.awal,c:b.hbA??b.hb}]:[]);const hpp={},lc={};const avg=S.setup.metode==='Average';
 const ambil=(L,need,uc)=>{let cost=0;if(uc!=null)for(const t of L){if(need<=0)break;if(Math.abs(t.c-uc)<0.5){const u=Math.min(t.q,need);cost+=u*t.c;t.q-=u;need-=u}}
  while(need>0&&L.length){const t=L[0];const u=Math.min(t.q,need);cost+=u*t.c;t.q-=u;need-=u;if(t.q<=1e-9)L.shift()}for(let k=L.length-1;k>=0;k--)if(L[k].q<=1e-9)L.splice(k,1);return {cost,need}};
 list.filter(x=>x.tgl<=cut&&(x.jenis==='Pembelian'||x.jenis==='Penjualan'||x.retur||x.mv)).forEach(x=>{
  if(x.mv){x.mv.forEach(m=>{const L=lay[m.brg];if(!L)return;if(m.dir==='in'){if(avg&&L.length){const t=L[0];const nq=t.q+m.qty;t.c=nq>0?(t.q*t.c+m.v)/nq:t.c;t.q=nq}else L.push({q:m.qty,c:m.v/m.qty})}
   else{const a=ambil(L,m.qty,null);let cost=a.cost;if(a.need>0){const b=BRG.find(z=>z.n===m.brg);cost+=a.need*(b?b.hb:0)}if(m.sale)hpp[x.id]=(hpp[x.id]||0)+R(cost)}});return}
  if(x.retur){const r=x.retur;let tot=0;const o=r.arah==='J'?list.find(d=>d.id===r.refId):null;
   (r.lines||[]).forEach(l=>{const L=lay[l.brg];if(!L||!(+l.qty>0))return;
    if(r.arah==='J'){const z=o&&lc[o.id+'|'+l.brg];const c=z&&z.q?z.c/z.q:((BRG.find(b=>b.n===l.brg)||{}).hb||0);tot+=c*l.qty;
     if(avg&&L.length){const t=L[0];const nq=t.q+ +l.qty;t.c=nq>0?(t.q*t.c+c*l.qty)/nq:t.c;t.q=nq}else L.push({q:+l.qty,c})}
    else ambil(L,+l.qty,avg?null:(l.dpp+(S.setup.pkp===false?+l.ppn||0:0))/l.qty)});
   if(r.arah==='J')hpp[x.id]=R(tot);return}
  x.lines.forEach(l=>{const L=lay[l.brg];if(!L)return;
  if(x.jenis==='Pembelian'){const np=S&&S.setup&&S.setup.pkp===false;const cost=l.dpp+(np?+l.ppn||0:0);if(avg&&L.length){const t=L[0];const nq=t.q+(+l.qty||0);t.c=nq>0?(t.q*t.c+cost)/nq:t.c;t.q=nq}else L.push({q:+l.qty,c:l.qty?cost/l.qty:0})}
  else{const a=ambil(L,+l.qty,null);let cost=a.cost;if(a.need>0){const b=BRG.find(z=>z.n===l.brg);cost+=a.need*(b?b.hb:0)}hpp[x.id]=(hpp[x.id]||0)+R(cost);
   const k=x.id+'|'+l.brg;lc[k]=lc[k]||{q:0,c:0};lc[k].q+=+l.qty;lc[k].c+=cost}})});
 return {lay,hpp}}

function depM(a,y,m){if(a.sold){const sy=+a.sold.slice(0,4),sm=+a.sold.slice(5,7);if(y>sy||(y===sy&&m>=sm))return 0}const mt=a.mt||(S&&S.setup&&S.setup.susut)||'GL';const ay=+a.tgl.slice(0,4),am=+a.tgl.slice(5,7);if(y<ay||(y===ay&&m<am))return 0;
 if(mt!=='SM'){const n=(y-ay)*12+m-am;return n<a.u*12?a.h/a.u/12:0}
 const r=Math.min(1,2/a.u);let bv=a.h;for(let yy=ay;yy<y;yy++){const mm=yy===ay?13-am:12;bv-=bv*r*mm/12}
 const n=(y-ay)*12+m-am;if(n>=a.u*12)return 0;return bv*r/12}
window.__depM=depM;
function asetJual(key,tgl){const a=ASET.find(z=>z.n+'|'+z.tgl===key);if(!a)return null;const b={...a,sold:null};const ty=+tgl.slice(0,4),tm=+tgl.slice(5,7);let ak=0;
 for(let y=+a.tgl.slice(0,4);y<=ty;y++)for(let m=1;m<=12;m++){if(y===ty&&m>=tm)break;ak+=R(depM(b,y,m))}return {a,ak:R(ak),nb:R(a.h-ak)}}
function susut(cut){const out=[];for(let m=1;m<=12;m++){const end=D(m,lastDay(m));if(end>cut)break;
  let v=0;const g={};ASET.forEach(a=>{const d=R(depM(a,Y,m));if(!d)return;v+=d;const [b,k]=susutAk(a.ak),o=g[b+k]=g[b+k]||{b,k,v:0};o.v+=d});
  const P=Object.values(g).sort((p,q)=>p.b<q.b?-1:1);if(v)out.push({m,tgl:end,v,L:[...P.map(o=>({a:o.b,d:o.v,k:0})),...P.map(o=>({a:o.k,d:0,k:o.v}))]})}return out}
/* saldo awal lama menumpuk semua akumulasi di 1530-01: dibagi per kelompok menurut daftar aset, sisanya tetap di 1530-01, totalnya sama */
function saSusut(sa){let sisa=-(sa['1530-01']||0);if(sisa<=0||Object.keys(sa).some(a=>sa[a]&&/^(1530-0[234]|1524-01)$/.test(a)))return sa;
 const t=S.setup.saTgl||(Y-1)+'-12-31',cy=+t.slice(0,4),cm=+t.slice(5,7),o={...sa};
 (S.aset||[]).forEach(a=>{const k=susutAk(a.ak)[1];if(k==='1530-01')return;let n=0;for(let y=+a.tgl.slice(0,4);y<=cy;y++)for(let m=1;m<=12&&y*100+m<=cy*100+cm;m++)n+=R(depM(a,y,m));
  n=Math.min(n,sisa);if(n>0){o[k]=(o[k]||0)-n;sisa-=n}});
 if(sisa)o['1530-01']=-sisa;else delete o['1530-01'];return o}

function engine(cut){
 const J=[];const add=(tgl,vch,ket,src,L)=>L.forEach(l=>J.push({tgl,vch,ket,src,a:l.a,d:l.d,k:l.k}));
 add(Y+'-01-01','SA','Saldo awal',null,Object.entries(saSusut(saBahan(SA))).filter(([a,v])=>v).map(([a,v])=>({a,d:v>0?v:0,k:v<0?-v:0})));
 const ds=docs.filter(x=>x.tgl<=cut);
 ds.forEach(x=>add(x.tgl,x.vch,x.jenis==='Lain'?x.ket:x.jenis+' · '+x.mitra+(x.ket?' · '+x.ket:''),x,x.J));
 susut(cut).forEach((s,i)=>add(s.tgl,'JP '+String(i+1).padStart(3,'0')+'/'+s.tgl.slice(8)+'/'+s.tgl.slice(5,7)+'/'+Y,'Penyusutan aset tetap '+BLNL[s.m-1],'JP',s.L));
 const fifo=S.setup.metode==='FIFO'||S.setup.metode==='Average';
 const q={};BRG.forEach(b=>{q[b.n]={awal:+b.awal||0,beli:0,jual:0,vb:0}});
 ds.forEach(x=>{if(x.jenis==='Pembelian')x.lines.forEach(l=>{if(q[l.brg]){q[l.brg].beli+=+l.qty;q[l.brg].vb+=l.dpp+(S.setup.pkp===false?+l.ppn||0:0)}});if(x.jenis==='Penjualan')x.lines.forEach(l=>{if(q[l.brg])q[l.brg].jual+=+l.qty})});
 ds.forEach(x=>{if(x.retur)(x.retur.lines||[]).forEach(l=>{const o=q[l.brg];if(!o)return;if(x.retur.arah==='J')o.jual-=+l.qty;else{o.beli-=+l.qty;o.vb-=l.dpp+(S.setup.pkp===false?+l.ppn||0:0)}})});
 ds.forEach(x=>{if(x.mv)x.mv.forEach(m=>{const o=q[m.brg];if(!o)return;if(m.dir==='in'){o.beli+=m.qty;o.vb+=m.v}else o.jual+=m.qty})});
 const OPN=TahunBuku.daftarOpname(S).filter(o=>o.tgl<=cut),op=OPN[OPN.length-1]||null;/* mutasi satu barang sesudah tanggal t, termasuk retur dan pindah stok */const gerak=(n,t)=>ds.reduce((s,x)=>{if(x.tgl<=t)return s;const j=L=>(L||[]).reduce((a,l)=>l.brg===n?a+ +l.qty:a,0);if(x.jenis==='Pembelian')s+=j(x.lines);if(x.jenis==='Penjualan')s-=j(x.lines);if(x.retur)s+=(x.retur.arah==='J'?1:-1)*j(x.retur.lines);(x.mv||[]).forEach(m=>{if(m.brg===n)s+=(m.dir==='in'?1:-1)*m.qty});return s},0);
 let items;
 if(fifo){const F=fifoRun(ds,cut);items=BRG.map(b=>{const o=q[b.n];const L=F.lay[b.n]||[];const qty=L.reduce((a,t)=>a+t.q,0),nilai=R(L.reduce((a,t)=>a+t.q*t.c,0));return {n:b.n,sat:b.sat,awal:o.awal,beli:o.beli,jual:o.jual,qty:o.awal+o.beli-o.jual,avg:qty?nilai/qty:b.hb,nilai,fisik:null}})}
 else items=BRG.map(b=>{const o=q[b.n];let qty=o.awal+o.beli-o.jual;const avg=(o.awal+o.beli)?(o.awal*(b.hbA??b.hb)+o.vb)/(o.awal+o.beli):b.hb;let fisik=null;
  const oB=OPN.filter(o=>o.qty[b.n]!=null&&o.qty[b.n]!=='').pop();if(oB){fisik=+oB.qty[b.n];qty=fisik+gerak(b.n,oB.tgl)}
  return {n:b.n,sat:b.sat,awal:o.awal,beli:o.beli,jual:o.jual,vb:o.vb,qty,buku:o.awal+o.beli-o.jual,avg,nilai:R(qty*avg),fisik}});
 const {gol,prod}=fifo?{gol:[],prod:null}:tutupStok(cut,op,items,add,J,ds);
 const akhir=items.reduce((a,i)=>a+i.nilai,0);
 const bal=new Proxy({},Z0);J.forEach(j=>{bal[j.a]=(bal[j.a]||0)+j.d-j.k});
 const g=pre=>Object.keys(bal).filter(a=>a.startsWith(pre)).reduce((s,a)=>s+bal[a],0);
 const pj=-g('40');const hpp=g('50');const beban=g('53');const lain=-g('4')-g('5')-(pj-hpp-beban);
 const L={pj,hpp,kotor:pj-hpp,beban,usaha:pj-hpp-beban,lain,laba:pj-hpp-beban+lain};
 const aset=g('1'),liab=-g('2'),ekuitas=-g('3')+L.laba;
 return {J,bal,g,L,items,gol,prod,akhir,aset,liab,ekuitas,cut,ds,fifo,op};
}
const cutOf=m=>m>=mon(POS)?POS:D(m,lastDay(m));
const setoranDes=()=>{const L=S.docs.filter(x=>x.tgl&&x.tgl.slice(0,4)===String(Y+1)&&x.tgl<=HARI);
 return L.filter(x=>x.sub==='Bayar pajak'&&+x.masa===0&&x.pajak!=='PPh 29').map(x=>({pajak:x.pajak,masa:12,tgl:x.tgl,nilai:calc(clone(x)).total,ntpn:x.ntpn||''})).concat(PajakInti.setoranJurnal(L).filter(s=>s.masa===0&&s.pajak!=='PPh 29').map(s=>({...s,masa:12})))};
const geser=t=>{const h=new Date(t+'T00:00:00').getDay();return h===6?addD(t,2):h===0?addD(t,1):t};
const due15=m=>geser(D(m+1,15)),due20=m=>geser(D(m+1,20)),dueEnd=m=>geser(D(m+1,lastDay(m+1)));
const bulanTelat=(due,tgl)=>{if(!tgl||tgl<=due)return 0;const [y,m,d]=due.split('-').map(Number),[Y1,M1,D1]=tgl.split('-').map(Number);return Math.min(24,Math.max(1,(Y1-y)*12+M1-m+(D1>d?1:0)))};
/* ss: setoran [{tgl,nilai}]. bayar = bunga atas yang sudah disetor telat, sisa = bunga atas yang belum disetor sampai hari ini */
const bungaSetor=(wajib,due,ss,hari=HARI)=>{const KMK=PajakInti.tarifKMK(due).v;let sisa=wajib,bayar=0,blnBayar=0;[...ss].sort((a,b)=>a.tgl<b.tgl?-1:1).forEach(s=>{const v=Math.min(sisa,s.nilai),b=v>0?bulanTelat(due,s.tgl):0;bayar+=v*KMK*b;blnBayar=Math.max(blnBayar,b);sisa-=v});
 const kurang=sisa>1000?sisa:0,bln=kurang?bulanTelat(due,hari):0;return {bayar:R(bayar),sisa:R(kurang*KMK*bln),kurang,bln,blnBayar}};
const dueSPT=(j,m)=>j==='SPT Masa PPN'?dueEnd(m):j.startsWith('SPT Masa')?due20(m):(''+TAHUN.Y+'-04-30');
const fill=(arr,src)=>{arr.length=0;src.forEach(x=>arr.push(x))};
const fillObj=(o,src)=>{Object.keys(o).forEach(k=>delete o[k]);Object.assign(o,src)};

/* saldo akhir tahun y sebagai saldo awal tahun berikutnya; memakai mesin yang sama, tanpa menyimpan apa pun */
function tutupTahun(book,y){const lama=[S,Y,POS];let h;
 try{Y=y;POS=y+'-12-31';S=TahunBuku.sajikan(clone(book),y,tutupTahun);rebuild();
  const B=badan(POS),E=B.E,sa={};Object.entries(E.bal).forEach(([a,v])=>{if(/^[123]/.test(a)&&Math.abs(v)>=.5)sa[a]=v});
  const ld=(sa['3200-01']||0)+(sa['3200-02']||0)+Object.entries(E.bal).reduce((s,[a,v])=>/^[123]/.test(a)?s:s+v,0);delete sa['3200-02'];if(Math.abs(ld)>=.5)sa['3200-01']=ld;else delete sa['3200-01'];
  const lunas={};docs.filter(p=>p.jenis==='Terima'||p.jenis==='Bayar').forEach(p=>{const k=p.jenis+'|'+p.ref;lunas[k]=(lunas[k]||0)+p.total});
  const saInv=[];(S.saInv||[]).slice().sort((a,b)=>String(a.tgl).localeCompare(String(b.tgl))).forEach(n=>{const j=n.j==='Piutang'?'Terima':'Bayar';let v=+n.v||0;[j+'|'+n.no,j+'|Saldo awal'].forEach(k=>{const p=Math.min(v,lunas[k]||0);if(p>0){v-=p;lunas[k]-=p}});if(v>.5)saInv.push({...n,v})});
  docs.filter(x=>x.cara==='Kredit'&&x.total-(x.lunas||0)>.5).forEach(x=>saInv.push({j:x.jenis==='Penjualan'?'Piutang':'Utang',mitra:x.mitra,no:x.no,tgl:x.tgl,v:x.total-(x.lunas||0)}));
  const lapis=E.fifo?fifoRun(docs,POS).lay:{},barang={};E.items.forEach(i=>{barang[i.n]={awal:i.qty,...(i.qty>0?{hb:i.nilai/i.qty}:{}),...(lapis[i.n]?{lapis:lapis[i.n]}:{})}});
  let lb=+((S.setup.saPajak||{}).ppnLb)||0;for(let m=1;m<=12;m++)lb=Math.max(0,lb-(TX.ppnK[m]-TX.ppnM[m]));
  const rugi={};let pakai=B.komp;Object.entries((S.setup.saPajak||{}).rugi||{}).sort().forEach(([t,v])=>{const p=Math.min(pakai,+v||0);pakai-=p;if(+v-p>0&&+t>=y-4)rugi[t]=+v-p});if(B.fiskal<0&&B.skema!=='final')rugi[y]=-B.fiskal;
  const balik=docs.filter(x=>+x.tgl.slice(5,7)===12&&x.jenis==='Lain'&&(x.balik&&!x.auto||x.sub==='Penilaian ulang valas')).map(x=>({asal:x.id,pre:x.pre||'JU',ket:x.ket||'',jl:(x.jl||[]).map(j=>[j[0],+j[2]||0,+j[1]||0])}));
  h=clone({sa,saInv,saKlien:typeof BukuKlien==='undefined'?undefined:BukuKlien.tutup({J:E.J,ds:E.ds,coa:S.coaKlien,map:S.glMap,saKlien:S.saKlien}),barang,aset:ASET.filter(a=>!a.sold).map(({sold,...a})=>a),ppnLb:lb,rugi,balik,LR:{pj:E.L.pj,hpp:E.L.hpp,beban:E.L.beban,lain:E.L.lain,laba:E.L.laba}});
 }finally{[S,Y,POS]=lama}
 return h}
/* dihitung ulang sesudah semua layar memasang kaitannya (valas, PPh 22/26) */
function segarTahun(){if(TahunBuku.turunan(S)){S=TahunBuku.sajikan(TahunBuku.bakukan(S),Y,tutupTahun);rebuild()}}
const masaPertama=()=>{const L=S.docs.filter(d=>d.tgl&&d.tgl<=POS);return !L.length?13:L.some(d=>+d.tgl.slice(0,4)<Y)?1:Math.min(...L.map(d=>mon(d.tgl)))};

function rebuild(){
 {const u=usedCodes(S);setCoaJenis(S.setup.jenisUsaha,u);if(!u.includes('2191-02')&&!((S.ext||{}).coa||{})['2191-02'])delete COA['2191-02']}
 fill(MITRA,S.mitra);fill(BRG,S.barang);fillObj(SA,S.sa);fillObj(PERS_LAMA,nilaiPers(BRG,b=>b.hb));
 const ds=clone(S.docs).filter(x=>x.tgl&&x.tgl.slice(0,4)===String(Y)&&x.tgl<=POS).map(calc);
 /* pemindahbukuan PPN masukan ke utang PPN di akhir tiap masa (otomatis) */
 const T0=taxOf(ds);let aid=1e6;
 for(let m=1;m<=12;m++){const t=D(m,lastDay(m)),sdh=PajakInti.sudahKompensasi(ds,m);T0.ppnM[m]=sdh?Math.max(0,T0.ppnM[m]-sdh):T0.ppnM[m];if(t<=POS&&T0.ppnM[m])ds.push(calc({id:++aid,auto:true,jenis:'Lain',sub:'Kompensasi PPN',tgl:t,mitra:'–',jl:[['2191-01',T0.ppnM[m],0],['1423-01',0,T0.ppnM[m]]],ket:'Pengkreditan PPN masukan masa '+BLNL[m-1],pre:'JU'}))}
 /* jurnal balik: dokumen bertanda balik dibalik otomatis tgl 1 bulan berikutnya */
 ds.filter(x=>x.balik&&!x.auto&&x.jenis==='Lain').forEach(x=>{const [y,mm]=x.tgl.split('-').map(Number);if(mm>=12)return;const t=D(mm+1,1);if(t>POS)return;
  ds.push(calc({id:2e6+x.id,auto:true,jenis:'Lain',sub:'Jurnal balik',tgl:t,mitra:'–',jl:(x.jl||[]).map(j=>[j[0],+j[2]||0,+j[1]||0]),ket:'Jurnal balik: '+(x.ket||''),pre:x.pre||'JU',balikDari:x.id}))});
 ((TahunBuku.info(S)||{akhir:{}}).akhir.balik||[]).forEach((x,i)=>ds.push(calc({id:4e6+i,auto:true,jenis:'Lain',sub:'Jurnal balik',tgl:Y+'-01-01',mitra:'–',jl:clone(x.jl),ket:'Jurnal balik '+(Y-1)+': '+x.ket,pre:x.pre,balikDari:x.asal})));
 ds.sort((a,b)=>a.tgl<b.tgl?-1:a.tgl>b.tgl?1:a.id-b.id);
 const seq={};const vch=(pre,tgl)=>{const k=pre+tgl.slice(0,7);seq[k]=(seq[k]||0)+1;const [y,m,d]=tgl.split('-');return `${pre} ${String(seq[k]).padStart(3,'0')}/${d}/${m}/${y}`};
 ds.forEach(x=>{const pre=x.jenis==='Lain'?(x.pre||'JU'):PRE[x.jenis];x.vch=vch(pre,x.tgl);if(!x.no)x.no=x.vch;
  if(x.jenis==='Penjualan'||x.jenis==='Pembelian'){x.due=x.cara==='Kredit'?addD(x.tgl,+(x.termin??((MITRA.find(z=>z.n===x.mitra)||{}).t||0))):x.tgl}});
 ds.filter(x=>x.cara==='Kredit').forEach(x=>x.lunas=ds.filter(p=>(p.jenis==='Terima'||p.jenis==='Bayar')&&p.ref===x.no||p.potRef===x.no&&p.potJ===x.jenis&&p.mitra===x.mitra).reduce((a,p)=>a+p.total,0));
 if(window.__revalFx)window.__revalFx(ds,vch,calc);
 fill(docs,ds);
 /* aset tetap: daftar awal + pembelian aset */
 fill(ASET,[...S.aset.map(a=>({...a})),...docs.filter(x=>x.aset).map(x=>({n:x.aset.n,ak:x.aset.ak,tgl:x.tgl,h:x.aset.h,u:x.aset.u,kel:x.aset.kel,mt:x.aset.mt}))]);
 const fifo=S.setup.metode==='FIFO'||S.setup.metode==='Average';
 if(fifo){const F=fifoRun(docs,POS);docs.forEach(x=>{if(x.jenis==='Penjualan'||x.retur&&x.retur.arah==='J'||x.mv)x.hpp=F.hpp[x.id]||0})}
 docs.filter(x=>x.jualAset).forEach(x=>{const a=ASET.find(z=>z.n+'|'+z.tgl===x.jualAset.key);if(a)a.sold=x.tgl});
 docs.forEach(x=>x.J=jurnalDoc(x,fifo));
 fillObj(TX,taxOf(docs));
 let komp=+((S.setup.saPajak||{}).ppnLb)||0;PPNKB.length=0;PPNKB.push(0);for(let m=1;m<=12;m++){const kb=TX.ppnK[m]-TX.ppnM[m];PPNKB.push(Math.max(0,kb-komp));komp=Math.max(0,komp-kb)}
 fill(SETOR,docs.filter(x=>x.sub==='Bayar pajak').map(x=>({pajak:x.pajak,masa:+x.masa,tgl:x.tgl,nilai:x.total,ntpn:x.ntpn||''})).concat(PajakInti.setoranJurnal(docs),setoranDes()));
 EM.length=0;EM.push(null);for(let m=1;m<=12;m++)EM.push(engine(cutOf(m)));
 MON.length=0;for(let m=1;m<=12;m++){const a=EM[m].L,b=m>1?EM[m-1].L:{pj:0,laba:0,beban:0,hpp:0};MON.push({m,pj:a.pj-b.pj,laba:a.laba-b.laba,beban:a.beban-b.beban,hpp:a.hpp-b.hpp,kas:EM[m].g('1101')})}
 fill(SPT,S.spt.map(s=>Object.assign(clone(s),{due:s.due||dueSPT(s.jenis,s.masa)})).sort((a,b)=>a.masa-b.masa||a.jenis.localeCompare(b.jenis)));
 const bp=[];docs.filter(x=>x.jenis==='Biaya'&&x.pph).forEach(x=>{const m=mon(x.tgl);
  bp.push({arah:'Dibuat',jenis:x.pphJ==='PPh 21'?'BPMP (PPh 21)':x.pphJ==='PPh 26'?'BPNR (PPh 26)':'BPPU ('+x.pphJ+')',no:x.nbp?x.nbp:S.pid!=='contoh'?'(belum terbit)':D(m+1,18)<=POS?(x.pphJ==='PPh 21'?'21':'26')+pad(m)+'0'+(bp.length+11):'(draft)',tgl:x.tgl,masa:m,mitra:x.mitra,dpp:x.dpp,pph:x.pph,docId:x.id})});
 bp.push(...PajakInti.bupotJurnal(docs));
 docs.filter(x=>x.bunga).forEach(x=>{const m=mon(x.tgl);if(D(m+1,20)>POS)return;bp.push({arah:'Diterima',jenis:'BPPU (PPh 4(2) bunga)',no:S.pid==='contoh'?'BCA'+pad(m)+(''+TAHUN.Y)+(7000+m):x.nbp||'(menunggu bupot)',tgl:x.tgl,masa:m,mitra:S.pid==='contoh'?'Bank BCA':an(rekDoc(x)).slice(8),dpp:x.bunga,pph:x.pphf||0})});
 docs.filter(x=>x.jenis==='Terima'&&+x.pphPel).forEach(x=>{const m=mon(x.tgl);bp.push({arah:'Diterima',jenis:(x.pphPelJ||'PPh 23')+' dipotong pelanggan',no:x.nbp||'(menunggu bupot)',tgl:x.tgl,masa:m,mitra:x.mitra,dpp:0,pph:+x.pphPel,docId:x.id})});
 fill(BUPOT,bp);fill(DRAFT,S.drafts.map(x=>{const y=calc(clone(x));y.J=jurnalDoc(y,fifo);return y}));
 SIM.persAwal=SA['1401-01']||0;
}

const KODE_LAMA={"1501-01": "1529-02", "1501-02": "1529-01", "1509-01": "1530-01", "3201-01": "3200-01", "4101-01": "4511-01", "4101-02": "4599-02", "5330-01": "5314-01", "5399-01": "5409-01", "1102-01": "1422-01", "2201-01": "2301-01", "3103-01": "3298-01"};
function migrasiCoa(o){if(!o||o.coaV>=2)return o;const re=new RegExp('"('+Object.keys(KODE_LAMA).join('|')+')(?=["|])','g');const t=JSON.stringify(o).replace(re,(m,k)=>'"'+KODE_LAMA[k]);const n=JSON.parse(t);n.coaV=2;
 (n.log=n.log||[]).unshift({t:new Date().toISOString().slice(0,16).replace('T',' '),u:'Sistem',a:'Memindahkan kode akun ke COA induk',d:Object.entries(KODE_LAMA).map(([a,b])=>a+'→'+b).join(', ')});return n}
const usedCodes=s=>{const u=new Set(Object.keys(s.sa||{}));[...(s.docs||[]),...(s.drafts||[])].forEach(x=>{if(x.kat)u.add(x.kat);(x.jl||[]).forEach(j=>u.add(j[0]));if(x.aset)u.add(x.aset.ak)});(s.barang||[]).forEach(b=>{const g=GOL_BRG[b.gol];if(g)[g[0],g[1],'1403-01','5021-01','5022-07','5029-01','5032-01','5090-01','5099-01'].forEach(a=>u.add(a))});(s.aset||[]).forEach(a=>u.add(a.ak));return [...u]};
/* ====== PENYIMPANAN PER PERUSAHAAN ======
   KEY            = data perusahaan yang sedang aktif (kunci lama, jadi data lama langsung terbaca)
   KEY__<id>      = data perusahaan lain
   KEY_perusahaan = {aktif, daftar:[{id,nama}]}
   S.user, S.kons = pasangan user dan konsultan perusahaan itu (1 konsultan hanya mengawasi 1 user), disalin ke daftar
   peran          = 'user' atau 'kons': siapa yang sedang memakai layar
   S.pid = id perusahaan pemilik data; 'contoh' = data contoh Toko Sinar Jaya. */
const RKEY=KEY+'_perusahaan',NCTH='Toko Sinar Jaya',slotK=id=>KEY+'__'+id,idBaru=()=>'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const LS=window.CoreLS||(()=>{const M={};let ok=true;try{localStorage.getItem(KEY)}catch(e){ok=false}
 return ok?{get:k=>localStorage.getItem(k),set:(k,v)=>localStorage.setItem(k,v),del:k=>localStorage.removeItem(k)}:{blok:1,get:k=>k in M?M[k]:null,set:(k,v)=>{M[k]=v},del:k=>{delete M[k]}}})();
const regBaca=()=>{try{const r=JSON.parse(LS.get(RKEY));if(r&&r.aktif&&Array.isArray(r.daftar))return r}catch(e){}return {aktif:'contoh',daftar:[]}};
const regTulis=r=>LS.set(RKEY,JSON.stringify(r));
const baca=k=>{try{const o=JSON.parse(LS.get(k));if(o&&o.__baru){const s=emptyTotal();Object.assign(s.setup,o.__baru);s.pid=o.pid;return s}if(o&&o.v===1&&o.docs)return migrasiCoa(o)}catch(e){}return null};
const gagalSimpan=()=>{if(window.__simpanGagal)return;window.__simpanGagal=1;try{toast('Penyimpanan browser penuh atau diblokir: data hilang bila halaman ditutup')}catch(x){}};
function simpan(){const r=regBaca();const nama=(S.setup&&S.setup.nama)||'Usaha';let ubah=false;
 if(!S.pid)S.pid=r.aktif;
 /* data contoh yang diganti namanya / dikosongkan = perusahaan sendiri; data contoh asli tetap bisa dipilih */
 if(S.pid==='contoh'&&nama!==NCTH){const id=idBaru();if(r.aktif==='contoh')r.aktif=id;r.daftar=r.daftar.filter(p=>p.id!=='contoh');S.pid=id;if(r.sesi&&r.sesi.pid==='contoh')r.sesi.pid=id;ubah=true}
 const user=S.user||'',kons=S.kons||'';const d=r.daftar.find(p=>p.id===S.pid);if(!d){r.daftar.push({id:S.pid,nama,user,kons});ubah=true}else if(d.nama!==nama||(d.user||'')!==user||(d.kons||'')!==kons){d.nama=nama;d.user=user;d.kons=kons;ubah=true}
 LS.set(r.aktif===S.pid?KEY:slotK(S.pid),JSON.stringify(TahunBuku.bakukan(S)));if(ubah){regTulis(r);if(window.__prUbah)window.__prUbah()}}
function save(){try{simpan();if(LS.blok)gagalSimpan();return true}catch(e){if(e&&e.izin)CoreLS.tolak(S.pid,e);else gagalSimpan();return false}}
function load(){const o=baca(KEY);if(!o)return null;const r=regBaca();
 if(!o.pid){o.pid=r.daftar.length?idBaru():o.setup.nama===NCTH?'contoh':idBaru()}
 try{const d=r.daftar.find(p=>p.id===o.pid);if(r.aktif!==o.pid||!d){r.aktif=o.pid;if(!d)r.daftar.push({id:o.pid,nama:o.setup.nama,user:o.user||'',kons:o.kons||''});LS.set(KEY,JSON.stringify(o));regTulis(r);LS.del(slotK(o.pid))}}catch(e){}
 return o}
/* mengganti isi S: akun buatan sendiri, nama rekening dan pemetaan milik data sebelumnya tidak boleh terbawa */
function tukar(s){const X=(S&&S.ext)||{},MP=window.MAPAPP_COA;if(MP)Object.keys(X.map||{}).forEach(k=>delete MP[k]);if(MP)Object.entries(window.MAPAPP_BAKU).forEach(([k,v])=>{if(!MP[k])MP[k]=v});
 Object.keys(COA).forEach(k=>delete COA[k]);COA_J=null;S=TahunBuku.sajikan(migrasiCoa(s),Y,tutupTahun);rebuild();if(CoreLS.cekTahun)CoreLS.cekTahun();if(window.__segarAkun)window.__segarAkun()}
function setState(s){const id=S&&S.pid,u=S&&S.user,k=S&&S.kons;tukar(s);S.pid=id||'contoh';S.user=u||'';S.kons=k||'';save()}
const PRS={NCTH,
 daftar(){const r=regBaca();const L=r.daftar.map(p=>({...p,buka:p.id===S.pid}));if(!L.some(p=>p.id===S.pid))L.push({id:S.pid,nama:S.setup.nama,user:S.user||'',kons:S.kons||'',buka:true});if(!L.some(p=>p.id==='contoh'))L.push({id:'contoh',nama:NCTH,buka:false});return [...L.filter(p=>p.id!=='contoh'),...L.filter(p=>p.id==='contoh')]},
 peran:()=>CoreLS.akun.peran,
 sesi:()=>regBaca().sesi||null,kunci(){const s=this.sesi();return s&&s.pid?s:null},setSesi(v){const r=regBaca();if(v)r.sesi=v;else delete r.sesi;regTulis(r)},save,
 setPeran(v){const r=regBaca();r.peran=v;regTulis(r)},
 sebagai(){return CoreLS.akun.nama},
 pindah(id){if(id===S.pid)return true;const r0=regBaca();
  if(r0.daftar.some(p=>p.id===S.pid)||S.pid!=='contoh'){if(!save())throw new Error('Penyimpanan browser penuh, data '+S.setup.nama+' belum tersimpan. Unduh cadangan dulu.')}
  const r=regBaca();let o;
  if(r.aktif===id)o=baca(KEY)||(id==='contoh'?genSeed():null);
  else{o=baca(slotK(id))||(id==='contoh'?genSeed():null);if(!o)throw new Error('Data perusahaan ini tidak terbaca.');o.pid=id;
   const lama=LS.get(KEY),kLama=slotK(r.aktif);
   try{if(lama)LS.set(kLama,lama);LS.set(KEY,JSON.stringify(o));r.aktif=id;if(!r.daftar.some(p=>p.id===id))r.daftar.push({id,nama:o.setup.nama,user:o.user||'',kons:o.kons||''});regTulis(r);LS.del(slotK(id))}
   catch(e){try{if(lama)LS.set(KEY,lama);LS.del(kLama)}catch(x){}throw new Error('Penyimpanan browser penuh, perusahaan tidak bisa dibuka. Unduh cadangan lalu hapus perusahaan yang tidak dipakai.')}}
  if(!o)throw new Error('Data perusahaan ini tidak terbaca.');
  o.pid=id;tukar(o);return true},
 tambah(nama,isi,user,kons,tahun){CoreLS.harus('company:create');const o=isi?migrasiCoa(clone(isi)):emptyTotal();const id=idBaru();o.pid=id;o.setup.nama=nama;o.user=user||'';o.kons=kons||'';
  if(!isi){o.log=[{...o.log[0],a:'Membuat perusahaan',d:nama}];if(tahun)o.setup.saTgl=(tahun-1)+'-12-31'}
  const r=regBaca();try{LS.set(slotK(id),JSON.stringify(o));r.daftar.push({id,nama,user:user||'',kons:kons||''});regTulis(r)}catch(e){try{LS.del(slotK(id))}catch(x){}throw new Error('Penyimpanan browser penuh, perusahaan baru tidak bisa dibuat.')}
  return this.pindah(id)},
 nama(id,n,u,k){if(id===S.pid){S.setup.nama=n;S.user=u||'';S.kons=k||'';logAct('Mengubah perusahaan, user atau konsultan',[n,u,k].filter(Boolean).join(' · '));commit();return}
  const r=regBaca(),sl=r.aktif===id?KEY:slotK(id),o=baca(sl);if(!o)throw new Error('Data perusahaan ini tidak terbaca.');o.setup.nama=n;o.user=u||'';o.kons=k||'';LS.set(sl,JSON.stringify(o));const d=r.daftar.find(p=>p.id===id);if(d){d.nama=n;d.user=u||'';d.kons=k||''}regTulis(r)},
 hapus(id){CoreLS.harus(id==='contoh'?'transaction:reject':'company:delete');if(id===S.pid)this.pindah((this.daftar().find(p=>p.id!==id)||{id:'contoh'}).id);
  let r=regBaca();if(r.aktif===id){/* masih dibuka di tab lain */LS.set(KEY,JSON.stringify(TahunBuku.bakukan(S)));LS.del(slotK(S.pid));r.aktif=S.pid}
  LS.del(slotK(id));r.daftar=r.daftar.filter(p=>p.id!==id);regTulis(r);CoreLS.hapus(id)},
 tersimpan:id=>{const r=regBaca();const t=id===S.pid?JSON.stringify(S):LS.get(r.aktif===id?KEY:slotK(id));if(!t)return null;try{const o=JSON.parse(t);return {n:(o.docs||[]).length,d:(o.drafts||[]).length,spt:(o.spt||[]).length,npwp:(o.setup||{}).npwp||'',log:(o.log||[])[0],pkp:(o.setup||{}).pkp!==false,kb:Math.round(t.length/1024)}}catch(e){return null}},
 ulang(){const s=load();if(s)tukar(s)},RKEY,KEY};


function commit(){save();rebuild()}
function logAct(a,d){S.log.unshift({t:new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16).replace('T',' '),u:PRS.sebagai(),p:PRS.peran(),a,d});S.log=S.log.slice(0,200)}

/* ====== PAJAK: kewajiban, lapor, bayar, uji ====== */
const KMK=0.0105;
/* kewajiban lapor mengikuti keadaan perusahaan: PKP (dan sejak kapan), serta ada tidaknya objek PPh di masa itu */
const masaBuku=m=>{const t=S.setup.saTgl;return !(t&&t>(''+TAHUN.lalu+'-12-31')&&D(m,lastDay(m))<=t)};
const ppnWajib=m=>S.setup.pkp!==false&&masaBuku(m)&&!(S.setup.pkpTgl&&S.setup.pkpTgl>D(m,lastDay(m)));
const adaObjek=(j,m)=>j==='SPT Masa PPN'?ppnWajib(m):masaBuku(m)&&(/21/.test(j)?['bruto21','pph21']:['dpp23','pph23','dpp42','pph42','dpp22','pph22','dpp26','pph26']).some(k=>TX[k][m])||(/21/.test(j)&&!!window.__g21Lebih&&window.__g21Lebih(m).v>0);
window.__adaObjek=adaObjek;
function laporRows(){const rows=[];
 for(let m=1;m<=12;m++){
  [['SPT Masa PPN',dueEnd(m),500000],['SPT Masa PPh Unifikasi',due20(m),100000],['SPT Masa PPh 21/26',due20(m),100000]].filter(r=>!(S.setup.pkp===false&&r[0]==='SPT Masa PPN')).forEach(([j,due,denda])=>{
   const s=SPT.find(x=>x.jenis===j&&x.masa===m);const late=s?dDiff(due,s.lapor):0;
   let st,cls;if(s){st=late>0?'Terlambat '+late+' hari':'Tepat waktu';cls=late>0?'p-bad':'p-ok'}else if(due<HARI&&!adaObjek(j,m)){st='Tidak ada objek';cls='p-mute'}else if(due<HARI){st='Belum lapor';cls='p-bad'}else if(dDiff(HARI,due)<=31){st='Jatuh tempo '+fd(due);cls='p-warn'}else{st='Belum waktunya';cls='p-mute'}
   rows.push({jenis:j,masa:m,due,lapor:s?s.lapor:'',st,cls,denda:s&&late>0?denda:0,potensi:st==='Belum lapor'?denda:0,bpe:s?s.bpe:''})})}
 const b=SPT.find(x=>x.masa===0);const bd=(''+TAHUN.Y+'-04-30');
 rows.push(b?{jenis:('SPT Tahunan PPh Badan '+TAHUN.lalu),masa:0,due:bd,lapor:b.lapor,st:b.lapor>bd?'Terlambat '+dDiff(bd,b.lapor)+' hari':'Tepat waktu',cls:b.lapor>bd?'p-bad':'p-ok',denda:b.lapor>bd?1000000:0,bpe:b.bpe}:{jenis:('SPT Tahunan PPh Badan '+TAHUN.lalu),masa:0,due:bd,lapor:'',st:bd<HARI?'Belum lapor':'Jatuh tempo '+fd(bd),cls:bd<HARI?'p-bad':'p-warn',denda:0,potensi:bd<HARI?1000000:0,bpe:''});
 return rows}
function bayarRows(){const rows=[],K21=PajakInti.kompensasi21(TX.pph21).bayar;const p25=+S.setup.pph25||0;
 for(let m=1;m<=12;m++){[['PPN',PPNKB[m],dueEnd(m)],['PPh 21',K21[m],due15(m)],['PPh 23',TX.pph23[m],due15(m)],['PPh 4(2)',TX.pph42[m],due15(m)],['PPh 22',TX.pph22[m],due15(m)],['PPh 26',TX.pph26[m],due15(m)],['PPN JLN',TX.jln[m],due15(m)],['PPh 25',p25,due15(m)],...(S.setup.skema==='final'?[['PPh final 0,5%',finalBln()[m],due15(m)]]:[])].forEach(([pj,v,due])=>{
   if(pj==='PPN'&&S.setup.pkp===false)return;if(pj==='PPh 25'&&S.setup.skema==='final')return;if(!v&&pj!=='PPN')return;
   const ss=SETOR.filter(x=>x.pajak===pj&&x.masa===m);const s=ss[ss.length-1];const paid=ss.reduce((a,x)=>a+x.nilai,0);const late=s?Math.max(0,dDiff(due,s.tgl)):0;const bln=late>0?Math.ceil(late/30):0;
   let st,cls;if(!v){st='Nihil';cls='p-mute'}else if(s&&paid+1000<v){st='Kurang setor '+rp(v-paid);cls='p-bad'}else if(s){st=late>0?'Telat '+late+' hari':'Tepat waktu';cls=late>0?'p-bad':'p-ok'}else if(due<HARI){st='Belum setor';cls='p-bad'}else{st='Jatuh tempo '+fd(due);cls=dDiff(HARI,due)<=31?'p-warn':'p-mute'}
   rows.push({pajak:pj,masa:m,v,due,tgl:s?s.tgl:'',ntpn:s?s.ntpn:'',st,cls,bunga:bungaSetor(v,due,ss).bayar,paid})})}
 return rows}
const POS_EQ=[
 {k:'pered',n:'Peredaran usaha vs DPP penyerahan SPT PPN',b:m=>TX.dppK[m],s:x=>x.nilai.dppK,j:'SPT Masa PPN'},
 {k:'ppnk',n:'PPN keluaran buku vs SPT PPN',b:m=>TX.ppnK[m],s:x=>x.nilai.ppnK,j:'SPT Masa PPN'},
 {k:'dppm',n:'Pembelian & jasa ber-PPN vs DPP masukan SPT',b:m=>TX.dppM[m],s:x=>x.nilai.dppM,j:'SPT Masa PPN'},
 {k:'ppnm',n:'PPN masukan buku vs SPT PPN',b:m=>TX.ppnM[m],s:x=>x.nilai.ppnM,j:'SPT Masa PPN'},
 {k:'gaji',n:'Biaya gaji vs bruto SPT PPh 21',b:m=>TX.bruto21[m]+window.__premi21(m),s:x=>x.nilai.bruto,j:'SPT Masa PPh 21/26'},
 {k:'pph21',n:'Utang PPh 21 vs PPh 21 dilaporkan',b:m=>TX.pph21[m],s:x=>x.nilai.pph,j:'SPT Masa PPh 21/26'},
 ...window.__uniEq()];
function ekual(){return POS_EQ.filter(p=>!p.opt||p.opt()).map(p=>{const cells=[];for(let m=1;m<=12;m++){const s=SPT.find(x=>x.jenis===p.j&&x.masa===m);const b=p.b(m);
  if(!s||p.s(s)==null){cells.push({m,b,s:null,d:null,st:'BELUM'});continue}const sv=+p.s(s)||0;const d=b-sv;cells.push({m,b,s:sv,d,st:Math.abs(d)<=window.__ambang()?'OK':window.__eqJelas(p.k+'|'+m,d)?'DIJELASKAN':'TELUSURI'})}
  return {...p,cells,tot:cells.reduce((a,c)=>a+(c.d||0),0)}})}
function badan(cut,korKhusus){const E=engine(cut);const L=E.L;const b=a=>E.bal[a]||0;
 let kor=[['Sumbangan (Pasal 9 ayat 1 huruf g)',b('5409-01')],['Beban PPh final atas bunga',b('5399-02')],['Pendapatan bunga bank sudah PPh final',b('4511-01')]];if(korKhusus)kor=korKhusus;else if(window.__korFiskal)kor=window.__korFiskal(E);
 const sp=S.setup||{};const lr=(sp.saTgl||'')>(''+TAHUN.lalu+'-12-31')&&sp.saLR?sp.saLR:null;const pre=lr?(+lr.pj||0)-(+lr.hpp||0)-(+lr.beban||0)+(+lr.lain||0):0;const fiskal=L.laba+pre+kor.reduce((a,k)=>a+k[1],0);const pered=L.pj+(lr?+lr.pj||0:0),fin=sp.skema==='final';
 /* batas Pasal 31E memakai seluruh penghasilan, termasuk yang final dan di luar usaha */
 const bruto=Object.entries(E.bal).reduce((s,[a,v])=>a[0]==='4'?s-v:s,0)+(lr?(+lr.pj||0)+Math.max(0,+lr.lain||0):0);
 const H=PphBadan.hitung({tahun:Y,skema:sp.skema,op:PphBadan.orangPribadi(sp.bentuk),fiskal,omzet:pered,bruto,rugi:(sp.saPajak||{}).rugi,kredit:kreditPph(cut),final:fin?finalBln().slice(1,mon(cut)+1).reduce((s,v)=>s+v,0):null,finalSetor:setorPph('PPh final 0,5%',cut)});
 return {...H,E,L,kor,pered,pre,omzetFinal:fin?omzetBln().slice(1,mon(cut)+1).reduce((s,v)=>s+v,0):0}}
/* omzet per bulan dari jurnal penjualan, selain jasa konstruksi yang sudah kena PPh final tersendiri */
const omzetBln=()=>{const o=Array(13).fill(0);docs.forEach(x=>(x.J||[]).forEach(j=>{if(/^40/.test(j.a)&&j.a!=='4004-03')o[mon(x.tgl)]+=j.k-j.d}));return o};
const finalBln=()=>PphBadan.finalBulan(Y,omzetBln(),PphBadan.orangPribadi(S.setup.bentuk));
/* setoran untuk masa di tahun ini; setoran Desember tahun lalu (masa 0) bukan kredit tahun ini */
const setorPph=(pj,cut)=>SETOR.filter(s=>s.pajak===pj&&s.masa>=1&&(s.tgl<=cut||cut>=Y+'-12-31')).reduce((s,x)=>s+x.nilai,0);
/* PPh yang dipotong atau dipungut pihak lain tahun ini. Saldo awal dan jurnal penyelesaian pajak tahun lalu tidak ikut,
   begitu juga PPh 4(2) karena final */
function kreditPph(cut){const D0=docs.filter(x=>x.tgl<=cut&&!(x.J||[]).some(j=>/^(2191-03|1651)/.test(j.a)));
 const mut=a=>Math.max(0,R(D0.reduce((s,x)=>s+(x.J||[]).filter(j=>j.a===a).reduce((t,j)=>t+j.d-j.k,0),0)));
 const final=D0.reduce((s,x)=>s+(x.jlm||[]).filter(j=>j&&j.side==='dipot'&&j.pphJ==='PPh 4(2)').reduce((t,j)=>t+(+j.pph||0),0),0);
 return {pph25:setorPph('PPh 25',cut),pph22:mut('1423-04'),pph23:mut('1423-05'),lain:Math.max(0,mut('1423-02')-final)}}

window.COA_INDUK_NAMA=k=>{const r=COA_INDUK.find(z=>z[0]===k);return r?r[1]:''};
/* penjelasan selisih ekualisasi; yang sudah dijelaskan di Buku vs Coretax dengan nilai sama tidak perlu ditulis dua kali */
const EQ_BVC=k=>({ppnk:'ppnK',ppnm:'ppnM',pph21:'pph21'})[k]||(/^pot\d\d$/.test(k)?'unif'+k.slice(3):'');
window.__eqCatatan=(id,d)=>{const cek=q=>CocokCoretax.status({b:d,c:0},q,window.__ambang()),n=(S.eqNote||{})[id],a=cek(n);if(a.st==='Dijelaskan')return n;const [k,m]=String(id).split('|'),b=m&&EQ_BVC(k),q=b&&((S.cocok||{}).jelas||{})[m+'|'+b];return q&&cek(q).st==='Dijelaskan'?q:null};
window.__eqJelas=(id,d)=>!!window.__eqCatatan(id,d);
window.__ambang=()=>CocokCoretax.ambang(S.setup.ambangPajak);
const SIM={bungaSetor,bulanTelat,due15,Y,POS,HARI,segarTahun,masaPertama,POSD,BLN,BLNL,D,lastDay,R,rp,rps,pct,esc,fd,fds,addD,dDiff,mon,COA,an,BRG,MITRA,docs,SA,TX,PPNKB,SETOR,ASET,susut,engine,cutOf,EM,MON,SPT,BUPOT,DRAFT,laporRows,bayarRows,ekual,badan,finalBln,omzetBln,persAwal:0,KMK,dueEnd,due20,dueSPT,
 ppnRate,ppnPar,ppnHitung,ppnTgl,uniPpnK,kodeDariPar,uniMesin,uniDari,jurnalUni,jurnalDocLama,UNI_CFG,calc,jurnalDoc,asetJual,PPH_AK,PAJAK_AK,PRS,genSeed,emptyState,setState,commit,save,rebuild,logAct,clone,rawLine,get S(){return S}};
window.SIM=SIM;
const SS=()=>S;
const isBrg=n=>!!n&&BRG.some(b=>b.n===n);
window.__uniAk=(x,i,a,fifo)=>{const m=x.jlm&&x.jlm[i];if(!m||m.auto||!isBrg(m.brg))return a;if(fifo&&a==='5001-01'&&m.dk==='D')return '1401-01';if(!fifo&&/^1401/.test(a))return '5001-01';if(!fifo&&isBahan(m.brg)){const g=Object.values(GOL_BRG).find(z=>z[0]===a);if(g)return g[1]}return a};
const akStok=(a,n)=>/^1401/.test(a)||a==='5001-01'||/^(1402-0[123]|5022-0[12348])/.test(a)&&isBahan(n);
const mvOf=x=>{if(x.sub!=='Jurnal universal'||!x.jlm)return null;const mv=[];(x.jl||[]).forEach((j,i)=>{const m=x.jlm[i];if(!m||m.auto||!isBrg(m.brg)||!(+m.qty>0))return;const a=j[0];
  if((+j[1]||0)>0&&akStok(a,m.brg))mv.push({brg:m.brg,qty:+m.qty,v:+j[1],dir:'in'});
  else if((+j[2]||0)>0&&/^40/.test(a))mv.push({brg:m.brg,qty:+m.qty,v:0,dir:'out',sale:true});
  else if((+j[2]||0)>0&&akStok(a,m.brg))mv.push({brg:m.brg,qty:+m.qty,v:+j[2],dir:'out'})});return mv.length?mv:null};
const KA=()=>{const S=SS();return S.kursAkhir||(S.kursAkhir={})};
window.__calcFx=(x,_calc)=>{if(!(x&&x.lines&&x.cur&&x.cur!=='IDR'&&(x.jenis==='Penjualan'||x.jenis==='Pembelian'))){const r=_calc(x);if(r&&r.sub==='Jurnal universal')r.mv=mvOf(r);return r}
 const k=+x.kurs||0,kp=+x.kursP||k;_calc(x);x.dppV=x.dpp;x.ppnV=x.ppn;x.potV=x.pot||0;x.totalV=x.total;
 x.lines.forEach(l=>{l.dppV=l.dpp;l.ppnV=l.ppn;l.dpp=R(l.dppV*k);l.pot=R((l.pot||0)*k);l.dppP=R(l.dppV*kp);const P=ppnPar(x,l),r=l.ppnOn?P.r:0;{const H=r?SIM.ppnHitung(l.dppP,P):{nl:0,ppn:0};l.dppNL=H.nl;l.ppn=H.ppn}});
 x.dpp=x.lines.reduce((a,l)=>a+l.dpp,0);x.pot=x.lines.reduce((a,l)=>a+l.pot,0);x.ppn=x.lines.reduce((a,l)=>a+l.ppn,0);x.dppP=x.lines.reduce((a,l)=>a+l.dppP,0);x.dppNL=x.lines.reduce((a,l)=>a+(l.dppNL||0),0);x.pph=0;x.total=x.dpp+x.ppn;{const r2=v=>Math.round(v*100)/100;x.lines.forEach(l=>l.ppnV=k?r2(l.ppn/k):0);x.dppV=r2(x.dppV);x.ppnV=k?r2(x.ppn/k):0;x.totalV=r2(x.dppV+x.ppnV)}x.kursBuku=x.totalV?x.total/x.totalV:k;return x};
window.__revalFx=(ds,vch,calcF)=>{const K=KA();const add=[];
 for(let m=1;m<=12;m++){const end=D(m,lastDay(m));if(end>POS)break;const jl=[],det=[];
  ds.filter(x=>(x.jenis==='Penjualan'||x.jenis==='Pembelian')&&x.cara==='Kredit'&&x.cur&&x.cur!=='IDR'&&x.tgl<=end).forEach(x=>{const ka=+((K[x.cur]||{})[m]||0);if(!ka)return;
   const paid=ds.filter(p=>(p.jenis==='Terima'||p.jenis==='Bayar')&&p.ref===x.no&&p.tgl<=end).reduce((a,p)=>a+p.total,0);const sisa=x.total-paid;if(sisa<=0.5)return;
   const sisaV=sisa*x.totalV/x.total;const adj=R(sisaV*ka-sisa);if(Math.abs(adj)<1)return;det.push({no:x.no,cur:x.cur,sisaV,ka,adj,j:x.jenis});
   if(x.jenis==='Penjualan'){if(adj>0)jl.push(['1122-01',adj,0],['4501-01',0,adj]);else jl.push(['5421-01',-adj,0],['1122-01',0,-adj])}
   else{if(adj>0)jl.push(['5421-01',adj,0],['2102-01',0,adj]);else jl.push(['2102-01',-adj,0],['4501-01',0,-adj])}});
  if(!jl.length)continue;
  const d=calcF({id:3e6+m,auto:true,jenis:'Lain',sub:'Penilaian ulang valas',tgl:end,mitra:'–',jl,ket:'Penilaian ulang piutang/utang valas akhir '+BLNL[m-1]+' (belum direalisasi)',pre:'JP',fxDet:det});add.push(d);
  if(m<12){const t1=D(m+1,1);if(t1<=POS)add.push(calcF({id:3.1e6+m,auto:true,jenis:'Lain',sub:'Jurnal balik',tgl:t1,mitra:'–',jl:jl.map(j=>[j[0],j[2],j[1]]),ket:'Jurnal balik penilaian ulang valas '+BLNL[m-1],pre:'JP',balikDari:3e6+m}))}}
 add.forEach(d=>{d.vch=vch('JP',d.tgl);d.no=d.vch;ds.push(d)});if(add.length)ds.sort((a,b)=>a.tgl<b.tgl?-1:a.tgl>b.tgl?1:a.id-b.id)};
/* menghitung satu tahun buku lalu membaca hasilnya; tidak menyimpan apa pun */
return {contoh:()=>genSeed(),awal:book=>TahunBuku.awal(book),kenal:a=>!!(window.COA_INDUK_NAMA(a)||COA_EXTRA[a]||/^1101-\d\d$/.test(a)),hitung(book,y,baca){const lama=[S,Y,POS];
 try{Y=y;POS=y+'-12-31';S=TahunBuku.sajikan(clone(book),y,tutupTahun);rebuild();return baca({S,docs,SA,engine,MITRA})}
 finally{[S,Y,POS]=lama;[docs,BRG,MITRA,DRAFT,SETOR,ASET,EM,MON,SPT,BUPOT].forEach(L=>{L.length=0});Object.keys(SA).forEach(k=>delete SA[k])}}};
}
