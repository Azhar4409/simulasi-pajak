import { validateBackup } from './backup.mjs';

export const DATABASE_NAME = 'accounting-core-local';
export const DATABASE_VERSION = 2;
export const STORES = Object.freeze({
  users: 'users',
  companies: 'companies',
  entities: 'entities',
  metadata: 'metadata'
});

const STORE_LIST = Object.values(STORES);
const connectionCaches = new WeakMap();

function requestValue(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Operasi IndexedDB gagal.'));
  });
}

function transactionResult(transaction) {
  return new Promise((resolve, reject) => {
    const previousComplete = typeof transaction.oncomplete === 'function' ? transaction.oncomplete : null;
    const previousAbort = typeof transaction.onabort === 'function' ? transaction.onabort : null;
    const previousError = typeof transaction.onerror === 'function' ? transaction.onerror : null;
    transaction.oncomplete = () => {
      if (previousComplete) previousComplete();
      resolve();
    };
    transaction.onabort = () => {
      if (previousAbort) previousAbort();
      reject(transaction.error || new Error('Transaksi IndexedDB dibatalkan.'));
    };
    transaction.onerror = () => {
      if (previousError) previousError();
      reject(transaction.error || new Error('Transaksi IndexedDB gagal.'));
    };
  });
}

function canonicalize(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  if (!value || typeof value !== 'object') return JSON.stringify(value);
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalize(value[key])}`).join(',')}}`;
}

function fingerprint(value) {
  const text = canonicalize(value);
  let first = 2166136261;
  let second = 5381;
  for (let i = 0; i < text.length; i++) {
    first = Math.imul(first ^ text.charCodeAt(i), 16777619) >>> 0;
    second = (Math.imul(second, 33) ^ text.charCodeAt(i)) >>> 0;
  }
  return `${text.length}:${first.toString(16)}:${second.toString(16)}`;
}

function createStores(db) {
  if (!db.objectStoreNames.contains(STORES.users)) {
    const users = db.createObjectStore(STORES.users, { keyPath: 'id' });
    users.createIndex('username', 'username', { unique: true });
  }
  if (!db.objectStoreNames.contains(STORES.companies)) {
    db.createObjectStore(STORES.companies, { keyPath: 'id' });
  }
  if (!db.objectStoreNames.contains(STORES.entities)) {
    db.createObjectStore(STORES.entities, { keyPath: 'id' });
  }
  if (!db.objectStoreNames.contains(STORES.metadata)) {
    db.createObjectStore(STORES.metadata, { keyPath: 'key' });
  }
}

function ensureEntityIndexes(transaction) {
  const entities = transaction.objectStore(STORES.entities);
  if (!entities.indexNames.contains('companyId')) entities.createIndex('companyId', 'companyId');
  if (!entities.indexNames.contains('entityType')) entities.createIndex('entityType', 'entityType');
  const users = transaction.objectStore(STORES.users);
  if (!users.indexNames.contains('username')) users.createIndex('username', 'username', { unique: true });
}

export function openLocalDatabase({ indexedDB = globalThis.indexedDB, name = DATABASE_NAME } = {}) {
  if (!indexedDB || typeof indexedDB.open !== 'function') {
    return Promise.reject(new Error('IndexedDB tidak tersedia pada lingkungan ini.'));
  }
  let byName = connectionCaches.get(indexedDB);
  if (!byName) {
    byName = new Map();
    connectionCaches.set(indexedDB, byName);
  }
  if (byName.has(name)) return byName.get(name);

  const opening = new Promise((resolve, reject) => {
    let settled = false;
    let request;
    try {
      request = indexedDB.open(name, DATABASE_VERSION);
    } catch (error) {
      reject(error);
      return;
    }
    request.onupgradeneeded = event => {
      const db = request.result;
      const transaction = request.transaction;
      if (event.oldVersion < 1) createStores(db);
      if (event.oldVersion < 2) {
        createStores(db);
        ensureEntityIndexes(transaction);
      }
      transaction.objectStore(STORES.metadata).put({ key: 'schemaVersion', value: DATABASE_VERSION });
    };
    request.onblocked = () => {
      if (!settled) {
        settled = true;
        reject(new Error('Upgrade IndexedDB terhalang oleh tab aplikasi lain yang masih terbuka.'));
      }
    };
    request.onerror = () => {
      if (!settled) {
        settled = true;
        reject(request.error || new Error('Gagal membuka database lokal.'));
      }
    };
    request.onsuccess = () => {
      if (settled) {
        request.result.close();
        return;
      }
      settled = true;
      const store = new LocalDataStore(request.result, {
        indexedDB,
        name,
        removeFromCache: () => {
          const current = byName.get(name);
          if (current === opening) byName.delete(name);
        }
      });
      resolve(store);
    };
  });
  byName.set(name, opening);
  opening.catch(() => {
    if (byName.get(name) === opening) byName.delete(name);
  });
  return opening;
}

