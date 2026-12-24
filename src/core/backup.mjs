import { DATABASE_VERSION } from './database.mjs';
import { validateCompany } from './company.mjs';

export function validateBackup(input) {
  let backup = input;
  if (typeof input === 'string') {
    try {
      backup = JSON.parse(input);
    } catch (error) {
      return { ok: false, errors: ['JSON backup tidak dapat dibaca.'] };
    }
  }
  const errors = [];
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
    return { ok: false, errors: ['Backup harus berupa object JSON.'] };
  }
  if (backup.format !== 'accounting-core-backup') errors.push('Format backup tidak dikenal.');
  if (!Number.isInteger(backup.schemaVersion) || backup.schemaVersion < 1 || backup.schemaVersion > DATABASE_VERSION) {
    errors.push('Versi schema backup tidak didukung.');
  }
  if (!Array.isArray(backup.companies) || !Array.isArray(backup.entities)) {
    errors.push('Backup harus memiliki daftar companies dan entities.');
  }
  if (errors.length) return { ok: false, errors };

  const companyIds = new Set();
  for (const company of backup.companies) {
    const result = validateCompany(company);
    if (!result.ok) errors.push(...result.errors.map(message => `Perusahaan: ${message}`));
    if (companyIds.has(company.id)) errors.push(`ID perusahaan duplikat: ${company.id}.`);
    companyIds.add(company.id);
  }
  const entityIds = new Set();
  for (const entity of backup.entities) {
    if (!entity || typeof entity !== 'object' || Array.isArray(entity) ||
        typeof entity.id !== 'string' || !entity.id.trim() ||
        typeof entity.companyId !== 'string' || !entity.companyId.trim() ||
        typeof entity.entityType !== 'string' || !entity.entityType.trim()) {
      errors.push('Setiap entity harus memiliki ID, companyId, dan entityType.');
      continue;
    }
    if (entityIds.has(entity.id)) errors.push(`ID entity duplikat: ${entity.id}.`);
    if (!companyIds.has(entity.companyId)) errors.push(`Entity ${entity.id} merujuk perusahaan yang tidak ada.`);
    entityIds.add(entity.id);
  }
  return errors.length
    ? { ok: false, errors }
    : { ok: true, errors: [], value: { ...backup, companies: backup.companies, entities: backup.entities } };
}
