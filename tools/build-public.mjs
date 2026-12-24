/* Menyalin berkas yang dibutuhkan browser ke public/, supaya hosting tidak ikut menyajikan server.js, tes, atau alat build.
   Pakai: node tools/build-public.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public');
const SOURCES = ['index.html', 'index-lama.html', 'web', 'src/core', 'style.css',
  'ai.js', 'akun.js', 'app.js', 'data.js', 'engine.js', 'excel.js', 'main.js', 'pajak.js', 'tax.js'];

fs.rmSync(OUT, { recursive: true, force: true });
for (const name of SOURCES) fs.cpSync(path.join(ROOT, name), path.join(OUT, name), { recursive: true });

/* setiap berkas lokal yang dirujuk halaman harus ikut */
for (const page of ['index.html', 'index-lama.html']) {
  const html = fs.readFileSync(path.join(OUT, page), 'utf8');
  for (const [, link] of html.matchAll(/(?:src|href)="([^"#:]+\.(?:m?js|css))"/g)) {
    if (!fs.existsSync(path.join(OUT, link))) throw new Error(`${page} merujuk ${link}, tetapi berkasnya tidak ikut disalin.`);
  }
}
console.log(`Selesai: public/ (${fs.readdirSync(OUT, { recursive: true }).length} berkas dan folder)`);