export class LocalDataStore {
  constructor(database, options = {}) {
    this.database = database;
    this.indexedDB = options.indexedDB || globalThis.indexedDB;
    this.name = options.name || DATABASE_NAME;
    this.removeFromCache = options.removeFromCache || (() => {});
    this.closed = false;
    this.closeRequested = false;
    this.activeTransactions = 0;

    if (typeof this.database.addEventListener === 'function') {
      this.database.addEventListener('close', () => this.handleUnexpectedClose());
    } else {
      this.database.onclose = () => this.handleUnexpectedClose();
    }
    this.database.onversionchange = () => {
      this.closeRequested = true;
      this.removeFromCache();
      this.closeWhenIdle();
    };
  }

  close() {
    this.closeRequested = true;
    this.removeFromCache();
    this.closeWhenIdle();
  }

  handleUnexpectedClose() {
    this.closed = true;
    this.closeRequested = true;
    this.removeFromCache();
  }

  closeWhenIdle() {
    if (!this.closeRequested || this.activeTransactions > 0) return;
    try {
      this.database.close();
      this.closed = true;
    } catch (error) { }
  }

  async ensureConnection() {
    if (!this.closed && !this.closeRequested) return;
    const reopened = await openLocalDatabase({ indexedDB: this.indexedDB, name: this.name });
    this.database = reopened.database;
    this.closed = false;
    this.closeRequested = false;
    this.activeTransactions = 0;
  }

  async beginTransaction(storeNames, mode = 'readonly') {
    await this.ensureConnection();
    let transaction;
    try {
      transaction = this.database.transaction(storeNames, mode);
    } catch (error) {
      if (/closing|closed/i.test(String(error && error.message || error))) {
        this.handleUnexpectedClose();
        await this.ensureConnection();
        try {
          transaction = this.database.transaction(storeNames, mode);
        } catch (retryError) {
          throw new Error(`Transaksi IndexedDB tidak dapat dibuka: ${retryError.message || 'koneksi tidak tersedia.'}`);
        }
      } else {
        throw new Error(`Transaksi IndexedDB tidak dapat dibuka: ${error.message || 'koneksi tidak tersedia.'}`);
      }
    }
    this.activeTransactions += 1;
    const finish = () => {
      this.activeTransactions = Math.max(0, this.activeTransactions - 1);
      this.closeWhenIdle();
    };
    transaction.oncomplete = finish;
    transaction.onabort = finish;
    transaction.onerror = finish;
    return { transaction, done: transactionResult(transaction) };
  }

  async get(storeName, key) {
    const { transaction, done } = await this.beginTransaction(storeName, 'readonly');
    const value = await requestValue(transaction.objectStore(storeName).get(key));
    await done;
    return value;
  }

  async list(storeName, filter = {}) {
    const { transaction, done } = await this.beginTransaction(storeName, 'readonly');
    const values = await requestValue(transaction.objectStore(storeName).getAll());
    await done;
    return values.filter(value =>
      (filter.companyId === undefined || value.companyId === filter.companyId) &&
      (filter.entityType === undefined || value.entityType === filter.entityType)
    );
  }

