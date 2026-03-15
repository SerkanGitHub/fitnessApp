import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema/index.js';

export type Database = PostgresJsDatabase<typeof schema>;

/**
 * Create a Drizzle database instance from a connection URL.
 * Returns both the typed Drizzle client and the underlying postgres.js SQL client
 * (needed for raw queries, e.g. advisory locks in S04).
 */
export function createDb(url: string) {
	const sql = postgres(url);
	const db = drizzle(sql, { schema });
	return { db, sql };
}

// Singleton guard for Vite HMR — prevents connection pool leaks during dev reloads.
const globalForDb = globalThis as unknown as {
	__db?: Database;
	__sql?: postgres.Sql;
};

/**
 * Get the singleton database instance.
 * Reads DATABASE_URL from environment. Safe to call repeatedly —
 * returns the same instance across Vite HMR reloads.
 */
export function getDb(): Database {
	if (globalForDb.__db) {
		return globalForDb.__db;
	}

	const url = process.env.DATABASE_URL;
	if (!url) {
		throw new Error(
			'DATABASE_URL is not set. Expected format: postgresql://user:pass@host:port/dbname'
		);
	}

	const { db, sql } = createDb(url);
	globalForDb.__db = db;
	globalForDb.__sql = sql;

	return db;
}

/**
 * Get the raw postgres.js SQL client (singleton).
 * Useful for raw queries, advisory locks, and LISTEN/NOTIFY.
 */
export function getSql(): postgres.Sql {
	if (globalForDb.__sql) {
		return globalForDb.__sql;
	}

	// Calling getDb() initializes both singletons
	getDb();

	return globalForDb.__sql!;
}
