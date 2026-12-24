import { LocalAuthService } from './auth.mjs';
import { CompanyService } from './company.mjs';
import { openLocalDatabase } from './database.mjs';
import { createSeedData, initializeSeedData } from './seed.mjs';
import { validateCompany } from './company.mjs';
import { STORES } from './database.mjs';
import { LEGACY_STORAGE_KEY } from './legacy-migration.mjs';
import { validateBackup } from './backup.mjs';
import { createWebBookApi } from './web-book.mjs';

function sameOpeningBalance(left, right) {
  const entries = value => Object.entries(value && typeof value === 'object' && !Array.isArray(value) ? value : {})
    .sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey));
  return JSON.stringify(entries(left)) === JSON.stringify(entries(right));
}

function sameValue(left, right) {
  const stable = value => {
    if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
    if (!value || typeof value !== 'object') return JSON.stringify(value);
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  };
  return stable(left) === stable(right);
}

function invalidateOpeningBalanceApproval(company, user, at) {
  const control = company.saldoAwalControl;
  if (!control || control.status !== 'approved') return;
  const actor = user.displayName || user.username;
  const entry = {
    action: 'update',
    actorId: user.id,
    by: actor,
    at,
    beforeStatus: 'approved',
    afterStatus: 'draft'
  };
  company.saldoAwalControl = {
    ...control,
    status: 'draft',
    history: [...(Array.isArray(control.history) ? control.history : []), entry]
  };
  delete company.saldoAwalControl.approvedAt;
  delete company.saldoAwalControl.approvedBy;
  company.audit = Array.isArray(company.audit) ? company.audit : [];
  company.audit.unshift({
    type: 'opening-balance',
    action: 'update',
    at,
    by: actor,
    actorId: user.id,
    beforeStatus: 'approved',
    afterStatus: 'draft',
    act: 'Saldo awal diubah; persetujuan direset'
  });
  if (company.audit.length > 300) company.audit.length = 300;
}

async function authorizeTransactionChanges(auth, companyId, current, next, allowImportedPosting = false) {
  const previousTransactions = new Map((current.trx || []).map(transaction => [transaction.id, transaction]));
  const nextTransactions = new Map((next.trx || []).map(transaction => [transaction.id, transaction]));

  for (const [id, previous] of previousTransactions) {
    if (!nextTransactions.has(id)) await auth.assertCompanyAccess(companyId, 'transaction:delete');
  }
  for (const [id, transaction] of nextTransactions) {
    const previous = previousTransactions.get(id);
    if (previous && sameValue(previous, transaction)) continue;
    await auth.assertCompanyAccess(companyId, previous ? 'transaction:update' : 'transaction:create');
    if (transaction.status === 'diajukan' && (!previous || previous.status !== 'diajukan')) {
      await auth.assertCompanyAccess(companyId, 'transaction:submit');
    }
    if (transaction.status === 'disetujui' && (!previous || previous.status !== 'disetujui')) {
      if (!allowImportedPosting && (!previous || previous.status !== 'diajukan')) {
        throw new TypeError('Transaksi harus diajukan sebelum dapat disetujui dan diposting.');
      }
      await auth.assertCompanyAccess(companyId, 'transaction:approve');
      await auth.assertCompanyAccess(companyId, 'transaction:post');
    }
    if (previous && ['disetujui', 'posted'].includes(previous.status) && transaction.status === previous.status) {
      throw new TypeError('Transaksi yang sudah diposting tidak dapat diubah langsung; ajukan perubahan untuk verifikasi.');
    }
    if (transaction.status === 'posted' && (!previous || previous.status !== 'posted')) {
      throw new TypeError('Status posted hanya dapat diberikan melalui action persetujuan dan posting.');
    }
    if (previous && ['disetujui', 'posted'].includes(previous.status) && transaction.status === 'draft') {
      await auth.assertCompanyAccess(companyId, 'transaction:reject');
    }
  }
}

