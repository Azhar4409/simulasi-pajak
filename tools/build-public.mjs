/* Menyalin berkas yang dibutuhkan browser ke public/, supaya hosting tidak ikut menyajikan server.js, tes, atau alat build.
   Pakai: node tools/build-public.mjs */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public');
/* Hosting selalu memakai mode server. Core lokal, akun demonya, dan tampilan lama (index-lama.html) hanya untuk dijalankan di komputer sendiri. */
const SOURCES = ['index.html', 'ai.js', 'tax.js', 'web',
  ...['auth', 'backup', 'company', 'core-api', 'database', 'legacy-migration', 'permissions', 'web-book'].map(name => `src/core/${name}.mjs`)];

fs.rmSync(OUT, { recursive: true, force: true });
for (const name of SOURCES) fs.cpSync(path.join(ROOT, name), path.join(OUT, name), { recursive: true });

/* setiap berkas lokal yang dirujuk harus ikut */
const files = fs.readdirSync(OUT, { recursive: true }).map(name => path.join(OUT, name)).filter(name => fs.statSync(name).isFile());
const mustExist = (from, link) => { if (!fs.existsSync(path.resolve(path.dirname(from), link))) throw new Error(`${path.relative(OUT, from)} merujuk ${link}, tetapi berkasnya tidak ikut disalin.`); };
const page = path.join(OUT, 'index.html');
let html = fs.readFileSync(page, 'utf8');
for (const [, link] of html.matchAll(/(?:src|href)="([^"#:]+\.(?:m?js|css))"/g)) mustExist(page, link);
for (const file of files.filter(name => name.endsWith('.mjs'))) {
  for (const [, link] of fs.readFileSync(file, 'utf8').matchAll(/^(?:import|export) .*from '(\.[^']+)'/gm)) mustExist(file, link);
}

/* yang tidak boleh sampai ke browser pengguna */
const SECRETS = [/Demo123!/, /DEMO_PASSWORD/, /AIza[\w-]{30,}/, /sk-or-v1-\w{40,}/, /postgres(?:ql)?:\/\/\w/];
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  const found = SECRETS.find(pattern => pattern.test(text));
  if (found) throw new Error(`${path.relative(OUT, file)} memuat teks rahasia (${found}).`);
}

/* CSP: hanya skrip aplikasi, pustaka Excel, dan penangan yang memang tertulis di kode yang boleh berjalan */
const hash = text => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
const handlers = new Set([...fs.readFileSync(path.join(OUT, 'web', 'app.js'), 'utf8').matchAll(/ on(?:click|change|submit|input)="([^"]*)"/g)].map(match => match[1]));
for (const code of handlers) if (code.includes('${')) throw new Error(`Penangan "${code.slice(0, 40)}" berubah-ubah, tidak bisa masuk CSP.`);
const XLSX = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
const policy = ["default-src 'self'", `script-src 'self' ${XLSX} 'unsafe-hashes' ${[...inline, ...handlers].map(hash).join(' ')}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", 'font-src https://fonts.gstatic.com', "img-src 'self' data: blob:",
  "connect-src 'self' data: blob:", "frame-src 'self' data: blob:", "object-src 'none'", "base-uri 'none'", "form-action 'none'"].join('; ');
html = html.replace('<meta charset="utf-8">', `$&\n<meta http-equiv="Content-Security-Policy" content="${policy}">`);
fs.writeFileSync(page, html);
console.log(`Selesai: public/ (${fs.readdirSync(OUT, { recursive: true }).length} berkas dan folder)`);
