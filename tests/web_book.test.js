'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const {
  LocalAuthService, CompanyService, initializeSeedData, createWebBookApi, requiredPermissions, webBookId,
  DEMO_PASSWORD, DEMO_COMPANY_ID, SEED_COMPANY_ID
} = require('../src/core/index.mjs');

const copy = value => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
class MemoryStore {
  constructor() { this.data = { users: new Map(), companies: new Map(), entities: new Map() }; }
  async get(name, key) { return copy(this.data[name].get(key)); }
  async list(name, filter = {}) {
    return [...this.data[name].values()].map(copy).filter(row => !filter.entityType || row.entityType === filter.entityType);
  }
  async put(name, value) { this.data[name].set(value.id, copy(value)); }
  async delete(name, key) { this.data[name].delete(key); }
  async putCompanyAndGrant(company, user) { await this.put('companies', company); await this.put('users', user); }
  async addCompanyAndGrant(company, user) { await this.putCompanyAndGrant(company, user); }
  async seedIfMissing({ users, companies }) {
    for (const user of users) await this.put('users', user);
    for (const company of companies) await this.put('companies', company);
  }
}
const book = (extra = {}) => ({ v: 1, setup: { nama: 'PT Uji', npwp: '', bentuk: 'PT' }, sa: {}, docs: [], drafts: [], ...extra });
const trx = (id, extra = {}) => ({ id, jenis: 'Biaya', tgl: '2026-11-02', total: 1000, ...extra });

async function setup() {
  const store = new MemoryStore();
  await initializeSeedData(store, { cryptoProvider: webcrypto });
  const session = new Map();
  const auth = new LocalAuthService({
    store, cryptoProvider: webcrypto,
    sessionStorage: { getItem: k => session.get(k) ?? null, setItem: (k, v) => session.set(k, v), removeItem: k => session.delete(k) }
  });
  const api = createWebBookApi({ store, auth, companies: new CompanyService({ store, auth }) });
  return { store, auth, api, as: name => auth.login(name, DEMO_PASSWORD) };
}

test('izin dihitung dari selisih isi buku', () => {
  const need = (a, b, options) => requiredPermissions(a, b, options).sort();
  assert.deepEqual(need(book(), book({ ext: { mitra: {} }, pegawai: [] })), ['company:write'], 'wadah kosong bukan perubahan');
  assert.deepEqual(need(book(), book({ revCfg: { kali: 5 } })), ['company:write'], 'bawaan layar bukan perubahan');
  assert.ok(need(book({ revCfg: { kali: 5 } }), book({ revCfg: { kali: 9 } })).includes('company:update'));
  assert.ok(need(book({ drafts: [trx(1)] }), book({ docs: [trx(1)] })).includes('transaction:approve'));
  assert.ok(!need(book({ docs: [trx(1)] }), book({ drafts: [trx(1, { total: 5 })] })).includes('transaction:approve'), 'ubah = ajukan ulang');
  assert.deepEqual(need(book({ docs: [trx(1)] }), book({ docs: [trx(1, { nfp: '123' })] })), ['company:write', 'tax:update']);
  assert.ok(need(book({ docs: [trx(1)] }), book({ docs: [trx(1, { total: 9 })] })).includes('transaction:approve'));
  const pkp = value => book({ setup: { nama: 'PT Uji', pkp: value } });
  assert.ok(need(pkp(undefined), pkp(false)).includes('company:update'));
  const lock = value => book({ setup: { nama: 'PT Uji', kunci: value } });
  assert.ok(need(lock(''), lock('2026-10-31')).includes('period:lock'));
  assert.ok(need(lock('2026-10-31'), lock('2026-09-30')).includes('period:unlock'));
  const locked = sa => book({ sa, setup: { nama: 'PT Uji', saKunci: { oleh: 'D' } } });
  assert.throws(() => need(locked({ a: 1 }), locked({ a: 2 })), /terkunci/);
});

test('staf mengirim, hanya penyetuju yang bisa memposting', async () => {
  const { api, as, store } = await setup();
  await as('staff.finance');
  let rev = await api.save(SEED_COMPANY_ID, book(), 0);
  rev = await api.save(SEED_COMPANY_ID, book({ drafts: [trx(1)] }), rev);
  await assert.rejects(() => api.save(SEED_COMPANY_ID, book({ docs: [trx(1)] }), rev), { code: 'PERMISSION_DENIED' });
  await as('admin');
  await assert.rejects(() => api.save(SEED_COMPANY_ID, book({ docs: [trx(1)] }), rev), { code: 'PERMISSION_DENIED' });
  await as('manager.finance');
  rev = await api.save(SEED_COMPANY_ID, book({ docs: [trx(1)] }), rev);
  assert.equal((await store.get('entities', webBookId(SEED_COMPANY_ID))).book.docs.length, 1);
  await assert.rejects(() => api.save(SEED_COMPANY_ID, book(), rev - 1), { code: 'WEB_BOOK_CONFLICT' });
});

