'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');

const ROOT = path.resolve(__dirname, '..');

function loadAppWithExcel(initialLS = {}) {
  const storeLS = { ...initialLS };
  const elements = {};
  const makeEl = id => ({
    id, innerHTML: '', value: '', textContent: '', hidden: false, dataset: {}, style: {},
    classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } }, setAttribute() {}, contains() { return false; },
    focus() {}, setSelectionRange() {}, remove() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
  });
  ['app', 'side', 'top', 'content', 'toast', 'modal', 'sres', 'calc', 'restoreTxt', 'askQ', 'q', 'bn', 'scrim'].forEach(id => { elements[id] = makeEl(id); });
  let toastMsg = '';
  const ctx = {
    console, Math, Date, Map, Set, Array, Object, String, Number, Boolean, RegExp, JSON, Error, Promise,
    Uint8Array, Int32Array, DataView, ArrayBuffer,
    setTimeout: () => 0, clearTimeout: () => {},
    CSS: { escape: s => String(s) },
    localStorage: {
      getItem: k => (k in storeLS ? storeLS[k] : null),
      setItem: (k, v) => { storeLS[k] = String(v); },
      removeItem: k => { delete storeLS[k]; }
    },
    navigator: { clipboard: { writeText: async () => {} } },
    location: { hash: '#bank' },
    addEventListener: () => {},
    window: null,
    document: {
      title: '', documentElement: { dataset: {} }, body: { appendChild(el) { if (el && el.id) elements[el.id] = el; } }, activeElement: null,
      getElementById: id => {
        if (id === 'toast') {
          const el = elements.toast;
          return new Proxy(el, { set(t, p, v) { if (p === 'textContent') toastMsg = v; t[p] = v; return true; } });
        }
        return elements[id] || (elements[id] = makeEl(id));
      },
      querySelector: s => {
        if (s && s[0] === '#') { const id = s.slice(1); return elements[id] || (elements[id] = makeEl(id)); }
        return s === '.side' ? elements.side : null;
      },
      querySelectorAll: () => [],
      addEventListener: () => {}
    }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const file of ['data.js', 'tax.js', 'engine.js', 'app.js', 'excel.js', 'akun.js', 'pajak.js', 'main.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), ctx, { filename: file });
  }
  Object.assign(ctx, vm.runInContext('({ S, ACT, ACTC, co })', ctx));
  return { ctx, storeLS, elements, getToast: () => toastMsg };
}

