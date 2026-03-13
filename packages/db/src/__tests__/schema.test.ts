import { describe, test, expect } from 'vitest';
import { sql as drizzleSql } from 'drizzle-orm';
import { db } from './setup';

describe('schema', () => {
	const EXPECTED_TABLES = [
		'tenants',
		'services',
		'staff',
		'staff_capabilities',
		'appointments',
		'studio_hours',
		'holidays',
		'staff_shifts'
	];

	test('all 8 tables exist', async () => {
		const result = await db.execute(
			drizzleSql`SELECT table_name 
				FROM information_schema.tables 
				WHERE table_schema = 'public' 
				AND table_type = 'BASE TABLE'
				ORDER BY table_name`
		);

		const tableNames = result.map((r) => r.table_name);

		for (const expected of EXPECTED_TABLES) {
			expect(tableNames).toContain(expected);
		}
	});

	describe('column types', () => {
		async function getColumnType(table: string, column: string): Promise<string> {
			const result = await db.execute(
				drizzleSql`SELECT data_type 
					FROM information_schema.columns 
					WHERE table_schema = 'public' 
					AND table_name = ${table} 
					AND column_name = ${column}`
			);
			expect(result.length, `Column ${table}.${column} should exist`).toBe(1);
			return result[0].data_type as string;
		}

		test('appointments.start_time is timestamp with time zone', async () => {
			const type = await getColumnType('appointments', 'start_time');
			expect(type).toBe('timestamp with time zone');
		});

		test('services.price is integer', async () => {
			const type = await getColumnType('services', 'price');
			expect(type).toBe('integer');
		});

		test('studio_hours.open_time is time without time zone', async () => {
			const type = await getColumnType('studio_hours', 'open_time');
			expect(type).toBe('time without time zone');
		});

		test('tenants.id is uuid', async () => {
			const type = await getColumnType('tenants', 'id');
			expect(type).toBe('uuid');
		});
	});

	test('appointment_status enum contains all 6 values', async () => {
		const result = await db.execute(
			drizzleSql`SELECT enumlabel 
				FROM pg_enum 
				JOIN pg_type ON pg_enum.enumtypid = pg_type.oid 
				WHERE pg_type.typname = 'appointment_status'
				ORDER BY enumsortorder`
		);

		const values = result.map((r) => r.enumlabel);
		expect(values).toEqual([
			'scheduled',
			'confirmed',
			'in_progress',
			'completed',
			'cancelled',
			'no_show'
		]);
	});

	describe('indexes', () => {
		async function indexExists(indexName: string): Promise<boolean> {
			const result = await db.execute(
				drizzleSql`SELECT indexname 
					FROM pg_indexes 
					WHERE schemaname = 'public' 
					AND indexname = ${indexName}`
			);
			return result.length > 0;
		}

		test('services_tenant_id_idx exists', async () => {
			expect(await indexExists('services_tenant_id_idx')).toBe(true);
		});

		test('staff_tenant_id_idx exists', async () => {
			expect(await indexExists('staff_tenant_id_idx')).toBe(true);
		});

		test('appointments_tenant_staff_time_idx exists', async () => {
			expect(await indexExists('appointments_tenant_staff_time_idx')).toBe(true);
		});

		test('appointments_tenant_id_idx exists', async () => {
			expect(await indexExists('appointments_tenant_id_idx')).toBe(true);
		});

		test('staff_capabilities_tenant_staff_service_idx exists', async () => {
			expect(await indexExists('staff_capabilities_tenant_staff_service_idx')).toBe(true);
		});

		test('staff_capabilities_tenant_id_idx exists', async () => {
			expect(await indexExists('staff_capabilities_tenant_id_idx')).toBe(true);
		});

		test('studio_hours_tenant_day_idx exists', async () => {
			expect(await indexExists('studio_hours_tenant_day_idx')).toBe(true);
		});

		test('holidays_tenant_date_idx exists', async () => {
			expect(await indexExists('holidays_tenant_date_idx')).toBe(true);
		});

		test('staff_shifts_tenant_staff_day_idx exists', async () => {
			expect(await indexExists('staff_shifts_tenant_staff_day_idx')).toBe(true);
		});
	});
});
