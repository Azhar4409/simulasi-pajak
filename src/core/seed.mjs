import { derivePasswordHash } from './auth.mjs';
import { ROLES } from './permissions.mjs';

export const DEMO_PASSWORD = 'Demo123!';
export const SEED_COMPANY_ID = 'company-demo';

const DEMO_ACCOUNTS = [
  ['direktur', 'Direktur Demo', ROLES.DIREKTUR],
  ['admin', 'Admin Demo', ROLES.ADMIN],
  ['manager.finance', 'Manager Finance Demo', ROLES.MANAGER_FINANCE],
  ['staff.finance', 'Staff Finance Demo', ROLES.STAFF_FINANCE],
  ['pihak.lain', 'Pihak Lain Demo', ROLES.PIHAK_LAIN]
];

export function createSeedCompany(now = new Date().toISOString()) {
  return {
    id: SEED_COMPANY_ID,
    companyId: SEED_COMPANY_ID,
    schemaVersion: 1,
    nama: 'Perusahaan Simulasi',
    npwp: '',
    bentukUsaha: '',
    jenisUsaha: '',
    pkp: false,
    tahunBuku: new Date().getFullYear(),
    periodePembukuan: 12,
    metodePembukuan: 'accrual',
    persediaan: { enabled: false, metode: 'periodic', penilaian: 'weighted_average' },
    pengaturanPajak: { tarif: [] },
    createdAt: now,
    updatedAt: now
  };
}

export async function createSeedData({ cryptoProvider = globalThis.crypto, now = new Date().toISOString() } = {}) {
  const users = await Promise.all(DEMO_ACCOUNTS.map(async ([username, displayName, role]) => {
    const passwordSalt = `prototype-${username}-v1`;
    return {
      id: `user-${username}`,
      username,
      displayName,
      role,
      companyIds: [SEED_COMPANY_ID],
      active: true,
      passwordSalt,
      passwordHash: await derivePasswordHash(DEMO_PASSWORD, passwordSalt, cryptoProvider),
      createdAt: now
    };
  }));
  return { users, companies: [createSeedCompany(now)] };
}

export async function initializeSeedData(store, options = {}) {
  const [users, companies] = await Promise.all([
    store.list('users'),
    store.list('companies')
  ]);
  const seeds = await createSeedData(options);
  const existingUsernames = new Set(users.map(user => user.username));
  const missingUsers = seeds.users.filter(user => !existingUsernames.has(user.username));
  const missingCompanies = companies.length ? [] : seeds.companies;
  if (missingCompanies.length) {
    for (const user of missingUsers) user.companyIds = [...new Set([...user.companyIds, ...missingCompanies.map(company => company.id)])];
  }
  await store.seedIfMissing({ users: missingUsers, companies: missingCompanies });
  return { usersAdded: missingUsers.length, companiesAdded: missingCompanies.length };
}
