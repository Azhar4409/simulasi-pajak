/* Menu Pajak (P1–P4), Analisis (P5–P13) dan Pengaturan. */
'use strict';
const masaLabel = ms => { const [y, m] = String(ms).split('-'); return m ? `${BL[+m - 1]} ${y}` : y; };
function stBadge(s) {
  const status = String(s || '').trim() || 'Belum ada data';
  return Bd(status, /Tepat|Terbit|OK|Final|ok/.test(status) ? 'ok' : /Terlambat|lewat|Belum lapor|Telusuri|telusuri/.test(status) ? 'bad' : /Nihil – cek|Siap|Dijelaskan|Menunggu|dijelaskan/.test(status) ? 'warn' : 'mute');
}
const PAJAK_STEPS = [
  ['A. Menurut buku', [['1', 'Faktur & bupot', 'faktur'], ['2', 'SPT Masa PPN', 'sptppn']]],
  ['B. Menurut Coretax', [['3', 'Bayar pajak', 'bayar'], ['4', 'Lapor pajak', 'lapor']]],
  ['C. Buku vs Coretax', [['5', 'KK ekualisasi', 'ekualisasi'], ['6', 'Uji & SP2DK', 'ringkasan']]]
];
function pajakBar(stepNo) {
  const n = String(stepNo || '');
  return `<div class="card carabar"><div class="cbr"><span class="cbl">Langkah pajak bulanan</span>${PAJAK_STEPS.map(([gl, items]) => `<span class="hint" style="margin:0 2px 0 6px;font-weight:700">${gl}</span>` + items.map(([s, l, h]) => `<a href="#${h}" data-go="${h}" class="cb${s === n ? ' on' : ''}"><b>${s}</b>${esc(l)}</a>`).join('')).join('')}<a href="#dpajak" data-go="dpajak" class="cbx">Dashboard pajak</a></div><div class="cbr cb2"><span class="hint" style="margin:0">Masa pajak = bulan buku. Dikerjakan awal bulan berikutnya: setor PPh ≤ tgl 15, lapor PPh ≤ tgl 20, setor &amp; lapor PPN ≤ akhir bulan.</span></div></div>`;
}

/* ===== DASHBOARD PAJAK ===== */
route('dpajak', { title: 'Dashboard pajak', render() {
  const c = co(), Y = S.year, sp = sptPPN(c, Y), st = setoran(c, Y), pb = pphBadan(c, Y), ru = ringkasanUji(c, Y), ob = obligations(c, Y), pos = posisi(c);
  const lastKB = sp.slice().reverse().find(x => x && (x.pk || x.pm)) || sp[11] || { pk: 0, pm: 0, kb: 0, m: 12 };
  const pphT = sum(st.filter(s => s.jenis !== 'PPN'), s => s.terutang), pphS = sum(st.filter(s => s.jenis !== 'PPN'), s => s.disetor);
  const hasPpnChart = sp.some(x => x.pk || x.pm);
  const ppnChart = hasPpnChart ? svgChart({ label: 'PPN keluaran vs masukan per masa', labels: BL, series: [{ n: 'PPN keluaran', c: '#2563eb', v: sp.map(x => x.pk) }, { n: 'PPN masukan', c: '#f59e0b', v: sp.map(x => x.pm) }] }) : '<p class="hint">Belum ada transaksi PPN untuk periode ini.</p>';
  const ppnLeg = hasPpnChart ? `<div class="leg"><span><i style="background:#2563eb"></i>PPN keluaran</span><span><i style="background:#f59e0b"></i>PPN masukan</span></div>` : '';
  const kep = ['SPT Masa PPN', 'SPT Masa PPh Unifikasi', 'SPT Masa PPh 21/26', 'SPT Tahunan PPh Badan'].map(n => {
    const matching = ob.filter(o => o && o.spt === n);
    const L = matching.filter(o => (o.wajib || o.obj) && (o.lapor || o.lewat || o.nihil));
    const tepat = L.filter(o => o.lapor && o.tepat).length;
    const p = L.length ? tepat / L.length : null;
    const o = matching.slice(-1)[0];
    const any = matching.find(item => item.status && !/Belum jatuh|^Nihil$/.test(item.status)) || o;
    const status = any ? any.status : 'Belum ada data';
    return `<div class="hb"><span>${n.replace('SPT ', '')}</span><div class="bar"><i style="width:${p == null ? 0 : R(p * 100)}%;background:${p === 1 ? 'var(--ok)' : 'var(--org)'}"></i></div>${stBadge(status)}</div>`;
  }).join('');
  const nihil = ob.find(o => o.status === 'Nihil – cek kewajiban');
  const act = (c.audit || []).slice(0, 5).map(a => `<div><i style="background:var(--blue)"></i><div><small>${esc(a.at.replace('T', ' '))} · ${esc(a.by)}</small>${esc(a.act)}</div></div>`).join('') || '<p class="hint">Belum ada aktivitas.</p>';
  const posM = Math.max(1, Math.min(12, mOf(pos) - 1 || 1));
  const nextM = posM === 12 ? 1 : posM + 1;
  const nextY = posM === 12 ? Y + 1 : Y;
  const due15 = `${nextY}-${pad(nextM)}-15`, due20 = `${nextY}-${pad(nextM)}-20`, dueEnd = addMonthEnd(Y, posM);
  const dueBadge = d => { const diff = dDiff(pos, d); return diff < 0 ? Bd('lewat ' + (-diff) + ' hari', 'mute') : diff <= 7 ? Bd(diff + ' hari lagi', 'bad') : Bd(diff + ' hari lagi', 'warn'); };
  const monthEnd = `${Y}-${pad(posM)}-${pad(new Date(Y, posM, 0).getDate())}`;
  const masaCard = `<div class="card"><h3>Yang sedang dikerjakan: masa ${BLN[posM - 1]} ${Y} <span class="m">masa pajak = bulan buku · setor &amp; lapor di ${BLN[nextM - 1]} ${nextY}</span></h3>
  <div class="mjd"><div class="mjb"><small>Bulan buku = masa pajak</small><b>${BLN[posM - 1]} ${Y}</b><span>Transaksi dicatat, buku ditutup ${fd(monthEnd)}</span></div><i aria-hidden="true">→</i>
  <div class="mjs"><small>Tgl 1–10 ${BLN[nextM - 1]}</small><span>Analisa buku, hitung potensi pajak, siapkan XML Coretax</span>${dueBadge(`${nextY}-${pad(nextM)}-10`)}</div>
  <div class="mjs"><small>≤ ${fd(due15)}</small><span>Setor PPh 21, PPh 23/4(2), PPh 25</span>${dueBadge(due15)}</div>
  <div class="mjs"><small>≤ ${fd(due20)}</small><span>Lapor SPT Masa PPh 21 &amp; Unifikasi</span>${dueBadge(due20)}</div>
  <div class="mjs"><small>≤ ${fd(dueEnd)}</small><span>Setor &amp; lapor SPT Masa PPN</span>${dueBadge(dueEnd)}</div></div></div>`;
  const TAHAP = [
    ['1', 'Siapkan dari buku', 'A · menurut buku · tgl 1–10', 'Perkiraan SPT dihitung dari buku dan faktur keluaran disiapkan dalam XML Coretax.', [['faktur', 'Faktur & bupot'], ['sptppn', 'SPT Masa PPN']]],
    ['2', 'Cocokkan & rekap', 'A · menurut buku · tgl 5–12', 'Faktur masukan, bukti potong pihak lain, dan rekap PPh dicocokkan dengan buku.', [['faktur', 'Faktur masukan'], ['rekap', 'Rekap PPh']]],
    ['3', 'Bayar & lapor', 'B · menurut Coretax · ≤15, ≤20, akhir bln', 'Setor pajak (NTPN), lapor SPT di Coretax, lalu catat tanggal & BPE.', [['bayar', 'Bayar pajak'], ['lapor', 'Lapor pajak']]],
    ['4', 'Uji & pantau', 'C · buku vs Coretax · berkala', 'Bandingkan buku vs SPT, telusuri selisih, hitung risiko SP2DK & PPh Badan.', [['ringkasan', 'Ringkasan uji'], ['ekualisasi', 'KK ekualisasi'], ['sp2dk', 'Potensi SP2DK'], ['badan', 'PPh Badan']]]
  ];
  const tahapCard = card('Alur kerja pajak tiap bulan', `<div class="grid g4">${TAHAP.map(([n, h, w, p, ls]) => `<div class="tahap-card"><div class="row" style="flex-wrap:nowrap"><span class="tahap-no">${n}</span><b>${h}</b></div><small class="hint">${w}</small><span class="small">${p}</span><div class="row" style="margin-top:auto">${ls.map(([k, l]) => `<a class="chip" href="#${k}" data-go="${k}">${l}</a>`).join('')}</div></div>`).join('')}</div>`, '<span class="m">A menurut buku · B menurut Coretax · C buku vs Coretax</span>');
  const q = [['faktur', 'Faktur keluaran', 'doc', 'L-4'], ['faktur', 'Bukti potong', 'pct', 'L-6'], ['sptppn', 'SPT Masa PPN', 'pct', 'L-3'], ['lapor', 'Lapor pajak', 'send', 'L-1'], ['bayar', 'Bayar pajak', 'card', 'S-1'], ['badan', 'PPh Badan', 'doc', 'L-7'], ['ringkasan', 'Ringkasan uji', 'shield', 'U-1'], ['peredaran', 'Uji peredaran', 'chart', 'U-2'], ['ujippn', 'Uji PPN & PPh', 'pct', 'U-3/4'], ['ekualisasi', 'KK ekualisasi', 'grid', 'U-5'], ['sp2dk', 'Potensi SP2DK', 'warn', 'U-7'], ['kalender', 'Kalender pajak', 'cal', 'K-1']];
  return ph('Dashboard pajak', `Posisi pajak ${esc(c.nama)} tahun ${Y}, dihitung per tanggal posisi ${fd(pos)}.`, btn('↻ Hitung ulang', 'recalc', null, 'p'))
  + masaCard
  + tahapCard
  + `<div class="grid g4">${kpi('PPN kurang/(lebih) bayar', Rp(lastKB.kb), lastKB.kb < 0 ? `Lebih bayar ${BL[lastKB.m - 1]}, dikompensasikan` : 'masa terakhir', '#2563eb', 'pct')}${kpi('PPh dipotong & disetor', Rp(pphS), pphT ? `${R(pphS / pphT * 100)}% dari terutang ${fmt(pphT)}` : 'tidak ada PPh terutang', '#16a34a', 'check')}${kpi('Estimasi PPh 29 Badan', Rp(pb.kb), pb.fiskal < 0 ? `Rugi fiskal ${fmt(pb.fiskal)}` : 'PKP ' + fmt(pb.pkp), '#7c3aed', 'coin')}${kpi('Potensi sanksi', Rp(ru.sanksi), `${ru.periksa} PERIKSA`, '#ea580c', 'warn')}</div>`
  + `<div class="grid g21">${card(`PPN keluaran vs masukan per masa ${ppnLeg}`, ppnChart)}
  ${card('Kepatuhan pajak', kep + (nihil ? `<div class="note w small">SPT Masa PPh 21/26 ${masaLabel(nihil.masa)} nihil, padahal ada gaji. Buat BPMP walau PPh-nya 0.</div>` : ''), `<a href="#lapor" data-go="lapor">Lihat detail →</a>`)}</div>`
  + `<div class="grid g21">${card('Menu cepat', `<div class="qm">${q.map(([r, l, ic, cd]) => `<button type="button" data-go="${r}">${ico(ic)}<span>${l}</span><small>${cd}</small></button>`).join('')}</div>`)}${card('Aktivitas terbaru', `<div class="tl">${act}</div>`, `<a href="#audit" data-go="audit">Lihat semua →</a>`)}</div>`
  + `<div class="card"><h3>Akuntansi dan pajak terhubung</h3><div class="flow">${[['Input transaksi', 'form jual, beli, biaya, bayar'], ['Dokumen pajak otomatis', 'faktur, bupot, SPT Masa'], ['Cocokkan', 'ekualisasi buku vs SPT'], ['Lapor, bayar, uji', 'tepat waktu, siap diperiksa']].map(([b, s]) => `<div><b>${b}</b>${s}</div>`).join('')}</div></div>`;
} });

