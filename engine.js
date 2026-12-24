/* Mesin pembukuan & pajak: transaksi -> jurnal -> neraca saldo -> LR/Neraca -> pajak.
   Logika mengikuti sheet "Aturan Jurnal", "Stok Opname", "HPP Produksi", "LR", "Neraca",
   "SPT Masa PPN", "KK Ekualisasi", "LR Fiskal", "PPh Badan" pada workbook simulasi Excel. */
'use strict';
const R = x => Math.round(x || 0);
const sum = (a, f) => a.reduce((s, x) => s + (f ? f(x) : x), 0);
const yOf = d => +String(d).slice(0, 4), mOf = d => +String(d).slice(5, 7);
const pad = (n, w = 2) => String(n).padStart(w, '0');
const lastDay = (y, m) => new Date(y, m, 0).getDate();
const addMonthEnd = (y, m) => { m++; if (m > 12) { m = 1; y++; } return `${y}-${pad(m)}-${pad(lastDay(y, m))}`; };
const addMonthDay = (y, m, d) => { m++; if (m > 12) { m = 1; y++; } return `${y}-${pad(m)}-${pad(d)}`; };
const dDiff = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const monthsLate = (due, paid) => { if (paid <= due) return 0; const a = new Date(due), b = new Date(paid); let n = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); if (b.getDate() > a.getDate()) n++; return Math.max(1, n); };

const JENIS = {
  'Penjualan': { p: 'PJ', g: 'jual' }, 'Pembelian Barang': { p: 'PB', g: 'beli' }, 'Biaya': { p: 'BY', g: 'biaya' },
  'Terima Pelunasan Penjualan': { p: 'KM', g: 'terima' }, 'Bayar Utang Pembelian': { p: 'KK', g: 'bayar' },
  'Retur Penjualan': { p: 'RJ', g: 'lain' }, 'Retur Pembelian': { p: 'RB', g: 'lain' }, 'Terima Uang Muka': { p: 'UM', g: 'lain' },
  'Bayar Uang Muka': { p: 'UM', g: 'lain' }, 'Pembelian Aset': { p: 'AT', g: 'lain' }, 'Penjualan Aset': { p: 'JA', g: 'lain' }, 'Setoran Modal': { p: 'KM', g: 'lain' },
  'Pengambilan Pribadi': { p: 'KK', g: 'lain' }, 'Terima Pinjaman': { p: 'KM', g: 'lain' }, 'Bayar Cicilan Pinjaman': { p: 'KK', g: 'lain' },
  'Pendapatan Lain': { p: 'KM', g: 'lain' }, 'Pengeluaran Lain': { p: 'KK', g: 'lain' }, 'Pindah Dana': { p: 'PD', g: 'lain' },
  'Bayar Pajak': { p: 'BP', g: 'pajak' }, 'Jurnal Umum': { p: 'JU', g: 'jurnal' }, 'Jurnal Penyesuaian': { p: 'JP', g: 'jurnal' },
  'Jurnal Pembalik': { p: 'RV', g: 'jurnal' }, 'Penyesuaian Persediaan': { p: 'PS', g: 'lain' }, 'Produksi': { p: 'PR', g: 'produksi' }
};
const PPN_MODES = {
  NL: 'PPN 12% (DPP nilai lain 11/12)', NLI: 'PPN 12% (DPP 11/12) · harga termasuk PPN',
  FULL: 'PPN barang mewah (DPP 100%)', BEBAS: 'Dibebaskan / tidak kena PPN', NONE: 'Tanpa PPN (bukan PKP / bukan objek)'
};
const PPH_JENIS = { 'PPh 21': { t: 0.05, utang: '2191-04', kode: '21-100-01' }, 'PPh 23': { t: 0.02, utang: '2191-05', kode: '24-104-01' },
  'PPh 4(2)': { t: 0.10, utang: '2191-06', kode: '28-403-01' }, 'PPh 22': { t: 0.015, utang: '2191-07', kode: '22-100-08' }, 'PPh 26': { t: 0.20, utang: '2191-08', kode: '27-100-99' } };
const PAJAK_SETOR = { 'PPN': { akun: '2191-01', kap: '411211-100' }, 'PPh 21': { akun: '2191-04', kap: '411121-100' }, 'PPh 23': { akun: '2191-05', kap: '411124-104' },
  'PPh 4(2)': { akun: '2191-06', kap: '411128-403' }, 'PPh 22': { akun: '2191-07', kap: '411122-100' }, 'PPh 26': { akun: '2191-08', kap: '411127-100' },
  'PPh 25': { akun: '1423-03', kap: '411126-100' }, 'PPh 29': { akun: '2191-03', kap: '411126-200' }, 'PPh Final UMKM': { akun: '5399-02', kap: '411128-420' },
  'STP / sanksi': { akun: '5399-01', kap: '411124-300' } };

/* tarif PPN berdasarkan tanggal melalui centralized tax engine */
function ppnRate(tgl, mode) {
  const m = mode === 'NLI' ? 'NL' : (mode || 'NL');
  if (typeof resolveTaxRule === 'function') {
    const res = resolveTaxRule('PPN', { date: tgl || '2026-01-01', objectCode: m });
    if (res.ok && res.rule) {
      return Object.defineProperties(
        { r: res.rule.rate, f: res.rule.baseFactor, kode: res.rule.kodeFaktur || '01' },
        { ruleId: { value: res.rule.id }, legalRef: { value: res.rule.legalRef }, effectiveStart: { value: res.rule.effectiveStart } }
      );
    }
  }
  if (tgl < '2022-04-01') return { r: 0.10, f: 1, kode: '01' };
  if (tgl < '2025-01-01') return { r: 0.11, f: 1, kode: '01' };
  if (mode === 'FULL') return { r: 0.12, f: 1, kode: '01' };
  return { r: 0.12, f: 11 / 12, kode: '04' };
}

const _coa = {};
function coaOf(c) {
  const k = c.sektor; if (_coa[k]) return _coa[k];
  const m = {}; for (const r of SECTORS[k].coa) m[r[0]] = { code: r[0], nama: r[1], akun: r[2], namaAkun: r[3], kel: r[4], pos: r[5], n: r[6], kor: r[7], eku: r[8] || '' };
  const akunN = {}; for (const r of SECTORS[k].coa) if (!akunN[r[2]]) akunN[r[2]] = r[6];
  return (_coa[k] = { m, akunN });
}
function auditCOA(sektor) {
  const s = SECTORS[sektor];
  if (!s) return { ok: false, errors: ['Sektor tidak ditemukan'] };
  const errors = [], seen = new Set();
  const lrCodes = new Set(s.lr.map(x => x[0]).filter(Boolean));
  const nerCodes = new Set(s.ner.map(x => x[0]).filter(Boolean));
  for (const [code, nama, ak4, nama4, kel, pos, norm] of s.coa) {
    if (seen.has(code)) errors.push(`Duplikat kode COA: ${code}`);
    seen.add(code);
    if (!/^\d{4}-\d{2}$/.test(code)) errors.push(`Format kode tidak valid: ${code}`);
    if (pos === 'Neraca' && !nerCodes.has(ak4)) errors.push(`Akun ${code} (${ak4}) tidak ada di struktur Neraca`);
    if (pos === 'Laba Rugi' && !lrCodes.has(ak4)) errors.push(`Akun ${code} (${ak4}) tidak ada di struktur Laba Rugi`);
    if (!['D', 'K'].includes(norm)) errors.push(`Normal balance tidak valid pada ${code}: ${norm}`);
    const isContra = /Akumulasi|Cadangan|Retur|Potongan|Penyesuaian Penjualan|Pembatalan|Persediaan Akhir|Prive|Pengambilan Pribadi/i.test(nama);
    if (isContra) {
      const exp = code[0] === '1' ? 'K' : code[0] === '2' ? 'D' : code[0] === '3' ? 'D' : code[0] === '4' ? 'D' : 'K';
      if (norm !== exp) errors.push(`Kontra akun ${code} (${nama}) normal balance ${norm}, seharusnya ${exp}`);
    }
  }
  for (const [j, ru] of Object.entries(s.rules)) {
    for (let i = 1; i < ru.length; i++) if (ru[i] && !ru[i].startsWith('(') && !seen.has(ru[i])) errors.push(`Rule ${j} menunjuk akun tidak valid: ${ru[i]}`);
  }
  for (const [j, cats] of Object.entries(s.cats)) {
    for (const [nm, a1, a2] of cats) {
      if (a1 && !seen.has(a1)) errors.push(`Kategori ${j}:${nm} menunjuk akun tidak valid: ${a1}`);
      if (a2 && !seen.has(a2)) errors.push(`Kategori ${j}:${nm} menunjuk akun sisa tidak valid: ${a2}`);
    }
  }
  return { ok: errors.length === 0, count: s.coa.length, errors };
}
function acctName(c, code) { const a = coaOf(c).m[code]; return a ? a.nama : (code || ''); }
function rekName(c, code) { return (c.rekening && c.rekening[code]) || acctName(c, code); }
function ruleOf(c, jenis) { const r = SECTORS[c.sektor].rules[jenis]; return r ? { arah: r[0], pokok: r[1], sisa: r[2], ppn: r[3], pph: r[4], diskon: r[5] } : null; }
function catsOf(c, jenis) { return (SECTORS[c.sektor].cats[jenis] || []).map(x => ({ kat: x[0], akun: x[1], sisa: x[2] })); }
function catOf(c, jenis, kat) { return catsOf(c, jenis).find(x => x.kat === kat) || null; }

/* ===== hitung satu transaksi ===== */
function calcTrx(c, t) {
  const mode = t.ppn || 'NONE', rr = ppnRate(t.tgl || '2026-01-01', mode);
  const lines = (t.lines || []).map(l => {
    const qty = +l.qty || 0, harga = +l.harga || 0, disk = +l.diskon || 0;
    const bruto = R(qty * harga);
    let net = bruto - disk, dpp = 0, dppNL = 0, ppn = 0, pokok = bruto;
    if (mode === 'NL' || mode === 'FULL') { dpp = net; dppNL = R(net * rr.f); ppn = R(dppNL * rr.r); }
    else if (mode === 'NLI') { const gross = net; net = R(gross / (1 + rr.r * rr.f)); dppNL = R(net * rr.f); ppn = gross - net; dpp = net; pokok = net + disk; }
    else if (mode === 'BEBAS') { dpp = net; }
    return { ...l, qty, harga, bruto, diskon: disk, pokok, net, dpp, dppNL, ppn };
  });
  const tot = { bruto: sum(lines, l => l.pokok), diskon: sum(lines, l => l.diskon), net: sum(lines, l => l.net), dpp: sum(lines, l => l.dpp), dppNL: sum(lines, l => l.dppNL), ppn: sum(lines, l => l.ppn) };
  let pph = 0, pphDpp = 0;
  if (t.pph && t.pph.jenis) { pphDpp = t.pph.dpp != null && t.pph.dpp !== '' ? +t.pph.dpp : tot.net; pph = R(pphDpp * (+t.pph.tarif || 0)); }
  tot.pph = pph; tot.pphDpp = pphDpp; tot.total = tot.net + tot.ppn - pph;
  if (t.refs) { tot.bayar = sum(t.refs, r => +r.bayar || 0); tot.pot = sum(t.refs, r => +r.potongan || 0); tot.total = tot.bayar + tot.pot; }
  else tot.bayar = Math.min(+t.bayar || 0, tot.total);
  tot.sisa = (t.refs ? 0 : tot.total - (+t.bayar || 0));
  tot.kode = mode === 'BEBAS' ? '08' : rr.kode;
  return { lines, tot, rr };
}

/* ===== jurnal otomatis per transaksi (Aturan Jurnal) ===== */
function journalOf(c, t) {
  const J = [], add = (akun, d, k, ket) => { if (R(d) || R(k)) J.push({ akun, d: R(d), k: R(k), ket: ket || '' }); };
  const j = t.jenis;
  if (j === 'Jurnal Umum' || j === 'Jurnal Penyesuaian' || j === 'Jurnal Pembalik') { for (const l of t.jurnal || []) add(l.akun, +l.d || 0, +l.k || 0, l.ket); return J; }
  if (j === 'Produksi' || j === 'Penyesuaian Persediaan') return J;
  const ru = ruleOf(c, j); if (!ru) return J;
  const rek = t.rek || '1101-02';
  if (j === 'Pindah Dana') { add(t.rekTujuan || '1101-01', +t.bayar, 0); add(rek, 0, +t.bayar); return J; }
  const { lines, tot } = calcTrx(c, t), masuk = ru.arah === 'Masuk';
  if (j === 'Penjualan Aset' && t.asetId) {
    const a = asetList(c).find(x => x.id === t.asetId);
    if (a) {
      const dispQty = Math.min(a.qty, +(t.lines && t.lines[0] && t.lines[0].qty) || 1);
      const ratio = dispQty / a.qty;
      const costOut = R(a.harga * ratio);
      const ak = akumAsetSampai(a, t.tgl, dispQty), nb = costOut - ak, gain = tot.net - nb;
      add(a.akun, 0, costOut, 'Pelepasan ' + a.nama);
      if (ak && a.akum) add(a.akum, ak, 0, 'Hapus akum. penyusutan ' + a.nama);
      if (gain > 0) add('4503-01', 0, gain, 'Keuntungan penjualan ' + a.nama);
      else if (gain < 0) add('5405-01', -gain, 0, 'Kerugian penjualan ' + a.nama);
      if (tot.ppn) add(ru.ppn, 0, tot.ppn, 'PPN Pasal 16D');
      if (tot.pph) { const pj = t.pph.jenis; add(pj === 'PPh 4(2)' ? '5399-02' : pj === 'PPh 23' ? '1423-05' : pj === 'PPh 22' ? '1423-04' : '1423-02', tot.pph, 0, pj); }
      if (+t.bayar) add(rek, Math.min(+t.bayar, tot.total), 0);
      const sisa = tot.total - Math.min(+t.bayar || 0, tot.total);
      if (sisa) add(ru.sisa, sisa, 0, 'Sisa belum dibayar');
      return J;
    }
  }
  const lawan = (a, v, ket) => masuk ? add(a, 0, v, ket) : add(a, v, 0, ket);
  const kas = (a, v, ket) => masuk ? add(a, v, 0, ket) : add(a, 0, v, ket);
  if (t.refs) { // pelunasan piutang / utang
    const ct = catOf(c, j, t.kat) || { akun: ru.pokok, sisa: '' };
    lawan(ct.akun, tot.bayar + tot.pot, t.refs.map(r => r.no).join(', '));
    if (ct.sisa) kas(ct.sisa, tot.bayar); else kas(rek, tot.bayar);
    if (tot.pot) kas(ru.diskon || ru.pokok, tot.pot, 'Potongan pelunasan');
    return J;
  }
  if (j === 'Bayar Pajak') {
    const ps = PAJAK_SETOR[t.pajak && t.pajak.jenis] || { akun: ru.pokok };
    lawan(ps.akun, tot.net, `${t.pajak ? t.pajak.jenis + ' masa ' + t.pajak.masa : ''}`); kas(rek, tot.bayar); if (tot.sisa) kas(ru.sisa, tot.sisa);
    return J;
  }
  for (const l of lines) {
    const ct = catOf(c, j, l.kat || t.kat) || { akun: ru.pokok };
    const useDisk = ru.diskon && masuk;
    lawan(ct.akun, useDisk ? l.pokok : l.net, l.barang || l.kat || '');
    if (useDisk && l.diskon) kas(ru.diskon, l.diskon, 'Diskon ' + (l.barang || ''));
  }
  if (tot.ppn) lawan(ru.ppn, tot.ppn, 'PPN');
  if (tot.pph) {
    const pj = t.pph.jenis;
    const acc = masuk ? (pj === 'PPh 4(2)' ? '5399-02' : pj === 'PPh 23' ? '1423-05' : pj === 'PPh 22' ? '1423-04' : '1423-02') : (PPH_JENIS[pj] ? PPH_JENIS[pj].utang : ru.pph);
    kas(acc, tot.pph, pj);
  }
  if (+t.bayar) kas(rek, Math.min(+t.bayar, tot.total));
  const sisa = tot.total - Math.min(+t.bayar || 0, tot.total);
  if (sisa) { const ct = catOf(c, j, (lines[0] && lines[0].kat) || t.kat); kas((ct && ct.sisa) || ru.sisa, sisa, 'Sisa belum dibayar'); }
  return J;
}

