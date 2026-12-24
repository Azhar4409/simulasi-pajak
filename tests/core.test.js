'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DATABASE_VERSION,
  LocalAuthService,
  CompanyService,
  createLocalCore,
  AuthenticationError,
  ROLES,
  roleHasPermission,
  openLocalDatabase,
  initializeSeedData,
  validateBackup,
  validateLegacySnapshot,
  LegacyDataAdapter,
  normalizeCompanyDocument,
  LEGACY_STORAGE_KEY,
  ACTION_PERMISSIONS,
  DEMO_PASSWORD,
  SEED_COMPANY_ID
} = require('../src/core/index.mjs');
const { webcrypto } = require('node:crypto');

class NameList {
  constructor(values = []) {
    this.values = values;
  }
  contains(name) {
    return this.values.includes(name);
  }
  add(name) {
    if (!this.contains(name)) this.values.push(name);
  }
}

class FakeTransaction {
  constructor(database) {
    this.database = database;
    this.pending = 0;
    this.failed = false;
    this.completionQueued = false;
    this.mode = 'readwrite';
  }
  objectStore(name) {
    if (!this.database.stores.has(name)) throw new Error(`Unknown store ${name}`);
    return new FakeObjectStore(this, name);
  }
  schedule(operation, result) {
    const request = { result: undefined, error: null, onsuccess: null, onerror: null };
    this.pending++;
    setTimeout(() => {
      try {
        request.result = operation();
        if (request.onsuccess) request.onsuccess({ target: request });
      } catch (error) {
        request.error = error;
        this.failed = true;
        if (request.onerror) request.onerror({ target: request });
      }
      this.pending--;
      this.finishIfReady();
    }, 0);
    return request;
  }
  finishIfReady() {
    if (this.pending || this.completionQueued) return;
    this.completionQueued = true;
    setTimeout(() => {
      if (this.failed) {
        this.error = new Error('Fake IndexedDB transaction failed.');
        if (this.onabort) this.onabort();
      } else if (this.oncomplete) {
        this.oncomplete();
      }
    }, 0);
  }
}

class FakeObjectStore {
  constructor(transaction, name) {
    this.transaction = transaction;
    this.name = name;
    this.state = transaction.database.stores.get(name);
    this.indexNames = this.state.indexNames;
  }
  createIndex(name, keyPath, options) {
    this.indexNames.add(name);
    this.state.indexes.set(name, { keyPath, unique: !!(options && options.unique) });
  }
  get(key) {
    return this.transaction.schedule(() => structuredClone(this.state.values.get(key)));
  }
  getAll() {
    return this.transaction.schedule(() => [...this.state.values.values()].map(value => structuredClone(value)));
  }
  put(value) {
    return this.transaction.schedule(() => {
      const copy = structuredClone(value);
      this.state.values.set(copy[this.state.keyPath], copy);
      return copy[this.state.keyPath];
    });
  }
  add(value) {
    return this.transaction.schedule(() => {
      const copy = structuredClone(value);
      const key = copy[this.state.keyPath];
      if (this.state.values.has(key)) throw new Error('ConstraintError');
      this.state.values.set(key, copy);
      return key;
    });
  }
  delete(key) {
    return this.transaction.schedule(() => this.state.values.delete(key));
  }
  clear() {
    return this.transaction.schedule(() => this.state.values.clear());
  }
}

class FakeDatabase {
  constructor(name) {
    this.name = name;
    this.version = 0;
    this.stores = new Map();
    this.objectStoreNames = {
      contains: name => this.stores.has(name)
    };
  }
  createObjectStore(name, options) {
    const store = { keyPath: options.keyPath, values: new Map(), indexes: new Map(), indexNames: new NameList() };
    this.stores.set(name, store);
    return new FakeObjectStore({ database: this, schedule: () => { throw new Error('Unexpected operation'); } }, name);
  }
  transaction(names, mode) {
    const tx = new FakeTransaction(this);
    tx.mode = mode;
    return tx;
  }
  close() {}
}

class FakeIndexedDB {
  constructor() {
    this.databases = new Map();
  }
  open(name, version) {
    const request = { result: null, transaction: null, error: null, onupgradeneeded: null, onsuccess: null, onerror: null };
    setTimeout(() => {
      let db = this.databases.get(name);
      if (!db) {
        db = new FakeDatabase(name);
        this.databases.set(name, db);
      }
      const oldVersion = db.version;
      if (version < oldVersion) {
        request.error = new Error('VersionError');
        if (request.onerror) request.onerror();
        return;
      }
      request.result = db;
      if (version > oldVersion) {
        db.version = version;
        request.transaction = db.transaction([], 'versionchange');
        if (request.onupgradeneeded) request.onupgradeneeded({ oldVersion, newVersion: version });
        setTimeout(() => {
          request.transaction.finishIfReady();
          setTimeout(() => request.onsuccess && request.onsuccess(), 1);
        }, 1);
      } else if (request.onsuccess) {
        request.onsuccess();
      }
    }, 0);
    return request;
  }
}