/* ===== FAKTUR & BUKTI POTONG (P1, P2) ===== */
route('faktur', { title: 'Faktur & bukti potong', render() {
  const c = co(), Y = S.year, tab = S.tab.fak || 'fk', fk = fakturKeluaran(c, Y), fm = fakturMasukan(c, Y), bd = bupotDibuat(c, Y), bt = bupotDiterima(c, Y);
  let body = '';
  if (tab === 'fk') {
    const fkAktif = fk.filter(f => f.fkState !== 'Batal');
    const expLog = ((c.pajak && c.pajak.exports) || []).filter(e => e.type === 'FakturKeluaranXML').slice(0, 5);
    body = card(`Faktur keluaran · ${fk.length} faktur (${fkAktif.length} aktif)`, fk.length ? tbl(['Invoice', 'Tanggal', 'Pembeli', 'Kode', '#DPP', '#DPP nilai lain', '#PPN', `Nomor faktur`, 'Status', 'Aksi'], fk.map(f => `<tr class="${f.status === 'Siap unggah' ? 'hl' : ''}"><td>${esc(f.no)}${f.rev ? ` <span class="small muted">rev ${f.rev}</span>` : ''}</td><td>${fd(f.tgl)}<div class="small muted">unggah s.d. ${fd(f.uploadDeadline)}</div></td><td>${esc(f.pembeli)}</td><td>${f.kode}</td>${tdn(f.dpp)}${tdn(f.dppNL)}${tdn(f.ppn)}<td><input data-nsfp="${esc(f.no)}" value="${esc(f.nsfp)}" placeholder="ketik / unggah" style="min-width:160px" ${f.retur || f.fkState === 'Batal' ? 'disabled' : ''}></td><td>${stBadge(f.status)}</td><td>${f.retur ? '' : f.fkState === 'Batal' ? btn('Pulihkan', 'fkRestore', f.no, 's') : btn('Pengganti', 'fkReplace', f.no, 's') + ' ' + btn('Batal', 'fkCancel', f.no, 's d')}</td></tr>`).concat([`<tr class="tot"><td colspan="4">Jumlah aktif ${Y}</td>${tdn(sum(fkAktif, f => f.dpp))}${tdn(sum(fkAktif, f => f.dppNL))}${tdn(sum(fkAktif, f => f.ppn))}<td colspan="3"></td></tr>`]), 'stack') : '<div class="empty-state">Belum ada faktur keluaran pada tahun ini.</div>'
    + `<div class="flow mt"><div>${stp(1)} <b>Unduh XML</b>dari aplikasi</div><div>${stp(2)} <b>Impor manual di Coretax</b>e-Faktur › Impor</div><div><b>Tanda tangan</b>penandatangan</div><div>${stp(3)} <b>Catat nomor</b>ketik/unggah balik</div></div>`
    + (expLog.length ? `<div class="note small mt"><b>Riwayat ekspor XML:</b> ${expLog.map(e => `v${e.version} (${fd(e.at.slice(0, 10))}, ${e.count} faktur, ${e.ok ? 'valid' : 'gagal'})`).join(' · ')}. Pembuatan XML adalah persiapan dokumen; tidak ada integrasi API langsung ke DJP Coretax.</div>` : '<div class="note small mt">Pembuatan XML adalah persiapan dokumen untuk impor manual ke Coretax DJP (tanpa integrasi API langsung).</div>'), `${btn('⤓ Salin XML Coretax', 'xmlFaktur', null, 's')}`, 'hl')
    + (sum(trxYear(c, Y).filter(t => t.jenis === 'Penjualan' && t.ppn === 'BEBAS'), t => 1) ? `<div class="note w">${trxYear(c, Y).filter(t => t.jenis === 'Penjualan' && t.ppn === 'BEBAS').map(t => `${esc(t.no)} (${fmt(calcTrx(c, t).tot.net)}) dibebaskan PPN, tidak difakturkan`).join('; ')}; inilah selisih di KK ekualisasi pos 1.</div>` : '');
  }
  if (tab === 'fm') body = card('Faktur masukan', fm.length ? tbl(['Penjual', 'Nota', 'Tanggal', '#DPP', '#PPN', 'Nomor faktur', `Dikreditkan?`, 'Masa kredit', 'Kelayakan'], fm.map(f => `<tr><td>${esc(f.penjual)}</td><td>${esc(f.no)}</td><td>${fd(f.tgl)}</td>${tdn(f.dpp)}${tdn(f.ppn)}<td><input data-fm="${f.t.id}|nomor" value="${esc(f.nomor)}" style="min-width:160px"></td><td><input type="checkbox" data-fm="${f.t.id}|kredit" ${f.kredit ? 'checked' : ''} style="width:18px;height:18px" aria-label="Dikreditkan"></td><td><input type="month" data-fm="${f.t.id}|masa" value="${esc(f.masa)}"></td><td>${f.eligible ? Bd('Layak', 'ok') : Bd(f.ineligibleReasons[0] || 'Cek syarat', 'warn')}</td></tr>`).concat([`<tr class="tot"><td colspan="3">Jumlah</td>${tdn(sum(fm, f => f.dpp))}${tdn(sum(fm.filter(f => f.kredit), f => f.ppn))}<td colspan="4"></td></tr>`]), 'stack') : '<div class="empty-state">Belum ada faktur masukan pada tahun ini.</div>' + `<div class="note small">Pajak masukan boleh dikreditkan paling lambat 3 masa setelah masa faktur (Pasal 9(9) UU PPN & PER-11/PJ/2025).</div>`, '', 'hl');
  if (tab === 'bd') body = card('Bukti potong dibuat', bd.length ? tbl(['Lawan', 'Tanggal', 'Jenis', '#DPP', '#PPh', 'Kode objek', 'Nomor bupot', 'Status'], bd.map(b => `<tr class="${b.bpmp && !b.dibuat ? 'hl' : ''}"><td>${esc(b.lawan)}</td><td>${fd(b.t.tgl)}</td><td>${esc(b.jenis)}${b.bpmp ? ' · BPMP' : ''}</td>${tdn(b.dpp)}${tdn(b.pph)}<td>${esc(b.kode || '')}</td><td>${b.bpmp ? `<input data-bpmp="${b.t.id}" value="${esc(b.nomor)}" placeholder="isi no BPMP">` : `<input data-bupot="${b.t.id}" value="${esc(b.nomor)}" placeholder="BPPU-…">`}</td><td>${b.bpmp && !b.dibuat ? Bd('Buat BPMP', 'bad') : b.nomor ? Bd('Dibuat', 'ok') : Bd('Isi nomor', 'warn')}</td></tr>`), 'stack') : '<div class="empty-state">Belum ada bukti potong yang dibuat pada tahun ini.</div>' + (bd.some(b => b.bpmp && !b.dibuat) ? `<div class="note w">Gaji ${Rp(sum(bd.filter(b => b.bpmp && !b.dibuat), b => b.dpp))} tetap dibuatkan BPMP walau PPh 0.</div>` : ''), '', 'hl');
  if (tab === 'bt') body = card('Bukti potong diterima (kredit pajak)', bt.length ? tbl(['Pemotong', 'Tanggal', 'Jenis', '#DPP', '#PPh', 'Final?'], bt.map(b => `<tr><td>${esc(b.lawan)}</td><td>${fd(b.t.tgl)}</td><td>${esc(b.jenis)}</td>${tdn(b.dpp)}${tdn(b.pph)}<td>${b.final ? 'Ya' : 'Tidak'}</td></tr>`)) + '<p class="small muted">Diisi dari kolom PPh pada formulir Jual (PPh dipotong pembeli) dan Pendapatan lain.</p>' : '<div class="empty-state">Belum ada bukti potong yang diterima pada tahun ini.</div>');
  const fkAktifAll = fk.filter(f => f.fkState !== 'Batal'), fkSiap = fkAktifAll.filter(f => f.status === 'Siap unggah').length;
  return ph(`Faktur & bukti potong · ${Y}`, 'Dokumen Coretax terbentuk otomatis dari transaksi. Isi nomor setelah terbit di Coretax.', '')
  + pajakBar(1)
  + `<div class="g4 gap">${kpi('Faktur aktif', fkAktifAll.length, `${fk.length - fkAktifAll.length} batal`, '#2563eb', 'doc')}${kpi('Siap unggah', fkSiap, fkSiap ? 'unduh XML ke Coretax' : 'semua sudah terbit', fkSiap ? '#ea580c' : '#16a34a', 'up')}${kpi('PPN keluaran', rps(sum(fkAktifAll, f => f.ppn)), 'dari faktur aktif', '#7c3aed', 'pct')}${kpi('PPN masukan / bupot', rps(sum(fm.filter(f => f.kredit), f => f.ppn)), `${bd.length} bupot dibuat`, '#16a34a', 'coin')}</div>`
  + mtabs([['fk', `Faktur keluaran (${fk.length})`], ['fm', `Faktur masukan (${fm.length})`], ['bd', `Bukti potong dibuat (${bd.length})`], ['bt', `Bupot diterima (${bt.length})`]], tab, 'fak') + body
  + howto(['<b>Unduh XML</b> faktur berstatus Siap unggah (tombol Salin XML Coretax).', 'Di Coretax: <b>impor</b> XML, periksa, lalu tanda tangan oleh penandatangan.', 'Kembali ke aplikasi: <b>catat nomor faktur</b>. Status berubah Terbit.', 'Faktur masukan: tentukan <b>dikreditkan</b> dan masa kredit; bukti potong: lengkapi nomor.'], ['Faktur Keluaran (L-4)', 'Faktur Masukan (L-5)', 'Bukti Potong (L-6)', 'Register Coretax'], 'Tarif PPN mengikuti tanggal (10% s.d. Mar 2022, 11% Apr 2022–2024, 12% DPP 11/12 mulai 2025); kode transaksi 04 hanya mulai 2025.');
} });

/* ===== SPT MASA PPN ===== */
route('sptppn', { title: 'SPT Masa PPN', render() {
  const c = co(), Y = S.year, sp = sptPPN(c, Y), m = +(S.params.m || (sp.slice().reverse().find(x => x.pk || x.pm || x.bebas) || sp[11]).m), x = sp[m - 1];
  const r = computeYear(c, Y), ent = r.entries.filter(e => !e.auto && mOf(e.tgl) === m);
  const bukuPK = sum(ent.filter(e => e.akun === '2191-01' && ['Penjualan', 'Retur Penjualan', 'Penjualan Aset'].includes(e.jenis)), e => e.k - e.d), bukuPM = sum(ent.filter(e => e.akun === '1423-01' && !['Jurnal Umum', 'Jurnal Penyesuaian', 'Bayar Pajak'].includes(e.jenis)), e => e.d - e.k);
  const pmAll = sum(fakturMasukan(c, Y).filter(f => f.masa === `${Y}-${pad(m)}`), f => f.ppn);
  const lap = (c.pajak.lapor || {})['PPN-' + Y + '-' + pad(m)];
  return ph(`SPT Masa PPN · ${BLN[m - 1]} ${Y}`, 'Draft induk SPT Masa PPN per masa, bentukan Coretax, dengan kontrol ke buku besar.', `<select class="pill" data-act-change="sptMasa">${opts(BLN.map((b, i) => [i + 1, b]), m)}</select>` + btn('Lihat lampiran A1/A2/B', 'tab2', 'faktur') + btn(lap ? 'Sudah lapor ' + fd(lap.tgl) : 'Tandai sudah lapor', 'go', 'lapor', 'p'))
  + pajakBar(2)
  + `<div class="g3 gap">${kpi('Jumlah penyerahan', rps(x.penyerahan), 'DPP + dibebaskan', '#2563eb', 'rp')}${kpi('PPN keluaran vs masukan', rps(x.pk), 'masukan ' + rps(x.pm), '#7c3aed', 'pct')}${kpi(x.kb < 0 ? 'PPN lebih bayar' : 'PPN kurang bayar', rps(Math.abs(x.kb)), x.kb < 0 ? 'dikompensasikan' : 'batas ' + fd(addMonthEnd(Y, m)), x.kb < 0 ? '#16a34a' : '#ea580c', 'coin')}</div>`
  + `<div class="g2 gap">${card('I. Penyerahan barang & jasa', `<div class="rows"><div><span>Penyerahan dipungut sendiri (DPP)</span><b>${fmt(x.dpp)}</b></div><div><span>DPP nilai lain 11/12</span><b>${fmt(x.dppNL)}</b></div><div><span>PPN keluaran</span><b>${fmt(x.pk)}</b></div><div><span>Penyerahan dibebaskan PPN</span><b>${fmt(x.bebas)}</b></div><div><span><b>Jumlah penyerahan</b></span><b>${fmt(x.penyerahan)}</b></div></div>`)}
  ${card('II. Perhitungan PPN kurang/lebih bayar', `<div class="rows"><div><span>Pajak keluaran yang harus dipungut</span><b>${fmt(x.pk)}</b></div><div><span>PPN masukan dapat dikreditkan</span><b>${fmt(x.pm)}</b></div><div><span>Kompensasi dari masa sebelumnya</span><b>${fmt(x.komp)}</b></div><div><span><b>${x.kb < 0 ? 'PPN lebih bayar' : 'PPN kurang bayar'}</b></span><b style="font-size:18px">${fmt(x.kb)}</b></div></div>${x.kb < 0 ? `<div class="g3 mt">${fld('Lebih bayar diminta', `<input readonly value="Dikompensasikan">`)}${fld('Ke masa', `<input readonly value="${m === 12 ? 'Januari ' + (Y + 1) : BLN[m] + ' ' + Y}">`)}${fld('Batas lapor', `<input readonly value="${fd(addMonthEnd(Y, m))}">`)}</div>` : `<div class="note w">Setor PPN kurang bayar sebelum SPT dilaporkan, paling lambat ${fd(addMonthEnd(Y, m))}.</div>`}`)}</div>`
  + card('Kontrol ke buku besar', tbl(['Pemeriksaan', '#Buku', '#SPT', 'Status'], [[`PPN keluaran = 2191-01`, bukuPK, x.pk], [`PPN masukan = 1423-01`, bukuPM, pmAll]].map(([t, a, b]) => `<tr><td>${t}</td>${tdn(a)}${tdn(b)}<td>${Math.abs(a - b) <= param(c).tol ? Bd('OK', 'ok') : Bd('Selisih ' + fmt(a - b), 'bad')}</td></tr>`).concat([`<tr><td>Faktur keluaran siap unggah / sudah terbit</td><td></td><td class="n">${x.nFaktur - x.terbit} / ${x.nFaktur}</td><td>${x.nFaktur === x.terbit ? Bd('OK', 'ok') : Bd('Siap unggah', 'warn')}</td></tr>`])), `<a href="#ekualisasi" data-go="ekualisasi">KK ekualisasi →</a>`)
  + card('Rekap 12 masa', tbl(['Masa', '#DPP', '#PPN keluaran', '#PPN masukan', '#Kompensasi', '#Kurang/(lebih) bayar'], sp.map(s => `<tr class="click ${s.m === m ? 'hl' : ''}" data-act="sptGo" data-arg="${s.m}"><td>${BLN[s.m - 1]}</td>${tdn(s.dpp)}${tdn(s.pk)}${tdn(s.pm)}${tdn(s.komp)}${tdn(s.kb)}</tr>`)))
  + howto(['Pilih masa.', 'Periksa bagian I dan II; angka langsung dari faktur.', 'Pastikan kontrol ke buku besar OK.', 'Lapor di Coretax lalu catat tanggal & BPE di menu Lapor pajak.'], ['SPT Masa PPN (L-3)', 'Faktur Keluaran', 'Faktur Masukan', 'form-coretax: Form SPT Masa PPN']);
} });

