/* Penyimpanan PostgreSQL dengan bentuk yang sama seperti LocalDataStore, dipakai core di dalam satu transaksi database. */
import { DATABASE_VERSION, STORES } from '../src/core/database.mjs';
import { WEB_BOOK_TYPE, webBookId } from '../src/core/web-book.mjs';

const unsupported = () => { throw new Error('Operasi ini tidak tersedia di server.'); };
const entity = row => ({
  id: webBookId(row.company_id), companyId: row.company_id, entityType: WEB_BOOK_TYPE, schemaVersion: 1, rev: row.rev, book: row.book,
  taxHistory: row.tax_history, updatedAt: row.updated_at.toISOString(), updatedBy: row.updated_by
});

export class PgStore {
  constructor(db, userId) {
    this.db = db;
    this.userId = userId;
  }

  async rows(sql, values) { return (await this.db.query(sql, values)).rows; }

  async user(id) {
    const [row] = await this.rows(`SELECT u.id, u.username, u.display_name, u.role, u.active,
        ARRAY(SELECT a.company_id FROM akpajak.company_access a JOIN akpajak.companies c ON c.id = a.company_id
              WHERE a.user_id = u.id AND c.deleted_at IS NULL ORDER BY a.company_id) AS company_ids
      FROM akpajak.users u WHERE u.id = $1`, [id]);
    return row && { id: row.id, username: row.username, displayName: row.display_name, role: row.role, active: row.active, companyIds: row.company_ids };
  }

  async get(store, key) {
    if (store === STORES.users) return this.user(key);
    if (store === STORES.companies) {
      /* yang sudah dihapus tetap terhitung ada, jadi ID-nya tidak bisa dipakai ulang */
      const [row] = await this.rows('SELECT data FROM akpajak.companies WHERE id = $1', [key]);
      return row && row.data;
    }
    if (store === STORES.entities && String(key).startsWith(`${WEB_BOOK_TYPE}:`)) {
      const [row] = await this.rows('SELECT * FROM akpajak.books WHERE company_id = $1', [key.slice(WEB_BOOK_TYPE.length + 1)]);
      return row && entity(row);
    }
    return unsupported();
  }

  /* daftar selalu dibatasi ke perusahaan milik akun yang sedang masuk */
  async list(store) {
    const mine = `JOIN akpajak.company_access a ON a.company_id = c.id AND a.user_id = $1 WHERE c.deleted_at IS NULL ORDER BY c.id`;
    if (store === STORES.companies) return (await this.rows(`SELECT c.data FROM akpajak.companies c ${mine}`, [this.userId])).map(row => row.data);
    if (store === STORES.entities) return (await this.rows(`SELECT b.* FROM akpajak.books b JOIN akpajak.companies c ON c.id = b.company_id ${mine}`, [this.userId])).map(entity);
    return unsupported();
  }

  async put(store, value) {
    if (store !== STORES.entities || value.entityType !== WEB_BOOK_TYPE) return unsupported();
    await this.rows(`INSERT INTO akpajak.books (company_id, rev, book, tax_history, updated_by) VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (company_id) DO UPDATE SET rev = excluded.rev, book = excluded.book, tax_history = excluded.tax_history,
        updated_by = excluded.updated_by, updated_at = now()`,
    [value.companyId, value.rev, JSON.stringify(value.book), JSON.stringify(value.taxHistory || []), this.userId]);
  }

  async delete() { return unsupported(); }

  /* hak akses tidak ikut ditulis di sini, supaya akses yang baru dicabut tidak hidup lagi */
  async putCompanyAndGrant(company) {
    await this.rows('UPDATE akpajak.companies SET data = $2 WHERE id = $1 AND deleted_at IS NULL', [company.id, JSON.stringify(company)]);
  }

  async addCompanyAndGrant(company) {
    await this.rows('INSERT INTO akpajak.companies (id, data) VALUES ($1, $2)', [company.id, JSON.stringify(company)]);
    await this.rows('INSERT INTO akpajak.company_access (company_id, user_id) VALUES ($1, $2)', [company.id, this.userId]);
  }

  /* baris, buku, dan aksesnya disimpan; perusahaannya hanya tidak tampil lagi */
  async deleteCompanyAndRevoke(companyId) {
    await this.rows('UPDATE akpajak.companies SET deleted_at = now(), deleted_by = $2 WHERE id = $1', [companyId, this.userId]);
  }

  async exportBackup(companyIds) {
    const allowed = new Set(companyIds);
    return {
      format: 'accounting-core-backup', schemaVersion: DATABASE_VERSION, exportedAt: new Date().toISOString(),
      companies: (await this.list(STORES.companies)).filter(company => allowed.has(company.id)),
      entities: (await this.list(STORES.entities)).filter(row => allowed.has(row.companyId))
    };
  }

  async importBackup({ companies, entities }) {
    for (const company of companies) {
      await this.rows(`INSERT INTO akpajak.book_copies (company_id, rev, company, book, tax_history, reason, created_by)
        SELECT b.company_id, b.rev, c.data, b.book, b.tax_history, 'pemulihan cadangan', $2
        FROM akpajak.books b JOIN akpajak.companies c ON c.id = b.company_id WHERE b.company_id = $1`, [company.id, this.userId]);
      await this.putCompanyAndGrant(company);
    }
    for (const row of entities) await this.put(STORES.entities, row);
  }
}
