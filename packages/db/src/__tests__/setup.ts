/**
 * Shared test setup for @repo/db integration tests.
 *
 * Connects to PostgreSQL using DATABASE_URL (or falls back to local dev default).
 * Provides `cleanDb()` to truncate all tables in correct FK order.
 * Connection is shared across all test files and closed via globalSetup/teardown.
 */
import { sql as drizzleSql } from 'drizzle-orm';
import { createDb, type Database } from '../client';

const DATABASE_URL =
	process.env.DATABASE_URL ?? 'postgresql://cuttime:cuttime@localhost:5432/cuttime';

const { db, sql } = createDb(DATABASE_URL);

/**
 * Truncate all tables in correct FK dependency order.
 * appointments → staff_capabilities → staff_shifts → studio_hours → holidays → services → staff → tenants
 */
async function cleanDb(): Promise<void> {
	await db.execute(
		drizzleSql`TRUNCATE 
			deposits,
			notifications,
			chat_messages,
			chat_sessions,
			appointments,
			staff_capabilities,
			staff_shifts,
			studio_hours,
			holidays,
			customers,
			services,
			staff,
			tenants
		CASCADE`
	);
}

/**
 * Close the database connection pool.
 */
async function closeDb(): Promise<void> {
	await sql.end();
}

export { db, sql, cleanDb, closeDb };
export type { Database };
