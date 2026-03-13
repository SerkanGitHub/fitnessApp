import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { db, cleanDb, closeDb } from './setup';
import { tenantDb } from '../tenant';
import { tenants, services, staff } from '../schema/index';

// Tenant records created during setup
let tenantA: { id: string; name: string; slug: string };
let tenantB: { id: string; name: string; slug: string };

beforeAll(async () => {
	await cleanDb();

	// Create two isolated tenants
	const [a] = await db
		.insert(tenants)
		.values({ name: 'Salon Alpha', slug: 'salon-alpha' })
		.returning();
	const [b] = await db
		.insert(tenants)
		.values({ name: 'Salon Beta', slug: 'salon-beta' })
		.returning();

	tenantA = a;
	tenantB = b;
});

// Last test file — close the shared connection
afterAll(async () => {
	await cleanDb();
	await closeDb();
});

describe('tenant isolation', () => {
	describe('service isolation', () => {
		beforeAll(async () => {
			// Insert 2 services for tenant A
			await db.insert(services).values([
				{
					tenantId: tenantA.id,
					name: 'Haarschnitt A1',
					durationMinutes: 30,
					price: 2500,
					currency: 'EUR',
					sortOrder: 0
				},
				{
					tenantId: tenantA.id,
					name: 'Färben A2',
					durationMinutes: 60,
					price: 5000,
					currency: 'EUR',
					sortOrder: 1
				}
			]);

			// Insert 1 service for tenant B
			await db.insert(services).values({
				tenantId: tenantB.id,
				name: 'Rasur B1',
				durationMinutes: 20,
				price: 1500,
				currency: 'EUR',
				sortOrder: 0
			});
		});

		test('tenant A sees exactly 2 services', async () => {
			const tA = tenantDb(db, tenantA.id);
			const result = await tA.query(services);
			expect(result).toHaveLength(2);
			expect(result.every((r) => r.tenantId === tenantA.id)).toBe(true);
		});

		test('tenant B sees exactly 1 service', async () => {
			const tB = tenantDb(db, tenantB.id);
			const result = await tB.query(services);
			expect(result).toHaveLength(1);
			expect(result[0].tenantId).toBe(tenantB.id);
			expect(result[0].name).toBe('Rasur B1');
		});

		test('tenant A cannot see tenant B services', async () => {
			const tA = tenantDb(db, tenantA.id);
			const result = await tA.query(services);
			const names = result.map((r) => r.name);
			expect(names).not.toContain('Rasur B1');
		});

		test('tenant B cannot see tenant A services', async () => {
			const tB = tenantDb(db, tenantB.id);
			const result = await tB.query(services);
			const names = result.map((r) => r.name);
			expect(names).not.toContain('Haarschnitt A1');
			expect(names).not.toContain('Färben A2');
		});
	});

	describe('staff isolation', () => {
		beforeAll(async () => {
			// Insert staff for tenant A only
			await db.insert(staff).values({
				tenantId: tenantA.id,
				name: 'Anna Alpha',
				email: 'anna@alpha.de',
				sortOrder: 0
			});
		});

		test('tenant A sees its staff', async () => {
			const tA = tenantDb(db, tenantA.id);
			const result = await tA.query(staff);
			expect(result).toHaveLength(1);
			expect(result[0].name).toBe('Anna Alpha');
		});

		test('tenant B sees 0 staff (cross-tenant returns empty)', async () => {
			const tB = tenantDb(db, tenantB.id);
			const result = await tB.query(staff);
			expect(result).toHaveLength(0);
		});
	});

	describe('tenantDb insert auto-injects tenant_id', () => {
		test('inserting via tenantDb sets correct tenant_id', async () => {
			const tB = tenantDb(db, tenantB.id);
			const [inserted] = await tB.insert(staff, {
				name: 'Boris Beta',
				email: 'boris@beta.de',
				sortOrder: 0
			});

			expect(inserted.tenantId).toBe(tenantB.id);
			expect(inserted.name).toBe('Boris Beta');
		});

		test('auto-injected staff is visible to same tenant', async () => {
			const tB = tenantDb(db, tenantB.id);
			const result = await tB.query(staff);
			expect(result.some((r) => r.name === 'Boris Beta')).toBe(true);
		});

		test('auto-injected staff is NOT visible to other tenant', async () => {
			const tA = tenantDb(db, tenantA.id);
			const result = await tA.query(staff);
			expect(result.some((r) => r.name === 'Boris Beta')).toBe(false);
		});
	});

	describe('tenantDb guards', () => {
		test('tenantDb throws if tenantId is empty', () => {
			expect(() => tenantDb(db, '')).toThrow('tenantId is required');
		});
	});
});
