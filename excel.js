/* Offline Excel (.xlsx & .xls) parser and fixed 10-column Mutasi Bank validator */
'use strict';

const BANK_EXCEL_COLUMNS = [
  'No',
  'Sumber',
  'Bulan',
  'Keterangan',
  'Masuk',
  'Keluar',
  'Kurs',
  'Nilai',
  'Akun LK',
  'Rincian Akun'
];

const BANK_EXCEL_HEADER_KEYS = {
  'no': 'no',
  'sumber': 'sumber',
  'bulan': 'bulan',
  'keterangan': 'keterangan',
  'masuk': 'masuk',
  'keluar': 'keluar',
  'kurs': 'kurs',
  'nilai': 'nilai',
  'akun lk': 'akunLK',
  'rincian akun': 'rincianAkun'
};

const BANK_EXCEL_HEADER_ALIASES = {
  'debit': 'keluar',
  'debet': 'keluar',
  'debet keluar': 'keluar',
  'kredit': 'masuk',
  'credit': 'masuk',
  'kredit masuk': 'masuk',
  'jumlah': 'nilai',
  'nominal': 'nilai',
  'amount': 'nilai',
  'nilai transaksi': 'nilai',
  'akun level kas': 'akunLK',
  'akun lk': 'akunLK',
  'rincian': 'rincianAkun',
  'sub akun': 'rincianAkun'
};

function _toUint8(input) {
  if (!input) return new Uint8Array(0);
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  return new Uint8Array(0);
}

function _u16(b, o) { return b[o] | (b[o + 1] << 8); }
function _i16(b, o) { const v = _u16(b, o); return v & 0x8000 ? v - 0x10000 : v; }
function _u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
function _i32(b, o) { return b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24); }
function _f64(b, o) {
  const dv = new DataView(b.buffer, b.byteOffset + o, 8);
  return dv.getFloat64(0, true);
}