/* ===== Minimal Valid Binary .xlsx Builder (ZIP + OOXML) ===== */
function xmlEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function colLetters(idx) {
  let s = '', n = idx + 1;
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
function buildZip(entries, compress = true) {
  const localParts = [], cdParts = [];
  let offset = 0;
  for (const [name, content] of entries) {
    const raw = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const nameBuf = Buffer.from(name, 'utf8');
    const data = compress ? zlib.deflateRawSync(raw) : raw;
    const method = compress ? 8 : 0;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt32LE(data.length, 18);
    lfh.writeUInt32LE(raw.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    localParts.push(lfh, nameBuf, data);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt32LE(data.length, 20);
    cdh.writeUInt32LE(raw.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt32LE(offset, 42);
    cdParts.push(cdh, nameBuf);

    offset += 30 + nameBuf.length + data.length;
  }
  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, cdBuf, eocd]);
}

function buildXlsxBuffer(sheets, compress = true) {
  const sst = [];
  const sstMap = new Map();
  const intern = s => {
    const k = String(s);
    if (!sstMap.has(k)) { sstMap.set(k, sst.length); sst.push(k); }
    return sstMap.get(k);
  };

  const sheetEntries = [];
  const wbSheets = [];
  const rels = [];
  sheets.forEach((sh, i) => {
    const idx = i + 1;
    const rowsXml = sh.rows.map((row, rIdx) => {
      const cells = (row || []).map((val, cIdx) => {
        if (val === undefined || val === null || val === '') return '';
        const ref = colLetters(cIdx) + (rIdx + 1);
        if (typeof val === 'number' && isFinite(val)) {
          return `<c r="${ref}"><v>${val}</v></c>`;
        }
        return `<c r="${ref}" t="s"><v>${intern(val)}</v></c>`;
      }).filter(Boolean).join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    }).join('');
    sheetEntries.push([`xl/worksheets/sheet${idx}.xml`, `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml}</sheetData></worksheet>`]);
    wbSheets.push(`<sheet name="${xmlEsc(sh.name)}" sheetId="${idx}" r:id="rId${idx}"/>`);
    rels.push(`<Relationship Id="rId${idx}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx}.xml"/>`);
  });

  const sstXml = `<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sst.length}" uniqueCount="${sst.length}">${sst.map(s => `<si><t>${xmlEsc(s)}</t></si>`).join('')}</sst>`;
  const wbXml = `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${wbSheets.join('')}</sheets></workbook>`;
  const relsXml = `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`;

  const zip = buildZip([
    ['xl/workbook.xml', wbXml],
    ['xl/_rels/workbook.xml.rels', relsXml],
    ['xl/sharedStrings.xml', sstXml],
    ...sheetEntries
  ], compress);
  return new Uint8Array(zip).buffer;
}

/* ===== Minimal Valid Binary .xls Builder (OLE2 CFB + BIFF8) ===== */
function biffRec(type, payload) {
  const b = Buffer.alloc(4 + payload.length);
  b.writeUInt16LE(type, 0);
  b.writeUInt16LE(payload.length, 2);
  payload.copy(b, 4);
  return b;
}
function biffStr16(s) {
  const str = String(s);
  const buf = Buffer.alloc(3 + str.length * 2);
  buf.writeUInt16LE(str.length, 0);
  buf.writeUInt8(1, 2); // UTF-16LE
  Buffer.from(str, 'utf16le').copy(buf, 3);
  return buf;
}
function buildXlsBuffer(sheets) {
  const sst = [];
  const sstMap = new Map();
  const intern = s => {
    const k = String(s);
    if (!sstMap.has(k)) { sstMap.set(k, sst.length); sst.push(k); }
    return sstMap.get(k);
  };

  const sheetStreams = sheets.map(sh => {
    const recs = [biffRec(0x0809, Buffer.from([0x00, 0x06, 0x10, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]))];
    sh.rows.forEach((row, rIdx) => {
      (row || []).forEach((val, cIdx) => {
        if (val === undefined || val === null || val === '') return;
        if (typeof val === 'number' && isFinite(val)) {
          const p = Buffer.alloc(14);
          p.writeUInt16LE(rIdx, 0);
          p.writeUInt16LE(cIdx, 2);
          p.writeUInt16LE(0, 4);
          p.writeDoubleLE(val, 6);
          recs.push(biffRec(0x0203, p));
        } else {
          const idx = intern(val);
          const p = Buffer.alloc(10);
          p.writeUInt16LE(rIdx, 0);
          p.writeUInt16LE(cIdx, 2);
          p.writeUInt16LE(0, 4);
          p.writeUInt32LE(idx, 6);
          recs.push(biffRec(0x00FD, p));
        }
      });
    });
    recs.push(biffRec(0x000A, Buffer.alloc(0)));
    return Buffer.concat(recs);
  });

  const sstHeader = Buffer.alloc(8);
  sstHeader.writeUInt32LE(sst.length, 0);
  sstHeader.writeUInt32LE(sst.length, 4);
  const sstRec = biffRec(0x00FC, Buffer.concat([sstHeader, ...sst.map(biffStr16)]));
  const bofGlobal = biffRec(0x0809, Buffer.from([0x00, 0x06, 0x05, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]));
  const eofGlobal = biffRec(0x000A, Buffer.alloc(0));

  const bsPayloads = sheets.map(sh => {
    const nm = Buffer.from(sh.name, 'utf16le');
    const p = Buffer.alloc(8 + nm.length);
    p.writeUInt32LE(0, 0);
    p.writeUInt16LE(0, 4);
    p.writeUInt8(sh.name.length, 6);
    p.writeUInt8(1, 7);
    nm.copy(p, 8);
    return p;
  });
  const bsRecs = bsPayloads.map(p => biffRec(0x0085, p));
  const globalPreLen = bofGlobal.length + bsRecs.reduce((a, b) => a + b.length, 0) + sstRec.length + eofGlobal.length;
  let runningOff = globalPreLen;
  bsRecs.forEach((rec, i) => {
    rec.writeUInt32LE(runningOff, 4);
    runningOff += sheetStreams[i].length;
  });
  const wbStream = Buffer.concat([bofGlobal, ...bsRecs, sstRec, eofGlobal, ...sheetStreams]);
  // Pad Workbook >= 4096 bytes so it uses regular FAT sectors directly
  const paddedLen = Math.max(4096, Math.ceil(wbStream.length / 512) * 512);
  const wbPadded = Buffer.alloc(paddedLen);
  wbStream.copy(wbPadded, 0);
  const wbSectors = paddedLen / 512;

  // Layout: Header (1), FAT (sect 0), Dir (sect 1), Workbook (sect 2 .. 2+wbSectors-1)
  const fatBuf = Buffer.alloc(512, 0xff);
  fatBuf.writeUInt32LE(0xfffffffd, 0); // sect 0 = FATSECT
  fatBuf.writeUInt32LE(0xfffffffe, 4); // sect 1 = ENDOFCHAIN (Dir)
  for (let i = 0; i < wbSectors; i++) {
    fatBuf.writeUInt32LE(i + 1 < wbSectors ? (2 + i + 1) : 0xfffffffe, (2 + i) * 4);
  }

  const dirBuf = Buffer.alloc(512);
  function writeDirEntry(slot, name, type, sectStart, size) {
    const off = slot * 128;
    const nb = Buffer.from(name, 'utf16le');
    nb.copy(dirBuf, off);
    dirBuf.writeUInt16LE(nb.length + 2, off + 64);
    dirBuf.writeUInt8(type, off + 66);
    dirBuf.writeUInt32LE(0xffffffff, off + 68);
    dirBuf.writeUInt32LE(0xffffffff, off + 72);
    dirBuf.writeUInt32LE(type === 5 ? 1 : 0xffffffff, off + 76);
    dirBuf.writeUInt32LE(sectStart, off + 116);
    dirBuf.writeUInt32LE(size, off + 120);
  }
  writeDirEntry(0, 'Root Entry', 5, 0xfffffffe, 0);
  writeDirEntry(1, 'Workbook', 2, 2, wbStream.length);

  const hdr = Buffer.alloc(512, 0xff);
  Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]).copy(hdr, 0);
  hdr.writeUInt16LE(0x003e, 24);
  hdr.writeUInt16LE(0x0003, 26);
  hdr.writeUInt16LE(0xfffe, 28);
  hdr.writeUInt16LE(9, 30);
  hdr.writeUInt16LE(6, 32);
  hdr.writeUInt32LE(0, 40);
  hdr.writeUInt32LE(1, 44); // csectFat
  hdr.writeUInt32LE(1, 48); // sectDirStart
  hdr.writeUInt32LE(0, 52);
  hdr.writeUInt32LE(4096, 56); // ulMiniSectorCutoff
  hdr.writeUInt32LE(0xfffffffe, 60);
  hdr.writeUInt32LE(0, 64);
  hdr.writeUInt32LE(0xfffffffe, 68);
  hdr.writeUInt32LE(0, 72);
  hdr.writeUInt32LE(0, 76); // DIFAT[0] = sect 0

  return new Uint8Array(Buffer.concat([hdr, fatBuf, dirBuf, wbPadded])).buffer;
}

