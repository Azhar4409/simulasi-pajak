# Accounting Core Engine — Batch 1

Dokumen flowchart `Flowchart_Panduan_Developer.drawio` menjadi acuan alur setup perusahaan/saldo awal (01), pencatatan satu pintu (02), dan mesin jurnal universal (03). Implementasi ini menyelesaikan fondasi lokal Batch 1; COA, saldo awal, transaksi, jurnal, approval, dan audit trail belum diaktifkan oleh batch ini.

## Modul

- `src/core/database.mjs`: IndexedDB lokal, schema version 2, operasi company-scoped, export/import backup atomik, dan reset simulasi.
- `src/core/auth.mjs` dan `permissions.mjs`: akun prototype lokal, session `sessionStorage` dengan masa aktif 8 jam, validasi kata sandi PBKDF2, serta pemeriksaan izin.
- `src/core/company.mjs`: validasi profil perusahaan, pengaturan tahun/periode/metode pembukuan, persediaan, dan pajak; data dikunci ke company ID.
- `src/core/core.mjs`: merangkai layanan dan membatasi backup, restore, serta reset simulasi berdasarkan role.
- `src/core/seed.mjs`: akun demo dan satu perusahaan kosong untuk simulasi.
- `src/core/browser-entry.mjs`: membuka dan menyiapkan database saat aplikasi dijalankan; API tersedia di `window.AccountingCore`.

Database core ini berdiri terpisah dari penyimpanan `localStorage` aplikasi lama. Data lama tidak dimigrasikan atau ditimpa. Business logic dapat menggunakan `LocalDataStore` tanpa bergantung pada DOM dan adapter penyimpanan dapat diganti di fase berikutnya.

## Akun demo

Semua akun menggunakan kata sandi `Demo123!`:

| Username | Role |
| --- | --- |
| `direktur` | `DIREKTUR` |
| `admin` | `ADMIN` |
| `manager.finance` | `MANAGER_FINANCE` |
| `staff.finance` | `STAFF_FINANCE` |
| `pihak.lain` | `PIHAK_LAIN` |

Autentikasi ini hanya untuk simulasi lokal. Penyimpanan browser dan role di perangkat pengguna bukan batas keamanan dan tidak layak digunakan untuk produksi.

## Verifikasi

Jalankan `node --test tests/*.test.js` untuk suite aplikasi dan core, atau `node --test tests/core.test.js` untuk test fondasi saja. Test memakai Node.js built-in test runner dan tidak memerlukan server/database eksternal.

## Tampilan web (`index.html`)

`index.html`, `web/app.js`, dan `web/style.css` dibangun dari file HTML desain, jadi jangan diedit manual:

```
node tools/build-ui.mjs "nama file desain.html"
```

- `tools/build-ui.mjs`: daftar titik sambung desain ke core. Build berhenti bila satu titik tidak cocok lagi dengan desain baru.
- `tools/addon.js`: layar yang di desain masih contoh (asisten AI, pengaturan & akses akun).
- `web/bridge.mjs`: login, sinkronisasi ke IndexedDB, scan nota dan asisten lewat `ai.js` + `server.js`.
- `src/core/web-book.mjs`: buku per perusahaan di store `entities`; hak akses diperiksa dari selisih isi lama dan baru, dengan nomor revisi untuk mencegah dua tab saling menimpa.
- `tools/addon-pajak.js`: layar rincian pajak per transaksi, pengaturan pajak, dan ringkasan di Dashboard pajak dan Pajak saya.
- `web/pajak-inti.js`: membaca pajak dari jurnal bebas (termasuk Upload GL), mencocokkan tarif dengan `tax.js`, dan memeriksa kesiapan data. Tidak menyentuh layar maupun penyimpanan.

Penjagaan pajak di `web-book.mjs`:

