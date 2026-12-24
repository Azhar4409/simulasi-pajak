/* Menu Akuntansi lanjutan: A5 kotak verifikasi, A6 bank, A7 jurnal, A8 upload GL, A9 stok opname, A10 tutup buku, daftar, laporan, persetujuan. */
'use strict';
/* ===== A5 SCAN NOTA ===== */
route('scan', { title: 'Scan nota', render() {
  const c = co();
  const defKat = (catsOf(c, 'Biaya').find(x => x.kat === 'Perbaikan & Pemeliharaan') || catsOf(c, 'Biaya')[0] || { kat: '' }).kat;
  const F = form('scan', () => ({ jenis: 'Biaya', tgl: defDate(), no: '', lawan: '', ppn: 'NONE', lines: [{ kat: defKat, qty: 1, harga: 0 }], rek: '1101-01', statusBayar: 'Lunas', bayar: 0, memo: '', _yakin: 0 }));
  const known = (c.lawan || []).some(l => l.nama === F.lawan);
  const kel = [['Biaya', 'Pengeluaran / biaya'], ['Pembelian Barang', 'Pembelian barang'], ['Penjualan', 'Penjualan'], ['Pendapatan Lain', 'Penerimaan lain']];
  const aiMod = typeof AIMod !== 'undefined' && AIMod ? AIMod : null;
  const aiCfg = aiMod ? aiMod.loadConfig() : { provider: 'gemini' };
  const aiSrc = aiMod ? aiMod.getActiveSource() : 'none';
  const aiAvailable = !!S.aiReady;
  const ai = aiAvailable
    ? (aiSrc === 'server'
      ? '<span class="small muted">AI SmartProcure aktif (server .env: Gemini / OpenRouter). Periksa hasil baca &amp; audit forensik sebelum diajukan.</span>'
      : aiSrc === 'browser'
        ? '<span class="small muted">AI SmartProcure aktif (API Key browser). Periksa hasil baca &amp; audit forensik sebelum diajukan.</span>'
        : '<span class="small muted">OCR/AI tersedia; periksa dan koreksi hasil baca sebelum diajukan.</span>')
    : '<span class="small muted">OCR/AI belum aktif — klik <b>Pengaturan AI</b> untuk mengisi API Key Gemini/OpenRouter atau jalankan server lokal (.env), atau unggah foto untuk koreksi manual.</span>';
  const scans = (c.scans || []).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  const scanRows = scans.map(sc => {
    const t = c.trx.find(x => x.id === sc.trxId);
    const stBadge = !t ? Bd('Dihapus', 'bad') : t.status === 'disetujui' ? Bd('Disetujui', 'ok') : t.status === 'diajukan' ? Bd('Pengajuan', 'warn') : Bd('Draft', 'mute');
    const acts = t ? `${btn('Detail', 'viewTrx', t.id, 's')}${t.status === 'draft' ? ' ' + btn('Koreksi', 'scanEdit', sc.id, 's') : ''}` : '—';
    return `<tr><td class="small">${esc((sc.at || '').replace('T', ' '))}</td><td class="small">${esc(sc.fileName || 'nota')}</td><td>${esc(sc.no)}</td><td>${esc(sc.lawan)}</td>${tdn(sc.total)}<td>${stBadge}</td><td>${acts}</td></tr>`;
  });
  const provBadge = F._provider ? ` ${Bd((F._provider === 'openrouter' ? 'OpenRouter' : 'Gemini') + (F._isFallback ? ' (fallback)' : ''), 'info')}` : '';
  const rightBadge = (F._yakin ? Bd('yakin ' + F._yakin + '%', 'ok') : Bd(S.scanImg ? 'Preview foto' : 'Belum ada dokumen', 'mute')) + provBadge;
  let auditHtml = '';
  if (F._dupHash) {
    auditHtml += `<div class="note w small"><b>Peringatan Duplikat (Hash SHA-256):</b> File foto nota ini identik dengan dokumen yang pernah di-scan sebelumnya.</div>`;
  }
  if (F._aiAudit) {
    const au = F._aiAudit;
    const isClean = !au.anomaly || au.anomaly === 'Tidak ditemukan anomali.';
    const fin = au.financial || {};
    const finParts = [];
    if (fin.subtotal) finParts.push(`Subtotal: ${Rp(fin.subtotal)}`);
    if (fin.discount) finParts.push(`Diskon: ${Rp(fin.discount)}`);
    if (fin.dpp_ppn) finParts.push(`DPP PPN: ${Rp(fin.dpp_ppn)}`);
    if (fin.ppn) finParts.push(`PPN: ${Rp(fin.ppn)}`);
    if (fin.total_amount) finParts.push(`Total: ${Rp(fin.total_amount)}`);
    if (au.itemCount) finParts.push(`${au.itemCount} item`);
    if (au.npwp) finParts.push(`NPWP: ${esc(au.npwp)}`);
    auditHtml += `<div class="note ${isClean ? '' : 'w'} small"><b>Audit Forensik AI (${esc(au.confidence || 'MEDIUM')}):</b> ${esc(au.anomaly || 'Tidak ditemukan anomali.')}${finParts.length ? `<div class="muted" style="margin-top:4px">${finParts.join(' · ')}</div>` : ''}<div class="muted" style="margin-top:4px">Hasil AI hanya ekstraksi &amp; rekomendasi, bukan posting jurnal otomatis atau penetapan kewajiban pajak final.</div></div>`;
  }
  const providerSel = aiMod
    ? `<div class="row mt" style="justify-content:center;gap:6px"><select class="pill" data-act-change="aiProvider" aria-label="Provider AI">${opts([['gemini', 'Google Gemini'], ['openrouter', 'OpenRouter AI']], aiCfg.provider)}</select>${btn('Pengaturan AI', 'aiConfigModal', null, 's')}</div>`
    : '';
  return ph('Scan nota', 'Unggah foto nota, koreksi hasil baca secara manual, lalu simpan sebagai Draft atau Ajukan ke Kotak Verifikasi.', btn('← Tambah data', 'go', 'tambah') + btn('Reset', 'scanReset') + btn('Simpan draft', 'scanSave', 'draft') + btn('Ajukan persetujuan', 'scanSave', 'diajukan', 'p'))
  + caraBar('scan')
  + (F._scanId ? `<div class="note small">Sedang mengoreksi hasil scan tersimpan untuk nota <b>${esc(F.no)}</b> (menyimpan akan memperbarui draft yang sama tanpa duplikasi).</div>` : '')
  + `<div class="grid g2">${card('Dokumen asli · foto nota', `<div class="drop">${S.scanImg ? `<img src="${S.scanImg}" alt="Foto nota" style="max-width:100%;max-height:260px;border-radius:8px">` : `${ico('scan', 28)}<p><b>Unggah foto nota</b></p><p class="small muted">Belum ada foto nota yang diunggah. Format didukung: JPEG, PNG, WebP (maks. 4 MB).</p>`}${S.scanName ? `<div class="small muted mt">File: ${esc(S.scanName)}</div>` : ''}<div class="row mt" style="justify-content:center"><label class="btn">Unggah foto nota<input type="file" accept="image/jpeg,image/png,image/webp" id="scanFile" hidden></label><button class="btn p" data-act="scanAI" ${aiAvailable && !S.aiBusy ? '' : 'disabled title="OCR/AI belum tersedia"'}>${S.aiBusy ? 'Membaca nota…' : 'Baca dengan AI' + (aiAvailable ? '' : ' (belum tersedia)')}</button></div>${providerSel}</div><p class="small muted mt">${ai} Privasi: Foto nota tidak diunggah otomatis dan hanya dikirim ke provider AI eksternal (Google Gemini / OpenRouter) saat Anda menekan <b>Baca dengan AI</b>.</p>`)}
  ${card(`${stp(2)} Hasil baca & koreksi manual`, `<div class="form">${fld('Tanggal *', inp('tgl', F.tgl, { type: 'date' }))}${fld('No nota *', inp('no', F.no))}${fld('Penjual / pembeli *', inp('lawan', F.lawan))}
  ${fld('Kelompok', sel('jenis', kel, F.jenis, { rr: 1 }), 3)}${fld('Kategori', sel('lines.0.kat', catsOf(c, F.jenis).map(x => [x.kat, x.kat]), F.lines[0].kat), 3)}${fld('Total *', inp('lines.0.harga', F.lines[0].harga, { type: 'number' }))}
  ${fld('Dibayar', sel('rek', [...rekOpts(c), ['', 'Belum dibayar']], F.rek), 4)}${fld('Keterangan', inp('memo', F.memo))}</div>${!known && F.lawan ? `<div class="note w">Penjual belum ada di master. Disimpan sebagai lawan transaksi baru saat disimpan.</div>` : ''}${auditHtml}<div class="note small">Hasil scan selalu disimpan sebagai Draft atau Pengajuan (tidak langsung diposting ke buku besar sebelum disetujui).</div>`, rightBadge, 'hl')}</div>`
  + card('Riwayat hasil scan', tbl(['Waktu scan', 'Dokumen', 'No nota', 'Lawan', '#Total', 'Status transaksi', 'Aksi'], scanRows, 'stack', 'Belum ada riwayat hasil scan nota.'))
  + howto(['Foto/unggah nota lalu pilih kelompok (penjualan, pembelian, biaya, lainnya).', 'Cocokkan dan koreksi hasil baca di kolom kanan.', 'Klik <b>Simpan draft</b> bila masih perlu dicek, atau <b>Ajukan persetujuan</b> untuk masuk ke Kotak Verifikasi.', 'Dokumen asli tetap terhubung dengan transaksi dan dapat dilihat pada detail transaksi.'], ['Input', 'Scan nota']);
} });

/* ===== KOTAK VERIFIKASI ===== */
route('verifikasi', { title: 'Kotak verifikasi', render() {
  const c = co(), tab = S.tab.ver === 'pengajuan' ? 'pengajuan' : 'draft';
  const drafts = c.trx.filter(t => t.status === 'draft');
  const pengajuan = c.trx.filter(t => t.status === 'diajukan');
  const list = tab === 'draft' ? drafts : pengajuan;
  const sel = list.find(t => t.id === S.vsel) || list[0];
  const actBtn = tab === 'pengajuan' && pengajuan.length && role().approve ? btn('Setujui semua', 'approveAll', null, 'p') : '';
  const vm = voucherMap(c);
  const rows = list.slice().sort((a, b) => b.tgl.localeCompare(a.tgl)).map(t => {
    const { tot } = calcTrx(c, t);
    const total = t.jurnal ? sum(t.jurnal, l => +l.d || 0) : t.jenis === 'Pindah Dana' ? +t.bayar : tot.total;
    return `<tr class="click${sel && sel.id === t.id ? ' tr-sel' : ''}" data-act="vsel" data-arg="${t.id}"><td>${fd(t.tgl)}</td><td>${Bd(t.jenis, 'info')}</td><td><b>${esc(t.lawan || t.memo || '–')}</b><div class="small muted">${esc(t.no || vm[t.id] || '')}</div></td>${t.jenis === 'Produksi' ? '<td></td>' : tdn(total)}<td>${Bd(t.status, t.status === 'diajukan' ? 'warn' : 'mute')}</td></tr>`;
  });
  let det = '';
  if (sel) {
    const J = journalOf(c, sel), lk = lockedMonth(c, sel.tgl), can = role().approve;
    det = card(`${esc(sel.jenis)} ${Bd(sel.status === 'diajukan' ? 'Pengajuan' : 'Draft', sel.status === 'diajukan' ? 'warn' : 'mute')}`, `<p class="small muted" style="margin-top:0">${fd(sel.tgl)} · ${esc(sel.lawan || sel.memo || '–')} · ${esc(sel.no || 'tanpa nomor')}</p>
    ${sel.lines && sel.lines.length ? tbl(['Rincian', '#Qty', '#Harga'], sel.lines.map(l => `<tr><td>${esc(l.barang || l.kat || '')}</td>${tdn(l.qty)}${tdn(l.harga)}</tr>`), 'jr') : ''}
    <h3 class="mt">Jurnal yang akan dibuat</h3>${jtab(c, J)}
    <div class="row mt">${btn('Detail', 'viewTrx', sel.id, 's')}${!lk ? btn('Ubah', 'editTrx', sel.id, 's') : ''}${sel.status === 'draft' && !lk ? btn('Ajukan', 'submitDraft', sel.id, 's') : ''}${can && !lk ? btn('Setujui', 'approve', sel.id, 's p') : ''}${!lk ? btn('Hapus', 'delTrx', sel.id, 's d') : ''}</div>`, '', 'hl');
  }
  return ph('Kotak verifikasi', `${drafts.length} draft dan ${pengajuan.length} pengajuan menunggu diproses sebelum masuk ke buku besar.`, actBtn)
  + mtabs([['draft', `Draft (${drafts.length})`], ['pengajuan', `Pengajuan (${pengajuan.length})`]], tab, 'ver')
  + (list.length
    ? `<div class="grid dg">${card(tab === 'draft' ? `Daftar Draft (${drafts.length})` : `Daftar Pengajuan (${pengajuan.length})`, tbl(['Tanggal', 'Jenis', 'Lawan / no', '#Nilai', 'Status'], rows, 'stack') + `<div class="note small mt">${tab === 'draft' ? 'Draft belum masuk ke buku besar (General Ledger). Pilih baris untuk memeriksa, mengubah, atau mengajukan persetujuan.' : 'Transaksi berstatus pengajuan menunggu persetujuan Supervisor sebelum diposting ke buku besar.'}</div>`)}${det}</div>`
    : card(tab === 'draft' ? `Daftar Draft (0)` : `Daftar Pengajuan (0)`, `<p class="hint">${tab === 'draft' ? 'Belum ada transaksi draft.' : 'Belum ada pengajuan menunggu persetujuan.'} Input transaksi lewat form, scan nota, atau upload Excel akan masuk ke kotak ini.</p><a class="btn p" href="#tambah" data-go="tambah">Input transaksi</a>`));
} });