/* ===== persediaan ===== */
function invMap(c) {
  if (c.sektor === 'manufaktur') return { bahan: ['1402-01', '5021-01', '5032-01'], penolong: ['1402-02', '5069-01', '5069-01'], jadi: ['1404-01', '5008-01', '5009-01'], wip: ['1403-01', '5090-01', '5099-01'] };
  if (c.sektor === 'jasa') return { dagang: ['1401-01', '5020-10', '5020-11'] };
  return { dagang: ['1401-01', '5008-01', '5009-01'] };
}
const KELAS_LABEL = { dagang: 'Barang dagangan', bahan: 'Bahan baku', penolong: 'Bahan penolong', jadi: 'Barang jadi', wip: 'Barang dalam proses' };
function kelasOf(c, b) { return c.sektor === 'manufaktur' ? (b.kelas || 'bahan') : 'dagang'; }

/* ===== aset tetap & penyusutan ===== */
const MASA = [[/Kelompok 1/, 4], [/Kelompok 2/, 8], [/Kelompok 3/, 16], [/Kelompok 4/, 20], [/Bangunan Tidak Permanen/, 10], [/Bangunan/, 20]];
function isReversedIn(c, t, maxY) {
  if (!t || !t.reversedBy) return false;
  const rv = c.trx.find(x => x.id === t.reversedBy && x.status === 'disetujui');
  if (!rv) return false;
  return maxY == null || yOf(rv.tgl) <= maxY;
}
function asetList(c, maxY) {
  const out = [];
  for (const t of c.trx) if (t.jenis === 'Pembelian Aset' && t.status === 'disetujui' && !isReversedIn(c, t, maxY)) {
    const { lines } = calcTrx(c, t);
    lines.forEach((l, i) => {
      const ct = catOf(c, 'Pembelian Aset', l.kat) || {}; const ms = MASA.find(m => m[0].test(l.kat || ''));
      const a4 = (ct.akun || '').slice(0, 4);
      let akum = ''; const coa = coaOf(c).m;
      if (c.sektor === 'jasa') akum = ct.akun === '1521-02' ? '1522-01' : '1522-02';
      else { const nx = String(+a4 + 1); akum = Object.keys(coa).find(k => coa[k].akun === nx) || ''; }
      out.push({ id: t.id + ':' + i, nama: l.barang || l.kat, kat: l.kat, tgl: t.tgl, qty: +l.qty || 1, harga: l.net, residu: Math.max(0, +l.residu || 0), revisi: (c.asetRevisi && c.asetRevisi[t.id + ':' + i]) || l.revisi || [], akun: ct.akun, akum, tahun: +l.tahun > 0 ? +l.tahun : (ms ? ms[1] : 0), lokasi: l.lokasi || 'Kantor' });
    });
  }
  return out;
}
function asetDisposals(c, maxY) {
  const m = {};
  for (const t of c.trx) if (t.jenis === 'Penjualan Aset' && t.status === 'disetujui' && t.asetId && !isReversedIn(c, t, maxY) && (maxY == null || yOf(t.tgl) <= maxY)) {
    const q = +(t.lines && t.lines[0] && t.lines[0].qty) || 1;
    const e = m[t.asetId] || (m[t.asetId] = { list: [], disposedQty: 0, tgl: '' });
    e.list.push({ id: t.id, tgl: t.tgl, qty: q });
    e.disposedQty += q;
    if (!e.tgl || t.tgl > e.tgl) e.tgl = t.tgl;
  }
  return m;
}
function assetUnitMonthlyDeps(a, endIdx) {
  const start = yOf(a.tgl) * 12 + mOf(a.tgl) - 1;
  if (!a.tahun || endIdx < start) return [];
  const revs = {};
  for (const rv of a.revisi || []) if (rv && rv.tgl) revs[yOf(rv.tgl) * 12 + mOf(rv.tgl) - 1] = rv;
  let nbUnit = a.harga / a.qty, resUnit = (a.residu || 0) / a.qty, remMonths = a.tahun * 12;
  let rateUnit = remMonths > 0 ? Math.max(0, (nbUnit - resUnit) / remMonths) : 0;
  const out = [];
  for (let idx = start; idx <= endIdx; idx++) {
    const rv = revs[idx];
    if (rv) {
      if (rv.sisaBulan != null) remMonths = Math.max(1, +rv.sisaBulan);
      if (rv.residu != null) resUnit = Math.max(0, +rv.residu) / a.qty;
      rateUnit = remMonths > 0 ? Math.max(0, (nbUnit - resUnit) / remMonths) : 0;
    }
    const depUnit = remMonths > 0 && nbUnit > resUnit + 1e-6 ? Math.min(rateUnit, nbUnit - resUnit) : 0;
    out[idx] = depUnit;
    nbUnit -= depUnit;
    if (remMonths > 0) remMonths--;
  }
  return out;
}
function akumAsetSampai(a, tglJual, dispQty) {
  if (!a || !a.tahun || !tglJual || tglJual <= a.tgl) return 0;
  const dq = dispQty != null ? dispQty : a.qty;
  const start = yOf(a.tgl) * 12 + mOf(a.tgl) - 1, dispIdx = yOf(tglJual) * 12 + mOf(tglJual) - 1;
  const deps = assetUnitMonthlyDeps(a, dispIdx - 1);
  let tot = 0;
  for (let y = yOf(a.tgl); y <= yOf(tglJual); y++) {
    let raw = 0;
    for (let m = 1; m <= 12; m++) {
      const idx = y * 12 + m - 1;
      if (idx >= start && idx < dispIdx && deps[idx]) raw += deps[idx] * dq;
    }
    if (raw) tot += R(raw);
  }
  return tot;
}
function penyusutan(c, Y, toM = 12, fromM = 1) {
  const rows = [], disp = asetDisposals(c, Y);
  for (const a of asetList(c, Y)) {
    if (!a.tahun || yOf(a.tgl) > Y || (yOf(a.tgl) === Y && mOf(a.tgl) > toM)) continue;
    const d = disp[a.id], deps = assetUnitMonthlyDeps(a, Y * 12 + toM - 1);
    let rawPrior = 0, rawPeriod = 0, activeEnd = 0;
    for (let m = 1; m <= toM; m++) {
      const idx = Y * 12 + m - 1;
      const sold = d ? sum(d.list.filter(x => (yOf(x.tgl) * 12 + mOf(x.tgl) - 1) <= idx), x => x.qty) : 0;
      const rem = Math.max(0, a.qty - sold);
      const depU = deps[idx] || 0;
      if (m < fromM) rawPrior += depU * rem;
      else rawPeriod += depU * rem;
      if (m === toM) activeEnd = rem;
    }
    const nilai = R(rawPeriod);
    if (!nilai) continue;
    let akumAwal = R(rawPrior);
    const soldBeforeY = d ? sum(d.list.filter(x => yOf(x.tgl) < Y), x => x.qty) : 0;
    const remStartY = Math.max(0, a.qty - soldBeforeY);
    for (let y = yOf(a.tgl); y < Y; y++) {
      let ry = 0;
      for (let m = 1; m <= 12; m++) ry += (deps[y * 12 + m - 1] || 0) * remStartY;
      if (ry) akumAwal += R(ry);
    }
    const beban = c.sektor === 'manufaktur' && a.lokasi === 'Pabrik' ? '5058-01' : '5314-01';
    rows.push({ ...a, bulan: 0, nilai, akumAwal, beban, dijual: d && activeEnd === 0 ? d.tgl : '', remQty: activeEnd });
  }
  return rows;
}

/* ===== satu tahun buku ===== */
const _yc = new Map();
function trxYear(c, Y) { return c.trx.filter(t => t.status === 'disetujui' && yOf(t.tgl) === Y); }
function voucherMap(c) {
  const key = c._rev; if (c._vm && c._vm.k === key) return c._vm.m;
  const m = {}, seq = {};
  const sorted = [...c.trx].sort((a, b) => (a.tgl + a.id).localeCompare(b.tgl + b.id));
  const seen = {};
  for (const t of sorted) {
    const pre = (JENIS[t.jenis] || { p: 'TR' }).p, ym = t.tgl.slice(0, 7);
    const grp = t.jenis + '|' + t.no; if (seen[grp] && t.jenis !== 'Jurnal Umum') { m[t.id] = seen[grp]; continue; }
    const k = pre + ym; seq[k] = (seq[k] || 0) + 1;
    const v = `${pre} ${pad(seq[k], 3)}/${t.tgl.slice(8, 10)}/${t.tgl.slice(5, 7)}/${t.tgl.slice(0, 4)}`;
    m[t.id] = v; seen[grp] = v;
  }
  c._vm = { k: key, m }; return m;
}

function computeInventoryAndAdjustments(c, Y, opening, stockOpen, pre, ty, post, dEnd, includeOpname) {
  const coa = coaOf(c);
  const op = includeOpname ? ((c.opname || {})[Y] || { rows: {} }) : { rows: {} };
  const inv = invMap(c), items = (c.barang || []).filter(b => b.tipe !== 'B');
  const mv = {}; for (const b of items) mv[b.nama] = { beliQ: 0, beliV: 0, jualQ: 0, pakai: 0, hasil: 0, adjQ: 0 };
  for (const t of ty) {
    if (isReversedIn(c, t, Y)) continue;
    if (t.jenis === 'Produksi') { for (const l of t.lines || []) if (mv[l.barang]) { if (l.arah === 'hasil') mv[l.barang].hasil += +l.qty; else mv[l.barang].pakai += +l.qty; } continue; }
    if (t.jenis === 'Penyesuaian Persediaan') { for (const l of t.lines || []) if (mv[l.barang]) { const q = Math.abs(+l.qty || 0); mv[l.barang].adjQ += l.arah === 'tambah' ? q : -q; } continue; }
    const ln = calcTrx(c, t).lines;
    for (const l of ln) { const m = mv[l.barang]; if (!m) continue;
      if (t.jenis === 'Pembelian Barang') { m.beliQ += l.qty; m.beliV += l.net; }
      else if (t.jenis === 'Retur Pembelian') { m.beliQ -= l.qty; m.beliV -= l.net; }
      else if (t.jenis === 'Penjualan') m.jualQ += l.qty;
      else if (t.jenis === 'Retur Penjualan') m.jualQ -= l.qty; }
  }
  const stock = items.map(b => { const o = stockOpen[b.nama] || { qty: 0, nilai: 0 }, m = mv[b.nama];
    const qtySebelumAdj = o.qty + m.beliQ - m.jualQ - m.pakai + m.hasil;
    const qtyBuku = qtySebelumAdj + m.adjQ; const kelas = kelasOf(c, b);
    const avg = kelas === 'jadi' ? 0 : (o.qty + m.beliQ) > 0 ? (o.nilai + m.beliV) / (o.qty + m.beliQ) : (+b.hargaStd || 0);
    const r = op.rows[b.nama] || {};
    return { nama: b.nama, satuan: b.satuan, kelas, std: +b.std || 0, qtyAwal: o.qty, nilaiAwal: o.nilai, ...m, qtySebelumAdj, qtyBuku, avg,
      fisik: r.fisik === '' || r.fisik == null ? null : +r.fisik, override: r.override === '' || r.override == null ? null : +r.override };
  });
  const sumAk = (a4, sign) => sum(Object.keys(pre).filter(k => coa.m[k] && coa.m[k].akun === a4), k => pre[k]) * sign;
  const kelasVal = (kl, f) => sum(stock.filter(s => s.kelas === kl), f);
  let hp = null;
  for (const s of stock) if (s.kelas !== 'jadi') { s.harga = s.override != null ? s.override : s.avg; s.qtyAkhir = s.fisik != null ? s.fisik : s.qtyBuku; s.nilaiSebelumAdj = R(s.qtySebelumAdj * s.harga); s.nilaiAkhir = R(s.qtyAkhir * s.harga); s.selisihQ = s.qtyAkhir - s.qtyBuku; s.selisihV = R(s.selisihQ * s.harga); }
  if (c.sektor === 'manufaktur') {
    const bbAwal = kelasVal('bahan', s => s.nilaiAwal), bbAkhir = kelasVal('bahan', s => s.nilaiSebelumAdj);
    const pnAwal = kelasVal('penolong', s => s.nilaiAwal), pnAkhir = kelasVal('penolong', s => s.nilaiSebelumAdj);
    const wipAwal = opening['1403-01'] || 0, wipAkhir = includeOpname ? (+op.wip || 0) : wipAwal;
    const h = { bbAwal, beli: sumAk('5022', 1), retur: -sumAk('5029', 1), bbAkhir, tkl: sumAk('5050', 1), tktl: sumAk('5051', 1), mesin: sumAk('5052', 1), susut: sumAk('5058', 1), util: sumAk('5059', 1), lain: sumAk('5069', 1) + pnAwal - pnAkhir, pnAwal, pnAkhir, wipAwal, wipAkhir };
    h.bersih = h.beli - h.retur; h.tersedia = h.bbAwal + h.bersih; h.bb = h.tersedia - h.bbAkhir; h.ovh = h.tktl + h.mesin + h.susut + h.util + h.lain; h.produksi = h.bb + h.tkl + h.ovh; h.hpprod = h.produksi + h.wipAwal - h.wipAkhir;
    const jadi = stock.filter(s => s.kelas === 'jadi'), w = sum(jadi, s => s.hasil * (s.std || 1));
    for (const s of jadi) { s.alokasi = w ? R(h.hpprod * s.hasil * (s.std || 1) / w) : 0; s.avg = (s.qtyAwal + s.hasil) > 0 ? (s.nilaiAwal + s.alokasi) / (s.qtyAwal + s.hasil) : 0; }
    h.teralokasi = sum(jadi, s => s.alokasi);
    hp = h;
  }
  for (const s of stock) if (s.kelas === 'jadi') { s.harga = s.override != null ? s.override : s.avg; s.qtyAkhir = s.fisik != null ? s.fisik : s.qtyBuku; s.nilaiSebelumAdj = R(s.qtySebelumAdj * s.harga); s.nilaiAkhir = R(s.qtyAkhir * s.harga); s.selisihQ = s.qtyAkhir - s.qtyBuku; s.selisihV = R(s.selisihQ * s.harga); }
  for (const [kl, [invA, awalA, akhirA]] of Object.entries(inv)) {
    const awal = kl === 'wip' ? (opening[invA] || 0) : kelasVal(kl, s => s.nilaiAwal);
    const wipEnd = includeOpname ? (+op.wip || 0) : (opening[invA] || 0);
    const sebelumAdj = kl === 'wip' ? wipEnd : kelasVal(kl, s => s.nilaiSebelumAdj);
    const akhir = kl === 'wip' ? wipEnd : kelasVal(kl, s => s.nilaiAkhir);
    const selV = akhir - sebelumAdj;
    if (awal) { post({ tgl: dEnd, v: 'JP-02 Persediaan awal', auto: 1, jenis: 'Jurnal Penyesuaian' }, { akun: awalA, d: awal, k: 0, ket: 'Persediaan awal ' + KELAS_LABEL[kl] }); post({ tgl: dEnd, v: 'JP-02 Persediaan awal', auto: 1, jenis: 'Jurnal Penyesuaian' }, { akun: invA, d: 0, k: awal, ket: 'Persediaan awal ' + KELAS_LABEL[kl] }); }
    if (sebelumAdj) { post({ tgl: dEnd, v: 'JP-03 Persediaan akhir', auto: 1, jenis: 'Jurnal Penyesuaian' }, { akun: invA, d: sebelumAdj, k: 0, ket: 'Persediaan akhir ' + KELAS_LABEL[kl] }); post({ tgl: dEnd, v: 'JP-03 Persediaan akhir', auto: 1, jenis: 'Jurnal Penyesuaian' }, { akun: akhirA, d: 0, k: sebelumAdj, ket: 'Persediaan akhir ' + KELAS_LABEL[kl] }); }
    if (selV) {
      const adjAcc = '5399-04';
      if (selV < 0) { post({ tgl: dEnd, v: 'JP-04 Selisih persediaan', auto: 1, jenis: 'Jurnal Penyesuaian' }, { akun: adjAcc, d: -selV, k: 0, ket: 'Selisih/penyesuaian ' + KELAS_LABEL[kl] }); post({ tgl: dEnd, v: 'JP-04 Selisih persediaan', auto: 1, jenis: 'Jurnal Penyesuaian' }, { akun: invA, d: 0, k: -selV, ket: 'Selisih/penyesuaian ' + KELAS_LABEL[kl] }); }
      else { post({ tgl: dEnd, v: 'JP-04 Selisih persediaan', auto: 1, jenis: 'Jurnal Penyesuaian' }, { akun: invA, d: selV, k: 0, ket: 'Selisih/penyesuaian ' + KELAS_LABEL[kl] }); post({ tgl: dEnd, v: 'JP-04 Selisih persediaan', auto: 1, jenis: 'Jurnal Penyesuaian' }, { akun: adjAcc, d: 0, k: selV, ket: 'Selisih/penyesuaian ' + KELAS_LABEL[kl] }); }
    }
  }
  return { stock, hp, op };
}
function computeYear(c, Y) {
  const key = c.id + '|' + c._rev + '|' + Y; if (_yc.has(key)) return _yc.get(key);
  const first = +c.tahunMulai || Y;
  let opening = {}, stockOpen = {};
  if (Y <= first) {
    for (const [k, v] of Object.entries(c.saldoAwal || {})) opening[k] = (opening[k] || 0) + v;
    for (const b of c.barang || []) if (b.tipe !== 'B') stockOpen[b.nama] = { qty: +b.stokAwal || 0, nilai: +b.nilaiAwal || 0 };
  } else {
    const p = computeYear(c, Y - 1); let laba = 0;
    for (const [k, v] of Object.entries(p.bal)) { if (/^[45]/.test(k)) laba += -v; else opening[k] = (opening[k] || 0) + v; }
    opening['3200-01'] = (opening['3200-01'] || 0) - laba;
    for (const s of p.stock) stockOpen[s.nama] = { qty: s.qtyAkhir, nilai: s.nilaiAkhir };
  }
  const vm = voucherMap(c);
  const entries = [];
  const bal = { ...opening };
  const post = (src, e) => { entries.push({ ...e, ...src }); bal[e.akun] = (bal[e.akun] || 0) + e.d - e.k; };
  const ty = trxYear(c, Y).sort((a, b) => a.tgl.localeCompare(b.tgl));
  for (const t of ty) for (const e of journalOf(c, t)) post({ tgl: t.tgl, v: vm[t.id], trx: t.id, jenis: t.jenis }, e);
  // JP-01 penyusutan
  const dep = penyusutan(c, Y); const dEnd = `${Y}-12-31`;
  for (const d of dep) { post({ tgl: dEnd, v: 'JP-01 Penyusutan', auto: 1, jenis: 'Jurnal Penyesuaian' }, { akun: d.beban, d: d.nilai, k: 0, ket: 'Penyusutan ' + d.nama }); post({ tgl: dEnd, v: 'JP-01 Penyusutan', auto: 1, jenis: 'Jurnal Penyesuaian' }, { akun: d.akum, d: 0, k: d.nilai, ket: 'Penyusutan ' + d.nama }); }
  const pre = { ...bal };
  const { stock, hp, op } = computeInventoryAndAdjustments(c, Y, opening, stockOpen, pre, ty, post, dEnd, true);
  // TB
  const tb = Object.keys({ ...opening, ...bal }).filter(k => R(opening[k]) || R(bal[k]) || entries.some(e => e.akun === k)).sort().map(k => {
    const es = entries.filter(e => e.akun === k); return { akun: k, nama: acctName(c, k), awal: R(opening[k]), d: sum(es, e => e.d), k: sum(es, e => e.k), akhir: R(bal[k]) };
  });
  const lr = buildLR(c, bal, opening);
  const ner = buildNeraca(c, bal, opening, lr.laba);
  const res = { Y, opening, entries, bal, pre, stock, hp, dep, tb, lr, ner, op };
  res.cf = buildCashFlow(c, res);
  res.eq = buildEquityChanges(c, res);
  res.cogs = buildCOGSReport(c, res);
  res.closing = buildClosingEntries(c, res);
  _yc.set(key, res); if (_yc.size > 60) _yc.delete(_yc.keys().next().value);
  return res;
}
function akunVal(c, bal, a4) { const coa = coaOf(c); const n = coa.akunN[a4] || 'D'; let v = 0; for (const [k, x] of Object.entries(bal)) if (coa.m[k] && coa.m[k].akun === a4) v += x; return n === 'D' ? v : -v; }
function buildLR(c, bal) {
  const L = SECTORS[c.sektor].lr, v = {}, A = a => akunVal(c, bal, a);
  for (const [code] of L) if (/^\d{4}$/.test(code)) v[code] = A(code);
  const g = k => v[k] || 0, S = (...ks) => sum(ks, g);
  v['4004'] = S('4002', '4003'); v['4020'] = g('4004') - S('4011', '4012', '4013');
  if (c.sektor === 'manufaktur') {
    v['5030'] = g('5022') - g('5029'); v['5031'] = g('5021') + g('5030'); v['5040'] = g('5031') - g('5032');
    v['5070'] = S('5051', '5052', '5058', '5059', '5069'); v['5080'] = S('5040', '5050', '5070'); v['5100'] = g('5080') + g('5090') - g('5099');
    v['5020'] = g('5100') + g('5008') - g('5009');
  } else if (c.sektor === 'dagang') v['5020'] = S('5001', '5003', '5007', '5008') - g('5009');
  else { v['5020'] = A('5020'); v['X_PB'] = g('4021') - g('4013'); v['X_JBP'] = g('5020'); v['4020'] = v['X_PB']; }
  v['4300'] = g('4020') - g('5020');
  v['5400'] = S('5311', '5312', '5313', '5314', '5315', '5316', '5317', '5318', '5319', '5320', '5321', '5322', '5399');
  v['4500'] = g('4300') + g('4199') - g('5400');
  v['4600'] = S('4501', '4503', '4511', '4599'); v['5500'] = S('5405', '5409', '5421', '5499');
  v['4700'] = g('4600') - g('5500'); v['4800'] = g('4500') + g('4700');
  const SUBS = new Set(['4004', '4020', '5030', '5031', '5040', '5070', '5080', '5100', '4300', '5400', '4500', '4600', '5500', '4700', '4800', 'X_PB', 'X_JBP']);
  if (c.sektor !== 'jasa') SUBS.add('5020');
  const rows = L.map(([code, nama]) => ({ code, nama, v: code ? R(g(code)) : null, sub: SUBS.has(code), head: !code }));
  return { rows, v, laba: R(g('4800')), penjualanBersih: R(g('4020')), bruto: R(c.sektor === 'jasa' ? g('4021') : g('4004')) };
}
function buildNeraca(c, bal, opening, laba) {
  const L = SECTORS[c.sektor].ner, rows = []; let sec = null, secs = {}, cur = 0;
  const val = (bl, code) => { const v = sum(Object.keys(bl).filter(k => coaOf(c).m[k] && coaOf(c).m[k].akun === code), k => bl[k]); return code < '2' ? v : -v; };
  const tot = { aset: 0, liab: 0, ekuitas: 0, asetAwal: 0, liabAwal: 0, ekuitasAwal: 0 };
  let curAwal = 0;
  for (const [code, nama] of L) {
    if (!code && !/^Jumlah/i.test(nama)) { sec = nama; cur = 0; curAwal = 0; rows.push({ head: true, nama }); continue; }
    if (!code || ['1700', '2999', '3299', '3300'].includes(code)) {
      if (/^Jumlah/i.test(nama) && !['1700', '2999', '3300'].includes(code)) { rows.push({ sub: true, code, nama, v: R(cur), a: R(curAwal) }); secs[sec] = cur; }
      if (code === '1700') rows.push({ sub: true, code, nama, v: R(tot.aset), a: R(tot.asetAwal), big: 1 });
      if (code === '2999') rows.push({ sub: true, code, nama, v: R(tot.liab), a: R(tot.liabAwal), big: 1 });
      if (code === '3300') rows.push({ sub: true, code, nama, v: R(tot.liab + tot.ekuitas), a: R(tot.liabAwal + tot.ekuitasAwal), big: 1 });
      continue;
    }
    let v = val(bal, code), a = val(opening, code);
    if (code === '3200') v = val(Object.fromEntries(Object.entries(bal).filter(([k]) => !/^[45]/.test(k))), '3200') + laba;
    rows.push({ code, nama, v: R(v), a: R(a) }); cur += v; curAwal += a;
    if (code < '2') { tot.aset += v; tot.asetAwal += a; } else if (code < '3') { tot.liab += v; tot.liabAwal += a; } else { tot.ekuitas += v; tot.ekuitasAwal += a; }
  }
  return { rows, tot, selisih: R(tot.aset - tot.liab - tot.ekuitas) };
}

