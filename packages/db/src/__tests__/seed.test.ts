import { describe, test, expect, beforeAll } from 'vitest';
import { sql as drizzleSql } from 'drizzle-orm';
import { db, cleanDb } from './setup';
import { seed, type SeedSummary } from '../seed';

let seedResult: SeedSummary;

beforeAll(async () => {
	// Clean first, then run seed.
	// seed() creates its own connection and closes it, so our test connection stays open.
	await cleanDb();
	seedResult = await seed();
});

describe('seed', () => {
	test('seed returns a valid summary', () => {
		expect(seedResult.tenantId).toBeTruthy();
		expect(seedResult.tenantSlug).toBe('salon-bella');
		expect(seedResult.services).toBeGreaterThanOrEqual(3);
		expect(seedResult.staff).toBeGreaterThanOrEqual(3);
		expect(seedResult.capabilities).toBeGreaterThanOrEqual(1);
		expect(seedResult.studioHours).toBe(7);
		expect(seedResult.appointments).toBeGreaterThanOrEqual(2);
	});

	describe('record counts', () => {
		async function countTable(tableName: string): Promise<number> {
			const result = await db.execute(
				drizzleSql.raw(`SELECT count(*)::int as count FROM ${tableName}`)
			);
			return (result[0] as any).count;
		}

		test('1 tenant exists', async () => {
			expect(await countTable('tenants')).toBe(1);
		});

		test('3+ services exist', async () => {
			expect(await countTable('services')).toBeGreaterThanOrEqual(3);
		});

		test('3+ staff exist', async () => {
			expect(await countTable('staff')).toBeGreaterThanOrEqual(3);
		});

		test('staff capabilities exist', async () => {
			expect(await countTable('staff_capabilities')).toBeGreaterThanOrEqual(1);
		});

		test('7 studio_hours rows exist', async () => {
			expect(await countTable('studio_hours')).toBe(7);
		});

		test('2+ appointments exist', async () => {
			expect(await countTable('appointments')).toBeGreaterThanOrEqual(2);
		});
	});

	describe('FK integrity', () => {
		test('every services.tenant_id references an existing tenant', async () => {
			const orphaned = await db.execute(
				drizzleSql`SELECT s.id FROM services s 
					LEFT JOIN tenants t ON s.tenant_id = t.id 
					WHERE t.id IS NULL`
			);
			expect(orphaned).toHaveLength(0);
		});

		test('every staff_capabilities.staff_id references an existing staff', async () => {
			const orphaned = await db.execute(
				drizzleSql`SELECT sc.id FROM staff_capabilities sc 
					LEFT JOIN staff st ON sc.staff_id = st.id 
					WHERE st.id IS NULL`
			);
			expect(orphaned).toHaveLength(0);
		});

		test('every staff_capabilities.service_id references an existing service', async () => {
			const orphaned = await db.execute(
				drizzleSql`SELECT sc.id FROM staff_capabilities sc 
					LEFT JOIN services sv ON sc.service_id = sv.id 
					WHERE sv.id IS NULL`
			);
			expect(orphaned).toHaveLength(0);
		});

		test('every appointment.staff_id references an existing staff', async () => {
			const orphaned = await db.execute(
				drizzleSql`SELECT a.id FROM appointments a 
					LEFT JOIN staff st ON a.staff_id = st.id 
					WHERE st.id IS NULL`
			);
			expect(orphaned).toHaveLength(0);
		});

		test('every appointment.service_id references an existing service', async () => {
			const orphaned = await db.execute(
				drizzleSql`SELECT a.id FROM appointments a 
					LEFT JOIN services sv ON a.service_id = sv.id 
					WHERE sv.id IS NULL`
			);
			expect(orphaned).toHaveLength(0);
		});

		test('every appointment.tenant_id references an existing tenant', async () => {
			const orphaned = await db.execute(
				drizzleSql`SELECT a.id FROM appointments a 
					LEFT JOIN tenants t ON a.tenant_id = t.id 
					WHERE t.id IS NULL`
			);
			expect(orphaned).toHaveLength(0);
		});
	});
});