function _decodeUtf8(bytes) {
  if (typeof TextDecoder !== 'undefined') {
    try { return new TextDecoder('utf-8').decode(bytes); } catch (e) { }
  }
  let out = '';
  for (let i = 0; i < bytes.length;) {
    const b0 = bytes[i++];
    if (b0 < 0x80) { out += String.fromCharCode(b0); continue; }
    if ((b0 & 0xe0) === 0xc0 && i < bytes.length) {
      const b1 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if ((b0 & 0xf0) === 0xe0 && i + 1 < bytes.length) {
      const b1 = bytes[i++], b2 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
    } else if ((b0 & 0xf8) === 0xf0 && i + 2 < bytes.length) {
      const b1 = bytes[i++], b2 = bytes[i++], b3 = bytes[i++];
      let cp = ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
      cp -= 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    } else {
      out += String.fromCharCode(b0);
    }
  }
  return out;
}

function _decodeUtf16LE(bytes, start, byteLen) {
  let out = '';
  const end = Math.min(bytes.length, start + byteLen);
  for (let i = start; i + 1 < end; i += 2) {
    out += String.fromCharCode(bytes[i] | (bytes[i + 1] << 8));
  }
  return out;
}

function _decodeLatin1(bytes, start, len) {
  let out = '';
  const end = Math.min(bytes.length, start + len);
  for (let i = start; i < end; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

/* ===== Pure-JS RFC 1951 Inflate (Deflate Raw) ===== */
const _LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const _LEN_EXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const _DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const _DIST_EXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const _CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

function _buildHuff(lengths) {
  let maxBits = 0;
  for (let i = 0; i < lengths.length; i++) if (lengths[i] > maxBits) maxBits = lengths[i];
  const counts = new Int32Array(maxBits + 1);
  for (let i = 0; i < lengths.length; i++) if (lengths[i] > 0) counts[lengths[i]]++;
  const nextCode = new Int32Array(maxBits + 1);
  let code = 0;
  for (let bits = 1; bits <= maxBits; bits++) {
    code = (code + counts[bits - 1]) << 1;
    nextCode[bits] = code;
  }
  const map = new Map();
  for (let sym = 0; sym < lengths.length; sym++) {
    const len = lengths[sym];
    if (len > 0) {
      const c = nextCode[len]++;
      map.set((len << 16) | c, sym);
    }
  }
  return { map, maxBits };
}

const _FIXED_LIT = (() => {
  const l = new Uint8Array(288);
  for (let i = 0; i <= 143; i++) l[i] = 8;
  for (let i = 144; i <= 255; i++) l[i] = 9;
  for (let i = 256; i <= 279; i++) l[i] = 7;
  for (let i = 280; i <= 287; i++) l[i] = 8;
  return _buildHuff(l);
})();

const _FIXED_DIST = (() => {
  const l = new Uint8Array(32);
  for (let i = 0; i < 32; i++) l[i] = 5;
  return _buildHuff(l);
})();

function inflateRaw(src) {
  let pos = 0, bitBuf = 0, bitCnt = 0;
  const out = [];
  function needBits(n) {
    while (bitCnt < n) {
      if (pos >= src.length) throw new Error('Data kompresi tidak lengkap');
      bitBuf |= src[pos++] << bitCnt;
      bitCnt += 8;
    }
  }
  function readBits(n) {
    if (!n) return 0;
    needBits(n);
    const v = bitBuf & ((1 << n) - 1);
    bitBuf >>>= n;
    bitCnt -= n;
    return v;
  }
  function readSym(tree) {
    let code = 0;
    for (let len = 1; len <= tree.maxBits; len++) {
      code = (code << 1) | readBits(1);
      const sym = tree.map.get((len << 16) | code);
      if (sym !== undefined) return sym;
    }
    throw new Error('Kode Huffman tidak valid');
  }

  let bfinal = 0;
  while (!bfinal) {
    bfinal = readBits(1);
    const btype = readBits(2);
    if (btype === 0) {
      bitBuf = 0; bitCnt = 0;
      if (pos + 4 > src.length) throw new Error('Blok stored korup');
      const len = src[pos] | (src[pos + 1] << 8);
      const nlen = src[pos + 2] | (src[pos + 3] << 8);
      pos += 4;
      if ((len ^ 0xffff) !== nlen) throw new Error('Checksum blok stored tidak cocok');
      for (let i = 0; i < len; i++) out.push(src[pos++]);
    } else if (btype === 1 || btype === 2) {
      let litTree = _FIXED_LIT, distTree = _FIXED_DIST;
      if (btype === 2) {
        const hlit = readBits(5) + 257;
        const hdist = readBits(5) + 1;
        const hclen = readBits(4) + 4;
        const clLens = new Uint8Array(19);
        for (let i = 0; i < hclen; i++) clLens[_CL_ORDER[i]] = readBits(3);
        const clTree = _buildHuff(clLens);
        const allLens = new Uint8Array(hlit + hdist);
        for (let i = 0; i < hlit + hdist;) {
          const sym = readSym(clTree);
          if (sym < 16) {
            allLens[i++] = sym;
          } else if (sym === 16) {
            const rep = readBits(2) + 3, prev = i > 0 ? allLens[i - 1] : 0;
            for (let j = 0; j < rep; j++) allLens[i++] = prev;
          } else if (sym === 17) {
            const rep = readBits(3) + 3;
            for (let j = 0; j < rep; j++) allLens[i++] = 0;
          } else {
            const rep = readBits(7) + 11;
            for (let j = 0; j < rep; j++) allLens[i++] = 0;
          }
        }
        litTree = _buildHuff(allLens.subarray(0, hlit));
        distTree = _buildHuff(allLens.subarray(hlit));
      }
      while (true) {
        const sym = readSym(litTree);
        if (sym < 256) {
          out.push(sym);
        } else if (sym === 256) {
          break;
        } else {
          const lIdx = sym - 257;
          const length = _LEN_BASE[lIdx] + readBits(_LEN_EXT[lIdx]);
          const dIdx = readSym(distTree);
          const dist = _DIST_BASE[dIdx] + readBits(_DIST_EXT[dIdx]);
          for (let i = 0; i < length; i++) {
            out.push(out[out.length - dist]);
          }
        }
      }
    } else {
      throw new Error('Tipe blok deflate tidak didukung');
    }
  }
  return new Uint8Array(out);
}

/* ===== XML Helpers ===== */
function _decodeXmlEntities(s) {
  return String(s || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&amp;/g, '&');
}

function _xmlAttrs(attrStr) {
  const out = {};
  const re = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(attrStr || ''))) {
    out[m[1]] = _decodeXmlEntities(m[2] != null ? m[2] : m[3]);
  }
  return out;
}

function _excelSerialToIso(serial) {
  const n = Number(serial);
  if (!isFinite(n) || n < 1) return '';
  const days = Math.floor(n) - (n >= 60 ? 1 : 0);
  const utc = Date.UTC(1899, 11, 31) + days * 86400000;
  const d = new Date(utc);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function _colRefToIdx(ref) {
  const m = String(ref || '').match(/^([A-Z]+)/i);
  if (!m) return -1;
  const s = m[1].toUpperCase();
  let col = 0;
  for (let i = 0; i < s.length; i++) col = col * 26 + (s.charCodeAt(i) - 64);
  return col - 1;
}

function _isDateFmtStr(fmt) {
  if (!fmt) return false;
  const clean = String(fmt).replace(/\[[^\]]*\]/g, '').replace(/"[^"]*"/g, '');
  return /[ymdhs]/i.test(clean) && !/^[0#.,%E+\-;\s]+$/i.test(clean);
}

/* ===== .xlsx (ZIP + OOXML) Parser ===== */
function _unzipEntries(bytes) {
  let eocd = -1;
  const minOff = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOff; i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Struktur ZIP .xlsx tidak ditemukan');
  const totalEntries = _u16(bytes, eocd + 10);
  const cdOffset = _u32(bytes, eocd + 16);
  const files = {};
  let off = cdOffset;
  for (let i = 0; i < totalEntries && off + 46 <= bytes.length; i++) {
    if (_u32(bytes, off) !== 0x02014b50) break;
    const method = _u16(bytes, off + 10);
    const compSize = _u32(bytes, off + 20);
    const nameLen = _u16(bytes, off + 28);
    const extraLen = _u16(bytes, off + 30);
    const cmtLen = _u16(bytes, off + 32);
    const localOff = _u32(bytes, off + 42);
    const name = _decodeUtf8(bytes.subarray(off + 46, off + 46 + nameLen));
    off += 46 + nameLen + extraLen + cmtLen;

    if (localOff + 30 > bytes.length || _u32(bytes, localOff) !== 0x04034b50) continue;
    const lNameLen = _u16(bytes, localOff + 26);
    const lExtraLen = _u16(bytes, localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const raw = bytes.subarray(dataStart, dataStart + compSize);
    files[name] = method === 0 ? raw : method === 8 ? inflateRaw(raw) : null;
  }
  return files;
}

function _parseSharedStringsXml(xml) {
  const list = [];
  const siRe = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/gi;
  let m;
  while ((m = siRe.exec(xml))) {
    const inner = m[1];
    let text = '';
    const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/gi;
    let tm;
    while ((tm = tRe.exec(inner))) text += _decodeXmlEntities(tm[1]);
    list.push(text);
  }
  return list;
}

function _parseStylesDateXfs(xml) {
  const dateFmtIds = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);
  const nfRe = /<numFmt\s+([^>]*?)\/?\s*>/gi;
  let m;
  while ((m = nfRe.exec(xml))) {
    const a = _xmlAttrs(m[1]);
    if (a.numFmtId != null && _isDateFmtStr(a.formatCode)) dateFmtIds.add(+a.numFmtId);
  }
  const dateXfs = new Set();
  const cellXfsM = xml.match(/<cellXfs(?:\s[^>]*)?>([\s\S]*?)<\/cellXfs>/i);
  if (cellXfsM) {
    const xfRe = /<xf\s+([^>]*?)(?:\/>|>[\s\S]*?<\/xf>)/gi;
    let idx = 0;
    while ((m = xfRe.exec(cellXfsM[1]))) {
      const a = _xmlAttrs(m[1]);
      if (a.numFmtId != null && dateFmtIds.has(+a.numFmtId)) dateXfs.add(idx);
      idx++;
    }
  }
  return dateXfs;
}

function _parseSheetXml(xml, sst, dateXfs) {
  const rows = [];
  const rowRe = /<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/gi;
  let rm;
  while ((rm = rowRe.exec(xml))) {
    const row = [];
    const cellRe = /<c\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/gi;
    let cm;
    let fallbackCol = 0;
    while ((cm = cellRe.exec(rm[1]))) {
      const attrs = _xmlAttrs(cm[1]);
      const colIdx = attrs.r ? _colRefToIdx(attrs.r) : fallbackCol;
      fallbackCol = colIdx + 1;
      const body = cm[2] || '';
      const t = attrs.t || '';
      let val = '';
      if (t === 'inlineStr') {
        const tm = body.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/i);
        val = tm ? _decodeXmlEntities(tm[1]) : '';
      } else {
        const vm = body.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/i);
        const rawV = vm ? _decodeXmlEntities(vm[1]) : '';
        if (t === 's') {
          val = sst[+rawV] !== undefined ? sst[+rawV] : '';
        } else if (t === 'str' || t === 'e') {
          val = rawV;
        } else if (t === 'b') {
          val = rawV === '1' ? 'TRUE' : 'FALSE';
        } else if (rawV !== '') {
          const num = Number(rawV);
          if (!isNaN(num) && attrs.s != null && dateXfs.has(+attrs.s)) {
            val = _excelSerialToIso(num) || num;
          } else {
            val = !isNaN(num) ? num : rawV;
          }
        }
      }
      if (colIdx >= 0) row[colIdx] = val;
    }
    rows.push(row);
  }
  return rows;
}