/* ===== REKAP PPh & PPh BADAN ===== */
route('rekap', { title: 'Rekap PPh & PPh Badan', render() {
  const c = co(), Y = S.year, pm = pphMasa(c, Y), pb = pphBadan(c, Y), J = Object.keys(pm);
  const bd = bupotDibuat(c, Y);
  const recon = typeof taxToGLReconciliation === 'function' ? taxToGLReconciliation(c, Y) : { ok: true, rows: [] };
  return ph('Rekap SPT PPh & PPh Badan', 'Objek dan PPh per jenis pajak × masa, estimasi SPT Tahunan Badan, dan rekonsiliasi ke Buku Besar.', '')
  + card('B. PPh terutang dipotong/dipungut (Rp)', tbl(['Jenis', ...BL.map(b => '#' + b), '#Jumlah'], J.map(j => `<tr><td>${j}</td>${pm[j].map(v => tdn(v || '')).join('')}${tdn(sum(pm[j]))}</tr>`).concat([`<tr class="tot"><td>Jumlah</td>${BL.map((_, i) => tdn(sum(J, j => pm[j][i]) || '')).join('')}${tdn(sum(J, j => sum(pm[j])))}</tr>`])) + `<p class="small muted">${bd.filter(b => b.pph).map(b => `Objek ${b.jenis} ${BL[b.m - 1]} ${fmt(b.dpp)} (${esc(b.lawan)})`).join('; ')}. Kontrol: blok B = bukti potong = utang PPh 2191.</p>`)
  + `<div class="g2 gap">${card(`PPh Badan ${Y} (estimasi)`, `<div class="rows"><div><span>Skema</span><b>${pb.skema === 'final' ? 'PPh final 0,5%' : 'Tarif umum (Pasal 17 + 31E)'}</b></div><div><span>Peredaran bruto</span><b>${fmt(pb.peredaran)}</b></div><div><span>Laba (rugi) fiskal</span><b>${fmt(pb.fiskal)}</b></div><div><span>Kompensasi kerugian</span><b>${fmt(pb.komp)}</b></div><div><span>Penghasilan kena pajak</span><b>${fmt(pb.pkp)}</b></div><div><span>PPh terutang</span><b>${fmt(pb.terutang)}</b></div><div><span>Kredit PPh 22/23/25</span><b>${fmt(pb.kredit)}</b></div><div><span><b>${esc(pb.statusAkhir || 'PPh 29 kurang/(lebih) bayar')}</b></span><b style="font-size:18px;color:${pb.kb < 0 ? 'var(--ok)' : 'var(--bad)'}">${fmt(pb.kb)}</b></div></div>`)}
  ${card('Perbandingan skema & angsuran PPh 25', `<div class="cmp"><div><small class="muted">Tarif umum (31E)</small><b>${rps(pb.terutang)}</b></div><div><small class="muted">Simulasi final 0,5%</small><b>${rps(pb.finalInfo)}</b></div></div><div class="rows mt"><div><span>Selisih tarif umum − final</span><b>${fmt(pb.terutang - pb.finalInfo)}</b></div><div><span>Estimasi angsuran PPh 25/bln</span><b>${fmt(pb.angsuranPPh25 || 0)}</b></div></div><div class="note">${pb.fiskal < 0 ? `Rugi fiskal ${fmt(-pb.fiskal)} dapat dikompensasikan 5 tahun. ` : ''}${esc((pb.umkmEligibility && pb.umkmEligibility.reason) || '')}</div>`)}</div>`
  + card('Rekonsiliasi Pajak ke Buku Besar (GL)', tbl(['Akun GL', 'Pos Pajak', '#Buku Besar', '#Subledger Pajak', '#Selisih', 'Status', 'Catatan'], recon.rows.map(r => `<tr><td>${esc(r.akun)}</td><td>${esc(r.nama)}</td>${tdn(r.glBalance)}${tdn(r.taxSubledger)}${tdn(r.diff)}<td>${r.ok ? Bd('Cocok', 'ok') : Bd('Selisih', 'bad')}</td><td class="small muted">${esc(r.note)}</td></tr>`)));
} });

/* ===== LAPOR PAJAK (P3) ===== */
route('lapor', { title: 'Lapor pajak', render() {
  const c = co(), Y = S.year, ob = obligations(c, Y), wajib = ob.filter(o => o.wajib || o.obj), all = S.tab.lapAll, flt = S.tab.lapFlt || 'Semua';
  let L = all ? ob : ob.filter(o => o.wajib || o.obj || o.lapor);
  if (flt !== 'Semua') L = L.filter(o => o.spt.includes(flt));
  const lapd = wajib.filter(o => o.lapor), tepat = lapd.filter(o => o.tepat).length, denda = sum(ob, o => o.dendaEst);
  const P = (c.pajak.paraf || {})['L-1'] || {};
  return ph(`Lapor pajak · ${Y}`, 'Register semua SPT yang wajib dilaporkan, dengan ketepatan waktu dan estimasi denda.', '')
  + pajakBar(4)
  + `<div class="g3 gap">${kpi('SPT wajib lapor (s.d. posisi)', wajib.filter(o => o.batas <= posisi(c) || o.lapor).length, wajib.filter(o => o.batas <= posisi(c) || o.lapor).map(o => o.jenis + ' ' + masaLabel(o.masa)).slice(0, 3).join(', ') || 'belum ada kewajiban', '#2563eb', 'send')}${kpi('Tepat waktu / terlambat', `${tepat} / ${lapd.length - tepat}`, `${wajib.filter(o => !o.lapor && !o.lewat).length} belum jatuh tempo`, '#16a34a', 'check')}${kpi('Estimasi denda Pasal 7(1)', Rp(denda), ob.filter(o => o.dendaEst).map(o => o.spt.replace('SPT ', '') + ' ' + masaLabel(o.masa)).slice(0, 2).join(', ') || 'tidak ada denda', '#dc2626', 'warn')}</div>`
  + card('Register SPT', `<div class="chips" style="margin-bottom:10px">${['Semua', 'PPN', 'Unifikasi', '21/26', 'Badan'].map(j => `<button type="button" class="chip${flt === j ? ' on' : ''}" data-act="lapFilter" data-arg="${j}">${j}</button>`).join('')}</div>`
  + tbl(['SPT', 'Masa', 'Batas lapor', '#Nilai buku', 'Tanggal lapor', 'BPE / NTTE', 'Alur & Ketepatan', '#Denda', 'Aksi'], L.map(o => {
    const wf = o.workflowStatus || 'Draft';
    const wfBtn = wf === 'Draft' ? btn('Validasi', 'filingStep', o.key + '|Validated', 's')
      : wf === 'Validated' ? btn('Siap', 'filingStep', o.key + '|Ready', 's')
      : wf === 'Submitted' ? btn('Terima', 'filingStep', o.key + '|Accepted', 's') + ' ' + btn('Pembetulan', 'filingAmend', o.key, 's')
      : wf === 'Accepted' || wf === 'Rejected' ? btn('Pembetulan', 'filingAmend', o.key, 's') : '';
    return `<tr class="${o.dendaEst ? 'hl' : ''}"><td>${esc(o.spt)}${o.pembetulan ? ` <span class="small muted">Pembetulan-${o.pembetulan}</span>` : ''}</td><td>${esc(o.masa)}</td><td>${fd(o.batas)}</td>${tdn(o.nilai)}<td><input type="date" data-lapor="${o.key}|tgl" value="${esc((o.lapor || {}).tgl || '')}"></td><td><input data-lapor="${o.key}|bpe" value="${esc((o.lapor || {}).bpe || '')}" placeholder="BPE-…"></td><td>${Bd(wf, wf === 'Accepted' || wf === 'Submitted' ? 'ok' : wf === 'Rejected' ? 'bad' : 'mute')} ${stBadge(o.status)}</td>${tdn(o.dendaEst || '')}<td>${wfBtn}</td></tr>`;
  }), 'stack') + `<p class="small muted">Masa sebelum ${BLN[(+param(c).masaAwal || 1) - 1]} ${c.tahunMulai} tidak wajib. Status Submitted/Accepted memerlukan tanggal lapor & nomor BPE/NTTE aktual dari Coretax DJP (aplikasi ini tidak terhubung langsung ke API Coretax).</p>`, `<button class="tab ${all ? '' : 'on'}" data-act="lapAll" data-arg="0">Wajib saja</button><button class="tab ${all ? 'on' : ''}" data-act="lapAll" data-arg="1">Semua masa</button>`)
  + card('Paraf kertas kerja', `<div class="g3">${fld('Dibuat oleh', `<input data-paraf="L-1|dibuat" value="${esc(P.dibuat || '')}" placeholder="Staf pajak · tgl">`)}${fld('Direview oleh', `<input data-paraf="L-1|review" value="${esc(P.review || '')}" placeholder="belum">`)}${fld('Indeks', '<input readonly value="L-1">')}</div>`)
  + howto(['Periksa <b>draft SPT</b> (angka dari buku; panel kontrol Coretax harus OK).', '<b>Ajukan</b>: Supervisor review, Direktur menyetujui lapor.', 'Lapor di <b>Coretax</b> dan tanda tangan.', 'Catat <b>tanggal lapor dan BPE</b>; status ketepatan dan denda dihitung otomatis.'], ['Lapor Pajak (L-1)', 'Rekap SPT PPh (L-2)', 'Menu Pajak (parameter denda)'], 'Batas lapor: PPh tanggal 20, PPN akhir bulan berikutnya, Badan 30 April. Denda 7(1): PPN 500.000, PPh masa 100.000, Badan 1.000.000.');
} });

/* ===== BAYAR PAJAK (P4) ===== */
route('bayar', { title: 'Bayar pajak', render() {
  const c = co(), Y = S.year, st = setoran(c, Y), P = param(c), flt = S.tab.bayarFlt || 'Semua';
  const F = form('bayar:' + (S.params.edit || 'new'), () => ({ jenis: 'Bayar Pajak', tgl: today() < `${Y + 1}-01-01` ? `${Y + 1}-01-15` : today(), no: '', lawan: 'Kas Negara', pajak: { jenis: 'PPh 23', masa: `${Y}-12`, kap: PAJAK_SETOR['PPh 23'].kap, billing: '', ntpn: '' }, lines: [{ kat: 'Setor PPh yang Dipotong/Dipungut', qty: 1, harga: 0 }], bayar: 0, rek: '1101-02' }));
  const terutang = st.filter(s => s.kurang > 0 && (flt === 'Semua' || s.jenis === flt));
  const per = S.tab.bayarPer || 'jenis';
  const agg = {}; for (const s of st.filter(s => flt === 'Semua' || s.jenis === flt)) { const k = per === 'jenis' ? s.jenis : s.jenis + ' ' + s.masa; agg[k] = agg[k] || { k, kap: s.kap, t: 0, d: 0, telat: 0, bunga: 0, ket: '' }; const a = agg[k]; a.t += s.terutang; a.d += s.disetor; a.telat += s.telat; a.bunga += s.bunga; if (s.telat) a.ket = s.disetor ? 'Setoran terlambat → STP' : 'Belum disetor, lewat jatuh tempo'; }
  const due = st.find(s => s.jenis === F.pajak.jenis && s.masa === F.pajak.masa);
  return ph('Bayar pajak', 'Catat setoran sekali; otomatis jadi jurnal (input) dan dicocokkan dengan pajak terutang per masa.', btn('Reset', 'formReset') + btn(`${stp(5)} Simpan setoran`, 'saveTrx', 'ajukan', 'p'))
  + pajakBar(3)
  + `<div class="chips" style="margin-bottom:14px">${['Semua', 'PPN', 'PPh 21', 'PPh 23', 'PPh 4(2)', 'PPh 25'].map(j => `<button type="button" class="chip${flt === j ? ' on' : ''}" data-act="bayarFilter" data-arg="${j}">${j}</button>`).join('')}</div>`
  + `<div class="g21 gap">${card(`${stp(1)} Terutang belum disetor`, tbl(['Jenis', 'Masa', '#Terutang', 'Batas setor', 'Status'], terutang.map(s => `<tr class="click" data-act="bayarPick" data-arg="${s.jenis}|${s.masa}|${s.kurang}"><td>${s.jenis}</td><td>${s.masa}</td>${tdn(s.kurang)}<td>${fd(s.batas)}</td><td>${posisi(c) > s.batas ? Bd('Lewat', 'bad') : Bd(dDiff(posisi(c), s.batas) + ' hari lagi', 'warn')}</td></tr>`), 'stack', 'Tidak ada pajak terutang yang belum disetor.'))}
  ${card('Form setoran', `<div class="form">${fld('Tanggal setor *', inp('tgl', F.tgl, { type: 'date' }))}${fld('Jenis pajak *', sel('pajak.jenis', Object.keys(PAJAK_SETOR), F.pajak.jenis, { rr: 1 }))}${fld('Masa *', `<input type="month" data-k="pajak.masa" data-rr="1" value="${esc(F.pajak.masa)}">`)}${fld('Jumlah setor *', inp('lines.0.harga', F.lines[0].harga, { type: 'number' }))}${fld('Lewat *', sel('rek', rekOpts(c), F.rek))}${fld('KAP-KJS', `<input readonly value="${esc(PAJAK_SETOR[F.pajak.jenis].kap)}">`)}${fld('Kode billing', inp('pajak.billing', F.pajak.billing), 2)}${fld('Otorisasi Direktur', inp('pajak.otor', F.pajak.otor, { ph: '✓ nama · tgl' }), 3)}${fld('NTPN', inp('pajak.ntpn', F.pajak.ntpn), 4)}${fld('No bukti', inp('no', F.no, { ph: 'BPN-…' }))}</div>${due ? `<div class="note ${F.tgl > due.batas ? 'r' : ''}">Batas setor ${fd(due.batas)}${F.tgl > due.batas ? ` · terlambat ${monthsLate(due.batas, F.tgl)} bulan, bunga 9(2a) ≈ ${Rp(R(due.terutang * P.bunga * monthsLate(due.batas, F.tgl)))}` : ' · tepat waktu'}</div>` : ''}`, 'S-1 → Input', 'hl')}</div>`
  + card(`Terutang vs disetor ${Y}`, Object.values(agg).length ? tbl(['Jenis', 'KAP-KJS', '#Terutang', '#Disetor', '#Kurang/(lebih)', 'Masa telat', '#Est. bunga 9(2a)', 'Catatan'], Object.values(agg).map(a => `<tr class="${a.telat ? 'hl' : ''}"><td>${esc(a.k)}</td><td>${a.kap}</td>${tdn(a.t)}${tdn(a.d)}${tdn(a.t - a.d)}<td>${a.telat || '–'}</td>${tdn(a.bunga || '')}<td class="small">${a.ket}</td></tr>`).concat([`<tr class="tot"><td colspan="2">Jumlah</td>${tdn(sum(st, s => s.terutang))}${tdn(sum(st, s => s.disetor))}${tdn(sum(st, s => s.kurang))}<td>${sum(st, s => s.telat)}</td>${tdn(sum(st, s => s.bunga))}<td></td></tr>`])) + `<p class="small muted">Bunga ${(P.bunga * 100).toFixed(2)}% per bulan (KMK tarif bunga, ubah di Kalender & parameter) × bulan telat × pokok.</p>` : '<div class="empty-state">Belum ada data pajak terutang maupun setoran pajak pada tahun ini.</div>', `<button class="tab ${per === 'jenis' ? 'on' : ''}" data-act="tab" data-arg="bayarPer:jenis">Per jenis</button><button class="tab ${per === 'masa' ? 'on' : ''}" data-act="tab" data-arg="bayarPer:masa">Per masa</button>`)
  + howto(['Lihat <b>terutang</b> per jenis dan masa beserta batas setornya; klik baris untuk mengisi form.', 'Buat <b>kode billing</b> di Coretax (KAP-KJS dari aplikasi).', 'Minta <b>otorisasi Direktur</b> (Supervisor cek jumlah dulu).', 'Bayar di bank, catat <b>NTPN</b>.', 'Simpan. Status tepat/terlambat dan bunga Pasal 9(2a) dihitung otomatis.'], ['Form Bayar Pajak (S-1)', 'Bayar Pajak (S-2)', 'Input baris 753–812']);
} });