  async put(storeName, value) {
    if (storeName !== STORES.metadata && (!value || typeof value !== 'object' || Array.isArray(value))) {
      throw new TypeError('Record database harus berupa object.');
    }
    const record = storeName === STORES.metadata || value.schemaVersion
      ? value
      : { ...value, schemaVersion: 1 };
    const { transaction, done } = await this.beginTransaction(storeName, 'readwrite');
    const key = await requestValue(transaction.objectStore(storeName).put(record));
    await done;
    return key;
  }

  async delete(storeName, key) {
    const { transaction, done } = await this.beginTransaction(storeName, 'readwrite');
    await requestValue(transaction.objectStore(storeName).delete(key));
    await done;
  }

  async putCompanyAndGrant(company, user) {
    const { transaction, done } = await this.beginTransaction([STORES.companies, STORES.users], 'readwrite');
    transaction.objectStore(STORES.companies).put(company.schemaVersion ? company : { ...company, schemaVersion: 1 });
    transaction.objectStore(STORES.users).put(user.schemaVersion ? user : { ...user, schemaVersion: 1 });
    await done;
  }

  async addCompanyAndGrant(company, user) {
    const { transaction, done } = await this.beginTransaction([STORES.companies, STORES.users], 'readwrite');
    transaction.objectStore(STORES.companies).add(company.schemaVersion ? company : { ...company, schemaVersion: 1 });
    transaction.objectStore(STORES.users).put(user.schemaVersion ? user : { ...user, schemaVersion: 1 });
    await done;
  }

  async seedIfMissing({ users = [], companies = [] }) {
    const { transaction, done } = await this.beginTransaction([STORES.users, STORES.companies], 'readwrite');
    const userStore = transaction.objectStore(STORES.users);
    const companyStore = transaction.objectStore(STORES.companies);
    userStore.getAll().onsuccess = event => {
      const current = new Set(event.target.result.map(user => user.username));
      users.filter(user => !current.has(user.username)).forEach(user => {
        userStore.add(user.schemaVersion ? user : { ...user, schemaVersion: 1 });
      });
    };
    companyStore.getAll().onsuccess = event => {
      if (event.target.result.length === 0) companies.forEach(company => {
        companyStore.add(company.schemaVersion ? company : { ...company, schemaVersion: 1 });
      });
    };
    await done;
  }

  async exportBackup(companyIds) {
    const allowed = companyIds ? new Set(companyIds) : null;
    const [companies, entities, schema] = await Promise.all([
      this.list(STORES.companies),
      this.list(STORES.entities),
      this.get(STORES.metadata, 'schemaVersion')
    ]);
    return {
      format: 'accounting-core-backup',
      schemaVersion: schema ? schema.value : DATABASE_VERSION,
      exportedAt: new Date().toISOString(),
      companies: allowed ? companies.filter(company => allowed.has(company.id)) : companies,
      entities: allowed ? entities.filter(entity => allowed.has(entity.companyId)) : entities
    };
  }

  async importBackup(backup, companyIds) {
    const result = validateBackup(backup);
    if (!result.ok) throw new TypeError(`Backup tidak valid: ${result.errors.join(' ')}`);
    const allowed = new Set(companyIds || []);
    if (result.value.companies.some(company => !allowed.has(company.id)) ||
        result.value.entities.some(entity => !allowed.has(entity.companyId))) {
      throw new TypeError('Backup memuat data di luar cakupan perusahaan yang diizinkan.');
    }
    const { transaction, done } = await this.beginTransaction([STORES.companies, STORES.entities], 'readwrite');
    const companies = transaction.objectStore(STORES.companies);
    const entities = transaction.objectStore(STORES.entities);
    let remaining = 2;
    const replace = () => {
      if (--remaining) return;
      companies.getAll().onsuccess = event => {
        event.target.result.filter(company => allowed.has(company.id)).forEach(company => companies.delete(company.id));
        result.value.companies.forEach(company => companies.put(company));
      };
      entities.getAll().onsuccess = event => {
        event.target.result.filter(entity => allowed.has(entity.companyId)).forEach(entity => entities.delete(entity.id));
        result.value.entities.forEach(entity => entities.put(entity.schemaVersion ? entity : { ...entity, schemaVersion: 1 }));
      };
    };
    companies.getAll().onsuccess = replace;
    entities.getAll().onsuccess = replace;
    await done;
  }

