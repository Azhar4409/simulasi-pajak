/* Rekonsiliasi fiskal: dari laba di pembukuan ke laba menurut pajak.
   Hitungan dan aturan keputusan saja, tanpa layar. Kode koreksi ada di tax.js (KODE_KOREKSI_FISKAL).
   Keputusan disimpan di book.fiskal[id] = {st, nilai, dasar, arah, kode, sifat, alasan, oleh, waktu, riwayat}. */
(root => {
  'use strict';
  const R = v => Math.round(+v || 0);
  const KODE = typeof KODE_KOREKSI_FISKAL !== 'undefined' ? KODE_KOREKSI_FISKAL.daftar : [];
  const SIFAT = ['Beda tetap', 'Beda waktu'];
  const STATUS = ['Usulan', 'Diterima', 'Diubah', 'Ditolak'];
  const SAH = 'sah';
  const kodeDari = k => KODE.find(x => x.kode === k) || null;
  const kodeArah = arah => KODE.filter(x => x.arah === (arah < 0 ? -1 : 1));
  const rapi = t => String(t || '').trim().replace(/\s+/g, ' ');

  /* ---------- penyusutan fiskal (UU PPh Pasal 11, PMK 72/2023) ---------- */
  const UMUR = [4, 8, 10, 16, 20];
  const umurFiskal = a => {
    const n = +(String(a.kel || '').match(/(\d+)\s*th/) || [])[1];
    return n || (UMUR.includes(+a.u) ? +a.u : 16); /* harta yang tidak tercantum di lampiran masuk kelompok 3 */
  };
  const tanah = a => /^1521/.test(a.ak || '') || /tanah/i.test(a.kel || '');
  const bangunan = a => /^1523/.test(a.ak || '') || /bangunan/i.test(a.kel || '');
  /* bagian penyusutan fiskal pada bulan ke-n sejak perolehan (n mulai 0), bulan perolehan = bulan kalender */
  function susutBulan(a, metode, y, m) {
    if (tanah(a)) return 0;
    const ay = +a.tgl.slice(0, 4), am = +a.tgl.slice(5, 7), n = (y - ay) * 12 + m - am, u = umurFiskal(a), N = u * 12;
    if (n < 0 || n >= N) return 0;
    if (a.sold && (y * 12 + m) >= (+a.sold.slice(0, 4) * 12 + +a.sold.slice(5, 7))) return 0;
    if (metode !== 'SM' || bangunan(a)) return a.h / N;
    /* saldo menurun: tarif dua kali garis lurus dari nilai sisa buku awal tahun, sisanya dihabiskan di tahun terakhir */
    const tarif = 2 / u, akhir = ay + Math.floor((am - 1 + N - 1) / 12);
    let sisa = a.h;
    for (let t = ay; t < y; t++) sisa -= sisa * tarif * (t === ay ? 13 - am : 12) / 12;
    if (y < akhir) return sisa * tarif / 12;
    const bulan = (am - 1 + N - 1) % 12 + 1;
    return sisa / (y === ay ? bulan - am + 1 : bulan);
  }
  /* opsi: { Y, bulan (terakhir yang dihitung), dep(a,y,m) komersial, metode(a) } */
  function susut(aset, { Y, bulan, dep, metode = () => 'GL' }) {
    let kom = 0, fis = 0, jual = 0;
    const rinci = aset.map(a => {
      const mt = bangunan(a) ? 'GL' : metode(a) === 'SM' ? 'SM' : 'GL';
      let k = 0, f = 0, ak = 0, af = 0;
      for (let y = +a.tgl.slice(0, 4); y <= Y; y++) for (let m = 1; m <= (y === Y ? bulan : 12); m++) {
        const vk = R(dep(a, y, m)), vf = R(susutBulan(a, mt, y, m));
        ak += vk; af += vf;
        if (y === Y) { k += vk; f += vf; }
      }
      /* laba atau rugi penjualan aset memakai nilai buku yang berbeda di buku dan di pajak */
      const dijual = !!a.sold && +a.sold.slice(0, 4) === Y && +a.sold.slice(5, 7) <= bulan, j = dijual ? af - ak : 0;
      kom += k; fis += f; jual += j;
      return { n: a.n, tgl: a.tgl, h: a.h, umurBuku: a.u, umur: tanah(a) ? 0 : umurFiskal(a), metode: mt, kom: k, fis: f, akumKom: ak, akumFis: af, dijual, jual: j };
    });
    return { kom, fis, jual, rinci };
  }

  /* ---------- status setiap usulan ---------- */
  /* usulan: {id, a, n, v, arah, kode, sifat, pasti, info}. Hasil ditambah st, nilai, basi, dan ikut (dihitung). */
  function terapkan(usulan, putusan = {}, { batas = 1000, sebagian = false } = {}) {
    const L = usulan.map(u => {
      const f = putusan[u.id] || null, st = f && STATUS.includes(f.st) ? f.st : u.pasti ? 'Diterima' : 'Usulan';
      let nilai = st === 'Diubah' ? +f.nilai || 0 : u.v;
      if (sebagian && st === 'Diubah' && u.v) nilai = Math.min(nilai, u.v);
      const basi = !!f && (st === 'Diubah' || st === 'Ditolak') && !u.manual && !sebagian && Number.isFinite(f.dasar) && (Math.abs(f.dasar - u.v) > batas || (!!f.arah && f.arah !== u.arah));
      let kode = (f && f.kode) || u.kode || '', k = kodeDari(kode);
      if (k && k.arah !== u.arah) { kode = u.arah > 0 ? 'FPO-12' : 'FNE-04'; k = kodeDari(kode); } /* saldo akun berbalik */
      return { ...u, st, nilai, basi, otomatis: !f && !!u.pasti, kode, sifat: (f && f.sifat) || u.sifat || (k ? k.sifat : '') || SIFAT[0], putusan: f, dobel: '' };
    });
    const dihitung = u => u.st === 'Diterima' || u.st === 'Diubah';
    /* satu biaya tidak boleh dikoreksi dua kali: seluruh akun sudah dikoreksi, atau satu transaksi kena dua kata kunci */
    const akunSebagian = new Set(L.filter(u => u.id.startsWith('kor:') && u.st === 'Diubah').map(u => u.a));
    const akunPenuh = new Set(L.filter(u => u.id.startsWith('kor:') && u.st === 'Diterima').map(u => u.a)), baris = new Map();
    L.forEach(u => {
      if (!u.id.startsWith('desk:')) return;
      if (akunPenuh.has(u.a)) { u.dobel = 'Sudah termasuk koreksi seluruh akun ' + u.a; return; }
      if (akunSebagian.has(u.a)) u.rawan = true; /* nilainya mungkin sudah termasuk koreksi sebagian akunnya */
      if (!dihitung(u) || !u.baris) return;
      if (baris.has(u.baris)) u.dobel = 'Transaksi ini sudah dikoreksi'; else baris.set(u.baris, u);
    });
    /* satu transaksi dengan beberapa kata kunci cukup diputuskan sekali */
    const ada = new Set();
    return L.filter(u => {
      if (!u.id.startsWith('desk:') || !u.baris) return true;
      const pemilik = baris.get(u.baris);
      if (u.putusan || pemilik === u) { ada.add(u.baris); return true; }
      if (pemilik || L.some(z => z !== u && z.baris === u.baris && z.putusan) || ada.has(u.baris)) return false;
      ada.add(u.baris);
      return true;
    }).map(u => ({ ...u, ikut: dihitung(u) && !u.dobel && u.nilai > 0 }));
  }
  const perlu = L => L.filter(u => !u.info && !u.dobel && u.v > 0 && (u.st === 'Usulan' || u.basi));
  function ringkas(L) {
    const o = { pos: 0, neg: 0, tetap: 0, waktu: 0, perlu: perlu(L).length };
    L.filter(u => u.ikut).forEach(u => { const d = u.arah * u.nilai; if (d > 0) o.pos += d; else o.neg -= d; o[u.sifat === SIFAT[1] ? 'waktu' : 'tetap'] += d; });
    return o;
  }
  const koreksi = L => L.filter(u => u.ikut).map(u => [u.n + (u.st === 'Diubah' && !u.manual ? ' (sebagian)' : ''), u.arah * u.nilai]);
  /* bila semua usulan yang belum ditolak ikut dikoreksi */
  const andai = L => L.map(u => ({ ...u, ikut: u.ikut || (u.st === 'Usulan' && !u.dobel && u.v > 0) }));

  /* ---------- kertas kerja per akun ---------- */
  function kertasKerja(bal, L, nama) {
    const kor = {}, luar = [];
    L.filter(u => u.ikut).forEach(u => { if (u.a && Math.abs(bal[u.a] || 0) > 0.5) (kor[u.a] = kor[u.a] || []).push(u); else luar.push(u); });
    const baris = Object.keys(bal).filter(a => /^[45]/.test(a) && Math.abs(bal[a]) > 0.5).sort().map(a => {
      const K = kor[a] || [], hasil = /^4/.test(a), buku = R(hasil ? -bal[a] : bal[a]);
      const pos = K.filter(u => u.arah > 0).reduce((s, u) => s + u.nilai, 0), neg = K.filter(u => u.arah < 0).reduce((s, u) => s + u.nilai, 0);
      return { a, n: nama(a), hasil, buku, pos: R(pos), neg: R(neg), fiskal: R(hasil ? buku + pos - neg : buku - pos + neg), kode: [...new Set(K.map(u => u.kode).filter(Boolean))].join(', ') };
    });
    luar.forEach(u => baris.push({ a: '', n: u.n, hasil: false, buku: 0, pos: u.arah > 0 ? R(u.nilai) : 0, neg: u.arah < 0 ? R(u.nilai) : 0, fiskal: R(-u.arah * u.nilai), kode: u.kode }));
    const j = (f, k) => baris.reduce((s, b) => s + (f(b) ? b[k] : 0), 0), semua = () => true;
    return { baris, laba: j(b => b.hasil, 'buku') - j(b => !b.hasil, 'buku'), pos: j(semua, 'pos'), neg: j(semua, 'neg'), fiskal: j(b => b.hasil, 'fiskal') - j(b => !b.hasil, 'fiskal') };
  }

  /* Menjumlahkan kertas kerja per baris lampiran SPT. baris(a) memberi {a, n} atau kosong bila akun belum dipetakan; akun itu tetap tampil sendiri dan ditandai x. */
  function perLampiran(K, baris) {
    const M = new Map();
    K.baris.forEach(b => {
      const t = b.a ? baris(b.a) : null, a = t ? t.a : b.a, hasil = b.a ? /^4/.test(a) : b.hasil, s = hasil === b.hasil ? 1 : -1, key = a || 'luar ' + b.n;
      const q = M.get(key) || { a, n: t ? t.n : b.n, hasil, buku: 0, pos: 0, neg: 0, fiskal: 0, kode: [], dari: [], ...(b.a && !t ? { x: 1 } : {}) };
      q.buku += s * b.buku; q.fiskal += s * b.fiskal; q.pos += b.pos; q.neg += b.neg; if (b.a) q.dari.push(b.a);
      String(b.kode || '').split(', ').forEach(k => { if (k && !q.kode.includes(k)) q.kode.push(k); }); M.set(key, q);
    });
    return { ...K, baris: [...M.values()].map(q => ({ ...q, kode: q.kode.join(', ') })).sort((p, q) => (p.a || '9') < (q.a || '9') ? -1 : 1) };
  }

  /* Neraca per baris lampiran SPT. kini dan lalu: saldo per akun, debit positif. Lampiran tidak punya baris laba tahun berjalan, jadi masuk ke 3200 Laba Ditahan. */
  function neracaLampiran({ kini, lalu, laba, nama, baris }) {
    const M = new Map(), out = [], T = {};
    const tambah = (akun, k, l, ikutLaba) => {
      const t = baris(akun), sah = t && t.a[0] === akun[0], a = sah ? t.a : akun, s = akun[0] === '1' ? 1 : -1;
      const q = M.get(a) || { a, t: sah ? t.n : nama(akun), kini: 0, lalu: 0, dari: [], ...(sah ? {} : { x: 1 }) };
      q.kini += s * k; q.lalu += s * l; if (ikutLaba) q.laba = 1; if (!q.dari.includes(akun)) q.dari.push(akun); M.set(a, q);
    };
    [...new Set([...Object.keys(kini), ...Object.keys(lalu)])].filter(a => /^[123]/.test(a)).sort().forEach(a => { const k = kini[a] || 0, l = lalu[a] || 0; if (Math.abs(k) > 0.5 || Math.abs(l) > 0.5) tambah(a, k, l); });
    if (Math.abs(laba) > 0.5) tambah('3200-01', -laba, 0, true);
    const L = [...M.values()].map(q => ({ ...q, kini: R(q.kini), lalu: R(q.lalu) })).sort((p, q) => p.a < q.a ? -1 : 1);
    const bagian = (judul, re, jumlah) => { const B = L.filter(b => re.test(b.a)), j = { g: 'sub', t: jumlah, kini: B.reduce((s, b) => s + b.kini, 0), lalu: B.reduce((s, b) => s + b.lalu, 0) }; T[jumlah] = j; if (B.length) out.push({ g: 'hd', t: judul }, ...B, j); };
    const total = (t, g, ...n) => out.push(T[t] = { g, t, kini: n.reduce((s, x) => s + T[x].kini, 0), lalu: n.reduce((s, x) => s + T[x].lalu, 0) });
    bagian('Aset lancar', /^1[0-4]/, 'Jumlah aset lancar'); bagian('Aset tidak lancar', /^1[5-9]/, 'Jumlah aset tidak lancar');
    total('Jumlah aset', 'tot', 'Jumlah aset lancar', 'Jumlah aset tidak lancar');
    bagian('Liabilitas jangka pendek', /^2[0-2]/, 'Jumlah liabilitas jangka pendek'); bagian('Liabilitas jangka panjang', /^2[3-9]/, 'Jumlah liabilitas jangka panjang');
    bagian('Ekuitas', /^3/, 'Jumlah ekuitas');
    total('Jumlah liabilitas dan ekuitas', 'tot', 'Jumlah liabilitas jangka pendek', 'Jumlah liabilitas jangka panjang', 'Jumlah ekuitas');
    return out;
  }

  /* Laba rugi komersial sampai fiskal dari hasil kertasKerja. Pos HPP dan beban ditulis positif, jadi koreksi positif menguranginya;
     di baris laba, penjualan, dan pos lain-lain koreksi positif menambah. k komersial, p positif, m negatif, f fiskal. */
  function labaRugi(K) {
    const out = [], T = { k: 0, p: 0, m: 0, f: 0 };
    const bagian = (L, judul, biaya, atas) => {
      const B = L.map(b => { const s = !biaya && !b.hasil ? -1 : 1; return { t: b.n, a: b.a, ...(b.dari ? { dari: b.dari } : {}), ...(b.x ? { x: 1 } : {}), k: s * b.buku || 0, p: b.pos, m: b.neg, f: s * b.fiskal || 0, kode: b.kode }; }), j = q => B.reduce((s, b) => s + b[q], 0);
      const J = { g: 'sub', t: judul, k: j('k'), p: j('p'), m: j('m'), f: j('f') }, s = biaya ? -1 : 1;
      T.k += s * J.k; T.p += J.p; T.m += J.m; T.f += s * J.f;
      if (B.length || atas) out.push(...(atas ? [J, ...B] : [...B, J]));
    };
    const laba = (t, g) => out.push({ g, t, ...T }), P = re => K.baris.filter(b => re.test(b.a));
    bagian(P(/^40/), 'Penjualan bersih', false, true); bagian(P(/^50/), 'Harga pokok penjualan', true); laba('Laba kotor', 'sub');
    bagian(P(/^53/), 'Jumlah beban usaha', true); laba('Laba usaha', 'sub');
    bagian(P(/^(4[1-9]|5[124-9])/), 'Pendapatan (beban) lain-lain', false); bagian(K.baris.filter(b => !b.a), 'Koreksi di luar akun', false);
    laba('Laba (rugi) sebelum pajak', 'tot');
    return out;
  }

  /* ---------- keputusan ---------- */
  const terkunci = putusan => ((putusan || {})[SAH] || {}).st === SAH;
  const cek = (syarat, pesan) => { if (!syarat) throw new Error(pesan); };
  const catat = (lama, isi, o, a) => ({ ...isi, oleh: o.oleh, waktu: o.waktu, riwayat: [...((lama || {}).riwayat || []), { a, oleh: o.oleh, waktu: o.waktu, ...(isi.nilai !== undefined ? { nilai: isi.nilai } : {}), ...(isi.kode ? { kode: isi.kode } : {}), ...(isi.alasan ? { alasan: isi.alasan } : {}) }] });
  const cekKode = (kode, arah) => { const k = kodeDari(kode); cek(k, 'Pilih kode koreksi.'); cek(k.arah === arah, 'Kode koreksi tidak sesuai arahnya.'); return k; };
  const cekAlasan = t => { const x = rapi(t); cek(x.length >= 10, 'Tulis alasannya, paling sedikit 10 huruf.'); return x; };

  function putuskan(putusan, u, d, o) {
    cek(!terkunci(putusan), 'Rekonsiliasi fiskal sudah disetujui. Buka kembali dulu.');
    cek(STATUS.includes(d.st), 'Pilih keputusannya.');
    const lama = (putusan || {})[u.id];
    if (d.st === 'Usulan') return catat(lama, { st: 'Usulan' }, o, 'batal');
    const dasar = { dasar: R(u.v), arah: u.arah };
    if (d.st === 'Ditolak') return catat(lama, { st: 'Ditolak', ...dasar, alasan: cekAlasan(d.alasan) }, o, 'tolak');
    cekKode(d.kode, u.arah);
    cek(SIFAT.includes(d.sifat), 'Pilih sifat koreksinya.');
    const isi = { ...dasar, kode: d.kode, sifat: d.sifat };
    if (d.st === 'Diterima') { cek(u.v > 0, 'Belum ada nilai yang bisa dikoreksi. Isi nilainya sendiri.'); return catat(lama, { st: 'Diterima', ...isi, ...(rapi(d.alasan) ? { alasan: rapi(d.alasan) } : {}) }, o, 'terima'); }
    const nilai = +d.nilai;
    cek(Number.isFinite(nilai) && nilai > 0 && Number.isInteger(nilai), 'Isi nilai koreksi dengan angka bulat lebih dari 0.');
    cek(!u.v || nilai <= Math.round(u.v), 'Nilai koreksi tidak boleh lebih besar dari nilai di buku.');
    return catat(lama, { st: 'Diubah', nilai, ...isi, alasan: cekAlasan(d.alasan) }, o, 'ubah');
  }
  /* usulan yang boleh diputuskan bersama-sama: belum diputuskan, atau sudah punya keputusan */
  const bisaSekaligus = u => !u.manual && !u.dobel && !u.info && u.v > 0 && (u.st === 'Usulan' || !!u.putusan);
  /* satu keputusan untuk banyak usulan. Kode dan sifat tetap menurut usulannya masing-masing; satu saja gagal, tidak ada yang tersimpan */
  function putuskanBanyak(putusan, L, d, o) {
    cek(['Diterima', 'Ditolak', 'Usulan'].includes(d.st), 'Pilih keputusannya.');
    const P = L.filter(u => bisaSekaligus(u) && (d.st !== 'Usulan' || u.st !== 'Usulan'));
    cek(P.length, d.st === 'Usulan' ? 'Usulan yang dipilih belum punya keputusan.' : 'Pilih dulu usulannya.');
    return Object.fromEntries(P.map(u => [u.id, putuskan(putusan, u, { st: d.st, kode: u.kode, sifat: u.sifat, alasan: d.alasan }, o)]));
  }
  /* koreksi yang ditambah sendiri; membatalkannya tidak menghapus catatannya */
  function manual(putusan, lama, d, o) {
    cek(!terkunci(putusan), 'Rekonsiliasi fiskal sudah disetujui. Buka kembali dulu.');
    if (d.batal) return catat(lama, { ...lama, st: 'Ditolak', alasan: cekAlasan(d.alasan) }, o, 'tolak');
    const nama = rapi(d.nama), arah = +d.arah, nilai = +d.nilai;
    cek(nama.length >= 3, 'Isi nama koreksinya.');
    cek(arah === 1 || arah === -1, 'Pilih menambah atau mengurangi laba.');
    cek(Number.isInteger(nilai) && nilai > 0, 'Isi nilai koreksi dengan angka bulat lebih dari 0.');
    cekKode(d.kode, arah);
    cek(SIFAT.includes(d.sifat), 'Pilih sifat koreksinya.');
    cek(!d.akun || /^[45]\d{3}-\d{2}/.test(d.akun), 'Pilih akun pendapatan atau biaya.');
    return catat(lama, { st: 'Diubah', manual: true, nama, akun: d.akun || '', arah, nilai, kode: d.kode, sifat: d.sifat, alasan: cekAlasan(d.alasan) }, o, lama ? 'ubah' : 'tambah');
  }
  const daftarManual = putusan => Object.entries(putusan || {}).filter(([id]) => id.startsWith('man:')).map(([id, f]) => ({ id, a: f.akun || '', n: f.nama, v: +f.nilai || 0, arah: f.arah, kode: f.kode, sifat: f.sifat, manual: true, src: 'Ditambah sendiri' }));
  const idManual = putusan => 'man:' + (Math.max(0, ...Object.keys(putusan || {}).filter(k => k.startsWith('man:')).map(k => +k.slice(4) || 0)) + 1);

  const angka = (laba, L) => { const r = ringkas(L); return { laba: R(laba), pos: R(r.pos), neg: R(r.neg), fiskal: R(laba + r.pos - r.neg) }; };
  function setujui(putusan, L, laba, o) {
    cek(!terkunci(putusan), 'Rekonsiliasi fiskal sudah disetujui.');
    const n = perlu(L).length;
    cek(!n, `Masih ada ${n} usulan yang belum diputuskan.`);
    const isi = { st: SAH, sampai: o.sampai, angka: angka(laba, L), kor: L.filter(u => u.ikut).map(u => ({ id: u.id, n: u.n, kode: u.kode, sifat: u.sifat, v: R(u.arah * u.nilai) })) };
    return catat((putusan || {})[SAH], isi, o, 'setuju');
  }
  function buka(putusan, alasan, o) {
    cek(terkunci(putusan), 'Rekonsiliasi fiskal belum disetujui.');
    return catat(putusan[SAH], { st: 'buka', alasan: cekAlasan(alasan) }, o, 'buka');
  }
  /* angka saat disetujui dibandingkan dengan pembukuan sekarang */
  function berubah(putusan, L, laba, batas = 1000) {
    if (!terkunci(putusan)) return null;
    const dulu = putusan[SAH].angka || {}, kini = angka(laba, L);
    return ['laba', 'pos', 'neg'].some(k => Math.abs((dulu[k] || 0) - kini[k]) > batas) ? { dulu, kini } : null;
  }

  root.RekonFiskal = Object.freeze({ KODE, SIFAT, STATUS, SAH, kodeDari, kodeArah, umurFiskal, susutBulan, susut, terapkan, perlu, ringkas, koreksi, andai, kertasKerja, perLampiran, neracaLampiran, labaRugi, putuskan, putuskanBanyak, bisaSekaligus, manual, daftarManual, idManual, setujui, buka, berubah, terkunci });
})(typeof window !== 'undefined' ? window : globalThis);