test('perusahaan baru: dibuat admin/direktur, akses staf diberikan terpisah, profil ikut diperbarui', async () => {
  const { api, as, store } = await setup();
  await as('staff.finance');
  await assert.rejects(() => api.create('p1', book()), { code: 'PERMISSION_DENIED' });
  await as('direktur');
  await api.create('p1', book());
  await api.save('p1', book({ setup: { nama: 'PT Baru', npwp: '0123456789012345', bentuk: 'PT' } }), 1);
  assert.equal((await store.get('companies', 'p1')).nama, 'PT Baru');
  await as('staff.finance');
  await assert.rejects(() => api.save('p1', book(), 2), { code: 'COMPANY_ACCESS_DENIED' });
  await as('direktur');
  await api.setAccess('p1', 'user-staff.finance', true);
  await as('staff.finance');
  assert.ok((await api.list()).some(row => row.id === 'p1' && row.book));
});

test('data contoh tersedia untuk semua akun dan restore tidak menghapus buku yang tidak ada di cadangan', async () => {
  const { api, as } = await setup();
  await as('pihak.lain');
  assert.ok((await api.list()).some(row => row.id === DEMO_COMPANY_ID));
  await api.save(DEMO_COMPANY_ID, book({ docs: [trx(1)] }), 0);
  await as('direktur');
  await api.save(SEED_COMPANY_ID, book(), 0);
  const kept = await api.prepareRestore([], [SEED_COMPANY_ID]);
  assert.equal(kept.length, 1);
  const restored = await api.prepareRestore([{ ...kept[0], rev: 1, book: book({ sa: { a: 5 } }) }], [SEED_COMPANY_ID]);
  assert.equal(restored[0].rev, 2);
});

test('hasil scan ai.js dipetakan ke isian form, PPN tidak dihitung dua kali', async () => {
  const { scanToForm } = await import('../web/bridge.mjs');
  const base = { jenis: 'Biaya', kat: '5322-01 Listrik', lawan: 'PLN', tgl: '2026-11-02', no: 'A1', lunas: true, yakin: 90, anomaly: 'Tidak ditemukan anomali.' };
  const inclusive = scanToForm({ ...base, total: 111000, financial: { subtotal: 111000, ppn: 11000 }, items: [{ name: 'X', quantity: 1, total_price: 111000 }] });
  assert.equal(inclusive.termasuk_ppn, true);
  assert.equal(inclusive.akun_biaya, '5322-01');
  assert.deepEqual(inclusive.ragu, []);
  const exclusive = scanToForm({ ...base, jenis: 'Pembelian Barang', total: 111000, financial: { subtotal: 100000, ppn: 11000 }, items: [{ name: 'X', quantity: 2, total_price: 100000 }] });
  assert.equal(exclusive.termasuk_ppn, false);
  assert.equal(exclusive.jenis, 'Pembelian');
  assert.equal(exclusive.lines[0].harga, 50000);
});