function parseXlsx(bytes) {
  const files = _unzipEntries(bytes);
  const wbBytes = files['xl/workbook.xml'];
  if (!wbBytes) throw new Error('File .xlsx tidak memiliki xl/workbook.xml');
  const wbXml = _decodeUtf8(wbBytes);
  const relsXml = files['xl/_rels/workbook.xml.rels'] ? _decodeUtf8(files['xl/_rels/workbook.xml.rels']) : '';
  const sst = files['xl/sharedStrings.xml'] ? _parseSharedStringsXml(_decodeUtf8(files['xl/sharedStrings.xml'])) : [];
  const dateXfs = files['xl/styles.xml'] ? _parseStylesDateXfs(_decodeUtf8(files['xl/styles.xml'])) : new Set();

  const relMap = {};
  const relRe = /<Relationship\s+([^>]*?)\/?\s*>/gi;
  let rm;
  while ((rm = relRe.exec(relsXml))) {
    const a = _xmlAttrs(rm[1]);
    if (a.Id && a.Target) {
      const target = a.Target.replace(/^\/+/, '');
      relMap[a.Id] = target.startsWith('xl/') ? target : 'xl/' + target;
    }
  }

  const sheets = [];
  const shRe = /<sheet\s+([^>]*?)\/?\s*>/gi;
  let sm;
  let idx = 1;
  while ((sm = shRe.exec(wbXml))) {
    const a = _xmlAttrs(sm[1]);
    const rId = a['r:id'] || a.id;
    const path = (rId && relMap[rId]) || `xl/worksheets/sheet${idx}.xml`;
    idx++;
    if (files[path]) {
      sheets.push({
        name: a.name || `Sheet${sheets.length + 1}`,
        rows: _parseSheetXml(_decodeUtf8(files[path]), sst, dateXfs)
      });
    }
  }
  if (!sheets.length) throw new Error('Tidak ada worksheet yang terbaca pada file .xlsx');
  return sheets;
}

/* ===== .xls (OLE2 CFB + BIFF8) Parser ===== */
const _FREESECT = 0xffffffff;
const _ENDOFCHAIN = 0xfffffffe;

function _cfbReadChain(bytes, startSect, sectorSize, fat) {
  const chunks = [];
  let s = startSect, guard = 0;
  while (s !== _ENDOFCHAIN && s !== _FREESECT && s < fat.length && guard++ < 100000) {
    const off = (s + 1) * sectorSize;
    if (off + sectorSize <= bytes.length) chunks.push(bytes.subarray(off, off + sectorSize));
    s = fat[s];
  }
  const total = chunks.reduce((a, c) => a + c.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) { out.set(c, pos); pos += c.length; }
  return out;
}

function _cfbExtractWorkbookStream(bytes) {
  if (bytes.length < 512) throw new Error('File .xls terlalu kecil');
  const sectShift = _u16(bytes, 30);
  const miniShift = _u16(bytes, 32);
  const sectorSize = 1 << sectShift;
  const miniSize = 1 << miniShift;
  const csectFat = _u32(bytes, 44);
  const sectDirStart = _u32(bytes, 48);
  const miniCutoff = _u32(bytes, 56);
  const sectMiniFatStart = _u32(bytes, 60);
  const csectMiniFat = _u32(bytes, 64);
  const sectDifatStart = _u32(bytes, 68);
  const csectDifat = _u32(bytes, 72);

  const fatSectors = [];
  for (let i = 0; i < 109 && fatSectors.length < csectFat; i++) {
    const s = _u32(bytes, 76 + i * 4);
    if (s !== _FREESECT && s !== _ENDOFCHAIN) fatSectors.push(s);
  }
  let difatSect = sectDifatStart;
  for (let d = 0; d < csectDifat && difatSect !== _ENDOFCHAIN && difatSect !== _FREESECT; d++) {
    const off = (difatSect + 1) * sectorSize;
    const perSect = (sectorSize >> 2) - 1;
    for (let i = 0; i < perSect && fatSectors.length < csectFat; i++) {
      const s = _u32(bytes, off + i * 4);
      if (s !== _FREESECT && s !== _ENDOFCHAIN) fatSectors.push(s);
    }
    difatSect = _u32(bytes, off + sectorSize - 4);
  }

  const fat = [];
  for (const fs of fatSectors) {
    const off = (fs + 1) * sectorSize;
    for (let i = 0; i < sectorSize && off + i + 4 <= bytes.length; i += 4) {
      fat.push(_u32(bytes, off + i));
    }
  }

  const dirBytes = _cfbReadChain(bytes, sectDirStart, sectorSize, fat);
  const entries = [];
  for (let off = 0; off + 128 <= dirBytes.length; off += 128) {
    const nameLen = _u16(dirBytes, off + 64);
    const type = dirBytes[off + 66];
    const name = nameLen >= 2 ? _decodeUtf16LE(dirBytes, off, nameLen - 2) : '';
    const sectStart = _u32(dirBytes, off + 116);
    const size = _u32(dirBytes, off + 120);
    entries.push({ name, type, sectStart, size });
  }

  const wb = entries.find(e => e.type === 2 && /^(workbook|book)$/i.test(e.name));
  if (!wb) throw new Error('Stream Workbook tidak ditemukan pada file .xls');

  if (wb.size < miniCutoff && sectMiniFatStart !== _ENDOFCHAIN && csectMiniFat > 0) {
    const root = entries[0];
    const miniStream = _cfbReadChain(bytes, root.sectStart, sectorSize, fat);
    const miniFatBytes = _cfbReadChain(bytes, sectMiniFatStart, sectorSize, fat);
    const miniFat = [];
    for (let i = 0; i + 4 <= miniFatBytes.length; i += 4) miniFat.push(_u32(miniFatBytes, i));
    const chunks = [];
    let s = wb.sectStart, guard = 0;
    while (s !== _ENDOFCHAIN && s !== _FREESECT && s < miniFat.length && guard++ < 100000) {
      const off = s * miniSize;
      chunks.push(miniStream.subarray(off, off + miniSize));
      s = miniFat[s];
    }
    const out = new Uint8Array(wb.size);
    let pos = 0;
    for (const c of chunks) {
      const take = Math.min(c.length, wb.size - pos);
      out.set(c.subarray(0, take), pos);
      pos += take;
      if (pos >= wb.size) break;
    }
    return out;
  }
  return _cfbReadChain(bytes, wb.sectStart, sectorSize, fat).subarray(0, wb.size);
}

