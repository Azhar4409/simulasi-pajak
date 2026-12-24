/* Penghubung: tombol, isian, pencarian, router hash dan mulai aplikasi. */
'use strict';
const $ = s => document.querySelector(s);
const Y_ = () => S.year;
function pj(c) { c.pajak = c.pajak || {}; for (const k of ['nsfp', 'fm', 'bupot', 'bpmp', 'lapor', 'kk', 'sp2dk', 'paraf']) c.pajak[k] = c.pajak[k] || {}; c.pajak.koreksi = c.pajak.koreksi || []; return c.pajak; }
const armed = {};
function confirm2(key, msg) { if (armed[key] && Date.now() - armed[key] < 4000) { delete armed[key]; return true; } armed[key] = Date.now(); toast(msg); return false; }
function tglPendek() { const d = new Date(); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; }
function readFile(input, asUrl) { return new Promise((ok, no) => { const f = input.files && input.files[0]; if (!f) return no(); const r = new FileReader(); r.onload = () => ok({ data: r.result, file: f }); r.onerror = no; asUrl ? r.readAsDataURL(f) : r.readAsText(f); }); }
function readFileBuffer(input) { return new Promise((ok, no) => { const f = input.files && input.files[0]; if (!f) return no(); const r = new FileReader(); r.onload = () => ok({ data: r.result, file: f }); r.onerror = no; r.readAsArrayBuffer(f); }); }
function loadBankExcelBuffer(buf, fileName) {
  if (typeof parseExcelWorkbook !== 'function' || typeof validateBankExcelSheet !== 'function') return toast('Modul Excel belum dimuat.');
  const wb = parseExcelWorkbook(buf, fileName || 'mutasi.xlsx');
  if (!wb.ok) {
    S.bankExcel = { ok: false, fileName: wb.fileName || fileName || '', error: wb.error, sheets: [], sheetIdx: 0, validation: null };
    render();
    return toast(wb.error);
  }
  const B = bankRec(), c = co();
  const sheetIdx = 0;
  const validation = validateBankExcelSheet(wb.sheets[sheetIdx].rows, c, { existingRows: B.rows || [], year: S.year });
  S.bankExcel = { ok: true, format: wb.format, fileName: wb.fileName, sheets: wb.sheets, sheetIdx, validation, ai: null, onlyReview: false };
  render();
  if (!validation.ok) toast(validation.error);
  else toast(`Preview Excel: ${validation.summary.validRows} valid, ${validation.summary.invalidRows} tidak valid, ${validation.summary.duplicateRows} duplikat.`);
}
async function copyText(txt, msg) {
  try { await navigator.clipboard.writeText(txt); toast(msg || 'Tersalin.'); }
  catch (e) { const t = document.createElement('textarea'); t.value = txt; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { } t.remove();
    if (ok) toast(msg || 'Tersalin.'); else modal(`<h3>Salin manual</h3><textarea style="width:100%;height:260px">${esc(txt)}</textarea><div class="row mt">${btn('Tutup', 'closeModal')}</div>`); }
}
function tablesText() { return [...document.querySelectorAll('#content table')].map(tb => [...tb.rows].map(r => [...r.cells].map(c => (c.querySelector('input,select') ? (c.querySelector('input,select').value) : c.innerText).replace(/\s+/g, ' ').trim()).join('\t')).join('\n')).join('\n\n'); }
function rerender() {
  const a = document.activeElement; let sel = null, pos = null;
  if (a && a !== document.body && document.getElementById('content').contains(a)) {
    for (const at of ['id', 'data-k', 'data-flt', 'data-kor', 'data-co', 'data-param']) if (a.getAttribute(at)) { sel = `[${at}="${CSS.escape(a.getAttribute(at))}"]`; break; }
    try { pos = a.selectionStart; } catch (e) { }
  }
  render();
  if (sel) { const b = document.querySelector('#content ' + sel); if (b) { b.focus(); try { if (pos != null) b.setSelectionRange(pos, pos); } catch (e) { } } }
}
function safeErrMsg(err) {
  let raw = '';
  if (err && typeof err === 'object') {
    const msg = err.error && typeof err.error === 'object' ? err.error.message : (err.message || '');
    const code = err.code || (err.error && typeof err.error === 'object' ? err.error.code : '');
    raw = code ? `[${code}] ${msg}` : String(msg || '');
  } else {
    raw = String(err || '');
  }
  if (typeof AIMod !== 'undefined' && AIMod && typeof AIMod.sanitizeErrorText === 'function') {
    const cfg = AIMod.loadConfig();
    return AIMod.sanitizeErrorText(raw, [cfg.geminiKey, cfg.openrouterKey]);
  }
  return raw;
}
async function sampleFn() { try { if (!window.claude || !window.claude.use) return null; return await window.claude.use('sample'); } catch (e) { return null; } }
async function refreshAiStatus() {
  const prev = !!S.aiReady;
  if (typeof AIMod !== 'undefined' && AIMod) {
    const syncReady = AIMod.isReady();
    if (syncReady) {
      S.aiReady = true;
      S.aiImg = true;
    }
    await AIMod.detectBackend();
    const nextReady = AIMod.isReady();
    S.aiReady = nextReady;
    S.aiImg = nextReady;
    if (prev !== nextReady) render();
    if (nextReady) return;
  }
  const s = await sampleFn();
  const next = !!s;
  S.aiReady = next;
  if (s && s.limits) {
    try { const l = await s.limits(); S.aiImg = !!(l && l.images); } catch (e) { }
  }
  if (prev !== next) render();
}