function makeSessionStorage() {
  const values = new Map();
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
}

function makeLocalStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
}

async function openSeeded(name) {
  const indexedDB = new FakeIndexedDB();
  const store = await openLocalDatabase({ indexedDB, name });
  await initializeSeedData(store, { cryptoProvider: webcrypto });
  return { indexedDB, store, name };
}

test('local login accepts seeded credentials, rejects invalid credentials, and logs out', async () => {
  const { store } = await openSeeded('auth-test');
  const sessionStorage = makeSessionStorage();
  let now = 1000;
  const auth = new LocalAuthService({ store, sessionStorage, clock: () => now, cryptoProvider: webcrypto });

  const user = await auth.login('  DIREKTUR ', DEMO_PASSWORD);
  assert.equal(user.role, ROLES.DIREKTUR);
  assert.equal(await auth.hasPermission('opening-balance:approve'), true);
  await assert.rejects(() => auth.login('direktur', 'wrong'), { code: 'INVALID_CREDENTIALS' });
  assert.equal(auth.getSession().username, 'direktur');

  auth.logout();
  assert.equal(auth.getSession(), null);
  assert.equal(await auth.hasPermission('company:read'), false);

  await auth.login('staff.finance', DEMO_PASSWORD);
  now += 9 * 60 * 60 * 1000;
  assert.equal(auth.getSession(), null);
});

test('role permission matrix separates approval and posting duties', () => {
  assert.equal(roleHasPermission(ROLES.DIREKTUR, 'opening-balance:approve'), true);
  assert.equal(roleHasPermission(ROLES.MANAGER_FINANCE, 'transaction:post'), true);
  assert.equal(roleHasPermission(ROLES.STAFF_FINANCE, 'transaction:approve'), false);
  assert.equal(roleHasPermission(ROLES.PIHAK_LAIN, 'data:reset'), false);
  assert.equal(roleHasPermission('UNKNOWN', 'company:read'), false);
});

test('company creation validates profile and assigns company scope to creator only', async () => {
  const { store } = await openSeeded('company-test');
  const auth = new LocalAuthService({ store, sessionStorage: makeSessionStorage(), cryptoProvider: webcrypto });
  const companies = new CompanyService({
    store,
    auth,
    idFactory: () => 'company-2',
    clock: () => '2026-01-01T00:00:00.000Z'
  });
  await auth.login('direktur', DEMO_PASSWORD);

  const created = await companies.create({
    nama: 'PT Contoh',
    npwp: '0123456789012345',
    bentukUsaha: 'PT',
    jenisUsaha: 'Dagang',
    pkp: true,
    tahunBuku: 2026,
    periodePembukuan: 12,
    metodePembukuan: 'accrual',
    persediaan: { enabled: true, metode: 'perpetual', penilaian: 'fifo' },
    pengaturanPajak: { tarif: [] }
  });
  assert.equal(created.companyId, created.id);
  assert.deepEqual((await companies.list()).map(company => company.id).sort(), ['company-2', SEED_COMPANY_ID]);
  await assert.rejects(() => companies.create({ nama: 'Duplikat' }), /ID perusahaan sudah digunakan/);

  await auth.login('staff.finance', DEMO_PASSWORD);
  assert.deepEqual((await companies.list()).map(company => company.id), [SEED_COMPANY_ID]);
  await assert.rejects(() => companies.get('company-2'), { code: 'COMPANY_ACCESS_DENIED' });
  await assert.rejects(() => companies.create({}), { code: 'PERMISSION_DENIED' });
  await auth.login('direktur', DEMO_PASSWORD);
  await assert.rejects(() => companies.update(SEED_COMPANY_ID, { npwp: 'bad' }), /NPWP/);
});

test('BUGFIX-02: concurrent open shares a connection and versionchange/reopen remains safe', async () => {
  const indexedDB = new FakeIndexedDB();
  const [first, second] = await Promise.all([
    openLocalDatabase({ indexedDB, name: 'bugfix-02-lifecycle' }),
    openLocalDatabase({ indexedDB, name: 'bugfix-02-lifecycle' })
  ]);
  assert.equal(first, second, 'Concurrent open must reuse one connection');

  await first.put('metadata', { key: 'before-versionchange', value: 'preserved' });
  const db = indexedDB.databases.get('bugfix-02-lifecycle');
  if (typeof db.onversionchange === 'function') db.onversionchange();
  await first.put('metadata', { key: 'after-reopen', value: 'ok' });

  assert.equal((await first.get('metadata', 'before-versionchange')).value, 'preserved');
  assert.equal((await first.get('metadata', 'after-reopen')).value, 'ok');
  first.close();
  const reopened = await openLocalDatabase({ indexedDB, name: 'bugfix-02-lifecycle' });
  assert.equal((await reopened.get('metadata', 'after-reopen')).value, 'ok');
});