/* ===== RINGKASAN UJI (P5) ===== */
route('ringkasan', { title: 'Ringkasan uji', render() {
  const c = co(), Y = S.year, ru = ringkasanUji(c, Y), up = ru.up, sp = sptPPN(c, Y);
  const lb = sum(sp, x => x.pk - x.pm), nOk = ru.rows.filter(x => !x.cek).length;
  return ph(`Uji pajak · ${Y}`, 'Format executive summary KKP: menurut SPT, menurut pengujian, potensi koreksi dan sanksi.', btn('↻ Jalankan uji', 'runUji') + btn('Salin kertas kerja', 'copyTable') + btn(`${stp(4)} Paraf & ajukan review`, 'parafUji', null, 'p'))
  + pajakBar(6)
  + `<div class="g4 gap">${kpi('Butir OK', nOk, `dari ${ru.rows.length} butir uji`, '#16a34a', 'check')}${kpi('Butir PERIKSA', ru.periksa, ru.periksa ? 'perlu ditelusuri' : 'semua lolos', ru.periksa ? '#dc2626' : '#16a34a', 'warn')}${kpi('Potensi koreksi & sanksi', Rp(ru.potensi), 'koreksi pajak + sanksi', '#ea580c', 'rp')}${kpi('Peredaran usaha', rps(up.b1), up.b1 === up.b1a.total && up.b1 === up.b1b.total ? '3 cara uji sama' : 'ada selisih antar cara uji', '#2563eb', 'chart')}</div>`
  + card(`${stp(2)} Ringkasan pengujian`, tbl(['No', 'Uraian', '#Menurut SPT/WP', '#Menurut pengujian', '#Potensi koreksi', '#Est. sanksi', 'Status', 'Indeks'], ru.rows.map(x => `<tr class="${x.cek ? 'hl' : ''}"><td>${x.no}</td><td>${x.uraian}</td>${tdn(x.spt == null ? '' : x.spt)}${tdn(x.uji)}${tdn(x.kor || '')}${tdn(x.sanksi || '')}<td>${x.cek ? Bd('PERIKSA', 'bad') : Bd('OK', 'ok')}</td><td>${x.idx}</td></tr>`).concat([`<tr class="tot"><td></td><td>Total potensi koreksi pajak & sanksi</td><td></td><td></td>${tdn(ru.totalKor)}${tdn(ru.sanksi)}<td>${ru.periksa} PERIKSA</td><td></td></tr>`]), 'stack') + '<p class="small muted">Alat bantu uji mandiri, bukan hasil pemeriksaan resmi DJP.</p>', '', 'hl')
  + howto(['<b>Jalankan uji</b> (U-1 sampai U-5).', 'Buka pos yang berstatus PERIKSA: daftar transaksi penyebab ada di KK ekualisasi & telusur selisih.', 'Tulis <b>penjelasan</b> atau perbaiki transaksinya; status jadi Dijelaskan.', '<b>Paraf</b> (dibuat oleh) dan ajukan ke Supervisor; Direktur melihat risiko.'], ['Ringkasan Uji (U-1)', 'Uji Peredaran', 'Uji PPN', 'Uji PPh Potput', 'KK Ekualisasi'], 'Estimasi sanksi = denda telat lapor + bunga 9(2a).');
} });
route('peredaran', { title: 'Uji peredaran', render() {
  const c = co(), Y = S.year, u = ujiPeredaran(c, Y), ok = v => Math.abs(v - u.b1) <= param(c).tol;
  const cmpVals = [['Menurut buku (B-1)', u.b1, '#2563eb'], ['Menurut SPT PPN (B-1a)', u.b1a.total, '#f59e0b'], ['Menurut arus piutang (B-1b)', u.b1b.total, '#7c3aed']];
  const s1 = u.b1 - u.b1a.total, s2 = u.b1 - u.b1b.total;
  return ph('Uji peredaran usaha', 'Tiga cara menghitung peredaran, seperti B-1, B-1a dan B-1b di kertas kerja pemeriksaan. Selisih jadi potensi koreksi PPh Badan.', '')
  + pajakBar(6)
  + `<div class="g21 gap">${card('Perbandingan 3 cara uji', hbar(cmpVals) + `<div class="cmp mt">${cmpVals.map(([t, v]) => `<div><small class="muted">${t}</small><b>${rps(v)}</b>${ok(v) ? Bd('Sesuai', 'ok') : Bd('Selisih ' + fmt(v - u.b1), 'bad')}</div>`).join('')}</div>`)}
  ${card('Selisih', `<div class="rows"><div><span>Buku − SPT PPN</span><b style="color:${Math.abs(s1) > param(c).tol ? 'var(--bad)' : 'var(--ok)'}">${fmt(s1)}</b></div><div><span>Buku − arus piutang</span><b style="color:${Math.abs(s2) > param(c).tol ? 'var(--bad)' : 'var(--ok)'}">${fmt(s2)}</b></div></div><div class="note ${Math.abs(s1) <= param(c).tol && Math.abs(s2) <= param(c).tol ? 'g' : 'w'} mt">${Math.abs(s1) <= param(c).tol && Math.abs(s2) <= param(c).tol ? 'Peredaran buku sejalan dengan SPT PPN dan arus piutang.' : 'Ada selisih di atas toleransi; telusuri pos 1 di KK ekualisasi.'}</div>`)}</div>`
  + `<div class="g2">${card('B-1a Ekualisasi dengan SPT Masa PPN', `<div class="rows"><div><span>Penyerahan menurut SPT Masa PPN</span><b>${fmt(u.b1a.penyerahan)}</b></div><div><span>+ Penjualan tanpa PPN (dibebaskan)</span><b>${fmt(u.b1a.bebas)}</b></div><div><span>+ Potongan harga (DPP faktur sudah neto)</span><b>${fmt(u.b1a.pot)}</b></div><div><span>− Faktur uang muka/retur/difakturkan belum dijual</span><b>${fmt(u.b1a.um)}</b></div><div><span><b>Peredaran menurut ekualisasi</b></span><b>${fmt(u.b1a.total)}</b></div></div>`)}
  ${card('B-1b Pengujian arus piutang', `<div class="rows"><div><span>Pelunasan piutang usaha</span><b>${fmt(u.b1b.pelunasan)}</b></div><div><span>+ Potongan pelunasan</span><b>${fmt(u.b1b.potPel)}</b></div><div><span>+ Piutang usaha akhir tahun</span><b>${fmt(u.b1b.akhir)}</b></div><div><span>− Piutang usaha awal tahun</span><b>${fmt(u.b1b.awal)}</b></div><div><span>+ Penerimaan tunai/transfer langsung</span><b>${fmt(u.b1b.tunai)}</b></div><div><span>− PPN keluaran</span><b>(${fmt(u.b1b.ppn)})</b></div><div><span>+ Potongan penjualan</span><b>${fmt(u.b1b.pot)}</b></div><div><span>+ PPh dipotong pembeli</span><b>${fmt(u.b1b.pph)}</b></div><div><span><b>Peredaran menurut arus piutang</b></span><b>${fmt(u.b1b.total)}</b></div></div>`)}</div>`
  + howto(['Bandingkan tiga angka di atas.', 'Bila salah satu berbeda, buka KK ekualisasi pos 1 untuk transaksi penyebab.', 'Tulis penjelasan per selisih.'], ['Uji Peredaran (U-2)', 'SPT Masa PPN', 'Aging Piutang', 'TB'], 'Menurut SPT = penjualan bruto di LR (SPT Badan). Diskon/potongan diekspor bersama penjualan.');
} });
route('ujippn', { title: 'Uji PPN & PPh potput', render() {
  const c = co(), Y = S.year, tab = S.tab.uji || 'ppn', sp = sptPPN(c, Y), ek = ekualisasi(c, Y), u = ujiPeredaran(c, Y), r = computeYear(c, Y);
  let body = '';
  if (tab === 'ppn') { const dpp = sum(sp, x => x.dpp), uji = r.lr.penjualanBersih, pk = sum(sp, x => x.pk), pm = sum(sp, x => x.pm), uppn = ujiPPN(c, Y);
    body = card('Uji PPN setahun', tbl(['Uraian', '#Menurut SPT', '#Menurut pengujian', '#Koreksi'], [`<tr><td>DPP penyerahan dalam negeri</td>${tdn(dpp)}${tdn(uji)}${tdn(uji - dpp)}</tr>`, `<tr><td class="muted">Dijelaskan: penjualan tanpa PPN (dibebaskan)</td><td></td>${tdn(sum(sp, x => x.bebas))}<td></td></tr>`, `<tr><td>PPN keluaran</td>${tdn(pk)}${tdn(ek[1].buku)}${tdn(ek[1].buku - pk)}</tr>`, `<tr><td>PPN masukan dapat dikreditkan</td>${tdn(pm)}${tdn(ek[3].buku)}${tdn(ek[3].buku - pm)}</tr>`, `<tr class="tot"><td>PPN kurang/(lebih) bayar</td>${tdn(pk - pm)}${tdn(ek[1].buku - ek[3].buku)}${tdn((ek[1].buku - ek[3].buku) - (pk - pm))}</tr>`]) + `<p class="small muted">PM tanpa nomor faktur ${uppn.pmNoNum.length} (${Rp(uppn.pmNoNumTot)}) · PM lewat 3 masa ${uppn.pmLewat3.length} (${Rp(uppn.pmLewat3Tot)}) · estimasi bunga Pasal 13(2) ${Rp(uppn.bunga13)}.</p>`); }
  else { const rows = []; const bdAll = bupotDibuat(c, Y); for (const [i, j] of [[4, 'PPh 21'], [5, 'PPh 23/4(2)/26']]) { const e = ek[i]; const pmasa = j === 'PPh 21' ? sum(bdAll.filter(b => b.jenis === 'PPh 21'), b => b.pph) : sum(bdAll.filter(b => ['PPh 22', 'PPh 23', 'PPh 4(2)', 'PPh 26'].includes(b.jenis)), b => b.pph); const pUji = j === 'PPh 21' ? pmasa : R(pmasa + (e.selisih > param(c).tol ? e.selisih * param(c).tarifUji : 0));
      rows.push(`<tr class="${e.st === 'telusuri' ? 'hl' : ''}"><td>${j} · ${Y}</td>${tdn(e.buku)}${tdn(e.pajak)}${tdn(e.selisih)}${tdn(pmasa)}${tdn(pUji)}${tdn(sum(setoran(c, Y).filter(s => j === 'PPh 21' ? s.jenis === 'PPh 21' : s.jenis !== 'PPh 21' && s.jenis !== 'PPN'), s => s.disetor))}<td>${e.st === 'telusuri' ? Bd(i === 4 ? 'Buat BPMP' : 'Buat bupot', 'bad') : Bd('OK', 'ok')}</td></tr>`); }
    body = card('Uji PPh potong/pungut', tbl(['Jenis', '#Objek di buku', '#Objek bupot (SPT)', '#Selisih objek', '#PPh SPT', '#PPh pengujian', '#Disetor', 'Status'], rows) + (ek[4].st === 'telusuri' ? `<div class="note w">Biaya pegawai ${Rp(ek[4].selisih)} belum ada bukti potong. Bila di bawah PTKP sehingga PPh 0, tetap wajib dibuat bukti potong bulanan (BPMP) dan dilaporkan di SPT Masa PPh 21/26.</div>` : '')); }
  return ph('Uji PPN & PPh potput', 'Penyerahan dan pajak masukan diuji per masa; objek PPh di buku dicocokkan dengan bukti potong.')
  + pajakBar(6)
  + mtabs([['ppn', 'PPN'], ['pph', 'PPh 21 · 23/4(2)/26']], tab, 'uji') + body
  + howto(['PPN: DPP buku (KK ekualisasi) dibanding DPP faktur; PM yang tidak dapat dikreditkan; bunga 13(2) bila kurang setor.', 'PPh: objek di buku (kelompok ekualisasi) dibanding bupot; tarif uji dipakai bila belum ada bupot.', 'Selisih ditelusuri di KK ekualisasi.'], ['Uji PPN (U-3)', 'Uji PPh Potput (U-4)', 'Menu Pajak (tarif uji)']);
} });