/* ===== aksi tombol ===== */
const ACT = {
  noop() { }, closeModal, go: a => go(a),
  logout() { return window.LegacyAppAdapter && window.LegacyAppAdapter.logout(); },
  scrollForm() { const el = document.getElementById('form-cards'); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth' }); const btn1 = el && el.querySelector('button'); if (btn1 && btn1.focus) btn1.focus(); },
  formReset() { resetForm(); render(); toast('Formulir direset.'); },
  formCancel() { resetForm(); go(S.params.back || 'tambah'); },
  tab(a) { const [k, v] = a.split(':'); S.tab[k] = v; rerender(); },
  tab2(a) { S.tab.fak = 'fk'; go(a); },
  terimaJenis(j) { if (S.form) { S.form.jenis = j; S.form.refs = []; rerender(); } },
  lainJenis(j) { if (S.form) { S.form.jenis = j; rerender(); } },
  fltJenis(j) { S.flt = S.flt || { q: '', jenis: '', st: '', m: '' }; S.flt.jenis = j; rerender(); },
  vsel(id) { S.vsel = id; rerender(); },
  dsel(id) { S.dsel = id; rerender(); },
  menu() { const sd = $('.side'), ap = $('#app'); if (sd) sd.classList.toggle('open'); if (ap) ap.classList.toggle('open'); },
  closeMenu() { const sd = $('.side'), ap = $('#app'); if (sd) sd.classList.remove('open'); if (ap) ap.classList.remove('open'); },
  setUiMode(m) { S.uiMode = m === 'ringkas' ? 'ringkas' : 'lengkap'; saveLocal(); render(); toast(S.uiMode === 'ringkas' ? 'Mode ringkas: menu jurnal, rekonsiliasi fiskal & audit disembunyikan.' : 'Mode lengkap: semua menu tampil.'); },
  toggleGrp(gi) { S.shut = S.shut || {}; S.shut[gi] = !S.shut[gi]; saveLocal(); const sd = document.getElementById('side'); if (sd) sd.innerHTML = sidebar(); },
  toggleTheme() { S.theme = S.theme === 'dark' ? 'light' : 'dark'; if (document.documentElement && document.documentElement.dataset) document.documentElement.dataset.theme = S.theme; S._topKey = ''; saveLocal(); render(); toast(S.theme === 'dark' ? 'Tema gelap aktif.' : 'Tema terang aktif.'); },
  recalc() { const c = co(); if (typeof recalculateCompanyTaxes === 'function') recalculateCompanyTaxes(c, S.year); else c._rev = (c._rev || 1) + 1; render(); toast('Dihitung ulang dari transaksi & aturan pajak terbaru.'); },
  runUji() { ACT.recalc(); },
  saveTrx(a) {
    const F = S.form; if (!F) return;
    if (F.jenis === 'Bayar Pajak') { F.bayar = +F.lines[0].harga || 0; F.lines[0].qty = 1; F.pajak.kap = (PAJAK_SETOR[F.pajak.jenis] || {}).kap || ''; F.lawan = F.lawan || 'Kas Negara'; if (!F.no) F.no = 'BPN-' + (F.pajak.ntpn || F.tgl.replace(/-/g, '')); if (!F.bayar) return toast('Isi jumlah setor.'); F.memo = F.memo || `Setor ${F.pajak.jenis} masa ${F.pajak.masa}`; }
    if (F.jurnal && !F.memo) return toast('Isi keterangan jurnal.');
    saveTrx(F, a === 'draft' ? 'draft' : 'ajukan');
  },
  addLine() { const F = S.form; F.lines.push({ kat: F.lines[0] ? F.lines[0].kat : '', barang: '', qty: 1, harga: 0, diskon: 0 }); rerender(); },
  delLine(i) { const F = S.form; if (F.lines.length > 1) F.lines.splice(+i, 1); rerender(); },
  addProdLine() { S.form.lines.push({ arah: 'pakai', barang: '', qty: 0 }); rerender(); },
  addJLine() { S.form.jurnal.push({ akun: '', d: 0, k: 0 }); rerender(); },
  delJLine(i) { if (S.form.jurnal.length > 2) S.form.jurnal.splice(+i, 1); rerender(); },
  editTrx: id => editTrx(id), viewTrx: id => trxDetail(id),
  approve(id) { const c = co(), t = c.trx.find(x => x.id === id); if (!t || !role().approve) return toast('Hanya Supervisor yang dapat menyetujui.'); const res = postTransaction(c, { ...t, status: 'disetujui' }, { persist: () => saveLocal(true) }); if (!res.ok) return toast(res.msg); closeModal(); commit(`Setujui ${t.jenis} ${t.no || ''}`, { touchNumbers: true }); toast('Disetujui dan diposting.'); },
  submitDraft(id) {
    const c = co(), t = c.trx.find(x => x.id === id); if (!t) return;
    if (t.status !== 'draft') return toast('Hanya transaksi berstatus draft yang dapat diajukan.');
    if (isPeriodClosed(c, t.tgl)) return toast('Periode terkunci.');
    if (t.reversedBy || t.reversalOf) return toast('Transaksi yang sudah dibalik tidak dapat diajukan.');
    const res = postTransaction(c, { ...t, status: 'diajukan' }, { isDraft: false, allowDuplicate: true, persist: () => saveLocal(true) });
    if (!res.ok) return toast(res.msg);
    closeModal();
    commit(`Ajukan ${t.jenis} ${t.no || ''}`, { quiet: true });
    S.tab.ver = 'pengajuan';
    render();
    toast('Transaksi diajukan untuk persetujuan Supervisor.');
  },
  unapprove(id) { const c = co(), t = c.trx.find(x => x.id === id); if (!t) return; if (isPeriodClosed(c, t.tgl)) return toast('Periode terkunci.'); if (t.reversedBy || t.reversalOf) return toast('Transaksi yang sudah dibalik tidak dapat diubah statusnya.'); t.status = 'draft'; closeModal(); commit(`Kembalikan ke draft ${t.jenis} ${t.no || ''}`, { touchNumbers: true }); },
  approveAll() { const c = co(); if (!role().approve) return; const L = c.trx.filter(t => t.status === 'diajukan' && !lockedMonth(c, t.tgl)).map(t => ({ ...t, status: 'disetujui' })); if (!L.length) return toast('Tidak ada transaksi diajukan.'); const res = postBatch(c, L, { persist: () => saveLocal(true) }); if (!res.ok) return toast(res.msg); commit(`Setujui ${res.count} transaksi`, { touchNumbers: true }); toast(res.count + ' transaksi disetujui.'); },
  revTrx(id) { const c = co(); if (!role().approve) return toast('Hanya Supervisor yang dapat membalik transaksi.'); const tgl = ($('#revDate') || {}).value || undefined; if (!confirm2('rev' + id, 'Klik Batalkan sekali lagi untuk membuat jurnal pembalik.')) return; const res = reverseTransaction(c, id, { tgl, by: role().nama, auditMsg: false, persist: () => saveLocal(true) }); if (!res.ok) return toast(res.msg); closeModal(); commit(`Balik ${res.original.jenis} ${res.original.no || ''}`, { touchNumbers: true }); toast('Jurnal pembalik dibuat.'); },
  delTrx(id) { const c = co(), t = c.trx.find(x => x.id === id); if (!t) return; if (isPeriodClosed(c, t.tgl)) return toast('Periode terkunci.'); if (t.reversedBy || t.reversalOf) return toast('Transaksi yang sudah dibalik tidak dapat dihapus.'); if (!confirm2('del' + id, 'Klik Hapus sekali lagi untuk menghapus.')) return; c.trx = c.trx.filter(x => x.id !== id); closeModal(); commit(`Hapus ${t.jenis} ${t.no || ''}`, { touchNumbers: true }); toast('Transaksi dihapus.'); },
  setRole(k) { if (S.coreRequired) return toast('Peran hanya ditentukan oleh akun yang berhasil masuk.'); S.role = k; S._topKey = ''; const rm = document.getElementById('roleMenu'); if (rm) rm.hidden = true; saveLocal(); render(); toast('Peran: ' + ROLES[k].nama); },
  toggleRoleMenu() { if (S.coreRequired) return; const rm = document.getElementById('roleMenu'); if (rm) rm.hidden = !rm.hidden; },

  /* A5 scan */
  scanReset() { resetForm(); S.scanImg = null; S.scanName = ''; render(); },
  scanEdit(scanId) {
    const c = co(), sc = (c.scans || []).find(x => x.id === scanId);
    if (!sc) return toast('Riwayat scan tidak ditemukan.');
    const t = c.trx.find(x => x.id === sc.trxId);
    if (!t || t.status !== 'draft') return toast('Hanya hasil scan berstatus draft yang dapat dikoreksi di sini.');
    S.scanImg = sc.img || null;
    S.scanName = sc.fileName || '';
    S.form = { ...JSON.parse(JSON.stringify(t)), rek: t.statusBayar === 'Belum dibayar' ? '' : (t.rek || '1101-01'), _scanId: sc.id };
    S.formKey = 'scan';
    go('scan');
  },
  scanSave(mode) {
    const c = co(), F = S.form; if (!F) return;
    if (!F.tgl || !F.no || !F.lawan) return toast('Tanggal, nomor nota, dan lawan transaksi wajib diisi.');
    if (!(+F.lines[0].harga > 0)) return toast('Total nota harus lebih dari 0.');
    if (isPeriodClosed(c, F.tgl)) return toast('Periode ' + String(F.tgl).slice(0, 7) + ' sudah dikunci.');
    const editingTrxId = F.id || null, editingScanId = F._scanId || null;
    const noNorm = String(F.no).trim().toLowerCase(), lawanNorm = String(F.lawan).trim().toLowerCase();
    const { _src, _yakin, _scanId, _aiAudit, _fileHash, _provider, _isFallback, _dupHash, ...raw } = F;
    raw.lines = [{ ...raw.lines[0], qty: 1, harga: +raw.lines[0].harga }];
    const tot = calcTrx(c, { ...raw, bayar: 0 }).tot.total;
    if (!editingTrxId) {
      const dupTrx = c.trx.some(x => x.status !== 'dibatalkan' && !x.reversedBy && x.jenis === raw.jenis && String(x.no || '').trim().toLowerCase() === noNorm && String(x.lawan || '').trim().toLowerCase() === lawanNorm);
      const dupScan = (c.scans || []).some(sc => {
        const linked = c.trx.find(x => x.id === sc.trxId && !x.reversedBy && x.status !== 'dibatalkan');
        return linked && String(sc.no || '').trim().toLowerCase() === noNorm && String(sc.lawan || '').trim().toLowerCase() === lawanNorm && sc.tgl === raw.tgl && R(sc.total) === R(tot);
      });
      if (dupTrx || dupScan) return toast('Nota ini sudah pernah disimpan dari hasil scan (duplikat dicegah).');
    }
    if (raw.rek) { raw.bayar = tot; raw.statusBayar = 'Lunas'; } else { raw.bayar = 0; raw.statusBayar = 'Belum dibayar'; raw.rek = '1101-01'; }
    const st = mode === 'draft' ? 'draft' : 'diajukan';
    const trxId = editingTrxId || uid();
    const scanId = editingScanId || ('scan-' + uid());
    const trxObj = { ...raw, id: trxId, scanId, status: st, by: raw.by || role().nama, at: raw.at || new Date().toISOString().slice(0, 16) };
    const res = postTransaction(c, trxObj, { isDraft: st === 'draft', allowDuplicate: !!editingTrxId, persist: () => saveLocal(true) });
    if (!res.ok) return toast(res.msg);
    if (F.lawan && !(c.lawan || []).some(l => l.nama === F.lawan)) {
      c.lawan = c.lawan || [];
      c.lawan.push({ nama: F.lawan, peran: F.jenis === 'Penjualan' ? 'Pelanggan' : 'Pemasok', jenisId: 'Other ID', id: '', pkp: 'Tidak', pemungut: 'Bukan Pemungut', termin: 0 });
    }
    c.scans = c.scans || [];
    const rec = {
      id: scanId,
      at: new Date().toISOString().slice(0, 16),
      by: role().nama,
      fileName: S.scanName || (S.scanImg ? 'foto-nota.png' : 'dokumen-manual'),
      img: S.scanImg || '',
      rawText: '',
      fileHash: _fileHash || '',
      provider: _provider || '',
      anomaly: (_aiAudit && _aiAudit.anomaly) || '',
      trxId: trxObj.id,
      jenis: trxObj.jenis,
      no: trxObj.no,
      tgl: trxObj.tgl,
      lawan: trxObj.lawan,
      total: tot
    };
    const sIdx = c.scans.findIndex(x => x.id === scanId);
    if (sIdx >= 0) c.scans[sIdx] = rec; else c.scans.unshift(rec);
    resetForm(); S.scanImg = null; S.scanName = '';
    commit(`Scan nota ${trxObj.no} (${st})`, { quiet: true, touchNumbers: false });
    toast(st === 'draft' ? 'Hasil scan disimpan sebagai draft.' : 'Hasil scan diajukan ke Kotak Verifikasi.');
    S.tab.ver = st === 'draft' ? 'draft' : 'pengajuan';
    go('verifikasi');
  },
  aiConfigModal() {
    if (typeof AIMod === 'undefined' || !AIMod) return toast('Modul AI belum dimuat.');
    const cfg = AIMod.loadConfig();
    const srv = AIMod.getServerStatus();
    const srvText = srv && srv.providers
      ? `Server lokal (.env) aktif (Direkomendasikan): Gemini ${srv.providers.gemini ? 'aktif' : 'kosong'}, OpenRouter ${srv.providers.openrouter ? 'aktif' : 'kosong'}.`
      : 'Server lokal (.env) belum terdeteksi. Mode yang direkomendasikan adalah menjalankan `node server.js` dengan file `.env`.';
    const gemPh = cfg.geminiKey ? 'Tersimpan di browser (isi untuk mengganti)' : 'AIza...';
    const orPh = cfg.openrouterKey ? 'Tersimpan di browser (isi untuk mengganti)' : 'sk-or-...';
    modal(`<h3>Pengaturan AI (SmartProcure Engine)</h3>
    <div class="note small">${esc(srvText)}</div>
    <div class="note w small mt"><b>Peringatan Keamanan Mode Browser Langsung:</b> Menyimpan API Key di <code>localStorage</code> browser berisiko terhadap XSS, ekstensi browser, atau akses perangkat bersama, dan <b>tidak aman untuk penggunaan produksi</b>. Key tidak pernah disimpan ke source code atau log, dan dapat dihapus kapan saja melalui tombol <b>Hapus API Key</b>.</div>
    <div class="form mt">
      ${fld('Provider utama', `<select id="aiCfgProv">${opts([['gemini', 'Google Gemini (Default)'], ['openrouter', 'OpenRouter AI (Multi-Model)']], cfg.provider)}</select>`)}
      ${fld('Mode koneksi', `<select id="aiCfgMode">${opts([['auto', 'Otomatis: Server Lokal (.env) lalu Browser (Direkomendasikan)'], ['server', 'Hanya Server Lokal (.env) — Direkomendasikan'], ['browser', 'Hanya Browser (API Key lokal, non-produksi)']], cfg.mode)}</select>`)}
      ${fld('Gemini API Key (opsional untuk mode browser)', `<input id="aiCfgGemKey" type="password" value="" autocomplete="off" spellcheck="false" placeholder="${esc(gemPh)}">`)}
      ${fld('Model Gemini', `<input id="aiCfgGemModel" value="${esc(cfg.geminiModel)}" placeholder="gemini-2.5-flash">`)}
      ${fld('OpenRouter API Key (opsional untuk mode browser)', `<input id="aiCfgOrKey" type="password" value="" autocomplete="off" spellcheck="false" placeholder="${esc(orPh)}">`)}
      ${fld('Model OpenRouter Vision', `<input id="aiCfgOrModel" value="${esc(cfg.openrouterModel)}" placeholder="openrouter/free">`)}
    </div>
    <p class="small muted mt">Transparansi privasi: Gambar nota dan pertanyaan pajak hanya dikirim ke provider AI eksternal (Google Gemini / OpenRouter) saat Anda menekan tombol AI. Jika provider utama gagal, sistem otomatis fallback ke provider cadangan.</p>
    <div class="row mt">${btn('Simpan', 'aiConfigSave', null, 'p')}${btn('Hapus API Key', 'aiConfigClear', null, 's d')}${btn('Tutup', 'closeModal')}</div>`);
  },
  aiConfigSave() {
    if (typeof AIMod === 'undefined' || !AIMod) return;
    const prev = AIMod.loadConfig();
    const gemInput = String((($('#aiCfgGemKey') || {}).value) || '').trim();
    const orInput = String((($('#aiCfgOrKey') || {}).value) || '').trim();
    AIMod.saveConfig({
      provider: ($('#aiCfgProv') || {}).value,
      mode: ($('#aiCfgMode') || {}).value,
      geminiKey: gemInput || prev.geminiKey,
      geminiModel: ($('#aiCfgGemModel') || {}).value,
      openrouterKey: orInput || prev.openrouterKey,
      openrouterModel: ($('#aiCfgOrModel') || {}).value
    });
    S.aiReady = AIMod.isReady();
    S.aiImg = S.aiReady;
    closeModal();
    render();
    toast('Pengaturan AI disimpan.');
    refreshAiStatus();
  },
  aiConfigClear() {
    if (typeof AIMod === 'undefined' || !AIMod) return;
    AIMod.clearKeys();
    S.aiReady = AIMod.isReady();
    S.aiImg = S.aiReady;
    closeModal();
    render();
    toast('API Key browser dihapus.');
  },
  async scanAI() {
    if (S.aiBusy) return;
    if (!S.scanImg) return toast('Unggah foto nota terlebih dahulu.');
    const c = co(), F = S.form, kats = { Biaya: catsOf(c, 'Biaya'), 'Pembelian Barang': catsOf(c, 'Pembelian Barang'), Penjualan: catsOf(c, 'Penjualan'), 'Pendapatan Lain': catsOf(c, 'Pendapatan Lain') };
    const catNames = Object.fromEntries(Object.entries(kats).map(([k, v]) => [k, v.map(x => x.kat)]));

    if (typeof AIMod !== 'undefined' && AIMod && AIMod.isReady()) {
      const cfg = AIMod.loadConfig();
      const fileHash = await AIMod.computeDataUrlHash(S.scanImg);
      const dupHash = !!(fileHash && (c.scans || []).some(sc => {
        const linked = c.trx.find(x => x.id === sc.trxId && !x.reversedBy && x.status !== 'dibatalkan');
        return linked && sc.fileHash && sc.fileHash === fileHash;
      }));
      if (dupHash) toast('Peringatan: Foto nota ini identik (hash SHA-256) dengan scan sebelumnya.');

      S.aiBusy = true;
      render();
      toast(`AI (${cfg.provider === 'openrouter' ? 'OpenRouter' : 'Gemini'}) sedang membaca & mengaudit nota…`);
      try {
        const res = await AIMod.scanNota({
          dataUrl: S.scanImg,
          fileName: S.scanName,
          categories: catNames,
          year: S.year,
          companyContext: { nama: c.nama, sektor: c.sektor, pkp: c.pkp !== false },
          provider: cfg.provider
        });
        Object.assign(F, {
          tgl: res.tgl || F.tgl,
          no: res.no || F.no,
          lawan: res.lawan || F.lawan,
          jenis: kats[res.jenis] ? res.jenis : F.jenis,
          memo: res.memo || F.memo,
          _yakin: +res.yakin || 80,
          _provider: res.usedProvider || cfg.provider,
          _isFallback: !!res.isFallback,
          _fileHash: res.fileHash || fileHash || '',
          _dupHash: dupHash,
          _aiAudit: {
            confidence: res.confidence || 'MEDIUM',
            anomaly: res.anomaly || 'Tidak ditemukan anomali.',
            financial: res.financial || null,
            itemCount: Array.isArray(res.items) ? res.items.length : 0,
            npwp: res.npwp || ''
          },
          rek: res.lunas === false ? '' : F.rek || '1101-01'
        });
        const validKats = kats[F.jenis] || [];
        const pickedKat = (validKats.find(x => x.kat === res.kat) || validKats[0] || { kat: '' }).kat;
        F.lines = [{ kat: pickedKat, qty: 1, harga: +res.total || 0 }];
        toast(`Hasil baca selesai (${res.usedProvider}${res.isFallback ? ', fallback' : ''}). Periksa sebelum mengajukan.`);
      } catch (e) {
        toast('Gagal membaca nota: ' + safeErrMsg(e));
      } finally {
        S.aiBusy = false;
        render();
      }
      return;
    }

    const sample = await sampleFn(); if (!sample) { S.aiReady = false; return toast('AI belum dikonfigurasi. Klik Pengaturan AI atau isi secara manual.'); }
    const prompt = `Baca nota berikut dan kembalikan HANYA JSON {"tgl":"YYYY-MM-DD","no":"","lawan":"","jenis":"Biaya|Pembelian Barang|Penjualan|Pendapatan Lain","kat":"","total":0,"lunas":true,"memo":"","yakin":0-100}. Pilih kat dari daftar untuk jenis yang dipilih: ${JSON.stringify(catNames)}. Tahun default ${S.year}. Nota ada di gambar terlampir.`;
    toast('Claude sedang membaca nota…');
    try {
      const opt = { modelTier: 'quick' };
      const lim = await sample.limits(); if (!lim.images) return toast('Baca foto belum tersedia di sini.'); opt.images = [await (await fetch(S.scanImg)).blob()];
      const j = await sample.json(prompt, opt);
      Object.assign(F, { tgl: normDate(j.tgl) || F.tgl, no: j.no || F.no, lawan: j.lawan || F.lawan, jenis: kats[j.jenis] ? j.jenis : F.jenis, memo: j.memo || F.memo, _yakin: +j.yakin || 80, rek: j.lunas === false ? '' : F.rek || '1101-01' });
      F.lines = [{ kat: (kats[F.jenis].find(x => x.kat === j.kat) || kats[F.jenis][0]).kat, qty: 1, harga: +j.total || 0 }];
      render(); toast('Hasil baca sudah diisi. Periksa sebelum mengajukan.');
    } catch (e) { toast(e && e.code === 'not_granted' ? 'Izin AI belum diberikan.' : 'Gagal membaca nota: ' + ((e && e.message) || '')); }
  },

  /* A6 bank */
  bankReset() { const c = co(), rek = S.params.rek || '1101-02'; if (c.bank) delete c.bank[rek + '|' + S.year]; S.bankExcel = null; commit('Reset mutasi bank ' + rek); toast('Mutasi bank direset.'); },
  bankExcelCancel() { S.bankExcel = null; render(); },
  bankExcelCommit() {
    if (!S.bankExcel || !S.bankExcel.ok || !S.bankExcel.validation || !S.bankExcel.validation.ok) return toast('Tidak ada data Excel valid untuk disimpan.');
    if (typeof commitBankExcelImport !== 'function') return toast('Modul Excel belum dimuat.');
    const c = co(), rek = S.params.rek || '1101-02';
    const res = commitBankExcelImport(c, rek, S.year, S.bankExcel.validation);
    if (!res.ok) return toast(res.msg || 'Gagal menyimpan mutasi Excel.');
    S.bankExcel = null;
    commit(`Impor Excel mutasi bank ${rek} (${res.added} baris)`);
    toast(`${res.added} transaksi mutasi bank disimpan.`);
  },
  async bankExcelAnalyze(mode) {
    if (S.bankAiBusy) return;
    if (!S.bankExcel || !S.bankExcel.ok || !S.bankExcel.validation || !S.bankExcel.validation.ok) return toast('Unggah dan preview file Excel terlebih dahulu.');
    if (typeof AIMod === 'undefined' || !AIMod || !AIMod.isReady()) return toast('AI belum dikonfigurasi. Klik Pengaturan AI untuk mengisi API Key atau jalankan server lokal (.env).');
    if (typeof getBankCoaCatalog !== 'function') return toast('Modul Excel belum dimuat.');

    const c = co();
    const allRows = S.bankExcel.validation.rows || [];
    const targetRows = allRows.filter(r => {
      if (!r || r.status === 'duplicate') return false;
      if (!((+r.masuk || 0) > 0 || (+r.keluar || 0) > 0)) return false;
      if (mode === 'uncat') return !r.rincianCode || !r.akunLKCode || r.status === 'invalid';
      return true;
    });
    if (!targetRows.length) {
      return toast(mode === 'uncat' ? 'Semua transaksi sudah memiliki akun kategori.' : 'Tidak ada transaksi yang dapat dianalisis.');
    }

    const cfg = AIMod.loadConfig();
    const coa = getBankCoaCatalog(c);
    const payloadRows = targetRows.map(r => ({
      row_id: r.rowId || ('r-' + r.line),
      no: r.no,
      bulan: r.bulan,
      keterangan: r.originalKeterangan || r.keterangan,
      masuk: r.masuk,
      keluar: r.keluar,
      kurs: r.kurs
    }));

    S.bankAiBusy = true;
    render();
    toast(`AI (${cfg.provider === 'openrouter' ? 'OpenRouter' : 'Gemini'}) sedang menganalisis ${payloadRows.length} transaksi mutasi…`);
    try {
      const res = await AIMod.analyzeBankMutations({
        rows: payloadRows,
        coa,
        sektor: c.sektor,
        pkp: c.pkp !== false,
        provider: cfg.provider
      });
      const prevAi = S.bankExcel.ai || { byRowId: {}, selected: {}, decisions: {}, manualCode: {} };
      const byRowId = { ...(prevAi.byRowId || {}) };
      const selected = { ...(prevAi.selected || {}) };
      const decisions = { ...(prevAi.decisions || {}) };
      const manualCode = { ...(prevAi.manualCode || {}) };
      for (const it of (res.items || [])) {
        byRowId[it.row_id] = it;
        decisions[it.row_id] = 'pending';
        selected[it.row_id] = false;
        if (it.recommended_account_code && !manualCode[it.row_id]) {
          manualCode[it.row_id] = it.recommended_account_code;
        }
      }
      S.bankExcel.ai = {
        byRowId,
        selected,
        decisions,
        manualCode,
        usedProvider: res.usedProvider,
        isFallback: !!res.isFallback,
        model: res.model || '',
        batches: res.batches || 1
      };
      toast(`Analisis AI selesai (${res.usedProvider}${res.isFallback ? ', fallback' : ''}): ${(res.items || []).length} transaksi ditinjau.`);
    } catch (e) {
      toast('Gagal menganalisis mutasi dengan AI: ' + safeErrMsg(e) + ' (import manual tetap dapat dilanjutkan).');
    } finally {
      S.bankAiBusy = false;
      render();
    }
  },
  bankAiToggleReview() {
    if (!S.bankExcel) return;
    S.bankExcel.onlyReview = !S.bankExcel.onlyReview;
    render();
  },
  bankAiAccept(rowId) {
    if (!S.bankExcel || !S.bankExcel.ai || !S.bankExcel.validation) return;
    const aiState = S.bankExcel.ai;
    const item = (aiState.byRowId || {})[rowId];
    const row = (S.bankExcel.validation.rows || []).find(r => (r.rowId || ('r-' + r.line)) === rowId);
    if (!row || !item) return;
    const chosenCode = (aiState.manualCode || {})[rowId] || item.recommended_account_code;
    if (!chosenCode) return toast('Pilih akun COA secara manual terlebih dahulu sebelum menerima.');
    const c = co();
    const res = applyBankRecommendationToRow(row, c, {
      rincianCode: chosenCode,
      normalizedDescription: item.normalized_description,
      aiMeta: item
    });
    if (!res.ok) return toast(res.error || 'Gagal menerapkan akun.');
    const B = bankRec();
    S.bankExcel.validation = revalidateBankExcelRows(S.bankExcel.validation.rows, c, B.rows || []);
    aiState.decisions[rowId] = 'accepted';
    aiState.selected[rowId] = false;
    render();
    toast(`Rekomendasi diterapkan ke baris ${row.no}.`);
  },
  bankAiIgnore(rowId) {
    if (!S.bankExcel || !S.bankExcel.ai) return;
    S.bankExcel.ai.decisions[rowId] = 'ignored';
    S.bankExcel.ai.selected[rowId] = false;
    render();
  },
  bankAiApplySelected() {
    if (!S.bankExcel || !S.bankExcel.ai || !S.bankExcel.validation) return;
    const aiState = S.bankExcel.ai;
    const c = co();
    let applied = 0, skipped = 0;
    for (const row of (S.bankExcel.validation.rows || [])) {
      const rid = row.rowId || ('r-' + row.line);
      if (!aiState.selected[rid]) continue;
      const item = (aiState.byRowId || {})[rid];
      const chosenCode = (aiState.manualCode || {})[rid] || (item && item.recommended_account_code);
      if (!item || !chosenCode) { skipped += 1; continue; }
      const res = applyBankRecommendationToRow(row, c, {
        rincianCode: chosenCode,
        normalizedDescription: item.normalized_description,
        aiMeta: item
      });
      if (res.ok) {
        aiState.decisions[rid] = 'accepted';
        aiState.selected[rid] = false;
        applied += 1;
      } else {
        skipped += 1;
      }
    }
    if (!applied && !skipped) return toast('Centang minimal satu baris rekomendasi untuk diterapkan.');
    const B = bankRec();
    S.bankExcel.validation = revalidateBankExcelRows(S.bankExcel.validation.rows, c, B.rows || []);
    render();
    toast(`${applied} rekomendasi diterapkan${skipped ? `, ${skipped} dilewati (akun kosong/tidak valid)` : ''}.`);
  },
  bankAiRevertOriginal() {
    if (!S.bankExcel || !S.bankExcel.ok || !S.bankExcel.sheets.length) return;
    const B = bankRec();
    const idx = S.bankExcel.sheetIdx || 0;
    S.bankExcel.validation = validateBankExcelSheet(S.bankExcel.sheets[idx].rows, co(), { existingRows: B.rows || [], year: S.year });
    S.bankExcel.ai = null;
    S.bankExcel.onlyReview = false;
    render();
    toast('Preview dikembalikan ke data asli file Excel.');
  },
  bankSkip(i) { const B = bankRec(); B.abaikan = B.abaikan || {}; B.abaikan[i] = true; commit('Abaikan baris mutasi ' + (+i + 1)); },
  bankDone() { const B = bankRec(); B.done = true; B.at = new Date().toISOString().slice(0, 16); commit('Ajukan rekonsiliasi bank ' + (S.params.rek || '1101-02')); toast('Rekonsiliasi diajukan.'); },
  bankNew(i) {
    const c = co(), rek = S.params.rek || '1101-02', B = bankRec(), cm = B.colMap || { tgl: 0, ket: 1, debit: 2, kredit: 3 };
    const rawAll = parseCSV(B.csv).filter(r => r.some(x => x));
    const hasHeader = rawAll.length > 0 && !normDate(rawAll[0][cm.tgl]);
    const dataRows = hasHeader ? rawAll.slice(1) : rawAll;
    const x = dataRows[+i]; if (!x) return toast('Baris mutasi tidak valid.');
    const kat = ($('#bk' + i) || {}).value, de = numID(x[cm.debit]), kr = numID(x[cm.kredit]), tgl = normDate(x[cm.tgl]), ket = String(x[cm.ket] || '').trim();
    const no = 'BANK-' + tgl.replace(/-/g, '') + '-' + Math.abs(kr - de) + '-' + i;
    if (c.trx.some(t => t.no === no && t.status !== 'dibatalkan' && !t.reversedBy)) return toast('Transaksi mutasi baris ini sudah pernah dibuat.');
    const t = de ? { jenis: 'Biaya', tgl, no, lawan: rekName(c, rek), ppn: 'NONE', lines: [{ kat, qty: 1, harga: de }], bayar: de, rek, statusBayar: 'Lunas', memo: ket }
      : { jenis: 'Pendapatan Lain', tgl, no, lawan: rekName(c, rek), ppn: 'NONE', lines: [{ kat, qty: 1, harga: kr }], bayar: kr, rek, memo: ket };
    S.params.back = 'bank'; const keep = S.params.rek; saveTrx(t, 'ajukan'); S.params.rek = keep; render();
  },
  glReset() { S.gl = { sumber: (S.gl && S.gl.sumber) || 'Excel', csv: '' }; render(); toast('Data CSV GL direset.'); },
  glImport() {
    const c = co(), g = S.gl || {};
    const res = importGLBatch(c, g.csv, g.sumber, { status: S.coreRequired ? 'diajukan' : role().approve ? 'disetujui' : 'diajukan', by: role().nama, persist: () => saveLocal(true) });
    if (!res.ok) return toast(res.msg);
    S.gl = { sumber: g.sumber, csv: '' }; commit(`Impor GL ${res.count} jurnal`, { touchNumbers: true }); toast(res.count + ' jurnal diimpor.');
  },
  opnameSave() { const c = co(), Y = S.year; c.opname = c.opname || {}; const op = c.opname[Y] = c.opname[Y] || { tgl: `${Y}-12-31`, rows: {} }; op.disetujui = role().approve; op.diajukan = true; commit('Stok opname ' + Y + (op.disetujui ? ' disetujui' : ' diajukan'), { touchNumbers: op.disetujui }); toast(op.disetujui ? 'Stok opname disetujui; JP-02/JP-03 diperbarui.' : 'Diajukan ke Supervisor.'); },
  lkAjukan() { const c = co(); c.lk = c.lk || {}; c.lk[S.year] = { at: new Date().toISOString().slice(0, 16).replace('T', ' '), by: role().nama }; commit('Ajukan LK ' + S.year + ' ke Direktur'); toast('LK diajukan ke Direktur.'); },
  approveOpeningBalance() {},
  lockOpeningBalance() {},
  reopenOpeningBalance() {},
  lockMonth(m) { const c = co(); if (!role().approve) return toast('Hanya Supervisor yang dapat mengunci/membuka periode.'); c.closed = c.closed || {}; if (c.closed[m]) delete c.closed[m]; else c.closed[m] = new Date().toISOString().slice(0, 10); commit((c.closed[m] ? 'Kunci' : 'Buka kunci') + ' periode ' + m); },
  closeYear(y) { const c = co(); if (!role().approve) return toast('Hanya Supervisor yang dapat menutup tahun buku.'); const res = closeFiscalYear(c, +y, { by: role().nama }); if (!res.ok) return toast(res.msg); commit(res.alreadyClosed ? '' : `Tutup tahun buku ${y}`); toast(res.alreadyClosed ? `Tahun ${y} sudah ditutup.` : `Tahun buku ${y} berhasil ditutup.`); },
  reopenYear(y) { const c = co(); if (!role().approve) return toast('Hanya Supervisor yang dapat membuka tahun buku.'); reopenFiscalYear(c, +y); commit(`Buka kembali tahun buku ${y}`); toast(`Tahun buku ${y} dibuka kembali.`); },
  bbAkun4(code) { const fromM = +(S.params.fromM || 1), toM = Math.max(fromM, +(S.params.toM || 12)), r = computePeriod(co(), S.year, fromM, toM), a = r.tb.find(x => x.akun.startsWith(code)); if (!a) return toast('Belum ada mutasi di akun ' + code); S.tab.lap = 'bb'; S.params.akun = a.akun; S.params.akun4 = code; render(); },
  bb(akun) { S.tab.lap = 'bb'; S.params.akun = akun; render(); },
  goAsetBuy() { S.form = { jenis: 'Pembelian Aset', tgl: defDate(), no: '', lawan: '', ppn: 'NL', lines: [{ kat: (catsOf(co(), 'Pembelian Aset')[0] || {}).kat || '', barang: '', qty: 1, harga: 0, residu: '', tahun: '' }], rek: '1101-02', bayar: 0, carabayar: 'tunai' }; S.formKey = 'lain:new'; go('lain', { back: 'laporan' }); },
  asetDetail(id) { asetDetailModal(id); },
  asetRevise(id) {
    const c = co(), rev = { tgl: ($('#revTgl') || {}).value || `${S.year}-01-01`, sisaBulan: +($('#revBulan') || {}).value || 0, residu: ($('#revResidu') || {}).value };
    const res = reviseAssetEstimate(c, id, rev, { persist: () => saveLocal(true) });
    if (!res.ok) return toast(res.msg);
    commit(`Revisi estimasi aset ${res.aset.nama} (${rev.sisaBulan} bln)`, { quiet: true, touchNumbers: true });
    toast('Revisi estimasi disimpan.'); asetDetailModal(id); render();
  },
  asetSell(id) {
    const c = co(), a = asetList(c).find(x => x.id === id); if (!a) return;
    closeModal();
    S.form = { jenis: 'Penjualan Aset', asetId: id, tgl: defDate(), no: '', lawan: '', ppn: 'NL', lines: [{ kat: 'Penjualan Aset Tetap', barang: a.nama, qty: 1, harga: 0 }], rek: '1101-02', bayar: 0, carabayar: 'tunai' };
    S.formKey = 'lain:new'; go('lain', { back: 'laporan' });
  },
  goSettle(jenis) { S.form = { jenis, tgl: defDate(), no: '', lawan: '', kat: 'Pelunasan', rek: '1101-02', refs: [] }; S.formKey = 'terima:new'; go('terima', { back: 'laporan' }); },
  settleInv(arg) {
    const [side, lawan, no] = String(arg || '').split('|'), jenis = side === 'piutang' ? 'Terima Pelunasan Penjualan' : 'Bayar Utang Pembelian';
    closeModal();
    const o = openItems(co(), side).find(x => x.lawan === lawan && x.no === no);
    S.form = { jenis, tgl: defDate(), no: '', lawan, kat: 'Pelunasan', rek: '1101-02', refs: o ? [{ no, on: true, bayar: o.sisa, potongan: 0, _init: 1 }] : [] };
    S.formKey = 'terima:new'; go('terima', { back: 'laporan' });
  },
  invDetail(arg) { const [side, lawan, no] = String(arg || '').split('|'); invDetailModal(side, lawan, no); },
  goStokAdj() { closeModal(); S.form = { jenis: 'Penyesuaian Persediaan', tgl: defDate(), no: '', ppn: 'NONE', lines: [{ arah: 'kurang', barang: '', qty: 1 }] }; S.formKey = 'lain:new'; go('lain', { back: 'laporan' }); },
  stokDetail(nama) { stokDetailModal(nama); },
  copyTable() { copyText(tablesText(), 'Tabel tersalin; tempel ke Excel.'); },

  /* pajak */
  sptGo(m) { S.params.m = m; render(); },
  xmlFaktur() {
    const c = co();
    if (typeof buildCoretaxFakturXML === 'function') {
      const res = buildCoretaxFakturXML(c, S.year);
      if (!res.ok) { commit('Validasi XML Coretax gagal', { quiet: true }); return toast(res.errors[0] || 'Validasi XML Coretax gagal.'); }
      commit(`Ekspor XML Faktur Coretax v${res.version} (${res.count} faktur)`, { quiet: true });
      return copyText(res.xml, `XML v${res.version} (${res.count} faktur) lolos validasi & tersalin. Impor manual di Coretax DJP.`);
    }
    const L = fakturKeluaran(c, S.year).filter(f => f.status === 'Siap unggah'); if (!L.length) return toast('Tidak ada faktur berstatus Siap unggah.');
    const x = s => esc(s);
    const xml = `<?xml version="1.0" encoding="utf-8"?>\n<TaxInvoiceBulk>\n  <TIN>${x(c.npwp)}</TIN>\n  <ListOfTaxInvoice>\n${L.map(f => `    <TaxInvoice>\n      <TaxInvoiceDate>${f.tgl}</TaxInvoiceDate>\n      <TaxInvoiceOpt>Normal</TaxInvoiceOpt>\n      <TrxCode>${f.kode}</TrxCode>\n      <RefDesc>${x(f.no)}</RefDesc>\n      <BuyerTin>${x(f.npwp)}</BuyerTin>\n      <BuyerName>${x(f.pembeli)}</BuyerName>\n      <ListOfGoodService>\n${(f.items || []).map(b => `        <GoodService>\n          <Opt>${x(b.tipe || 'A')}</Opt>\n          <Code>${x(b.kode || '000000')}</Code>\n          <Name>${x(b.nama)}</Name>\n          <Price>${b.harga}</Price>\n          <Qty>${b.qty}</Qty>\n          <TotalDiscount>${b.diskon || 0}</TotalDiscount>\n          <TaxBase>${b.dpp}</TaxBase>\n          <OtherTaxBase>${b.dppNL}</OtherTaxBase>\n          <VATRate>${b.rate || f.rate || 12}</VATRate>\n          <VAT>${b.ppn}</VAT>\n        </GoodService>`).join('\n')}\n      </ListOfGoodService>\n    </TaxInvoice>`).join('\n')}\n  </ListOfTaxInvoice>\n</TaxInvoiceBulk>`;
    copyText(xml, `XML ${L.length} faktur tersalin. Simpan sebagai .xml lalu impor di Coretax.`);
  },
  fkCancel(no) {
    if (!confirm2('fkc:' + no, `Klik Batal sekali lagi untuk membatalkan faktur ${no}.`)) return;
    const res = cancelFakturKeluaran(co(), no, 'Pembatalan faktur keluaran', { by: role().nama });
    if (!res.ok) return toast(res.msg);
    commit(`Batalkan faktur ${no}`, { touchNumbers: true }); toast(`Faktur ${no} dibatalkan.`);
  },
  fkReplace(no) {
    const res = replaceFakturKeluaran(co(), no, { reason: 'Penerbitan faktur pengganti' }, { by: role().nama });
    if (!res.ok) return toast(res.msg);
    commit(`Faktur pengganti ${no} (rev ${res.meta.rev})`, { touchNumbers: true }); toast(`Faktur ${no} ditandai Pengganti.`);
  },
  fkRestore(no) {
    const res = restoreFakturKeluaran(co(), no, 'Pemulihan faktur', { by: role().nama });
    if (!res.ok) return toast(res.msg);
    commit(`Pulihkan faktur ${no}`, { touchNumbers: true }); toast(`Faktur ${no} dipulihkan.`);
  },
  filingStep(arg) {
    const [key, nextStatus] = String(arg || '').split('|');
    const c = co(), cur = getFilingRecord(c, key);
    const res = transitionFilingStatus(c, S.year, key, nextStatus, { tgl: cur.tgl, bpe: cur.bpe, confirmRef: cur.bpe, by: role().nama });
    if (!res.ok) return toast(res.msg);
    commit(`Status SPT ${key} → ${nextStatus}`); toast(`SPT ${key} berstatus ${nextStatus}.`);
  },
  filingAmend(key) {
    if (!confirm2('famd:' + key, `Klik Pembetulan sekali lagi untuk membuat SPT Pembetulan ${key}.`)) return;
    const res = createFilingAmendment(co(), key, 'Pembetulan SPT', role().nama);
    if (!res.ok) return toast(res.msg);
    commit(`Buat Pembetulan ke-${res.record.pembetulan} ${key}`); toast(`Pembetulan ke-${res.record.pembetulan} siap.`);
  },
  lapAll(a) { S.tab.lapAll = a === '1'; render(); },
  lapFilter(j) { S.tab.lapFlt = j; render(); },
  bayarFilter(j) { S.tab.bayarFlt = j; render(); },
  paraf(a) { const c = co(), [i, f] = a.split('|'), P = pj(c).paraf; P[i] = P[i] || {}; const me = role().nama.split(' ')[0];
    if (f === 'review' && (P[i].dibuat || '').startsWith(me)) return toast('Pereview harus orang lain dari pembuat. Ganti peran di kanan atas.');
    P[i][f] = `${me} · ${tglPendek()}`; commit(`Paraf ${f === 'review' ? 'review' : 'dibuat'} ${i}`); },
  parafReset(i) { const c = co(), p = pj(c).paraf[i]; if (p && p.review && !role().approve) return toast('Kertas kerja sudah direview; hanya Supervisor yang dapat mereset.'); delete pj(c).paraf[i]; commit('Reset paraf ' + i); },
  parafUji() { ACT.paraf('U-1..U-4|dibuat'); toast('Diparaf dan diajukan untuk review (lihat Kertas kerja).'); },
  parafFiskal() { ACT.paraf('F-1/F-2|dibuat'); toast('Rekonsiliasi fiskal diajukan untuk review.'); },
  badanAjukan() { ACT.paraf('F-3|dibuat'); toast('Draft SPT Badan diajukan ke Direktur.'); },
  bayarPick(a) { const [j, m, v] = a.split('|'); const F = S.form; F.pajak.jenis = j; F.pajak.masa = m; F.pajak.kap = (PAJAK_SETOR[j] || {}).kap; F.lines[0].harga = +v; render(); },
  telusur(a) { const [p, m] = a.split('|'); go('telusur', { pos: p, m }); },
  telJenis(j) { S.form.jenis = j; rerender(); },
  telSave(key) { const c = co(), N = S.form || {}; if (!N.jenis) return toast('Pilih jenis penjelasan.'); pj(c).kk[key] = { status: 'Dijelaskan', jenis: N.jenis, catatan: N.catatan || '', tl: N.tl || {}, by: role().nama }; resetForm(); commit('Jelaskan selisih ekualisasi ' + key, { quiet: true }); toast('Pos ditandai Dijelaskan.'); go('ekualisasi'); },
  sp2dkDraft() {
    const c = co(), s = sp2dk(c, S.year), L = s.L.filter(x => x.on);
    S.sp2dkText = `Nomor: …/…/${S.year + 1}\nHal: Tanggapan atas SP2DK Nomor …\n\nKepada Yth. Kepala KPP …\n\nDengan hormat, kami ${c.nama} (NPWP ${c.npwp || '…'}) menyampaikan penjelasan atas data/keterangan tahun pajak ${S.year} sebagai berikut:\n\n` +
      L.map((x, i) => `${i + 1}. ${x.ind}\n   Nilai: Rp${fmt(typeof x.sel === 'number' ? x.sel : x.pot)}.\n   Penjelasan: ${x.note.catatan || '(isi penjelasan di tabel indikasi)'}\n   Dokumen terlampir: ${x.doc}`).join('\n\n') +
      `\n\nDemikian penjelasan kami. Atas perhatian Bapak/Ibu kami ucapkan terima kasih.\n\nHormat kami,\n${c.nama}`;
    render(); toast('Draft jawaban dibuat di bawah tabel.');
  },
  korAdd() { const c = co(), K = S.kor || {}; if (!K.uraian || !(+K.pos || +K.neg)) return toast('Isi uraian dan jumlah positif/negatif.'); pj(c).koreksi.push({ ...K, pos: +K.pos || 0, neg: +K.neg || 0, tahun: S.year }); S.kor = null; commit('Tambah koreksi fiskal ' + K.uraian, { touchNumbers: true }); },
  korDel(i) { const c = co(), L = pj(c).koreksi, idx = L.map((x, j) => +x.tahun === S.year ? j : -1).filter(j => j >= 0)[+i]; if (idx == null) return; const [x] = L.splice(idx, 1); commit('Hapus koreksi fiskal ' + x.uraian, { touchNumbers: true }); },
  copyBadan() { const c = co(), pb = pphBadan(c, S.year); copyText([`Draft SPT Tahunan PPh Badan ${S.year} – ${c.nama}`, `Peredaran bruto\t${pb.peredaran}`, `Laba (rugi) fiskal\t${pb.fiskal}`, `Kompensasi kerugian\t${pb.komp}`, `PKP\t${pb.pkp}`, `PPh terutang\t${pb.terutang}`, `Kredit pajak\t${pb.kredit}`, `PPh 29\t${pb.kb}`].join('\n'), 'Draft SPT tersalin.'); },

  /* AI asisten */
  chatNew() { S.chat = []; S.askDraft = ''; render(); },
  async ask() {
    if (S.aiAskBusy) return;
    const q = ($('#askQ') || {}).value || ''; if (!q.trim()) return toast('Tulis pertanyaan dulu.');
    S.aiAskBusy = true;
    S.chat = S.chat || []; S.chat.push({ r: 'u', t: q }); S.askDraft = '';
    const c = co();
    const sys = `Anda asisten pajak Indonesia untuk aplikasi pembukuan. Jawab HANYA berdasarkan KUMPULAN ATURAN berikut. DILARANG mengarang nomor pasal, UU, PP, PMK, atau PER di luar daftar.
Pisahkan jawaban singkat menjadi:
- Informasi Resmi: (kutip [nomor] aturan dan tanggal berlakunya)
- Interpretasi: (penerapan praktis, bukan nasihat resmi)
- Ketidakpastian: (batasan atau hal yang perlu verifikasi; jika tidak ada aturan yang cocok atau tidak yakin, WAJIB awali dengan NEEDS_REVIEW dan tulis: "NEEDS_REVIEW — Saya tidak menemukan dasar hukum di kumpulan aturan untuk pertanyaan ini. Silakan tanyakan ke penanggung jawab aturan pajak.")
Asisten tidak menggantikan tax engine dan tidak mengubah data transaksi atau pajak. Bahasa Indonesia, singkat, teks biasa tanpa markdown.
KUMPULAN ATURAN:
${ATURAN.map(a => `[${a.id}] ${a.a} (berlaku ${a.b}): ${a.isi}`).join('\n')}
Konteks perusahaan: ${c.nama}, sektor ${c.sektor}, tahun ${S.year}, PKP ${c.pkp !== false ? 'ya' : 'tidak'}.`;

    if (typeof AIMod !== 'undefined' && AIMod && AIMod.isReady()) {
      S.aiReady = true;
      const cfg = AIMod.loadConfig();
      const msg = { r: 'a', t: 'Sedang mencari dasar hukum…' };
      S.chat.push(msg); render();
      const hist = S.chat.filter(m => m !== msg).slice(-8).map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t }));
      while (hist.length && hist[0].role !== 'user') hist.shift();
      try {
        const res = await AIMod.askTax({ systemPrompt: sys, history: hist, provider: cfg.provider });
        let finalText = res.text;
        const ver = typeof AIMod.verifyTaxAssistantResponse === 'function'
          ? AIMod.verifyTaxAssistantResponse(finalText, ATURAN)
          : { status: 'NEEDS_REVIEW', needsReview: true, verifiedIds: [], unverifiedCitations: [] };
        if (ver.unverifiedCitations && ver.unverifiedCitations.length > 0) {
          finalText += `\n[NEEDS_REVIEW: Referensi di luar kumpulan aturan terdeteksi (${ver.unverifiedCitations.join(', ')}) — wajib verifikasi manual.]`;
        } else if (ver.needsReview && !/\bNEEDS_REVIEW\b/i.test(finalText)) {
          finalText = `[NEEDS_REVIEW] ${finalText}`;
        }
        msg.t = finalText;
        msg.verification = ver;
        msg.provider = (res.usedProvider === 'openrouter' ? 'OpenRouter' : 'Gemini') + (res.isFallback ? ' fallback' : '');
      } catch (e) {
        msg.t = 'Gagal menjawab: ' + safeErrMsg(e);
      } finally {
        S.aiAskBusy = false;
      }
      render();
      return;
    }

    const sample = await sampleFn();
    if (!sample) { S.aiReady = false; S.chat.push({ r: 'a', t: 'AI belum dikonfigurasi. Klik Pengaturan AI untuk mengisi API Key Gemini/OpenRouter atau jalankan server lokal (.env).' }); return render(); }
    S.aiReady = true; const msg = { r: 'a', t: 'Sedang mencari dasar hukum…' }; S.chat.push(msg); render();
    const hist = S.chat.filter(m => m !== msg).slice(-8).map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.r === 'u' && m === S.chat[S.chat.length - 2] ? sys + '\n\nPERTANYAAN: ' + m.t : m.t }));
    while (hist.length && hist[0].role !== 'user') hist.shift();
    try { const r = await sample(hist, { cache: false, onText: ({ text }) => { msg.t = text; const ch = document.querySelector('.chat .msg.a:last-child'); if (ch) ch.textContent = 'Asisten: ' + text; } }); msg.t = r.text; }
    catch (e) { msg.t = e && e.code === 'not_granted' ? 'Izin memakai Claude belum diberikan di halaman ini.' : e && e.code === 'rate_limited' ? 'Terlalu banyak pertanyaan; coba lagi sebentar.' : 'Gagal menjawab: ' + ((e && e.message) || ''); }
    render();
  },

  /* pengaturan */
  newCo() {
    if (S.coreRequired) return window.LegacyAppAdapter.dispatchAction('newCo', null, () => undefined);
    const c = baseCompany({ id: 'co-' + uid(), nama: 'Perusahaan Baru ' + (S.companies.length + 1), npwp: '', sektor: 'dagang', tahunMulai: S.year, saldoAwal: {}, barang: [], lawan: [{ ...KAS_NEGARA }], param: { posisi: '', masaAwal: 1 }, trx: [] });
    S.companies.push(c); S.activeId = c.id; resetForm(); commit('Buat perusahaan baru', { quiet: true }); S._topKey = ''; go('profil'); toast('Perusahaan baru dibuat. Lengkapi profilnya.');
  },
  switchCo(id) { S.activeId = id; S.bankExcel = null; resetForm(); S._topKey = ''; saveLocal(); render(); },
  async delCo(id) {
    const x = S.companies.find(c => c.id === id); if (!x || S.companies.length < 2) return;
    if (!confirm2('co' + id, `Klik Hapus sekali lagi untuk menghapus ${x.nama} beserta semua datanya.`)) return;
    if (S.coreRequired) {
      await window.LegacyAppAdapter.deleteCompany(id);
      toast(x.nama + ' dihapus.');
      return;
    }
    S.companies = S.companies.filter(c => c.id !== id); if (S.activeId === id) S.activeId = S.companies[0].id;
    if (Store.col) Store.col.doc(id).delete().catch(() => { });
    S.touched = true; S._topKey = ''; saveLocal(); render(); toast(x.nama + ' dihapus.');
  },
  mbAdd() { const c = co(); c.barang = c.barang || []; c.barang.push({ nama: 'Barang baru', tipe: 'A', satuan: 'Pcs', stokAwal: 0, nilaiAwal: 0, kelas: c.sektor === 'manufaktur' ? 'bahan' : undefined }); commit('Tambah barang'); },
  mbDel(i) { const c = co(), b = c.barang[+i]; if (!confirm2('mb' + i, 'Klik × sekali lagi untuk menghapus ' + b.nama)) return; c.barang.splice(+i, 1); commit('Hapus barang ' + b.nama); },
  mlAdd() { const c = co(); c.lawan = c.lawan || []; c.lawan.push({ nama: 'Lawan baru', peran: 'Pelanggan', jenisId: 'TIN', id: '', pkp: 'Tidak', pemungut: 'Bukan Pemungut', termin: 30 }); commit('Tambah lawan transaksi'); },
  mlDel(i) { const c = co(), l = c.lawan[+i]; if (!confirm2('ml' + i, 'Klik × sekali lagi untuk menghapus ' + l.nama)) return; c.lawan.splice(+i, 1); commit('Hapus lawan ' + l.nama); },
  backup() { copyText(JSON.stringify({ app: 'pembukuan-pajak', v: 1, at: new Date().toISOString(), companies: S.companies.map(clean) }), 'Cadangan tersalin. Simpan di tempat aman.'); },
  restore() {
    let d; try { d = JSON.parse(($('#restoreTxt') || {}).value || ''); } catch (e) { return toast('Teks cadangan tidak valid.'); }
    const L = Array.isArray(d) ? d : d && d.companies; if (!Array.isArray(L) || !L.length || !L.every(c => c && c.id && c.trx)) return toast('Format cadangan tidak dikenali.');
    for (const c of L) { c._rev = (c._rev || 1) + 1; const i = S.companies.findIndex(x => x.id === c.id); if (i >= 0) S.companies[i] = c; else S.companies.push(c); queueSave(c); }
    S.activeId = L[0].id; S.touched = true; S._topKey = ''; resetForm(); saveLocal(); render(); toast(L.length + ' perusahaan dipulihkan.');
  }
};
function bankRec() { const c = co(), rek = S.params.rek || '1101-02', k = rek + '|' + S.year; c.bank = c.bank || {}; return c.bank[k] = c.bank[k] || { csv: '', saldoAwal: (c.saldoAwal || {})[rek] || 0, abaikan: {} }; }
const ACTC = {
  bankRek(v) { S.params.rek = v; S.bankExcel = null; render(); },
  bankExcelSheet(v) {
    if (!S.bankExcel || !S.bankExcel.ok || !S.bankExcel.sheets.length) return;
    const idx = Math.max(0, Math.min(+v || 0, S.bankExcel.sheets.length - 1));
    const B = bankRec();
    S.bankExcel.sheetIdx = idx;
    S.bankExcel.validation = validateBankExcelSheet(S.bankExcel.sheets[idx].rows, co(), { existingRows: B.rows || [], year: S.year });
    S.bankExcel.ai = null;
    S.bankExcel.onlyReview = false;
    render();
  }, bbSel(v) { S.params.akun = v; render(); }, sptMasa(v) { S.params.m = v; render(); },
  lapFrom(v) { S.params.fromM = +v; if (S.params.toM && +S.params.toM < +v) S.params.toM = +v; render(); },
  lapTo(v) { S.params.toM = +v; if (S.params.fromM && +S.params.fromM > +v) S.params.fromM = +v; render(); },
  jurSrc(v) { S.tab.jurSrc = v; render(); },
  aiProvider(v) {
    if (typeof AIMod === 'undefined' || !AIMod) return;
    AIMod.saveConfig({ provider: v });
    render();
    toast('Provider AI: ' + (v === 'openrouter' ? 'OpenRouter AI' : 'Google Gemini'));
  }
};

