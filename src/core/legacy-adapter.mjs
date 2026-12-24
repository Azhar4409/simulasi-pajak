import { extractLegacyPreferences, LEGACY_STORAGE_KEY, validateLegacySnapshot } from './legacy-migration.mjs';
import { validateBackup } from './backup.mjs';
import { normalizeCompanyDocument } from './core.mjs';

const ACTION_PERMISSIONS = Object.freeze({
  saveTrx: [],
  scanSave: [],
  scanEdit: ['transaction:update'],
  approve: ['transaction:approve', 'transaction:post'],
  approveAll: ['transaction:approve', 'transaction:post'],
  submitDraft: ['transaction:submit'],
  unapprove: ['transaction:reject'],
  revTrx: ['transaction:reverse'],
  delTrx: ['transaction:delete'],
  bankReset: ['bank:manage'],
  bankExcelCommit: ['bank:manage', 'transaction:create'],
  bankAiAccept: ['bank:manage', 'transaction:update'],
  bankAiIgnore: ['bank:manage'],
  bankAiApplySelected: ['bank:manage', 'transaction:update'],
  bankAiRevertOriginal: ['bank:manage'],
  bankSkip: ['bank:manage'],
  bankDone: ['bank:manage'],
  bankNew: ['bank:manage', 'transaction:create'],
  glImport: ['transaction:create', 'transaction:submit'],
  opnameSave: ['inventory:manage'],
  lkAjukan: ['report:submit'],
  approveOpeningBalance: ['opening-balance:approve'],
  lockOpeningBalance: ['opening-balance:lock'],
  reopenOpeningBalance: ['opening-balance:reopen'],
  lockMonth: [],
  closeYear: ['year:close'],
  reopenYear: ['year:reopen'],
  asetRevise: ['fixed-asset:manage'],
  asetSell: ['transaction:create'],
  settleInv: ['transaction:create'],
  fkCancel: ['tax:update'],
  fkReplace: ['tax:update'],
  fkRestore: ['tax:update'],
  filingStep: ['tax:update'],
  filingAmend: ['tax:update'],
  paraf: ['tax:update'],
  parafReset: ['tax:update'],
  parafUji: ['tax:update'],
  parafFiskal: ['tax:update'],
  badanAjukan: ['tax:update'],
  telSave: ['tax:update'],
  korAdd: ['tax:update'],
  korDel: ['tax:update'],
  newCo: ['company:create'],
  delCo: ['company:delete'],
  mbAdd: ['master:manage'],
  mbDel: ['master:manage'],
  mlAdd: ['master:manage'],
  mlDel: ['master:manage'],
  backup: ['data:backup'],
  restore: ['data:restore'],
  aiConfigSave: ['tax:update'],
  aiConfigClear: ['tax:update'],
  recalc: ['tax:update'],
  xmlFaktur: ['tax:update'],
  runUji: ['tax:update']
});

const FIELD_PERMISSIONS = Object.freeze({
  sa: 'opening-balance:update',
  co: 'company:update',
  mb: 'master:manage',
  ml: 'master:manage',
  param: 'tax:update',
  nsfp: 'tax:update',
  fm: 'tax:update',
  bpmp: 'tax:update',
  bupot: 'tax:update',
  lapor: 'tax:update',
  paraf: 'tax:update',
  sp2dk: 'tax:update',
  bank: 'bank:manage',
  bankcol: 'bank:manage',
  glmap: 'coa:manage',
  op: 'inventory:manage',
  opwip: 'inventory:manage',
  rek: 'bank:manage'
});

const COMPANY_ACTIONS = new Set(['switchCo', 'delCo']);

function preferenceSnapshot(raw) {
  try {
    const snapshot = JSON.parse(raw);
    return snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot) ? snapshot : {};
  } catch (error) {
    return {};
  }
}

function localPreferences(snapshot) {
  const allowed = ['year', 'per', 'uiMode', 'shut', 'theme', 'activeId'];
  return Object.fromEntries(allowed
    .filter(key => Object.prototype.hasOwnProperty.call(snapshot, key))
    .map(key => [key, snapshot[key]]));
}

function sameValue(left, right) {
  const stable = value => {
    if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
    if (!value || typeof value !== 'object') return JSON.stringify(value);
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  };
  return stable(left) === stable(right);
}