/* ===== KK EKUALISASI (P7) & TELUSUR (P8) ===== */
route('ekualisasi', { title: 'KK ekualisasi', render() {
  const c = co(), Y = S.year, ek = ekualisasi(c, Y), P = param(c);
  const grid = `<div class="scroll"><div class="heat"><div class="h" style="text-align:left">Pos ekualisasi</div>${BL.map(b => `<div class="h">${b}</div>`).join('')}<div class="h">Status</div>${ek.map(p => `<div class="n"><b>${p.i}</b> ${esc(p.nama)}</div>${p.cells.map((x, m) => {
    const lbl = x.st === 'ok' ? 'OK' : x.st === 'nihil' ? '–' : rps(x.s);
    return `<button class="c ${x.st}" data-act="telusur" data-arg="${p.i}|${m + 1}" aria-label="Pos ${p.i} ${BL[m]}: ${x.st}, selisih ${fmt(x.s)}" title="${BL[m]} · buku ${fmt(x.b)} · pajak ${fmt(x.p)} · selisih ${fmt(x.s)}">${esc(lbl)}</button>`;
  }).join('')}<div>${stBadge(p.st === 'ok' ? 'OK' : p.st === 'nihil' ? 'Nihil' : p.st === 'telusuri' ? 'Telusuri' : 'Dijelaskan')}</div>`).join('')}</div></div>`;
  const det = ek.filter(p => p.st === 'telusuri' || p.st === 'dijelaskan').map(p => { const ms = p.cells.map((x, m) => ({ ...x, m })).filter(x => x.st === 'telusuri' || x.st === 'dijelaskan');
    return card(`Pos ${p.i} · selisih ${fmt(p.selisih)}`, `<div class="rows"><div><span>Buku</span><b>${fmt(p.buku)}</b></div><div><span>Pajak</span><b>${fmt(p.pajak)}</b></div><div><span><b>Selisih</b></span><b>${fmt(p.selisih)}</b></div></div>` + ms.map(x => x.note ? `<div class="note"><b>${BL[x.m]}:</b> ${esc(x.note.jenis || '')}: ${esc(x.note.catatan || '')}</div>` : `<div class="note w"><b>${BL[x.m]}:</b> Belum dijelaskan (${fmt(x.s)}). ${btn('Telusuri', 'telusur', `${p.i}|${x.m + 1}`, 's')}</div>`).join(''), stBadge(p.st === 'telusuri' ? 'Telusuri' : 'Dijelaskan')); }).join('');
  return ph(`KK ekualisasi · ${Y}`, `Buku dibandingkan dengan dokumen pajak per masa. Kotak merah = selisih di atas toleransi Rp${fmt(P.tol)}.`, `<label class="btn">${stp(1)} Toleransi Rp <input data-param="tol" type="number" value="${P.tol}" style="width:90px;height:28px;border:1px solid var(--line);border-radius:6px;padding:0 6px"></label>`)
  + pajakBar(5)
  + card(`9 pos × 12 masa`, grid + `<div class="leg" style="margin-top:10px"><span><i style="background:#86efac"></i>cocok</span><span><i style="background:#fcd34d"></i>dijelaskan</span><span><i style="background:#f87171"></i>telusuri</span><span><i style="background:var(--soft)"></i>nihil</span></div>`, '', 'hl')
  + `<div class="note i">Klik kotak merah untuk menelusuri sampai transaksi penyebab (P8).</div>`
  + `<div class="g2 mt">${det}</div>`
  + card('Rincian per pos', tbl(['Pos', '#Buku', '#Pajak', '#Selisih', '#Beda waktu', '#Selisih aktual', 'Klasifikasi', 'Status'], ek.map(p => `<tr><td>${p.i} ${esc(p.nama)}</td>${tdn(p.buku)}${tdn(p.pajak)}${tdn(p.selisih)}${tdn(p.timingDiff || 0)}${tdn(p.actualDiff != null ? p.actualDiff : p.selisih)}<td class="small">${esc(p.klasifikasi || '')}</td><td>${stBadge(p.st === 'ok' ? 'OK' : p.st === 'nihil' ? 'Nihil' : p.st === 'telusuri' ? 'Telusuri' : 'Dijelaskan')}</td></tr>`)));
} });
route('telusur', { title: 'Telusur selisih', parent: 'ekualisasi', render() {
  const c = co(), Y = S.year, pos = +S.params.pos || 5, m = +S.params.m || 12, ek = ekualisasi(c, Y), p = ek[pos - 1], x = p.cells[m - 1], key = `${pos}-${Y}-${pad(m)}`;
  const N = S.form && S.formKey === 'tel:' + key ? S.form : (S.form = { ...(c.pajak.kk[key] || { jenis: '', catatan: '', tl: {} }) }, S.formKey = 'tel:' + key, S.form);
  N.tl = N.tl || {};
  const pe = penyebab(c, Y, pos, m);
  const jenisList = ['Beda masa', 'Dibebaskan', 'Bukan objek', 'Di bawah PTKP, bupot belum dibuat', 'Salah catat'];
  const tl = [['bpmp', 'Buat BPMP / bukti potong', 'Faktur & bupot'], ['pembetulan', 'Pembetulan SPT Masa', 'Lapor pajak'], ['koreksi', 'Koreksi transaksi', 'Daftar transaksi'], ['setor', 'Setor kekurangan', 'Bayar pajak']];
  return ph(`Telusur selisih · Pos ${pos} · ${BLN[m - 1]} ${Y}`, `${esc(p.nama)} · buku ${fmt(x.b)} · pajak ${fmt(x.p)} · selisih ${fmt(x.s)}`, btn('← KK ekualisasi', 'go', 'ekualisasi') + btn(`${stp(4)} Simpan · tandai Dijelaskan`, 'telSave', key, 'p'))
  + card(`${stp(1)} Transaksi penyebab`, tbl(['Tanggal', 'Bukti', 'Keterangan', 'Akun', '#Jumlah', 'Dokumen'], pe.map(e => `<tr class="click" data-act="viewTrx" data-arg="${e.t.id}"><td>${fd(e.t.tgl)}</td><td>${esc(e.t.no)}</td><td>${esc(e.ket)}</td><td>${esc(e.akun)} ${esc(acctName(c, e.akun))}</td>${tdn(e.jumlah)}<td>${Bd(e.bukti, /Tidak|Tanpa/.test(e.bukti) ? 'bad' : 'mute')}</td></tr>`)), '', 'hl')
  + `<div class="g2">${card(`${stp(2)} Jenis penjelasan`, `<div class="chips" style="margin-bottom:10px">${jenisList.map(j => `<button type="button" class="chip${N.jenis === j ? ' on' : ''}" data-act="telJenis" data-arg="${esc(j)}">${esc(j)}</button>`).join('')}</div>${fld('Catatan', `<textarea data-k="catatan" rows="4">${esc(N.catatan || '')}</textarea>`)}`)}
  ${card(`${stp(3)} Tindak lanjut`, tl.map(([k, t, mod]) => `<label class="chk"><input type="checkbox" data-k="tl.${k}" ${N.tl[k] ? 'checked' : ''} style="width:18px;height:18px"><span style="flex:1">${t}</span><span class="small muted">${mod}</span></label>`).join(''))}</div>`
  + howto(['Periksa <b>transaksi penyebab</b> (dari jurnal yang tidak punya pasangan faktur/bupot).', 'Pilih <b>jenis penjelasan</b> dan tulis catatan.', 'Centang <b>tindak lanjut</b>; tugas dicatat untuk modul terkait.', '<b>Simpan</b>: status pos menjadi Dijelaskan dan tidak dihitung sebagai temuan.'], ['KK Ekualisasi (U-5)', 'Jurnal', 'Faktur Keluaran/Masukan', 'Bukti Potong']);
} });

/* ===== HEALTH CHECK (P6) ===== */
route('health', { title: 'Tax health check', render() {
  const c = co(), Y = S.year, h = health(c, Y), ob = obligations(c, Y), st = setoran(c, Y), r = computeYear(c, Y);
  const act = []; const ek = ekualisasi(c, Y);
  if (ek[4].st === 'telusuri') act.push(['Buat BPMP gaji ' + BL[11], 5, 'faktur']); if (ek.some(p => p.st === 'telusuri')) act.push(['Jelaskan pos ekualisasi', 4, 'ekualisasi']); if (st.some(s => s.telat)) act.push(['Setor bunga STP ' + st.filter(s => s.telat).map(s => s.jenis).join(', '), 3, 'bayar']); if (ob.some(o => o.lewat)) act.push(['Lapor SPT yang lewat batas', 6, 'lapor']);
  const lapd = ob.filter(o => o.lapor), gm = r.lr.penjualanBersih ? (r.lr.penjualanBersih - (r.lr.v['5020'] || 0)) / r.lr.penjualanBersih : 0;
  return ph(`Kesehatan pajak · ${Y}`, 'Skor dari kepatuhan lapor & setor, hasil ekualisasi, uji dan rasio. Alat bantu, bukan penilaian DJP.', btn(`${stp(1)} ↻ Hitung ulang`, 'recalc', null, 'p'))
  + `<div class="g21 gap">${card(`${stp(2)} Skor per jenis pajak`, h.items.map(x => `<div style="margin:8px 0"><div class="hb"><span><b>${x.j}</b></span><div class="bar"><i style="width:${x.s}%;background:${x.s >= 80 ? 'var(--ok)' : 'var(--org)'}"></i></div><b>${x.s}</b></div><div class="small muted">${esc(x.note)}</div></div>`).join(''), '0–100', 'hl')}
  ${card(`${stp(3)} Skor total`, `<div class="big">${h.total}</div><p class="small muted">${h.total >= 85 ? 'Baik' : h.total >= 70 ? 'Cukup' : 'Perlu perhatian'} · naik bila tindakan di bawah selesai</p>${act.map(a => `<div class="chk"><span class="i" style="background:#ea580c">!</span><span style="flex:1">${a[0]}</span><span class="small muted">+${a[1]}</span><button class="btn s" data-go="${a[2]}">Buka</button></div>`).join('') || '<p>Tidak ada tindakan prioritas.</p>'}`)}</div>`
  + `<div class="cmp gap">${[['Tepat lapor', `${lapd.filter(o => o.tepat).length} dari ${lapd.length}`], ['Tepat setor', `${st.filter(s => s.disetor && !s.telat).length} dari ${st.filter(s => s.disetor).length}`], ['Margin kotor', (gm * 100).toFixed(1) + '%'], ['Benchmark sektor', c.sektor === 'manufaktur' ? '15–25%' : c.sektor === 'jasa' ? '30–50%' : '10–22%']].map(([a, b]) => `<div><small class="muted">${a}</small><b>${b}</b></div>`).join('')}</div>`
  + '<p class="small muted">Skor total adalah rata-rata dari 5 dimensi (PPN, PPh 21/26, PPh 23/4(2), PPh Badan, Ekualisasi). Benchmark KLU tahap awal memakai rentang manual.</p>';
} });

/* ===== POTENSI SP2DK (P9) ===== */
route('sp2dk', { title: 'Potensi SP2DK', render() {
  const c = co(), Y = S.year, s = sp2dk(c, Y);
  const rows = s.L.map(x => `<tr class="${x.on && x.note.status !== 'Dijelaskan' ? 'hl' : ''}"><td>${esc(x.ind)}</td>${typeof x.sel === 'number' ? tdn(x.sel) : td(esc(x.sel), 1)}${tdn(x.pot)}<td>${Bd(x.skor, x.skor === 'Tinggi' ? 'bad' : x.skor === 'Sedang' ? 'warn' : 'ok')}</td><td>${x.on ? `<input data-sp2dk="${x.id}" value="${esc(x.note.catatan || '')}" placeholder="${esc(x.act)}">` : '—'}</td><td class="small">${esc(x.doc)}</td></tr>`);
  return ph(`Potensi SP2DK · ${Y}`, 'Indikasi dari uji pajak, ekualisasi, kepatuhan dan review LK, diurutkan menurut skor risiko. Alat bantu persiapan, bukan prediksi resmi DJP.', btn('Salin daftar dokumen', 'copyTable') + btn(`${stp(5)} Draft jawaban SP2DK`, 'sp2dkDraft', null, 'p'))
  + pajakBar(6)
  + `<div class="g4 gap">${kpi('Skor risiko', `${s.skor} / 100`, `${s.L.filter(x => x.skor === 'Tinggi').length} Tinggi · ${s.L.filter(x => x.skor === 'Sedang').length} Sedang`, '#dc2626', 'warn')}${kpi('Potensi pajak + sanksi', Rp(s.pot), 'denda lapor + bunga setor', '#ea580c', 'rp')}${kpi('Dokumen perlu disiapkan', s.aktif + ' kelompok', 'dari ' + s.L.length + ' indikasi', '#2563eb', 'doc')}${kpi('Sudah dijelaskan', `${s.dijelaskan} dari ${s.aktif}`, 'isi penjelasan di tiap baris', '#16a34a', 'check')}</div>`
  + card('', tbl([`Indikasi`, '#Selisih / jumlah', '#Potensi + sanksi', 'Skor', 'Penjelasan / tindak lanjut', 'Dokumen & sumber'], rows, 'stack') + `<p class="small muted">${esc(s.disclaimer || '')} Skor: Tinggi bila potensi ≥ Rp${fmt(param(c).sp2dkPot)} atau selisih ≥ Rp${fmt(param(c).sp2dkSel)}.</p>`, '', 'hl')
  + `<div id="sp2dkOut">${S.sp2dkText ? card('Draft jawaban SP2DK', `<div class="msg a">${esc(S.sp2dkText)}</div><div class="note w small">Draft wajib ditinjau konsultan sebelum dikirim. Alat bantu persiapan, bukan prediksi resmi DJP.</div>`) : ''}</div>`
  + howto(['Baca <b>indikasi</b> dan sumbernya.', 'Perhatikan <b>skor</b>: Tinggi bila potensi ≥ Rp1 juta atau selisih ≥ Rp50 juta.', 'Isi <b>penjelasan</b>; skor turun otomatis.', 'Kumpulkan <b>dokumen pendukung</b> yang disebut.', 'Bila SP2DK datang, buat <b>draft jawaban</b>; tinjau konsultan sebelum dikirim.'], ['Potensi SP2DK (U-7)', 'Ringkasan Uji', 'KK Ekualisasi', 'Lapor Pajak', 'Bayar Pajak', 'Review LK']);
} });