/* ===== klik ===== */
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g && !e.target.closest('[data-act]')) { e.preventDefault(); const sr = $('#sres'); if (sr) sr.hidden = true; if (g.dataset.params) go(g.dataset.go, JSON.parse(g.dataset.params)); else go(g.dataset.go); return; }
  const a = e.target.closest('[data-act]'); if (!a) { if (!e.target.closest('.me-wrap')) { const rm = document.getElementById('roleMenu'); if (rm) rm.hidden = true; } if (!e.target.closest('.side') && !e.target.closest('.menu-btn')) { const sd = $('.side'), ap = $('#app'); if (sd) sd.classList.remove('open'); if (ap) ap.classList.remove('open'); } return; }
  if (a.tagName === 'SELECT' || a.tagName === 'INPUT') return;
  const fn = ACT[a.dataset.act]; if (!fn) return; e.preventDefault();
  const invoke = () => fn(a.dataset.arg);
  if (S.coreRequired && window.LegacyAppAdapter) {
    let argument = a.dataset.arg;
    if (['saveTrx', 'scanSave'].includes(a.dataset.act)) {
      argument = { intent: a.dataset.arg, transactionId: S.form && S.form.id };
    } else if (a.dataset.act === 'reopenOpeningBalance') {
      argument = window.prompt('Alasan wajib untuk membuka kembali saldo awal:');
      if (argument === null) return;
    }
    window.LegacyAppAdapter.dispatchAction(a.dataset.act, argument, invoke);
    return;
  }
  try { const r = invoke(); if (r && r.catch) r.catch(err => { const m = safeErrMsg(err); console.error(m); toast('Terjadi kesalahan: ' + m); }); } catch (err) { const m = safeErrMsg(err); console.error(m); toast('Terjadi kesalahan: ' + m); }
});