  async saveLegacyBackup(sourceKey, raw, createdAt = new Date().toISOString()) {
    const key = `legacyBackup:${sourceKey}`;
    if (!(await this.get(STORES.metadata, key))) {
      await this.put(STORES.metadata, { key, sourceKey, raw, createdAt });
    }
  }

  async getMigrationReport(sourceKey) {
    return this.get(STORES.metadata, `migrationReport:${sourceKey}`);
  }

  async saveMigrationReport(sourceKey, report) {
    return this.put(STORES.metadata, { key: `migrationReport:${sourceKey}`, sourceKey, ...report });
  }

  async applyLegacyMigration({ sourceKey, companies, report, at = new Date().toISOString(), userId }) {
    const { transaction, done } = await this.beginTransaction([STORES.companies, STORES.users, STORES.metadata], 'readwrite');
    const companyStore = transaction.objectStore(STORES.companies);
    const userStore = transaction.objectStore(STORES.users);
    const metadataStore = transaction.objectStore(STORES.metadata);
    const result = { ok: false, imported: 0, duplicates: [], errors: [] };
    const currentCompanies = companyStore.getAll();
    const currentUsers = userStore.getAll();
    const markerRequest = metadataStore.get(`legacyMigration:${sourceKey}`);
    let remaining = 3;
    let companyRows;
    let userRows;
    let marker;
    const apply = () => {
      if (--remaining) return;
      const currentById = new Map(companyRows.map(company => [company.id, company]));
      if (marker) {
        if (marker.sourceFingerprint !== fingerprint(companies) ||
            marker.addedIds.some(id => !currentById.has(id) || fingerprint(currentById.get(id)) !== marker.fingerprints[id])) {
          result.errors.push('Migrasi sumber ini sudah pernah dijalankan dan data tersimpan telah berubah.');
          try { transaction.abort(); } catch (error) { }
          return;
        }
        result.ok = true;
        result.duplicates = companies.map(company => company.id);
        return;
      }
      const toInsert = [];
      for (const company of companies) {
        const existing = currentById.get(company.id);
        if (!existing) {
          toInsert.push(company);
          continue;
        }
        if (fingerprint(existing) === fingerprint(company)) result.duplicates.push(company.id);
        else result.errors.push(`Company ID ${company.id} sudah ada dengan isi berbeda.`);
      }
      if (result.errors.length) {
        try { transaction.abort(); } catch (error) { }
        return;
      }

      toInsert.forEach(company => companyStore.add(company));
      const importedIds = toInsert.map(company => company.id);
      userRows.forEach(user => {
        const companyIds = new Set([...(Array.isArray(user.companyIds) ? user.companyIds : []), ...companies.map(company => company.id)]);
        userStore.put({ ...user, companyIds: [...companyIds], schemaVersion: user.schemaVersion || 1 });
      });
      result.ok = true;
      result.imported = importedIds.length;
      metadataStore.put({
        key: `legacyMigration:${sourceKey}`,
        sourceKey,
        at,
        addedIds: importedIds,
        fingerprints: Object.fromEntries(toInsert.map(company => [company.id, fingerprint(company)])),
        sourceFingerprint: fingerprint(companies)
      });
      metadataStore.put({
        key: `migrationReport:${sourceKey}`,
        sourceKey,
        ...report,
        status: 'migrated',
        imported: importedIds.length,
        companyIds: companies.map(company => company.id),
        addedIds: importedIds,
        duplicates: [...result.duplicates],
        errors: [],
        actorId: userId,
        at
      });
    };
    currentCompanies.onsuccess = event => { companyRows = event.target.result; apply(); };
    currentUsers.onsuccess = event => { userRows = event.target.result; apply(); };
    markerRequest.onsuccess = event => { marker = event.target.result; apply(); };
    try {
      await done;
    } catch (error) {
      if (!result.errors.length) result.errors.push(error.message || 'Transaksi migrasi IndexedDB gagal.');
      result.ok = false;
    }
    return result;
  }