- **Kunci periode:** dokumen bertanggal sampai `setup.kunci` tidak bisa ditambah, diubah, atau dihapus. Yang masih boleh dilengkapi hanya nomor faktur, status faktur, nomor bukti potong, dan NTPN.
- **Riwayat parameter:** perubahan profil pajak dicatat di `taxHistory` pada entity, di luar isi buku. NPWP disimpan tersamar. Riwayat ikut cadangan dan pemulihan.
- **Bukti potong:** disimpan di `book.bupot` dengan kunci `<id transaksi>|<pasal>`, ditambah nama pegawai untuk PPh 21. Core menjaga urutan status, konfirmasi nomor, riwayat, dan nomor kembar. Aturan layarnya di `web/bukti-potong.js`.
- **SPT Masa:** tahapnya disimpan di `sptAlur` dengan kunci `<jenis>|<masa>|<pembetulan>`, per tahun buku; catatan yang sudah dilaporkan tetap di `spt`. Core mewajibkan nomor BPE, menyimpan versi lama saat pembetulan, dan menolak nomor BPE, kode billing, atau NTPN yang dipakai dua kali. Perusahaan contoh dikecualikan. Aturan layarnya di `web/spt-masa.js`.
- **Buku vs Coretax:** penjelasan selisih disimpan di `cocok.jelas` dengan kunci `<masa>|<pos>`, per tahun buku, dan riwayatnya tidak bisa dihapus. Jurnal ber-`src` `Buku vs Coretax` hanya diterima bila sebelumnya ada di kotak verifikasi. Batas selisih ada di `setup.ambangPajak` (bawaan 1000). Aturan layarnya di `web/cocok-coretax.js`.
- **Ekualisasi:** penjelasan disimpan di `eqNote` per tahun buku, dengan kunci `<pos>|<masa>` atau kode akun. Isinya sama dengan `cocok.jelas`: alasan, nilai selisih, dan riwayat. Catatan lama berupa teks tetap terbaca, tetapi harus disimpan ulang supaya berlaku.
- **SP2DK:** surat disimpan di `sp2dk` (daftar, tidak per tahun buku; tahunnya ada di `tahun`). Urutannya `draft`, `setuju`, `kirim`, `selesai`, atau `batal`. Perubahan butuh `tax:update`, persetujuan juga butuh `transaction:approve`. Core menolak nomor dobel, isi yang diubah setelah disetujui, riwayat yang dihapus, dan pengiriman tanpa bukti. Aturan surat dan pembuat berkas Word ada di `web/sp2dk.js`, layarnya di `tools/addon-sp2dk.js`.
- **Rekonsiliasi fiskal:** keputusan disimpan di `fiskal` per tahun buku. Kuncinya id usulan (`kor:<akun>`, `susut`, `jual`, `desk:<transaksi>:<kata>:<akun>`) atau `man:<nomor>` untuk koreksi tambahan. Setiap keputusan menyimpan nilai buku saat diputuskan, kode, sifat, alasan, dan riwayat. `fiskal.sah` adalah persetujuannya. Selama `st` bernilai `sah`, core menolak semua perubahan koreksi. Menyetujui dan membuka kembali butuh `transaction:approve`. Kode koreksi ada di `tax.js` (`KODE_KOREKSI_FISKAL`, PER-11/PJ/2025), hitungannya di `web/rekon-fiskal.js`, layarnya di `tools/addon-fiskal.js`. PPh Badan memakai koreksi yang sama lewat `window.__korFiskal`.
- **PPh Badan:** semua layar memakai `badan()` di `web/app.js`, yang memanggil `web/pph-badan.js`. Tarifnya dari `tax.js` menurut tahun pajak. Data tambahannya `setup.wpTgl` (tanggal terdaftar NPWP) dan `setup.umumSejak` (tahun mulai memilih tarif umum). `setup.skema` tersimpan per tahun buku. Mengubahnya butuh `company:update`, dan core menolak skema, tanggal, atau tahun yang tidak valid. Layarnya di `tools/addon-badan.js`.

Tahun buku (`web/tahun-buku.js`): data tahunan tahun kedua dan seterusnya disimpan di `book.tahunBuku[tahun]`. Saldo awalnya selalu dihitung dari saldo akhir tahun sebelumnya dan tidak pernah disimpan. Izinnya diperiksa per tahun, sama dengan data tahun pertama.

Mesin akuntansi tampilan ini berasal dari file desain. Aturan dan tarif pajaknya dari `tax.js`, sama dengan `index-lama.html`. `engine.js` dan `pajak.js` hanya melayani `index-lama.html`, kecuali daftar aturan di `pajak.js` yang disalin saat build. Transaksi tampilan lama tidak dipindahkan otomatis.

## Mode server (PostgreSQL)

Aktif bila `DATABASE_URL` diisi, dan selalu di hosting. Aturan bisnis tidak ditulis dua kali: `src/core/core-api.mjs` dan `src/core/web-book.mjs` dijalankan dengan penyimpanan dan akun yang berbeda.

| Berkas | Isi |
|---|---|
| `server/schema.sql` | Tabel di skema `akpajak`. Aman dijalankan berulang |
| `server/pg-store.mjs` | Penyimpanan PostgreSQL dengan bentuk yang sama seperti `LocalDataStore` |
| `server/accounts.mjs` | Kata sandi bcrypt, sesi, pembatas percobaan |
| `server/jurnal.mjs` | Menghitung ulang jurnal sebelum buku disimpan, lalu menolak yang tidak sah |
| `server/mesin.js` | Mesin jurnal, dibuat `tools/build-ui.mjs` dari teks yang sama dengan `web/app.js`. Jangan diedit manual |
| `server/samaran.mjs` | Menyamarkan data gaji, identitas, dan lampiran menurut izin baca, lalu memulihkannya saat disimpan |
| `server/lampiran.mjs` | Lampiran satu berkas per permintaan; jenisnya diperiksa dari isinya |
| `web/gabung.mjs` | Menerapkan lagi perubahan pengguna sesudah bentrok simpan |
| `server/app-api.mjs` | `/api/app/*`: sesi, izin, transaksi database, riwayat, pemindahan |
| `web/server-core.mjs` | Pasangannya di browser |

- Satu buku per perusahaan disimpan utuh di `books.book`. Jurnal dan laporan tetap dihitung dari transaksi oleh mesin yang ada, jadi tidak disimpan terpisah.
- Setiap simpan berjalan dalam satu transaksi database, mengunci perusahaannya, dan membandingkan `rev`. Yang kalah cepat mendapat `WEB_BOOK_CONFLICT`.
- Peran dan akses dibaca ulang dari database di setiap permintaan. Izin dihitung dari selisih isi buku, sama seperti di lokal.
- Server memeriksa izin, kunci periode, dan urutan status, tetapi tidak menghitung ulang jurnal.
- Menghapus perusahaan hanya menyembunyikannya. Pemulihan cadangan menyimpan salinan isi sebelumnya di `book_copies`.
- Data contoh tetap di IndexedDB browser dan ditolak server.