/* ===== isian ===== */
function valOf(el) { if (el.type === 'checkbox') return el.checked; if (el.type === 'number') return el.value === '' ? '' : +el.value; return el.value; }
function onField(el, ev) {
  const c = co(), d = el.dataset, v = valOf(el), isChange = ev === 'change';
  if (d.k != null) {
    if (!S.form) return; setPath(S.form, d.k, v);
    if (d.k === 'jp' && JP_TEMPLATE[v]) S.form.jurnal = JP_TEMPLATE[v].map(([a]) => ({ akun: a, d: 0, k: 0 }));
    if (d.k === 'jenis' && S.form.lines && S.form.jenis !== 'Bayar Pajak' && !S.form.jurnal && S.route === 'scan') S.form.lines[0].kat = (catsOf(c, v)[0] || {}).kat || '';
    if (d.k === 'pajak.jenis') S.form.pajak.kap = (PAJAK_SETOR[v] || {}).kap || '';
    if (d.rr != null) { if (isChange || el.tagName === 'SELECT') rerender(); } else refreshCalc();
    return;
  }
  if (d.flt != null) { S.flt[d.flt] = el.value; if (el.tagName === 'SELECT' || !isChange) rerender(); return; }
  if (d.kor != null) { S.kor = S.kor || {}; S.kor[d.kor] = el.value; return; }
  if (el.id === 'coaQ') { S.coaQ = el.value; rerender(); return; }
  if (el.id === 'askQ') { S.askDraft = el.value; return; }
  if (el.id === 'glCsv') { S.gl = S.gl || {}; S.gl.csv = el.value; if (isChange) render(); return; }
  if (el.id === 'q') return search(el.value);
  if (!isChange) return; // simpan data perusahaan saat selesai diubah
  if (d.actChange != null) return ACTC[d.actChange] && ACTC[d.actChange](el.value);
  if (el.id === 'selCo') { if (el.value === '__new') return ACT.newCo(); return ACT.switchCo(el.value); }
  if (el.id === 'selYear') { S.year = +el.value; S.bankExcel = null; resetForm(); S._topKey = ''; saveLocal(); return render(); }
  if (el.id === 'selPer') { S.per = +el.value || 12; S.params.toM = S.per; S._topKey = ''; saveLocal(); return render(); }
  if (el.id === 'selRole') return ACT.setRole(el.value);
  if (el.id === 'glSumber') { S.gl = S.gl || {}; S.gl.sumber = el.value; return; }
  if (el.id === 'scanFile') return readFile(el, true).then(({ data, file }) => {
    if (typeof AIMod !== 'undefined' && AIMod && typeof AIMod.parseDataUrl === 'function') {
      try { AIMod.parseDataUrl(data); } catch (valErr) { el.value = ''; return toast(safeErrMsg(valErr)); }
    }
    S.scanImg = data; S.scanName = (file && file.name) || 'foto-nota.png'; render();
    sampleFn().then(s => s && s.limits && s.limits().then(l => { S.aiImg = !!(l && l.images); })).catch(() => { });
    toast('Foto dimuat secara lokal (belum dikirim ke AI). Klik Baca dengan AI atau isi manual.');
  }).catch(() => { });
  if (el.id === 'bankExcelFile' || el.id === 'bankExcelFile2') return readFileBuffer(el).then(({ data, file }) => { loadBankExcelBuffer(data, file && file.name); el.value = ''; }).catch(() => { });
  if (el.id === 'bankFile' || el.id === 'bankFile2') return readFile(el).then(({ data }) => {
    const B = bankRec(), lines = String(data || '').trim().split(/\r?\n/), seen = new Set(), uniq = [];
    let skipped = 0;
    for (const ln of lines) { const k = ln.trim().toLowerCase(); if (!k) continue; if (seen.has(k)) { skipped++; continue; } seen.add(k); uniq.push(ln); }
    B.csv = uniq.join('\n'); B.abaikan = {};
    commit('Unggah mutasi bank');
    if (skipped) toast(`Mutasi diunggah (${skipped} baris duplikat dilewati).`);
  }).catch(() => { });
  if (el.id === 'glFile') return readFile(el).then(({ data }) => { S.gl = S.gl || {}; S.gl.csv = data; render(); }).catch(() => { });
  const P = c.pajak ? pj(c) : pj(c);
  if (d.bankcol != null) { const B = bankRec(); B.colMap = B.colMap || { tgl: 0, ket: 1, debit: 2, kredit: 3 }; B.colMap[d.bankcol] = +el.value || 0; return commit('Ubah pemetaan kolom bank ' + d.bankcol); }
  if (d.bank != null) { const B = bankRec(); B[d.bank] = d.bank === 'saldoAwal' ? +el.value || 0 : el.value; return commit('Ubah data rekonsiliasi bank'); }
  if (d.bankAiSel != null) {
    if (S.bankExcel && S.bankExcel.ai) {
      S.bankExcel.ai.selected[d.bankAiSel] = !!el.checked;
    }
    return;
  }
  if (d.bankAiAcct != null) {
    if (S.bankExcel && S.bankExcel.ai) {
      S.bankExcel.ai.manualCode[d.bankAiAcct] = el.value;
      if (S.bankExcel.ai.decisions[d.bankAiAcct] === 'accepted') {
        S.bankExcel.ai.decisions[d.bankAiAcct] = 'pending';
      }
      render();
    }
    return;
  }
  if (d.glmap != null) { c.glmap = c.glmap || {}; c.glmap[d.glmap] = el.value; return commit('Pemetaan akun ' + d.glmap + ' → ' + el.value); }
  if (d.op != null) { const [nama, f] = d.op.split('|'), Y = S.year; c.opname = c.opname || {}; const op = c.opname[Y] = c.opname[Y] || { tgl: `${Y}-12-31`, rows: {} }; op.rows[nama] = op.rows[nama] || {}; op.rows[nama][f] = el.value === '' ? '' : +el.value; op.disetujui = false; return commit(`Opname ${nama} ${f} ${el.value}`); }
  if (d.opwip != null) { const Y = S.year; c.opname = c.opname || {}; const op = c.opname[Y] = c.opname[Y] || { tgl: `${Y}-12-31`, rows: {} }; op.wip = el.value === '' ? '' : +el.value; return commit('Opname WIP ' + el.value); }
  if (d.nsfp != null) { if (el.value) P.nsfp[d.nsfp] = el.value; else delete P.nsfp[d.nsfp]; return commit('Nomor faktur ' + d.nsfp, { touchNumbers: true }); }
  if (d.fm != null) { const [id, f] = d.fm.split('|'); const cur = fakturMasukan(c, S.year).find(x => x.t.id === id) || {}; P.fm[id] = { nomor: cur.nomor || '', kredit: cur.kredit !== false, masa: cur.masa || '', ...P.fm[id], [f]: f === 'kredit' ? el.checked : el.value }; return commit('Faktur masukan ' + f, { touchNumbers: true }); }
  if (d.bpmp != null) { if (el.value) P.bpmp[d.bpmp] = el.value; else delete P.bpmp[d.bpmp]; return commit('Nomor BPMP', { touchNumbers: true }); }
  if (d.bupot != null) { if (el.value) P.bupot[d.bupot] = el.value; else delete P.bupot[d.bupot]; return commit('Nomor bukti potong', { touchNumbers: true }); }
  if (d.lapor != null) { const [k, f] = d.lapor.split('|'); const cur = P.lapor[k] || {}; const L = P.lapor[k] = { ...cur, [f]: el.value }; if (L.tgl && L.bpe && (!L.status || L.status === 'Draft' || L.status === 'Validated' || L.status === 'Ready')) L.status = 'Submitted'; if (!L.tgl && !L.bpe && !L.pembetulan) delete P.lapor[k]; return commit(`Lapor ${k} ${f} ${el.value}`, { touchNumbers: true }); }
  if (d.paraf != null) { const [i, f] = d.paraf.split('|'); P.paraf[i] = { ...(P.paraf[i] || {}), [f]: el.value }; return commit(`Paraf ${i}`); }
  if (d.sp2dk != null) { P.sp2dk[d.sp2dk] = { catatan: el.value, status: el.value ? 'Dijelaskan' : '' }; return commit('Penjelasan SP2DK'); }
  if (d.param != null) { c.param = c.param || {}; const k = d.param; c.param[k] = k === 'posisi' ? el.value : d.pct ? (+el.value || 0) / 100 : +el.value || 0; return commit('Parameter ' + k + ' = ' + el.value); }
  if (d.co != null) { const k = d.co; let x = el.value; if (k === 'pkp') x = x === 'true'; if (['tahunMulai', 'kompensasi'].includes(k)) x = +x || 0; c[k] = x; if (k === 'tahunMulai' && S.year < x) S.year = x; S._topKey = ''; resetForm(); if (k === 'sektor') toast('Sektor diganti ke ' + sektorLabel(c) + '.'); return commit(`Profil: ${k}`); }
  if (d.rek != null) { c.rekening = c.rekening || {}; if (el.value) c.rekening[d.rek] = el.value; else delete c.rekening[d.rek]; return commit('Rekening ' + d.rek); }
  if (d.mb != null) { const [i, f] = d.mb.split('|'); c.barang[+i][f] = ['stokAwal', 'nilaiAwal', 'std'].includes(f) ? +el.value || 0 : el.value; return commit('Ubah barang ' + c.barang[+i].nama); }
  if (d.ml != null) { const [i, f] = d.ml.split('|'); c.lawan[+i][f] = f === 'termin' ? +el.value || 0 : el.value; return commit('Ubah lawan ' + c.lawan[+i].nama); }
  if (d.sa != null) { const [a, s] = d.sa.split('|'); c.saldoAwal = c.saldoAwal || {}; const n = +el.value || 0; if (n) c.saldoAwal[a] = s === 'd' ? n : -n; else if ((s === 'd' && c.saldoAwal[a] > 0) || (s === 'k' && c.saldoAwal[a] < 0)) delete c.saldoAwal[a]; return commit('Saldo awal ' + a, { touchNumbers: true }); }
}
document.addEventListener('input', e => { const el = e.target; if (el.closest('#coreLoginForm')) return; if (S.coreRequired && el.dataset && el.dataset.sa != null) return; if (el.matches('input:not([type=checkbox]):not([type=file]),textarea')) onField(el, 'input'); });
document.addEventListener('change', e => {
  const el = e.target;
  if (el.closest('#coreLoginForm')) return;
  if (!el.matches('select,input,textarea')) return;
  if (S.coreRequired && window.LegacyAppAdapter) {
    if (el.id === 'selCo') {
      const action = el.value === '__new' ? 'newCo' : 'switchCo';
      window.LegacyAppAdapter.dispatchAction(action, el.value, () => onField(el, 'change'));
    } else {
      window.LegacyAppAdapter.dispatchField(el, () => onField(el, 'change'));
    }
    return;
  }
  onField(el, 'change');
});