test('BUGFIX-02: purchase and sale persistence survive close and no duplicate record', async () => {
  const indexedDB = new FakeIndexedDB();
  const sessionStorage = makeSessionStorage();
  const core = await createLocalCore({
    indexedDB,
    databaseName: 'bugfix-02-transactions',
    sessionStorage,
    cryptoProvider: webcrypto
  });
  await core.auth.login('staff.finance', DEMO_PASSWORD);
  const company = await core.readCompanyData(SEED_COMPANY_ID);
  company.trx = [
    { id: 'buy-1', jenis: 'Pembelian Barang', tgl: '2026-06-10', no: 'PB-1', status: 'draft', lines: [{ qty: 2, harga: 100000 }], lawan: 'Pemasok 1' },
    { id: 'sell-1', jenis: 'Penjualan', tgl: '2026-06-11', no: 'PJ-1', status: 'draft', lines: [{ qty: 1, harga: 150000 }], lawan: 'Pelanggan 1' }
  ];
  await core.saveCompanyData(SEED_COMPANY_ID, company);

  const verification = await openLocalDatabase({ indexedDB, name: 'bugfix-02-transactions' });
  const saved = await verification.get('companies', SEED_COMPANY_ID);
  assert.equal(saved.trx.length, 2);
  assert.equal(saved.trx.filter(t => t.id === 'buy-1').length, 1);
  assert.equal(saved.trx.filter(t => t.id === 'sell-1').length, 1);

  const purchaseUpdate = { ...saved, trx: saved.trx.map(t => t.id === 'buy-1' ? { ...t, no: 'PB-1-EDIT' } : t) };
  await verification.put('companies', purchaseUpdate);
  verification.close();

  const reopened = await openLocalDatabase({ indexedDB, name: 'bugfix-02-transactions' });
  const reloaded = await reopened.get('companies', SEED_COMPANY_ID);
  assert.equal(reloaded.trx.length, 2);
  assert.equal(reloaded.trx.find(t => t.id === 'buy-1').no, 'PB-1-EDIT');
  reopened.close();
});

test('IndexedDB initializes schema and persists data after reopening', async () => {
  const indexedDB = new FakeIndexedDB();
  const first = await openLocalDatabase({ indexedDB, name: 'migration-test' });
  await first.put('metadata', { key: 'probe', value: 'persisted' });
  first.close();
  const reopened = await openLocalDatabase({ indexedDB, name: 'migration-test' });
  assert.equal((await reopened.get('metadata', 'schemaVersion')).value, DATABASE_VERSION);
  assert.equal((await reopened.get('metadata', 'probe')).value, 'persisted');
  assert.equal(indexedDB.databases.get('migration-test').stores.get('entities').indexNames.contains('companyId'), true);
});

test('schema upgrade migrates a version-one database and preserves existing records', async () => {
  const indexedDB = new FakeIndexedDB();
  await new Promise((resolve, reject) => {
    const request = indexedDB.open('legacy-schema', 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('users', { keyPath: 'id' });
      db.createObjectStore('companies', { keyPath: 'id' });
      db.createObjectStore('entities', { keyPath: 'id' });
      db.createObjectStore('metadata', { keyPath: 'key' });
      db.stores.get('metadata').values.set('legacy', { key: 'legacy', value: true });
    };
    request.onsuccess = resolve;
    request.onerror = reject;
  });
  const upgraded = await openLocalDatabase({ indexedDB, name: 'legacy-schema' });
  assert.equal((await upgraded.get('metadata', 'schemaVersion')).value, DATABASE_VERSION);
  assert.equal((await upgraded.get('metadata', 'legacy')).value, true);
  assert.equal(indexedDB.databases.get('legacy-schema').stores.get('entities').indexNames.contains('companyId'), true);
});

test('seed data is idempotent and all accounts have unique role identities', async () => {
  const { store } = await openSeeded('seed-test');
  const first = await store.list('users');
  await initializeSeedData(store, { cryptoProvider: webcrypto });
  const again = await store.list('users');
  assert.equal(first.length, 5);
  assert.equal(again.length, 5);
  assert.equal(new Set(again.map(user => user.role)).size, 5);
  assert.equal((await store.list('companies')).length, 1);
});