const HEADERS = ['No', 'Sumber', 'Bulan', 'Keterangan', 'Masuk', 'Keluar', 'Kurs', 'Nilai', 'Akun LK', 'Rincian Akun'];

test('1 & 11. Complete 10-column .xlsx and .xls import, preview summary, persistence after reload, and zero GL auto-posting', () => {
  const { ctx, storeLS, elements } = loadAppWithExcel();
  const rows = [
    HEADERS,
    [1, 'Bank BCA', '2026-01', 'Setoran modal awal', 50000000, '', 1, 50000000, '3102', '3102-01'],
    [2, 'Bank BCA', 'Januari 2026', 'Biaya administrasi bank', '', 25000, 1, 25000, '5322 Beban Umum dan Administrasi', '5322-05 Administrasi Bank']
  ];

  // .xlsx import
  const xlsxBuf = buildXlsxBuffer([{ name: 'Mutasi', rows }], true);
  ctx.loadBankExcelBuffer(xlsxBuf, 'mutasi-jan.xlsx');
  assert.equal(ctx.S.bankExcel.ok, true);
  assert.equal(ctx.S.bankExcel.validation.summary.totalRows, 2);
  assert.equal(ctx.S.bankExcel.validation.summary.validRows, 2);
  assert.equal(ctx.S.bankExcel.validation.summary.totalMasuk, 50000000);
  assert.equal(ctx.S.bankExcel.validation.summary.totalKeluar, 25000);
  assert.equal(ctx.S.bankExcel.validation.summary.toSaveCount, 2);
  assert.ok(elements.content.innerHTML.includes('Preview impor Excel'));
  assert.ok(elements.content.innerHTML.includes('Setoran modal awal'));

  ctx.ACT.bankExcelCommit();
  const c = ctx.co();
  assert.equal(c.bank['1101-02|2026'].rows.length, 2);
  assert.equal(c.trx.length, 0, 'Import mutasi bank tidak boleh otomatis membuat jurnal GL');
  assert.ok(elements.content.innerHTML.includes('Mutasi Bank (Impor Excel · 2 baris)'));

  // Reload from localStorage and verify persistence
  const reloaded = loadAppWithExcel(storeLS);
  reloaded.ctx.render();
  const rc = reloaded.ctx.co();
  assert.equal(rc.bank['1101-02|2026'].rows.length, 2);
  assert.equal(rc.trx.length, 0);
  assert.ok(reloaded.elements.content.innerHTML.includes('Setoran modal awal'));
  assert.ok(reloaded.elements.content.innerHTML.includes('5322-05 Administrasi Bank'));

  // .xls BIFF8 import (new row)
  const xlsBuf = buildXlsBuffer([{
    name: 'Feb',
    rows: [HEADERS, ['', 'Bank BCA', '2026-02', 'Pendapatan jasa giro', 150000, 0, '', '', '4511', '4511-01']]
  }]);
  reloaded.ctx.loadBankExcelBuffer(xlsBuf, 'mutasi-feb.xls');
  assert.equal(reloaded.ctx.S.bankExcel.ok, true);
  assert.equal(reloaded.ctx.S.bankExcel.format, 'xls');
  assert.equal(reloaded.ctx.S.bankExcel.validation.summary.validRows, 1);
  assert.equal(reloaded.ctx.S.bankExcel.validation.rows[0].no, '3');
  assert.equal(reloaded.ctx.S.bankExcel.validation.rows[0].kurs, 1);
  reloaded.ctx.ACT.bankExcelCommit();
  assert.equal(reloaded.ctx.co().bank['1101-02|2026'].rows.length, 3);
  assert.equal(reloaded.ctx.co().trx.length, 0);
});