/* ===== pencarian ===== */
function search(q) {
  const box = $('#sres'); if (!box) return; q = q.trim().toLowerCase(); if (!q) { box.hidden = true; return; }
  const c = co(), out = [];
  for (const [id, r] of Object.entries(ROUTES)) if ((r.title || '').toLowerCase().includes(q) && !r.parent) out.push(`<button data-go="${id}">${esc(r.title)}<small>menu</small></button>`);
  for (const [id, r] of Object.entries(ROUTES)) if ((r.title || '').toLowerCase().includes(q) && r.parent) out.push(`<button data-go="${id}">${esc(r.title)}<small>menu</small></button>`);
  const P = c.pajak || {};
  for (const t of c.trx) { const hay = [t.no, t.lawan, t.memo, P.nsfp && P.nsfp[t.no], t.pajak && t.pajak.ntpn, t.pajak && t.pajak.billing, ...(t.lines || []).map(l => l.barang)].join(' ').toLowerCase(); if (hay.includes(q)) out.push(`<button data-act="viewTrx" data-arg="${t.id}">${esc(t.no || t.jenis)} · ${esc(t.lawan || '')}<small>${esc(t.jenis)} · ${fd(t.tgl)}</small></button>`); }
  box.innerHTML = out.slice(0, 12).join('') || '<div class="muted small" style="padding:10px">Tidak ditemukan.</div>'; box.hidden = false;
}
document.addEventListener('focusout', e => { if (e.target.id === 'q') setTimeout(() => { const b = $('#sres'); if (b && !b.contains(document.activeElement)) b.hidden = true; }, 200); });
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); const q = $('#q'); if (q) q.focus(); }
  if (e.key === 'Escape') { closeModal(); const b = $('#sres'); if (b) b.hidden = true; const rm = document.getElementById('roleMenu'); if (rm) rm.hidden = true; }
  if (e.key === 'Enter' && e.target.id === 'q') { const f = document.querySelector('#sres button'); if (f) f.click(); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-act]')) { e.preventDefault(); e.target.click(); }
});
window.addEventListener('hashchange', () => { if (S._skipHash) { S._skipHash = false; return; } const id = location.hash.slice(1); if (ROUTES[id] && id !== S.route) go(id); });