test('periode terkunci dijaga core: tambah, ubah, hapus ditolak; nomor dokumen pajak boleh dilengkapi', async () => {
  const { api, as, store } = await setup();
  const setupOf = kunci => ({ nama: 'PT Uji', npwp: '', bentuk: 'PT', kunci });
  const lama = trx(1, { tgl: '2026-10-05' }), baru = trx(2, { tgl: '2026-11-02' });
  await as('direktur');
  let rev = await api.save(SEED_COMPANY_ID, book({ docs: [lama, baru] }), 0);
  rev = await api.save(SEED_COMPANY_ID, book({ setup: setupOf('2026-10-31'), docs: [lama, baru] }), rev);
  const coba = docs => api.save(SEED_COMPANY_ID, book({ setup: setupOf('2026-10-31'), docs }), rev);
  await assert.rejects(() => coba([{ ...lama, total: 9 }, baru]), /sudah dikunci/);
  await assert.rejects(() => coba([baru]), /sudah dikunci/);
  await assert.rejects(() => coba([lama, baru, trx(3, { tgl: '2026-10-31' })]), /sudah dikunci/);
  await assert.rejects(() => coba([lama, { ...baru, tgl: '2026-10-20' }]), /sudah dikunci/, 'memindahkan ke bulan terkunci');
  await assert.rejects(() => api.save(SEED_COMPANY_ID, book({ setup: setupOf('2026-11-30'), docs: [baru] }), rev), /sudah dikunci/, 'memajukan kunci tidak menghapus perlindungan');
  assert.equal((await store.get('entities', webBookId(SEED_COMPANY_ID))).rev, rev, 'penolakan tidak mengubah data');
  rev = await coba([{ ...lama, nfp: '0400' }, { ...baru, total: 9 }]);
  rev = await api.save(SEED_COMPANY_ID, book({ setup: setupOf(''), docs: [{ ...lama, total: 5 }, baru] }), rev);
  assert.equal((await store.get('entities', webBookId(SEED_COMPANY_ID))).book.docs[0].total, 5, 'dibuka resmi lewat izin buka kunci');
  assert.throws(() => requiredPermissions(book({ setup: setupOf('2026-10-31'), docs: [lama] }), book({ setup: setupOf('2026-10-31') }), { demo: true }), /sudah dikunci/);
});

test('perubahan parameter pajak dicatat core, terpisah per perusahaan, NPWP disamarkan', async () => {
  const { api, as } = await setup();
  await as('direktur');
  await api.create('p1', book());
  let rev = await api.save(SEED_COMPANY_ID, book({ setup: { nama: 'PT Uji', npwp: '0123456789012345', bentuk: 'PT', pkp: true } }), 0);
  await as('manager.finance');
  rev = await api.save(SEED_COMPANY_ID, book({ setup: { nama: 'PT Uji', npwp: '0123456789012345', bentuk: 'PT', pkp: false, pph25: 500000 } }), rev);
  rev = await api.save(SEED_COMPANY_ID, { ...book({ setup: { nama: 'PT Uji', npwp: '0123456789012345', bentuk: 'PT', pkp: false, pph25: 500000 } }), taxHistory: [] }, rev);
  const history = await api.taxHistory(SEED_COMPANY_ID);
  assert.equal(history.length, 2, 'menyimpan tanpa perubahan tidak menambah riwayat, dan buku tidak bisa menghapusnya');
  assert.deepEqual(history[0].changes, [{ key: 'pkp', from: true, to: false }, { key: 'pph25', from: '', to: 500000 }]);
  assert.ok(history[0].byName && history[0].at);
  assert.ok(!JSON.stringify(history).includes('0123456789012345'));
  await as('direktur');
  const other = await api.taxHistory('p1');
  assert.ok(!JSON.stringify(other).includes('500000'));
  await as('staff.finance');
  await assert.rejects(() => api.taxHistory('p1'), { code: 'COMPANY_ACCESS_DENIED' });
});

test('data per tahun buku diperiksa izinnya, bentuknya, dan masuk riwayat pajak', async () => {
  const { api, as } = await setup();
  await as('direktur');
  const tahun = part => ({ ...book(), tahunBuku: { 2027: part } });
  let rev = await api.save(SEED_COMPANY_ID, book(), 0);
  assert.deepEqual(requiredPermissions(book(), tahun({ spt: [], tutup: {} })), ['company:write'], 'wadah kosong bukan perubahan');
  assert.ok(requiredPermissions(book(), tahun({ spt: [{ id: 1, masa: 1 }] })).includes('tax:update'));
  assert.ok(requiredPermissions(book(), tahun({ tutup: { 1: { t: 'x' } } })).includes('period:lock'));
  await assert.rejects(() => api.save(SEED_COMPANY_ID, tahun({ sa: { '1101-02': 5 } }), rev), /2027 tidak valid/, 'saldo awal tahun berikutnya tidak boleh ditulis');
  rev = await api.save(SEED_COMPANY_ID, tahun({ setup: { pph25: 250000 } }), rev);
  assert.deepEqual((await api.taxHistory(SEED_COMPANY_ID))[0].changes, [{ key: 'pph25', from: '', to: 250000, year: 2027 }]);
  await as('staff.finance');
  await assert.rejects(() => api.save(SEED_COMPANY_ID, tahun({ setup: { pph25: 9 } }), rev), { code: 'PERMISSION_DENIED' });
  await assert.rejects(() => api.save(SEED_COMPANY_ID, tahun({ setup: { pph25: 250000 }, spt: [{ id: 1, masa: 1 }] }), rev), { code: 'PERMISSION_DENIED' });
});