test('Excel header aliases accept capitalization, extra spacing, Debit/Kredit, and derived Nilai', () => {
  const { ctx } = loadAppWithExcel();
  const aliases = [
    [' no ', 'SUMBER', 'BULAN', '  Keterangan  ', 'Kredit', 'Debet', 'Kurs', 'Jumlah', 'Akun LK', 'Rincian Akun'],
    [1, 'Bank BCA', '2026-03', 'Terima pelanggan', 250000, 0, 1, 250000, '5322', '5322-05']
  ];
  ctx.loadBankExcelBuffer(buildXlsxBuffer([{ name: 'Alias', rows: aliases }]), 'alias.xlsx');
  assert.equal(ctx.S.bankExcel.validation.ok, true);
  assert.equal(ctx.S.bankExcel.validation.rows[0].masuk, 250000);
  assert.equal(ctx.S.bankExcel.validation.rows[0].keluar, 0);
  assert.equal(ctx.S.bankExcel.validation.rows[0].nilai, 250000);

  const derived = [
    ['No', 'Sumber', 'Bulan', 'Keterangan', 'Masuk', 'Keluar', 'Kurs', 'Akun LK', 'Rincian Akun'],
    [1, 'Bank BCA', '2026-03', 'Bayar USD', 0, 100, 16000, '5322', '5322-05']
  ];
  ctx.loadBankExcelBuffer(buildXlsxBuffer([{ name: 'Tanpa Nilai', rows: derived }]), 'derived.xlsx');
  assert.equal(ctx.S.bankExcel.validation.ok, true);
  assert.equal(ctx.S.bankExcel.validation.rows[0].nilai, -1600000);
});