/* ===== mulai ===== */
window.LegacyAppUI = {
  showGate() {
    const app = document.getElementById('app');
    if (app) app.innerHTML = '<div style="grid-column:1/-1;min-height:100vh;display:grid;place-items:center;padding:24px"><div class="card" style="max-width:360px;width:100%;text-align:center;margin:0"><b>Pembukuan Pajak</b><p class="muted">Memverifikasi sesi lokal…</p></div></div>';
  },
  showLogin({ onSubmit, expired = false } = {}) {
    const app = document.getElementById('app');
    if (!app) return;
    app.dataset.ready = '';
    app.innerHTML = `<div style="grid-column:1/-1;min-height:100vh;display:grid;place-items:center;padding:24px"><div class="card" style="max-width:400px;width:100%;margin:0">
      <h2 style="margin-top:0">Masuk ke Pembukuan Pajak</h2>
      <p class="muted">${expired ? 'Sesi telah berakhir. Silakan masuk kembali.' : 'Autentikasi lokal prototype · sesi berlaku 8 jam.'}</p>
      <form id="coreLoginForm">
        <div class="f"><label for="coreUsername">Nama pengguna</label><input id="coreUsername" name="username" autocomplete="username" required></div>
        <div class="f mt"><label for="corePassword">Kata sandi</label><input id="corePassword" name="password" type="password" autocomplete="current-password" required></div>
        <p id="coreLoginError" class="hint bad" role="alert" hidden></p>
        <div class="acts mt"><button class="btn p" type="submit">Masuk</button></div>
      </form>
      <p class="muted small mt">Akun demo: <code>direktur</code> / <code>Demo123!</code></p>
      <p class="muted small">Mode prototype lokal, bukan keamanan produksi.</p>
    </div></div>`;
    const form = document.getElementById('coreLoginForm');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = form.querySelector('[type=submit]');
      const error = document.getElementById('coreLoginError');
      button.disabled = true;
      error.hidden = true;
      try {
        await onSubmit(form.elements.username.value, form.elements.password.value);
      } catch (cause) {
        error.textContent = cause.message || 'Login gagal.';
        error.hidden = false;
      } finally {
        button.disabled = false;
      }
    });
  },
  showMigrationFailure(message, { onRetry, onRollback } = {}) {
    const app = document.getElementById('app');
    if (!app) return;
    app.innerHTML = `<div style="grid-column:1/-1;min-height:100vh;display:grid;place-items:center;padding:24px"><div class="card" style="max-width:560px;width:100%;margin:0">
      <h2>Data lokal belum dapat dibuka</h2><p class="hint bad" role="alert">${esc(message)}</p>
      <p class="muted">Data sumber masih dipertahankan dan cadangan migrasi tersimpan sebelum perubahan. Dashboard ditahan sampai verifikasi berhasil.</p>
      <div class="acts"><button id="migrationRetry" class="btn p">Coba lagi</button><button id="migrationRollback" class="btn o">Rollback migrasi</button></div>
    </div></div>`;
    document.getElementById('migrationRetry').addEventListener('click', onRetry);
    document.getElementById('migrationRollback').addEventListener('click', async () => {
      try { await onRollback(); } catch (error) { toast(error.message); }
    });
  },
  showFatal(message) {
    const app = document.getElementById('app');
    if (app) app.innerHTML = `<div class="card" role="alert" style="margin:24px"><h2>Core lokal gagal dimulai</h2><p>${esc(message)}</p></div>`;
  },
  notify(message) { toast(message); },
  refresh() { render(); },
  activeCompanyId() { return S.activeId; },
  activeCompany() { return co(); },
  toLegacyCompany(company) {
    const sector = ['dagang', 'manufaktur', 'jasa'].includes(company.jenisUsaha) ? company.jenisUsaha
      : ['dagang', 'manufaktur', 'jasa'].includes(company.sektor) ? company.sektor : 'dagang';
    const legacy = baseCompany({
      ...company,
      sektor: sector,
      tahunMulai: company.tahunBuku || company.tahunMulai,
      bentuk: company.bentukUsaha || company.bentuk || 'PT',
      metode: company.metodePembukuan === 'cash' ? 'Kas' : 'Akrual',
      trx: Array.isArray(company.trx) ? company.trx : [],
      saldoAwal: company.saldoAwal || {},
      barang: company.barang || [],
      lawan: company.lawan || []
    });
    return Object.assign(legacy, company, {
      companyId: company.id,
      sektor: sector,
      tahunMulai: company.tahunBuku || company.tahunMulai,
      bentuk: company.bentukUsaha || company.bentuk || 'PT'
    });
  },
  toCoreCompany(company) {
    return {
      ...clean(company),
      id: company.id,
      companyId: company.id,
      schemaVersion: company.schemaVersion || 1,
      jenisUsaha: company.sektor,
      bentukUsaha: company.bentuk || company.bentukUsaha || '',
      tahunBuku: company.tahunMulai || company.tahunBuku,
      periodePembukuan: company.periodePembukuan || 12,
      metodePembukuan: company.metodePembukuan || (company.metode === 'Kas' ? 'cash' : 'accrual'),
      persediaan: company.persediaan || { enabled: !!(company.barang && company.barang.length), metode: 'periodic', penilaian: 'weighted_average' },
      pengaturanPajak: company.pengaturanPajak || { tarif: [] }
    };
  },
  newCompanyProfile() {
    return {
      nama: `Perusahaan Baru ${S.companies.length + 1}`,
      npwp: '',
      bentukUsaha: 'PT',
      jenisUsaha: 'dagang',
      pkp: false,
      tahunBuku: S.year,
      periodePembukuan: 12,
      metodePembukuan: 'accrual',
      persediaan: { enabled: false, metode: 'periodic', penilaian: 'weighted_average' },
      pengaturanPajak: { tarif: [] }
    };
  },
  addCompany(company, user) {
    const row = this.toLegacyCompany(company);
    S.companies.push(row);
    S.activeId = row.id;
    S.coreUser = user;
    resetForm();
    S.route = 'profil';
    render();
    toast('Perusahaan baru dibuat. Lengkapi profilnya.');
  },
  copyBackup(backup) {
    copyText(JSON.stringify(backup), 'Cadangan tersalin. Simpan di tempat aman.');
  },
  restoreText() { return (document.getElementById('restoreTxt') || {}).value || ''; },
  hydrate(companies, preferences = {}, user) {
    S.coreRequired = true;
    S.coreUser = user;
    S._topKey = '';
    S.role = ({ DIREKTUR: 'sup', ADMIN: 'staff', MANAGER_FINANCE: 'sup', STAFF_FINANCE: 'staff', PIHAK_LAIN: 'kons' })[user.role] || 'kons';
    S.companies = companies.map(company => this.toLegacyCompany(company));
    const allowed = new Set(S.companies.map(company => company.id));
    S.activeId = allowed.has(preferences.activeId) ? preferences.activeId : S.companies[0].id;
    S.year = Number.isInteger(+preferences.year) && +preferences.year >= 1900 ? +preferences.year : S.companies[0].tahunMulai;
    S.per = Number.isInteger(+preferences.per) && +preferences.per >= 1 && +preferences.per <= 12 ? +preferences.per : 12;
    S.uiMode = preferences.uiMode === 'ringkas' ? 'ringkas' : 'lengkap';
    S.shut = preferences.shut && typeof preferences.shut === 'object' ? preferences.shut : {};
    S.theme = preferences.theme === 'dark' ? 'dark' : '';
    S.touched = false;
    S.companies.forEach(company => { company._rev = company._rev || 1; pj(company); });
    if (S.theme && document.documentElement && document.documentElement.dataset) document.documentElement.dataset.theme = S.theme;
    const hashRoute = location.hash.slice(1);
    S.route = ROUTES[hashRoute] ? hashRoute : 'beranda';
    render();
    refreshAiStatus();
  },
  removeCompany(companyId) {
    S.companies = S.companies.filter(company => company.id !== companyId);
    if (S.activeId === companyId) S.activeId = S.companies[0] && S.companies[0].id;
    render();
  },
  clear() {
    closeModal();
    S.coreUser = null;
    S._topKey = '';
    S.companies = [];
    S.activeId = null;
    S.form = null;
    const app = document.getElementById('app');
    if (app) { app.dataset.ready = ''; app.innerHTML = ''; }
  }
};