test('backup validation rejects malformed JSON, unknown schema, duplicate IDs and cross-company entities', () => {
  assert.equal(validateBackup('{bad').ok, false);
  const validCompany = {
    id: 'co-1', companyId: 'co-1', nama: 'PT A', npwp: '', bentukUsaha: 'PT',
    jenisUsaha: 'Jasa', pkp: false, tahunBuku: 2026, periodePembukuan: 12,
    metodePembukuan: 'accrual',
    persediaan: { enabled: false, metode: 'periodic', penilaian: 'weighted_average' },
    pengaturanPajak: {}
  };
  const base = { format: 'accounting-core-backup', schemaVersion: DATABASE_VERSION, companies: [validCompany], entities: [] };
  assert.equal(validateBackup(base).ok, true);
  assert.equal(validateBackup({ ...base, schemaVersion: DATABASE_VERSION + 1 }).ok, false);
  assert.equal(validateBackup({ ...base, companies: [validCompany, validCompany] }).ok, false);
  assert.equal(validateBackup({ ...base, entities: [{ id: 'e1', companyId: 'co-other', entityType: 'transaction' }] }).ok, false);
});

test('backup export/import round-trips company-scoped data and excludes local accounts', async () => {
  const { store } = await openSeeded('backup-test');
  const company = (await store.get('companies', SEED_COMPANY_ID));
  await store.put('entities', { id: 'e1', companyId: company.id, entityType: 'master', value: 7 });
  const backup = await store.exportBackup([company.id]);
  assert.equal(backup.users, undefined);
  assert.equal(backup.entities.length, 1);

  await store.put('companies', { ...company, nama: 'Perubahan lokal' });
  await store.importBackup(JSON.stringify(backup), [company.id]);
  assert.equal((await store.get('companies', company.id)).nama, company.nama);
  assert.equal((await store.list('entities', { companyId: company.id })).length, 1);
  await assert.rejects(() => store.importBackup({ ...backup, entities: [{ id: 'broken' }] }, [company.id]), /Backup tidak valid/);
});

test('backup and reset operations require authorized role and explicit reset confirmation', async () => {
  const indexedDB = new FakeIndexedDB();
  const sessionStorage = makeSessionStorage();
  const core = await createLocalCore({
    indexedDB,
    databaseName: 'authorized-data-operations',
    sessionStorage,
    cryptoProvider: webcrypto
  });
  const verificationStore = await openLocalDatabase({ indexedDB, name: 'authorized-data-operations' });
  await core.auth.login('manager.finance', DEMO_PASSWORD);
  await assert.rejects(() => core.resetSimulation('RESET SIMULATION'), { code: 'PERMISSION_DENIED' });
  const backup = await core.exportBackup();
  assert.equal(backup.companies.length, 1);
  await assert.rejects(() => core.importBackup(backup), { code: 'PERMISSION_DENIED' });

  await core.auth.login('direktur', DEMO_PASSWORD);
  await verificationStore.put('entities', { id: 'temporary', companyId: SEED_COMPANY_ID, entityType: 'master' });
  await assert.rejects(() => core.resetSimulation('wrong confirmation'), /RESET SIMULATION/);
  await core.resetSimulation('RESET SIMULATION');
  assert.equal(await core.auth.getCurrentUser(), null);
  assert.equal((await verificationStore.list('entities')).length, 0);
  assert.equal((await verificationStore.list('users')).length, 5);
  assert.equal((await verificationStore.get('companies', SEED_COMPANY_ID)).schemaVersion, 1);
});

test('company-scoped entity listing never leaks another company records', async () => {
  const { store } = await openSeeded('scope-test');
  await store.put('entities', { id: 'first', companyId: 'company-a', entityType: 'master' });
  await store.put('entities', { id: 'second', companyId: 'company-b', entityType: 'master' });
  assert.deepEqual((await store.list('entities', { companyId: 'company-a' })).map(entity => entity.id), ['first']);
});

