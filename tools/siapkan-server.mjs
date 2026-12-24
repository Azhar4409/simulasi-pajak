/* Menyiapkan database server: membuat tabel, lalu akun Direktur bila belum ada.
   Pakai: node tools/siapkan-server.mjs            (menanyakan alamat database, tidak ditampilkan dan tidak disimpan)
          node tools/siapkan-server.mjs --akun     (menambah satu akun Direktur lagi) */
import readline from 'node:readline';
import pg from 'pg';
import { applySchema, createUser } from '../server/accounts.mjs';

function ask(question, hidden = false) {
  return new Promise(resolve => {
    const prompt = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) prompt._writeToOutput = () => {};
    process.stdout.write(question);
    prompt.question('', answer => { prompt.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
  });
}

const url = process.env.DATABASE_URL || await ask('Alamat database (DATABASE_URL), tidak akan tampil: ', true);
const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 10000 });
try {
  await client.connect();
  await client.query('BEGIN');
  await applySchema(client);
  await client.query('COMMIT');
  console.log('Tabel siap.');
  const { rows: [{ jumlah }] } = await client.query("SELECT count(*)::int AS jumlah FROM akpajak.users WHERE role = 'DIREKTUR' AND active");
  if (jumlah && !process.argv.includes('--akun')) console.log(`Sudah ada ${jumlah} akun Direktur. Akun lain ditambah dari Pengaturan di aplikasi.`);
  else {
    const username = await ask('Nama masuk Direktur: ');
    const name = await ask('Nama lengkap: ');
    const password = await ask('Kata sandi (minimal 10 karakter), tidak akan tampil: ', true);
    if (password !== await ask('Ulangi kata sandi: ', true)) throw new TypeError('Kedua kata sandi tidak sama. Jalankan lagi.');
    await createUser(client, { username, name, role: 'DIREKTUR', password, mustChange: false });
    console.log('Akun Direktur dibuat. Silakan masuk lewat aplikasi.');
  }
} catch (error) {
  console.error('Gagal:', error instanceof TypeError ? error.message : `${error.code || error.name}. Periksa alamat database dan koneksi.`);
  process.exitCode = 1;
} finally { await client.end().catch(() => {}); }
