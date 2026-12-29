/* Penulis berkas Excel untuk kertas kerja: garis tabel, huruf tebal, format angka, dan rumus.
   Tidak memakai pustaka luar dan tidak menyentuh layar.
   lembar = [{nama, lebar: [jumlah huruf per kolom], baris: [{sel: [null | {v, f, g}], gabung: [kolom awal, kolom akhir]}]}]
   satukan = [alamat sel gabungan], beku = {c, r} kolom dan baris yang tetap terlihat, saring = alamat tombol saring.
   v = teks atau angka, f = rumus tanpa tanda sama dengan, g = nama gaya di GAYA. */
(root => {
  'use strict';
  const HURUF = ['<font><sz val="10"/><name val="Arial"/></font>', '<font><b/><sz val="10"/><name val="Arial"/></font>', '<font><b/><sz val="14"/><name val="Arial"/></font>', '<font><i/><sz val="9"/><color rgb="FF666666"/><name val="Arial"/></font>', '<font><b/><sz val="11"/><name val="Arial"/></font>'];
  const ISI = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>', ...['FFD9E2F3', 'FFF2F2F2', 'FFFFFFCC'].map(w => `<fill><patternFill patternType="solid"><fgColor rgb="${w}"/></patternFill></fill>`)];
  const FMT = { angka: 164, tanggal: 165, persen: 166 };
  /* nama: [huruf, isi, garis, format, rata] */
  const GAYA = { biasa: [0, 0, 0, 0, ''], kepalaG: [1, 4, 1, 0, 'kepala'], glT: [0, 0, 1, 0, ''], ket1: [3, 0, 0, 0, ''], judul: [2, 0, 0, 0, 'judul'], sub: [4, 0, 0, 0, 'judul'], ket: [3, 0, 0, 0, 'teks'], label: [1, 0, 0, 0, ''], kepala: [1, 2, 1, 0, 'kepala'], teks: [0, 0, 1, 0, 'teks'], angka: [0, 0, 1, FMT.angka, ''], tanggal: [0, 0, 1, FMT.tanggal, 'kiri'], persen: [0, 0, 1, FMT.persen, 'kiri'], teksT: [1, 3, 1, 0, 'teks'], angkaT: [1, 3, 1, FMT.angka, ''], tandatangan: [0, 0, 2, 0, ''] };
  const RATA = { '': '<alignment vertical="top"/>', judul: '<alignment vertical="center"/>', teks: '<alignment vertical="top" wrapText="1"/>', kiri: '<alignment horizontal="left" vertical="top"/>', kepala: '<alignment horizontal="center" vertical="center" wrapText="1"/>' };
  const NOMOR = Object.fromEntries(Object.keys(GAYA).map((k, i) => [k, i]));
  const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const aman = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const kolom = i => (i > 25 ? kolom(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
  const garis = '<border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom><diagonal/></border>';

  const gaya = () => `${XML}<styleSheet xmlns="${NS}"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0;(#,##0);0"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="0.00%"/></numFmts><fonts count="${HURUF.length}">${HURUF.join('')}</fonts><fills count="${ISI.length}">${ISI.join('')}</fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border>${garis}<border><left/><right/><top/><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${Object.keys(GAYA).length}">${Object.values(GAYA).map(([h, i, g, f, r]) => `<xf numFmtId="${f}" fontId="${h}" fillId="${i}" borderId="${g}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${RATA[r]}</xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  function sel(x, r, c) {
    if (!x) return '';
    const a = `r="${kolom(c)}${r}" s="${NOMOR[x.g] ?? 0}"`, num = typeof x.v === 'number' && Number.isFinite(x.v);
    if (x.f) return `<c ${a}${num ? '' : ' t="str"'}><f>${aman(x.f)}</f><v>${num ? x.v : aman(x.v ?? '')}</v></c>`;
    if (num) return `<c ${a}><v>${x.v}</v></c>`;
    return x.v == null || x.v === '' ? `<c ${a}/>` : `<c ${a} t="inlineStr"><is><t xml:space="preserve">${aman(x.v)}</t></is></c>`;
  }
  /* tinggi baris dihitung dari teks yang melipat, karena Excel tidak menghitungnya sendiri untuk sel gabungan */
  function tinggi(b, lebar) {
    let n = 1;
    b.sel.forEach((x, c) => {
      if (!x || typeof x.v !== 'string' || !['teks', 'kepala'].includes((GAYA[x.g] || [])[4])) return;
      const tebal = x.g === 'kepala' ? 1.25 : x.g === 'teksT' ? 1.1 : 1;
      const w = b.gabung && c === b.gabung[0] ? lebar.slice(b.gabung[0], b.gabung[1] + 1).reduce((s, v) => s + v, 0) : lebar[c] || 10;
      n = Math.max(n, x.v.split('\n').reduce((s, t) => s + Math.max(1, Math.ceil(t.length * tebal / w)), 0));
    });
    return b.sel.some(x => x && x.g === 'judul') ? 21 : n * 13 + 2;
  }
  const rebah = L => L.lebar.length > 5;
  /* lembar yang hanya lewat sedikit dari satu halaman A4 dikecilkan jadi satu halaman, supaya tanda tangannya tidak terpisah */
  function muat(L, T) {
    const [w, h] = rebah(L) ? [784, 522] : [537, 769], skala = Math.min(1, w / L.lebar.reduce((s, x) => s + (x * 7 + 5) * 0.75, 0));
    return T.reduce((s, x) => s + x, 0) * skala <= h * 1.35;
  }
  function lembar(L) {
    const G = [...(L.satukan || [])], bk = L.beku, T = L.baris.map(b => tinggi(b, L.lebar)), isi = L.baris.map((b, i) => {
      if (b.gabung && b.gabung[1] > b.gabung[0]) G.push(`${kolom(b.gabung[0])}${i + 1}:${kolom(b.gabung[1])}${i + 1}`);
      return `<row r="${i + 1}" ht="${T[i]}" customHeight="1">${b.sel.map((x, c) => sel(x, i + 1, c)).join('')}</row>`;
    }).join('');
    return `${XML}<worksheet xmlns="${NS}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"${bk ? `><pane xSplit="${bk.c}" ySplit="${bk.r}" topLeftCell="${kolom(bk.c)}${bk.r + 1}" activePane="bottomRight" state="frozen"/></sheetView>` : '/>'}</sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${L.lebar.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${isi}</sheetData>${L.saring ? `<autoFilter ref="${L.saring}"/>` : ''}${G.length ? `<mergeCells count="${G.length}">${G.map(g => `<mergeCell ref="${g}"/>`).join('')}</mergeCells>` : ''}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${rebah(L) ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="${muat(L, T) ? 1 : 0}"/></worksheet>`;
  }
  /* nama lembar: paling panjang 31 huruf, tanpa tanda yang dilarang Excel, dan tidak kembar */
  function namaLembar(L) {
    const ada = new Set();
    return L.map(l => { const n = String(l.nama).replace(/[\\/?*[\]:]/g, ' ').replace(/^'+|'+$/g, '').slice(0, 31).trim() || 'Lembar'; let k = n, i = 2; while (ada.has(k.toLowerCase())) k = `${n.slice(0, 27)} ${i++}`; ada.add(k.toLowerCase()); return k; });
  }
  function berkas(L) {
    const N = namaLembar(L), T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    return {
      '[Content_Types].xml': `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}styles+xml"/>${L.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${T}worksheet+xml"/>`).join('')}</Types>`,
      '_rels/.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': `${XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${N.map((n, i) => `<sheet name="${aman(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
      'xl/_rels/workbook.xml.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${L.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${L.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': gaya(),
      ...Object.fromEntries(L.map((l, i) => [`xl/worksheets/sheet${i + 1}.xml`, lembar(l)]))
    };
  }

  const TABEL = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TABEL[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  /* zip tanpa pemampatan */
  function zip(F, padat = {}) {
    const enc = new TextEncoder(), out = [], pusat = []; let pos = 0;
    const angka = (...P) => { const b = new Uint8Array(P.reduce((s, p) => s + p[1], 0)), d = new DataView(b.buffer); let i = 0; P.forEach(([v, n]) => { n === 4 ? d.setUint32(i, v, true) : d.setUint16(i, v, true); i += n; }); return b; };
    const taruh = b => { out.push(b); pos += b.length; };
    Object.entries(F).forEach(([n, t]) => {
      const nm = enc.encode(n), d = enc.encode(t), c = crc(d), p = padat[n] || d, umum = [[20, 2], [0x800, 2], [padat[n] ? 8 : 0, 2], [0, 2], [0x21, 2], [c, 4], [p.length, 4], [d.length, 4], [nm.length, 2], [0, 2]], awal = pos;
      taruh(angka([0x04034b50, 4], ...umum)); taruh(nm); taruh(p);
      pusat.push(angka([0x02014b50, 4], [20, 2], ...umum, [0, 2], [0, 2], [0, 2], [0, 4], [awal, 4]), nm);
    });
    const mulai = pos; pusat.forEach(taruh);
    const n = Object.keys(F).length; taruh(angka([0x06054b50, 4], [0, 2], [0, 2], [n, 2], [n, 2], [pos - mulai, 4], [mulai, 4], [0, 2]));
    const semua = new Uint8Array(pos); let i = 0; out.forEach(b => { semua.set(b, i); i += b.length; }); return semua;
  }
  const buat = L => zip(berkas(L));
  /* sama dengan buat, tetapi dimampatkan browser. Untuk lembar yang ribuan baris */
  const buatPadat = async L => {
    const F = berkas(L), P = {};
    if (typeof CompressionStream !== 'undefined') for (const n of Object.keys(F)) P[n] = new Uint8Array(await new Response(new Blob([F[n]]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    return zip(F, P);
  };

  /* ---------- satu tabel layar menjadi baris Excel ----------
     T = {kepala: [teks], baris: [{g: ''|'hd'|'sub'|'tot', sel: [{v, k: 'angka'|'tanggal'|'persen'|'teks', n: jumlah kolom}]}]}, mulai = nomor baris Excel untuk kepala tabel.
     Rumus hanya dipasang bila hasilnya sama dengan angka di layar: Koreksi = Penelaah - SPT, dan Jumlah = SUM baris di atasnya. */
  function tabel(T, mulai) {
    const K = T.kepala.length, selisih = [];
    T.kepala.forEach((h, c) => {
      const m = /^Koreksi\s*(.*)$/.exec(h); if (!m) return;
      const cari = s => T.kepala.findIndex(x => x === `${m[1]} ${s}`.trim());
      let a = cari('SPT'), b = cari('Penelaah');
      if ((a < 0 || b < 0) && /SPT$/.test(T.kepala[c - 2] || '') && /Penelaah$/.test(T.kepala[c - 1] || '')) { a = c - 2; b = c - 1; }
      if (a >= 0 && b >= 0) selisih.push([c, a, b]);
    });
    const tanpa = T.kepala.indexOf('Masa tanpa SPT');   /* KKP gabungan: Koreksi = Penelaah - Masa tanpa SPT - SPT */
    const out = [{ sel: T.kepala.map(h => ({ v: h, g: 'kepala' })) }], num = x => x && typeof x.v === 'number', dekat = (a, b) => Math.abs(a - b) < 1.5;
    let grup = [];
    T.baris.forEach((b, i) => {
      const r = mulai + 1 + i, tebal = b.g ? 'T' : '', L = []; let gabung = null;
      b.sel.forEach(x => {
        const g = x.k === 'angka' ? `angka${tebal}` : x.k === 'tanggal' || x.k === 'persen' ? (tebal ? 'teksT' : x.k) : `teks${tebal}`, c = L.length;
        L.push({ v: x.v, g }); for (let n = 1; n < (x.n || 1) && L.length < K; n++) L.push({ v: '', g });
        if ((x.n || 1) > 1 && !gabung) gabung = [c, Math.min(K, c + x.n) - 1];
      });
      while (L.length < K) L.push({ v: '', g: `teks${tebal}` });
      const jumlah = /^Jumlah\b/.test(String(L[0].v)) && grup.length;
      if (jumlah) L.forEach((x, c) => { if (num(x) && dekat(grup.reduce((s, z) => s + (num(z.L[c]) ? z.L[c].v : 0), 0), x.v)) x.f = `SUM(${kolom(c)}${grup[0].r}:${kolom(c)}${grup[grup.length - 1].r})`; });
      selisih.forEach(([c, a, p]) => {
        const t = tanpa >= 0 && num(L[tanpa]) ? L[tanpa].v : 0;
        if (num(L[c]) && num(L[a]) && num(L[p]) && dekat(L[p].v - t - L[a].v, L[c].v)) L[c].f = `${kolom(p)}${r}-${kolom(a)}${r}${t ? `-${kolom(tanpa)}${r}` : ''}`;
      });
      grup = b.g ? [] : [...grup, { r, L }];
      out.push({ sel: L, gabung });
    });
    return out;
  }

  root.ExcelKertas = Object.freeze({ buat, buatPadat, berkas, zip, tabel, kolom, namaLembar, GAYA: Object.keys(GAYA) });
  if (typeof module !== 'undefined') module.exports = root.ExcelKertas;
})(typeof window !== 'undefined' ? window : globalThis);