/* ===== REKONSILIASI FISKAL (P10) ===== */
route('fiskal', { title: 'Rekonsiliasi fiskal', render() {
  const c = co(), Y = S.year, f = fiskal(c, Y);
  const rows = [`<tr><td>Laba (rugi) komersial sebelum pajak</td><td>LR</td><td></td><td></td><td></td><td></td><td></td>${tdn(f.komersial)}<td class="small muted">Dasar komersial</td><td></td></tr>`].concat(f.rows.map((x, i) => `<tr><td>${esc(x.uraian)}</td><td>${x.traceableToGL ? `<a href="#laporan" data-act="bb" data-arg="${esc(x.akun)}">${esc(x.akun)}</a>` : esc(x.akun)}</td><td>${esc(x.kode)}</td><td class="small">${esc(x.treatment || 'Beda Tetap')}</td>${tdn(x.commercialAmount || 0)}${tdn(x.pos || '')}${tdn(x.neg || '')}${tdn(x.fiscalAmount || 0)}<td class="small muted">${esc(x.legalRef || '')}${x.explanation ? ' · ' + esc(x.explanation) : ''}</td><td>${x.auto ? Bd('dari COA', 'info') : `<button class="btn s d" data-act="korDel" data-arg="${i - f.rows.filter(z => z.auto).length}">×</button>`}</td></tr>`)).concat([`<tr class="tot"><td>Laba (rugi) fiskal</td><td></td><td></td><td class="small">Tetap/Waktu</td><td></td>${tdn(f.tp)}${tdn(f.tn)}${tdn(f.fiskal)}<td colspan="2"></td></tr>`]);
  const K = S.kor || (S.kor = { uraian: '', akun: '', kode: 'FPO-05', pos: '', neg: '' });
  const korNet = f.tp - f.tn;
  return ph(`Rekonsiliasi fiskal · ${Y}`, 'Dari laba komersial ke laba fiskal. Setiap koreksi menunjuk akun GL, sifat beda tetap/waktu, dan dasar hukum.', btn(`${stp(4)} Ajukan review`, 'parafFiskal', null, 'p'))
  + `<div class="g3 gap">${kpi('Laba (rugi) komersial', rps(f.komersial), 'sebelum pajak', '#2563eb', 'chart')}${kpi('Koreksi fiskal netto', rps(korNet), `+${rps(f.tp)} / −${rps(f.tn)}`, korNet > 0 ? '#ea580c' : '#16a34a', 'scale')}${kpi('Laba (rugi) fiskal', rps(f.fiskal), f.rows.length + ' pos koreksi', f.fiskal < 0 ? '#dc2626' : '#7c3aed', 'doc')}</div>`
  + card('', tbl(['Uraian', 'Akun', `Kode`, 'Sifat', '#Komersial', '#Positif', '#Negatif', '#Fiskal', 'Dasar hukum & penjelasan', ''], rows), '', 'hl')
  + card('Tambah koreksi manual', `<div class="form">${fld('Uraian', `<input data-kor="uraian" value="${esc(K.uraian)}" placeholder="Jamuan tanpa daftar nominatif">`)}${fld('Akun', `<select data-kor="akun">${opts(akunOpts(c), K.akun)}</select>`)}${fld('Kode koreksi', `<select data-kor="kode">${opts(['FPO-01', 'FPO-02', 'FPO-03', 'FPO-04', 'FPO-05', 'FPO-06', 'FPO-07', 'FPO-08', 'FPO-09', 'FPO-10', 'FPO-11', 'FPO-12', 'FPO-13', 'FNE-01', 'FNE-02', 'FNE-03'], K.kode)}</select>`)}${fld('Positif', `<input type="number" data-kor="pos" value="${esc(K.pos)}">`)}${fld('Negatif', `<input type="number" data-kor="neg" value="${esc(K.neg)}">`)}</div><div class="mt">${btn('+ Tambah koreksi', 'korAdd')}</div>`)
  + `<div class="g2"><div class="note">${stp(3)} Penyusutan fiskal dihitung dari Daftar Aset Tetap (garis lurus, komersial = fiskal sesuai ketentuan fiskal); koreksi FPO-08 terisi otomatis bila berbeda.</div><div class="note w">Jamuan hanya boleh dibiayakan bila ada daftar nominatif. Akun 5321-02 otomatis dikoreksi positif.</div></div>`
  + howto(['Periksa <b>koreksi otomatis</b> dari COA (positif/negatif).', 'Tambah atau ubah <b>kode koreksi</b> (FPO/FNE) bila perlu, dengan catatan.', 'Cek penyusutan fiskal dari daftar aset.', 'Ajukan untuk review Supervisor.'], ['LR Fiskal', 'Neraca Fiskal', 'Penyesuaian', 'Daftar Aset Tetap']);
} });

/* ===== PPh BADAN & SPT (P11) ===== */
route('badan', { title: 'PPh Badan & SPT', render() {
  const c = co(), Y = S.year, pb = pphBadan(c, Y), r = computeYear(c, Y);
  const lamp = [['Induk A–J', 'terisi', 1], [`L1${c.sektor === 'manufaktur' ? 'B' : c.sektor === 'jasa' ? 'D' : 'A'} neraca & LR`, 'dari LK', !r.ner.selisih], ['L2 koreksi fiskal', 'dari P10', 1], ['L3 kredit pajak', pb.kredit ? fmt(pb.kredit) : 'nihil', 1], ['L4 penyusutan fiskal', asetList(c).length + ' aset', asetList(c).length ? 0.5 : 1], ['L7 kompensasi rugi', pb.rugi ? fmt(pb.rugi) : '–', 1], ['L8 fasilitas 31E', pb.fasil ? 'dipakai' : 'tidak terpakai (rugi)', pb.fasil ? 1 : -1], ['L9 pemegang saham & pengurus', c.pemegang ? 'dari Profil' : 'lengkapi di Profil', c.pemegang ? 1 : 0.5]];
  return ph(`PPh Badan & draft SPT Tahunan · ${Y}`, 'Estimasi PPh terutang dan lampiran SPT Tahunan Badan (konsep / kertas kerja).', btn(`${stp(3)} Salin draft SPT`, 'copyBadan') + btn(`${stp(4)} Ajukan ke Direktur`, 'badanAjukan', null, 'p'))
  + `<div class="g2">${card(`${stp(1)} Perhitungan PPh Badan`, `<div class="g2">${fld('Skema', `<select data-co="skema">${opts([['umum', 'Tarif umum (Pasal 17 + 31E)'], ['final', 'PPh final 0,5% (PP 55/2022 / PP 20/2026)']], c.skema)}</select>`)}${fld('Kompensasi rugi tahun lalu', `<input type="number" data-co="kompensasi" value="${esc(c.kompensasi || 0)}">`)}</div><div class="rows mt"><div><span>Laba (rugi) fiskal</span><b>${fmt(pb.fiskal)}</b></div><div><span>Kompensasi rugi tahun lalu</span><b>${fmt(pb.komp)}</b></div><div><span>Penghasilan kena pajak (dibulatkan ribuan)</span><b>${fmt(pb.pkp)}</b></div><div><span>Bagian PKP fasilitas Pasal 31E</span><b>${fmt(pb.fasil)}</b></div><div><span>PPh terutang (${R((pb.tarifUmum || 0.22) * 100)}%, fasilitas 31E)</span><b>${fmt(pb.terutang)}</b></div><div><span>Kredit PPh 22 (${fmt((pb.kreditDetail && pb.kreditDetail.pph22) || 0)}) · PPh 23 (${fmt((pb.kreditDetail && pb.kreditDetail.pph23) || 0)}) · PPh 25 (${fmt((pb.kreditDetail && pb.kreditDetail.pph25) || 0)})</span><b>${fmt(pb.kredit)}</b></div><div><span><b>${esc(pb.statusAkhir || 'PPh 29 kurang/(lebih) bayar')}</b></span><b style="font-size:19px;color:${pb.kb < 0 ? 'var(--ok)' : 'var(--bad)'}">${fmt(pb.kb)}</b></div><div><span>Estimasi angsuran PPh 25 / bulan</span><b>${fmt(pb.angsuranPPh25 || 0)}</b></div></div><div class="note">${pb.rugi ? `Rugi fiskal ${fmt(pb.rugi)} dapat dikompensasikan sampai ${Y + 5}. ` : ''}Pembanding PPh final 0,5% × ${fmt(pb.peredaran)} = ${fmt(pb.finalInfo)}. ${esc((pb.umkmEligibility && pb.umkmEligibility.reason) || '')}</div>`, '', 'hl')}
  ${card(`${stp(2)} Lampiran draft SPT`, lamp.map(([t, v, ok]) => `<div class="chk"><span class="i" style="background:${ok === 1 ? '#16a34a' : ok === -1 ? '#94a3b8' : '#ea580c'}">${ok === 1 ? '✓' : ok === -1 ? '–' : '!'}</span><span style="flex:1">${t}</span><span class="small muted">${esc(v)}</span></div>`).join(''), '', 'hl')}</div>`
  + howto(['Periksa <b>perhitungan PPh</b>: PKP, fasilitas 31E, kredit pajak, PPh 29.', 'Lengkapi <b>lampiran</b> yang masih oranye.', '<b>Salin draft SPT</b> untuk dicocokkan saat mengisi di Coretax.', 'Ajukan: Supervisor review, Direktur setuju lapor; BPE dicatat di Lapor pajak.'], ['PPh Badan', 'form-coretax F Badan Induk', 'L1–L9 (PER-11/2025)']);
} });

/* ===== KERTAS KERJA (P12) ===== */
const KK_LIST = [['L-1/L-2', 'Lapor pajak & rekap SPT PPh', 'lapor'], ['S-1/S-2', 'Bayar pajak', 'bayar'], ['U-1..U-4', 'Ringkasan uji, peredaran, PPN, PPh potput', 'ringkasan'], ['U-5', 'KK ekualisasi + penjelasan', 'ekualisasi'], ['U-7', 'Potensi SP2DK', 'sp2dk'], ['F-1/F-2', 'Rekonsiliasi fiskal & PPh Badan', 'fiskal'], ['F-3', 'Draft SPT Tahunan Badan', 'badan']];
route('kk', { title: 'Kertas kerja', render() {
  const c = co(), P = c.pajak.paraf || {};
  const nFinal = KK_LIST.filter(([i]) => (P[i] || {}).review).length;
  const nWait = KK_LIST.filter(([i]) => !(P[i] || {}).review && (P[i] || {}).dibuat).length;
  const nDraft = KK_LIST.length - nFinal - nWait;
  return ph(`Kertas kerja pajak · ${S.year}`, 'Semua KK berindeks dengan paraf dibuat dan direview, siap dicetak untuk arsip atau pemeriksaan.', btn(`${stp(3)} Salin daftar KK`, 'copyTable', null, 'p'))
  + `<div class="g3 gap">${kpi('Final (direview)', nFinal, 'paraf pembuat & pereview lengkap', '#16a34a', 'check')}${kpi('Menunggu review', nWait, 'sudah diparaf penyusun', '#ea580c', 'clock')}${kpi('Draft', nDraft, 'belum diparaf', '#2563eb', 'list')}</div>`
  + card('', tbl(['Indeks', 'Kertas kerja', `Dibuat oleh`, `Direview oleh`, 'Status', ''], KK_LIST.map(([i, n, r]) => { const p = P[i] || {}; const stt = p.review ? 'Final' : p.dibuat ? 'Menunggu review' : 'Draft';
    return `<tr class="${stt === 'Menunggu review' ? 'hl' : ''}"><td>${i}</td><td><a href="#${r}" data-go="${r}">${n}</a></td><td>${p.dibuat ? esc(p.dibuat) : btn('Paraf', 'paraf', i + '|dibuat', 's')}</td><td>${p.review ? esc(p.review) : p.dibuat ? (role().approve ? btn('Review', 'paraf', i + '|review', 's') : 'belum') : '–'}</td><td>${stBadge(stt)}</td><td>${p.dibuat && (!p.review || role().approve) ? btn('Reset', 'parafReset', i, 's d') : ''}</td></tr>`; })), '', 'hl')
  + '<div class="note small">Paraf terkunci setelah direview; perubahan angka sesudahnya membuat status kembali ke Draft dan tercatat di jejak audit. Pemisahan tugas: pembuat ≠ pereview.</div>'
  + howto(['Pembuat KK klik <b>paraf dibuat oleh</b> setelah selesai.', 'Supervisor klik <b>paraf direview oleh</b> (atau kembalikan dengan catatan).', 'Salin/cetak daftar lengkap dengan indeks, paraf dan penjelasan.'], ['Menu Pajak: L (lapor), S (setor), U (uji), F (fiskal)']);
} });

