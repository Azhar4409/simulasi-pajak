export const LEGACY_STORAGE_KEY = 'pembukuan-pajak-sim-v1';

const LEGACY_SECTORS = new Set(['dagang', 'manufaktur', 'jasa']);
const UI_PREFERENCE_KEYS = ['year', 'per', 'uiMode', 'shut', 'theme', 'activeId'];

function isRecord(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function extractLegacyPreferences(snapshot) {
  if (!isRecord(snapshot)) return {};
  const preferences = {};
  for (const key of UI_PREFERENCE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(snapshot, key)) preferences[key] = snapshot[key];
  }
  return preferences;
}

export function validateLegacySnapshot(raw) {
  let snapshot;
  try {
    snapshot = JSON.parse(raw);
  } catch (error) {
    return { ok: false, errors: ['Snapshot localStorage bukan JSON yang valid.'], duplicates: [] };
  }
  if (!isRecord(snapshot) || !Array.isArray(snapshot.companies)) {
    return { ok: false, errors: ['Snapshot harus memiliki array companies.'], duplicates: [] };
  }

  const errors = [];
  const duplicates = [];
  const seenCompanies = new Set();
  for (const company of snapshot.companies) {
    if (!isRecord(company) || typeof company.id !== 'string' || !company.id.trim()) {
      errors.push('Setiap perusahaan harus memiliki ID string.');
      continue;
    }
    if (seenCompanies.has(company.id)) {
      errors.push(`ID perusahaan duplikat di sumber: ${company.id}.`);
      duplicates.push(company.id);
      continue;
    }
    seenCompanies.add(company.id);
    if (company.companyId !== undefined && company.companyId !== company.id) {
      errors.push(`Company ownership tidak cocok untuk ${company.id}.`);
    }
    if (typeof company.nama !== 'string' || !company.nama.trim()) {
      errors.push(`Nama perusahaan kosong untuk ${company.id}.`);
    }
    if (!LEGACY_SECTORS.has(company.sektor)) {
      errors.push(`Sektor tidak dikenal pada perusahaan ${company.id}.`);
    }
    for (const key of ['trx', 'barang', 'lawan']) {
      if (!Array.isArray(company[key])) errors.push(`Field ${key} perusahaan ${company.id} harus berupa array.`);
    }
    if (!isRecord(company.saldoAwal)) errors.push(`Saldo awal perusahaan ${company.id} harus berupa object.`);
    if (Array.isArray(company.trx)) {
      const seenTransactions = new Set();
      for (const transaction of company.trx) {
        if (!isRecord(transaction)) {
          errors.push(`Transaksi perusahaan ${company.id} harus berupa object.`);
          continue;
        }
        if (transaction.companyId !== undefined && transaction.companyId !== company.id) {
          errors.push(`Transaksi ${transaction.id || '(tanpa ID)'} berada di luar company scope ${company.id}.`);
        }
        if (transaction.id) {
          if (seenTransactions.has(transaction.id)) {
            errors.push(`ID transaksi duplikat di perusahaan ${company.id}: ${transaction.id}.`);
            duplicates.push(`${company.id}/${transaction.id}`);
          }
          seenTransactions.add(transaction.id);
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    duplicates,
    companies: errors.length ? [] : snapshot.companies,
    preferences: extractLegacyPreferences(snapshot)
  };
}
