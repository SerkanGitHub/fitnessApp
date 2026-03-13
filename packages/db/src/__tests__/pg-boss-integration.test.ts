/**
 * Integration tests for pg-boss job lifecycle.
 *
 * Covers: pg-boss start/stop, job scheduling with sendAfter,
 * job handler execution, and job cancellation.
 *
 * These tests run against a real PostgreSQL instance and verify
 * that the pg-boss infrastructure works end-to-end.
 *
 * Note: pg-boss v12 API changes from earlier versions:
 *   - fetch() returns an array of jobs, not a single job
 *   - cancel(queueName, jobId) takes queue name as first arg
 *   - createQueue() must be called before send()
 */
import { describe, test, expect, afterAll, afterEach } from 'vitest';
import { PgBoss } from 'pg-boss';

const DATABASE_URL =
	process.env.DATABASE_URL ?? 'postgresql://cuttime:cuttime@localhost:5432/cuttime';

let boss: PgBoss | null = null;

function createBoss(): PgBoss {
	return new PgBoss({
		connectionString: DATABASE_URL,
		max: 2,
		schema: 'pgboss_test'
	});
}

afterEach(async () => {
	if (boss) {
		try {
			await boss.stop({ graceful: true });
		} catch {
			// Ignore stop errors in cleanup
		}
		boss = null;
	}
});

afterAll(async () => {
	// Clean up the test schema
	const cleanup = createBoss();
	await cleanup.start();
	await cleanup.stop({ graceful: true });
});

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

describe('pg-boss lifecycle', () => {
	test('starts and stops without error', async () => {
		boss = createBoss();
		await boss.start();
		expect(boss).toBeDefined();

		await boss.stop({ graceful: true });
		boss = null;
	});

	test('start is idempotent', async () => {
		boss = createBoss();
		await boss.start();
		// Second start should not throw
		await boss.start();

		await boss.stop({ graceful: true });
		boss = null;
	});
});

// ---------------------------------------------------------------------------
// Job scheduling
// ---------------------------------------------------------------------------

describe('pg-boss job scheduling', () => {
	test('schedules a job and retrieves it', async () => {
		boss = createBoss();
		await boss.start();

		const queueName = 'test-schedule-' + Date.now();
		await boss.createQueue(queueName);
		const jobId = await boss.send(queueName, { appointmentId: 'appt-123' });
		expect(jobId).toEqual(expect.any(String));

		// v12: fetch() returns an array
		const jobs = await boss.fetch(queueName);
		expect(jobs).toHaveLength(1);
		expect(jobs[0].data).toEqual({ appointmentId: 'appt-123' });
		expect(jobs[0].id).toBe(jobId);
	});

	test('schedules a job with sendAfter (future date)', async () => {
		boss = createBoss();
		await boss.start();

		const queueName = 'test-send-after-' + Date.now();
		await boss.createQueue(queueName);
		const futureDate = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

		const jobId = await boss.send(queueName, { type: 'reminder_24h' }, {
			sendAfter: futureDate.toISOString()
		});

		// sendAfter creates a valid job with a future execution time
		expect(jobId).toEqual(expect.any(String));
	});

	test('queue creation is required before sending jobs', async () => {
		boss = createBoss();
		await boss.start();

		const queueName = 'nonexistent-queue-' + Date.now();

		await expect(
			boss.send(queueName, { data: 'test' })
		).rejects.toThrow(/does not exist/);
	});
});

// ---------------------------------------------------------------------------
// Job cancellation
// ---------------------------------------------------------------------------

describe('pg-boss job cancellation', () => {
	test('cancels a scheduled job by queue name and id', async () => {
		boss = createBoss();
		await boss.start();

		const queueName = 'test-cancel-' + Date.now();
		await boss.createQueue(queueName);

		const jobId = await boss.send(
			queueName,
			{ appointmentId: 'appt-456' }
		);

		expect(jobId).toEqual(expect.any(String));

		// v12: cancel(queueName, jobId)
		const result = await boss.cancel(queueName, jobId!);
		expect(result.affected).toBe(1);

		// Job should not be fetchable after cancellation
		const jobs = await boss.fetch(queueName);
		expect(jobs).toHaveLength(0);
	});
});

// ---------------------------------------------------------------------------
// Job handler execution
// ---------------------------------------------------------------------------

describe('pg-boss job handler', () => {
	test('handler receives job data and completes', async () => {
		boss = createBoss();
		await boss.start();

		const queueName = 'test-handler-' + Date.now();
		await boss.createQueue(queueName);

		// Schedule a job
		await boss.send(queueName, {
			appointmentId: 'appt-789',
			type: 'reminder_1h'
		});

		// Fetch and process the job manually (simulating handler)
		const jobs = await boss.fetch(queueName);
		expect(jobs).toHaveLength(1);
		expect(jobs[0].data).toEqual({
			appointmentId: 'appt-789',
			type: 'reminder_1h'
		});

		// Complete the job
		await boss.complete(queueName, jobs[0].id);

		// Job should no longer be fetchable
		const nextJobs = await boss.fetch(queueName);
		expect(nextJobs).toHaveLength(0);
	});
});