/* ===== KALENDER & PARAMETER ===== */
route('kalender', { title: 'Kalender & parameter', render() {
  const c = co(), Y = S.year, P = param(c), pos = posisi(c);
  const ev = []; for (const y of [Y, Y + 1]) { for (let m = 1; m <= 12; m++) { ev.push([addMonthDay(y, m, 15), `Setor PPh masa ${BL[m - 1]}`]); ev.push([addMonthDay(y, m, 20), `Lapor PPh masa ${BL[m - 1]}`]); ev.push([addMonthEnd(y, m), `Setor & lapor PPN ${BL[m - 1]}`]); } ev.push([`${y + 1}-04-30`, `SPT Tahunan Badan ${y}`]); }
  const next = ev.filter(e => e[0] >= pos).sort((a, b) => a[0].localeCompare(b[0])).slice(0, 4);
  const prm = [['bunga', 'Tarif bunga Pasal 9(2a) per bulan', 'KMK tarif bunga (bulan berjalan)', 1], ['bunga13', 'Tarif bunga Pasal 13(2) per bulan', 'KMK tarif bunga', 1], ['dendaPPN', 'Denda telat lapor SPT Masa PPN', 'Pasal 7(1) KUP'], ['dendaPPh', 'Denda telat lapor SPT Masa PPh', 'Pasal 7(1) KUP'], ['dendaBadan', 'Denda telat lapor SPT Tahunan Badan', 'Pasal 7(1) KUP'], ['masaAwal', 'Masa awal kewajiban tahun ' + c.tahunMulai, 'mulai PKP / terdaftar'], ['tarifUji', 'Tarif uji PPh 23/4(2)/26', 'bila belum ada bupot', 1], ['tol', 'Toleransi selisih', 'KK Ekualisasi C4'], ['sp2dkPot', 'Ambang skor Tinggi SP2DK (potensi)', 'SP2DK U-7'], ['sp2dkSel', 'Ambang skor Tinggi SP2DK (selisih)', 'SP2DK U-7']];
  return ph('Kalender & parameter pajak', 'Batas waktu (PMK 81/2024) dan parameter sanksi yang dipakai semua pengujian.', '')
  + card('Ritme bulanan kewajiban pajak', `<div class="cal">${[['Tgl 1–10', 'Rekon bank, review LK, cocokkan faktur masukan & cek sebelum lapor'],['≤ Tgl 15', 'Setor PPh 21, PPh 22/23/4(2) Unifikasi, dan PPh 25'],['≤ Tgl 20', 'Lapor SPT Masa PPh Unifikasi & SPT Masa PPh 21/26 · upload e-Faktur'],['≤ Akhir bulan', 'Setor & lapor SPT Masa PPN · ekualisasi masa berjalan']].map(([d, t]) => `<div><b>${d}</b><span>${t}</span></div>`).join('')}</div>`)
  + `<div class="g2 gap">${card('Jatuh tempo berikutnya', `<div class="tl">${next.map(e => { const d = dDiff(pos, e[0]); return `<div><i style="background:${d <= 7 ? 'var(--bad)' : 'var(--org)'}"></i><div><small>${fd(e[0])}</small>${esc(e[1])}</div>${Bd(d === 0 ? 'hari ini' : d + ' hari lagi', d <= 7 ? 'bad' : 'warn')}</div>`; }).join('')}</div>`, `posisi ${fd(pos)}`)}
  ${card('KAP-KJS untuk kode billing', tbl(['Jenis', 'KAP-KJS'], Object.entries(PAJAK_SETOR).map(([k, v]) => `<tr><td>${k}</td><td><b>${v.kap}</b></td></tr>`)) + '<p class="small muted">Cocokkan ulang KAP-KJS dengan menu pembayaran Coretax sebelum membuat kode billing.</p>')}</div>`
  + card('Parameter pengujian', `<div class="f" style="max-width:340px;margin-bottom:10px"><label>Tanggal posisi (dipakai untuk status jatuh tempo & denda)</label><input type="date" data-param="posisi" value="${esc(P.posisi || '')}"></div>` + tbl(['Parameter', 'Nilai', 'Dasar'], prm.map(([k, n, d, pct]) => `<tr><td>${n}</td><td><input type="number" step="any" data-param="${k}" value="${pct ? R(P[k] * 10000) / 100 : P[k]}" data-pct="${pct ? 1 : ''}" style="width:120px">${pct ? ' %' : ''}</td><td class="small muted">${d}</td></tr>`)));
} });

/* ===== ASISTEN PAJAK AI (P13) ===== */
const ATURAN = [
  { id: 1, a: 'UU 7/2021 (HPP) Pasal 7 ayat (1)', b: '01/04/2022', isi: 'Tarif PPN 11% mulai 1 April 2022 dan 12% paling lambat 1 Januari 2025.' },
  { id: 2, a: 'PMK 131/2024 Pasal 2–3', b: '01/01/2025', isi: 'PPN 12% untuk barang mewah dengan DPP harga jual; selain barang mewah PPN dihitung 12% × DPP nilai lain 11/12 harga jual (efektif 11%).' },
  { id: 3, a: 'PMK 81/2024 Ps 94 & 168; UU KUP Ps 3(3); PER-11/PJ/2025 Ps 44(1)', b: '01/01/2025', isi: 'Setor PPh masa tgl 15 (PMK 81/2024 Ps 94(2)); lapor SPT Masa PPh tgl 20 (UU KUP Ps 3(3)(a)); upload e-Faktur tgl 20 (PER-11/PJ/2025 Ps 44(1)); setor & lapor PPN akhir bulan berikutnya (UU PPN Ps 15A); SPT Tahunan Badan 30 April (UU KUP Ps 3(3)(c)).' },
  { id: 4, a: 'UU KUP Pasal 7 ayat (1)', b: 'berlaku', isi: 'Denda tidak/terlambat menyampaikan SPT: Masa PPN Rp500.000; Masa lainnya Rp100.000; Tahunan PPh Badan Rp1.000.000.' },
  { id: 5, a: 'UU KUP Pasal 9 ayat (2a)', b: 'berlaku', isi: 'Pembayaran/penyetoran pajak setelah jatuh tempo dikenai bunga per bulan sesuai tarif bunga KMK, dihitung dari jatuh tempo sampai tanggal bayar, bagian bulan dihitung penuh.' },
  { id: 6, a: 'UU PPh Pasal 31E', b: 'berlaku', isi: 'WP badan dalam negeri dengan peredaran bruto sampai Rp50 miliar mendapat pengurangan tarif 50% atas PKP dari bagian peredaran bruto sampai Rp4,8 miliar.' },
  { id: 7, a: 'PP 55/2022 jo. perubahan (PPh final UMKM)', b: '30/12/2022', isi: 'PPh final 0,5% dari peredaran bruto untuk WP dengan peredaran bruto tidak melebihi Rp4,8 miliar setahun, dengan batas jangka waktu tertentu per bentuk usaha (PT 3 tahun pajak).' },
  { id: 8, a: 'UU PPh Pasal 23', b: 'berlaku', isi: 'PPh 23 2% dari jumlah bruto atas imbalan jasa (termasuk jasa konsultan, manajemen, teknik) dan sewa harta selain tanah/bangunan; 15% atas dividen, bunga, royalti.' },
  { id: 9, a: 'PER-2/PJ/2024 (bukti potong PPh 21/26)', b: '01/01/2024', isi: 'Pemotong PPh 21 wajib membuat bukti potong bulanan (BPMP) untuk pegawai tetap termasuk yang penghasilannya di bawah PTKP sehingga PPh 21 nihil, dan melaporkannya dalam SPT Masa PPh 21/26.' },
  { id: 10, a: 'UU PPh Pasal 6 ayat (1) & Pasal 9 ayat (1)', b: 'berlaku', isi: 'Biaya jamuan/entertainment dapat dikurangkan bila didukung daftar nominatif; sanksi/denda pajak tidak dapat dikurangkan dari penghasilan bruto (koreksi fiskal positif).' },
  { id: 11, a: 'PMK 111/2025 Pasal 6 ayat (1)', b: '01/01/2026', isi: 'Tanggapan SP2DK bagi WP terdaftar disampaikan paling lama 14 hari sejak SP2DK diterbitkan di Coretax, dikirim, atau diserahkan (yang lebih dahulu). WP dapat memperpanjang paling lama 7 hari dengan pemberitahuan tertulis yang diterima KPP penerbit sebelum 14 hari itu berakhir.' }
];
route('asisten', { title: 'Asisten pajak AI', render() {
  const c = co(), chat = S.chat || (S.chat = []);
  const aiMod = typeof AIMod !== 'undefined' && AIMod ? AIMod : null;
  const aiCfg = aiMod ? aiMod.loadConfig() : { provider: 'gemini' };
  const aiSrc = aiMod ? aiMod.getActiveSource() : 'none';
  const ok = S.aiReady;
  const stText = ok
    ? (aiSrc === 'server' ? 'Engine AI aktif (server .env: Gemini / OpenRouter).' : aiSrc === 'browser' ? 'Engine AI aktif (API Key browser).' : 'Asisten AI siap digunakan.')
    : 'AI belum dikonfigurasi — klik Pengaturan AI atau jalankan server lokal (.env).';
  const provCtl = aiMod
    ? `<select class="pill" data-act-change="aiProvider" aria-label="Provider AI">${opts([['gemini', 'Google Gemini'], ['openrouter', 'OpenRouter AI']], aiCfg.provider)}</select>${btn('Pengaturan AI', 'aiConfigModal', null, 's')}`
    : '';
  return ph('Asisten pajak AI', 'Tanya jawab dengan dasar hukum dari kumpulan aturan Abang, dengan tanggal berlaku.', btn('Pertanyaan baru', 'chatNew') + provCtl)
  + `<div class="g2" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)">${card('Percakapan', `<div class="chat">${chat.map(m => {
    if (m.r === 'u') return `<div class="msg u"><b>Pengguna:</b> ${esc(m.t)}</div>`;
    const isReview = (m.verification && m.verification.needsReview) || /\bNEEDS_REVIEW\b/i.test(m.t || '');
    const verBadge = m.verification ? ` ${Bd(isReview ? 'NEEDS_REVIEW' : 'Ref terverifikasi', isReview ? 'warn' : 'ok')}` : '';
    return `<div class="msg a"><b>Asisten${m.provider ? ` (${esc(m.provider)})` : ''}:</b>${verBadge} ${esc(m.t)}</div>`;
  }).join('') || '<p class="muted">Contoh: "Nota jual 15 Juni 2024 baru saya input sekarang. PPN-nya 11% atau 12%? Kode fakturnya apa?"</p>'}</div>
  <div class="f mt"><label>${stp(1)} Pertanyaan</label><textarea id="askQ" rows="3" placeholder="Ketik pertanyaan pajak…">${esc(S.askDraft || '')}</textarea></div><div class="row mt">${btn('Tanya', 'ask', null, 'p')}<span class="small muted">${esc(stText)}</span></div>`, `konteks: ${esc(c.nama)} · ${S.year}`)}
  ${card(`${stp(3)} Kumpulan aturan Abang`, tbl(['#', 'Aturan', 'Berlaku'], ATURAN.map(a => `<tr><td>${a.id}</td><td>${esc(a.a)}<div class="small muted">${esc(a.isi)}</div></td><td>${a.b}</td></tr>`)))}</div>`
  + `<div class="note w">${stp(4)} Jawaban asisten membedakan informasi resmi, interpretasi, dan ketidakpastian (<code>NEEDS_REVIEW</code>), bukan nasihat resmi dan tidak menggantikan tax engine maupun mengubah data transaksi/pajak. Pertanyaan dan konteks dasar perusahaan (tanpa NPWP atau rincian transaksi) dikirim ke provider AI eksternal saat tombol <b>Tanya</b> ditekan.</div>`;
} });

