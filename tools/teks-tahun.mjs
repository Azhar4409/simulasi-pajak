/* Desain menulis tahun 2026 sebagai teks tetap. Modul ini, dipakai saat build, menggantinya menjadi tahun buku
   yang sedang dibuka (window.TAHUN). Nomor peraturan dan tarif bertanggal tidak disentuh. */

/* Potongan teks di dalam kode: string dan bagian teks template literal. Komentar, regex, dan kode dilewati. */
export function textParts(code) {
  const out = [], stack = [];
  let i = 0, last = '', word = '';
  const template = () => { /* i tepat sesudah ` pembuka atau } penutup ${} */
    const start = i;
    while (i < code.length) {
      if (code[i] === '\\') { i += 2; continue; }
      if (code[i] === '`') { out.push({ kind: 'template', start, end: i }); i++; last = '`'; return; }
      if (code[i] === '$' && code[i + 1] === '{') {
        out.push({ kind: 'template', start, end: i });
        i += 2; stack.push('${'); last = '{';
        return;
      }
      i++;
    }
  };
  const regexAllowed = () => !last || '(,=:[!&|?{};+-*%~^<>'.includes(last) ||
    (last === 'w' && /^(return|typeof|case|in|of|do|else|void|delete)$/.test(word));
  while (i < code.length) {
    const c = code[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && code[i + 1] === '/') { i = code.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && code[i + 1] === '*') { i = code.indexOf('*/', i) + 2; continue; }
    if (c === '/' && regexAllowed()) {
      let set = false;
      for (i++; i < code.length; i++) {
        if (code[i] === '\\') i++;
        else if (code[i] === '[') set = true;
        else if (code[i] === ']') set = false;
        else if (code[i] === '/' && !set) break;
      }
      i++;
      while (/[a-z]/.test(code[i])) i++;
      last = ')';
      continue;
    }
    if (c === "'" || c === '"') {
      const start = i++;
      while (code[i] !== c) i += code[i] === '\\' ? 2 : 1;
      i++;
      out.push({ kind: 'string', start, end: i, previous: last });
      last = 's';
      continue;
    }
    if (c === '`') { i++; template(); continue; }
    if (/[\w$]/.test(c)) {
      const start = i;
      while (i < code.length && /[\w$]/.test(code[i])) i++;
      word = code.slice(start, i);
      last = 'w';
      continue;
    }
    if (c === '{') stack.push('{');
    if (c === '}' && stack.pop() === '${') { i++; template(); continue; }
    last = c;
    i++;
  }
  return out;
}

const PERATURAN = /(PP 20\/|PMK \d+\/|KT-\d+\/|22 Apr |mulai 1 Jan |KP\.xxxx\/|INV-)$/;

function valueFor(match, text) {
  const before = text.slice(0, match.index), after = text.slice(match.index + match[0].length);
  if (match[0] === '14 Des 2026') return 'TAHUN.posTxt';
  if (match[0] === 'tanggal simulasi') return 'TAHUN.sebut';
  if (match[0] === '2027') return /terbawa ke $/.test(before) ? 'TAHUN.depan' : '';
  if (PERATURAN.test(before) || /^\+ = /.test(after) || /^['"]2025-01-01['"]$/.test(text)) return '';
  return match[0] === '2026' ? 'TAHUN.Y' : 'TAHUN.lalu';
}

/* skip: [awal, akhir] bagian kode yang tidak boleh diubah (data contoh) */
export function yearText(code, skip) {
  const edits = [];
  for (const part of textParts(code)) {
    if (part.start > skip[0] && part.start < skip[1]) continue;
    const text = code.slice(part.start, part.end);
    const marks = [...text.matchAll(/14 Des 2026|tanggal simulasi|202[567]/g)].map(match => [match, valueFor(match, text)]).filter(mark => mark[1]);
    if (!marks.length) continue;
    if (part.kind === 'template') {
      for (const [match, value] of marks) {
        const start = part.start + match.index;
        edits.push([start, start + match[0].length, `\${${value}}`]);
      }
      continue;
    }
    const quote = text[0], pieces = [];
    let at = 1;
    for (const [match, value] of marks) {
      pieces.push(quote + text.slice(at, match.index) + quote, value);
      at = match.index + match[0].length;
    }
    pieces.push(quote + text.slice(at, -1) + quote);
    const joined = pieces.filter((piece, index) => index === 0 || piece !== quote + quote).join('+');
    const isKey = '{,'.includes(part.previous) && /^\s*:/.test(code.slice(part.end, part.end + 5));
    edits.push([part.start, part.end, isKey ? `[${joined}]` : `(${joined})`]);
  }
  for (const [start, end, value] of edits.reverse()) code = code.slice(0, start) + value + code.slice(end);
  return code;
}