  async rollbackLegacyMigration(sourceKey) {
    const marker = await this.get(STORES.metadata, `legacyMigration:${sourceKey}`);
    if (!marker) return { ok: false, errors: ['Tidak ada migrasi yang dapat dibatalkan.'] };
    const { transaction, done } = await this.beginTransaction([STORES.companies, STORES.users, STORES.metadata], 'readwrite');
    const companyStore = transaction.objectStore(STORES.companies);
    const userStore = transaction.objectStore(STORES.users);
    const metadataStore = transaction.objectStore(STORES.metadata);
    const companyRequest = companyStore.getAll();
    const userRequest = userStore.getAll();
    const result = { ok: false, errors: [] };
    let remaining = 2;
    let companies;
    let users;
    const apply = () => {
      if (--remaining) return;
      const currentById = new Map(companies.map(company => [company.id, company]));
      for (const id of marker.addedIds) {
        const current = currentById.get(id);
        if (!current || fingerprint(current) !== marker.fingerprints[id]) {
          result.errors.push(`Perusahaan ${id} sudah berubah; rollback tidak aman.`);
        }
      }
      if (result.errors.length) {
        try { transaction.abort(); } catch (error) { }
        return;
      }
      marker.addedIds.forEach(id => companyStore.delete(id));
      users.forEach(user => userStore.put({
        ...user,
        companyIds: (user.companyIds || []).filter(id => !marker.addedIds.includes(id))
      }));
      metadataStore.delete(marker.key);
      metadataStore.put({
        key: `migrationReport:${sourceKey}`,
        sourceKey,
        status: 'rolled_back',
        imported: 0,
        duplicates: [],
        errors: [],
        rolledBackAt: new Date().toISOString()
      });
      result.ok = true;
    };
    companyRequest.onsuccess = event => { companies = event.target.result; apply(); };
    userRequest.onsuccess = event => { users = event.target.result; apply(); };
    try {
      await done;
    } catch (error) {
      if (!result.errors.length) result.errors.push(error.message || 'Rollback IndexedDB gagal.');
      result.ok = false;
    }
    return result;
  }

  async deleteCompanyAndRevoke(companyId) {
    const { transaction, done } = await this.beginTransaction([STORES.companies, STORES.entities, STORES.users], 'readwrite');
    const companies = transaction.objectStore(STORES.companies);
    const entities = transaction.objectStore(STORES.entities);
    const users = transaction.objectStore(STORES.users);
    companies.delete(companyId);
    entities.getAll().onsuccess = event => {
      event.target.result.filter(entity => entity.companyId === companyId).forEach(entity => entities.delete(entity.id));
    };
    users.getAll().onsuccess = event => {
      event.target.result.forEach(user => {
        users.put({ ...user, companyIds: (user.companyIds || []).filter(id => id !== companyId) });
      });
    };
    await done;
  }

  async resetSimulation(seedData) {
    const { transaction, done } = await this.beginTransaction(STORE_LIST, 'readwrite');
    STORE_LIST.forEach(name => transaction.objectStore(name).clear());
    seedData.users.forEach(user => transaction.objectStore(STORES.users).put(user.schemaVersion ? user : { ...user, schemaVersion: 1 }));
    seedData.companies.forEach(company => transaction.objectStore(STORES.companies).put(company.schemaVersion ? company : { ...company, schemaVersion: 1 }));
    transaction.objectStore(STORES.metadata).put({ key: 'schemaVersion', value: DATABASE_VERSION });
    await done;
  }
}
