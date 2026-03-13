// @repo/db — barrel export

export * from './schema/index';
export { createDb, getDb, getSql, type Database } from './client';
export { tenantDb, type TenantDb } from './tenant';