/* ===== A6 BANK ===== */
function parseCSV(txt) { return String(txt || '').trim().split(/\r?\n/).map(l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if ((ch === ',' || ch === ';') && !q) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out; }); }
function numID(s) { s = String(s || '').replace(/[^\d,.\-]/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,]/g, ''); return +s || 0; }
function normDate(s) { s = String(s || '').trim(); let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0]; m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/); if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`; return ''; }
route('bank', { title: 'Rekonsiliasi bank', parent: 'tambah', render() {
  const c = co(); c.bank = c.bank || {}; const rek = S.params.rek || '1101-02', key = rek + '|' + S.year;
  const B = c.bank[key] || { csv: '', saldoAwal: (c.saldoAwal || {})[rek] || 0, abaikan: {} };
  const cm = B.colMap = B.colMap || { tgl: 0, ket: 1, debit: 2, kredit: 3 };
  const rawAll = parseCSV(B.csv).filter(r => r.some(x => x));
  const hasHeader = rawAll.length > 0 && !normDate(rawAll[0][cm.tgl]);
  const headers = hasHeader ? rawAll[0] : ['Kolom 1', 'Kolom 2', 'Kolom 3', 'Kolom 4'];
  const colOpts = headers.map((h, idx) => [idx, `${idx + 1}: ${h || 'Kolom ' + (idx + 1)}`]);
  const dataRows = hasHeader ? rawAll.slice(1) : rawAll;
  const r = computeYear(c, S.year), es = r.entries.filter(e => e.akun === rek);
  const used = new Set(), seenFp = new Set(), invalidRows = [];
  const res = [];
  dataRows.forEach((x, idx) => {
    const tgl = normDate(x[cm.tgl]), ket = String(x[cm.ket] || '').trim(), de = numID(x[cm.debit]), kr = numID(x[cm.kredit]), amt = kr - de;
    if (!tgl || de < 0 || kr < 0 || (!de && !kr)) {
      invalidRows.push({ line: idx + (hasHeader ? 2 : 1), raw: x.join(','), reason: !tgl ? 'Tanggal tidak valid' : 'Nominal debit/kredit nol atau negatif' });
      return;
    }
    const fp = `${tgl}|${ket.toLowerCase()}|${R(de)}|${R(kr)}`;
    const isDup = seenFp.has(fp);
    seenFp.add(fp);
    const m = isDup ? -1 : es.findIndex((e, j) => !used.has(j) && R(e.d - e.k) === R(amt) && Math.abs(dDiff(e.tgl, tgl)) <= 4);
    if (m >= 0) used.add(m);
    const e = m >= 0 ? es[m] : null, ab = (B.abaikan || {})[idx];
    const st = isDup ? 'Duplikat' : e ? 'Cocok' : ab ? 'Abaikan' : 'Baru';
    res.push({ i: idx, tgl, ket, de, kr, e, st, isDup });
  });
  const excelRows = Array.isArray(B.rows) ? B.rows : [];
  const excelUsed = new Set();
  let excelCocok = 0;
  excelRows.forEach(row => {
    const net = (+row.masuk || 0) - (+row.keluar || 0);
    const m = es.findIndex((e, j) => !excelUsed.has(j) && R(e.d - e.k) === R(net) && (!row.tgl || Math.abs(dDiff(e.tgl, row.tgl)) <= 31));
    if (m >= 0) { excelUsed.add(m); excelCocok++; }
  });
  const saldoExcel = sum(excelRows, x => (+x.masuk || 0) - (+x.keluar || 0));
  const saldoKoran = (+B.saldoAwal || 0) + sum(res.filter(x => !x.isDup), x => x.kr - x.de) + saldoExcel, saldoBuku = r.bal[rek] || 0, cocok = res.filter(x => x.st === 'Cocok').length + excelCocok, totalMutasi = res.length + excelRows.length;
  const tr = res.map(x => `<tr class="${x.st === 'Baru' ? 'hl' : ''}"><td>${fd(x.tgl)}</td><td>${esc(x.ket)}</td>${tdn(x.de || '')}${tdn(x.kr || '')}<td>${x.isDup ? Bd('Baris duplikat di CSV (diblokir)', 'bad') : x.e ? `${esc(x.e.v)} · ${esc(x.e.ket || x.e.jenis)}` : x.st === 'Baru' ? `${stp(3)} <select id="bk${x.i}" aria-label="Jenis transaksi baru">${opts(x.de ? [['Administrasi Bank', 'Biaya: Administrasi Bank'], ['Biaya Lainnya', 'Biaya lainnya']] : [['Bunga Bank/Jasa Giro', 'Pendapatan: Bunga Bank/Jasa Giro'], ['Pendapatan Lainnya', 'Pendapatan lainnya']])}</select> ${btn('Buat transaksi', 'bankNew', x.i, 's')}` : '—'}</td><td>${x.st === 'Cocok' ? Bd('Cocok', 'ok') : x.st === 'Duplikat' ? Bd('Duplikat', 'bad') : x.st === 'Baru' ? `${Bd('Baru', 'warn')} <button class="btn s" data-act="bankSkip" data-arg="${x.i}">Abaikan</button>` : Bd('Abaikan', 'mute')}</td></tr>`);
  const selDiff = R(saldoKoran - saldoBuku);

  let excelPreviewHtml = '';
  if (S.bankExcel) {
    const px = S.bankExcel;
    const sheetSel = px.sheets && px.sheets.length > 1
      ? `<label class="small muted">Worksheet: <select class="pill" data-act-change="bankExcelSheet">${opts(px.sheets.map((s, idx) => [idx, `${s.name} (${s.rows.length} baris)`]), px.sheetIdx || 0)}</select></label>`
      : (px.sheets && px.sheets[0] ? `<span class="small muted">Worksheet: <b>${esc(px.sheets[0].name)}</b></span>` : '');
    if (!px.ok) {
      excelPreviewHtml = card(`Preview impor Excel · ${esc(px.fileName || '')}`, `<div class="note r small">${esc(px.error || 'Gagal memproses file Excel.')}</div><div class="row mt">${btn('Tutup preview', 'bankExcelCancel')}</div>`, '', 'hl');
    } else if (!px.validation || !px.validation.ok) {
      excelPreviewHtml = card(`Preview impor Excel · ${esc(px.fileName || '')}`, `<div class="row mb">${sheetSel}</div><div class="note r small mt">${esc((px.validation && px.validation.error) || 'Struktur kolom Excel tidak valid.')}</div><div class="row mt">${btn('Tutup preview', 'bankExcelCancel')}</div>`, '', 'hl');
    } else {
      const v = px.validation, sm = v.summary;
      const aiMod = typeof AIMod !== 'undefined' && AIMod ? AIMod : null;
      const aiCfg = aiMod ? aiMod.loadConfig() : { provider: 'gemini' };
      const aiReady = !!S.aiReady;
      const aiState = px.ai || null;
      const coaList = typeof getBankCoaCatalog === 'function' ? getBankCoaCatalog(c) : [];
      const coaSelOpts = [['', '— pilih akun COA —'], ...coaList.map(a => [a.code, `${a.code} ${a.nama}`])];

      const displayRows = (v.rows || []).filter(row => {
        if (!px.onlyReview || !aiState) return true;
        const rid = row.rowId || ('r-' + row.line);
        const it = (aiState.byRowId || {})[rid];
        const dec = (aiState.decisions || {})[rid];
        return it && it.needs_review && dec !== 'accepted' && dec !== 'ignored';
      });

      const pvRows = displayRows.map(row => {
        const rid = row.rowId || ('r-' + row.line);
        const it = aiState && (aiState.byRowId || {})[rid];
        const dec = aiState && (aiState.decisions || {})[rid];
        const chosenCode = aiState ? ((aiState.manualCode || {})[rid] !== undefined ? aiState.manualCode[rid] : (it && it.recommended_account_code) || '') : '';
        const isChecked = !!(aiState && (aiState.selected || {})[rid]);

        let descCell = esc(row.keterangan);
        if (it && it.normalized_description && it.normalized_description !== row.keterangan) {
          descCell = `<div>${esc(row.originalKeterangan || row.keterangan)}</div><div class="small muted">AI: <b>${esc(it.normalized_description)}</b></div>`;
        }

        let aiCell = '';
        if (aiState) {
          if (!it) {
            aiCell = '<td><span class="small muted">—</span></td>';
          } else {
            const confPct = Math.round((+it.confidence || 0) * 100);
            const revBadge = it.needs_review ? Bd('Perlu review', 'warn') : Bd('Jelas', 'ok');
            const decBadge = dec === 'accepted' ? Bd('Diterima', 'ok') : dec === 'ignored' ? Bd('Diabaikan', 'mute') : Bd('Menunggu', 'info');
            const cpText = it.counterparty ? ` · Pihak: <b>${esc(it.counterparty)}</b>` : '';
            const warnHtml = Array.isArray(it.warnings) && it.warnings.length
              ? `<div class="small" style="color:var(--warn,#b45309)">${it.warnings.map(w => esc(w)).join(' · ')}</div>`
              : '';
            const acctSel = `<select data-bank-ai-acct="${esc(rid)}" aria-label="Pilih akun COA baris ${esc(row.no)}" style="max-width:220px">${opts(coaSelOpts, chosenCode)}</select>`;
            const acts = `${btn('Terima', 'bankAiAccept', rid, 's p')} ${btn('Abaikan', 'bankAiIgnore', rid, 's')}`;
            aiCell = `<td style="min-width:260px">`
              + `<div class="row" style="gap:6px;align-items:center"><label class="small"><input type="checkbox" data-bank-ai-sel="${esc(rid)}" ${isChecked ? 'checked' : ''}> Pilih</label> ${revBadge} ${decBadge} <span class="small muted">${confPct}%</span></div>`
              + `<div class="small mt"><b>${esc(it.transaction_type)}</b>${cpText}</div>`
              + `<div class="small muted">${esc(it.reason || '')}</div>`
              + warnHtml
              + `<div class="row mt" style="gap:6px;align-items:center">${acctSel}${acts}</div>`
              + `</td>`;
          }
        }

        return `<tr class="${row.status === 'invalid' ? 'hl' : ''}"><td>${esc(row.no)}</td><td>${esc(row.sumber)}</td><td>${esc(row.bulan)}</td><td>${descCell}</td>${tdn(row.masuk || '')}${tdn(row.keluar || '')}${tdn(row.kurs)}${tdn(row.nilai)}<td>${esc(row.akunLK)}</td><td>${esc(row.rincianAkun)}</td><td>${row.status === 'valid' ? Bd('Valid', 'ok') : row.status === 'duplicate' ? `${Bd('Duplikat', 'warn')}<div class="small muted">${esc(row.reason)}</div>` : `${Bd('Tidak valid', 'bad')}<div class="small muted">${esc(row.reason)}</div>`}</td>${aiCell}</tr>`;
      });

      const summaryHtml = `<div class="cmp gap">`
        + `<div><small class="muted">Baris file (Valid / Invalid / Duplikat)</small><b>${sm.totalRows} (${sm.validRows} / ${sm.invalidRows} / ${sm.duplicateRows})</b></div>`
        + `<div><small class="muted">Total uang masuk</small><b>${Rp(sm.totalMasuk)}</b></div>`
        + `<div><small class="muted">Total uang keluar</small><b>${Rp(sm.totalKeluar)}</b></div>`
        + `<div><small class="muted">Akan disimpan</small><b style="color:var(--blue)">${sm.toSaveCount} transaksi</b></div>`
        + `</div>`;

      const aiToolbar = aiMod
        ? `<div class="row mb" style="gap:6px;flex-wrap:wrap;align-items:center">`
          + `<select class="pill" data-act-change="aiProvider" aria-label="Provider AI">${opts([['gemini', 'Google Gemini'], ['openrouter', 'OpenRouter AI']], aiCfg.provider)}</select>`
          + btn('Pengaturan AI', 'aiConfigModal', null, 's')
          + `<button class="btn s p" data-act="bankExcelAnalyze" data-arg="all" ${aiReady && !S.bankAiBusy ? '' : 'disabled'}>${S.bankAiBusy ? 'Menganalisis…' : 'Analisis dengan AI'}</button>`
          + `<button class="btn s" data-act="bankExcelAnalyze" data-arg="uncat" ${aiReady && !S.bankAiBusy ? '' : 'disabled'}>Analisis belum dikategorikan</button>`
          + (aiState ? `${Bd((aiState.usedProvider === 'openrouter' ? 'OpenRouter' : 'Gemini') + (aiState.isFallback ? ' fallback' : ''), 'info')} ${btn(px.onlyReview ? 'Tampilkan semua' : 'Filter perlu review', 'bankAiToggleReview', null, 's')} ${btn('Terapkan rekomendasi terpilih', 'bankAiApplySelected', null, 's p')} ${btn('Kembali ke data asli', 'bankAiRevertOriginal', null, 's')}` : '')
          + `</div>`
          + `<p class="small muted mb">Privasi &amp; Integritas: Analisis AI hanya rekomendasi (tidak otomatis diterapkan dan tidak mem-posting jurnal GL). Hanya deskripsi, bulan, arah, nominal, dan daftar COA aktif yang dikirim ke provider AI saat tombol analisis diklik.</p>`
        : '';

      const headers = ['No', 'Sumber', 'Bulan', 'Keterangan', '#Masuk', '#Keluar', '#Kurs', '#Nilai', 'Akun LK', 'Rincian Akun', 'Status'];
      if (aiState) headers.push('Rekomendasi AI');
      const pvTable = tbl(headers, pvRows, 'stack', px.onlyReview ? 'Tidak ada transaksi yang perlu review.' : 'Tidak ada baris data pada worksheet ini.');
      const saveBtn = sm.toSaveCount > 0 ? btn(`Simpan impor Excel (${sm.toSaveCount})`, 'bankExcelCommit', null, 'p') : '';
      excelPreviewHtml = card(`Preview impor Excel · ${esc(px.fileName || '')}`, `<div class="row mb" style="justify-content:space-between;align-items:center">${sheetSel}<div class="row">${btn('Batal', 'bankExcelCancel')}${saveBtn}</div></div>${aiToolbar}${summaryHtml}${pvTable}`, '', 'hl');
    }
  }

  const excelTableRows = excelRows.map(row => `<tr><td>${esc(row.no)}</td><td>${esc(row.sumber)}</td><td>${esc(row.bulan)}</td><td>${esc(row.keterangan)}</td>${tdn(row.masuk || '')}${tdn(row.keluar || '')}${tdn(row.kurs)}${tdn(row.nilai)}<td>${esc(row.akunLK)}</td><td>${esc(row.rincianAkun)}</td></tr>`);
  const excelSavedCard = card(`Mutasi Bank (Impor Excel · ${excelRows.length} baris)`, tbl(['No', 'Sumber', 'Bulan', 'Keterangan', '#Masuk', '#Keluar', '#Kurs', '#Nilai', 'Akun LK', 'Rincian Akun'], excelTableRows, 'stack', 'Belum ada data mutasi bank dari impor Excel (.xlsx / .xls).'), '', 'hl');

  return ph(`Rekonsiliasi ${esc(rekName(c, rek))} · ${S.year}`, 'Unggah mutasi Excel (.xlsx/.xls) atau CSV; sistem memvalidasi 10 kolom, mendeteksi duplikasi, dan mencocokkan ke transaksi.', `<select class="pill" data-act-change="bankRek">${opts(rekOpts(c), rek)}</select>` + `<label class="btn p">Impor Excel (.xlsx/.xls)<input type="file" accept=".xlsx,.xls" id="bankExcelFile" hidden></label>` + `<label class="btn">${stp(1)} Unggah CSV<input type="file" accept=".csv,text/csv,.txt" id="bankFile" hidden></label>` + btn('Reset', 'bankReset') + btn(`${stp(5)} Ajukan rekonsiliasi`, 'bankDone', null, 'p'))
  + caraBar('bank')
  + `<div class="g4 gap">${kpi('Saldo rekening koran', rps(saldoKoran), esc(rekName(c, rek)), '#2563eb', 'bank')}${kpi('Saldo buku', rps(saldoBuku), 'akun ' + rek, '#7c3aed', 'list')}${kpi('Selisih', rps(selDiff), selDiff ? 'perlu dicocokkan' : 'seimbang', selDiff ? '#ea580c' : '#16a34a', 'warn')}${kpi('Cocok otomatis', `${cocok} / ${totalMutasi}`, totalMutasi ? `${totalMutasi - cocok} perlu dicek` : 'belum ada mutasi', '#16a34a', 'check')}</div>`
  + excelPreviewHtml
  + `<div class="g2 gap">${card('Impor Mutasi Bank Excel (.xlsx / .xls)', `<div class="drop"><p><b>Pilih file Excel Mutasi Bank (10 kolom tetap)</b></p><label class="btn s p">Pilih file .xlsx / .xls<input type="file" accept=".xlsx,.xls" id="bankExcelFile2" hidden></label><p class="small muted mt">Kolom wajib: No, Sumber, Bulan, Keterangan, Masuk, Keluar, Kurs, Nilai, Akun LK, Rincian Akun</p></div><div class="g2 mt">${fld('Saldo awal rekening koran', `<input type="number" inputmode="decimal" data-bank="saldoAwal" value="${esc(B.saldoAwal)}">`)}${fld('Tempel CSV mutasi bank', `<textarea data-bank="csv" rows="3">${esc(B.csv)}</textarea>`)}</div><div class="row mt"><label class="btn s">Pilih file CSV<input type="file" accept=".csv,text/csv,.txt" id="bankFile2" hidden></label></div>`)}
  ${card('Pemetaan kolom CSV', `<div class="form">${fld('Kolom Tanggal', `<select data-bankcol="tgl">${opts(colOpts, cm.tgl)}</select>`)}${fld('Kolom Keterangan', `<select data-bankcol="ket">${opts(colOpts, cm.ket)}</select>`)}${fld('Kolom Debit', `<select data-bankcol="debit">${opts(colOpts, cm.debit)}</select>`)}${fld('Kolom Kredit', `<select data-bankcol="kredit">${opts(colOpts, cm.kredit)}</select>`)}</div>` + (invalidRows.length ? `<div class="note r small mt">${invalidRows.length} baris CSV tidak valid dilewati: ${invalidRows.map(v => `Baris ${v.line} (${v.reason})`).join('; ')}</div>` : '<p class="small muted mt">Sesuaikan urutan kolom bila format CSV mutasi bank berbeda.</p>'))}</div>`
  + excelSavedCard
  + card('Daftar mutasi bank (CSV)', tbl(['Tanggal', 'Keterangan bank', '#Debit', '#Kredit', 'Dicocokkan ke', 'Status'], tr, 'stack', 'Belum ada data mutasi bank CSV. Unggah file CSV atau Excel untuk memulai rekonsiliasi.'), '', 'hl')
  + howto(['<b>Impor Excel (.xlsx/.xls)</b> dengan 10 kolom tetap (No, Sumber, Bulan, Keterangan, Masuk, Keluar, Kurs, Nilai, Akun LK, Rincian Akun), periksa preview, lalu klik Simpan.', 'Atau unggah mutasi <b>CSV</b> per rekening per bulan dan sesuaikan pemetaan kolom.', 'Untuk baris CSV yang belum tercatat: <b>buat transaksi</b> atau tandai diabaikan.', 'Pastikan <b>selisih = 0</b>.', 'Ajukan rekonsiliasi ke Supervisor.'], ['Fitur baru (belum di template Excel)'], 'Impor mutasi bank tidak otomatis mem-posting jurnal GL.');
} });

/* ===== A7 JURNAL MANUAL & A7b PENYESUAIAN ===== */
const JP_TEMPLATE = { 'Akrual biaya': [['5322-01', 'd'], ['2195-01', 'k']], 'Beban dibayar di muka': [['5315-02', 'd'], ['1421-02', 'k']], 'Pendapatan masih harus diterima': [['1124-01', 'd'], ['4199-02', 'k']], 'Pendapatan diterima di muka': [['2203-01', 'd'], ['4002-01', 'k']], 'Selisih kurs': [['5421-01', 'd'], ['2102-02', 'k']], 'Koreksi persediaan': [['5399-04', 'd'], ['1401-01', 'k']], 'Koreksi kesalahan periode lalu': [['3200-01', 'd'], ['2195-01', 'k']], 'Reklasifikasi': [['', 'd'], ['', 'k']], 'Koreksi lainnya': [['', 'd'], ['', 'k']] };
function jurnalForm(kind) {
  const c = co(), isP = kind === 'penyesuaian';
  const F = form(kind + ':' + (S.params.edit || 'new'), () => ({ jenis: isP ? 'Jurnal Penyesuaian' : 'Jurnal Umum', tgl: isP ? `${S.year}-12-31` : defDate(), no: '', memo: '', jp: 'Beban dibayar di muka', jurnal: isP ? JP_TEMPLATE['Beban dibayar di muka'].map(([a, s]) => ({ akun: a, d: 0, k: 0 })) : [{ akun: '', d: 0, k: 0 }, { akun: '', d: 0, k: 0 }] }));
  const ao = akunOpts(c);
  const rows = F.jurnal.map((l, i) => `<tr><td style="min-width:260px"><select data-k="jurnal.${i}.akun">${opts(ao, l.akun)}</select></td><td><input type="number" inputmode="decimal" data-k="jurnal.${i}.d" value="${esc(l.d || '')}"></td><td><input type="number" inputmode="decimal" data-k="jurnal.${i}.k" value="${esc(l.k || '')}"></td><td><input data-k="jurnal.${i}.ket" value="${esc(l.ket || '')}" placeholder="keterangan baris"></td><td><button class="btn s d" data-act="delJLine" data-arg="${i}">×</button></td></tr>`).join('');
  let daftar = '';
  if (isP) { const r = computeYear(c, S.year); const grp = {}; for (const e of r.entries.filter(e => e.jenis === 'Jurnal Penyesuaian')) { const k = e.v; grp[k] = grp[k] || { v: k, tgl: e.tgl, ket: e.ket, d: 0, auto: e.auto, trx: e.trx }; grp[k].d += e.d; }
    daftar = card('Daftar JP tahun ini', tbl(['No voucher', 'Tanggal', 'Keterangan', '#Jumlah', 'Sumber'], Object.values(grp).map(g => `<tr class="${g.trx ? 'click' : ''}" ${g.trx ? `data-act="viewTrx" data-arg="${g.trx}"` : ''}><td>${esc(g.v)}</td><td>${fd(g.tgl)}</td><td>${esc(g.ket)}</td>${tdn(g.d)}<td>${g.auto ? Bd('Otomatis', 'info') : Bd('Manual', 'mute')}</td></tr>`), 'stack', 'Belum ada jurnal penyesuaian.')); }
  else {
    const juList = c.trx.filter(t => t.jenis === 'Jurnal Umum' && yOf(t.tgl) === S.year).slice(0, 15);
    daftar = card('Jurnal manual terakhir', juList.length ? `<div class="rows">${juList.map(t => `<div><span><a href="#daftar" data-act="viewTrx" data-arg="${t.id}"><b>${esc(t.no || t.jenis)}</b></a><br><small class="muted">${fd(t.tgl)} · ${esc(t.memo || '–')}</small></span><b>${Rp(sum(t.jurnal || [], l => +l.d || 0))}</b></div>`).join('')}</div>` : '<div class="empty-state">Belum ada jurnal manual tahun ini.</div>');
  }
  const lkWarn = lockedMonth(c, F.tgl) ? `<div class="note r small">Periode ${String(F.tgl).slice(0, 7)} terkunci; posting akan ditolak oleh accounting engine.</div>` : '';
  return ph(isP ? 'Jurnal penyesuaian' : 'Jurnal manual', isP ? 'Akrual, beban dibayar di muka, selisih kurs, koreksi. Penyusutan & persediaan akhir tahun sudah otomatis (JP-01 s.d. JP-03).' : 'Untuk penyesuaian yang tidak ada formulirnya (mode lengkap).', btn('Batal', 'formCancel') + btn('Reset', 'formReset') + btn('Simpan draft', 'saveTrx', 'draft') + btn(role().approve ? 'Simpan & setujui' : 'Ajukan', 'saveTrx', 'ajukan', 'p'))
  + (isP ? '' : caraBar('jurnal'))
  + mtabs([['jurnal', 'Jurnal umum (JU)'], ['penyesuaian', 'Jurnal penyesuaian (JP)']], kind)
  + lkWarn
  + `<div class="g21 gap"><div class="card"><h3>${isP ? 'Form jurnal penyesuaian' : 'Form jurnal umum (JU)'}</h3><div class="form">${isP ? fld('Jenis penyesuaian *', sel('jp', Object.keys(JP_TEMPLATE), F.jp, { rr: 1 }), 1) : ''}${fld('Tanggal *', inp('tgl', F.tgl, { type: 'date' }), isP ? 2 : 1)}${fld('No referensi', inp('no', F.no, { ph: 'otomatis bila kosong' }))}${fld('Keterangan *', inp('memo', F.memo, { ph: isP ? 'Sewa gudang Desember' : 'Kompensasi PPN lebih bayar' }), isP ? 2 : 1)}</div>
  <h3 class="mt">${stp(isP ? 3 : 2)} Baris jurnal</h3>${tbl(['Akun', 'Debit', 'Kredit', 'Keterangan', ''], [rows], 'stack lt')}<div class="row mt">${btn('+ Baris', 'addJLine', null, 's')}</div></div>
  <div style="align-self:start"><div id="calc">${ROUTES[kind].calc()}</div>${daftar}</div></div>`
  + howto(isP ? ['Pilih <b>jenis penyesuaian</b>; akun disarankan otomatis.', 'Isi tanggal (boleh akhir bulan mana pun) dan keterangan.', 'Isi jumlah pada akun yang disarankan; ganti akun bila perlu.', 'Pastikan <b>seimbang</b>. Jangan mengisi penyusutan dan persediaan akhir tahun: JP-01 s.d. JP-03 sudah otomatis.', 'Ajukan; laporan keuangan dan neraca saldo langsung ikut berubah.'] : ['Isi tanggal dan keterangan; nomor voucher JU terisi otomatis.', 'Tambahkan baris akun dengan debit atau kredit; cari akun dengan kode atau nama.', 'Pastikan seimbang; tombol Ajukan hanya berhasil bila debit = kredit.', 'Ajukan. Jurnal manual selalu disetujui Supervisor.'], ['Jurnal Penyesuaian', 'Penyesuain', 'COA']);
}
function jurnalCalc() { const F = S.form; if (!F) return ''; const d = sum(F.jurnal, l => +l.d || 0), k = sum(F.jurnal, l => +l.k || 0), ok = R(d) === R(k) && d > 0; return card('Keseimbangan jurnal', `<div class="rows"><div><span>Jumlah debit</span><b>${fmt(d)}</b></div><div><span>Jumlah kredit</span><b>${fmt(k)}</b></div><div><span>Selisih</span><b>${fmt(d - k)}</b></div><div><span>Status</span>${ok ? Bd('✓ Seimbang', 'ok') : Bd('Belum seimbang', 'warn')}</div></div>`); }
route('jurnal', { title: 'Jurnal manual', parent: 'tambah', render: () => jurnalForm('jurnal'), calc: jurnalCalc });
route('penyesuaian', { title: 'Jurnal penyesuaian', parent: 'laporan', render: () => jurnalForm('penyesuaian'), calc: jurnalCalc });

/* ===== A8 UPLOAD GL ===== */
function saranCOA(c, kode, nama) {
  const coa = Object.values(coaOf(c).m), n = String(nama || '').toLowerCase();
  const words = n.split(/[^a-z0-9]+/).filter(w => w.length > 2);
  let best = null, bs = 0; for (const a of coa) { const an = a.nama.toLowerCase(); let s = 0; for (const w of words) if (an.includes(w)) s += w.length; if (s > bs) { bs = s; best = a; } }
  if (/^kas/.test(n)) return '1101-01'; if (/bca/.test(n)) return '1101-02'; if (/mandiri/.test(n)) return '1101-03';
  return bs >= 4 ? best.code : '';
}
route('uploadgl', { title: 'Upload jurnal / GL', parent: 'tambah', render() {
  const c = co(); c.glmap = c.glmap || {};
  const U = S.gl || (S.gl = { sumber: 'Excel', csv: '' });
  const raw = parseCSV(U.csv);
  const allRows = raw.filter((r, i) => !(i === 0 && /tanggal|date/i.test(r[0] || '')) && r.some(x => x));
  const mapAcc = (k, nm) => (c.glmap || {})[k] || saranCOA(c, k, nm);
  const accs = {}, byDate = {};
  const preview = allRows.map((r, idx) => {
    const tgl = normDate(r[0]), d = numID(r[3]), k = numID(r[4]);
    if (r[1]) accs[r[1]] = r[2];
    const coaCode = mapAcc(r[1], r[2]), validCoa = !!(coaCode && coaOf(c).m[coaCode]);
    if (tgl && validCoa) (byDate[tgl] = byDate[tgl] || []).push({ akun: coaCode, d, k, ket: r[5] || r[2] || '' });
    const errs = [];
    if (!tgl) errs.push('Tanggal tidak valid');
    if (d < 0 || k < 0 || (!d && !k)) errs.push('Nominal D/K tidak valid');
    if (!validCoa) errs.push('Akun belum dipetakan');
    if (tgl && lockedMonth(c, tgl)) errs.push('Periode terkunci');
    return { idx: idx + 1, tgl, rawTgl: r[0], akun: r[1], nama: r[2], d, k, ket: r[5] || '', coaCode, errs };
  });
  for (const [tgl, lines] of Object.entries(byDate)) {
    const balOk = R(sum(lines, x => x.d)) === R(sum(lines, x => x.k));
    const hash = tgl + '|' + lines.map(l => `${l.akun}:${R(l.d)}:${R(l.k)}:${(l.ket || '').trim()}`).sort().join(';');
    const isDup = c.trx.some(x => x.status !== 'dibatalkan' && !x.reversedBy && x._glHash === hash);
    for (const p of preview) if (p.tgl === tgl) { if (!balOk) p.errs.push('Tanggal tidak seimbang'); if (isDup) p.errs.push('Duplikat (sudah diimpor)'); }
  }
  const map = Object.entries(accs).map(([k, n]) => { const sv = saranCOA(c, k, n), used = c.glmap[k] || ''; return { k, n, sv, used: used || sv }; });
  const d = sum(preview, r => r.d), k = sum(preview, r => r.k), unmapped = map.filter(m => !m.used).length, invalidCnt = preview.filter(p => p.errs.length).length;
  return ph('Upload jurnal / GL', 'Klien yang sudah punya pembukuan: unggah ekspor dari aplikasinya. Pemetaan disimpan dan dipakai ulang.', btn('Reset CSV', 'glReset') + btn(`${stp(4)} Ajukan impor`, 'glImport', null, 'p'))
  + caraBar('uploadgl')
  + card('Alur impor GL / neraca saldo', `<div class="flow">${[['1. Unggah', 'Neraca saldo, buku besar atau jurnal (CSV)'], ['2. Petakan akun', 'Saran otomatis dari nama akun'], ['3. Validasi', 'Seimbang, periode, akun belum terpetakan'], ['4. Masuk ke TB', 'Lanjut ke LK, review dan pajak']].map(([b, s]) => `<div><b>${b}</b>${s}</div>`).join('')}</div>`)
  + `<div class="g2 gap">${card(`${stp(1)} Unggah file`, `${fld('Sumber', `<select id="glSumber">${opts(['Accurate', 'Jurnal.id', 'Zahir', 'Excel'], U.sumber)}</select>`)}<div class="drop mt">${ico('up', 28)}<p><b>Pilih file CSV jurnal / GL</b></p><label class="btn s p">Pilih file CSV<input type="file" accept=".csv,text/csv,.txt" id="glFile" hidden></label></div><div class="mt">${fld('Atau tempel CSV (Tanggal, Akun, Nama, Debit, Kredit, Keterangan)', `<textarea id="glCsv" rows="4">${esc(U.csv)}</textarea>`)}</div>`)}
  ${card(`${stp(3)} Kontrol impor`, `<div class="rows"><div><span>Total baris</span><b>${preview.length}</b></div><div><span>Baris invalid / duplikat</span>${Bd(invalidCnt, invalidCnt ? 'bad' : 'ok')}</div><div><span>Total debit</span><b>${fmt(d)}</b></div><div><span>Total kredit</span><b>${fmt(k)}</b></div><div><span>Mutasi D − K</span><b>${fmt(d - k)}</b></div><div><span>Akun belum dipetakan</span>${Bd(unmapped, unmapped ? 'warn' : 'ok')}</div></div>`)}</div>`
  + card(`${stp(2)} Pemetaan akun klien → COA Coretax`, tbl(['Akun klien', 'Nama', 'Saran otomatis', 'Dipakai', 'Status'], map.map(m => `<tr class="${m.used ? '' : 'hl'}"><td>${esc(m.k)}</td><td>${esc(m.n)}</td><td>${m.sv ? esc(m.sv + ' ' + acctName(c, m.sv)) : '—'}</td><td style="min-width:240px"><select data-glmap="${esc(m.k)}">${opts(akunOpts(c), m.used)}</select></td><td>${m.used ? Bd(c.glmap[m.k] ? 'Dipetakan' : 'Saran', 'ok') : Bd('Belum', 'warn')}</td></tr>`)), '', 'hl', 'Belum ada akun yang perlu dipetakan. Unggah atau tempel CSV jurnal terlebih dahulu.')
  + (preview.length ? card('Preview & validasi baris CSV', tbl(['#', 'Tanggal', 'Akun → COA', '#Debit', '#Kredit', 'Keterangan', 'Validasi'], preview.map(p => `<tr class="${p.errs.length ? 'hl' : ''}"><td>${p.idx}</td><td>${esc(p.tgl || p.rawTgl)}</td><td>${esc(p.akun)} → ${esc(p.coaCode || '–')}</td>${tdn(p.d)}${tdn(p.k)}<td class="small">${esc(p.ket)}</td><td>${p.errs.length ? Bd(p.errs.join(', '), 'bad') : Bd('OK', 'ok')}</td></tr>`))) : '')
  + howto(['<b>Unggah file</b> GL/TB/jurnal dan pilih sumbernya.', 'Periksa <b>saran pemetaan</b>; pilih COA untuk akun yang belum terpetakan.', 'Pastikan <b>kontrol</b>: debit = kredit, semua akun terpetakan, dan tidak ada baris invalid.', 'Ajukan impor; diposting secara atomik melalui accounting engine.'], ['Impor Jurnal', 'Pemetaan COA']);
} });

/* ===== A9 STOK OPNAME ===== */
route('opname', { title: 'Stok opname', render() {
  const c = co(), Y = S.year, r = computeYear(c, Y); c.opname = c.opname || {};
  const op = c.opname[Y] || { tgl: `${Y}-12-31`, rows: {} };
  const rows = r.stock.map(s => `<tr class="${s.selisihQ ? 'hl' : ''}"><td>${esc(s.nama)}${c.sektor === 'manufaktur' ? `<div class="small muted">${KELAS_LABEL[s.kelas]}</div>` : ''}</td>${tdn(s.qtyBuku)}<td><input type="number" inputmode="decimal" data-op="${esc(s.nama)}|fisik" value="${s.fisik ?? ''}" placeholder="${s.qtyBuku}" style="width:90px"></td>${tdn(s.selisihQ)}<td class="n">${fmt(s.avg)}</td><td><input type="number" inputmode="decimal" data-op="${esc(s.nama)}|override" value="${s.override ?? ''}" style="width:110px"></td>${tdn(s.nilaiAkhir)}</tr>`);
  const sel = r.stock.filter(s => s.selisihQ);
  const totNilai = sum(r.stock, s => s.nilaiAkhir), hppV = r.lr.v['5020'] || 0;
  return ph(`Stok opname · ${fd(op.tgl)}`, `Metode persediaan: ${c.metode || 'Periodik'}. Isi hasil hitung fisik gudang; kosong = sama dengan buku.`, btn(`${stp(4)} ${op.disetujui ? 'Simpan ulang' : 'Ajukan'}`, 'opnameSave', null, 'p'))
  + `<div class="g3 gap">${kpi('Nilai persediaan', rps(totNilai), r.stock.length ? r.stock.length + ' item barang' : 'belum ada persediaan', '#2563eb', 'box')}${kpi('Harga pokok penjualan', rps(hppV), 'awal + pembelian − akhir', '#16a34a', 'chart')}${kpi('Selisih fisik', sel.length ? sel.length + ' item' : '0 item', sel.length ? 'masuk HPP / 5399-04' : 'tidak ada selisih', sel.length ? '#ea580c' : '#7c3aed', 'check')}</div>`
  + card('Kartu stok & stok opname', r.stock.length ? tbl(['Barang', '#Qty buku', `Qty fisik`, '#Selisih', '#Harga metode', 'Harga override', '#Nilai akhir'], rows.concat([`<tr class="tot"><td>Jumlah</td><td></td><td></td><td></td><td></td><td></td>${tdn(totNilai)}</tr>`]), 'stack') + (c.sektor === 'manufaktur' ? `<div class="g3 mt">${fld('Persediaan akhir barang dalam proses (Rp)', `<input type="number" inputmode="decimal" data-opwip="1" value="${esc(op.wip ?? '')}">`)}</div>` : '') : `<div class="empty-state">Belum ada data persediaan. Tambahkan barang pada Master data &amp; COA terlebih dahulu.<div class="mt">${btn('Buka Master data', 'go', 'master', 's')}</div></div>`, op.disetujui ? Bd('Disetujui', 'ok') : Bd('Belum diajukan', 'warn'), 'hl')
  + (sel.length ? `<div class="note w">${stp(3)} ${sel.map(s => `Selisih ${esc(s.nama)} ${fmt(s.selisihQ)} ${esc(s.satuan || '')} (${Rp(Math.abs(s.selisihV))})`).join('; ')} masuk HPP. Tulis penjelasan: rusak/hilang.</div>` : '<div class="note">Tidak ada selisih fisik.</div>')
  + howto(['Isi <b>qty fisik</b> hasil hitung gudang. Kosong = dianggap sama dengan buku.', 'Isi <b>harga override</b> hanya bila nilai jual turun (nilai realisasi neto).', 'Periksa <b>selisih</b> dan beri penjelasan.', 'Ajukan; JP-02/JP-03 (persediaan awal & akhir) terbentuk otomatis.'], ['Stok Opname', 'Kartu Stok', 'Penyesuain'], 'Harga metode = rata-rata tertimbang (periodik). Untuk barang jadi manufaktur: rata-rata nilai awal + alokasi HPP produksi.');
} });

/* ===== A10 TUTUP BUKU ===== */
route('tutup', { title: 'Tutup buku', render() {
  const c = co(), Y = S.year, r = computeYear(c, Y), fk = fakturKeluaran(c, Y), k = counts();
  const bankOk = Object.keys(c.bank || {}).some(x => x.endsWith('|' + Y) && c.bank[x].done);
  const panel = panelKontrol(c, Y), okP = panel.filter(p => p.ok).length;
  const jpBal = R(sum(r.entries.filter(e => e.jenis === 'Jurnal Penyesuaian'), e => e.d - e.k)) === 0;
  const review = reviewLK(c, Y);
  const items = [['Kotak verifikasi kosong', k.draft + ' draft', !k.draft], ['Semua transaksi disetujui', k.ajuan + ' menunggu', !k.ajuan], ['Rekonsiliasi bank & kas', bankOk ? 'selisih 0' : 'belum diajukan', bankOk, 1], ['Panel kontrol', `${okP}/${panel.length} OK`, okP === panel.length],
    ['Faktur keluaran sudah ber-NSFP', `${fk.filter(f => f.nsfp).length}/${fk.filter(f => !f.retur).length}`, fk.every(f => f.nsfp || f.retur), 1], ['Stok opname disetujui', (c.opname || {})[Y] && c.opname[Y].disetujui ? fd(c.opname[Y].tgl) : 'belum', !!((c.opname || {})[Y] && c.opname[Y].disetujui)], ['Jurnal penyesuaian JP-01..03 + manual', jpBal ? 'seimbang' : 'tidak seimbang', jpBal], ['Review LK', `${review.filter(x => x.lvl === 'PERIKSA').length} PERIKSA · ${review.filter(x => x.lvl === 'PERHATIAN').length} PERHATIAN`, !review.some(x => x.lvl === 'PERIKSA'), 1]];
  const months = []; for (let m = 1; m <= 12; m++) months.push(`${Y}-${pad(m)}`);
  const closedYr = (c.closedYears || {})[Y];
  return ph(`Tutup buku · ${Y}`, 'Checklist sebelum laporan keuangan diajukan ke Direktur dan periode dikunci.', btn(`${stp(3)} Ajukan LK ke Direktur`, 'lkAjukan') + (closedYr ? btn('Buka tutup buku ' + Y, 'reopenYear', Y) : btn('Tutup buku tahun ' + Y, 'closeYear', Y, 'p')))
  + mtabs([['tutup', 'Checklist & kunci bulan'], ['audit', 'Jejak audit']], 'tutup')
  + card(`${stp(4)} Status kunci periode ${Y}`, `<div class="months">${months.map(m => { const lk = !!(c.closed || {})[m]; return `<button type="button" class="${lk ? 'ok' : ''}" data-act="lockMonth" data-arg="${m}" aria-pressed="${lk}">${lk ? '🔒 ' : ''}${BL[+m.slice(5) - 1]}</button>`; }).join('')}</div><p class="small muted mt" style="margin-bottom:0">Klik bulan untuk mengunci/membuka. Transaksi baru di periode terkunci ditolak dan tercatat di jejak audit.</p>`)
  + `<div class="g21 gap">${card(`${stp(1)} Checklist tutup buku`, `<div class="rows">${items.map(([t, v, ok, soft]) => `<div><span>${t}<br><small class="muted">${esc(v)}</small></span>${Bd(ok ? 'Selesai' : soft ? 'Perhatian' : 'Belum', ok ? 'ok' : soft ? 'warn' : 'bad')}</div>`).join('')}</div><p class="small muted mt" style="margin-bottom:0">Yang berstatus Perhatian boleh lanjut bila sudah diberi penjelasan.</p>`, '', 'hl')}
  ${card(`${stp(2)} Hasil ringkas`, r.tb.length === 0 && !closedYr && !(c.lk || {})[Y] ? `<div class="empty-state">Belum ada aktivitas tutup buku untuk tahun ${Y}.</div>` : `<div class="rows"><div><span>Penjualan bersih</span><b>${fmt(r.lr.penjualanBersih)}</b></div><div><span>Laba (rugi) sebelum pajak</span><b>${fmt(r.lr.laba)}</b></div><div><span>Total aset</span><b>${fmt(r.ner.tot.aset)}</b></div><div><span>Neraca seimbang</span>${r.ner.selisih ? Bd('Selisih ' + fmt(r.ner.selisih), 'bad') : Bd('OK', 'ok')}</div></div><div class="mt">${btn('Lihat LK & Review LK', 'go', 'laporan', 's')}</div>${(c.lk || {})[Y] ? `<div class="note">LK diajukan ${esc(c.lk[Y].at)} oleh ${esc(c.lk[Y].by)}.</div>` : ''}${closedYr ? `<div class="note">Tahun buku ${Y} sudah ditutup pada ${esc(closedYr.at)} oleh ${esc(closedYr.by)} (${closedYr.entriesCount} baris JP-99).</div>` : ''}`)}</div>`
  + card('JP-99 Jurnal Penutup (otomatis ke Laba Ditahan 3200-01)', r.closing.entries.length ? `<details><summary class="small" style="cursor:pointer">Lihat ${r.closing.entries.length} baris jurnal penutup (seimbang: ${r.closing.balanced ? 'ya' : 'tidak'})</summary>${tbl(['Akun', 'Nama', '#Debit', '#Kredit'], r.closing.entries.map(e => `<tr><td>${e.akun}</td><td>${esc(acctName(c, e.akun))}</td>${tdn(e.d)}${tdn(e.k)}</tr>`))}</details>` : `<div class="empty-state">Belum ada aktivitas tutup buku untuk tahun ${Y}.</div>`)
  + howto(['Selesaikan <b>checklist</b>; yang oranye boleh lanjut bila sudah diberi penjelasan.', 'Periksa <b>LK dan Review LK</b>.', '<b>Ajukan LK</b>: Supervisor paraf, Direktur menyetujui.', 'Setelah disetujui, <b>kunci periode</b>.'], ['Profil (Panel Kontrol)', 'Review LK', 'LR', 'Neraca']);
} });
function panelKontrol(c, Y) {
  const r = computeYear(c, Y), sa = R(sum(Object.values(c.saldoAwal || {}))), jb = R(sum(r.entries, e => e.d - e.k)), sp = sptPPN(c, Y), ent = r.entries.filter(e => !e.auto);
  const pk = R(sum(ent.filter(e => e.akun === '2191-01' && e.jenis === 'Penjualan'), e => e.k - e.d) - sum(sp, x => x.pk + 0) + sum(ent.filter(e => e.akun === '2191-01' && ['Retur Penjualan', 'Penjualan Aset'].includes(e.jenis)), e => e.k - e.d));
  const unk = ent.filter(e => !coaOf(c).m[e.akun]).length;
  const neg = r.stock.filter(s => s.qtyBuku < 0).length;
  return [{ t: 'Saldo awal seimbang (debit − kredit)', v: sa, ok: !sa }, { t: 'Jurnal seimbang (debit − kredit)', v: jb, ok: !jb }, { t: 'Semua jurnal terpetakan ke COA', v: unk, ok: !unk }, { t: 'Neraca seimbang (aset − liabilitas & ekuitas)', v: r.ner.selisih, ok: !r.ner.selisih },
    { t: 'SPT Masa PPN: PPN keluaran = buku besar 2191-01', v: pk, ok: !pk }, { t: 'Kartu stok: barang dengan qty akhir negatif', v: neg, ok: !neg }, { t: 'Lawan transaksi belum ada di master', v: c.trx.filter(t => t.lawan && !(c.lawan || []).some(l => l.nama === t.lawan)).length, ok: !c.trx.some(t => t.lawan && !(c.lawan || []).some(l => l.nama === t.lawan)) }];
}
function reviewLK(c, Y) {
  const r = computeYear(c, Y), out = [], v = r.lr.v;
  const pb = r.lr.penjualanBersih; const gm = pb ? (pb - (v['5020'] || 0)) / pb : 0;
  if (r.lr.laba < 0) out.push({ lvl: 'PERHATIAN', t: 'Rugi sebelum pajak ' + fmt(r.lr.laba) + '. Siapkan penjelasan (tahun pertama/biaya awal).' });
  if (pb && gm < 0.1) out.push({ lvl: 'PERHATIAN', t: `Margin kotor ${(gm * 100).toFixed(1)}% di bawah 10%.` });
  for (const row of r.ner.rows) if (row.code && /^1/.test(row.code) && row.v < 0 && !/Akumulasi|Cadangan/.test(row.nama)) out.push({ lvl: 'PERIKSA', t: `${row.nama} bersaldo negatif (${fmt(row.v)}).` });
  const kas = sum(Object.keys(r.bal).filter(k => k.startsWith('1101')), k => r.bal[k]); if (kas < 0) out.push({ lvl: 'PERIKSA', t: 'Kas & bank negatif.' });
  const piut = openItems(c, 'piutang').filter(x => x.sisa > 0 && dDiff(x.jt, posisi(c)) > 90); if (piut.length) out.push({ lvl: 'PERHATIAN', t: `${piut.length} piutang lewat 90 hari dari jatuh tempo.` });
  if (r.ner.selisih) out.push({ lvl: 'PERIKSA', t: 'Neraca tidak seimbang.' });
  return out;
}

/* ===== DAFTAR TRANSAKSI ===== */
function trxTable(c, list, emptyMsg, selId, rowAct) {
  const vm = voucherMap(c);
  const act = rowAct || 'viewTrx';
  return tbl(['Tanggal', 'Voucher', 'Jenis', 'No', 'Lawan', '#Total', 'Status'], list.sort((a, b) => b.tgl.localeCompare(a.tgl)).map(t => { const { tot } = calcTrx(c, t); const total = t.jurnal ? sum(t.jurnal, l => +l.d || 0) : t.jenis === 'Pindah Dana' ? +t.bayar : tot.total;
    return `<tr class="click${selId && selId === t.id ? ' tr-sel' : ''}" data-act="${act}" data-arg="${t.id}"><td>${fd(t.tgl)}</td><td class="small">${esc(vm[t.id] || '')}</td><td>${esc(t.jenis)}</td><td>${esc(t.no)}</td><td>${esc(t.lawan)}</td>${t.jenis === 'Produksi' ? '<td></td>' : tdn(total)}<td>${Bd(t.status, t.status === 'disetujui' ? 'ok' : t.status === 'diajukan' ? 'warn' : 'mute')}</td></tr>`; }), 'stack', emptyMsg);
}
route('daftar', { title: 'Daftar transaksi', render() {
  const c = co(), f = S.flt || (S.flt = { q: '', jenis: '', st: '', m: '' });
  let list = c.trx.filter(t => yOf(t.tgl) === S.year || (t.jenis === 'Bayar Pajak' && t.pajak && t.pajak.masa.startsWith(String(S.year))));
  if (f.jenis) list = list.filter(t => t.jenis === f.jenis); if (f.st) list = list.filter(t => t.status === f.st); if (f.m) list = list.filter(t => mOf(t.tgl) === +f.m);
  if (f.q) { const q = f.q.toLowerCase(); list = list.filter(t => JSON.stringify([t.no, t.lawan, t.memo, (t.lines || []).map(l => l.barang), t.pajak]).toLowerCase().includes(q)); }
  const emptyMsg = f.q || f.jenis || f.st || f.m ? 'Tidak ada transaksi yang cocok dengan filter.' : 'Belum ada transaksi.';
  const sel = list.find(t => t.id === S.dsel) || list[0];
  const vm = voucherMap(c);
  const jenisChips = [['', 'Semua'], ['Penjualan', 'Penjualan'], ['Pembelian Barang', 'Pembelian'], ['Biaya', 'Biaya'], ['Terima Pelunasan Penjualan', 'Terima'], ['Bayar Utang Pembelian', 'Bayar'], ['Jurnal Umum', 'Jurnal'], ['Bayar Pajak', 'Bayar Pajak']];
  let detHtml = `<h3>Jurnal &amp; detail</h3><p class="small muted">${list.length ? 'Pilih transaksi di kiri.' : 'Belum ada transaksi untuk ditampilkan.'}</p>`;
  if (sel) {
    const J = journalOf(c, sel), lk = lockedMonth(c, sel.tgl), can = role().approve, immut = !!(sel.reversedBy || sel.reversalOf);
    const auditRows = (c.audit || []).filter(a => sel.no ? a.act.includes(sel.no) : a.act.includes(sel.jenis)).slice(0, 4);
    detHtml = `<h3>${esc(vm[sel.id] || sel.no || sel.jenis)} ${Bd(sel.status, sel.status === 'disetujui' ? 'ok' : sel.status === 'diajukan' ? 'warn' : 'mute')}</h3>
    <p class="small muted" style="margin-top:0">${fd(sel.tgl)} · ${esc(sel.lawan || sel.memo || '–')} · ${esc(sel.no || 'tanpa no')}</p>
    ${jtab(c, J)}
    <div class="row mt">${btn('Detail lengkap', 'viewTrx', sel.id, 's')}${!lk && !immut ? btn('Ubah', 'editTrx', sel.id, 's') : ''}${sel.status !== 'disetujui' && can && !lk ? btn('Setujui', 'approve', sel.id, 's p') : ''}${!lk && !immut ? btn('Hapus', 'delTrx', sel.id, 's d') : ''}</div>
    <h3 class="mt">Jejak audit</h3>${auditRows.length ? `<div class="rows">${auditRows.map(a => `<div><span>${esc(a.act)} · ${esc(a.by)}</span><small class="muted">${esc(a.at.replace('T', ' '))}</small></div>`).join('')}</div>` : '<p class="small muted">Belum ada catatan audit khusus transaksi ini.</p>'}`;
  }
  return ph('Daftar transaksi', `${list.length} transaksi tahun ${S.year}. Klik baris untuk melihat jurnalnya, mengubah, atau menyetujui.`, btn('+ Tambah data', 'go', 'tambah', 'p'))
  + card('', `<div class="chips" style="margin-bottom:10px">${jenisChips.map(([k, l]) => `<button type="button" class="chip${f.jenis === k ? ' on' : ''}" data-act="fltJenis" data-arg="${esc(k)}">${esc(l)}</button>`).join('')}</div>
  <div class="g4">${fld('Cari', `<input data-flt="q" value="${esc(f.q)}" placeholder="nota, lawan, barang">`)}${fld('Jenis', `<select data-flt="jenis">${opts([['', 'Semua'], ...Object.keys(JENIS).map(j => [j, j])], f.jenis)}</select>`)}${fld('Status', `<select data-flt="st">${opts([['', 'Semua'], 'draft', 'diajukan', 'disetujui'], f.st)}</select>`)}${fld('Bulan', `<select data-flt="m">${opts([['', 'Semua'], ...BLN.map((b, i) => [i + 1, b])], f.m)}</select>`)}</div>
  <div class="grid dg mt"><div>${trxTable(c, list, emptyMsg, sel && sel.id, 'dsel')}</div><div class="card" id="djDet" style="align-self:start">${detHtml}</div></div>`);
} });
function trxDetail(id) {
  const c = co(), t = c.trx.find(x => x.id === id); if (!t) return;
  const { tot } = calcTrx(c, t), J = journalOf(c, t), vm = voucherMap(c);
  const can = role().approve, lk = lockedMonth(c, t.tgl), immut = !!(t.reversedBy || t.reversalOf);
  const auditRows = (c.audit || []).filter(a => t.no ? a.act.includes(t.no) : a.act.includes(t.jenis)).slice(0, 4);
  const revDefault = lk ? defDate() : t.tgl;
  const scanDoc = t.scanId ? (c.scans || []).find(s => s.id === t.scanId) : null;
  modal(`<div class="ph"><div><h1 style="font-size:20px">${esc(t.jenis)} · ${esc(t.no || vm[t.id])}</h1><p>${fd(t.tgl)} · ${esc(t.lawan || '')} · voucher ${esc(vm[t.id])} · dibuat ${esc(t.by || '')}</p></div><div class="acts">${Bd(t.status, t.status === 'disetujui' ? 'ok' : 'warn')}${t.reversedBy ? Bd('Sudah dibalik', 'bad') : ''}${t.reversalOf ? Bd('Jurnal Pembalik', 'info') : ''}</div></div>
  ${t.memo ? `<p>${esc(t.memo)}</p>` : ''}
  ${scanDoc ? `<div class="card mt" style="margin-bottom:10px"><h3>Dokumen asli (Scan nota · ${esc(scanDoc.fileName || 'nota')})</h3>${scanDoc.img ? `<img src="${scanDoc.img}" alt="Dokumen asli scan nota" style="max-width:100%;max-height:240px;border-radius:8px;border:1px solid var(--line)">` : `<pre class="code" style="background:#fbf6e9;color:#3b3220">${esc(scanDoc.rawText || '')}</pre>`}<div class="small muted mt">Dipindai ${esc((scanDoc.at || '').replace('T', ' '))} oleh ${esc(scanDoc.by || '')}</div></div>` : ''}
  ${t.reversedBy ? `<div class="note w small">Transaksi ini sudah dibalik. ${btn('Lihat jurnal pembalik →', 'viewTrx', t.reversedBy, 's')}</div>` : ''}
  ${t.reversalOf ? `<div class="note small">Ini adalah jurnal pembalik dari transaksi asal. ${btn('← Lihat transaksi asal', 'viewTrx', t.reversalOf, 's')}</div>` : ''}
  ${t.lines && !['Produksi', 'Penyesuaian Persediaan'].includes(t.jenis) ? tbl(['Kategori', 'Barang', '#Qty', '#Harga', '#Diskon', '#DPP', '#PPN'], calcTrx(c, t).lines.map(l => `<tr><td>${esc(l.kat)}</td><td>${esc(l.barang)}</td>${tdn(l.qty)}${tdn(l.harga)}${tdn(l.diskon)}${tdn(l.net)}${tdn(l.ppn)}</td></tr>`)) : ''}
  ${t.jenis === 'Produksi' || t.jenis === 'Penyesuaian Persediaan' ? tbl(['Arah', 'Barang', '#Qty'], (t.lines || []).map(l => `<tr><td>${esc(l.arah || '')}</td><td>${esc(l.barang)}</td>${tdn(l.qty)}</tr>`)) : ''}
  ${t.refs ? tbl(['Nota', '#Dibayar', '#Potongan'], t.refs.map(r => `<tr><td>${esc(r.no)}</td>${tdn(r.bayar)}${tdn(r.potongan)}</tr>`)) : ''}
  ${t.pajak ? `<p class="small">${esc(t.pajak.jenis)} masa ${esc(t.pajak.masa)} · KAP-KJS ${esc(t.pajak.kap || '')} · billing ${esc(t.pajak.billing || '')} · NTPN ${esc(t.pajak.ntpn || '')}</p>` : ''}
  ${!t.jurnal && !['Produksi', 'Penyesuaian Persediaan'].includes(t.jenis) ? `<div class="sum mt"><div><small>Total</small><b>${fmt(tot.total)}</b></div><div><small>PPN</small><b>${fmt(tot.ppn)}</b></div><div><small>PPh</small><b>${fmt(tot.pph)}</b></div><div><small>Dibayar</small><b>${fmt(t.refs ? tot.bayar : Math.min(+t.bayar || 0, tot.total))}</b></div></div>` : ''}
  <h3 class="mt">Jurnal (${J.length} baris · seimbang: ${R(sum(J, e => e.d)) === R(sum(J, e => e.k)) ? 'ya' : 'tidak'})</h3>${tbl(['Akun', 'Nama', '#Debit', '#Kredit'], J.map(e => `<tr><td>${e.akun}</td><td>${esc(acctName(c, e.akun))}</td>${tdn(e.d)}${tdn(e.k)}</tr>`))}
  ${auditRows.length ? `<details class="mt"><summary class="small muted" style="cursor:pointer">Riwayat audit terkait (${auditRows.length})</summary><div class="list">${auditRows.map(a => `<div class="it"><span class="small muted">${esc(a.at.replace('T', ' '))} · ${esc(a.by)}</span><span class="small">${esc(a.act)}</span></div>`).join('')}</div></details>` : ''}
  <div class="row mt">${lk ? Bd('Periode terkunci', 'mute') : immut ? Bd('Terkunci (riwayat pembalikan)', 'mute') : btn('Ubah', 'editTrx', t.id) + btn('Hapus', 'delTrx', t.id, 'd')}${t.status === 'draft' && !lk && !immut ? btn('Ajukan persetujuan', 'submitDraft', t.id) : ''}${t.status !== 'disetujui' && can && !lk ? btn('Setujui', 'approve', t.id, 'p') : ''}${t.status === 'disetujui' && can && !lk && !immut ? btn('Kembalikan ke draft', 'unapprove', t.id) : ''}${t.status === 'disetujui' && can && !immut ? `<span class="row" style="gap:4px"><input type="date" id="revDate" value="${esc(revDefault)}" style="height:32px;width:140px;border:1px solid var(--line);border-radius:8px;padding:0 6px" aria-label="Tanggal balik">${btn('Batalkan (Jurnal Balik)', 'revTrx', t.id, 'd')}</span>` : ''}<span style="flex:1"></span>${btn('Tutup', 'closeModal')}</div>`);
}
function asetDetailModal(asetId) {
  const c = co(), fa = fixedAssetReport(c, S.year), a = fa.rows.find(x => x.id === asetId);
  if (!a) return toast('Aset tidak ditemukan.');
  const hist = asetHistory(c, asetId, Math.max(S.year, yOf(a.tgl) + (a.tahun || 0)));
  const disps = (asetDisposals(c)[asetId] || {}).list || [];
  modal(`<div class="ph"><div><h1 style="font-size:20px">${esc(a.nama)}</h1><p>${esc(a.kat)} · perolehan ${fd(a.tgl)} · ${a.activeQty}/${a.qty} unit aktif</p></div><div class="acts">${a.activeQty === 0 ? Bd('Habis dijual', 'mute') : Bd('Aktif', 'ok')}</div></div>
  <div class="sum"><div><small>Harga perolehan aktif</small><b>${Rp(a.activeCost)}</b></div><div><small>Nilai residu</small><b>${Rp(a.residu || 0)}</b></div><div><small>Akum. penyusutan</small><b>${Rp(a.akumEnd)}</b></div><div><small>Nilai buku (${S.year})</small><b>${Rp(a.nilaiBuku)}</b></div></div>
  <h3 class="mt">Riwayat penyusutan & pelepasan</h3>
  ${tbl(['Tahun', '#Penyusutan', '#Pelepasan akum.', '#Akum. akhir', '#Nilai buku', 'Unit aktif'], hist.map(h => `<tr class="${h.tahun === S.year ? 'hl' : ''}"><td>${h.tahun}</td>${tdn(h.dep)}${tdn(h.akumDisp || '')}${tdn(h.akumAkhir)}${tdn(h.nilaiBuku)}<td>${h.activeQty}/${a.qty}</td></tr>`))}
  ${disps.length ? `<p class="small muted mt">Riwayat penjualan: ${disps.map(d => `${fd(d.tgl)} (${d.qty} unit)`).join(', ')}</p>` : ''}
  ${a.tahun && a.activeQty > 0 ? `<div class="card mt" style="margin-bottom:0"><h3>Revisi estimasi masa manfaat (prospektif)</h3><div class="g3">${fld('Tanggal efektif', `<input type="date" id="revTgl" value="${S.year}-01-01">`)}${fld('Sisa masa manfaat (bulan)', `<input type="number" id="revBulan" value="${Math.max(12, a.tahun * 12)}" min="1">`)}${fld('Nilai residu baru (opsional)', `<input type="number" id="revResidu" value="${esc(a.residu || 0)}">`)}</div><div class="row mt">${btn('Simpan revisi estimasi', 'asetRevise', a.id, 'p')}${btn('Jual / lepas aset ini', 'asetSell', a.id)}</div></div>` : ''}
  <div class="row mt"><span style="flex:1"></span>${btn('Tutup', 'closeModal')}</div>`);
}
function invDetailModal(side, lawan, no) {
  const c = co(), h = invoiceHistory(c, side, lawan, no);
  modal(`<div class="ph"><div><h1 style="font-size:20px">${side === 'piutang' ? 'Piutang' : 'Utang'} · ${esc(no)}</h1><p>${esc(lawan)} · jatuh tempo ${fd(h.jt)}</p></div><div class="acts">${h.sisa <= 0 ? Bd('Lunas', 'ok') : Bd('Terbuka', 'warn')}</div></div>
  <div class="sum"><div><small>Total faktur</small><b>${Rp(h.total)}</b></div><div><small>Dibayar / retur</small><b>${Rp(h.paid)}</b></div><div><small>Sisa</small><b>${Rp(h.sisa)}</b></div><div><small>Pelunasan</small><b>${h.settlements.length} kali</b></div></div>
  ${h.orig ? `<div class="row mt">${btn('Buka transaksi asal (' + esc(h.orig.no) + ')', 'viewTrx', h.orig.id)}</div>` : ''}
  <h3 class="mt">Riwayat pelunasan</h3>
  ${tbl(['Tanggal', 'No bukti', '#Dibayar', '#Potongan', ''], h.settlements.map(s => `<tr class="click" data-act="viewTrx" data-arg="${s.t.id}"><td>${fd(s.t.tgl)}</td><td>${esc(s.t.no)}</td>${tdn(s.bayar)}${tdn(s.potongan)}<td>${btn('Detail', 'viewTrx', s.t.id, 's')}</td></tr>`))}
  ${h.returns.length ? `<h3 class="mt">Riwayat retur</h3>${tbl(['Tanggal', 'No retur', '#Nilai'], h.returns.map(r => `<tr class="click" data-act="viewTrx" data-arg="${r.t.id}"><td>${fd(r.t.tgl)}</td><td>${esc(r.t.no)}</td>${tdn(r.total)}</tr>`))}` : ''}
  <div class="row mt">${h.sisa > 0 ? btn('Catat pelunasan', 'settleInv', `${side}|${lawan}|${no}`, 'p') : ''}<span style="flex:1"></span>${btn('Tutup', 'closeModal')}</div>`);
}
function stokDetailModal(barangNama) {
  const c = co(), m = inventoryMovements(c, S.year, barangNama), s = m.stock || {};
  modal(`<div class="ph"><div><h1 style="font-size:20px">${esc(barangNama)}</h1><p>Kartu mutasi persediaan tahun ${S.year} · satuan ${esc(s.satuan || '–')}</p></div></div>
  <div class="sum"><div><small>Stok awal</small><b>${fmt(s.qtyAwal || 0)}</b></div><div><small>Qty buku</small><b>${fmt(s.qtyBuku || 0)}</b></div><div><small>Harga rata-rata</small><b>${Rp(s.avg || 0)}</b></div><div><small>Nilai akhir</small><b>${Rp(s.nilaiAkhir || 0)}</b></div></div>
  <h3 class="mt">Riwayat mutasi</h3>
  ${tbl(['Tanggal', 'Voucher', 'Jenis', 'No bukti', '#Masuk', '#Keluar', '#Saldo qty'], m.rows.map(x => `<tr class="click" data-act="viewTrx" data-arg="${x.trx}"><td>${fd(x.tgl)}</td><td class="small">${esc(x.v)}</td><td>${esc(x.jenis)}</td><td>${esc(x.no)}</td>${tdn(x.masuk || '')}${tdn(x.keluar || '')}${tdn(x.saldoQty)}</tr>`))}
  <div class="row mt">${btn('Penyesuaian stok', 'goStokAdj')}<span style="flex:1"></span>${btn('Tutup', 'closeModal')}</div>`);
}

/* ===== LAPORAN & REVIEW ===== */
route('laporan', { title: 'Laporan & review', render() {
  const c = co(), Y = S.year, fromM = +(S.params.fromM || 1), toM = Math.max(fromM, +(S.params.toM || 12)), r = computePeriod(c, Y, fromM, toM), tab = S.tab.lap || 'lr';
  const tabs = [['lr', 'Laba rugi'], ['ner', 'Neraca'], ['cf', 'Arus kas'], ['eq', 'Perubahan ekuitas'], ['hpp', 'Laporan HPP'], ['tb', 'Neraca saldo'], ['jur', 'Jurnal'], ['bb', 'Buku besar'], ['ar', 'Piutang'], ['ap', 'Utang'], ['stok', 'Kartu stok'], ['aging', 'Aging'], ['aset', 'Aset tetap'], ['review', 'Panel kontrol & review LK']];
  let body = '';
  const hasLR = r.entries.some(e => /^[45]/.test(e.akun));
  if (tab === 'lr') {
    const bebanTot = Math.abs(r.lr.v['5400'] || 0), hppTot = Math.abs(r.lr.v['5020'] || 0);
    body = `<div class="g21">${card(`Laporan laba rugi · format Lampiran ${c.sektor === 'manufaktur' ? '1B' : c.sektor === 'jasa' ? '1D' : '1A'} Coretax`, hasLR ? tbl(['Kode', 'Akun', `#${Y}`], r.lr.rows.map(x => x.head ? `<tr class="head"><td></td><td colspan="2">${esc(x.nama)}</td></tr>` : `<tr class="${x.sub ? 'sub' : ''} ${x.code === '4800' ? 'tot' : ''} ${x.code && /^\d/.test(x.code) && !x.sub ? 'click' : ''}" ${x.code && /^\d/.test(x.code) && !x.sub ? `data-act="bbAkun4" data-arg="${x.code}"` : ''}><td>${/^\d/.test(x.code) ? x.code : ''}</td><td>${esc(x.nama)}</td>${tdn(x.v)}</tr>`)) : '<div class="empty-state">Belum tersedia laporan laba rugi untuk periode ini.</div>', `<span>${esc(c.nama)}</span>`)}
    ${card('Ringkas laba rugi', hasLR ? hbar([['Penjualan', r.lr.penjualanBersih, '#2563eb'], ['HPP', hppTot, '#f59e0b'], ['Beban usaha', bebanTot, '#7c3aed'], ['Laba', r.lr.laba, r.lr.laba < 0 ? '#dc2626' : '#16a34a']]) + `<p class="small muted mt">Klik baris akun untuk menelusuri buku besar.</p>` : '<p class="small muted">Belum ada mutasi pendapatan/beban.</p>')}</div>`;
  }
  if (tab === 'ner') {
    body = `<div class="g21">${card(`Laporan posisi keuangan per akhir ${BLN[toM - 1]} ${Y}`, r.tb.length ? tbl(['Kode', 'Akun', `#Akhir ${BL[toM - 1]} ${Y}`, `#Awal`], r.ner.rows.map(x => x.head ? `<tr class="head"><td></td><td colspan="3">${esc(x.nama)}</td></tr>` : `<tr class="${x.sub ? 'sub' : ''} ${x.big ? 'tot' : ''} ${x.code && !x.sub && /^\d{4}$/.test(x.code) ? 'click' : ''}" ${x.code && !x.sub && /^\d{4}$/.test(x.code) ? `data-act="bbAkun4" data-arg="${x.code}"` : ''}><td>${x.code || ''}</td><td>${esc(x.nama)}</td>${tdn(x.v)}${tdn(x.a)}</tr>`)) + `<div class="note ${r.ner.selisih ? 'r' : ''}">Kontrol: aset − liabilitas & ekuitas = ${fmt(r.ner.selisih)}. Laba ditahan (3200) sudah termasuk laba tahun berjalan.</div>` : '<div class="empty-state">Belum tersedia laporan posisi keuangan untuk periode ini.</div>')}
    ${card('Ringkas neraca', r.tb.length ? hbar([['Total aset', r.ner.tot.aset, '#2563eb'], ['Total liabilitas', r.ner.tot.liab || 0, '#f59e0b'], ['Total ekuitas', r.ner.tot.ekuitas || 0, '#16a34a']]) + `<div class="mt">${r.ner.selisih ? Bd('Selisih ' + fmt(r.ner.selisih), 'bad') : Bd('Neraca seimbang', 'ok')}</div>` : '<p class="small muted">Belum ada saldo neraca.</p>')}</div>`;
  }
  if (tab === 'cf') { const cf = r.cf; body = card('Laporan arus kas (metode langsung)', r.entries.length === 0 && !cf.kasAwal ? '<div class="empty-state">Belum tersedia laporan arus kas untuk periode ini.</div>' : tbl(['Aktivitas', '#Jumlah'], [
    `<tr class="head"><td colspan="2">Arus kas dari aktivitas operasi</td></tr>`,
    ...cf.operasi.map(([n, v]) => `<tr><td>${esc(n)}</td>${tdn(v)}</tr>`),
    `<tr class="sub"><td>Arus kas bersih dari aktivitas operasi</td>${tdn(cf.netOperasi)}</tr>`,
    `<tr class="head"><td colspan="2">Arus kas dari aktivitas investasi</td></tr>`,
    ...cf.investasi.map(([n, v]) => `<tr><td>${esc(n)}</td>${tdn(v)}</tr>`),
    `<tr class="sub"><td>Arus kas bersih dari aktivitas investasi</td>${tdn(cf.netInvestasi)}</tr>`,
    `<tr class="head"><td colspan="2">Arus kas dari aktivitas pendanaan</td></tr>`,
    ...cf.pendanaan.map(([n, v]) => `<tr><td>${esc(n)}</td>${tdn(v)}</tr>`),
    `<tr class="sub"><td>Arus kas bersih dari aktivitas pendanaan</td>${tdn(cf.netPendanaan)}</tr>`,
    `<tr class="tot"><td>Kenaikan (penurunan) bersih kas & bank</td>${tdn(cf.kenaikanKas)}</tr>`,
    `<tr><td>Saldo kas & bank awal periode</td>${tdn(cf.kasAwal)}</tr>`,
    `<tr class="tot"><td>Saldo kas & bank akhir periode</td>${tdn(cf.kasAkhir)}</tr>`
  ]) + `<div class="note ${cf.selisih ? 'r' : ''}">Kontrol rekonsiliasi kas GL: selisih = ${fmt(cf.selisih)}.</div>`); }
  if (tab === 'eq') { const eq = r.eq; body = card('Laporan perubahan ekuitas', r.tb.length === 0 ? '<div class="empty-state">Belum tersedia laporan perubahan ekuitas untuk periode ini.</div>' : tbl(['Komponen', '#Nilai'], [
    `<tr><td>Saldo ekuitas awal periode</td>${tdn(eq.awal)}</tr>`,
    `<tr><td>Setoran / tambahan modal</td>${tdn(eq.setoranModal)}</tr>`,
    `<tr><td>Laba (rugi) periode berjalan</td>${tdn(eq.laba)}</tr>`,
    `<tr><td>Prive / pengambilan pribadi</td>${tdn(eq.prive)}</tr>`,
    `<tr><td>Pendapatan komprehensif lainnya</td>${tdn(eq.oci)}</tr>`,
    eq.lain ? `<tr><td>Penyesuaian laba ditahan lainnya</td>${tdn(eq.lain)}</tr>` : '',
    `<tr class="tot"><td>Saldo ekuitas akhir periode</td>${tdn(eq.akhir)}</tr>`
  ].filter(Boolean)) + `<div class="note ${eq.selisih ? 'r' : ''}">Kontrol ekuitas Neraca: ${Rp(eq.neracaEkuitas)} (selisih ${fmt(eq.selisih)}).</div>`); }
  if (tab === 'hpp') { const cg = r.cogs, jps = r.entries.filter(e => e.v && (e.v.startsWith('JP-02') || e.v.startsWith('JP-03')));
    const hasHpp = r.stock.length > 0 || r.entries.some(e => /^50/.test(e.akun));
    body = card('Laporan harga pokok penjualan (COGS)', hasHpp ? tbl(['Uraian', '#Nilai'], cg.rows.map(([n, v, sub]) => `<tr class="${sub ? 'sub' : ''}"><td>${esc(n)}</td>${tdn(v)}</tr>`)) : '<div class="empty-state">Belum ada data persediaan atau pembelian untuk laporan HPP pada periode ini.</div>', `${btn('Lihat kartu stok', 'tab', 'lap:stok', 's')}${c.sektor === 'manufaktur' ? btn('Produksi & HPP', 'go', 'produksi', 's') : ''}`)
    + (jps.length ? card('Rincian jurnal persediaan (JP-02 & JP-03)', tbl(['Voucher', 'Akun', 'Nama', '#Debit', '#Kredit'], jps.map(e => `<tr><td class="small">${esc(e.v)}</td><td>${e.akun}</td><td>${esc(acctName(c, e.akun))}</td>${tdn(e.d)}${tdn(e.k)}</tr>`))) : ''); }
  if (tab === 'tb') body = card('Neraca saldo setelah penyesuaian', r.tb.length ? tbl(['Akun', 'Nama', '#Saldo awal', '#Debit', '#Kredit', '#Saldo akhir'], r.tb.map(x => `<tr class="click" data-act="bb" data-arg="${x.akun}"><td>${x.akun}</td><td>${esc(x.nama)}</td>${tdn(x.awal)}${tdn(x.d)}${tdn(x.k)}${tdn(x.akhir)}</tr>`).concat([`<tr class="tot"><td></td><td>Jumlah</td>${tdn(sum(r.tb, x => x.awal))}${tdn(sum(r.tb, x => x.d))}${tdn(sum(r.tb, x => x.k))}${tdn(sum(r.tb, x => x.akhir))}</tr>`])) : '<div class="empty-state">Belum ada saldo akun untuk periode ini.</div>', 'saldo debit positif, kredit (dalam kurung)');
  if (tab === 'jur') { const jsrc = S.tab.jurSrc || 'all';
    const jlist = r.entries.filter(e => jsrc === 'all' ? true : jsrc === 'auto' ? !!e.auto : jsrc === 'rev' ? e.jenis === 'Jurnal Pembalik' : !e.auto && e.jenis !== 'Jurnal Pembalik');
    const rowAct = e => e.trx ? `class="click" data-act="viewTrx" data-arg="${e.trx}"` : e.v && e.v.startsWith('JP-01') ? `class="click" data-act="tab" data-arg="lap:aset"` : e.v && /^JP-0[234]/.test(e.v) ? `class="click" data-act="tab" data-arg="lap:stok"` : '';
    body = card('Jurnal umum (buku besar)', jlist.length ? tbl(['Tanggal', 'Voucher', 'Akun', 'Nama akun', 'Keterangan', '#Debit', '#Kredit', 'Sumber'], jlist.map(e => `<tr ${rowAct(e)}><td>${fd(e.tgl)}</td><td class="small">${esc(e.v)}</td><td>${e.akun}</td><td>${esc(acctName(c, e.akun))}</td><td class="small muted">${esc(e.ket)}</td>${tdn(e.d)}${tdn(e.k)}<td>${e.auto ? Bd('Otomatis', 'info') : e.jenis === 'Jurnal Pembalik' ? Bd('Pembalik', 'bad') : Bd('Posted', 'ok')}</td></tr>`).concat([`<tr class="tot"><td colspan="5">Jumlah (${jlist.length} baris)</td>${tdn(sum(jlist, e => e.d))}${tdn(sum(jlist, e => e.k))}<td></td></tr>`])) : '<div class="empty-state">Belum ada jurnal pada periode ini.</div>', `<select class="pill" data-act-change="jurSrc" aria-label="Filter sumber jurnal">${opts([['all', 'Semua entri'], ['trx', 'Dari transaksi'], ['auto', 'Otomatis (JP-01..04)'], ['rev', 'Jurnal pembalik']], jsrc)}</select>`); }
  if (tab === 'bb') { const a = S.params.akun || (r.tb[0] && r.tb[0].akun); let bal = r.opening[a] || 0;
    const sub4 = S.params.akun4 ? r.tb.filter(x => x.akun.startsWith(S.params.akun4)) : [];
    const bbAct = e => e.trx ? `class="click" data-act="viewTrx" data-arg="${e.trx}"` : e.v && e.v.startsWith('JP-01') ? `class="click" data-act="tab" data-arg="lap:aset"` : e.v && /^JP-0[234]/.test(e.v) ? `class="click" data-act="tab" data-arg="lap:stok"` : '';
    body = card('Buku besar', r.tb.length === 0 ? '<div class="empty-state">Belum ada data buku besar untuk periode ini.</div>' : `<div class="g3">${fld('Akun', `<select data-act-change="bbSel">${opts(r.tb.map(x => [x.akun, x.akun + ' ' + x.nama]), a)}</select>`)}${sub4.length > 1 ? `<div class="f"><label>Sub-akun di ${esc(S.params.akun4)}</label><div class="row">${sub4.map(x => `<button class="btn s ${x.akun === a ? 'p' : ''}" data-act="bb" data-arg="${x.akun}">${x.akun}</button>`).join('')}</div></div>` : ''}</div><div class="mt">${tbl(['Tanggal', 'Voucher', 'Keterangan', '#Debit', '#Kredit', '#Saldo'], [`<tr class="head"><td colspan="5">Saldo awal</td>${tdn(bal)}</tr>`].concat(r.entries.filter(e => e.akun === a).map(e => { bal += e.d - e.k; return `<tr ${bbAct(e)}><td>${fd(e.tgl)}</td><td class="small">${esc(e.v)}</td><td class="small">${esc(e.ket || e.jenis)}</td>${tdn(e.d)}${tdn(e.k)}${tdn(bal)}</tr>`; })))}</div>`); }
  if (tab === 'ar' || tab === 'ap') { const side = tab === 'ar' ? 'piutang' : 'utang', sr = subledgerReport(c, Y, side);
    body = card(`Laporan subledger ${side} per ${tab === 'ar' ? 'pelanggan' : 'pemasok'}`, sr.byPartner.length === 0 && sr.invoices.length === 0 ? `<div class="empty-state">Belum ada data ${side} usaha.</div>` : tbl([tab === 'ar' ? 'Pelanggan' : 'Pemasok', '#Total faktur', '#Dibayar', '#Sisa', '#Belum JT', '#1–30 hr', '#31–90 hr', '#>90 hr'], sr.byPartner.map(p => `<tr><td>${esc(p.lawan)}</td>${tdn(p.total)}${tdn(p.paid)}${tdn(p.sisa)}${tdn(p.current)}${tdn(p.d30)}${tdn(p.d60 + p.d90)}${tdn(p.over90)}</tr>`).concat([`<tr class="tot"><td>Jumlah subledger</td>${tdn(sum(sr.byPartner, p => p.total))}${tdn(sum(sr.byPartner, p => p.paid))}${tdn(sr.totalSubledger)}${tdn(sr.buckets.current)}${tdn(sr.buckets.d30)}${tdn(sr.buckets.d60 + sr.buckets.d90)}${tdn(sr.buckets.over90)}</tr>`])) + `<div class="note ${sr.diff ? 'r' : ''}">Rekonsiliasi GL: saldo buku besar ${Rp(sr.glBalance)} · subledger ${Rp(sr.totalSubledger)}${sr.openingUnallocated ? ` + saldo awal ${Rp(sr.openingUnallocated)}` : ''} · selisih ${fmt(sr.diff)}.</div>`, btn('Catat pelunasan', 'goSettle', tab === 'ar' ? 'Terima Pelunasan Penjualan' : 'Bayar Utang Pembelian', 'p'))
    + (sr.invoices.length ? card(`Rincian faktur ${side}`, tbl(['Faktur', 'Lawan', 'Tanggal', 'Jatuh tempo', '#Total', '#Dibayar', '#Sisa', 'Aksi'], sr.invoices.map(x => `<tr><td>${esc(x.no)}</td><td>${esc(x.lawan)}</td><td>${fd(x.tgl)}</td><td>${fd(x.jt)}</td>${tdn(x.total)}${tdn(x.paid)}${tdn(x.sisa)}<td>${btn('Riwayat', 'invDetail', `${side}|${x.lawan}|${x.no}`, 's')} ${x.sisa > 0 ? btn('Lunasi', 'settleInv', `${side}|${x.lawan}|${x.no}`, 's p') : Bd('Lunas', 'ok')}</td></tr>`))) : ''); }
  if (tab === 'stok') { const jp4 = r.entries.filter(e => e.v && e.v.startsWith('JP-04'));
    body = card('Kartu stok (ringkasan tahun ' + Y + ')', r.stock.length ? tbl(['Barang', '#Awal', '#Beli', '#Jual', ...(c.sektor === 'manufaktur' ? ['#Pakai', '#Hasil'] : []), '#Penyesuaian', '#Qty buku', '#Harga', '#Nilai akhir'], r.stock.map(s => `<tr class="click" data-act="stokDetail" data-arg="${esc(s.nama)}"><td>${esc(s.nama)}</td>${tdn(s.qtyAwal)}${tdn(s.beliQ)}${tdn(s.jualQ)}${c.sektor === 'manufaktur' ? tdn(s.pakai) + tdn(s.hasil) : ''}${tdn(s.adjQ || 0)}${tdn(s.qtyBuku)}${tdn(s.harga)}${tdn(s.nilaiAkhir)}</tr>`)) + `<div class="note small">Klik baris barang untuk melihat riwayat mutasi persediaan & harga rata-rata tertimbang.</div>` : '<div class="empty-state">Belum ada data persediaan.</div>', btn('Penyesuaian stok', 'goStokAdj', null, 's') + btn('Stok opname', 'go', 'opname', 's'))
    + (jp4.length ? card('Jurnal selisih & kerusakan persediaan (JP-04)', tbl(['Akun', 'Nama akun', 'Keterangan', '#Debit', '#Kredit'], jp4.map(e => `<tr><td>${e.akun}</td><td>${esc(acctName(c, e.akun))}</td><td class="small">${esc(e.ket)}</td>${tdn(e.d)}${tdn(e.k)}</tr>`))) : ''); }
  if (tab === 'aging') { const pos = posisi(c);
    const ag = (side, emptyMsg) => { const L = openItems(c, side).filter(x => x.sisa);
      const bk = [['Belum jatuh tempo', d => d <= 0], ['1–30 hari', d => d > 0 && d <= 30], ['31–90 hari', d => d > 30 && d <= 90], ['> 90 hari', d => d > 90]];
      const cmp = L.length ? `<div class="cmp" style="margin-bottom:12px">${bk.map(([n, fn], i) => { const v = sum(L.filter(x => fn(dDiff(x.jt, pos))), x => x.sisa); return `<div><small class="muted">${n}</small><b style="color:${i === 3 && v ? 'var(--bad)' : 'inherit'}">${rps(v)}</b></div>`; }).join('')}</div>` : '';
      return cmp + tbl(['Nota', 'Lawan', 'Tanggal', 'Jatuh tempo', '#Sisa', 'Umur', 'Aksi'], L.map(x => { const d = dDiff(x.jt, pos); return `<tr><td>${esc(x.no)}</td><td>${esc(x.lawan)}</td><td>${fd(x.tgl)}</td><td>${fd(x.jt)}</td>${tdn(x.sisa)}<td>${d <= 0 ? Bd('Belum jatuh tempo', 'ok') : d <= 30 ? Bd('1–30 hari', 'warn') : d <= 90 ? Bd('31–90 hari', 'warn') : Bd('> 90 hari', 'bad')}</td><td>${btn('Riwayat', 'invDetail', `${side}|${x.lawan}|${x.no}`, 's')} ${btn('Lunasi', 'settleInv', `${side}|${x.lawan}|${x.no}`, 's p')}</td></tr>`; }), 'stack', emptyMsg); };
    body = card('Aging piutang', ag('piutang', 'Belum ada piutang terbuka.'), 'posisi ' + fd(pos)) + card('Aging utang', ag('utang', 'Belum ada utang terbuka.')); }
  if (tab === 'aset') { const fa = fixedAssetReport(c, Y), dep = penyusutan(c, Y);
    const totCost = sum(fa.rows, a => a.activeCost), totAkum = sum(fa.rows, a => a.akumEnd), totNb = sum(fa.rows, a => a.nilaiBuku);
    body = `<div class="g3 gap">${kpi('Perolehan aktif', rps(totCost), fa.rows.length + ' aset tercatat', '#2563eb', 'bld')}${kpi('Akumulasi penyusutan', rps(totAkum), 'garis lurus s.d. ' + Y, '#ea580c', 'clock')}${kpi('Nilai buku aset', rps(totNb), 'per akhir ' + Y, '#16a34a', 'chart')}</div>`
    + card('Daftar aset tetap', fa.rows.length ? tbl(['Aset', 'Kelompok', 'Tanggal', 'Unit', '#Perolehan aktif', '#Residu', '#Akum. akhir', '#Nilai buku', `#Susut ${Y}`, 'Aksi'], fa.rows.map(a => { const d = dep.find(x => x.id === a.id) || {}; return `<tr><td>${esc(a.nama)}</td><td class="small">${esc(a.kat)}</td><td>${fd(a.tgl)}</td><td>${a.activeQty}/${a.qty}</td>${tdn(a.activeCost)}${tdn(a.residu || 0)}${tdn(a.akumEnd)}${tdn(a.nilaiBuku)}${tdn(d.nilai || 0)}<td>${btn('Detail / Revisi', 'asetDetail', a.id, 's')} ${a.activeQty > 0 ? btn('Jual', 'asetSell', a.id, 's') : Bd('Habis', 'mute')}</td></tr>`; })) + `<div class="note ${fa.diffAset || fa.diffAkum ? 'r' : 'small'}">Penyusutan garis lurus per bulan sejak bulan perolehan (JP-01). Rekonsiliasi GL: selisih aset ${fmt(fa.diffAset)}, selisih akumulasi ${fmt(fa.diffAkum)}.</div>` : '<div class="empty-state">Belum ada data aset tetap.</div>', btn('+ Beli aset', 'goAsetBuy', null, 's p')); }
  if (tab === 'review') { const p = panelKontrol(c, Y), rv = reviewLK(c, Y);
    const nOk = p.filter(x => x.ok).length, nWarn = rv.filter(x => x.lvl === 'PERHATIAN').length, nBad = p.filter(x => !x.ok).length + rv.filter(x => x.lvl === 'PERIKSA').length;
    body = `<div class="g3 gap">${kpi('Pemeriksaan OK', nOk, 'panel kontrol', '#16a34a', 'check')}${kpi('Perhatian', nWarn, 'perlu penjelasan', '#ea580c', 'warn')}${kpi('Harus diperiksa', nBad, 'perlu perbaikan', '#dc2626', 'shield')}</div>`
    + `<div class="g2">${card('Panel kontrol', `<div class="rows">${p.map(x => `<div><span>${x.t}<br><small class="muted">${fmt(x.v)}</small></span>${Bd(x.ok ? 'OK' : 'PERIKSA', x.ok ? 'ok' : 'bad')}</div>`).join('')}</div>`)}${card('Review LK', c.trx.length === 0 && r.tb.length === 0 ? '<div class="empty-state">Belum ada data pembukuan untuk direview pada periode ini.</div>' : (rv.length ? `<div class="rows">${rv.map(x => `<div><span>${esc(x.t)}</span>${Bd(x.lvl, x.lvl === 'PERIKSA' ? 'bad' : 'warn')}</div>`).join('')}</div>` : '<p class="muted">Tidak ada catatan.</p>'))}</div>`; }
  const perBar = `<select class="pill" data-act-change="lapFrom" aria-label="Dari bulan">${opts(BLN.map((b, i) => [i + 1, b]), fromM)}</select><span class="muted">–</span><select class="pill" data-act-change="lapTo" aria-label="Sampai bulan">${opts(BLN.map((b, i) => [i + 1, b]), toM)}</select>`;
  return ph('Laporan & review', `${esc(c.nama)} · ${BL[fromM - 1]}–${BL[toM - 1]} ${Y} · dari buku besar yang sudah disetujui`, perBar + btn('Jurnal penyesuaian', 'go', 'penyesuaian') + btn('Salin tabel', 'copyTable'))
  + mtabs(tabs, tab, 'lap') + body;
} });

