// @repo/db — barrel export

export * from './schema/index.js';
export { createDb, getDb, getSql, type Database } from './client.js';
export { tenantDb, type TenantDb } from './tenant.js';