/* ===== PENGATURAN ===== */
const setMtabs = cur => mtabs([['profil', 'Profil perusahaan'], ['pengguna', 'Pengguna & peran'], ['data', 'Data & cadangan']], cur);
route('profil', { title: 'Profil perusahaan', render() {
  const c = co();
  const f = (label, k, type, o) => fld(label, type === 'select' ? `<select data-co="${k}">${opts(o, c[k])}</select>` : `<input data-co="${k}" type="${type || 'text'}" value="${esc(c[k] ?? '')}">`);
  return ph('Profil perusahaan', 'Data per perusahaan terpisah, sehingga nanti aplikasi bisa dipakai untuk beberapa klien.', btn('+ Perusahaan baru', 'newCo', null, 'p'))
  + setMtabs('profil')
  + card('Identitas', `<div class="g3">${f('Nama wajib pajak', 'nama')}${f('NPWP (16 digit)', 'npwp')}${f('Bentuk usaha', 'bentuk', 'select', ['PT', 'CV', 'Firma', 'Koperasi', 'PT Perorangan', 'OP', 'BUMDes', 'BUMDesma'])}
  ${fld('Sektor usaha (Lampiran 1 Coretax)', `<select data-co="sektor">${opts([['dagang', 'Dagang/Umum (L1-A)'], ['manufaktur', 'Manufaktur (L1-B)'], ['jasa', 'Jasa (L1-D)']], c.sektor)}</select>`)}${f('Tahun mulai pembukuan', 'tahunMulai', 'number')}${f('Tanggal terdaftar NPWP (untuk transisi PP 20/2026)', 'tglTerdaftar', 'date')}${fld('Status PKP', `<select data-co="pkp">${opts([['true', 'Ya, PKP'], ['false', 'Bukan PKP']], String(c.pkp !== false))}</select>`)}
  ${f('Metode persediaan', 'metode', 'select', ['Periodik'])}${f('Pemegang saham & pengurus (L9)', 'pemegang')}${f('Kompensasi rugi tahun lalu', 'kompensasi', 'number')}</div><div class="note w small">Mengganti sektor memakai COA dan susunan laporan sektor baru (L1-A/B/D). Kategori transaksi yang tidak ada di sektor baru memakai akun bawaan per jenis.</div>`)
  + card('Kas & rekening (maks. 10)', `<div class="g3">${Object.keys(coaOf(c).m).filter(k => k.startsWith('1101-')).map(k => fld(k, `<input data-rek="${k}" value="${esc((c.rekening || {})[k] || '')}" placeholder="(belum dipakai)">`)).join('')}</div>`)
  + `<div class="g2 gap">${card('Tarif PPN per tanggal', tbl(['Berlaku', '#Tarif', '#DPP', '#Harga termasuk PPN'], [['s.d. 31 Mar 2022', '10%', '100%', '÷ 1,10'], ['1 Apr 2022 – 31 Des 2024', '11%', '100%', '÷ 1,11'], ['mulai 1 Jan 2025 (umum)', '12%', '11/12', '÷ 1,11'], ['mulai 1 Jan 2025 (mewah)', '12%', '100%', '÷ 1,12']].map(r => `<tr><td>${r[0]}</td>${r.slice(1).map(x => `<td class="n">${x}</td>`).join('')}</tr>`)), 'otomatis dari tanggal transaksi')}${card('Nomor voucher otomatis', tbl(['Prefiks', 'Dipakai untuk', 'Contoh'], [['PJ', 'Penjualan', 'PJ 001/05/12/' + S.year], ['PB', 'Pembelian', 'PB 001/02/12/' + S.year], ['BY', 'Biaya', 'BY 003/15/11/' + S.year], ['KM / KK', 'Kas masuk / keluar', 'KM 004/10/12/' + S.year], ['JU / JP', 'Jurnal umum / penyesuaian', 'JP 001/31/12/' + S.year]].map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td class="small muted">${r[2]}</td></tr>`)), 'urut per bulan')}</div>`
  + card('Perusahaan di aplikasi ini', tbl(['Nama', 'Sektor', 'Transaksi', ''], S.companies.map(x => `<tr><td>${esc(x.nama)}</td><td>${sektorLabel(x)}</td><td>${x.trx.length}</td><td>${x.id === c.id ? Bd('aktif', 'ok') : btn('Buka', 'switchCo', x.id, 's')} ${S.companies.length > 1 ? btn('Hapus', 'delCo', x.id, 's d') : ''}</td></tr>`)));
} });
route('master', { title: 'Master data', render() {
  const c = co(), tab = S.tab.mst || 'barang';
  let body = '';
  if (tab === 'barang') body = card('Master barang/jasa', tbl(['Nama', 'A/B', 'Kode Coretax', 'Satuan', ...(c.sektor === 'manufaktur' ? ['Jenis persediaan', 'Biaya std'] : []), 'Stok awal', 'Nilai awal', ''], (c.barang || []).map((b, i) => `<tr><td><input data-mb="${i}|nama" value="${esc(b.nama)}"></td><td><select data-mb="${i}|tipe">${opts([['A', 'Barang'], ['B', 'Jasa']], b.tipe)}</select></td><td><input data-mb="${i}|kode" value="${esc(b.kode || '')}" style="width:90px"></td><td><input data-mb="${i}|satuan" value="${esc(b.satuan || '')}" style="width:90px"></td>${c.sektor === 'manufaktur' ? `<td><select data-mb="${i}|kelas">${opts([['bahan', 'Bahan baku'], ['penolong', 'Bahan penolong'], ['jadi', 'Barang jadi']], b.kelas)}</select></td><td><input type="number" data-mb="${i}|std" value="${esc(b.std || '')}" style="width:90px"></td>` : ''}<td><input type="number" data-mb="${i}|stokAwal" value="${esc(b.stokAwal || '')}" style="width:90px"></td><td><input type="number" data-mb="${i}|nilaiAwal" value="${esc(b.nilaiAwal || '')}"></td><td><button class="btn s d" data-act="mbDel" data-arg="${i}">×</button></td></tr>`)) + `<div class="row mt">${btn('+ Barang', 'mbAdd')}<span class="small muted">Total nilai stok awal harus sama dengan saldo awal persediaan.</span></div>`);
  if (tab === 'lawan') body = card('Master lawan transaksi', tbl(['Nama', 'Peran', 'Jenis ID', 'NPWP/NIK', 'PKP', 'Pemungut PPN', 'Termin (hari)', ''], (c.lawan || []).map((l, i) => `<tr><td><input data-ml="${i}|nama" value="${esc(l.nama)}"></td><td><select data-ml="${i}|peran">${opts(['Pelanggan', 'Pemasok', 'Pelanggan & Pemasok', 'Lainnya'], l.peran)}</select></td><td><select data-ml="${i}|jenisId">${opts(['TIN', 'NIK', 'Other ID'], l.jenisId)}</select></td><td><input data-ml="${i}|id" value="${esc(l.id || '')}"></td><td><select data-ml="${i}|pkp">${opts(['Ya', 'Tidak'], l.pkp)}</select></td><td><select data-ml="${i}|pemungut">${opts(['Bukan Pemungut', 'Instansi Pemerintah', 'Pemungut Lain (BUMN, dll.)'], l.pemungut)}</select></td><td><input type="number" data-ml="${i}|termin" value="${esc(l.termin ?? '')}" style="width:80px"></td><td><button class="btn s d" data-act="mlDel" data-arg="${i}">×</button></td></tr>`)) + `<div class="mt">${btn('+ Lawan transaksi', 'mlAdd')}</div>`);
  if (tab === 'coa') { const q = (S.coaQ || '').toLowerCase(); body = card(`COA ${sektorLabel(c)} · ${Object.keys(coaOf(c).m).length} sub akun`, `<div class="f" style="max-width:320px"><input id="coaQ" value="${esc(S.coaQ || '')}" placeholder="Cari kode atau nama akun"></div><div class="mt">${tbl(['Sub akun', 'Nama', 'Akun Coretax', 'Kelompok', 'Normal', 'Koreksi fiskal', 'Ekualisasi'], Object.values(coaOf(c).m).filter(a => !q || (a.code + a.nama + a.namaAkun).toLowerCase().includes(q)).map(a => `<tr><td>${a.code}</td><td>${esc(a.nama)}</td><td>${a.akun} ${esc(a.namaAkun)}</td><td>${esc(a.kel)}</td><td>${a.n}</td><td>${esc(a.kor)}</td><td class="small muted">${esc(a.eku)}</td></tr>`))}</div>`); }
  if (tab === 'aturan') body = card('Aturan jurnal otomatis (per jenis transaksi)', tbl(['Jenis', 'Arah', 'Akun pokok', 'Akun sisa', 'Akun PPN', 'Akun PPh', 'Akun diskon'], Object.entries(SECTORS[c.sektor].rules).map(([j, r]) => `<tr><td>${j}</td><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td></tr>`)) + '<p class="small muted">Sisi kas: debit bila Masuk, kredit bila Keluar. Kategori pada formulir mengganti akun pokok (sheet Aturan Jurnal tabel B).</p>');
  return ph('Master data & COA', 'Barang, lawan transaksi, bagan akun dan aturan jurnal sektor ' + sektorLabel(c) + '.', '')
  + mtabs([['barang', 'Barang/jasa'], ['lawan', 'Lawan transaksi'], ['coa', 'COA'], ['aturan', 'Aturan jurnal']], tab, 'mst') + body;
} });
route('saldo', { title: 'Saldo awal', render() {
  const c = co(), sa = c.saldoAwal || {}, d = sum(Object.values(sa).filter(v => v > 0)), k = -sum(Object.values(sa).filter(v => v < 0));
  const inv = sum((c.barang || []).filter(b => b.tipe !== 'B'), b => +b.nilaiAwal || 0), invSA = sum(Object.keys(sa).filter(a => /^140[1-4]/.test(a)), a => sa[a]);
  const control = c.saldoAwalControl || { status: 'draft' };
  const permissions = new Set((S.coreUser && S.coreUser.permissions) || []);
  const locked = S.coreRequired && control.status === 'locked';
  const disabled = S.coreRequired && (locked || !permissions.has('opening-balance:update')) ? 'disabled' : '';
  const actions = [
    control.status === 'draft' && permissions.has('opening-balance:approve') ? btn('Setujui saldo awal', 'approveOpeningBalance', null, 'p') : '',
    control.status === 'approved' && permissions.has('opening-balance:lock') ? btn('Kunci saldo awal', 'lockOpeningBalance', null, 'p') : '',
    control.status === 'locked' && permissions.has('opening-balance:reopen') ? btn('Buka kembali saldo awal', 'reopenOpeningBalance') : ''
  ].join('');
  return ph(`Saldo awal per 31/12/${+c.tahunMulai - 1}`, 'Neraca penutup tahun lalu. Tahun berikutnya saldo awal terbawa otomatis dari tahun sebelumnya.', '')
  + card('Kontrol saldo awal', `<div class="rows"><div><span>Status</span><b>${esc(control.status || 'draft')}</b></div>${control.approvedAt ? `<div><span>Disetujui pada</span><b>${esc(control.approvedAt)} · ${esc(control.approvedBy || '')}</b></div>` : ''}${control.lockedAt ? `<div><span>Terakhir dikunci</span><b>${esc(control.lockedAt)} · ${esc(control.lockedBy || '')}</b></div>` : ''}</div>${actions ? `<div class="acts mt">${actions}</div>` : ''}${locked ? '<p class="small muted">Saldo awal terkunci; ubah hanya setelah dibuka kembali dengan alasan.</p>' : ''}`)
  + `<div class="cmp gap"><div><small class="muted">Total debit</small><b>${fmt(d)}</b></div><div><small class="muted">Total kredit</small><b>${fmt(k)}</b></div><div><small class="muted">Selisih</small><b style="color:${R(d - k) ? 'var(--bad)' : 'var(--ok)'}">${fmt(d - k)}</b></div><div><small class="muted">Stok awal master vs persediaan</small><b>${fmt(inv - invSA)}</b></div></div>`
  + card('Neraca saldo awal', tbl(['Akun', 'Nama', 'Debit', 'Kredit'], Object.values(coaOf(c).m).filter(a => a.pos === 'Neraca').map(a => `<tr><td>${a.code}</td><td>${esc(a.nama)}</td><td><input type="number" data-sa="${a.code}|d" value="${sa[a.code] > 0 ? sa[a.code] : ''}" ${disabled}></td><td><input type="number" data-sa="${a.code}|k" value="${sa[a.code] < 0 ? -sa[a.code] : ''}" ${disabled}></td></tr>`)));
} });
route('pengguna', { title: 'Pengguna & peran', render() {
  const hak = [['Input transaksi & ajukan', 1, 1, 0], ['Setujui transaksi & posting', 0, 1, 0], ['Jurnal manual & penyesuaian', 0, 1, 1], ['Kunci / buka periode', 0, 1, 0], ['Lapor & bayar pajak', 1, 1, 0], ['Uji pajak & kertas kerja', 0, 1, 1], ['Paraf review', 0, 1, 0]];
  return ph('Pengguna & peran', 'Ganti peran di kanan atas untuk mencoba alur persetujuan. Pada versi ini semua data tetap milik Abang.', '')
  + setMtabs('pengguna')
  + card('Peran', tbl(['Nama', 'Jabatan', 'Peran'], Object.entries(ROLES).map(([k, r]) => `<tr><td>${r.nama}</td><td>${r.jab}</td><td>${S.role === k ? Bd('sedang dipakai', 'ok') : btn('Pakai peran ini', 'setRole', k, 's')}</td></tr>`)))
  + card('Hak akses', tbl(['Akses', 'Staff Finance', 'Manager (Supervisor)', 'Konsultan'], hak.map(h => `<tr><td>${h[0]}</td>${[1, 2, 3].map(i => `<td>${h[i] ? '✓' : '–'}</td>`).join('')}</tr>`)));
} });
route('audit', { title: 'Jejak audit', render() {
  const c = co(), Y = S.year;
  const months = BL.map((b, i) => { const lk = !!(c.closed || {})[`${Y}-${pad(i + 1)}`]; return `<div class="${lk ? 'ok' : ''}" title="${lk ? 'Periode terkunci' : 'Terbuka'}">${lk ? '🔒 ' : ''}${b}</div>`; }).join('');
  return ph('Jejak audit & kunci periode', 'Setiap perubahan tercatat dengan waktu dan pengguna.', '')
  + mtabs([['tutup', 'Checklist & kunci bulan'], ['audit', 'Jejak audit']], 'audit')
  + card(`Status kunci periode ${Y}`, `<div class="months">${months}</div>`)
  + card('Riwayat aktivitas', tbl(['Waktu', 'Pengguna', 'Aktivitas'], (c.audit || []).map(a => `<tr><td>${esc(a.at.replace('T', ' '))}</td><td>${esc(a.by)}</td><td>${esc(a.act)}</td></tr>`), 'stack', 'Belum ada aktivitas tercatat.'));
} });
route('data', { title: 'Data & cadangan', render() {
  return ph('Data & cadangan', S.store === 'akun' ? 'Data tersimpan di akun Claude Abang (pribadi, tidak terlihat orang lain) dan cadangan di browser ini.' : 'Data tersimpan di browser ini. Simpan cadangan secara berkala.', '')
  + setMtabs('data')
  + `<div class="g2">${card('Cadangan (JSON)', `<p class="small muted">Salin teks ini dan simpan di tempat aman. Bisa ditempel kembali di kanan.</p>${btn('Salin cadangan semua perusahaan', 'backup', null, 'p')}`)}${card('Pulihkan dari cadangan', `<textarea id="restoreTxt" rows="5" style="width:100%;border:1px solid var(--line);border-radius:8px;padding:8px" placeholder="Tempel JSON cadangan di sini"></textarea><div class="row mt">${btn('Pulihkan', 'restore', null, 'p')}</div>`)}</div>`;
} });