export function normalizeCompanyDocument(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('Data perusahaan harus berupa object.');
  }
  const businessForm = value.bentukUsaha || value.bentuk || '';
  return {
    ...value,
    companyId: value.id,
    schemaVersion: value.schemaVersion || 1,
    npwp: String(value.npwp || ''),
    bentukUsaha: businessForm,
    jenisUsaha: value.jenisUsaha || value.sektor || '',
    pkp: value.pkp,
    tahunBuku: value.tahunBuku || value.tahunMulai,
    periodePembukuan: value.periodePembukuan || 12,
    metodePembukuan: value.metodePembukuan || (value.metode === 'akrual' ? 'accrual' : value.metode === 'kas' ? 'cash' : 'accrual'),
    persediaan: value.persediaan || { enabled: false, metode: 'periodic', penilaian: 'weighted_average' },
    pengaturanPajak: value.pengaturanPajak || { tarif: [] }
  };
}

function validateCompanyDocument(value) {
  const document = normalizeCompanyDocument(value);
  const validation = validateCompany(document);
  if (!validation.ok) throw new TypeError(`Data perusahaan tidak valid: ${validation.errors.join(' ')}`);
  return document;
}

export async function createLocalCore({
  indexedDB = globalThis.indexedDB,
  databaseName,
  sessionStorage = globalThis.sessionStorage,
  clock,
  cryptoProvider = globalThis.crypto
} = {}) {
  const store = await openLocalDatabase({ indexedDB, name: databaseName });
  await initializeSeedData(store, { cryptoProvider });
  const authOptions = { store, sessionStorage, cryptoProvider };
  if (clock) authOptions.clock = clock;
  const auth = new LocalAuthService(authOptions);
  const companies = new CompanyService({ store, auth, ...(clock ? { clock: () => new Date(clock()).toISOString() } : {}) });
  const openingBalance = Object.freeze({
    approve: (companyId) => updateOpeningBalance(companyId, 'opening-balance:approve', 'approve'),
    lock: (companyId) => updateOpeningBalance(companyId, 'opening-balance:lock', 'lock'),
    reopen: (companyId, reason) => updateOpeningBalance(companyId, 'opening-balance:reopen', 'reopen', reason)
  });
  async function updateOpeningBalance(companyId, permission, action, reason) {
    const user = await auth.assertCompanyAccess(companyId, permission);
    const company = await store.get(STORES.companies, companyId);
    if (!company || company.companyId !== companyId) {
      throw new TypeError('Perusahaan tidak ditemukan dalam cakupan akun ini.');
    }

    const current = company.saldoAwalControl || { status: 'draft', history: [] };
    if (!['draft', 'approved', 'locked'].includes(current.status)) {
      throw new TypeError('Status kontrol saldo awal tidak valid.');
    }
    if (action === 'approve' && current.status !== 'draft') {
      throw new TypeError('Saldo awal hanya dapat disetujui dari status draft.');
    }
    if (action === 'lock' && current.status !== 'approved') {
      throw new TypeError('Saldo awal harus disetujui sebelum dikunci.');
    }
    if (action === 'reopen' && current.status !== 'locked') {
      throw new TypeError('Saldo awal tidak sedang terkunci.');
    }
    const cleanReason = typeof reason === 'string' ? reason.trim() : '';
    if (action === 'reopen' && !cleanReason) {
      throw new TypeError('Alasan pembukaan kembali saldo awal wajib diisi.');
    }

    const at = clock ? new Date(clock()).toISOString() : new Date().toISOString();
    const beforeStatus = current.status;
    const afterStatus = action === 'approve' ? 'approved' : action === 'lock' ? 'locked' : 'draft';
    const actor = user.displayName || user.username;
    const historyEntry = {
      action,
      actorId: user.id,
      by: actor,
      at,
      beforeStatus,
      afterStatus,
      ...(cleanReason ? { reason: cleanReason } : {})
    };
    const history = [...(Array.isArray(current.history) ? current.history : []), historyEntry];
    company.saldoAwalControl = {
      ...current,
      status: afterStatus,
      history,
      ...(action === 'approve' ? { approvedAt: at, approvedBy: user.id } : {}),
      ...(action === 'lock' ? { lockedAt: at, lockedBy: user.id } : {}),
      ...(action === 'reopen' ? { reopenedAt: at, reopenedBy: user.id } : {})
    };
    if (action === 'reopen') {
      delete company.saldoAwalControl.approvedAt;
      delete company.saldoAwalControl.approvedBy;
      delete company.saldoAwalControl.lockedAt;
      delete company.saldoAwalControl.lockedBy;
    }
    company.audit = Array.isArray(company.audit) ? company.audit : [];
    company.audit.unshift({
      type: 'opening-balance',
      action,
      at,
      by: actor,
      actorId: user.id,
      beforeStatus,
      afterStatus,
      ...(cleanReason ? { reason: cleanReason } : {}),
      act: action === 'approve' ? 'Setujui saldo awal'
        : action === 'lock' ? 'Kunci saldo awal'
          : `Buka kembali saldo awal: ${cleanReason}`
    });
    if (company.audit.length > 300) company.audit.length = 300;
    await store.putCompanyAndGrant(company, user);
    return company;
  }
  const { prepareRestore: prepareWebBookRestore, ...webBook } = createWebBookApi({ store, auth, companies, ...(clock ? { clock } : {}) });
  const authApi = Object.freeze({
    login: (username, password) => auth.login(username, password),
    logout: () => auth.logout(),
    getSession: () => auth.getSession(),
    getCurrentUser: async () => {
      const user = await auth.getCurrentUser();
      return user ? auth.publicUser(user) : null;
    },
    hasPermission: permission => auth.hasPermission(permission),
    assertPermission: async permission => auth.publicUser(await auth.assertPermission(permission)),
    assertCompanyAccess: async (companyId, permission) =>
      auth.publicUser(await auth.assertCompanyAccess(companyId, permission)),
    publicUser: user => user ? auth.publicUser(user) : null
  });
  const companyApi = Object.freeze({
    create: input => companies.create(input)
  });

  return Object.freeze({
    auth: authApi,
    companies: companyApi,
    openingBalance,
    webBook: Object.freeze(webBook),
    listCompanyData: async () => {
      const user = await auth.assertPermission('company:read');
      const allowed = new Set(user.companyIds || []);
      return (await store.list(STORES.companies))
        .filter(company => company.id === company.companyId && allowed.has(company.id));
    },
    readCompanyData: async companyId => {
      await auth.assertCompanyAccess(companyId, 'company:read');
      const company = await store.get(STORES.companies, companyId);
      if (!company || company.companyId !== companyId) {
        throw new TypeError('Perusahaan tidak ditemukan dalam cakupan akun ini.');
      }
      return company;
    },
    saveCompanyData: async (companyId, data) => {
      const user = await auth.assertCompanyAccess(companyId, 'company:write');
      if (data.id !== companyId || (data.companyId && data.companyId !== companyId)) {
        throw new TypeError('Company ID pada data tidak cocok dengan cakupan aktif.');
      }
      const document = validateCompanyDocument(data);
      const current = await store.get(STORES.companies, companyId);
      if (current) {
        await authorizeTransactionChanges(auth, companyId, current, document);
        if (!sameValue(current.saldoAwalControl || null, document.saldoAwalControl || null)) {
          throw new TypeError('Status kontrol saldo awal hanya dapat diubah melalui action persetujuan, penguncian, atau pembukaan kembali.');
        }
        if (!sameOpeningBalance(current.saldoAwal, document.saldoAwal)) {
          if (current.saldoAwalControl && current.saldoAwalControl.status === 'locked') {
            throw new TypeError('Saldo awal terkunci; perubahan ditolak.');
          }
          await auth.assertCompanyAccess(companyId, 'opening-balance:update');
          invalidateOpeningBalanceApproval(document, user, clock ? new Date(clock()).toISOString() : new Date().toISOString());
        }
        const profileFields = [
          'nama', 'npwp', 'bentukUsaha', 'jenisUsaha', 'pkp', 'tahunBuku',
          'periodePembukuan', 'metodePembukuan', 'persediaan', 'pengaturanPajak'
        ];
        if (profileFields.some(field => JSON.stringify(current[field]) !== JSON.stringify(document[field]))) {
          await auth.assertCompanyAccess(companyId, 'company:update');
        }
      }
      await store.putCompanyAndGrant(document, user);
      return document;
    },
    deleteCompany: companyId => companies.delete(companyId),
    backupLegacySource: async (raw, createdAt = new Date().toISOString()) => {
      await auth.assertPermission('data:migrate');
      return store.saveLegacyBackup(LEGACY_STORAGE_KEY, raw, createdAt);
    },
    getLegacyMigrationReport: async () => {
      await auth.assertPermission('data:migrate');
      return store.getMigrationReport(LEGACY_STORAGE_KEY);
    },
    saveLegacyMigrationReport: async report => {
      await auth.assertPermission('data:migrate');
      return store.saveMigrationReport(LEGACY_STORAGE_KEY, report);
    },
    applyLegacyMigration: async (companyData, report, at) => {
      const user = await auth.assertPermission('data:migrate');
      const documents = companyData.map(validateCompanyDocument);
      const ids = new Set();
      for (const document of documents) {
        if (ids.has(document.id)) throw new TypeError(`ID perusahaan duplikat: ${document.id}.`);
        ids.add(document.id);
      }
      return store.applyLegacyMigration({
        sourceKey: LEGACY_STORAGE_KEY,
        companies: documents,
        report: { ...report, actorId: user.id },
        at,
        userId: user.id
      });
    },
    rollbackLegacyMigration: async () => {
      await auth.assertPermission('data:migrate');
      return store.rollbackLegacyMigration(LEGACY_STORAGE_KEY);
    },
    exportBackup: async () => {
      const user = await auth.assertPermission('data:backup');
      const companyIds = user.companyIds || [];
      return store.exportBackup(companyIds);
    },
    importBackup: async backup => {
      const user = await auth.assertPermission('data:restore');
      const validation = validateBackup(backup);
      if (!validation.ok) throw new TypeError(`Backup tidak valid: ${validation.errors.join(' ')}`);
      const companyIds = validation.value.companies.map(company => company.id);
      if (companyIds.some(companyId => !(user.companyIds || []).includes(companyId))) {
        throw new TypeError('Backup memuat data di luar cakupan perusahaan yang diizinkan.');
      }
      const restoredCompanies = [];
      for (const restored of validation.value.companies) {
        const current = await store.get(STORES.companies, restored.id);
        await authorizeTransactionChanges(auth, restored.id, current || { trx: [] }, restored, true);
        if (!current) {
          restoredCompanies.push(restored);
          continue;
        }
        if (!sameOpeningBalance(current.saldoAwal, restored.saldoAwal)) {
          if (current.saldoAwalControl && current.saldoAwalControl.status === 'locked') {
            throw new TypeError(`Saldo awal perusahaan ${restored.id} terkunci; backup tidak dapat mengubahnya.`);
          }
          await auth.assertCompanyAccess(restored.id, 'opening-balance:update');
        }
        const company = { ...restored };
        if (current.saldoAwalControl) company.saldoAwalControl = current.saldoAwalControl;
        else delete company.saldoAwalControl;
        if (!sameOpeningBalance(current.saldoAwal, restored.saldoAwal)) {
          invalidateOpeningBalanceApproval(company, user, clock ? new Date(clock()).toISOString() : new Date().toISOString());
        }
        const openingAudit = (current.audit || []).filter(entry => entry && entry.type === 'opening-balance');
        if (openingAudit.length) {
          company.audit = [
            ...openingAudit,
            ...(Array.isArray(company.audit) ? company.audit.filter(entry => !entry || entry.type !== 'opening-balance') : [])
          ].slice(0, 300);
        }
        restoredCompanies.push(company);
      }
      const entities = await prepareWebBookRestore(validation.value.entities, companyIds);
      return store.importBackup({ ...validation.value, companies: restoredCompanies, entities }, companyIds);
    },
    resetSimulation: async confirmation => {
      await auth.assertPermission('data:reset');
      if (confirmation !== 'RESET SIMULATION') {
        throw new TypeError('Ketik RESET SIMULATION untuk mengonfirmasi penghapusan data simulasi.');
      }
      const seeds = await createSeedData({ cryptoProvider });
      await store.resetSimulation(seeds);
      auth.logout();
    }
  });
}