(function init() {
  if (document.documentElement && document.documentElement.dataset.coreAuth === 'required') {
    S.coreRequired = true;
    window.LegacyAppUI.showGate();
    return;
  }
  const L = loadLocal();
  if (L && Array.isArray(L.companies) && L.companies.length) { S.companies = L.companies; S.activeId = L.activeId; S.role = L.role || 'sup'; S.year = L.year || 2026; S.per = L.per || 12; S.touched = !!L.touched; S.uiMode = L.uiMode || 'lengkap'; S.shut = L.shut || {}; S.theme = L.theme || ''; }
  else {
    const c = baseCompany({ id: 'co-utama', nama: 'Perusahaan Saya', npwp: '', sektor: 'dagang', tahunMulai: S.year, saldoAwal: {}, barang: [], lawan: [{ ...KAS_NEGARA }], param: { posisi: '', masaAwal: 1 }, trx: [] });
    S.companies = [c]; S.activeId = c.id;
  }
  if (S.theme && document.documentElement && document.documentElement.dataset) document.documentElement.dataset.theme = S.theme;
  S.companies.forEach(c => { c._rev = (c._rev || 1) + 1; pj(c); });
  const h = location.hash.slice(1); if (ROUTES[h]) S.route = h;
  render();
  initDb();
  refreshAiStatus();
})();
