import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { db, cleanDb, closeDb } from './setup';
import { tenantDb } from '../tenant';
import { tenants, services } from '../schema/index';

let tenantA: { id: string; name: string; slug: string };
let tenantB: { id: string; name: string; slug: string };

beforeAll(async () => {
	await cleanDb();

	const [a] = await db
		.insert(tenants)
		.values({ name: 'Update-Test Alpha', slug: 'update-alpha' })
		.returning();
	const [b] = await db
		.insert(tenants)
		.values({ name: 'Update-Test Beta', slug: 'update-beta' })
		.returning();

	tenantA = a;
	tenantB = b;
});

afterAll(async () => {
	await cleanDb();
	await closeDb();
});

describe('tenantDb.update()', () => {
	let serviceId: string;

	beforeAll(async () => {
		const tA = tenantDb(db, tenantA.id);
		const [created] = await tA.insert(services, {
			name: 'Haarschnitt',
			durationMinutes: 30,
			price: 2500,
			currency: 'EUR',
			sortOrder: 0
		});
		serviceId = created.id;
	});

	test('updates a row belonging to the correct tenant and returns updated row', async () => {
		const tA = tenantDb(db, tenantA.id);
		const result = await tA.update(services, serviceId, {
			name: 'Haarschnitt Deluxe',
			price: 3500
		});

		expect(result).toHaveLength(1);
		expect(result[0].name).toBe('Haarschnitt Deluxe');
		expect(result[0].price).toBe(3500);
		expect(result[0].tenantId).toBe(tenantA.id);
		expect(result[0].id).toBe(serviceId);
		// Unchanged fields remain intact
		expect(result[0].durationMinutes).toBe(30);
		expect(result[0].currency).toBe('EUR');
	});

	test('cross-tenant update returns empty array (tenant B cannot update tenant A service)', async () => {
		const tB = tenantDb(db, tenantB.id);
		const result = await tB.update(services, serviceId, {
			name: 'Hijacked Name'
		});

		expect(result).toHaveLength(0);

		// Verify original is untouched
		const tA = tenantDb(db, tenantA.id);
		const [original] = await tA.query(services);
		expect(original.name).toBe('Haarschnitt Deluxe');
	});

	test('update with non-existent id returns empty array', async () => {
		const tA = tenantDb(db, tenantA.id);
		const result = await tA.update(services, '00000000-0000-0000-0000-000000000000', {
			name: 'Ghost'
		});

		expect(result).toHaveLength(0);
	});

	test('updatedAt can be explicitly set', async () => {
		const tA = tenantDb(db, tenantA.id);
		const explicitDate = new Date('2025-06-15T12:00:00Z');
		const result = await tA.update(services, serviceId, {
			updatedAt: explicitDate
		});

		expect(result).toHaveLength(1);
		expect(result[0].updatedAt.toISOString()).toBe(explicitDate.toISOString());
	});
});

describe('tenantDb.delete()', () => {
	let serviceId: string;

	beforeAll(async () => {
		const tA = tenantDb(db, tenantA.id);
		const [created] = await tA.insert(services, {
			name: 'Zum Löschen',
			durationMinutes: 15,
			price: 1000,
			currency: 'EUR',
			sortOrder: 10
		});
		serviceId = created.id;
	});

	test('deletes a row belonging to the correct tenant and returns deleted row', async () => {
		const tA = tenantDb(db, tenantA.id);
		const result = await tA.delete(services, serviceId);

		expect(result).toHaveLength(1);
		expect(result[0].id).toBe(serviceId);
		expect(result[0].name).toBe('Zum Löschen');
		expect(result[0].tenantId).toBe(tenantA.id);
	});

	test('deleted row is no longer queryable', async () => {
		const tA = tenantDb(db, tenantA.id);
		const rows = await tA.query(services);
		const ids = rows.map((r) => r.id);
		expect(ids).not.toContain(serviceId);
	});

	test('cross-tenant delete returns empty array (tenant B cannot delete tenant A service)', async () => {
		// Create a new service for tenant A
		const tA = tenantDb(db, tenantA.id);
		const [created] = await tA.insert(services, {
			name: 'Geschützt',
			durationMinutes: 20,
			price: 2000,
			currency: 'EUR',
			sortOrder: 5
		});

		// Tenant B tries to delete it
		const tB = tenantDb(db, tenantB.id);
		const result = await tB.delete(services, created.id);
		expect(result).toHaveLength(0);

		// Verify it still exists for tenant A
		const [still] = await tA.query(services);
		const stillExists = (await tA.query(services)).some((r) => r.id === created.id);
		expect(stillExists).toBe(true);
	});

	test('delete with non-existent id returns empty array', async () => {
		const tA = tenantDb(db, tenantA.id);
		const result = await tA.delete(services, '00000000-0000-0000-0000-000000000000');
		expect(result).toHaveLength(0);
	});
});