function _decodeRK(rk) {
  const div100 = (rk & 1) !== 0;
  const isInt = (rk & 2) !== 0;
  let val;
  if (isInt) {
    val = rk >> 2;
  } else {
    const tmp = new Uint8Array(8);
    const v = rk & 0xfffffffc;
    tmp[4] = v & 0xff; tmp[5] = (v >> 8) & 0xff; tmp[6] = (v >> 16) & 0xff; tmp[7] = (v >> 24) & 0xff;
    val = new DataView(tmp.buffer).getFloat64(0, true);
  }
  return div100 ? val / 100 : val;
}

function _biffReadUnicodeString(records, state, hasLongLen) {
  function ensureBytes(n) {
    while (state.off + n > state.buf.length) {
      const next = records[state.recIdx + 1];
      if (!next || next.type !== 0x003C) throw new Error('SST CONTINUE terputus');
      const merged = new Uint8Array(state.buf.length - state.off + next.data.length);
      merged.set(state.buf.subarray(state.off), 0);
      merged.set(next.data, state.buf.length - state.off);
      state.buf = merged;
      state.off = 0;
      state.recIdx++;
    }
  }
  ensureBytes(hasLongLen ? 3 : 2);
  const charCount = hasLongLen ? _u16(state.buf, state.off) : state.buf[state.off];
  let off = state.off + (hasLongLen ? 2 : 1);
  let flags = state.buf[off++];
  let richRuns = 0, extBytes = 0;
  if (flags & 0x08) {
    state.off = off; ensureBytes(2); off = state.off;
    richRuns = _u16(state.buf, off); off += 2;
  }
  if (flags & 0x04) {
    state.off = off; ensureBytes(4); off = state.off;
    extBytes = _u32(state.buf, off); off += 4;
  }
  state.off = off;

  let out = '';
  let rem = charCount;
  let isUtf16 = (flags & 0x01) !== 0;
  while (rem > 0) {
    if (state.off >= state.buf.length) {
      const next = records[state.recIdx + 1];
      if (!next || next.type !== 0x003C) break;
      state.recIdx++;
      state.buf = next.data;
      isUtf16 = (state.buf[0] & 0x01) !== 0;
      state.off = 1;
    }
    const bpc = isUtf16 ? 2 : 1;
    const availChars = Math.floor((state.buf.length - state.off) / bpc);
    const take = Math.min(rem, availChars);
    if (take <= 0) break;
    out += isUtf16 ? _decodeUtf16LE(state.buf, state.off, take * 2) : _decodeLatin1(state.buf, state.off, take);
    state.off += take * bpc;
    rem -= take;
  }
  let skip = richRuns * 4 + extBytes;
  while (skip > 0) {
    const avail = state.buf.length - state.off;
    if (avail >= skip) { state.off += skip; skip = 0; }
    else {
      skip -= avail;
      const next = records[state.recIdx + 1];
      if (!next || next.type !== 0x003C) break;
      state.recIdx++;
      state.buf = next.data;
      state.off = 0;
    }
  }
  return out;
}

function parseXls(bytes) {
  const wb = _cfbExtractWorkbookStream(bytes);
  const records = [];
  for (let pos = 0; pos + 4 <= wb.length;) {
    const type = _u16(wb, pos);
    const len = _u16(wb, pos + 2);
    if (pos + 4 + len > wb.length) break;
    records.push({ type, offset: pos, data: wb.subarray(pos + 4, pos + 4 + len) });
    pos += 4 + len;
  }

  const boundSheets = [];
  const sst = [];
  const fmtMap = {};
  const xfFmtIds = [];
  const dateFmtIds = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    if (r.type === 0x0085 && r.data.length >= 8) {
      const sheetOff = _u32(r.data, 0);
      const nameLen = r.data[6];
      const flags = r.data[7];
      const name = (flags & 1) ? _decodeUtf16LE(r.data, 8, nameLen * 2) : _decodeLatin1(r.data, 8, nameLen);
      boundSheets.push({ name, offset: sheetOff });
    } else if (r.type === 0x00FC && r.data.length >= 8) {
      const cstUnique = _u32(r.data, 4);
      const st = { recIdx: i, buf: r.data, off: 8 };
      for (let s = 0; s < cstUnique; s++) {
        sst.push(_biffReadUnicodeString(records, st, true));
      }
      i = st.recIdx;
    } else if (r.type === 0x041E && r.data.length >= 5) {
      const fmtId = _u16(r.data, 0);
      const st = { recIdx: i, buf: r.data, off: 2 };
      const str = _biffReadUnicodeString(records, st, true);
      fmtMap[fmtId] = str;
      if (_isDateFmtStr(str)) dateFmtIds.add(fmtId);
    } else if (r.type === 0x00E0 && r.data.length >= 4) {
      xfFmtIds.push(_u16(r.data, 2));
    } else if (r.type === 0x000A && boundSheets.length) {
      break;
    }
  }

  const sheets = [];
  for (const bs of boundSheets) {
    const rowMap = new Map();
    let maxRow = -1;
    function setCell(rIdx, cIdx, val) {
      if (!rowMap.has(rIdx)) rowMap.set(rIdx, []);
      rowMap.get(rIdx)[cIdx] = val;
      if (rIdx > maxRow) maxRow = rIdx;
    }
    const startIdx = records.findIndex(r => r.offset >= bs.offset);
    if (startIdx < 0) continue;
    let lastFormulaPos = null;
    for (let i = startIdx; i < records.length; i++) {
      const r = records[i], d = r.data;
      if (r.type === 0x000A) break;
      if (r.type === 0x00FD && d.length >= 10) {
        const row = _u16(d, 0), col = _u16(d, 2), idx = _u32(d, 6);
        setCell(row, col, sst[idx] !== undefined ? sst[idx] : '');
      } else if ((r.type === 0x0204 || r.type === 0x00D6) && d.length >= 8) {
        const row = _u16(d, 0), col = _u16(d, 2);
        const st = { recIdx: i, buf: d, off: 6 };
        setCell(row, col, _biffReadUnicodeString(records, st, true));
      } else if (r.type === 0x0203 && d.length >= 14) {
        const row = _u16(d, 0), col = _u16(d, 2), xf = _u16(d, 4), num = _f64(d, 6);
        const isDt = dateFmtIds.has(xfFmtIds[xf]);
        setCell(row, col, isDt ? (_excelSerialToIso(num) || num) : num);
      } else if (r.type === 0x027E && d.length >= 10) {
        const row = _u16(d, 0), col = _u16(d, 2), xf = _u16(d, 4), num = _decodeRK(_u32(d, 6));
        const isDt = dateFmtIds.has(xfFmtIds[xf]);
        setCell(row, col, isDt ? (_excelSerialToIso(num) || num) : num);
      } else if (r.type === 0x00BD && d.length >= 6) {
        const row = _u16(d, 0), colFirst = _u16(d, 2);
        const nCols = Math.floor((d.length - 6) / 6);
        for (let k = 0; k < nCols; k++) {
          const xf = _u16(d, 4 + k * 6);
          const num = _decodeRK(_u32(d, 6 + k * 6));
          const isDt = dateFmtIds.has(xfFmtIds[xf]);
          setCell(row, colFirst + k, isDt ? (_excelSerialToIso(num) || num) : num);
        }
      } else if (r.type === 0x0006 && d.length >= 20) {
        const row = _u16(d, 0), col = _u16(d, 2), xf = _u16(d, 4);
        if (d[12] === 0xff && d[13] === 0xff) {
          if (d[6] === 0) lastFormulaPos = { row, col };
          else if (d[6] === 1) setCell(row, col, d[8] ? 'TRUE' : 'FALSE');
          else setCell(row, col, '');
        } else {
          const num = _f64(d, 6);
          const isDt = dateFmtIds.has(xfFmtIds[xf]);
          setCell(row, col, isDt ? (_excelSerialToIso(num) || num) : num);
        }
      } else if (r.type === 0x0207 && lastFormulaPos && d.length >= 3) {
        const st = { recIdx: i, buf: d, off: 0 };
        setCell(lastFormulaPos.row, lastFormulaPos.col, _biffReadUnicodeString(records, st, true));
        lastFormulaPos = null;
      } else if (r.type === 0x0205 && d.length >= 8) {
        const row = _u16(d, 0), col = _u16(d, 2);
        setCell(row, col, d[7] === 0 ? (d[6] ? 'TRUE' : 'FALSE') : '');
      }
    }
    const rows = [];
    for (let r = 0; r <= maxRow; r++) rows.push(rowMap.get(r) || []);
    sheets.push({ name: bs.name || `Sheet${sheets.length + 1}`, rows });
  }
  if (!sheets.length) throw new Error('Tidak ada worksheet yang terbaca pada file .xls');
  return sheets;
}

