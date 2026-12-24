# BUGFIX-02 IndexedDB Connection Lifecycle Report

## 1. Executive Summary
Status akhir: **PASS**

Lifecycle IndexedDB dipusatkan pada satu connection manager per IndexedDB instance dan database name. Koneksi berstatus closing ditolak untuk transaksi baru, transaksi aktif dilindungi dari penutupan dini, dan koneksi dibuka ulang setelah ditutup atau menerima `versionchange`.

Regression:
- Sebelum BUGFIX-02: 94/94 PASS setelah BUGFIX-01.
- Baseline yang diberikan proyek: 91/91 PASS.
- Sesudah BUGFIX-02: 96/96 PASS.

## 2. Root Cause yang Terbukti
Root cause terletak pada lifecycle connection, bukan pada formula pembelian atau penjualan.

Evidence kode sebelum perbaikan:
- `openLocalDatabase()` tidak menyimpan satu koneksi singleton.
- Pemanggilan `openLocalDatabase()` berdekatan dapat menghasilkan instance database terpisah.
- `LocalDataStore.close()` menutup koneksi tanpa penanda lifecycle dan dapat diikuti pemanggilan operasi lain.
- Tidak ada handler `onversionchange` atau `onclose` pada IDBDatabase.
- Semua method store memanggil `this.database.transaction()` langsung.
- Tidak ada pemeriksaan bahwa koneksi masih valid sebelum membuat transaksi.
- `createLocalCore()` dan verifikasi/migrasi dapat membuka database secara terpisah.

Urutan kemungkinan error:
1. Suatu caller menutup koneksi atau koneksi menerima `versionchange`.
2. Instance lama tetap digunakan oleh method berikutnya.
3. Save Beli/Jual memanggil persistence melalui LegacyDataAdapter.
4. `flushCompany()` memanggil `store.putCompanyAndGrant()` atau `put()`.
5. `database.transaction()` dipanggil pada instance yang sudah closing/closed.
6. Browser menghasilkan `Failed to execute 'transaction' on 'IDBDatabase': The database connection is closing`.

Penutupan tidak diasumsikan berasal dari satu handler tertentu; sumber staleness telah dibuktikan dari ketiadaan lifecycle ownership dan pemeriksaan koneksi.

## 3. Files and Functions Changed
- `src/core/database.mjs`
  - `openLocalDatabase`
  - `LocalDataStore`
  - `transactionResult`
  - Semua method IndexedDB yang membuat transaksi
- `tests/core.test.js`
  - Concurrent open lifecycle
  - Versionchange/reopen
  - Purchase/sale persistence and reload

## 4. Perbaikan yang Diterapkan
- Added a WeakMap-based connection cache per IndexedDB implementation and database name.
- Concurrent opens for the same database name now return the same pending/resolved connection.
- Added close/versionchange state tracking.
- Added active transaction count.
- `close()` waits for active transactions to complete before closing.
- `versionchange` removes stale cache and closes only when no transaction is active.
- Unexpected `close` removes cache so the next operation reopen safely.
- Every get/list/put/delete/seed/migration/backup/reset method creates transactions through `beginTransaction()`.
- `beginTransaction()` reconnects if the cached instance is closing or closed.
- Closing/closed connection errors receive a controlled reopen attempt once, then an Indonesian error if retry cannot open.
- Existing write serialization in `LegacyDataAdapter.persistCompany()` remains intact, preventing adjacent writes from racing or duplicating.

No database reset, delete, migration, formula, AI, tax rule, RBAC, or localStorage replacement was introduced.

## 5. Beli/Jual Persistence Path
- Beli/Jual UI validates and builds the transaction in the legacy app.
- `LegacyDataAdapter.dispatchAction()` authorizes and executes the action.
- `flushCompany()` creates a company snapshot.
- `persistCompany()` serializes write chains by company ID.
- `core.saveCompanyData()` validates scope and company ID.
- `LocalDataStore.putCompanyAndGrant()` now starts a valid readwrite transaction.
- Data is persisted through IndexedDB and reloadable from the companies store.

## 6. Test Before and After

Before:
- 91/91 baseline PASS.
- 94/94 PASS after BUGFIX-01.

After BUGFIX-02:
- 96/96 PASS.
- Added 2 core lifecycle/persistence tests.
- No old test failed.

## 7. BUGFIX-02 Test Coverage
- Concurrent open shares one connection: PASS.
- Versionchange/reopen: PASS.
- Close/reopen after persistence: PASS.
- Purchase and sale records persist: PASS.
- Reloaded records contain exactly one purchase and one sale: PASS.
- Edited purchase remains one record after reopen: PASS.
- Existing IndexedDB reopen, migration, backup, and RBAC tests remain PASS.

The existing accounting suite also verifies purchase/sale journal and persistence behavior outside the new core lifecycle tests.

## 8. Status
- IndexedDB connection lifecycle: **PASS**
- Purchase persistence: **PASS**
- Sale persistence: **PASS**
- Reload persistence: **PASS**
- Duplicate prevention: **PASS**
- Regression suite: **PASS**

## 9. Residual Risks
- Browser extension blocking IndexedDB or storage quota limits can still prevent persistence; these remain external environment failures.
- A database upgrade blocked by another open tab is still reported as blocked until the other tab closes or upgrades.
- The fake IndexedDB tests validate lifecycle behavior deterministically but do not replace one browser session smoke test with real DevTools.
