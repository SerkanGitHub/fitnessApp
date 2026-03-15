/**
 * pg-boss singleton lifecycle.
 *
 * Provides a PostgreSQL-backed job queue for scheduled reminders.
 * Uses a separate connection pool (`max: 5`) under the `pgboss` schema
 * to avoid contention with the main Drizzle pool.
 *
 * Signals:
 *   [pg-boss] Started
 *   [pg-boss] Stopped
 *   [pg-boss] Error: <message>
 */
import { PgBoss } from 'pg-boss';
import { registerHandlers } from './handlers';

let boss: PgBoss | null = null;

/**
 * Get or create the pg-boss instance. Does NOT start it — call `startBoss()` for that.
 */
export function getBoss(): PgBoss {
	if (boss) return boss;

	const connectionString = process.env.DATABASE_URL;
	if (!connectionString) {
		throw new Error(
			'[pg-boss] DATABASE_URL is not set. Expected format: postgresql://user:pass@host:port/dbname'
		);
	}

	boss = new PgBoss({
		connectionString,
		max: 5,
		schema: 'pgboss'
	});

	boss.on('error', (err) => {
		console.error('[pg-boss] Error:', err.message);
	});

	return boss;
}

/**
 * Start the pg-boss instance. Safe to call multiple times — only starts once.
 */
export async function startBoss(): Promise<void> {
	const instance = getBoss();

	// pg-boss tracks its own started state internally;
	// calling start() on an already-started instance is a no-op.
	await instance.start();
	console.log('[pg-boss] Started');

	// Register job handlers after start
	await registerHandlers(instance);
}

/**
 * Stop the pg-boss instance gracefully.
 */
export async function stopBoss(): Promise<void> {
	if (!boss) return;

	await boss.stop({ graceful: true });
	console.log('[pg-boss] Stopped');
	boss = null;
}