/* ===== SpreadsheetML 2003 XML (.xls XML) Fallback ===== */
function parseXmlSpreadsheet(text) {
  const sheets = [];
  const wsRe = /<Worksheet\s+([^>]*?)>([\s\S]*?)<\/Worksheet>/gi;
  let wm;
  while ((wm = wsRe.exec(text))) {
    const wa = _xmlAttrs(wm[1]);
    const name = wa['ss:Name'] || wa.Name || `Sheet${sheets.length + 1}`;
    const rows = [];
    const rowRe = /<Row(?:\s[^>]*)?>([\s\S]*?)<\/Row>/gi;
    let rm;
    while ((rm = rowRe.exec(wm[2]))) {
      const row = [];
      let colIdx = 0;
      const cellRe = /<Cell([^>]*?)(?:\/>|>([\s\S]*?)<\/Cell>)/gi;
      let cm;
      while ((cm = cellRe.exec(rm[1]))) {
        const ca = _xmlAttrs(cm[1]);
        if (ca['ss:Index']) colIdx = Math.max(0, +ca['ss:Index'] - 1);
        const dm = (cm[2] || '').match(/<Data([^>]*)>([\s\S]*?)<\/Data>/i);
        let val = dm ? _decodeXmlEntities(dm[2]) : '';
        if (dm) {
          const da = _xmlAttrs(dm[1]);
          if (da['ss:Type'] === 'Number' && val !== '' && !isNaN(Number(val))) val = Number(val);
        }
        row[colIdx++] = val;
      }
      rows.push(row);
    }
    sheets.push({ name, rows });
  }
  if (!sheets.length) throw new Error('Worksheet XML Spreadsheet tidak ditemukan');
  return sheets;
}

function parseExcelWorkbook(inputBuffer, fileName) {
  const bytes = _toUint8(inputBuffer);
  if (!bytes.length) return { ok: false, fileName: fileName || '', sheets: [], error: 'File Excel kosong.' };
  try {
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      return { ok: true, format: 'xlsx', fileName: fileName || 'mutasi.xlsx', sheets: parseXlsx(bytes) };
    }
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
      return { ok: true, format: 'xls', fileName: fileName || 'mutasi.xls', sheets: parseXls(bytes) };
    }
    const head = _decodeUtf8(bytes.subarray(0, 256)).trim();
    if (head.startsWith('<')) {
      return { ok: true, format: 'xls-xml', fileName: fileName || 'mutasi.xls', sheets: parseXmlSpreadsheet(_decodeUtf8(bytes)) };
    }
    return { ok: false, fileName: fileName || '', sheets: [], error: 'Format file tidak dikenali sebagai .xlsx atau .xls yang valid.' };
  } catch (e) {
    return { ok: false, fileName: fileName || '', sheets: [], error: 'Gagal membaca file Excel: ' + ((e && e.message) || 'format tidak valid') };
  }
}

/* ===== Field Parsing & Validation for Fixed 10-Column Mutasi Bank ===== */
function parseExcelNumber(raw) {
  if (raw == null || raw === '') return { ok: true, empty: true, value: 0 };
  if (typeof raw === 'number') {
    return isFinite(raw) ? { ok: true, empty: false, value: raw } : { ok: false, value: NaN };
  }
  let s = String(raw).trim().replace(/^rp\.?\s*/i, '').replace(/\s+/g, '');
  if (!s || s === '-') return { ok: true, empty: true, value: 0 };
  if (/^\(.*\)$/.test(s)) s = '-' + s.slice(1, -1);
  if (/[^0-9,.\-]/.test(s)) return { ok: false, value: NaN };
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) {
    s = s.replace(/,/g, '');
  } else if (/^-?\d+,\d{1,4}$/.test(s) && !s.includes('.')) {
    s = s.replace(',', '.');
  } else if (/^-?\d+(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return isFinite(n) ? { ok: true, empty: false, value: n } : { ok: false, value: NaN };
}

const _BULAN_MAP = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, february: 2,
  mar: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agu: 8, ags: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, nop: 11, november: 11, nopember: 11,
  des: 12, desember: 12, dec: 12, december: 12
};