/* ===== accounting engine: validasi, posting, pembalikan, subledger, laporan & tutup buku ===== */
function isPeriodClosed(c, tgl) {
  const ym = String(tgl || '').slice(0, 7), Y = yOf(tgl);
  return !!((c.closed || {})[ym] || (c.closedYears || {})[Y]);
}
function openItems(c, side, exceptId, asOfYear) {
  const items = {}, isP = side === 'piutang';
  for (const t of c.trx) if (t.status === 'disetujui' && !isReversedIn(c, t, asOfYear) && (asOfYear == null || yOf(t.tgl) <= asOfYear)) {
    if (isP ? ['Penjualan', 'Penjualan Aset'].includes(t.jenis) : ['Pembelian Barang', 'Biaya', 'Pembelian Aset'].includes(t.jenis)) {
      const { tot } = calcTrx(c, t); const k = t.lawan + '|' + t.no;
      if (!items[k]) items[k] = { no: t.no, lawan: t.lawan, tgl: t.tgl, total: 0, sisa: 0, paid: 0 };
      const rem = tot.total - Math.min(+t.bayar || 0, tot.total);
      items[k].total += tot.total; items[k].sisa += rem; items[k].paid += Math.min(+t.bayar || 0, tot.total);
    }
  }
  for (const t of c.trx) if (t.status === 'disetujui' && t.id !== exceptId && !isReversedIn(c, t, asOfYear) && (asOfYear == null || yOf(t.tgl) <= asOfYear)) {
    if (t.refs && (isP ? t.jenis === 'Terima Pelunasan Penjualan' : t.jenis === 'Bayar Utang Pembelian')) {
      for (const r of t.refs) { const k = t.lawan + '|' + r.no; if (items[k]) { const amt = (+r.bayar || 0) + (+r.potongan || 0); items[k].sisa -= amt; items[k].paid += amt; } }
    }
    if (isP ? t.jenis === 'Retur Penjualan' : t.jenis === 'Retur Pembelian') {
      const { tot } = calcTrx(c, t), rem = tot.total - Math.min(+t.bayar || 0, tot.total);
      if (t.ref) { const k = t.lawan + '|' + t.ref; if (items[k]) { items[k].sisa -= rem; items[k].paid += rem; } }
      else if (rem) { const k = t.lawan + '|' + t.no; items[k] = { no: t.no, lawan: t.lawan, tgl: t.tgl, total: -tot.total, sisa: -rem, paid: 0 }; }
    }
  }
  const lw = n => (c.lawan || []).find(l => l.nama === n) || {};
  return Object.values(items).map(x => {
    const d = new Date(x.tgl); d.setDate(d.getDate() + (+lw(x.lawan).termin || 0));
    x.jt = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; x.sisa = R(x.sisa);
    return x;
  });
}
function subledgerReport(c, Y, side) {
  const r = computeYear(c, Y), isP = side === 'piutang', pos = posisi(c);
  const invoices = openItems(c, side, null, Y), byP = {};
  const buckets = { current: 0, d30: 0, d60: 0, d90: 0, over90: 0 };
  for (const x of invoices) {
    const p = byP[x.lawan] || (byP[x.lawan] = { lawan: x.lawan, total: 0, paid: 0, sisa: 0, current: 0, d30: 0, d60: 0, d90: 0, over90: 0, count: 0 });
    p.total += x.total; p.paid += x.paid; p.sisa += x.sisa;
    if (x.sisa > 0) {
      p.count++;
      const d = dDiff(x.jt, pos);
      const bk = d <= 0 ? 'current' : d <= 30 ? 'd30' : d <= 60 ? 'd60' : d <= 90 ? 'd90' : 'over90';
      p[bk] += x.sisa; buckets[bk] += x.sisa;
    }
  }
  const totalSubledger = R(sum(invoices, x => x.sisa));
  const openingUnallocated = R(sum(Object.keys(c.saldoAwal || {}).filter(k => isP ? /^112[23]/.test(k) : /^210[23]/.test(k)), k => isP ? c.saldoAwal[k] : -c.saldoAwal[k]));
  const glBalance = R(sum(Object.keys(r.bal).filter(k => isP ? /^112[23]/.test(k) : /^210[23]/.test(k)), k => isP ? r.bal[k] : -r.bal[k]));
  return { side, invoices, byPartner: Object.values(byP).sort((a, b) => b.sisa - a.sisa), buckets, totalSubledger, openingUnallocated, glBalance, diff: R(glBalance - totalSubledger - openingUnallocated) };
}
function validateTransaction(c, t, opts = {}) {
  const err = (code, msg) => ({ ok: false, code, msg });
  if (!t || !t.jenis) return err('INVALID_DATA', 'Jenis transaksi wajib diisi.');
  if (!t.tgl || !/^\d{4}-\d{2}-\d{2}$/.test(String(t.tgl))) return err('INVALID_DATA', 'Isi tanggal dengan format valid.');
  if (isPeriodClosed(c, t.tgl)) return err('LOCKED_PERIOD', 'Periode ' + String(t.tgl).slice(0, 7) + ' sudah dikunci. Buka kunci di Tutup buku.');
  if (!['Jurnal Umum', 'Jurnal Penyesuaian', 'Jurnal Pembalik', 'Produksi', 'Penyesuaian Persediaan'].includes(t.jenis) && !String(t.no || '').trim()) {
    return err('INVALID_DATA', 'Isi nomor nota / bukti.');
  }
  if (t.jenis === 'Pindah Dana') {
    if (!(+t.bayar > 0)) return err('INVALID_DATA', 'Isi jumlah dana yang dipindah.');
    if (!t.rekTujuan || t.rekTujuan === t.rek) return err('INVALID_DATA', 'Pilih rekening tujuan yang berbeda dari rekening asal.');
  } else if (t.jurnal || ['Jurnal Umum', 'Jurnal Penyesuaian', 'Jurnal Pembalik'].includes(t.jenis)) {
    const ls = t.jurnal || [];
    const d = sum(ls, l => +l.d || 0), k = sum(ls, l => +l.k || 0);
    if (R(d) !== R(k) || R(d) <= 0) return err('UNBALANCED_JOURNAL', 'Jurnal belum seimbang (debit harus sama dengan kredit).');
    if (ls.some(l => (+l.d || +l.k) && !l.akun)) return err('INVALID_COA', 'Pilih akun di setiap baris jurnal.');
  } else if (t.jenis === 'Produksi' || t.jenis === 'Penyesuaian Persediaan') {
    const valid = (t.lines || []).filter(l => l.barang && +l.qty > 0);
    if (!valid.length) return err('INVALID_DATA', 'Isi minimal satu baris barang dan jumlah > 0.');
  } else if (t.refs) {
    const refs = (t.refs || []).filter(r => r.on !== false && (+r.bayar || +r.potongan));
    if (!refs.length) return err('INVALID_DATA', 'Centang minimal satu nota yang dilunasi.');
    const side = t.jenis === 'Terima Pelunasan Penjualan' ? 'piutang' : 'utang';
    const open = openItems(c, side, t.id);
    for (const r of refs) {
      const o = open.find(x => x.no === r.no && x.lawan === t.lawan);
      if (o && (+r.bayar || 0) + (+r.potongan || 0) > o.sisa + 1) {
        return err('OVERPAYMENT', `Jumlah pelunasan ${r.no} melebihi sisa nota (${fmt(o.sisa)}).`);
      }
    }
  } else if (t.lines) {
    const valid = t.lines.filter(l => (+l.qty > 0 && +l.harga >= 0 && (+l.harga > 0 || l.barang)) || (l.barang && +l.qty > 0));
    if (!valid.length) return err('INVALID_DATA', 'Isi minimal satu baris barang/jumlah.');
    if (t.lines.some(l => +l.qty < 0 || +l.harga < 0 || +l.diskon < 0)) return err('INVALID_DATA', 'Qty, harga, dan diskon tidak boleh negatif.');
    if (t.jenis === 'Pembelian Aset') {
      const { lines } = calcTrx(c, t);
      if (lines.some(l => +l.residu < 0 || +l.residu > l.net)) return err('INVALID_DATA', 'Nilai residu harus antara 0 dan harga perolehan.');
    }
  }
  if (t.jenis === 'Penjualan Aset' && t.asetId) {
    const a = asetList(c).find(x => x.id === t.asetId);
    if (!a) return err('INVALID_DATA', 'Aset tetap yang dipilih tidak ditemukan.');
    const disp = asetDisposals(c)[t.asetId];
    const priorSold = disp ? sum(disp.list.filter(x => x.id !== t.id), x => x.qty) : 0;
    const remQty = a.qty - priorSold;
    const dq = +(t.lines && t.lines[0] && t.lines[0].qty) || 1;
    if (dq <= 0 || dq > remQty) return err('INVALID_DATA', `Jumlah unit dijual (${dq}) melebihi sisa unit aset (${remQty}).`);
  }
  if (!opts.allowDuplicate && t.no && !['Jurnal Umum', 'Jurnal Penyesuaian', 'Jurnal Pembalik'].includes(t.jenis)) {
    const dup = c.trx.find(x => x.id !== t.id && x.status !== 'dibatalkan' && !x.reversedBy && x.jenis === t.jenis && x.no === t.no && (x.lawan || '') === (t.lawan || ''));
    if (dup) return err('DUPLICATE_POSTING', `Transaksi ${t.jenis} nomor ${t.no} sudah ada.`);
  }
  const J = journalOf(c, t), coa = coaOf(c).m;
  for (const e of J) if (!coa[e.akun]) return err('INVALID_COA', `Akun COA ${e.akun} tidak ditemukan.`);
  if (R(sum(J, e => e.d)) !== R(sum(J, e => e.k))) return err('UNBALANCED_JOURNAL', 'Jurnal otomatis tidak seimbang.');
  if (!opts.isDraft && !opts.allowNegativeCash && !t.reversalOf) {
    const cashOut = {};
    for (const e of J) if (e.akun.startsWith('1101')) cashOut[e.akun] = (cashOut[e.akun] || 0) + e.k - e.d;
    const outAccs = Object.entries(cashOut).filter(([, v]) => v > 0);
    if (outAccs.length) {
      const cSim = t.id ? { ...c, trx: c.trx.filter(x => x.id !== t.id), _rev: (c._rev || 1) + 999999 } : c;
      const yr = computeYear(cSim, yOf(t.tgl));
      for (const [ak, need] of outAccs) {
        const avail = R(yr.bal[ak] || 0);
        if (avail - R(need) < 0) return err('INSUFFICIENT_FUNDS', `Saldo ${rekName(c, ak)} (${fmt(avail)}) tidak mencukupi untuk pengeluaran ${fmt(need)}.`);
      }
    }
  }
  if (!opts.isDraft && !opts.allowNegativeStock && ['Penjualan', 'Retur Pembelian', 'Produksi', 'Penyesuaian Persediaan'].includes(t.jenis)) {
    const outQ = {}, itemMap = Object.fromEntries((c.barang || []).filter(b => b.tipe !== 'B').map(b => [b.nama, b]));
    for (const l of t.lines || []) {
      if (!l.barang || !itemMap[l.barang]) continue;
      if (t.jenis === 'Produksi' && l.arah === 'hasil') continue;
      if (t.jenis === 'Penyesuaian Persediaan' && l.arah === 'tambah') continue;
      outQ[l.barang] = (outQ[l.barang] || 0) + Math.abs(+l.qty || 0);
    }
    const reqs = Object.entries(outQ).filter(([, q]) => q > 0);
    if (reqs.length) {
      const cSim = t.id ? { ...c, trx: c.trx.filter(x => x.id !== t.id), _rev: (c._rev || 1) + 999998 } : c;
      const yr = computeYear(cSim, yOf(t.tgl));
      for (const [nm, q] of reqs) {
        const st = yr.stock.find(s => s.nama === nm);
        const avail = st ? st.qtyBuku : 0;
        if (avail - q < 0) return err('INSUFFICIENT_STOCK', `Stok ${nm} (${avail}) tidak mencukupi untuk keluar ${q}.`);
      }
    }
  }
  return { ok: true, journal: J };
}
function postBatch(c, trxList, opts = {}) {
  const list = (trxList || []).map(t => JSON.parse(JSON.stringify(t)));
  if (!list.length) return { ok: false, code: 'INVALID_DATA', errors: [{ index: 0, msg: 'Daftar transaksi kosong.' }], msg: 'Daftar transaksi kosong.' };
  const cSim = JSON.parse(JSON.stringify(c));
  const errors = [], validItems = [];
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (opts.createOnly && t.id && cSim.trx.some(x => x.id === t.id)) {
      errors.push({ index: i, tgl: t.tgl, no: t.no || '', code: 'DUPLICATE_POSTING', msg: 'ID transaksi sudah terdaftar.' });
      continue;
    }
    const v = validateTransaction(cSim, t, opts);
    if (!v.ok) { errors.push({ index: i, tgl: t.tgl, no: t.no || '', code: v.code, msg: v.msg }); continue; }
    const idx = cSim.trx.findIndex(x => x.id === t.id);
    if (idx >= 0) cSim.trx[idx] = t; else cSim.trx.push(t);
    cSim._rev = (cSim._rev || 1) + 1;
    validItems.push(t);
  }
  if (errors.length) {
    return { ok: false, code: 'BATCH_INVALID', errors, msg: errors.map(e => `${e.tgl || 'Baris ' + (e.index + 1)}: ${e.msg}`).join(' | ') };
  }
  const snapTrx = JSON.stringify(c.trx), snapAudit = JSON.stringify(c.audit || []), snapRev = c._rev;
  try {
    for (const t of validItems) {
      const idx = c.trx.findIndex(x => x.id === t.id);
      if (idx >= 0) c.trx[idx] = t; else c.trx.push(t);
    }
    c._rev = (c._rev || 1) + 1;
    if (opts.auditMsg) { c.audit = c.audit || []; c.audit.unshift({ at: new Date().toISOString().slice(0, 16), by: opts.by || '', act: opts.auditMsg }); if (c.audit.length > 300) c.audit.length = 300; }
    if (opts.persist) opts.persist();
    return { ok: true, count: validItems.length, trx: validItems };
  } catch (e) {
    c.trx = JSON.parse(snapTrx); c.audit = JSON.parse(snapAudit); c._rev = snapRev;
    return { ok: false, code: 'PERSIST_FAILED', msg: (e && e.message) || 'Gagal menyimpan batch; semua perubahan dibatalkan.' };
  }
}
function parseCSVRows(txt) {
  return String(txt || '').trim().split(/\r?\n/).map(l => {
    const out = []; let cur = '', q = false;
    for (const ch of l) { if (ch === '"') q = !q; else if ((ch === ',' || ch === ';') && !q) { out.push(cur.trim()); cur = ''; } else cur += ch; }
    out.push(cur.trim()); return out;
  });
}
function parseNumID(s) { s = String(s || '').replace(/[^\d,.\-]/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,]/g, ''); return +s || 0; }
function normISODate(s) { s = String(s || '').trim(); let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0]; m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/); if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`; return ''; }
function suggestCOACode(c, kode, nama) {
  const coa = Object.values(coaOf(c).m), n = String(nama || '').toLowerCase();
  const words = n.split(/[^a-z0-9]+/).filter(w => w.length > 2);
  let best = null, bs = 0; for (const a of coa) { const an = a.nama.toLowerCase(); let s = 0; for (const w of words) if (an.includes(w)) s += w.length; if (s > bs) { bs = s; best = a; } }
  if (/^kas/.test(n)) return '1101-01'; if (/bca/.test(n)) return '1101-02'; if (/mandiri/.test(n)) return '1101-03';
  return bs >= 4 ? best.code : '';
}
function importGLBatch(c, csvText, sumber, opts = {}) {
  const raw = parseCSVRows(csvText);
  const rows = raw.filter((r, i) => !(i === 0 && /tanggal|date/i.test(r[0] || '')) && r.some(x => x));
  if (!rows.length) return { ok: false, code: 'INVALID_DATA', msg: 'Belum ada baris GL yang valid.' };
  const badDates = [], unmapped = new Set(), by = {};
  const mapAcc = (k, nm) => (c.glmap || {})[k] || suggestCOACode(c, k, nm);
  rows.forEach((r, i) => {
    const tgl = normISODate(r[0]);
    if (!tgl) { badDates.push(i + 1); return; }
    const d = parseNumID(r[3]), k = parseNumID(r[4]);
    if (d < 0 || k < 0) { badDates.push(i + 1); return; }
    const coaCode = mapAcc(r[1], r[2]);
    if (!coaCode || !coaOf(c).m[coaCode]) unmapped.add(r[1] || r[2] || `Baris ${i + 1}`);
    (by[tgl] = by[tgl] || []).push({ akun: coaCode, d, k, ket: r[5] || r[2] || '' });
  });
  if (badDates.length) return { ok: false, code: 'INVALID_DATA', msg: `Format tanggal/nominal tidak valid pada baris: ${badDates.join(', ')}.` };
  if (unmapped.size) return { ok: false, code: 'INVALID_COA', msg: `Akun belum dipetakan ke COA: ${[...unmapped].join(', ')}.` };
  const st = opts.status || 'disetujui';
  const list = Object.entries(by).map(([tgl, lines]) => {
    const _glHash = tgl + '|' + lines.map(l => `${l.akun}:${R(l.d)}:${R(l.k)}:${(l.ket || '').trim()}`).sort().join(';');
    return {
      id: 'gl-' + tgl.replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 7),
      jenis: 'Jurnal Umum', tgl, no: 'GL-' + tgl.replace(/-/g, ''), lawan: '',
      memo: `Impor ${sumber || 'GL'}: ${lines[0].ket || ''}`,
      jurnal: lines, status: st, by: opts.by || '', at: new Date().toISOString().slice(0, 16), _glHash
    };
  });
  if (!opts.allowDuplicate) {
    const dupDates = list.filter(item => c.trx.some(x => x.status !== 'dibatalkan' && !x.reversedBy && x._glHash && x._glHash === item._glHash)).map(item => item.tgl);
    if (dupDates.length) {
      return { ok: false, code: 'DUPLICATE_IMPORT', msg: `Jurnal GL duplikat terdeteksi pada tanggal ${dupDates.join(', ')}; impor dibatalkan.` };
    }
  }
  return postBatch(c, list, { isDraft: st === 'draft', allowDuplicate: true, allowNegativeCash: opts.allowNegativeCash, by: opts.by, auditMsg: opts.auditMsg || `Impor GL ${list.length} jurnal`, persist: opts.persist });
}
function postTransaction(c, t, opts = {}) {
  const copy = JSON.parse(JSON.stringify(t));
  if (opts.createOnly && copy.id && c.trx.some(x => x.id === copy.id)) {
    return { ok: false, code: 'DUPLICATE_POSTING', msg: 'ID transaksi sudah terdaftar.' };
  }
  const v = validateTransaction(c, copy, opts);
  if (!v.ok) return v;
  const snapTrx = JSON.stringify(c.trx), snapAudit = JSON.stringify(c.audit || []), snapRev = c._rev;
  try {
    const idx = c.trx.findIndex(x => x.id === copy.id);
    if (idx >= 0) c.trx[idx] = copy; else c.trx.push(copy);
    c._rev = (c._rev || 1) + 1;
    if (opts.auditMsg) { c.audit = c.audit || []; c.audit.unshift({ at: new Date().toISOString().slice(0, 16), by: opts.by || copy.by || '', act: opts.auditMsg }); if (c.audit.length > 300) c.audit.length = 300; }
    if (opts.persist) opts.persist();
    return { ok: true, trx: copy, journal: v.journal };
  } catch (e) {
    c.trx = JSON.parse(snapTrx); c.audit = JSON.parse(snapAudit); c._rev = snapRev;
    return { ok: false, code: 'PERSIST_FAILED', msg: (e && e.message) || 'Gagal menyimpan transaksi; perubahan dibatalkan.' };
  }
}
function reverseTransaction(c, trxId, opts = {}) {
  const orig = c.trx.find(x => x.id === trxId);
  if (!orig) return { ok: false, code: 'NOT_FOUND', msg: 'Transaksi tidak ditemukan.' };
  if (orig.status !== 'disetujui') return { ok: false, code: 'INVALID_DATA', msg: 'Hanya transaksi berstatus disetujui yang dapat dibalik.' };
  if (orig.reversedBy) return { ok: false, code: 'DUPLICATE_POSTING', msg: 'Transaksi sudah pernah dibalik.' };
  if (orig.jenis === 'Jurnal Pembalik' || orig.reversalOf) return { ok: false, code: 'INVALID_DATA', msg: 'Jurnal pembalik tidak dapat dibalik ulang.' };
  const revTgl = opts.tgl || orig.tgl;
  if (isPeriodClosed(c, revTgl)) return { ok: false, code: 'LOCKED_PERIOD', msg: 'Periode tanggal pembalikan sudah dikunci.' };
  const origJ = journalOf(c, orig);
  const rev = {
    id: opts.id || ('rev-' + Math.random().toString(36).slice(2, 10)),
    jenis: 'Jurnal Pembalik', tgl: revTgl, no: 'REV-' + (orig.no || orig.id), lawan: orig.lawan || '',
    reversalOf: orig.id, memo: opts.memo || ('Pembalikan ' + orig.jenis + ' ' + (orig.no || '')),
    jurnal: origJ.map(e => ({ akun: e.akun, d: e.k, k: e.d, ket: 'Balik: ' + (e.ket || orig.jenis) })),
    status: 'disetujui', by: opts.by || orig.by || '', at: opts.at || new Date().toISOString().slice(0, 16)
  };
  const snapTrx = JSON.stringify(c.trx), snapAudit = JSON.stringify(c.audit || []), snapRev = c._rev;
  try {
    orig.reversedBy = rev.id;
    c.trx.push(rev);
    c._rev = (c._rev || 1) + 1;
    if (opts.auditMsg !== false) { c.audit = c.audit || []; c.audit.unshift({ at: new Date().toISOString().slice(0, 16), by: rev.by, act: opts.auditMsg || `Balik ${orig.jenis} ${orig.no || ''}` }); if (c.audit.length > 300) c.audit.length = 300; }
    if (opts.persist) opts.persist();
    return { ok: true, reversal: rev, original: orig };
  } catch (e) {
    c.trx = JSON.parse(snapTrx); c.audit = JSON.parse(snapAudit); c._rev = snapRev;
    return { ok: false, code: 'PERSIST_FAILED', msg: (e && e.message) || 'Gagal membalik transaksi.' };
  }
}
function buildCashFlow(c, r) {
  const kasAwal = R(sum(Object.keys(r.opening).filter(k => k.startsWith('1101')), k => r.opening[k]));
  const kasAkhir = R(sum(Object.keys(r.bal).filter(k => k.startsWith('1101')), k => r.bal[k]));
  const grp = {};
  for (const e of r.entries) { const k = e.trx || e.v; (grp[k] = grp[k] || []).push(e); }
  const op = { terimaPelanggan: 0, bayarPemasok: 0, bayarBiaya: 0, bayarBunga: 0, bayarPajak: 0, operasiLain: 0 };
  const inv = { beliAset: 0, jualAset: 0, investasiLain: 0 };
  const fin = { modalMasuk: 0, prive: 0, terimaPinjaman: 0, bayarPokok: 0, pendanaanLain: 0 };
  for (const es of Object.values(grp)) {
    const net = R(sum(es.filter(e => e.akun.startsWith('1101')), e => e.d - e.k));
    if (!net) continue;
    const j = es[0].jenis;
    if (j === 'Pindah Dana') continue;
    if (j === 'Penjualan' || j === 'Terima Pelunasan Penjualan' || j === 'Terima Uang Muka') op.terimaPelanggan += net;
    else if (j === 'Pembelian Barang' || j === 'Bayar Utang Pembelian' || j === 'Bayar Uang Muka') op.bayarPemasok += net;
    else if (j === 'Biaya' || j === 'Pengeluaran Lain') op.bayarBiaya += net;
    else if (j === 'Bayar Pajak') op.bayarPajak += net;
    else if (j === 'Pembelian Aset') inv.beliAset += net;
    else if (j === 'Penjualan Aset') inv.jualAset += net;
    else if (j === 'Setoran Modal') fin.modalMasuk += net;
    else if (j === 'Pengambilan Pribadi') fin.prive += net;
    else if (j === 'Terima Pinjaman') fin.terimaPinjaman += net;
    else if (j === 'Bayar Cicilan Pinjaman') {
      const bunga = R(sum(es.filter(e => e.akun.startsWith('5316')), e => e.d - e.k));
      const bCash = net < 0 ? Math.min(-net, Math.max(0, bunga)) : 0;
      op.bayarBunga -= bCash; fin.bayarPokok += (net + bCash);
    } else {
      const others = es.filter(e => !e.akun.startsWith('1101')).map(e => e.akun);
      if (others.some(a => /^(1200|15|16)/.test(a))) inv.investasiLain += net;
      else if (others.some(a => /^(2201|2301|2303|2304|2192|31|3298)/.test(a))) fin.pendanaanLain += net;
      else op.operasiLain += net;
    }
  }
  const operasi = [['Penerimaan kas dari pelanggan', op.terimaPelanggan], ['Pembayaran kas kepada pemasok', op.bayarPemasok], ['Pembayaran beban usaha & lainnya', op.bayarBiaya], ['Pembayaran bunga pinjaman', op.bayarBunga], ['Pembayaran pajak', op.bayarPajak], ['Arus kas operasi lainnya', op.operasiLain]].filter(([, v]) => v);
  const investasi = [['Perolehan aset tetap', inv.beliAset], ['Hasil penjualan aset tetap', inv.jualAset], ['Arus kas investasi lainnya', inv.investasiLain]].filter(([, v]) => v);
  const pendanaan = [['Setoran modal pemilik', fin.modalMasuk], ['Pengambilan pribadi (prive)', fin.prive], ['Penerimaan pinjaman', fin.terimaPinjaman], ['Pembayaran pokok pinjaman', fin.bayarPokok], ['Arus kas pendanaan lainnya', fin.pendanaanLain]].filter(([, v]) => v);
  const netOperasi = R(sum(operasi, x => x[1])), netInvestasi = R(sum(investasi, x => x[1])), netPendanaan = R(sum(pendanaan, x => x[1]));
  const kenaikanKas = R(netOperasi + netInvestasi + netPendanaan);
  return { kasAwal, operasi, investasi, pendanaan, netOperasi, netInvestasi, netPendanaan, kenaikanKas, kasAkhir, selisih: R((kasAwal + kenaikanKas) - kasAkhir) };
}
function buildEquityChanges(c, r) {
  const modalAwal = R(sum(Object.keys(r.opening).filter(k => /^31(02|20)/.test(k)), k => -r.opening[k]));
  const ditahanAwal = R(sum(Object.keys(r.opening).filter(k => k.startsWith('3200')), k => -r.opening[k]));
  const ociAwal = R(sum(Object.keys(r.opening).filter(k => k.startsWith('3297')), k => -r.opening[k]));
  const lainAwal = R(sum(Object.keys(r.opening).filter(k => k.startsWith('3298')), k => -r.opening[k]));
  const awal = R(modalAwal + ditahanAwal + ociAwal + lainAwal);
  const setoranModal = R(sum(r.entries.filter(e => /^31(02|20)/.test(e.akun)), e => e.k - e.d));
  const laba = R(r.lr.laba);
  const prive = R(sum(r.entries.filter(e => e.akun.startsWith('3298')), e => e.k - e.d));
  const oci = R(sum(r.entries.filter(e => e.akun.startsWith('3297')), e => e.k - e.d));
  const lain = R(sum(r.entries.filter(e => e.akun.startsWith('3200') && !e.auto), e => e.k - e.d));
  const akhir = R(awal + setoranModal + laba + prive + oci + lain);
  return { modalAwal, ditahanAwal, ociAwal, lainAwal, awal, setoranModal, laba, prive, oci, lain, akhir, neracaEkuitas: r.ner.tot.ekuitas, selisih: R(akhir - r.ner.tot.ekuitas) };
}
function buildCOGSReport(c, r) {
  const v = r.lr.v;
  if (c.sektor === 'manufaktur') {
    const h = r.hp || {};
    return {
      sektor: 'manufaktur',
      rows: [
        ['Persediaan awal bahan baku', h.bbAwal || 0], ['Pembelian bersih bahan baku', h.bersih || 0],
        ['Dikurangi: persediaan akhir bahan baku', -(h.bbAkhir || 0)], ['Pemakaian bahan baku', h.bb || 0, 1],
        ['Tenaga kerja langsung', h.tkl || 0], ['Biaya overhead pabrik', h.ovh || 0],
        ['Total biaya produksi', h.produksi || 0, 1], ['Persediaan awal barang dalam proses', h.wipAwal || 0],
        ['Dikurangi: persediaan akhir barang dalam proses', -(h.wipAkhir || 0)], ['Harga pokok produksi (COGM)', h.hpprod || 0, 1],
        ['Persediaan awal barang jadi', v['5008'] || 0], ['Dikurangi: persediaan akhir barang jadi', -(v['5009'] || 0)],
        ['Harga Pokok Penjualan (COGS)', v['5020'] || 0, 1]
      ],
      total: R(v['5020'] || 0)
    };
  }
  if (c.sektor === 'jasa') {
    const subs = Object.keys(r.bal).filter(k => k.startsWith('5020')).sort().map(k => [acctName(c, k), R(r.bal[k] || 0)]);
    return { sektor: 'jasa', rows: [...subs, ['Jumlah Biaya Pokok Jasa', R(v['5020'] || 0), 1]], total: R(v['5020'] || 0) };
  }
  return {
    sektor: 'dagang',
    rows: [
      ['Persediaan awal barang dagangan', v['5008'] || 0], ['Pembelian bersih', v['5001'] || 0],
      ['Ongkos angkut pembelian', v['5003'] || 0], ['Biaya lain terkait pembelian', v['5007'] || 0],
      ['Barang tersedia untuk dijual', (v['5008'] || 0) + (v['5001'] || 0) + (v['5003'] || 0) + (v['5007'] || 0), 1],
      ['Dikurangi: persediaan akhir barang dagangan', -(v['5009'] || 0)],
      ['Harga Pokok Penjualan (COGS)', v['5020'] || 0, 1]
    ],
    total: R(v['5020'] || 0)
  };
}
function computePeriod(c, Y, fromM = 1, toM = 12) {
  fromM = Math.max(1, Math.min(12, +fromM || 1)); toM = Math.max(fromM, Math.min(12, +toM || 12));
  if (fromM === 1 && toM === 12) return computeYear(c, Y);
  let opening = {}, stockOpen = {};
  if (fromM > 1) {
    const prev = computePeriod(c, Y, 1, fromM - 1);
    let laba = 0;
    for (const [k, v] of Object.entries(prev.bal)) { if (/^[45]/.test(k)) laba += -v; else opening[k] = (opening[k] || 0) + v; }
    opening['3200-01'] = (opening['3200-01'] || 0) - laba;
    for (const s of prev.stock) stockOpen[s.nama] = { qty: s.qtyAkhir, nilai: s.nilaiAkhir };
  } else {
    const first = +c.tahunMulai || Y;
    if (Y <= first) {
      for (const [k, v] of Object.entries(c.saldoAwal || {})) opening[k] = (opening[k] || 0) + v;
      for (const b of c.barang || []) if (b.tipe !== 'B') stockOpen[b.nama] = { qty: +b.stokAwal || 0, nilai: +b.nilaiAwal || 0 };
    } else {
      const p = computeYear(c, Y - 1); let laba = 0;
      for (const [k, v] of Object.entries(p.bal)) { if (/^[45]/.test(k)) laba += -v; else opening[k] = (opening[k] || 0) + v; }
      opening['3200-01'] = (opening['3200-01'] || 0) - laba;
      for (const s of p.stock) stockOpen[s.nama] = { qty: s.qtyAkhir, nilai: s.nilaiAkhir };
    }
  }
  const vm = voucherMap(c), entries = [], bal = { ...opening };
  const post = (src, e) => { entries.push({ ...e, ...src }); bal[e.akun] = (bal[e.akun] || 0) + e.d - e.k; };
  const ty = trxYear(c, Y).filter(t => mOf(t.tgl) >= fromM && mOf(t.tgl) <= toM).sort((a, b) => a.tgl.localeCompare(b.tgl));
  for (const t of ty) for (const e of journalOf(c, t)) post({ tgl: t.tgl, v: vm[t.id], trx: t.id, jenis: t.jenis }, e);
  const dEnd = `${Y}-${pad(toM)}-${pad(lastDay(Y, toM))}`;
  const dep = penyusutan(c, Y, toM, fromM);
  for (const d of dep) { post({ tgl: dEnd, v: 'JP-01 Penyusutan', auto: 1, jenis: 'Jurnal Penyesuaian' }, { akun: d.beban, d: d.nilai, k: 0, ket: 'Penyusutan ' + d.nama }); post({ tgl: dEnd, v: 'JP-01 Penyusutan', auto: 1, jenis: 'Jurnal Penyesuaian' }, { akun: d.akum, d: 0, k: d.nilai, ket: 'Penyusutan ' + d.nama }); }
  const pre = { ...bal };
  const { stock, hp, op } = computeInventoryAndAdjustments(c, Y, opening, stockOpen, pre, ty, post, dEnd, toM === 12);
  const tb = Object.keys({ ...opening, ...bal }).filter(k => R(opening[k]) || R(bal[k]) || entries.some(e => e.akun === k)).sort().map(k => {
    const es = entries.filter(e => e.akun === k); return { akun: k, nama: acctName(c, k), awal: R(opening[k]), d: sum(es, e => e.d), k: sum(es, e => e.k), akhir: R(bal[k]) };
  });
  const lr = buildLR(c, bal, opening), ner = buildNeraca(c, bal, opening, lr.laba);
  const res = { Y, fromM, toM, opening, entries, bal, pre, stock, hp, dep, tb, lr, ner, op };
  res.cf = buildCashFlow(c, res); res.eq = buildEquityChanges(c, res); res.cogs = buildCOGSReport(c, res);
  return res;
}
function fixedAssetReport(c, Y) {
  const r = computeYear(c, Y), disp = asetDisposals(c, Y);
  const rows = [];
  for (const a of asetList(c, Y)) {
    if (yOf(a.tgl) > Y) continue;
    const d = disp[a.id];
    const soldQty = d ? sum(d.list.filter(x => yOf(x.tgl) <= Y), x => x.qty) : 0;
    const activeQty = Math.max(0, a.qty - soldQty);
    const activeCost = R(a.harga * activeQty / a.qty);
    let akumEnd = 0;
    if (a.tahun && activeQty > 0) {
      const deps = assetUnitMonthlyDeps(a, Y * 12 + 11);
      for (let y = yOf(a.tgl); y <= Y; y++) {
        let ry = 0;
        for (let m = 1; m <= 12; m++) ry += (deps[y * 12 + m - 1] || 0) * activeQty;
        if (ry) akumEnd += R(ry);
      }
    }
    rows.push({ ...a, soldQty, activeQty, activeCost, akumEnd, nilaiBuku: activeCost - akumEnd });
  }
  const asetAccs = [...new Set(rows.map(x => x.akun).filter(Boolean))];
  const akumAccs = [...new Set(rows.map(x => x.akum).filter(Boolean))];
  const glAset = R(sum(asetAccs, k => r.bal[k] || 0));
  const glAkum = R(sum(akumAccs, k => -(r.bal[k] || 0)));
  const subAset = R(sum(rows, x => x.activeCost)), subAkum = R(sum(rows, x => x.akumEnd));
  return { rows, subAset, subAkum, subNB: subAset - subAkum, glAset, glAkum, diffAset: R(glAset - subAset), diffAkum: R(glAkum - subAkum) };
}
function reconcileAll(c, Y) {
  const r = computeYear(c, Y);
  const balFromEntries = { ...r.opening };
  for (const e of r.entries) balFromEntries[e.akun] = (balFromEntries[e.akun] || 0) + e.d - e.k;
  const journalDiff = R(sum(Object.keys({ ...r.bal, ...balFromEntries }), k => Math.abs((r.bal[k] || 0) - (balFromEntries[k] || 0))));
  const ar = subledgerReport(c, Y, 'piutang'), ap = subledgerReport(c, Y, 'utang');
  const inv = invMap(c);
  const subInv = R(sum(Object.entries(inv), ([kl, [invA]]) => kl === 'wip' ? (+r.op.wip || 0) : sum(r.stock.filter(s => s.kelas === kl), s => s.nilaiAkhir)));
  const glInv = R(sum(Object.values(inv), ([invA]) => r.bal[invA] || 0));
  const fa = fixedAssetReport(c, Y);
  const tbNet = R(sum(r.tb, x => x.akhir));
  const checks = {
    journalVsGL: { ok: journalDiff === 0, diff: journalDiff },
    arSubledgerVsGL: { ok: ar.diff === 0, diff: ar.diff, sub: ar.totalSubledger, gl: ar.glBalance },
    apSubledgerVsGL: { ok: ap.diff === 0, diff: ap.diff, sub: ap.totalSubledger, gl: ap.glBalance },
    inventoryVsGL: { ok: R(glInv - subInv) === 0, diff: R(glInv - subInv), sub: subInv, gl: glInv },
    fixedAssetsVsGL: { ok: fa.diffAset === 0 && fa.diffAkum === 0, diffAset: fa.diffAset, diffAkum: fa.diffAkum },
    trialBalanceVsFS: { ok: tbNet === 0 && r.ner.selisih === 0, tbNet, nerSelisih: r.ner.selisih },
    profitVsEquity: { ok: r.eq.selisih === 0, diff: r.eq.selisih },
    cashFlowVsCash: { ok: r.cf.selisih === 0, diff: r.cf.selisih }
  };
  return { ...checks, allOk: Object.values(checks).every(x => x.ok) };
}
function reviseAssetEstimate(c, asetId, rev, opts = {}) {
  const a = asetList(c).find(x => x.id === asetId);
  if (!a) return { ok: false, code: 'NOT_FOUND', msg: 'Aset tetap tidak ditemukan.' };
  if (!a.tahun) return { ok: false, code: 'INVALID_DATA', msg: 'Aset tanpa masa manfaat (seperti tanah) tidak disusutkan.' };
  if (!rev || !rev.tgl || !/^\d{4}-\d{2}-\d{2}$/.test(rev.tgl)) return { ok: false, code: 'INVALID_DATA', msg: 'Isi tanggal efektif revisi yang valid.' };
  if (rev.tgl < a.tgl) return { ok: false, code: 'INVALID_DATA', msg: 'Tanggal revisi tidak boleh sebelum tanggal perolehan aset.' };
  if (isPeriodClosed(c, rev.tgl)) return { ok: false, code: 'LOCKED_PERIOD', msg: 'Periode tanggal revisi sudah dikunci.' };
  const sisaBulan = +rev.sisaBulan;
  if (!(sisaBulan >= 1)) return { ok: false, code: 'INVALID_DATA', msg: 'Sisa masa manfaat minimal 1 bulan.' };
  const residu = rev.residu != null && rev.residu !== '' ? +rev.residu : null;
  if (residu != null && (residu < 0 || residu > a.harga)) return { ok: false, code: 'INVALID_DATA', msg: 'Nilai residu baru tidak valid.' };
  const snapRev = JSON.stringify(c.asetRevisi || {}), snapCRev = c._rev;
  try {
    c.asetRevisi = c.asetRevisi || {};
    const list = (c.asetRevisi[asetId] || a.revisi || []).filter(x => x.tgl !== rev.tgl);
    const entry = { tgl: rev.tgl, sisaBulan };
    if (residu != null) entry.residu = residu;
    list.push(entry);
    list.sort((x, y) => x.tgl.localeCompare(y.tgl));
    c.asetRevisi[asetId] = list;
    c._rev = (c._rev || 1) + 1;
    if (opts.persist) opts.persist();
    return { ok: true, aset: a, revision: entry };
  } catch (e) {
    c.asetRevisi = JSON.parse(snapRev); c._rev = snapCRev;
    return { ok: false, code: 'PERSIST_FAILED', msg: (e && e.message) || 'Gagal menyimpan revisi estimasi aset.' };
  }
}
function asetHistory(c, asetId, maxY) {
  const a = asetList(c, maxY).find(x => x.id === asetId);
  if (!a) return [];
  const endY = Math.max(yOf(a.tgl), maxY || yOf(a.tgl)), disp = asetDisposals(c, endY)[asetId];
  const deps = a.tahun ? assetUnitMonthlyDeps(a, endY * 12 + 11) : [];
  const out = []; let akumCum = 0, soldCum = 0;
  for (let y = yOf(a.tgl); y <= endY; y++) {
    let rawY = 0, remEnd = a.qty;
    for (let m = 1; m <= 12; m++) {
      const idx = y * 12 + m - 1;
      const sold = disp ? sum(disp.list.filter(x => (yOf(x.tgl) * 12 + mOf(x.tgl) - 1) <= idx), x => x.qty) : 0;
      const rem = Math.max(0, a.qty - sold);
      rawY += (deps[idx] || 0) * rem;
      if (m === 12) remEnd = rem;
    }
    const depY = R(rawY);
    const dispsY = disp ? disp.list.filter(x => yOf(x.tgl) === y) : [];
    const soldY = sum(dispsY, x => x.qty);
    const akumDisp = sum(dispsY, x => akumAsetSampai(a, x.tgl, x.qty));
    soldCum += soldY;
    akumCum += depY - akumDisp;
    const activeCost = R(a.harga * Math.max(0, a.qty - soldCum) / a.qty);
    out.push({ tahun: y, dep: depY, akumDisp, akumAkhir: akumCum, activeQty: Math.max(0, a.qty - soldCum), activeCost, nilaiBuku: activeCost - akumCum, disposals: dispsY });
  }
  return out;
}
function invoiceHistory(c, side, lawan, no) {
  const isP = side === 'piutang';
  const orig = c.trx.find(t => t.status === 'disetujui' && !isReversedIn(c, t) && t.lawan === lawan && t.no === no && (isP ? ['Penjualan', 'Penjualan Aset'].includes(t.jenis) : ['Pembelian Barang', 'Biaya', 'Pembelian Aset'].includes(t.jenis)));
  const settlements = [], returns = [];
  for (const t of c.trx) if (t.status === 'disetujui' && !isReversedIn(c, t) && t.lawan === lawan) {
    if (t.refs && (isP ? t.jenis === 'Terima Pelunasan Penjualan' : t.jenis === 'Bayar Utang Pembelian')) {
      for (const r of t.refs) if (r.no === no) settlements.push({ t, bayar: +r.bayar || 0, potongan: +r.potongan || 0 });
    }
    if (t.ref === no && (isP ? t.jenis === 'Retur Penjualan' : t.jenis === 'Retur Pembelian')) {
      returns.push({ t, total: calcTrx(c, t).tot.total });
    }
  }
  const open = openItems(c, side).find(x => x.lawan === lawan && x.no === no) || { total: orig ? calcTrx(c, orig).tot.total : 0, paid: 0, sisa: 0, jt: '' };
  return { orig, settlements, returns, total: open.total, paid: open.paid, sisa: open.sisa, jt: open.jt };
}
function inventoryMovements(c, Y, barangNama) {
  const r = computeYear(c, Y), st = r.stock.find(s => s.nama === barangNama);
  const vm = voucherMap(c);
  let balQ = st ? st.qtyAwal : 0;
  const rows = [];
  const ty = trxYear(c, Y).filter(t => !isReversedIn(c, t, Y)).sort((a, b) => a.tgl.localeCompare(b.tgl));
  for (const t of ty) {
    if (t.jenis === 'Produksi' || t.jenis === 'Penyesuaian Persediaan') {
      for (const l of t.lines || []) if (l.barang === barangNama && +l.qty) {
        const q = Math.abs(+l.qty || 0), isIn = l.arah === 'hasil' || l.arah === 'tambah';
        balQ += isIn ? q : -q;
        rows.push({ tgl: t.tgl, v: vm[t.id] || '', trx: t.id, jenis: t.jenis, no: t.no || '', masuk: isIn ? q : 0, keluar: isIn ? 0 : q, nilai: 0, saldoQty: balQ });
      }
      continue;
    }
    const ln = calcTrx(c, t).lines;
    for (const l of ln) if (l.barang === barangNama && +l.qty) {
      let masuk = 0, keluar = 0;
      if (t.jenis === 'Pembelian Barang') masuk = l.qty;
      else if (t.jenis === 'Retur Pembelian') keluar = l.qty;
      else if (t.jenis === 'Penjualan') keluar = l.qty;
      else if (t.jenis === 'Retur Penjualan') masuk = l.qty;
      if (!masuk && !keluar) continue;
      balQ += masuk - keluar;
      rows.push({ tgl: t.tgl, v: vm[t.id] || '', trx: t.id, jenis: t.jenis, no: t.no || '', masuk, keluar, nilai: l.net, saldoQty: balQ });
    }
  }
  return { stock: st, rows };
}
function buildClosingEntries(c, r) {
  const entries = [], dEnd = `${r.Y}-12-31`;
  let net = 0;
  for (const [k, v] of Object.entries(r.bal)) {
    const val = R(v);
    if (!/^[45]/.test(k) || !val) continue;
    if (val > 0) entries.push({ tgl: dEnd, v: 'JP-99 Jurnal Penutup', auto: 1, jenis: 'Jurnal Penutup', akun: k, d: 0, k: val, ket: 'Tutup akun ' + acctName(c, k) });
    else entries.push({ tgl: dEnd, v: 'JP-99 Jurnal Penutup', auto: 1, jenis: 'Jurnal Penutup', akun: k, d: -val, k: 0, ket: 'Tutup akun ' + acctName(c, k) });
    net += -val;
  }
  if (net > 0) entries.push({ tgl: dEnd, v: 'JP-99 Jurnal Penutup', auto: 1, jenis: 'Jurnal Penutup', akun: '3200-01', d: 0, k: net, ket: 'Transfer laba tahun berjalan ke Laba Ditahan' });
  else if (net < 0) entries.push({ tgl: dEnd, v: 'JP-99 Jurnal Penutup', auto: 1, jenis: 'Jurnal Penutup', akun: '3200-01', d: -net, k: 0, ket: 'Transfer rugi tahun berjalan ke Laba Ditahan' });
  return { entries, labaTransferred: R(net), balanced: R(sum(entries, e => e.d)) === R(sum(entries, e => e.k)) };
}
function closeFiscalYear(c, Y, opts = {}) {
  const r = computeYear(c, Y);
  if (r.ner.selisih !== 0) return { ok: false, code: 'UNBALANCED_NERACA', msg: 'Neraca belum seimbang; tidak dapat tutup buku.' };
  const unapproved = c.trx.filter(t => yOf(t.tgl) === Y && t.status !== 'disetujui');
  if (unapproved.length && !opts.force) return { ok: false, code: 'PENDING_TRX', msg: `Masih ada ${unapproved.length} transaksi belum disetujui di tahun ${Y}.` };
  c.closedYears = c.closedYears || {};
  if (c.closedYears[Y] && !opts.reclose) return { ok: true, alreadyClosed: true, closing: c.closedYears[Y] };
  c.closed = c.closed || {};
  const dt = new Date().toISOString().slice(0, 10);
  for (let m = 1; m <= 12; m++) c.closed[`${Y}-${pad(m)}`] = c.closed[`${Y}-${pad(m)}`] || dt;
  c.closedYears[Y] = { at: new Date().toISOString().slice(0, 16), by: opts.by || '', laba: r.lr.laba, entriesCount: r.closing.entries.length };
  c._rev = (c._rev || 1) + 1;
  return { ok: true, alreadyClosed: false, closing: c.closedYears[Y], entries: r.closing.entries };
}
function reopenFiscalYear(c, Y) {
  if (c.closedYears) delete c.closedYears[Y];
  if (c.closed) for (let m = 1; m <= 12; m++) delete c.closed[`${Y}-${pad(m)}`];
  c._rev = (c._rev || 1) + 1;
  return { ok: true };
}

/* ===== pajak ===== */
function fakturKeluaran(c, Y) {
  const out = [], brgMap = Object.fromEntries((c.barang || []).map(b => [b.nama, b]));
  const fkMeta = (c.pajak && c.pajak.fkMeta) || {};
  for (const t of trxYear(c, Y)) if (['Penjualan', 'Retur Penjualan', 'Penjualan Aset'].includes(t.jenis) && ['NL', 'NLI', 'FULL'].includes(t.ppn)) {
    const { lines, tot, rr } = calcTrx(c, t), s = t.jenis === 'Retur Penjualan' ? -1 : 1;
    const lw = (c.lawan || []).find(l => l.nama === t.lawan) || {};
    let kode = t.jenis === 'Penjualan Aset' ? '09' : tot.kode;
    if (t.jenis !== 'Penjualan Aset') { if (lw.pemungut === 'Instansi Pemerintah') kode = '02'; else if (lw.pemungut === 'Pemungut Lain (BUMN, dll.)') kode = '03'; }
    const nsfp = (c.pajak.nsfp || {})[t.no] || '';
    const meta = fkMeta[t.no] || { state: 'Normal', rev: 0, nsfpPengganti: '', reason: '', history: [] };
    const fkState = s < 0 ? 'Normal' : (meta.state || 'Normal');
    const rate = R(rr.r * 100);
    const items = lines.map(l => { const m = brgMap[l.barang] || {}; return { tipe: m.tipe || 'A', kode: m.kode || '000000', nama: l.barang || l.kat || '', harga: l.harga, qty: l.qty, diskon: l.diskon || 0, dpp: l.dpp, dppNL: l.dppNL, ppn: l.ppn, rate }; });
    const status = s < 0 ? 'Nota retur' : fkState === 'Batal' ? 'Dibatalkan' : fkState === 'Pengganti' ? 'Pengganti' : nsfp ? 'Terbit' : 'Siap unggah';
    out.push({
      t, no: t.no, tgl: t.tgl, m: mOf(t.tgl), pembeli: t.lawan, npwp: lw.id || '', kode, retur: s < 0,
      dpp: s * tot.dpp, dppNL: s * tot.dppNL, ppn: s * tot.ppn, nsfp, status,
      fkState, rev: meta.rev || 0, nsfpPengganti: meta.nsfpPengganti || '', reason: meta.reason || '', history: meta.history || [],
      uploadDeadline: addMonthDay(yOf(t.tgl), mOf(t.tgl), 20), ruleRef: rr.legalRef || 'UU PPN',
      barang: (t.lines || []).map(l => l.barang).join(', '), items, rate
    });
  }
  return out;
}
function fakturMasukan(c, Y) {
  const out = [];
  for (const t of trxYear(c, Y)) if (['Pembelian Barang', 'Biaya', 'Pembelian Aset', 'Retur Pembelian'].includes(t.jenis) && ['NL', 'NLI', 'FULL', 'BESARAN_1_1', 'BESARAN_2_2'].includes(t.ppn)) {
    const { tot, rr } = calcTrx(c, t), s = t.jenis === 'Retur Pembelian' ? -1 : 1, f = (c.pajak.fm || {})[t.id] || {};
    const masa = f.masa || t.tgl.slice(0, 7);
    const diffMonths = (yOf(masa + '-01') * 12 + mOf(masa + '-01')) - (yOf(t.tgl) * 12 + mOf(t.tgl));
    const within3Months = diffMonths >= 0 && diffMonths <= 3;
    const hasNomor = !!String(f.nomor || '').trim();
    const isBesaranTertentu = ['BESARAN_1_1', 'BESARAN_2_2'].includes(t.ppn);
    const ineligibleReasons = [];
    if (!hasNomor) ineligibleReasons.push('Belum ada nomor faktur masukan');
    if (!within3Months) ineligibleReasons.push('Melewati batas pengkreditan 3 masa (Pasal 9(9) UU PPN)');
    if (isBesaranTertentu) ineligibleReasons.push('PM atas PPN Besaran Tertentu tidak dapat dikreditkan (Pasal 9A(2) UU PPN)');
    if (f.nonCreditReason) ineligibleReasons.push(f.nonCreditReason);
    if (f.kredit === false && !f.nonCreditReason) ineligibleReasons.push('Ditandai tidak dikreditkan (Pasal 9(8) / non-kredit)');
    out.push({
      t, no: t.no, tgl: t.tgl, m: mOf(t.tgl), penjual: t.lawan, dpp: s * tot.dpp, dppNL: s * tot.dppNL, ppn: s * tot.ppn,
      nomor: f.nomor || '', kredit: f.kredit !== false && !isBesaranTertentu && !f.nonCreditReason, masa, diffMonths, within3Months, hasNomor,
      eligible: f.kredit !== false && within3Months && hasNomor && !isBesaranTertentu && !f.nonCreditReason, ineligibleReasons,
      timingDiff: masa !== t.tgl.slice(0, 7), ruleRef: rr.legalRef || 'UU PPN'
    });
  }
  return out;
}
function isPegawai(c, akun) { const a = coaOf(c).m[akun]; return a && /Biaya pegawai/.test(a.eku); }
function bupotDibuat(c, Y) {
  const out = [];
  for (const t of trxYear(c, Y)) {
    if (!['Biaya', 'Pembelian Barang', 'Pembelian Aset', 'Bayar Cicilan Pinjaman', 'Pengeluaran Lain'].includes(t.jenis)) continue;
    const { tot, lines } = calcTrx(c, t);
    const pg = lines.some(l => isPegawai(c, (catOf(c, t.jenis, l.kat) || {}).akun));
    if (t.pph && t.pph.jenis) {
      const pj = t.pph.jenis;
      const ruleRes = typeof resolveTaxRule === 'function' ? resolveTaxRule(pj, { date: t.tgl, objectCode: t.pph.objek || undefined }) : null;
      const kode = t.pph.kodeObjek || (ruleRes && ruleRes.ok && ruleRes.rule.kodeFaktur) || (PPH_JENIS[pj] || {}).kode;
      out.push({
        t, m: mOf(t.tgl), lawan: t.lawan, jenis: pj, objek: t.pph.objek || '', dpp: tot.pphDpp, pph: tot.pph, kode,
        nomor: (c.pajak.bupot || {})[t.id] || '', pegawai: pg, final: pj === 'PPh 4(2)', creditable: ['PPh 22', 'PPh 23'].includes(pj),
        ruleRef: ruleRes && ruleRes.ok ? ruleRes.rule.legalRef : ''
      });
    }
    else if (pg) {
      const b = (c.pajak.bpmp || {})[t.id];
      out.push({
        t, m: mOf(t.tgl), lawan: t.lawan, jenis: 'PPh 21', objek: '21-100-01', dpp: tot.net, pph: 0, kode: '21-100-01',
        nomor: b || '', pegawai: true, bpmp: true, dibuat: !!b, final: false, creditable: false,
        ruleRef: 'PP 58/2023 & PER-2/PJ/2024'
      });
    }
  }
  return out;
}
function bupotDiterima(c, Y) {
  const out = [];
  for (const t of trxYear(c, Y)) if (['Penjualan', 'Pendapatan Lain', 'Penjualan Aset'].includes(t.jenis) && t.pph && t.pph.jenis) {
    const { tot } = calcTrx(c, t);
    out.push({
      t, m: mOf(t.tgl), lawan: t.lawan, jenis: t.pph.jenis, objek: t.pph.objek || '',
      dpp: tot.pphDpp, pph: tot.pph, final: t.pph.jenis === 'PPh 4(2)', creditable: t.pph.jenis !== 'PPh 4(2)'
    });
  }
  return out;
}
function sptPPN(c, Y) {
  const fk = fakturKeluaran(c, Y), fm = fakturMasukan(c, Y), out = []; let komp = +(c.pajak.kompAwal || 0);
  const bebas = m => sum(trxYear(c, Y).filter(t => t.jenis === 'Penjualan' && t.ppn === 'BEBAS' && mOf(t.tgl) === m), t => calcTrx(c, t).tot.dpp);
  for (let m = 1; m <= 12; m++) {
    const allK = fk.filter(f => f.m === m), k = allK.filter(f => f.fkState !== 'Batal');
    const ms = `${Y}-${pad(m)}`, mk = fm.filter(f => f.kredit && f.masa === ms);
    const pmEligible = sum(mk.filter(f => f.eligible), f => f.ppn), pmIneligible = sum(mk.filter(f => !f.eligible), f => f.ppn);
    const r = {
      m, dpp: sum(k, f => f.dpp), dppNL: sum(k, f => f.dppNL), pk: sum(k, f => f.ppn), bebas: bebas(m),
      pm: sum(mk, f => f.ppn), pmEligible, pmIneligible, komp,
      nFaktur: k.length, terbit: k.filter(f => f.nsfp || f.retur).length,
      nBatal: allK.filter(f => f.fkState === 'Batal').length,
      nPengganti: k.filter(f => f.fkState === 'Pengganti').length,
      deltaEligible: true
    };
    r.penyerahan = r.dpp + r.bebas; r.kb = r.pk - r.pm - komp;
    komp = r.kb < 0 ? -r.kb : 0; out.push(r);
  }
  return out;
}
function pphMasa(c, Y) {
  const b = bupotDibuat(c, Y), J = ['PPh 21', 'PPh 22', 'PPh 23', 'PPh 4(2)', 'PPh 26'], out = {};
  for (const j of J) { out[j] = []; for (let m = 1; m <= 12; m++) out[j].push(sum(b.filter(x => x.jenis === j && x.m === m), x => x.pph)); }
  return out;
}
function param(c) { return Object.assign({ bunga: 0.0105, bunga13: 0.0189, dendaPPN: 500000, dendaPPh: 100000, dendaBadan: 1000000, masaAwal: 1, tarifUji: 0.02, tol: 1000, sp2dkPot: 1000000, sp2dkSel: 50000000, posisi: '' }, c.param || {}); }
function posisi(c) { return param(c).posisi || new Date().toISOString().slice(0, 10); }
function obligations(c, Y) {
  const P = param(c), pos = posisi(c), sp = sptPPN(c, Y), pm = pphMasa(c, Y), b = bupotDibuat(c, Y), out = [];
  const pajak = c.pajak && typeof c.pajak === 'object' ? c.pajak : {};
  c.pajak = pajak;
  const start = Y === +c.tahunMulai ? +P.masaAwal || 1 : 1;
  for (let m = start; m <= 12; m++) {
    const ms = `${Y}-${pad(m)}`;
    if (c.pkp !== false) out.push({ key: 'PPN-' + ms, spt: 'SPT Masa PPN', jenis: 'PPN', masa: ms, nilai: sp[m - 1].kb, batas: addMonthEnd(Y, m), denda: P.dendaPPN, wajib: true });
    const p21 = pm['PPh 21'][m - 1] + pm['PPh 26'][m - 1], obj21 = b.some(x => x.m === m && x.jenis === 'PPh 21');
    out.push({ key: 'P21-' + ms, spt: 'SPT Masa PPh 21/26', jenis: 'PPh 21', masa: ms, nilai: p21, batas: addMonthDay(Y, m, 20), denda: P.dendaPPh, wajib: p21 > 0, obj: obj21 });
    const uni = pm['PPh 22'][m - 1] + pm['PPh 23'][m - 1] + pm['PPh 4(2)'][m - 1];
    out.push({ key: 'UNI-' + ms, spt: 'SPT Masa PPh Unifikasi', jenis: 'Unifikasi', masa: ms, nilai: uni, batas: addMonthDay(Y, m, 20), denda: P.dendaPPh, wajib: uni > 0 });
  }
  out.push({ key: 'BDN-' + Y, spt: 'SPT Tahunan PPh Badan', jenis: 'Badan', masa: String(Y), nilai: pphBadan(c, Y).kb, batas: `${Y + 1}-04-30`, denda: P.dendaBadan, wajib: true, tahunan: 1 });
  for (const o of out) {
    const laporMap = pajak.lapor && typeof pajak.lapor === 'object' ? pajak.lapor : {};
    pajak.lapor = laporMap;
    const l = laporMap[o.key]; o.lapor = l || null;
    const rec = typeof getFilingRecord === 'function' ? getFilingRecord(c, o.key) : { status: l && l.tgl ? 'Submitted' : 'Draft', pembetulan: 0, history: [] };
    o.workflowStatus = rec.status;
    o.pembetulan = rec.pembetulan || 0;
    o.historyCount = (rec.history || []).length;
    if (l && l.tgl) { o.tepat = l.tgl <= o.batas; o.status = o.tepat ? 'Tepat waktu' : `Terlambat ${dDiff(o.batas, l.tgl)} hr`; o.dendaEst = o.tepat ? 0 : o.denda; }
    else if (pos <= o.batas) { o.status = 'Belum jatuh tempo'; o.dendaEst = 0; o.hari = dDiff(pos, o.batas); }
    else if (!o.wajib && !o.nilai) { o.status = o.obj ? 'Nihil – cek kewajiban' : 'Nihil'; o.dendaEst = 0; o.nihil = 1; }
    else { o.status = 'Belum lapor (lewat)'; o.dendaEst = o.denda; o.lewat = 1; }
  }
  return out;
}
function setoran(c, Y) {
  const P = param(c), pos = posisi(c), sp = sptPPN(c, Y), pm = pphMasa(c, Y), out = [];
  const paid = c.trx.filter(t => t.jenis === 'Bayar Pajak' && t.status === 'disetujui' && t.pajak);
  const add = (jenis, m, nilai, due) => {
    const ms = `${Y}-${pad(m)}`, ps = paid.filter(t => t.pajak.jenis === jenis && t.pajak.masa === ms);
    const disetor = sum(ps, t => +t.bayar || 0), tgl = ps.length ? ps.map(t => t.tgl).sort().pop() : '';
    if (!nilai && !disetor) return;
    const ml = Math.min(24, tgl ? monthsLate(due, tgl) : (pos > due && nilai > disetor ? monthsLate(due, pos) : 0));
    const kurang = nilai - disetor;
    const paymentStatus = kurang < 0 ? 'Lebih bayar' : kurang === 0 ? (ml > 0 ? 'Lunas (Terlambat)' : 'Lunas') : disetor > 0 ? 'Sebagian' : (pos > due ? 'Terlambat' : 'Belum dibayar');
    out.push({
      jenis, masa: ms, m, kap: PAJAK_SETOR[jenis] ? PAJAK_SETOR[jenis].kap : '',
      terutang: nilai, disetor, kurang, batas: due, tgl, telat: ml,
      bunga: R(Math.max(nilai, 0) * P.bunga * ml), trx: ps,
      paymentStatus,
      billingList: ps.map(t => t.pajak.billing).filter(Boolean),
      ntpnList: ps.map(t => t.pajak.ntpn).filter(Boolean)
    });
  };
  for (let m = 1; m <= 12; m++) {
    if (sp[m - 1].kb > 0) add('PPN', m, sp[m - 1].kb, addMonthEnd(Y, m));
    for (const j of ['PPh 21', 'PPh 22', 'PPh 23', 'PPh 4(2)', 'PPh 26']) add(j, m, pm[j][m - 1], addMonthDay(Y, m, 15));
  }
  return out;
}
function fiskal(c, Y) {
  const r = computeYear(c, Y), coa = coaOf(c), rows = [];
  const rules = typeof FISKAL_RULES !== 'undefined' ? FISKAL_RULES : {};
  for (const [k, v] of Object.entries(r.bal)) {
    const a = coa.m[k]; if (!a || !a.kor || !R(v) || !/^[45]/.test(k)) continue;
    const fpo = /^FPO/.test(a.kor), comm = R(Math.abs(v));
    const meta = rules[a.kor] || {};
    const pos = fpo ? comm : 0, neg = fpo ? 0 : comm;
    rows.push({
      uraian: a.nama, akun: k, kode: a.kor, pos, neg, auto: 1,
      commercialAmount: comm, treatment: meta.treatment || 'Beda Tetap',
      fiscalAmount: pos ? comm - pos : comm - neg,
      legalRef: meta.legalRef || 'UU PPh', explanation: meta.explanation || a.nama,
      traceableToGL: true
    });
  }
  for (const m of (c.pajak.koreksi || []).filter(x => +x.tahun === Y)) {
    const meta = rules[m.kode] || {};
    const pos = +m.pos || 0, neg = +m.neg || 0, comm = m.akun && r.bal[m.akun] != null ? R(Math.abs(r.bal[m.akun])) : 0;
    rows.push({
      ...m, pos, neg,
      commercialAmount: comm, treatment: m.treatment || meta.treatment || 'Beda Tetap',
      fiscalAmount: R(comm + pos - neg),
      legalRef: m.legalRef || meta.legalRef || 'UU PPh', explanation: m.explanation || meta.explanation || m.uraian || '',
      traceableToGL: !!(m.akun && coa.m[m.akun])
    });
  }
  const tp = sum(rows, x => x.pos), tn = sum(rows, x => x.neg);
  return {
    komersial: r.lr.laba, rows, tp, tn, fiskal: r.lr.laba + tp - tn,
    bedaTetapPos: sum(rows.filter(x => x.treatment === 'Beda Tetap'), x => x.pos),
    bedaTetapNeg: sum(rows.filter(x => x.treatment === 'Beda Tetap'), x => x.neg),
    bedaWaktuPos: sum(rows.filter(x => x.treatment === 'Beda Waktu'), x => x.pos),
    bedaWaktuNeg: sum(rows.filter(x => x.treatment === 'Beda Waktu'), x => x.neg)
  };
}
function pphBadan(c, Y) {
  const r = computeYear(c, Y), f = fiskal(c, Y), peredaran = r.lr.bruto;
  const lossSchedule = typeof applyLossCarryforward === 'function'
    ? applyLossCarryforward(c, Y, f.fiskal)
    : { totalUsed: Math.min(Math.max(f.fiskal, 0), +c.kompensasi || 0), expired: [], schedule: [] };
  const komp = lossSchedule.totalUsed;
  const pkp = Math.max(0, Math.floor((f.fiskal - komp) / 1000) * 1000);
  const ruleRes = typeof resolveTaxRule === 'function' ? resolveTaxRule('PPh Badan', { date: `${Y}-12-31`, objectCode: 'UMUM' }) : null;
  const tarifUmum = ruleRes && ruleRes.ok ? ruleRes.rule.rate : (Y <= 2019 ? 0.25 : 0.22);
  const legalRef = ruleRes && ruleRes.ok ? ruleRes.rule.legalRef : 'UU 7/2021 (HPP) & UU PPh Pasal 31E';
  const umkmEligibility = typeof evaluateUMKMEligibility === 'function' ? evaluateUMKMEligibility(c, Y, peredaran) : { eligible: peredaran <= 4.8e9, reason: '' };
  let terutang = 0, fasil = 0; const skema = c.skema || 'umum';
  if (skema === 'final') terutang = 0;
  else if (peredaran <= 4.8e9) { terutang = R(pkp * (tarifUmum * 0.5)); fasil = pkp; }
  else if (peredaran <= 50e9) { fasil = R(pkp * 4.8e9 / peredaran); terutang = R(fasil * (tarifUmum * 0.5) + (pkp - fasil) * tarifUmum); }
  else terutang = R(pkp * tarifUmum);
  const kreditDetail = {
    pph22: Math.max(0, r.bal['1423-04'] || 0),
    pph23: Math.max(0, r.bal['1423-05'] || 0),
    pph25: Math.max(0, r.bal['1423-03'] || 0),
    pphLain: Math.max(0, r.bal['1423-02'] || 0)
  };
  const kredit = kreditDetail.pph22 + kreditDetail.pph23 + kreditDetail.pph25 + kreditDetail.pphLain;
  const kb = terutang - kredit;
  const finalInfo = R(peredaran * 0.005);
  const angsuranPPh25 = skema === 'final' ? 0 : Math.max(0, R((terutang - (kreditDetail.pph22 + kreditDetail.pph23 + kreditDetail.pphLain)) / 12));
  return {
    peredaran, fiskal: f.fiskal, komp, pkp, terutang, fasil, kredit, kreditDetail, kb,
    pph29: Math.max(0, kb), pph28a: Math.max(0, -kb),
    statusAkhir: kb > 0 ? 'Kurang Bayar (Pasal 29)' : kb < 0 ? 'Lebih Bayar (Pasal 28A)' : 'Nihil',
    angsuranPPh25, tarifUmum, fasilEligible: skema !== 'final' && peredaran <= 50e9,
    umkmEligibility, lossSchedule, finalInfo, rugi: f.fiskal < 0 ? -f.fiskal : 0, skema, legalRef
  };
}

/* ===== ekualisasi 9 pos x 12 masa ===== */
const POS = ['Peredaran vs DPP faktur keluaran', 'PPN keluaran vs faktur', 'Pembelian vs DPP faktur masukan', 'PPN masukan vs faktur', 'Biaya pegawai vs DPP PPh 21', 'Jasa/sewa vs DPP PPh 23/4(2)', 'Utang PPh potput vs bupot dibuat', 'Kredit pajak vs bupot diterima', 'Penghasilan final vs bupot final'];
function ekualisasi(c, Y) {
  const r = computeYear(c, Y), coa = coaOf(c), P = param(c), fk = fakturKeluaran(c, Y), fm = fakturMasukan(c, Y), bd = bupotDibuat(c, Y), bt = bupotDiterima(c, Y);
  const E = r.entries.filter(e => !e.auto), tag = (k, re) => coa.m[k] && re.test(coa.m[k].eku);
  const byM = (f) => { const a = Array(12).fill(0); for (const e of E) { const v = f(e); if (v) a[mOf(e.tgl) - 1] += v; } return a; };
  const isJ = e => e.jenis === 'Jurnal Umum' || e.jenis === 'Jurnal Penyesuaian';
  const pend = c.sektor === 'jasa' ? ['4021'] : ['4002', '4003'], kur = c.sektor === 'jasa' ? ['4013'] : ['4011', '4012', '4013'];
  const ak = e => coa.m[e.akun] ? coa.m[e.akun].akun : '';
  const fM = (arr, f) => { const a = Array(12).fill(0); for (const x of arr) a[x.m - 1] += f(x); return a; };
  const fkActive = fk.filter(f => f.fkState !== 'Batal');
  const buku = [
    byM(e => pend.includes(ak(e)) ? e.k - e.d : kur.includes(ak(e)) ? -(e.d - e.k) : 0),
    byM(e => e.akun === '2191-01' && !isJ(e) && e.jenis !== 'Bayar Pajak' ? e.k - e.d : 0),
    byM(e => tag(e.akun, /Pembelian\/perolehan/) && !isJ(e) && /^[15]/.test(e.akun) ? e.d - e.k : 0),
    byM(e => e.akun === '1423-01' && !isJ(e) && e.jenis !== 'Bayar Pajak' ? e.d - e.k : 0),
    byM(e => tag(e.akun, /Biaya pegawai/) ? e.d - e.k : 0),
    byM(e => tag(e.akun, /Biaya ↔ PPh 23/) ? e.d - e.k : 0),
    byM(e => ['2191-02', '2191-04', '2191-05', '2191-06', '2191-07', '2191-08'].includes(e.akun) && e.jenis !== 'Bayar Pajak' && !isJ(e) ? e.k - e.d : 0),
    byM(e => ['1423-02', '1423-04', '1423-05'].includes(e.akun) && !isJ(e) ? e.d - e.k : 0),
    byM(e => ['4511', '4599'].includes(ak(e)) && /FNE/.test((coa.m[e.akun] || {}).kor) ? e.k - e.d : 0)
  ];
  // pajak side
  const fmPemb = fM(fm.filter(f => f.kredit || f.nomor), f => sum(calcTrx(c, f.t).lines.filter(l => tag((catOf(c, f.t.jenis, l.kat) || {}).akun, /Pembelian\/perolehan/)), l => l.net) * (f.dpp < 0 ? -1 : 1));
  const pajak = [
    fM(fkActive, f => f.dpp), fM(fkActive, f => f.ppn), fmPemb, fM(fm.filter(f => f.kredit), f => f.ppn),
    fM(bd.filter(b => b.jenis === 'PPh 21' && (!b.bpmp || b.dibuat)), b => b.dpp), fM(bd.filter(b => ['PPh 23', 'PPh 4(2)'].includes(b.jenis)), b => b.dpp),
    fM(bd, b => b.pph), fM(bt.filter(b => !b.final), b => b.pph), fM(bt.filter(b => b.final), b => b.dpp)
  ];
  const pmTiming = Array(12).fill(0);
  for (const f of fm.filter(x => x.kredit && x.timingDiff)) pmTiming[f.m - 1] += f.ppn;
  const notes = c.pajak.kk || {};
  const grid = POS.map((nama, i) => {
    const cells = buku[i].map((b, m) => {
      const p = pajak[i][m], s = R(b - p), n = notes[`${i + 1}-${Y}-${pad(m + 1)}`];
      const timing = i === 3 ? R(pmTiming[m]) : (n && n.jenis === 'Beda masa' ? s : 0);
      const st = !R(b) && !R(p) ? 'nihil' : Math.abs(s) <= P.tol ? 'ok' : n && n.status === 'Dijelaskan' ? 'dijelaskan' : 'telusuri';
      return { b: R(b), p: R(p), s, timing, st, note: n };
    });
    const tb = sum(cells, x => x.b), tpj = sum(cells, x => x.p), selisih = R(tb - tpj);
    const timingDiff = sum(cells, x => x.timing || 0), actualDiff = R(selisih - timingDiff);
    const st = cells.some(x => x.st === 'telusuri') ? 'telusuri' : cells.some(x => x.st === 'dijelaskan') ? 'dijelaskan' : cells.every(x => x.st === 'nihil') ? 'nihil' : 'ok';
    const klasifikasi = st === 'nihil' ? 'Nihil' : st === 'ok' ? 'Sesuai' : (timingDiff && Math.abs(actualDiff) <= P.tol) ? 'Beda waktu (timing)' : st === 'dijelaskan' ? 'Dijelaskan' : 'Selisih aktual';
    return { i: i + 1, nama, cells, buku: tb, pajak: tpj, selisih, timingDiff, actualDiff, klasifikasi, st };
  });
  return grid;
}
function penyebab(c, Y, pos, m) {
  const ty = trxYear(c, Y).filter(t => mOf(t.tgl) === m), out = [];
  for (const t of ty) {
    const { tot, lines } = calcTrx(c, t), akun = l => (catOf(c, t.jenis, l.kat) || {}).akun;
    if (pos === 1 && t.jenis === 'Penjualan' && ['BEBAS', 'NONE'].includes(t.ppn)) out.push({ t, akun: akun(lines[0] || {}), jumlah: tot.net, ket: PPN_MODES[t.ppn], bukti: 'Tanpa faktur' });
    if (pos === 1 && t.jenis === 'Penjualan' && ['NL', 'NLI', 'FULL'].includes(t.ppn) && tot.diskon) out.push({ t, akun: '4012-01', jumlah: 0, ket: 'Diskon tercantum di faktur', bukti: 'Faktur' });
    if (pos === 1 && t.jenis === 'Penjualan Aset' && ['NL', 'NLI', 'FULL'].includes(t.ppn)) out.push({ t, akun: '4503-01', jumlah: -tot.dpp, ket: 'Penjualan aset (PPN Pasal 16D, bukan peredaran usaha)', bukti: 'Faktur 09' });
    if (pos === 2 && ['Penjualan', 'Penjualan Aset'].includes(t.jenis) && ((c.pajak.fkMeta || {})[t.no] || {}).state === 'Batal') out.push({ t, akun: '2191-01', jumlah: tot.ppn, ket: 'Faktur keluaran dibatalkan', bukti: 'Faktur Batal' });
    if (pos === 3 && ['Pembelian Barang', 'Pembelian Aset', 'Biaya'].includes(t.jenis) && ['NONE', 'BEBAS'].includes(t.ppn)) for (const l of lines) if (/Pembelian\/perolehan/.test((coaOf(c).m[akun(l)] || {}).eku)) out.push({ t, akun: akun(l), jumlah: l.net, ket: 'Tanpa faktur masukan', bukti: 'Tidak ada' });
    if (pos === 4 && ['NL', 'NLI', 'FULL'].includes(t.ppn) && (c.pajak.fm || {})[t.id]) {
      const fm = c.pajak.fm[t.id];
      if (fm.kredit === false) out.push({ t, akun: '1423-01', jumlah: tot.ppn, ket: 'PM tidak dikreditkan', bukti: 'Faktur' });
      else if (fm.masa && fm.masa !== t.tgl.slice(0, 7)) out.push({ t, akun: '1423-01', jumlah: tot.ppn, ket: `Beda masa pengkreditan PM (${fm.masa})`, bukti: 'Timing' });
    }
    if (pos === 5) for (const l of lines) if (isPegawai(c, akun(l)) && !(t.pph && t.pph.jenis) && !(c.pajak.bpmp || {})[t.id]) out.push({ t, akun: akun(l), jumlah: l.net, ket: t.memo || l.kat, bukti: 'Tidak ada' });
    if (pos === 6) for (const l of lines) if (/Biaya ↔ PPh 23/.test((coaOf(c).m[akun(l)] || {}).eku) && !(t.pph && t.pph.jenis)) out.push({ t, akun: akun(l), jumlah: l.net, ket: t.memo || l.kat, bukti: 'Tidak ada' });
    if (pos === 7 && t.pph && t.pph.jenis && !(c.pajak.bupot || {})[t.id] && !(c.pajak.bpmp || {})[t.id]) out.push({ t, akun: (PPH_JENIS[t.pph.jenis] || {}).utang || '2191-05', jumlah: tot.pph, ket: `Utang ${t.pph.jenis} belum ada nomor bupot`, bukti: 'Belum ada' });
    if (pos === 8 && ['Penjualan', 'Pendapatan Lain', 'Penjualan Aset'].includes(t.jenis) && t.pph && t.pph.jenis && t.pph.jenis !== 'PPh 4(2)') out.push({ t, akun: '1423-05', jumlah: tot.pph, ket: `Kredit ${t.pph.jenis} dari ${t.lawan}`, bukti: 'Bupot diterima' });
    if (pos === 9 && ['Penjualan', 'Pendapatan Lain', 'Penjualan Aset'].includes(t.jenis) && t.pph && t.pph.jenis === 'PPh 4(2)') out.push({ t, akun: '4511-01', jumlah: tot.pphDpp, ket: `Penghasilan final dari ${t.lawan}`, bukti: 'Bupot final' });
  }
  return out;
}

/* ===== uji & analisa ===== */
function ujiPPN(c, Y) {
  const fm = fakturMasukan(c, Y).filter(f => f.kredit && f.ppn > 0), P = param(c), pos = posisi(c);
  const pmNoNum = fm.filter(f => !String(f.nomor || '').trim());
  const pmLewat3 = fm.filter(f => {
    const dm = (yOf(f.masa + '-01') * 12 + mOf(f.masa + '-01')) - (yOf(f.tgl) * 12 + mOf(f.tgl));
    return dm < 0 || dm > 3;
  });
  const badMap = new Map();
  for (const f of [...pmNoNum, ...pmLewat3]) badMap.set(f.t.id, f);
  const invalid = [...badMap.values()];
  const invalidPM = sum(invalid, f => f.ppn);
  const bunga13 = sum(invalid, f => {
    const due = addMonthEnd(yOf(f.masa + '-01'), mOf(f.masa + '-01'));
    const ml = pos > due ? Math.min(24, monthsLate(due, pos)) : 0;
    return R(Math.max(f.ppn, 0) * P.bunga13 * ml);
  });
  return { pmNoNum, pmNoNumTot: sum(pmNoNum, f => f.ppn), pmLewat3, pmLewat3Tot: sum(pmLewat3, f => f.ppn), invalidPM, bunga13 };
}
function ujiPeredaran(c, Y) {
  const r = computeYear(c, Y), sp = sptPPN(c, Y), ty = trxYear(c, Y);
  const b1 = r.lr.bruto;
  const fkUM = sum(ty.filter(t => t.jenis === 'Penjualan Aset' && ['NL', 'NLI', 'FULL'].includes(t.ppn)), t => calcTrx(c, t).tot.dpp) - sum(ty.filter(t => t.jenis === 'Retur Penjualan' && ['NL', 'NLI', 'FULL'].includes(t.ppn)), t => calcTrx(c, t).tot.dpp);
  const pot = sum(ty.filter(t => t.jenis === 'Penjualan'), t => calcTrx(c, t).tot.diskon);
  const b1a = { penyerahan: sum(sp, x => x.dpp), bebas: sum(sp, x => x.bebas), pot, um: fkUM }; b1a.total = b1a.penyerahan + b1a.bebas + b1a.pot - b1a.um;
  const sales = ty.filter(t => t.jenis === 'Penjualan'), pel = ty.filter(t => t.jenis === 'Terima Pelunasan Penjualan');
  const piutangAkun = k => /^112[23]/.test(k);
  const pa = sum(Object.keys(r.opening).filter(piutangAkun), k => r.opening[k]), pk = sum(Object.keys(r.bal).filter(piutangAkun), k => r.bal[k]);
  const b1b = { pelunasan: sum(pel, t => calcTrx(c, t).tot.bayar), potPel: sum(pel, t => calcTrx(c, t).tot.pot), akhir: pk, awal: pa, tunai: sum(sales, t => Math.min(+t.bayar || 0, calcTrx(c, t).tot.total)), ppn: sum(sales, t => calcTrx(c, t).tot.ppn), pot, pph: sum(sales, t => calcTrx(c, t).tot.pph) };
  b1b.total = b1b.pelunasan + b1b.potPel + b1b.akhir - b1b.awal + b1b.tunai - b1b.ppn + b1b.pot + b1b.pph;
  return { b1, b1a, b1b };
}
function ringkasanUji(c, Y) {
  const P = param(c), up = ujiPeredaran(c, Y), sp = sptPPN(c, Y), ob = obligations(c, Y), st = setoran(c, Y), ek = ekualisasi(c, Y), pb = pphBadan(c, Y), uppn = ujiPPN(c, Y);
  const pegawai = ek[4], jasa = ek[5], late = ob.filter(o => o.dendaEst), lateSetor = st.filter(s => s.telat);
  const pphTer = sum(st.filter(s => s.jenis !== 'PPN'), s => s.terutang), pphSet = sum(st.filter(s => s.jenis !== 'PPN'), s => s.disetor);
  const korPered = Math.abs(pb.peredaran - up.b1a.total) > P.tol ? R(Math.max(0, up.b1a.total - pb.peredaran)) : 0;
  const korPeredPajak = korPered ? R(korPered * (pb.skema === 'final' ? 0.005 : pb.peredaran <= 4.8e9 ? 0.11 : 0.22)) : 0;
  const sptPPNVal = sum(sp, x => x.pk - x.pm), ujiPPNVal = (ek[1].buku - ek[3].buku) + uppn.invalidPM;
  const korPPN = Math.abs(ujiPPNVal - sptPPNVal) > P.tol ? R(Math.max(0, ujiPPNVal - sptPPNVal)) : 0;
  const pphPot = jasa.selisih > P.tol ? R(jasa.selisih * P.tarifUji) : 0;
  const rows = [
    { no: 1, uraian: 'Peredaran usaha (PPh Badan)', spt: pb.peredaran, uji: up.b1a.total, kor: korPered, korPajak: korPeredPajak, sanksi: 0, idx: 'U-2' },
    { no: 2, uraian: 'PPN kurang/(lebih) bayar setahun', spt: sptPPNVal, uji: ujiPPNVal, kor: korPPN, sanksi: uppn.bunga13, idx: 'U-3' },
    { no: 3, uraian: 'Objek PPh 21 di buku tanpa bupot', spt: ek[4].pajak, uji: ek[4].buku, kor: 0, korPajak: 0, sanksi: 0, idx: 'U-4 B', cek: pegawai.selisih > P.tol },
    { no: 4, uraian: 'PPh 23/4(2)/26 terutang', spt: pphTer, uji: pphTer + pphPot, kor: pphPot, sanksi: 0, idx: 'U-4 C', cek: pphPot > 0 },
    { no: 5, uraian: 'SPT terlambat / belum dilapor', spt: null, uji: late.length, kor: 0, sanksi: sum(late, o => o.dendaEst), idx: 'L-1', cek: late.length > 0 },
    { no: 6, uraian: 'Masa kurang setor / lewat jatuh tempo', spt: null, uji: lateSetor.length, kor: 0, sanksi: sum(lateSetor, s => s.bunga), idx: 'S-2', cek: lateSetor.length > 0 },
    { no: 7, uraian: 'Pos ekualisasi perlu ditelusuri', spt: null, uji: ek.filter(x => x.st === 'telusuri').length, kor: 0, sanksi: 0, idx: 'U-5', cek: ek.some(x => x.st === 'telusuri') }
  ];
  for (const x of rows) if (x.cek == null) x.cek = Math.abs((x.spt || 0) - (x.uji || 0)) > P.tol;
  const totalKor = sum(rows, x => x.korPajak != null ? x.korPajak : x.kor);
  const sanksi = sum(rows, x => x.sanksi);
  return { rows, periksa: rows.filter(x => x.cek).length, totalKor, potensi: totalKor + sanksi, sanksi, up, pphTer, pphSet, uppn };
}
function sp2dk(c, Y) {
  const P = param(c), ob = obligations(c, Y), st = setoran(c, Y), ek = ekualisasi(c, Y), up = ujiPeredaran(c, Y), pb = pphBadan(c, Y), notes = c.pajak.sp2dk || {};
  const late = ob.filter(o => o.dendaEst), ls = st.filter(s => s.telat), peg = ek[4], jasa = ek[5], tel = ek.filter(x => x.st !== 'ok' && x.st !== 'nihil');
  const L = [
    { id: 'spt', ind: 'SPT terlambat / belum dilapor', sel: late.length + ' masa', pot: sum(late, o => o.dendaEst), act: 'Bayar STP denda Pasal 7(1)', doc: 'BPE semua masa', sumber: 'Lapor Pajak (L-1)', timingNote: '', on: late.length > 0 },
    { id: 'gaji', ind: 'Gaji di buku tanpa bukti potong PPh 21', sel: peg.selisih || 0, pot: 0, act: 'Buat BPMP; pembetulan SPT Masa PPh 21', doc: 'Daftar pegawai, rekap gaji, BPMP', sumber: 'KK Ekualisasi Pos 5', timingNote: '', on: (peg.selisih || 0) > P.tol },
    { id: 'setor', ind: 'Masa kurang setor / setor terlambat', sel: ls.length + ' masa', pot: sum(ls, s => s.bunga), act: 'Setor bunga Pasal 9(2a)', doc: 'Bukti setor NTPN', sumber: 'Bayar Pajak (S-1/S-2)', timingNote: '', on: ls.length > 0 },
    { id: 'eku', ind: 'Pos ekualisasi belum ditutup', sel: tel.length + ' pos', pot: 0, act: 'Isi penjelasan (telusur selisih)', doc: 'KK ekualisasi', sumber: 'KK Ekualisasi (U-5)', timingNote: tel.some(x => x.timingDiff) ? 'Termasuk beda waktu (timing)' : '', on: tel.length > 0 },
    { id: 'rugi', ind: 'Rugi fiskal / margin kotor rendah', sel: pb.fiskal < 0 ? 'rugi' : '-', pot: 0, act: 'Siapkan penjelasan margin & beban', doc: 'Rincian HPP & beban', sumber: 'PPh Badan (L-7)', timingNote: '', on: pb.fiskal < 0 },
    { id: 'jasa', ind: 'Biaya jasa/sewa tanpa bukti potong', sel: jasa.selisih || 0, pot: R(Math.max(0, jasa.selisih || 0) * P.tarifUji), act: 'Buat bupot PPh 23/4(2)', doc: 'Kontrak, invoice, bupot', sumber: 'KK Ekualisasi Pos 6', timingNote: '', on: (jasa.selisih || 0) > P.tol },
    { id: 'pered', ind: 'Peredaran buku vs SPT PPN', sel: R((up.b1 || 0) - (up.b1a.total || 0)), pot: 0, act: '-', doc: 'Rekap penjualan, rekening koran', sumber: 'Uji Peredaran (U-2)', timingNote: '', on: Math.abs((up.b1 || 0) - (up.b1a.total || 0)) > P.tol }
  ];
  for (const x of L) {
    x.pot = Number.isFinite(+x.pot) ? R(+x.pot) : 0;
    const n = notes[x.id] || {}; x.note = n;
    x.skor = !x.on ? 'Rendah' : (x.pot >= P.sp2dkPot || (typeof x.sel === 'number' && x.sel >= P.sp2dkSel)) ? 'Tinggi' : 'Sedang';
    if (n.status === 'Dijelaskan' && x.skor !== 'Rendah') x.skor = 'Sedang';
  }
  L.sort((a, b) => ({ Tinggi: 0, Sedang: 1, Rendah: 2 })[a.skor] - ({ Tinggi: 0, Sedang: 1, Rendah: 2 })[b.skor]);
  const skor = Math.min(100, sum(L, x => x.skor === 'Tinggi' ? 25 : x.skor === 'Sedang' ? 3 : 0));
  return {
    L, skor, pot: sum(L, x => x.pot),
    dijelaskan: L.filter(x => x.on && x.note.status === 'Dijelaskan').length,
    aktif: L.filter(x => x.on).length,
    disclaimer: 'Indikasi potensi selisih untuk klarifikasi internal, bukan penetapan pelanggaran pajak atau ketetapan resmi DJP.'
  };
}
function health(c, Y) {
  const ob = obligations(c, Y), st = setoran(c, Y), ek = ekualisasi(c, Y), pb = pphBadan(c, Y);
  const sc = (base, pen) => Math.max(0, Math.min(100, base - pen));
  const ppnOb = ob.filter(o => o.jenis === 'PPN'), ppnLate = ppnOb.filter(o => o.dendaEst).length;
  const items = [
    { j: 'PPN', s: sc(100, ppnLate * 25 + (ek[0].st === 'telusuri' ? 10 : 0) + (ek[1].st === 'telusuri' ? 10 : 0)), note: ppnLate ? `${ppnLate} masa terlambat/belum lapor` : 'Lapor & faktur tertib' },
    { j: 'PPh 21/26', s: sc(100, (ek[4].st === 'telusuri' ? 30 : 0) + ob.filter(o => o.jenis === 'PPh 21' && o.dendaEst).length * 20), note: ek[4].st === 'telusuri' ? `Gaji ${fmt(ek[4].selisih)} belum ada BPMP` : 'Bupot sesuai buku' },
    { j: 'PPh 23/4(2)', s: sc(100, st.filter(s => s.jenis !== 'PPN' && s.telat).length * 18 + (ek[5].st === 'telusuri' ? 25 : 0)), note: st.some(s => s.jenis !== 'PPN' && s.telat) ? 'Ada setoran lewat tanggal 15 (bunga 9(2a))' : 'Setor tepat waktu' },
    { j: 'PPh Badan', s: sc(100, pb.fiskal < 0 ? 22 : 0), note: pb.fiskal < 0 ? 'Rugi fiskal: siapkan penjelasan margin' : 'Laba fiskal wajar' },
    { j: 'Ekualisasi', s: sc(100, ek.filter(x => x.st === 'telusuri').length * 13 + ek.filter(x => x.st === 'dijelaskan').length * 5), note: `${ek.filter(x => x.st === 'telusuri').length} pos telusuri, ${ek.filter(x => x.st === 'dijelaskan').length} dijelaskan` }
  ];
  return { items, total: R(sum(items, x => x.s) / items.length) };
}
function fmt(n) { if (n == null || n === '') return ''; const v = R(n); const s = Math.abs(v).toLocaleString('id-ID'); return v < 0 ? `(${s})` : s; }