test('legacy snapshot validator rejects malformed ownership and extracts only UI preferences', () => {
  const company = {
    id: 'legacy-1', companyId: 'legacy-1', nama: 'PT Legacy', npwp: '',
    sektor: 'dagang', trx: [], barang: [], lawan: [], saldoAwal: {}
  };
  const result = validateLegacySnapshot(JSON.stringify({
    companies: [company], role: 'DIREKTUR', activeId: 'legacy-1',
    year: 2026, per: 3, uiMode: 'ringkas', theme: 'dark', apiKey: 'ignored'
  }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.preferences, { activeId: 'legacy-1', year: 2026, per: 3, uiMode: 'ringkas', theme: 'dark' });
  assert.equal(validateLegacySnapshot('{broken').ok, false);
  assert.equal(validateLegacySnapshot(JSON.stringify({ companies: [{ ...company, companyId: 'other' }] })).ok, false);
});

test('legacy data migrates with backup, scope validation, verification, and idempotent retry', async () => {
  const indexedDB = new FakeIndexedDB();
  const sessionStorage = makeSessionStorage();
  const storage = makeLocalStorage();
  const source = {
    activeId: 'legacy-1', role: 'DIREKTUR', year: 2025, per: 4, uiMode: 'ringkas',
    companies: [{
      id: 'legacy-1', nama: 'PT Legacy', npwp: '', bentuk: 'PT', sektor: 'dagang',
      pkp: false, tahunMulai: 2025, trx: [{ id: 'trx-1', companyId: 'legacy-1', no: 'INV-1' }],
      barang: [], lawan: [], saldoAwal: {}, pajak: {}, param: {}
    }]
  };
  const raw = JSON.stringify(source);
  storage.setItem(LEGACY_STORAGE_KEY, raw);
  const core = await createLocalCore({ indexedDB, databaseName: 'legacy-migration', sessionStorage, cryptoProvider: webcrypto });
  const view = {
    user: null, companies: [], login: null, failure: null,
    showLogin: options => { view.login = options.onSubmit; },
    hydrate: (companies, prefs, user) => { view.companies = companies; view.prefs = prefs; view.user = user; },
    showMigrationFailure: (message, options) => { view.failure = { message, options }; },
    notify: message => { view.message = message; },
    activeCompanyId: () => 'legacy-1',
    activeCompany: () => view.companies[0],
    toCoreCompany: normalizeCompanyDocument,
    toLegacyCompany: normalizeCompanyDocument,
    newCompanyProfile: () => ({}),
    addCompany: () => {},
    copyBackup: () => {},
    restoreText: () => '',
    clear: () => { view.user = null; }
  };
  const adapter = new LegacyDataAdapter({ core, ui: view, storage });
  assert.equal(await adapter.start(), false);
  assert.equal(typeof view.login, 'function');
  await view.login('direktur', DEMO_PASSWORD);

  assert.equal(view.user.role, ROLES.DIREKTUR);
  assert.equal(view.companies.some(company => company.id === 'legacy-1'), true);
  assert.equal((await core.readCompanyData('legacy-1')).trx[0].id, 'trx-1');
  const preferences = JSON.parse(storage.getItem(LEGACY_STORAGE_KEY));
  assert.deepEqual(preferences, { activeId: 'legacy-1', year: 2025, per: 4, uiMode: 'ringkas' });

  const verificationStore = await openLocalDatabase({ indexedDB, name: 'legacy-migration' });
  const backup = await verificationStore.get('metadata', `legacyBackup:${LEGACY_STORAGE_KEY}`);
  const report = await core.getLegacyMigrationReport();
  assert.equal(backup.raw, raw);
  assert.equal(report.status, 'verified');
  assert.equal(report.imported, 1);

  const document = normalizeCompanyDocument(source.companies[0]);
  const retried = await core.applyLegacyMigration([document], { found: 1, errors: [] });
  assert.deepEqual(retried, { ok: true, imported: 0, duplicates: ['legacy-1'], errors: [] });
  assert.equal((await core.getLegacyMigrationReport()).status, 'verified');

  const reloadedView = {
    user: null, companies: [], failure: null,
    showLogin: () => {},
    hydrate: (companies, prefs, user) => { reloadedView.companies = companies; reloadedView.prefs = prefs; reloadedView.user = user; },
    showMigrationFailure: message => { reloadedView.failure = message; },
    notify: () => {},
    activeCompanyId: () => 'legacy-1',
    activeCompany: () => reloadedView.companies[0],
    toCoreCompany: normalizeCompanyDocument,
    toLegacyCompany: normalizeCompanyDocument,
    newCompanyProfile: () => ({}),
    addCompany: () => {},
    copyBackup: () => {},
    restoreText: () => '',
    clear: () => {}
  };
  const reloadAdapter = new LegacyDataAdapter({ core, ui: reloadedView, storage });
  assert.equal(await reloadAdapter.start(), true);
  assert.equal(reloadedView.user.role, ROLES.DIREKTUR);
  assert.equal(reloadedView.prefs.year, 2025);

  await assert.rejects(() => core.readCompanyData('company-other'), { code: 'COMPANY_ACCESS_DENIED' });
  const rollback = await core.rollbackLegacyMigration();
  assert.equal(rollback.ok, true);
  assert.equal((await core.listCompanyData()).some(company => company.id === 'legacy-1'), false);
  assert.equal((await verificationStore.get('metadata', `legacyBackup:${LEGACY_STORAGE_KEY}`)).raw, raw);
});

test('RBAC protects backup, restore, posting, approval, migration and company profile writes', async () => {
  const indexedDB = new FakeIndexedDB();
  const core = await createLocalCore({
    indexedDB, databaseName: 'rbac-phase-1b',
    sessionStorage: makeSessionStorage(), cryptoProvider: webcrypto
  });
  assert.equal(Object.prototype.hasOwnProperty.call(core, 'store'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(core.auth, 'store'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(core.companies, 'store'), false);
  for (const [role, permissions] of [
    [ROLES.DIREKTUR, ['data:backup', 'data:restore', 'data:reset', 'transaction:approve', 'transaction:post', 'company:delete']],
    [ROLES.ADMIN, ['data:backup', 'data:restore', 'company:create']],
    [ROLES.MANAGER_FINANCE, ['data:backup', 'transaction:approve', 'transaction:post']],
    [ROLES.STAFF_FINANCE, ['transaction:create', 'transaction:submit']],
    [ROLES.PIHAK_LAIN, ['transaction:create', 'transaction:submit']]
  ]) {
    for (const permission of permissions) assert.equal(roleHasPermission(role, permission), true);
  }
  await core.auth.login('staff.finance', DEMO_PASSWORD);
  await assert.rejects(() => core.exportBackup(), { code: 'PERMISSION_DENIED' });
  await assert.rejects(() => core.importBackup({}), { code: 'PERMISSION_DENIED' });
  await assert.rejects(() => core.auth.assertCompanyAccess('company-other', 'transaction:create'), { code: 'COMPANY_ACCESS_DENIED' });
  const company = await core.readCompanyData(SEED_COMPANY_ID);
  await assert.rejects(() => core.saveCompanyData(SEED_COMPANY_ID, { ...company, nama: 'Tidak diizinkan' }), { code: 'PERMISSION_DENIED' });

  await core.auth.login('pihak.lain', DEMO_PASSWORD);
  assert.equal(await core.auth.hasPermission('data:backup'), false);
  assert.equal(await core.auth.hasPermission('transaction:approve'), false);
  assert.equal(ACTION_PERMISSIONS.approve.includes('transaction:approve'), true);
  assert.equal(Object.prototype.hasOwnProperty.call(await core.auth.getCurrentUser(), 'passwordHash'), false);

  let actionRan = false;
  const ui = {
    activeCompanyId: () => SEED_COMPANY_ID,
    activeCompany: () => null,
    notify: message => { ui.message = message; },
    refresh: () => {},
    toCoreCompany: normalizeCompanyDocument
  };
  const adapter = new LegacyDataAdapter({ core, ui, storage: makeLocalStorage() });
  await adapter.dispatchAction('approve', 'transaction-1', () => { actionRan = true; });
  assert.equal(actionRan, false);
  assert.match(ui.message, /izin|Peran/i);
});

test('transaction entry and LK submission require their own permissions at the adapter', async () => {
  const core = await createLocalCore({
    indexedDB: new FakeIndexedDB(),
    databaseName: 'transaction-and-report-adapter',
    sessionStorage: makeSessionStorage(),
    cryptoProvider: webcrypto
  });
  const ui = {
    activeCompanyId: () => SEED_COMPANY_ID,
    activeCompany: () => null,
    notify: message => { ui.message = message; },
    refresh: () => {},
    toCoreCompany: normalizeCompanyDocument
  };
  const adapter = new LegacyDataAdapter({ core, ui, storage: makeLocalStorage() });
  assert.deepEqual(ACTION_PERMISSIONS.lkAjukan, ['report:submit']);
  assert.equal(ACTION_PERMISSIONS.glImport.includes('transaction:submit'), true);
  assert.equal(ACTION_PERMISSIONS.glImport.includes('transaction:approve'), false);
  assert.equal(roleHasPermission(ROLES.STAFF_FINANCE, 'report:submit'), true);
  assert.equal(roleHasPermission(ROLES.PIHAK_LAIN, 'report:submit'), false);

  await core.auth.login('staff.finance', DEMO_PASSWORD);
  let calls = 0;
  await adapter.dispatchAction('saveTrx', { intent: 'draft' }, () => { calls++; return true; });
  await adapter.dispatchAction('saveTrx', { intent: 'ajukan' }, () => { calls++; return true; });
  await adapter.dispatchAction('scanSave', { intent: 'ajukan' }, () => { calls++; return true; });
  assert.equal(calls, 3, 'draft, submission, and scan submission are allowed without approval/posting permissions');

  await adapter.dispatchAction('saveTrx', { intent: 'disetujui' }, () => { calls++; });
  assert.equal(calls, 3, 'saveTrx cannot be used to approve or post');
  await adapter.dispatchAction('approve', 'transaction-1', () => { calls++; });
  assert.equal(calls, 3, 'the adapter denies approval to a role without approval/posting rights');

  await adapter.dispatchAction('lkAjukan', null, () => { calls++; return true; });
  assert.equal(calls, 4, 'a report-submit role can submit LK');
  await core.auth.login('pihak.lain', DEMO_PASSWORD);
  await adapter.dispatchAction('lkAjukan', null, () => { calls++; });
  assert.equal(calls, 4, 'opening-balance submit permission does not grant LK submission');

  await core.auth.login('staff.finance', DEMO_PASSWORD);
  let companyDocument = await core.readCompanyData(SEED_COMPANY_ID);
  const pendingTransaction = { id: 'approval-guard-1', status: 'draft', no: 'TEST-1' };
  await core.saveCompanyData(SEED_COMPANY_ID, {
    ...companyDocument,
    trx: [...(companyDocument.trx || []), pendingTransaction]
  });
  companyDocument = await core.readCompanyData(SEED_COMPANY_ID);
  await core.saveCompanyData(SEED_COMPANY_ID, {
    ...companyDocument,
    trx: companyDocument.trx.map(transaction => transaction.id === pendingTransaction.id
      ? { ...transaction, status: 'diajukan' }
      : transaction)
  });
  companyDocument = await core.readCompanyData(SEED_COMPANY_ID);
  await assert.rejects(() => core.saveCompanyData(SEED_COMPANY_ID, {
    ...companyDocument,
    trx: companyDocument.trx.map(transaction => transaction.id === pendingTransaction.id
      ? { ...transaction, status: 'disetujui' }
      : transaction)
  }), { code: 'PERMISSION_DENIED' });
  assert.equal((await core.readCompanyData(SEED_COMPANY_ID)).trx.find(transaction => transaction.id === pendingTransaction.id).status, 'diajukan');
  await core.auth.login('manager.finance', DEMO_PASSWORD);
  companyDocument = await core.readCompanyData(SEED_COMPANY_ID);
  await core.saveCompanyData(SEED_COMPANY_ID, {
    ...companyDocument,
    trx: companyDocument.trx.map(transaction => transaction.id === pendingTransaction.id
      ? { ...transaction, status: 'disetujui' }
      : transaction)
  });

  const checkedPermissions = [];
  let approveCallbackRan = false;
  const restrictedAdapter = new LegacyDataAdapter({
    core: {
      auth: {
        getCurrentUser: async () => ({ id: 'manager', role: ROLES.MANAGER_FINANCE }),
        assertCompanyAccess: async (companyId, permission) => {
          checkedPermissions.push(permission);
          if (permission === 'transaction:post') throw new Error('transaction:post denied');
        }
      },
      readCompanyData: async () => ({ id: SEED_COMPANY_ID, trx: [] })
    },
    ui: { ...ui, activeCompany: () => null },
    storage: makeLocalStorage()
  });
  await restrictedAdapter.dispatchAction('approve', 'transaction-1', () => { approveCallbackRan = true; });
  assert.deepEqual(checkedPermissions, ['transaction:approve', 'transaction:post']);
  assert.equal(approveCallbackRan, false, 'approval without posting permission is rejected before the action runs');
});

test('opening balance approval, lock, reopen, audit, and company isolation are enforced', async () => {
  const core = await createLocalCore({
    indexedDB: new FakeIndexedDB(),
    databaseName: 'opening-balance-controls',
    sessionStorage: makeSessionStorage(),
    cryptoProvider: webcrypto
  });
  await core.auth.login('direktur', DEMO_PASSWORD);
  const company = await core.readCompanyData(SEED_COMPANY_ID);
  const openingBalance = { '1101-01': 25000000, '3102-01': -25000000 };
  await core.saveCompanyData(company.id, { ...company, saldoAwal: openingBalance });

  const secondCompany = await core.companies.create({
    nama: 'PT Perusahaan Kedua',
    npwp: '',
    bentukUsaha: 'PT',
    jenisUsaha: 'dagang',
    pkp: false,
    tahunBuku: 2026,
    periodePembukuan: 12,
    metodePembukuan: 'accrual',
    persediaan: { enabled: false, metode: 'periodic', penilaian: 'weighted_average' },
    pengaturanPajak: { tarif: [] }
  });
  const second = await core.readCompanyData(secondCompany.id);
  await core.saveCompanyData(second.id, { ...second, saldoAwal: { '1101-01': 100, '3102-01': -100 } });

  await assert.rejects(() => core.openingBalance.approve('company-outside-scope'), { code: 'COMPANY_ACCESS_DENIED' });
  let directorActive = await core.readCompanyData(company.id);
  const directorUi = {
    activeCompanyId: () => company.id,
    activeCompany: () => directorActive,
    notify: message => { directorUi.message = message; },
    refresh: () => {},
    toCoreCompany: normalizeCompanyDocument
  };
  const directorAdapter = new LegacyDataAdapter({ core, ui: directorUi, storage: makeLocalStorage() });
  await directorAdapter.dispatchAction('approveOpeningBalance', null, () => { throw new Error('approval callback must not execute'); });
  await directorAdapter.dispatchAction('lockOpeningBalance', null, () => { throw new Error('lock callback must not execute'); });
  const locked = await core.readCompanyData(company.id);
  assert.equal(locked.saldoAwalControl.status, 'locked');
  assert.equal(locked.saldoAwalControl.history.length, 2);
  assert.equal(locked.saldoAwalControl.history[0].action, 'approve');
  assert.equal(locked.saldoAwalControl.history[0].afterStatus, 'approved');
  assert.ok(locked.saldoAwalControl.approvedAt);
  assert.equal(locked.saldoAwalControl.history[1].action, 'lock');
  assert.equal(locked.saldoAwalControl.history[1].afterStatus, 'locked');
  assert.ok(locked.saldoAwalControl.lockedAt);

  await assert.rejects(
    () => core.saveCompanyData(company.id, { ...locked, saldoAwal: { ...openingBalance, '1101-01': 1 } }),
    /Saldo awal terkunci/
  );
  const backup = await core.exportBackup();
  backup.companies.find(row => row.id === company.id).saldoAwal['1101-01'] = 1;
  await assert.rejects(() => core.importBackup(backup), /terkunci/);

  const secondCurrent = await core.readCompanyData(secondCompany.id);
  await core.saveCompanyData(secondCompany.id, { ...secondCurrent, saldoAwal: { '1101-01': 200, '3102-01': -200 } });
  assert.deepEqual((await core.readCompanyData(secondCompany.id)).saldoAwal, { '1101-01': 200, '3102-01': -200 });

  await core.auth.login('staff.finance', DEMO_PASSWORD);
  const active = await core.readCompanyData(company.id);
  const ui = {
    activeCompanyId: () => company.id,
    activeCompany: () => active,
    notify: message => { ui.message = message; },
    refresh: () => {},
    toCoreCompany: normalizeCompanyDocument
  };
  const adapter = new LegacyDataAdapter({ core, ui, storage: makeLocalStorage() });
  let mutationRan = false;
  await adapter.dispatchField({ dataset: { sa: '1101-01|d' } }, () => {
    mutationRan = true;
    active.saldoAwal['1101-01'] = 1;
  });
  assert.equal(mutationRan, false, 'field dispatch denies opening balance changes before mutation');
  assert.match(ui.message, /terkunci/);
  assert.deepEqual(active.saldoAwal, openingBalance);

  await adapter.dispatchAction('lkAjukan', null, () => {
    active.saldoAwal['1101-01'] = 1;
    return true;
  });
  assert.deepEqual(active.saldoAwal, openingBalance, 'action dispatch restores and rejects alternate locked-balance mutation');
  assert.deepEqual((await core.readCompanyData(company.id)).saldoAwal, openingBalance);

  for (const [action, argument] of [
    ['approveOpeningBalance', null],
    ['lockOpeningBalance', null],
    ['reopenOpeningBalance', 'Koreksi']
  ]) {
    await adapter.dispatchAction(action, argument, () => { mutationRan = true; });
  }
  assert.equal(mutationRan, false, 'non-director actions cannot approve, lock, or reopen');

  await core.auth.login('direktur', DEMO_PASSWORD);
  await assert.rejects(() => core.openingBalance.reopen(company.id, '   '), /alasan/i);
  const reopened = await core.openingBalance.reopen(company.id, 'Koreksi setelah rekonsiliasi');
  assert.equal(reopened.saldoAwalControl.status, 'draft');
  assert.equal(reopened.saldoAwalControl.history.length, 3, 'reopen preserves earlier lock history');
  const reopenEvent = reopened.saldoAwalControl.history[2];
  assert.equal(reopenEvent.beforeStatus, 'locked');
  assert.equal(reopenEvent.afterStatus, 'draft');
  assert.equal(reopenEvent.reason, 'Koreksi setelah rekonsiliasi');
  assert.equal(reopenEvent.actorId, (await core.auth.getCurrentUser()).id);
  assert.equal(Number.isNaN(Date.parse(reopenEvent.at)), false);
  const auditEvent = reopened.audit.find(entry => entry.action === 'reopen');
  assert.equal(auditEvent.reason, 'Koreksi setelah rekonsiliasi');
  assert.equal(auditEvent.beforeStatus, 'locked');
  assert.equal(auditEvent.afterStatus, 'draft');

  await core.auth.login('pihak.lain', DEMO_PASSWORD);
  await assert.rejects(() => core.saveCompanyData(company.id, {
    ...reopened,
    saldoAwal: { ...openingBalance, '1101-01': 30000000 }
  }), { code: 'PERMISSION_DENIED' });

  await core.auth.login('direktur', DEMO_PASSWORD);
  await core.saveCompanyData(company.id, { ...reopened, saldoAwal: { ...openingBalance, '1101-01': 30000000 } });
  assert.equal((await core.readCompanyData(company.id)).saldoAwalControl.status, 'draft');
});