function normalizeBulan(raw, defaultYear) {
  if (raw == null || raw === '') return { ok: false, bulan: '', tgl: '' };
  const yrDef = defaultYear || new Date().getFullYear();
  if (typeof raw === 'number' && isFinite(raw)) {
    if (Number.isInteger(raw) && raw >= 1 && raw <= 12) {
      const m = String(raw).padStart(2, '0');
      return { ok: true, bulan: `${yrDef}-${m}`, tgl: `${yrDef}-${m}-01` };
    }
    if (raw > 20000) {
      const iso = _excelSerialToIso(raw);
      if (iso) return { ok: true, bulan: iso.slice(0, 7), tgl: iso };
    }
    return { ok: false, bulan: '', tgl: '' };
  }
  const s = String(raw).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const mm = +m[2], dd = +m[3];
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      const b = `${m[1]}-${String(mm).padStart(2, '0')}`;
      return { ok: true, bulan: b, tgl: `${b}-${String(dd).padStart(2, '0')}` };
    }
    return { ok: false, bulan: '', tgl: '' };
  }
  m = s.match(/^(\d{4})[\/\-](\d{1,2})$/);
  if (m) {
    const mm = +m[2];
    if (mm >= 1 && mm <= 12) {
      const b = `${m[1]}-${String(mm).padStart(2, '0')}`;
      return { ok: true, bulan: b, tgl: `${b}-01` };
    }
    return { ok: false, bulan: '', tgl: '' };
  }
  m = s.match(/^(\d{1,2})[\/\-.](\d{4})$/);
  if (m) {
    const mm = +m[1];
    if (mm >= 1 && mm <= 12) {
      const b = `${m[2]}-${String(mm).padStart(2, '0')}`;
      return { ok: true, bulan: b, tgl: `${b}-01` };
    }
    return { ok: false, bulan: '', tgl: '' };
  }
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) {
    const dd = +m[1], mm = +m[2];
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      const b = `${m[3]}-${String(mm).padStart(2, '0')}`;
      return { ok: true, bulan: b, tgl: `${b}-${String(dd).padStart(2, '0')}` };
    }
    return { ok: false, bulan: '', tgl: '' };
  }
  if (/^\d{1,2}$/.test(s)) {
    const mm = +s;
    if (mm >= 1 && mm <= 12) {
      const b = `${yrDef}-${String(mm).padStart(2, '0')}`;
      return { ok: true, bulan: b, tgl: `${b}-01` };
    }
    return { ok: false, bulan: '', tgl: '' };
  }
  const clean = s.toLowerCase().replace(/[.,\/\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = clean.split(' ');
  if (parts.length === 1 && _BULAN_MAP[parts[0]]) {
    const b = `${yrDef}-${String(_BULAN_MAP[parts[0]]).padStart(2, '0')}`;
    return { ok: true, bulan: b, tgl: `${b}-01` };
  }
  if (parts.length === 2) {
    let mo = _BULAN_MAP[parts[0]], yr = parts[1];
    if (!mo && _BULAN_MAP[parts[1]]) { mo = _BULAN_MAP[parts[1]]; yr = parts[0]; }
    if (mo && /^\d{2,4}$/.test(yr)) {
      const fullY = yr.length === 2 ? '20' + yr : yr;
      const b = `${fullY}-${String(mo).padStart(2, '0')}`;
      return { ok: true, bulan: b, tgl: `${b}-01` };
    }
  }
  return { ok: false, bulan: '', tgl: '' };
}

function buildCoaLookup(c) {
  const coa = coaOf(c).m;
  const akunByCode = {}, akunByName = {}, subByCode = {}, subByName = {};
  for (const r of Object.values(coa)) {
    akunByCode[r.akun] = { akun: r.akun, namaAkun: r.namaAkun };
    akunByName[r.namaAkun.toLowerCase()] = { akun: r.akun, namaAkun: r.namaAkun };
    subByCode[r.code.toLowerCase()] = r;
    const nmKey = r.nama.toLowerCase();
    if (!subByName[nmKey]) subByName[nmKey] = [];
    subByName[nmKey].push(r);
  }
  return { akunByCode, akunByName, subByCode, subByName };
}

function _resolveAkunLK(raw, lookup) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (lookup.akunByCode[s]) return lookup.akunByCode[s];
  const low = s.toLowerCase();
  if (lookup.akunByName[low]) return lookup.akunByName[low];
  const m = s.match(/^(\d{4})\b/);
  if (m && lookup.akunByCode[m[1]]) return lookup.akunByCode[m[1]];
  return null;
}

function _resolveRincianAkun(raw, akunObj, lookup) {
  const s = String(raw || '').trim();
  if (!s) return { found: null, mismatchParent: null };
  const m = s.match(/^(\d{4}-\d{2})\b/);
  const byCode = lookup.subByCode[(m ? m[1] : s).toLowerCase()];
  if (byCode) {
    if (akunObj && byCode.akun !== akunObj.akun) return { found: null, mismatchParent: byCode };
    return { found: byCode, mismatchParent: null };
  }
  const byNames = lookup.subByName[s.toLowerCase()] || [];
  if (byNames.length) {
    if (akunObj) {
      const exact = byNames.find(x => x.akun === akunObj.akun);
      if (exact) return { found: exact, mismatchParent: null };
      return { found: null, mismatchParent: byNames[0] };
    }
    return { found: byNames[0], mismatchParent: null };
  }
  return { found: null, mismatchParent: null };
}

function bankRowFingerprint(row) {
  return [
    String(row.sumber || '').trim().toLowerCase(),
    String(row.bulan || '').trim(),
    String(row.keterangan || '').trim().toLowerCase(),
    Math.round((+row.masuk || 0) * 100),
    Math.round((+row.keluar || 0) * 100),
    +row.kurs || 1,
    Math.round(Math.abs(+row.nilai || 0) * 100),
    String(row.akunLKCode || row.akunLK || '').trim().toLowerCase(),
    String(row.rincianCode || row.rincianAkun || '').trim().toLowerCase()
  ].join('|');
}