export class LegacyDataAdapter {
  constructor({ core, ui, storage = globalThis.localStorage, clock = () => Date.now(), setTimeoutFn = setTimeout, clearTimeoutFn = clearTimeout }) {
    if (!core || !ui || !storage) throw new TypeError('Core, UI adapter, dan localStorage wajib disediakan.');
    this.core = core;
    this.ui = ui;
    this.storage = storage;
    this.clock = clock;
    this.setTimeoutFn = setTimeoutFn.bind(globalThis);
    this.clearTimeoutFn = clearTimeoutFn.bind(globalThis);
    this.expiryTimer = null;
    this.writeChains = new Map();
    this.enabled = true;
  }

  async start() {
    const storedUser = await this.core.auth.getCurrentUser();
    if (!storedUser) {
      this.ui.showLogin({ onSubmit: (username, password) => this.login(username, password) });
      return false;
    }
    return this.openSession(this.core.auth.publicUser(storedUser));
  }

  async login(username, password) {
    const user = await this.core.auth.login(username, password);
    return this.openSession(user);
  }

  async openSession(user) {
    try {
      const prefs = await this.migrateLegacyStorage(user.id);
      const companies = await this.core.listCompanyData();
      if (!companies.length) throw new Error('Akun tidak memiliki akses ke perusahaan mana pun.');
      this.ui.hydrate(companies, prefs, user);
      this.scheduleExpiry();
      return true;
    } catch (error) {
      this.ui.showMigrationFailure(error.message || 'Data lokal tidak dapat dimuat.', {
        onRetry: () => this.openSession(user),
        onRollback: () => this.rollbackMigration()
      });
      return false;
    }
  }

  async migrateLegacyStorage(actorId) {
    const raw = this.storage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return {};
    let source;
    try { source = JSON.parse(raw); } catch (error) {
      await this.core.backupLegacySource(raw, new Date(this.clock()).toISOString());
      const validation = validateLegacySnapshot(raw);
      await this.core.saveLegacyMigrationReport({
        status: 'failed_validation', found: 0, imported: 0,
        duplicates: [], errors: validation.errors, actorId, at: new Date(this.clock()).toISOString()
      });
      throw new Error(`Migrasi data lama ditahan: ${validation.errors.join(' ')}`);
    }
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      await this.core.backupLegacySource(raw, new Date(this.clock()).toISOString());
      throw new Error('Data localStorage lama harus berupa object JSON.');
    }
    if (!Object.prototype.hasOwnProperty.call(source, 'companies')) {
      return extractLegacyPreferences(source);
    }
    await this.core.backupLegacySource(raw, new Date(this.clock()).toISOString());
    const report = await this.core.getLegacyMigrationReport();
    const validation = validateLegacySnapshot(raw);
    const prefs = validation.preferences || {};
    if (!validation.ok) {
      const failure = {
        status: 'failed_validation',
        found: validation.companies ? validation.companies.length : 0,
        imported: 0,
        duplicates: validation.duplicates,
        errors: validation.errors,
        actorId,
        at: new Date(this.clock()).toISOString()
      };
      await this.core.saveLegacyMigrationReport(failure);
      throw new Error(`Migrasi data lama ditahan: ${validation.errors.join(' ')}`);
    }

    if (report && report.status === 'verified') {
      await this.verifyMigratedCompanies(report.companyIds || [], []);
      this.storePreferences(prefs);
      return prefs;
    }

    const companies = validation.companies.map(normalizeCompanyDocument);
    if (report && report.status === 'migrated') {
      await this.verifyMigratedCompanies(report.companyIds || companies.map(company => company.id), companies);
    } else {
      const startedAt = new Date(this.clock()).toISOString();
      const result = await this.core.applyLegacyMigration(companies, {
        found: companies.length,
        duplicates: validation.duplicates,
        errors: []
      }, startedAt);
      if (!result.ok) {
        const failure = {
          status: 'failed_migration',
          found: companies.length,
          imported: result.imported,
          duplicates: result.duplicates,
          errors: result.errors,
          actorId,
          at: startedAt
        };
        await this.core.saveLegacyMigrationReport(failure);
        throw new Error(`Migrasi data lama gagal: ${result.errors.join(' ')}`);
      }
      await this.verifyMigratedCompanies(companies.map(company => company.id), companies);
    }

