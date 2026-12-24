import { LocalAuthService } from './auth.mjs';
import { buildCore } from './core-api.mjs';
import { openLocalDatabase } from './database.mjs';
import { createSeedData, initializeSeedData } from './seed.mjs';

export { buildCore, normalizeCompanyDocument } from './core-api.mjs';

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
  return buildCore({ store, auth, clock, resetData: () => createSeedData({ cryptoProvider }) });
}