test('2 & 3. Reordered columns are recognized by header name; missing/mismatched headers fail clearly', () => {
  const { ctx } = loadAppWithExcel();
  const reordered = [
    ['Rincian Akun', 'Akun LK', 'Nilai', 'Kurs', 'Keluar', 'Masuk', 'Keterangan', 'Bulan', 'Sumber', 'No'],
    ['5322-05', '5322', 35000, 1, 35000, 0, 'Biaya transfer RTGS', '2026-03', 'Bank BCA', '10']
  ];
  ctx.loadBankExcelBuffer(buildXlsxBuffer([{ name: 'Acak', rows: reordered }]), 'acak.xlsx');
  assert.equal(ctx.S.bankExcel.validation.ok, true);
  assert.equal(ctx.S.bankExcel.validation.summary.validRows, 1);
  assert.equal(ctx.S.bankExcel.validation.rows[0].keluar, 35000);

  const badHeaders = [
    ['No', 'Sumber', 'Tanggal', 'Uraian', 'Masuk', 'Keluar', 'Kurs', 'Nilai', 'Akun', 'Sub'],
    [1, 'BCA', '2026-01', 'Test', 1000, 0, 1, 1000, '5322', '5322-05']
  ];
  ctx.loadBankExcelBuffer(buildXlsxBuffer([{ name: 'Salah', rows: badHeaders }]), 'salah.xlsx');
  assert.equal(ctx.S.bankExcel.validation.ok, false);
  assert.ok(ctx.S.bankExcel.validation.missingHeaders.includes('Bulan'));
  assert.ok(ctx.S.bankExcel.validation.missingHeaders.includes('Keterangan'));
  assert.ok(ctx.S.bankExcel.validation.missingHeaders.includes('Akun LK'));
  assert.ok(ctx.S.bankExcel.validation.missingHeaders.includes('Rincian Akun'));
});

test('4, 5, 6, 7, 8. Validation rules: empty nominal, both Masuk & Keluar positive, empty Kurs, invalid Akun LK, mismatched Rincian Akun', () => {
  const { ctx } = loadAppWithExcel();
  const rows = [
    HEADERS,
    // Empty Masuk & Keluar even with Nilai filled -> must NOT treat Nilai as Masuk/Keluar
    [1, 'BCA', '2026-01', 'Nominal kosong', '', '', 1, 500000, '5322', '5322-05'],
    // Both Masuk and Keluar positive
    [2, 'BCA', '2026-01', 'Dua arah positif', 100000, 50000, 1, 100000, '5322', '5322-05'],
    // Empty Kurs -> defaults to 1 (valid)
    [3, 'BCA', '2026-01', 'Kurs kosong valid', 200000, 0, '', 200000, '4511', '4511-01'],
    // Unregistered Akun LK
    [4, 'BCA', '2026-01', 'Akun LK tidak ada', 0, 10000, 1, 10000, '9999', '5322-05'],
    // Rincian Akun does not match Akun LK
    [5, 'BCA', '2026-01', 'Rincian tidak cocok', 0, 10000, 1, 10000, '5322', '4511-01']
  ];
  ctx.loadBankExcelBuffer(buildXlsxBuffer([{ name: 'Validasi', rows }]), 'val.xlsx');
  const v = ctx.S.bankExcel.validation;
  assert.equal(v.ok, true);
  assert.equal(v.summary.totalRows, 5);
  assert.equal(v.summary.validRows, 1);
  assert.equal(v.summary.invalidRows, 4);
  assert.ok(v.rows[0].reason.includes('Masuk atau Keluar wajib diisi'));
  assert.ok(v.rows[1].reason.includes('tidak boleh sama-sama bernilai positif'));
  assert.equal(v.rows[2].status, 'valid');
  assert.equal(v.rows[2].kurs, 1);
  assert.ok(v.rows[3].reason.includes('tidak terdaftar'));
  assert.ok(v.rows[4].reason.includes('milik Akun LK 4511'));
});

