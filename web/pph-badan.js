/* PPh Badan: PPh terutang, kredit pajak, syarat PPh final 0,5%, dan angsuran PPh 25 tahun berikutnya.
   Tidak menyentuh layar dan tidak menyimpan apa pun. Tarif selalu dari tax.js menurut tahun pajaknya. */
(function (root) {
  'use strict';
  const BATAS_FINAL = 4.8e9, BATAS_31E = 50e9, BEBAS_OP = 500e6;
  const PP20 = '2026-04-22'; /* PP 20/2026 mulai berlaku */
  const bulat = v => Math.round(v) || 0;
  const angka = v => Number(v) || 0;
  const juta = v => 'Rp' + bulat(v).toLocaleString('id-ID');

  /* ---------- bentuk usaha ---------- */
  const OP = new Set(['Orang pribadi', 'OP', 'Perorangan', 'UD']);
  const orangPribadi = bentuk => OP.has(bentuk);
  /* lama pemakaian PPh final menurut PP 55/2022 Pasal 59 (dalam tahun pajak) */
  const LAMA = { PT: 3, CV: 4, Firma: 4, Koperasi: 4, 'PT Perorangan': 4, BUMDes: 4, BUMDesma: 4 };

  /* ---------- aturan menurut tahun pajak ---------- */
  function aturan(tahun) {
    const r = root.resolveTaxRule('PPh Badan', { date: `${tahun}-12-31`, objectCode: 'UMUM' });
    return r.ok ? { tarif: r.rule.rate, dasar: `${r.rule.legalRef}, ${r.rule.article}`, nama: r.rule.objectName } : null;
  }
  function tarifFinal(tgl) {
    const r = root.resolveTaxRule('PPh 4(2)', { date: tgl, objectCode: 'UMKM' });
    return r.ok ? r.rule.rate : 0.005; /* PP 23/2018, sebelum aturan yang tercatat di tax.js, tarifnya juga 0,5% */
  }

  /* ---------- rugi tahun lalu: paling lama lima tahun, yang tertua dipakai dulu (UU PPh Pasal 6 ayat (2)) ---------- */
  function pakaiRugi(rugi, tahun, fiskal) {
    let sisa = Math.max(0, fiskal);
    const rinci = Object.entries(rugi || {}).map(([t, v]) => ({ tahun: +t, nilai: Math.max(0, angka(v)) })).filter(x => x.nilai).sort((a, b) => a.tahun - b.tahun)
      .map(x => {
        const berlaku = x.tahun >= tahun - 5 && x.tahun < tahun, dipakai = berlaku ? Math.min(sisa, x.nilai) : 0;
        sisa -= dipakai;
        return { ...x, berlaku, dipakai, sisa: berlaku ? x.nilai - dipakai : 0 };
      });
    return { rinci, dipakai: rinci.reduce((s, x) => s + x.dipakai, 0), tersedia: rinci.reduce((s, x) => s + (x.berlaku ? x.nilai : 0), 0) };
  }

  /* ---------- PPh final 0,5% per bulan; orang pribadi bebas sampai omzet Rp500 juta setahun (PP 55/2022 Pasal 60) ---------- */
  function finalBulan(tahun, omzet, op) {
    let kumulatif = 0;
    const kena = v => (op ? Math.max(0, v - BEBAS_OP) : v), hasil = [];
    for (let m = 1; m <= 12; m++) {
      const lalu = kumulatif;
      kumulatif += angka(omzet[m]);
      hasil[m] = Math.max(0, bulat((kena(kumulatif) - kena(lalu)) * tarifFinal(`${tahun}-${String(m).padStart(2, '0')}-28`)));
    }
    return hasil;
  }

  /* ---------- hitungan utama ----------
     fiskal = laba fiskal; omzet = penjualan usaha; bruto = seluruh penghasilan (dasar batas Pasal 31E, SE-02/PJ/2015);
     kredit = {pph25, pph22, pph23, lain}; final = PPh final setahun berjalan; finalSetor = yang sudah disetor */
  function hitung(x) {
    const { tahun, skema, op } = x, A = aturan(tahun), fin = skema === 'final';
    const fiskal = angka(x.fiskal), omzet = Math.max(0, angka(x.omzet)), bruto = Math.max(omzet, angka(x.bruto));
    const rugi = pakaiRugi(x.rugi, tahun, fin ? 0 : fiskal), pkp = Math.max(0, Math.floor((fiskal - rugi.dipakai) / 1000) * 1000);
    const k = { pph25: 0, pph22: 0, pph23: 0, lain: 0, ...(x.kredit || {}) }, dipotong = k.pph22 + k.pph23 + k.lain;
    let fas = 0, umum = 0;
    if (op) umum = root.progressivePasal17(pkp, `${tahun}-12-31`);
    else if (A) {
      const r = root.calculateTax({ taxType: 'PPh Badan', date: `${tahun}-12-31`, pkp, peredaran: bruto });
      if (!r.ok) throw new Error(r.msg || 'PPh Badan tidak bisa dihitung');
      fas = r.otherTaxBase; umum = r.finalTax;
    }
    const final = x.final == null ? bulat((op ? Math.max(0, omzet - BEBAS_OP) : omzet) * tarifFinal(`${tahun}-12-31`)) : bulat(x.final);
    const pph = fin ? final : umum, kredit = fin ? angka(x.finalSetor) : k.pph25 + dipotong;
    return {
      skema: fin ? 'final' : 'umum', op: !!op, tarif: A ? A.tarif : 0, dasar: A ? A.dasar : '', fiskal, omzet, bruto,
      rugi, komp: rugi.dipakai, rg: rugi.tersedia, pkp, fas, umum, final, pph, kreditRinci: k, dipotong, kredit, p29: pph - kredit,
      /* pada skema final, PPh 22/23 yang terlanjur dipotong tidak mengurangi PPh final */
      lebihPotong: fin ? dipotong : 0
    };
  }

  /* ---------- syarat PPh final 0,5% ----------
     boleh: true, false, atau null bila datanya belum cukup. sampai: tahun pajak terakhir, null bila tanpa batas waktu */
  function layakFinal({ tahun, bentuk, daftar, omzetLalu, umumSejak }) {
    const dasar = tahun >= 2026 ? 'PP 55/2022 Pasal 57–61 sebagaimana diubah PP 20/2026' : 'PP 55/2022 Pasal 57–61';
    const op = orangPribadi(bentuk), kurang = [], jawab = (boleh, sebab, sampai) => ({ boleh, sebab, sampai: sampai === undefined ? null : sampai, kurang, dasar });
    if (tahun < 2022) return jawab(null, 'Tahun pajak sebelum 2022 belum bisa dinilai di aplikasi ini.');
    if (!op && !LAMA[bentuk]) return bentuk === 'Yayasan' ? jawab(false, 'Yayasan tidak termasuk yang boleh memakai PPh final 0,5%.') : jawab(null, 'Isi bentuk usaha dulu di Profil usaha.');
    if (umumSejak && umumSejak <= tahun) return jawab(false, `Tarif umum sudah dipilih sejak tahun pajak ${umumSejak}, jadi tidak bisa kembali ke PPh final.`);
    const terdaftar = /^\d{4}-\d\d-\d\d$/.test(daftar || '') ? daftar : '', thn = +terdaftar.slice(0, 4);
    if (terdaftar && thn > tahun) return jawab(null, 'Tanggal terdaftar NPWP lebih baru dari tahun pajaknya. Periksa lagi tanggalnya.');
    const baru = terdaftar && thn === tahun, omzetAda = omzetLalu !== '' && omzetLalu != null && Number.isFinite(+omzetLalu);
    if (omzetAda && +omzetLalu > BATAS_FINAL) return jawab(false, `Omzet ${tahun - 1} ${juta(omzetLalu)}, lebih dari Rp4,8 miliar.`);
    let sampai = null;
    if (!op && bentuk !== 'PT Perorangan') {
      if (!terdaftar) kurang.push('tanggal terdaftar NPWP');
      else {
        if (bentuk !== 'Koperasi' && terdaftar >= PP20) return jawab(false, `${bentuk} yang terdaftar sejak 22 April 2026 tidak boleh memakai PPh final 0,5%.`);
        /* yang terdaftar sebelum PP 23/2018 dihitung sejak 2018 (Pasal 69); BUM desa lama sejak 2022 (Pasal 59 ayat (2)) */
        sampai = Math.max(/^BUMDes/.test(bentuk) ? 2022 : 2018, thn) + LAMA[bentuk] - 1;
        /* peralihan koperasi: PP 20/2026 Pasal II angka 1 huruf b */
        if (bentuk === 'Koperasi' && terdaftar < PP20 && sampai >= 2024 && sampai <= 2029 && tahun >= 2025) sampai = 2029;
        if (tahun > sampai) return jawab(false, `Masa ${LAMA[bentuk]} tahun untuk ${bentuk} yang terdaftar tahun ${thn} sudah habis di tahun pajak ${sampai}.`, sampai);
      }
    }
    if (!omzetAda && !baru) kurang.push(`omzet ${tahun - 1}`);
    if (kurang.length) return jawab(null, `Isi ${kurang.join(' dan ')} supaya syaratnya bisa diperiksa.`, sampai);
    return jawab(true, sampai ? `Boleh dipakai sampai tahun pajak ${sampai}, selama omzet setahun tidak lebih dari Rp4,8 miliar.` : 'Boleh dipakai tanpa batas waktu, selama omzet setahun tidak lebih dari Rp4,8 miliar.', sampai);
  }

  /* angsuran PPh 25 tahun berikutnya: PPh terutang dikurangi yang dipotong pihak lain, dibagi 12 (UU PPh Pasal 25 ayat (1)).
     Tahun pertama setelah skema final: nihil (PMK 81/2024 Pasal 237) */
  const angsuran = h => (h.skema === 'final' ? 0 : Math.max(0, bulat((h.pph - h.dipotong) / 12)));

  /* hitungan setahun dari omzet dan laba fiskal yang diperkirakan */
  function andai(x) {
    const umum = hitung({ ...x, skema: 'umum', final: null }), final = umum.final;
    return { umum, final, hemat: Math.abs(umum.pph - final), pilih: umum.pph === final ? '' : umum.pph < final ? 'umum' : 'final', terpakai: umum.omzet / BATAS_FINAL };
  }

  root.PphBadan = Object.freeze({ BATAS_FINAL, BATAS_31E, BEBAS_OP, LAMA, orangPribadi, aturan, tarifFinal, pakaiRugi, finalBulan, hitung, layakFinal, angsuran, andai });
})(typeof window === 'undefined' ? globalThis : window);
