export const ROLES = Object.freeze({
  DIREKTUR: 'DIREKTUR',
  ADMIN: 'ADMIN',
  MANAGER_FINANCE: 'MANAGER_FINANCE',
  STAFF_FINANCE: 'STAFF_FINANCE',
  PIHAK_LAIN: 'PIHAK_LAIN'
});

/* izin baca yang dipisah: employee = nama, NIK, dan rincian gaji pegawai; identity = NPWP/NIK dan alamat lawan transaksi;
   document = foto nota dan lampiran. Penyamarannya dikerjakan server (server/samaran.mjs). */
const permissionSets = {
  [ROLES.DIREKTUR]: [
    'employee:read', 'identity:read', 'document:read',
    'company:read', 'company:create', 'company:update', 'company:delete',
    'company:write', 'users:manage', 'coa:read', 'coa:manage', 'master:read',
    'master:manage', 'opening-balance:read', 'opening-balance:prepare',
    'opening-balance:update', 'opening-balance:approve', 'opening-balance:lock',
    'opening-balance:reopen', 'transaction:read', 'transaction:create',
    'transaction:update', 'transaction:delete', 'transaction:submit',
    'transaction:approve', 'transaction:reject', 'transaction:post',
    'transaction:reverse', 'period:lock', 'period:unlock', 'year:close',
    'year:reopen', 'tax:read', 'tax:update', 'report:read', 'report:submit', 'audit:read',
    'data:backup', 'data:restore', 'data:reset', 'data:migrate',
    'opening-balance:submit', 'bank:manage', 'inventory:manage',
    'fixed-asset:manage', 'inventory:approve', 'transaction-type:manage', 'input-method:manage'
  ],
  [ROLES.ADMIN]: [
    'employee:read', 'identity:read', 'document:read',
    'company:read', 'company:create', 'company:update', 'company:delete',
    'company:write', 'users:manage', 'coa:read', 'coa:manage', 'master:read',
    'master:manage', 'opening-balance:read', 'opening-balance:prepare',
    'opening-balance:update', 'transaction:read', 'transaction:create',
    'transaction:update', 'transaction:delete', 'transaction:submit',
    'tax:read', 'tax:update', 'report:read', 'report:submit', 'audit:read', 'data:backup',
    'data:restore', 'data:migrate', 'opening-balance:submit', 'bank:manage',
    'inventory:manage', 'fixed-asset:manage'
  ],
  [ROLES.MANAGER_FINANCE]: [
    'employee:read', 'identity:read', 'document:read',
    'company:read', 'company:update', 'company:write', 'coa:read', 'coa:manage',
    'master:read', 'master:manage', 'opening-balance:read',
    'opening-balance:prepare', 'opening-balance:update', 'transaction:read',
    'transaction:create', 'transaction:update', 'transaction:delete',
    'transaction:submit', 'transaction:approve', 'transaction:reject',
    'transaction:post', 'transaction:reverse', 'period:lock', 'period:unlock',
    'year:close', 'year:reopen', 'tax:read', 'tax:update', 'report:read', 'report:submit',
    'audit:read', 'data:backup', 'data:migrate', 'opening-balance:submit',
    'bank:manage', 'inventory:manage', 'fixed-asset:manage', 'inventory:approve'
  ],
  [ROLES.STAFF_FINANCE]: [
    'identity:read', 'document:read',
    'company:read', 'company:write', 'coa:read', 'master:read',
    'opening-balance:read', 'opening-balance:prepare', 'opening-balance:update',
    'transaction:read', 'transaction:create', 'transaction:update',
    'transaction:delete',     'transaction:submit', 'tax:read', 'report:read', 'report:submit', 'data:migrate',
    'opening-balance:submit', 'bank:manage', 'inventory:manage',
    'fixed-asset:manage'
  ],
  [ROLES.PIHAK_LAIN]: [
    'company:read', 'company:write', 'transaction:read', 'transaction:create',
    'transaction:update', 'transaction:submit', 'tax:read', 'report:read',
    'data:migrate'
  ]
};

export function permissionsForRole(role) {
  return [...(permissionSets[role] || [])];
}

export function roleHasPermission(role, permission) {
  return (permissionSets[role] || []).includes(permission);
}