function _normHeader(h) {
  return String(h || '')
    .normalize('NFKC')
    .replace(/[_\-\/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function validateBankExcelSheet(sheetRows, c, opts) {
  const o = opts || {};
  const existingRows = Array.isArray(o.existingRows) ? o.existingRows : [];
  const defaultYear = o.year || new Date().getFullYear();
  const rows = Array.isArray(sheetRows) ? sheetRows : [];

  let headerIdx = -1;
  let colMap = null;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const r = rows[i] || [];
    if (!r.some(v => String(v == null ? '' : v).trim() !== '')) continue;
    const found = {};
    let hits = 0;
    for (let j = 0; j < r.length; j++) {
      const normalized = _normHeader(r[j]);
      const aliasKey = BANK_EXCEL_HEADER_ALIASES[normalized];
      const key = aliasKey || BANK_EXCEL_HEADER_KEYS[normalized];
      if (key && found[key] === undefined) {
        found[key] = j;
        hits++;
      }
    }
    if (hits >= 3) {
      headerIdx = i;
      colMap = found;
      break;
    }
  }

  if (headerIdx < 0 || !colMap) {
    return {
      ok: false,
      error: 'Header tabel Mutasi Bank tidak ditemukan. Kolom wajib: ' + BANK_EXCEL_COLUMNS.join(', '),
      missingHeaders: BANK_EXCEL_COLUMNS.slice(),
      rows: [],
      summary: { totalRows: 0, validRows: 0, invalidRows: 0, duplicateRows: 0, totalMasuk: 0, totalKeluar: 0, toSaveCount: 0 }
    };
  }

  const missingHeaders = BANK_EXCEL_COLUMNS.filter(col => {
    const canonical = BANK_EXCEL_HEADER_KEYS[_normHeader(col)];
    if (canonical === 'nilai' && colMap.nilai === undefined && colMap.kurs !== undefined && colMap.masuk !== undefined && colMap.keluar !== undefined) {
      return false;
    }
    return colMap[canonical] === undefined;
  });
  if (missingHeaders.length) {
    return {
      ok: false,
      error: 'Header Excel tidak sesuai struktur 10 kolom. Kolom tidak ditemukan: ' + missingHeaders.join(', '),
      missingHeaders,
      rows: [],
      summary: { totalRows: 0, validRows: 0, invalidRows: 0, duplicateRows: 0, totalMasuk: 0, totalKeluar: 0, toSaveCount: 0 }
    };
  }

  const lookup = buildCoaLookup(c);
  const existingFps = new Set(existingRows.map(bankRowFingerprint));
  const batchFps = new Set();
  const parsedRows = [];
  let seqNo = existingRows.length + 1;
  let validCount = 0, invalidCount = 0, dupCount = 0, totalMasuk = 0, totalKeluar = 0;

  for (let rIdx = headerIdx + 1; rIdx < rows.length; rIdx++) {
    const raw = rows[rIdx] || [];
    const get = key => {
      const v = raw[colMap[key]];
      return v == null ? '' : v;
    };
    const allBlank = BANK_EXCEL_COLUMNS.every(col => {
      const v = get(BANK_EXCEL_HEADER_KEYS[_normHeader(col)]);
      return String(v).trim() === '';
    });
    if (allBlank) continue;

    const reasons = [];
    const rawNo = String(get('no')).trim();
    const no = rawNo !== '' ? rawNo : String(seqNo);
    seqNo++;

    const sumber = String(get('sumber')).trim();
    if (!sumber) reasons.push('Sumber kosong');

    const rawBulan = get('bulan');
    const bRes = normalizeBulan(rawBulan, defaultYear);
    if (!bRes.ok) reasons.push('Format Bulan tidak valid');

    const keterangan = String(get('keterangan')).trim();
    if (!keterangan) reasons.push('Keterangan kosong');

    const masukRes = parseExcelNumber(get('masuk'));
    const keluarRes = parseExcelNumber(get('keluar'));
    if (!masukRes.ok) reasons.push('Nominal Masuk bukan angka');
    if (!keluarRes.ok) reasons.push('Nominal Keluar bukan angka');
    const masuk = masukRes.ok ? masukRes.value : 0;
    const keluar = keluarRes.ok ? keluarRes.value : 0;
    if (masukRes.ok && masuk < 0) reasons.push('Nominal Masuk tidak boleh negatif');
    if (keluarRes.ok && keluar < 0) reasons.push('Nominal Keluar tidak boleh negatif');
    if (masuk > 0 && keluar > 0) reasons.push('Masuk dan Keluar tidak boleh sama-sama bernilai positif');
    if (masukRes.ok && keluarRes.ok && masuk === 0 && keluar === 0) reasons.push('Nominal Masuk atau Keluar wajib diisi (> 0)');

    const kursRaw = get('kurs');
    const kursRes = parseExcelNumber(kursRaw);
    let kurs = 1;
    if (!kursRes.ok) reasons.push('Kurs bukan angka');
    else if (!kursRes.empty) {
      if (kursRes.value <= 0) reasons.push('Kurs harus lebih besar dari 0');
      else kurs = kursRes.value;
    }

    const nilaiRaw = get('nilai');
    const nilaiRes = parseExcelNumber(nilaiRaw);
    let nilai = 0;
    if (!nilaiRes.ok) {
      reasons.push('Nilai bukan angka');
    } else if (nilaiRes.empty) {
      const baseNominal = masuk > 0 ? masuk : keluar;
      nilai = masuk > 0
        ? Math.round(baseNominal * kurs * 100) / 100
        : -Math.round(baseNominal * kurs * 100) / 100;
    } else {
      nilai = nilaiRes.value;
      const baseNominal = masuk > 0 ? masuk : keluar;
      if (baseNominal > 0 && kurs > 0) {
        const expected = Math.round(baseNominal * kurs * 100) / 100;
        if (Math.abs(Math.abs(nilai) - expected) > 1) {
          reasons.push(`Nilai (${nilai}) tidak sesuai dengan nominal x Kurs (${expected})`);
        } else if (masuk > 0 && nilai < 0) {
          reasons.push('Nilai untuk transaksi Masuk tidak boleh negatif');
        }
      }
    }

    const akunRaw = String(get('akunLK')).trim();
    const akunObj = _resolveAkunLK(akunRaw, lookup);
    if (!akunRaw) reasons.push('Akun LK kosong');
    else if (!akunObj) reasons.push(`Akun LK "${akunRaw}" tidak terdaftar pada COA sektor ${c.sektor}`);

    const rincianRaw = String(get('rincianAkun')).trim();
    const rincianRes = _resolveRincianAkun(rincianRaw, akunObj, lookup);
    if (!rincianRaw) reasons.push('Rincian Akun kosong');
    else if (rincianRes.mismatchParent) {
      reasons.push(`Rincian Akun "${rincianRaw}" milik Akun LK ${rincianRes.mismatchParent.akun}, bukan ${akunObj ? akunObj.akun : akunRaw}`);
    } else if (!rincianRes.found) {
      reasons.push(`Rincian Akun "${rincianRaw}" tidak terdaftar pada COA sektor ${c.sektor}`);
    }

    const item = {
      rowId: 'r-' + (rIdx + 1),
      line: rIdx + 1,
      no,
      sumber,
      bulan: bRes.ok ? bRes.bulan : String(rawBulan || '').trim(),
      tgl: bRes.ok ? bRes.tgl : '',
      keterangan,
      masuk,
      keluar,
      kurs,
      nilai,
      akunLK: akunObj ? `${akunObj.akun} ${akunObj.namaAkun}` : akunRaw,
      akunLKCode: akunObj ? akunObj.akun : '',
      rincianAkun: rincianRes.found ? `${rincianRes.found.code} ${rincianRes.found.nama}` : rincianRaw,
      rincianCode: rincianRes.found ? rincianRes.found.code : '',
      status: 'valid',
      reason: ''
    };

    if (reasons.length) {
      item.status = 'invalid';
      item.reason = reasons.join('; ');
      invalidCount++;
    } else {
      const fp = bankRowFingerprint(item);
      item.fp = fp;
      if (existingFps.has(fp) || batchFps.has(fp)) {
        item.status = 'duplicate';
        item.reason = existingFps.has(fp) ? 'Sudah ada di Mutasi Bank' : 'Duplikat dalam file Excel';
        dupCount++;
      } else {
        batchFps.add(fp);
        validCount++;
        totalMasuk += masuk;
        totalKeluar += keluar;
      }
    }
    parsedRows.push(item);
  }

  return {
    ok: true,
    error: '',
    missingHeaders: [],
    rows: parsedRows,
    summary: {
      totalRows: parsedRows.length,
      validRows: validCount,
      invalidRows: invalidCount,
      duplicateRows: dupCount,
      totalMasuk,
      totalKeluar,
      toSaveCount: validCount
    }
  };
}

function getBankCoaCatalog(c) {
  const coa = coaOf(c).m;
  return Object.values(coa)
    .filter(a => a && a.code && !/\(rekening \d+ - belum diisi\)/i.test(String(a.nama || '')))
    .map(a => ({
      code: a.code,
      nama: a.nama,
      akun: a.akun,
      namaAkun: a.namaAkun,
      kel: a.kel,
      pos: a.pos,
      n: a.n
    }));
}

function applyBankRecommendationToRow(row, c, opts) {
  if (!row || !c) return { ok: false, error: 'Data baris atau perusahaan tidak valid.' };
  const o = opts || {};
  const lookup = buildCoaLookup(c);
  const code = String(o.rincianCode || '').trim();
  if (!code) return { ok: false, error: 'Kode akun rekomendasi kosong.' };
  const sub = lookup.subByCode[code.toLowerCase()];
  if (!sub) return { ok: false, error: `Kode akun "${code}" tidak terdaftar pada COA aktif.` };

  if (row.originalKeterangan === undefined) {
    row.originalKeterangan = row.keterangan;
  }
  if (typeof o.normalizedDescription === 'string' && o.normalizedDescription.trim()) {
    row.keterangan = o.normalizedDescription.trim();
  }
  row.akunLKCode = sub.akun;
  row.akunLK = `${sub.akun} ${sub.namaAkun}`;
  row.rincianCode = sub.code;
  row.rincianAkun = `${sub.code} ${sub.nama}`;
  if (o.aiMeta && typeof o.aiMeta === 'object') {
    row.aiType = o.aiMeta.transaction_type || row.aiType || '';
    row.aiCounterparty = o.aiMeta.counterparty || row.aiCounterparty || '';
    row.aiConfidence = typeof o.aiMeta.confidence === 'number' ? o.aiMeta.confidence : row.aiConfidence;
    row.aiOriginalDesc = row.originalKeterangan;
  }
  return { ok: true };
}

function revalidateBankExcelRows(rows, c, existingRows) {
  const list = Array.isArray(rows) ? rows : [];
  const lookup = buildCoaLookup(c);
  const existingFps = new Set((Array.isArray(existingRows) ? existingRows : []).map(bankRowFingerprint));
  const batchFps = new Set();
  let validCount = 0, invalidCount = 0, dupCount = 0, totalMasuk = 0, totalKeluar = 0;

  for (const item of list) {
    const reasons = [];
    if (!String(item.sumber || '').trim()) reasons.push('Sumber kosong');
    if (!item.tgl) reasons.push('Format Bulan tidak valid');
    if (!String(item.keterangan || '').trim()) reasons.push('Keterangan kosong');
    const masuk = +item.masuk || 0;
    const keluar = +item.keluar || 0;
    if (masuk < 0) reasons.push('Nominal Masuk tidak boleh negatif');
    if (keluar < 0) reasons.push('Nominal Keluar tidak boleh negatif');
    if (masuk > 0 && keluar > 0) reasons.push('Masuk dan Keluar tidak boleh sama-sama bernilai positif');
    if (masuk === 0 && keluar === 0) reasons.push('Nominal Masuk atau Keluar wajib diisi (> 0)');

    const akunObj = _resolveAkunLK(item.akunLKCode || item.akunLK, lookup);
    if (!akunObj) reasons.push(`Akun LK "${item.akunLK || ''}" tidak terdaftar pada COA sektor ${c.sektor}`);
    const rincianRes = _resolveRincianAkun(item.rincianCode || item.rincianAkun, akunObj, lookup);
    if (rincianRes.mismatchParent) {
      reasons.push(`Rincian Akun "${item.rincianAkun}" milik Akun LK ${rincianRes.mismatchParent.akun}, bukan ${akunObj ? akunObj.akun : item.akunLK}`);
    } else if (!rincianRes.found) {
      reasons.push(`Rincian Akun "${item.rincianAkun || ''}" tidak terdaftar pada COA sektor ${c.sektor}`);
    }

    if (akunObj) {
      item.akunLKCode = akunObj.akun;
      item.akunLK = `${akunObj.akun} ${akunObj.namaAkun}`;
    }
    if (rincianRes.found) {
      item.rincianCode = rincianRes.found.code;
      item.rincianAkun = `${rincianRes.found.code} ${rincianRes.found.nama}`;
    }

    if (reasons.length) {
      item.status = 'invalid';
      item.reason = reasons.join('; ');
      invalidCount += 1;
    } else {
      const fp = bankRowFingerprint(item);
      item.fp = fp;
      if (existingFps.has(fp) || batchFps.has(fp)) {
        item.status = 'duplicate';
        item.reason = existingFps.has(fp) ? 'Sudah ada di Mutasi Bank' : 'Duplikat dalam file Excel';
        dupCount += 1;
      } else {
        batchFps.add(fp);
        item.status = 'valid';
        item.reason = '';
        validCount += 1;
        totalMasuk += masuk;
        totalKeluar += keluar;
      }
    }
  }

  return {
    ok: true,
    error: '',
    missingHeaders: [],
    rows: list,
    summary: {
      totalRows: list.length,
      validRows: validCount,
      invalidRows: invalidCount,
      duplicateRows: dupCount,
      totalMasuk,
      totalKeluar,
      toSaveCount: validCount
    }
  };
}

function commitBankExcelImport(c, rek, year, validationResult) {
  if (!validationResult || !validationResult.ok) return { ok: false, added: 0, msg: (validationResult && validationResult.error) || 'Tidak ada data valid untuk disimpan.' };
  c.bank = c.bank || {};
  const key = rek + '|' + year;
  const B = c.bank[key] = c.bank[key] || { csv: '', saldoAwal: (c.saldoAwal || {})[rek] || 0, abaikan: {} };
  B.rows = Array.isArray(B.rows) ? B.rows : [];
  const existingFps = new Set(B.rows.map(bankRowFingerprint));
  let added = 0;
  for (const row of validationResult.rows) {
    if (row.status !== 'valid') continue;
    const fp = row.fp || bankRowFingerprint(row);
    if (existingFps.has(fp)) continue;
    existingFps.add(fp);
    B.rows.push({
      no: row.no,
      sumber: row.sumber,
      bulan: row.bulan,
      tgl: row.tgl,
      keterangan: row.keterangan,
      masuk: row.masuk,
      keluar: row.keluar,
      kurs: row.kurs,
      nilai: row.nilai,
      akunLK: row.akunLK,
      akunLKCode: row.akunLKCode,
      rincianAkun: row.rincianAkun,
      rincianCode: row.rincianCode,
      fp
    });
    added++;
  }
  return { ok: true, added };
}