test('9 & 10. Duplicate blocking (within file & existing) and multi-worksheet selection', () => {
  const { ctx } = loadAppWithExcel();
  const s1 = [
    HEADERS,
    [1, 'Bank BCA', '2026-04', 'Bunga giro', 100000, 0, 1, 100000, '4511', '4511-01'],
    [2, 'Bank BCA', '2026-04', 'Bunga giro', 100000, 0, 1, 100000, '4511', '4511-01']
  ];
  const s2 = [
    HEADERS,
    [1, 'Bank Mandiri', '2026-05', 'Biaya admin', 0, 15000, 1, 15000, '5322', '5322-05']
  ];
  ctx.loadBankExcelBuffer(buildXlsxBuffer([{ name: 'SheetSatu', rows: s1 }, { name: 'SheetDua', rows: s2 }]), 'multi.xlsx');
  assert.equal(ctx.S.bankExcel.sheets.length, 2);
  assert.equal(ctx.S.bankExcel.validation.summary.validRows, 1);
  assert.equal(ctx.S.bankExcel.validation.summary.duplicateRows, 1);

  // Commit SheetSatu (1 valid row)
  ctx.ACT.bankExcelCommit();
  assert.equal(ctx.co().bank['1101-02|2026'].rows.length, 1);

  // Re-upload same workbook: SheetSatu is now duplicate against stored row; switch to SheetDua and commit
  ctx.loadBankExcelBuffer(buildXlsxBuffer([{ name: 'SheetSatu', rows: s1 }, { name: 'SheetDua', rows: s2 }]), 'multi.xlsx');
  assert.equal(ctx.S.bankExcel.validation.summary.validRows, 0);
  assert.equal(ctx.S.bankExcel.validation.summary.duplicateRows, 2);

  ctx.ACTC.bankExcelSheet(1);
  assert.equal(ctx.S.bankExcel.validation.summary.validRows, 1);
  ctx.ACT.bankExcelCommit();
  assert.equal(ctx.co().bank['1101-02|2026'].rows.length, 2);
});

test('12 & 13. Bank reconciliation & legacy CSV import continue working properly', () => {
  const { ctx, elements } = loadAppWithExcel();
  // Create a real GL bank transaction first
  ctx.saveTrx({
    jenis: 'Biaya', tgl: '2026-06-10', no: 'BY-001', lawan: 'Bank BCA',
    ppn: 'NONE', lines: [{ kat: 'Administrasi Bank', qty: 1, harga: 25000 }],
    bayar: 25000, rek: '1101-02', statusBayar: 'Lunas', memo: 'Biaya admin Juni'
  }, 'ajukan');

  // Legacy CSV import
  const B = ctx.bankRec();
  B.csv = 'Tanggal,Keterangan,Debit,Kredit\n2026-06-10,BIAYA ADMIN,25000,0\n2026-06-28,BUNGA GIRO,0,50000';
  ctx.render();
  assert.ok(elements.content.innerHTML.includes('BIAYA ADMIN'));
  assert.ok(elements.content.innerHTML.includes('Cocok'));
  assert.ok(elements.content.innerHTML.includes('BUNGA GIRO'));

  // Bank reconciliation actions
  ctx.ACT.bankSkip(1);
  assert.equal(ctx.bankRec().abaikan[1], true);
  ctx.ACT.bankDone();
  assert.equal(ctx.bankRec().done, true);
});