/* ===== PERSETUJUAN & NOTIFIKASI ===== */
route('persetujuan', { title: 'Menunggu persetujuan', render() {
  const c = co(), L = c.trx.filter(t => t.status === 'diajukan'), D = c.trx.filter(t => t.status === 'draft');
  return ph('Menunggu persetujuan', role().approve ? 'Anda Supervisor: periksa lalu setujui atau kembalikan.' : 'Hanya Supervisor (Manager Finance) yang dapat menyetujui. Ganti peran di kanan atas untuk mencoba.', L.length && role().approve ? btn('Setujui semua', 'approveAll', null, 'p') : '')
  + `<div class="g3 gap">${kpi('Menunggu persetujuan', L.length, L.length ? 'siap ditinjau Supervisor' : 'tidak ada pengajuan', L.length ? '#ea580c' : '#16a34a', 'flow')}${kpi('Draft terbuka', D.length, 'belum diajukan', '#2563eb', 'inbox')}${kpi('Hak persetujuan', role().approve ? 'Aktif' : 'Terbatas', esc(role().nama + ' · ' + role().jab), role().approve ? '#16a34a' : '#7c3aed', 'shield')}</div>`
  + card(`Diajukan (${L.length})`, trxTable(c, L, 'Belum ada pengajuan menunggu persetujuan.')) + card(`Draft (${D.length})`, trxTable(c, D, 'Belum ada transaksi draft.'))
  + card('Alur persetujuan', `<div class="flow"><div><b>Staff Finance</b>Input & ajukan</div><div><b>Supervisor</b>Periksa & setujui; posting ke buku besar</div><div><b>Direktur</b>Setujui LK & SPT sebelum lapor</div><div><b>Konsultan</b>Uji pajak, kertas kerja, paraf review</div></div>`);
} });
route('notifikasi', { title: 'Notifikasi & kalender', render() {
  const c = co(), Y = S.year, pos = posisi(c), ob = obligations(c, Y), st = setoran(c, Y);
  const due = [...ob.filter(o => !o.lapor && !o.nihil).map(o => ({ tgl: o.batas, t: `Lapor ${o.spt} masa ${o.masa}`, lewat: o.lewat, go: 'lapor' })), ...st.filter(s => s.kurang > 0).map(s => ({ tgl: s.batas, t: `Setor ${s.jenis} masa ${s.masa} ${Rp(s.kurang)}`, lewat: pos > s.batas, go: 'bayar' }))].sort((a, b) => a.tgl.localeCompare(b.tgl));
  const k = counts(), fk = fakturKeluaran(c, Y).filter(f => f.status === 'Siap unggah'), bp = bupotDibuat(c, Y).filter(b => b.bpmp && !b.dibuat);
  return ph('Notifikasi & kalender', `Posisi tanggal ${fd(pos)} (ubah di Kalender & parameter).`)
  + `<div class="g2">${card('Batas waktu', due.length ? `<div class="tl">${due.map(d => `<div><i style="background:${d.lewat ? 'var(--bad)' : 'var(--blue)'}"></i><div><small>${fd(d.tgl)}</small>${esc(d.t)}</div><div class="row">${d.lewat ? Bd('Lewat', 'bad') : Bd(dDiff(pos, d.tgl) + ' hari lagi', 'info')} <button class="btn s" data-go="${d.go}">Buka</button></div></div>`).join('')}</div>` : '<p class="muted small">Tidak ada batas waktu terbuka.</p>')}
  ${card('Tugas', `<div class="rows"><div><span>Menunggu persetujuan</span><div class="row">${Bd(k.ajuan, k.ajuan ? 'bad' : 'mute')}<button class="btn s" data-go="persetujuan">Buka</button></div></div><div><span>Draft di kotak verifikasi</span><div class="row">${Bd(k.draft, k.draft ? 'warn' : 'mute')}<button class="btn s" data-go="verifikasi">Buka</button></div></div><div><span>Faktur keluaran siap unggah</span><div class="row">${Bd(fk.length, fk.length ? 'info' : 'mute')}<button class="btn s" data-go="faktur">Buka</button></div></div><div><span>Gaji tanpa BPMP PPh 21</span><div class="row">${Bd(bp.length, bp.length ? 'pur' : 'mute')}<button class="btn s" data-go="faktur">Buka</button></div></div></div>`)}</div>`;
} });
