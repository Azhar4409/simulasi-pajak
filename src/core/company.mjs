import { AuthenticationError } from './auth.mjs';

export const BUSINESS_FORMS = Object.freeze([
  'PT', 'CV', 'Firma', 'UD', 'Perorangan', 'Koperasi', 'Yayasan',
  'PT Perorangan', 'OP', 'BUMDes', 'BUMDesma', 'Lainnya'
]);
export const ACCOUNTING_METHODS = Object.freeze(['accrual', 'cash']);
export const INVENTORY_METHODS = Object.freeze(['periodic', 'perpetual']);
export const INVENTORY_VALUATIONS = Object.freeze(['fifo', 'weighted_average']);

export function validateCompany(company) {
  const errors = [];
  if (!company || typeof company !== 'object' || Array.isArray(company)) {
    return { ok: false, errors: ['Profil perusahaan harus berupa object.'] };
  }
  if (typeof company.id !== 'string' || !company.id.trim()) errors.push('ID perusahaan wajib diisi.');
  if (company.companyId !== company.id) errors.push('Company ID harus sama dengan ID perusahaan.');
  if (typeof company.nama !== 'string' || !company.nama.trim()) errors.push('Nama perusahaan wajib diisi.');
  const rawNpwp = String(company.npwp || '').trim();
  const npwp = rawNpwp.replace(/[.\-\s]/g, '');
  if (rawNpwp && !/^\d{15,16}$/.test(npwp)) errors.push('NPWP harus terdiri dari 15 atau 16 digit.');
  if (company.bentukUsaha && !BUSINESS_FORMS.includes(company.bentukUsaha)) errors.push('Bentuk usaha tidak dikenal.');
  if (!Number.isInteger(company.tahunBuku) || company.tahunBuku < 1900 || company.tahunBuku > 9999) {
    errors.push('Tahun buku harus berupa tahun yang valid.');
  }
  if (!Number.isInteger(company.periodePembukuan) || company.periodePembukuan < 1 || company.periodePembukuan > 12) {
    errors.push('Periode pembukuan harus antara 1 dan 12 bulan.');
  }
  if (!ACCOUNTING_METHODS.includes(company.metodePembukuan)) errors.push('Metode pembukuan harus accrual atau cash.');
  if (typeof company.pkp !== 'boolean') errors.push('Status PKP harus berupa boolean.');
  if (!company.persediaan || typeof company.persediaan !== 'object' || Array.isArray(company.persediaan) ||
      typeof company.persediaan.enabled !== 'boolean' ||
      !INVENTORY_METHODS.includes(company.persediaan.metode) ||
      !INVENTORY_VALUATIONS.includes(company.persediaan.penilaian)) {
    errors.push('Pengaturan persediaan tidak valid.');
  }
  if (!company.pengaturanPajak || typeof company.pengaturanPajak !== 'object' ||
      Array.isArray(company.pengaturanPajak)) {
    errors.push('Pengaturan pajak harus berupa object.');
  }
  return { ok: errors.length === 0, errors };
}

function makeCompany(input, id, now) {
  return {
    id,
    companyId: id,
    schemaVersion: 1,
    nama: String(input.nama || '').trim(),
    npwp: String(input.npwp || '').trim(),
    bentukUsaha: input.bentukUsaha || '',
    jenisUsaha: String(input.jenisUsaha || '').trim(),
    pkp: input.pkp,
    tahunBuku: input.tahunBuku,
    periodePembukuan: input.periodePembukuan === undefined ? 12 : input.periodePembukuan,
    metodePembukuan: input.metodePembukuan || 'accrual',
    persediaan: {
      enabled: input.persediaan ? input.persediaan.enabled : false,
      metode: input.persediaan ? input.persediaan.metode : 'periodic',
      penilaian: input.persediaan ? input.persediaan.penilaian : 'weighted_average'
    },
    pengaturanPajak: input.pengaturanPajak || {},
    createdAt: input.createdAt || now,
    updatedAt: now
  };
}

export class CompanyService {
  constructor({ store, auth, idFactory = () => globalThis.crypto.randomUUID(), clock = () => new Date().toISOString() }) {
    if (!store || !auth) throw new TypeError('Store dan layanan autentikasi wajib disediakan.');
    this.store = store;
    this.auth = auth;
    this.idFactory = idFactory;
    this.clock = clock;
  }

  async list() {
    const user = await this.auth.assertPermission('company:read');
    const companyIds = new Set(user.companyIds);
    return (await this.store.list('companies')).filter(company => companyIds.has(company.id));
  }

  async get(companyId) {
    await this.auth.assertCompanyAccess(companyId);
    const company = await this.store.get('companies', companyId);
    if (!company || company.companyId !== companyId) {
      throw new AuthenticationError('COMPANY_NOT_FOUND', 'Perusahaan tidak ditemukan dalam cakupan akun ini.');
    }
    return company;
  }

  async create(input) {
    const user = await this.auth.assertPermission('company:create');
    const id = typeof input.id === 'string' && input.id.trim() ? input.id : this.idFactory();
    if (await this.store.get('companies', id)) throw new TypeError('ID perusahaan sudah digunakan.');
    const company = makeCompany(input, id, this.clock());
    const validation = validateCompany(company);
    if (!validation.ok) throw new TypeError(`Profil perusahaan tidak valid: ${validation.errors.join(' ')}`);
    const updatedUser = { ...user, companyIds: [...new Set([...user.companyIds, id])] };
    await this.store.addCompanyAndGrant(company, updatedUser);
    return company;
  }

  async update(companyId, changes) {
    const user = await this.auth.assertCompanyAccess(companyId, 'company:update');
    const current = await this.store.get('companies', companyId);
    if (!current || current.companyId !== companyId) {
      throw new AuthenticationError('COMPANY_NOT_FOUND', 'Perusahaan tidak ditemukan dalam cakupan akun ini.');
    }
    const updated = {
      ...current,
      ...changes,
      id: current.id,
      companyId: current.companyId,
      createdAt: current.createdAt,
      updatedAt: this.clock()
    };
    const validation = validateCompany(updated);
    if (!validation.ok) throw new TypeError(`Profil perusahaan tidak valid: ${validation.errors.join(' ')}`);
    await this.store.putCompanyAndGrant(updated, user);
    return updated;
  }

  async delete(companyId) {
    const user = await this.auth.assertCompanyAccess(companyId, 'company:delete');
    if (user.companyIds.length <= 1) throw new TypeError('Perusahaan terakhir pada akun ini tidak dapat dihapus.');
    const existing = await this.store.get('companies', companyId);
    if (!existing) throw new AuthenticationError('COMPANY_NOT_FOUND', 'Perusahaan tidak ditemukan dalam cakupan akun ini.');
    await this.store.deleteCompanyAndRevoke(companyId);
  }
}