    await this.core.saveLegacyMigrationReport({
      status: 'verified',
      found: companies.length,
      imported: report && report.status === 'migrated' ? report.imported : companies.length,
      companyIds: companies.map(company => company.id),
      duplicates: validation.duplicates,
      errors: [],
      actorId,
      verifiedAt: new Date(this.clock()).toISOString()
    });
    this.storePreferences(prefs);
    return prefs;
  }

  async verifyMigratedCompanies(ids, expectedCompanies) {
    const expected = new Map(expectedCompanies.map(company => [company.id, company]));
    for (const id of ids) {
      const actual = await this.core.readCompanyData(id);
      const candidate = expected.get(id);
      if (candidate && !sameValue(actual, candidate)) {
        const result = await this.core.rollbackLegacyMigration();
        const suffix = result.ok ? ' Data yang baru dimigrasikan telah dibatalkan.' : ` Rollback gagal: ${result.errors.join(' ')}`;
        throw new Error(`Verifikasi perusahaan ${id} gagal.${suffix}`);
      }
      if (!actual) throw new Error(`Verifikasi perusahaan ${id} gagal.`);
    }
  }

  storePreferences(preferences) {
    this.storage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(localPreferences(preferences)));
  }

  async authorize(permission, companyId = this.ui.activeCompanyId()) {
    const user = await this.core.auth.getCurrentUser();
    if (!user) {
      this.expireSession();
      throw new Error('Sesi berakhir. Silakan masuk kembali.');
    }
    if (companyId) return this.core.auth.assertCompanyAccess(companyId, permission);
    return this.core.auth.assertPermission(permission);
  }

  async dispatchAction(action, argument, callback) {
    let lockedCompanySnapshot = null;
    try {
      if (action === 'setRole' || action === 'toggleRoleMenu') {
        throw new Error('Peran hanya ditentukan oleh akun yang berhasil masuk.');
      }
      if (action === 'saveTrx' || action === 'scanSave') {
        const intent = typeof argument === 'string' ? argument : argument && argument.intent;
        if (intent !== 'draft' && intent !== 'ajukan') {
          throw new Error('Transaksi hanya dapat disimpan sebagai draft atau diajukan; persetujuan dilakukan melalui verifikasi.');
        }
        const transactionId = argument && typeof argument === 'object' ? argument.transactionId : null;
        const isUpdate = !!transactionId;
        await this.authorize(isUpdate ? 'transaction:update' : 'transaction:create');
        if (intent === 'ajukan') await this.authorize('transaction:submit');
      } else if (['approveOpeningBalance', 'lockOpeningBalance', 'reopenOpeningBalance'].includes(action)) {
        const permissions = ACTION_PERMISSIONS[action];
        await this.authorize(permissions[0]);
        const methods = {
          approveOpeningBalance: 'approve',
          lockOpeningBalance: 'lock',
          reopenOpeningBalance: 'reopen'
        };
        const result = await this.core.openingBalance[methods[action]](
          this.ui.activeCompanyId(),
          action === 'reopenOpeningBalance' ? argument : undefined
        );
        const activeCompany = this.ui.activeCompany();
        if (activeCompany && activeCompany.id === result.id) {
          activeCompany.saldoAwalControl = result.saldoAwalControl;
          activeCompany.audit = result.audit;
          if (this.ui.refresh) this.ui.refresh();
        }
        return result;
      }
      if (COMPANY_ACTIONS.has(action)) {
        const permission = action === 'delCo' ? 'company:delete' : 'company:read';
        await this.authorize(permission, argument || this.ui.activeCompanyId());
      } else {
        const permissions = ACTION_PERMISSIONS[action];
        if (permissions) {
          if (action === 'lockMonth') {
            const company = await this.core.readCompanyData(this.ui.activeCompanyId());
            const isLocked = !!(company.closed && company.closed[argument]);
            await this.authorize(isLocked ? 'period:unlock' : 'period:lock');
          } else {
            for (const permission of permissions) await this.authorize(permission);
            if (action === 'bankNew') {
              await this.authorize('transaction:submit');
            }
            if (action === 'opnameSave' && await this.core.auth.hasPermission('transaction:approve')) {
              await this.authorize('inventory:approve');
            }
          }
        } else {
          await this.authorize('company:read');
        }
      }
      if (action === 'newCo') return await this.createCompany();
      if (action === 'backup') return this.ui.copyBackup(await this.backup());
      if (action === 'restore') return await this.restore(this.ui.restoreText());
      if (action === 'logout') return await this.logout();
      const activeCompanyId = this.ui.activeCompanyId();
      if (activeCompanyId) {
        const company = await this.core.readCompanyData(activeCompanyId);
        if (company.saldoAwalControl && company.saldoAwalControl.status === 'locked') {
          lockedCompanySnapshot = company;
        }
      }
      const result = await callback();
      if (lockedCompanySnapshot) {
        const activeCompany = this.ui.activeCompany();
        if (activeCompany && activeCompany.id === lockedCompanySnapshot.id &&
            !sameValue(activeCompany.saldoAwal || {}, lockedCompanySnapshot.saldoAwal || {})) {
          activeCompany.saldoAwal = lockedCompanySnapshot.saldoAwal;
          activeCompany.saldoAwalControl = lockedCompanySnapshot.saldoAwalControl;
          activeCompany.audit = lockedCompanySnapshot.audit;
          if (this.ui.refresh) this.ui.refresh();
          throw new Error('Saldo awal terkunci; perubahan melalui action ditolak.');
        }
      }
      if (Object.prototype.hasOwnProperty.call(ACTION_PERMISSIONS, action)) await this.flushCompany();
      return result;
    } catch (error) {
      if (lockedCompanySnapshot) {
        const activeCompany = this.ui.activeCompany();
        if (activeCompany && activeCompany.id === lockedCompanySnapshot.id) {
          activeCompany.saldoAwal = lockedCompanySnapshot.saldoAwal;
          activeCompany.saldoAwalControl = lockedCompanySnapshot.saldoAwalControl;
          activeCompany.audit = lockedCompanySnapshot.audit;
        }
      }
      if (this.ui.refresh) this.ui.refresh();
      this.ui.notify(error.message || 'Operasi tidak diizinkan.');
      return undefined;
    }
  }

  async dispatchField(element, callback) {
    const dataset = element.dataset || {};
    if (element.id === 'bankFile' || element.id === 'bankFile2') {
      try {
        await this.authorize('bank:manage');
        const result = await callback();
        await this.flushCompany();
        return result;
      } catch (error) {
        if (this.ui.refresh) this.ui.refresh();
        this.ui.notify(error.message || 'Operasi tidak diizinkan.');
        return undefined;
      }
    }
    if (dataset.actChange === 'aiProvider') {
      try {
        await this.authorize('tax:update');
        return await callback();
      } catch (error) {
        if (this.ui.refresh) this.ui.refresh();
        this.ui.notify(error.message || 'Operasi tidak diizinkan.');
        return undefined;
      }
    }
    const permission = Object.entries(FIELD_PERMISSIONS).find(([key]) => dataset[key] !== undefined);
    if (!permission) {
      try {
        await this.authorize('company:read');
        return await callback();
      } catch (error) {
        if (this.ui.refresh) this.ui.refresh();
        this.ui.notify(error.message || 'Operasi tidak diizinkan.');
        return undefined;
      }
    }
    let openingBalanceSnapshot = null;
    try {
      await this.authorize(permission[1]);
      if (dataset.sa !== undefined) {
        openingBalanceSnapshot = await this.core.readCompanyData(this.ui.activeCompanyId());
        if (openingBalanceSnapshot.saldoAwalControl && openingBalanceSnapshot.saldoAwalControl.status === 'locked') {
          throw new Error('Saldo awal terkunci; perubahan ditolak.');
        }
      }
      const result = await callback();
      await this.flushCompany();
      return result;
    } catch (error) {
      if (openingBalanceSnapshot) {
        const activeCompany = this.ui.activeCompany();
        if (activeCompany && activeCompany.id === openingBalanceSnapshot.id) {
          activeCompany.saldoAwal = openingBalanceSnapshot.saldoAwal;
          activeCompany.saldoAwalControl = openingBalanceSnapshot.saldoAwalControl;
          activeCompany.audit = openingBalanceSnapshot.audit;
        }
      }
      if (this.ui.refresh) this.ui.refresh();
      this.ui.notify(error.message || 'Operasi tidak diizinkan.');
      return undefined;
    }
  }

  async persistCompany(company) {
    if (!company || !company.id) throw new TypeError('Perusahaan yang akan disimpan tidak valid.');
    const snapshot = JSON.parse(JSON.stringify(this.ui.toCoreCompany(company)));
    const previous = this.writeChains.get(company.id) || Promise.resolve();
    const current = previous.catch(() => {}).then(async () => {
      const saved = await this.core.saveCompanyData(company.id, snapshot);
      const statusChanged = !sameValue(company.saldoAwalControl || null, saved.saldoAwalControl || null);
      company.saldoAwalControl = saved.saldoAwalControl;
      company.audit = saved.audit;
      if (statusChanged && this.ui.refresh) this.ui.refresh();
      return saved;
    });
    this.writeChains.set(company.id, current);
    await current;
  }

  async flushCompany() {
    const company = this.ui.activeCompany();
    if (company) await this.persistCompany(company);
  }

  async backup() {
    await this.authorize('data:backup');
    return this.core.exportBackup();
  }

  async createCompany() {
    const input = this.ui.newCompanyProfile();
    const company = await this.core.companies.create(input);
    const row = this.ui.toLegacyCompany(company);
    this.ui.addCompany(row, this.core.auth.publicUser(await this.core.auth.getCurrentUser()));
    return company;
  }

  async deleteCompany(companyId) {
    const activeId = this.ui.activeCompanyId();
    if (activeId !== companyId) await this.persistCompany(this.ui.activeCompany());
    const pending = this.writeChains.get(companyId);
    if (pending) await pending;
    await this.core.deleteCompany(companyId);
    const companies = await this.core.listCompanyData();
    this.ui.hydrate(companies, {}, this.core.auth.publicUser(await this.core.auth.getCurrentUser()));
    return true;
  }

  async restore(raw) {
    await this.authorize('data:restore');
    let input = raw;
    if (typeof raw === 'string') {
      try { input = JSON.parse(raw); } catch (error) {
        throw new TypeError('JSON backup tidak dapat dibaca.');
      }
    }
    let backup = input;
    if (!input || input.format !== 'accounting-core-backup') {
      const legacy = validateLegacySnapshot(JSON.stringify(input));
      if (!legacy.ok) throw new TypeError(`Backup lama tidak valid: ${legacy.errors.join(' ')}`);
      backup = {
        format: 'accounting-core-backup',
        schemaVersion: 2,
        companies: legacy.companies.map(normalizeCompanyDocument),
        entities: []
      };
    }
    const validation = validateBackup(backup);
    if (!validation.ok) throw new TypeError(`Backup tidak valid: ${validation.errors.join(' ')}`);
    const previous = await this.core.exportBackup();
    await this.core.importBackup(validation.value);
    try {
      await this.core.listCompanyData();
    } catch (error) {
      await this.core.importBackup(previous);
      throw error;
    }
    const companies = await this.core.listCompanyData();
    this.ui.hydrate(companies, {}, this.core.auth.publicUser(await this.core.auth.getCurrentUser()));
    return companies.length;
  }

  async rollbackMigration() {
    const result = await this.core.rollbackLegacyMigration();
    if (!result.ok) throw new Error(result.errors.join(' '));
    this.ui.showLogin({ onSubmit: (username, password) => this.login(username, password) });
  }

  async logout() {
    try {
      await this.flushCompany();
    } catch (error) {
      this.ui.notify(`Perubahan terakhir belum tersimpan: ${error.message}`);
    }
    this.core.auth.logout();
    this.clearExpiry();
    this.ui.clear();
    this.ui.showLogin({ onSubmit: (username, password) => this.login(username, password) });
  }

  scheduleExpiry() {
    this.clearExpiry();
    const session = this.core.auth.getSession();
    if (!session) return this.expireSession();
    const delay = Math.max(0, session.expiresAt - this.clock());
    this.expiryTimer = this.setTimeoutFn(() => this.expireSession(), delay);
    if (this.expiryTimer && typeof this.expiryTimer.unref === 'function') this.expiryTimer.unref();
  }

  expireSession() {
    this.core.auth.logout();
    this.clearExpiry();
    this.ui.clear();
    this.ui.showLogin({ onSubmit: (username, password) => this.login(username, password), expired: true });
  }

  clearExpiry() {
    if (this.expiryTimer !== null) this.clearTimeoutFn(this.expiryTimer);
    this.expiryTimer = null;
  }
}

export { ACTION_PERMISSIONS, FIELD_PERMISSIONS };
