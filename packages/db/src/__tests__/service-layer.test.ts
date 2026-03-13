/**
 * Integration tests for the service CRUD layer.
 *
 * These tests import from `apps/web/src/lib/server/services/index.ts`.
 * They will fail with import errors until T02 creates the service layer.
 * Once the service layer exists, these tests exercise full CRUD + tenant isolation.
 */
import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { db, cleanDb, closeDb } from './setup';
import { tenants } from '../schema/index';

// This import will fail until T02 creates the service layer
import {
	createService,
	getServices,
	getServiceById,
	updateService,
	deactivateService
} from '../../../../apps/web/src/lib/server/services/index';

let tenantA: { id: string };
let tenantB: { id: string };

beforeAll(async () => {
	await cleanDb();

	const [a] = await db
		.insert(tenants)
		.values({ name: 'Service-Test Alpha', slug: 'service-alpha' })
		.returning();
	const [b] = await db
		.insert(tenants)
		.values({ name: 'Service-Test Beta', slug: 'service-beta' })
		.returning();

	tenantA = a;
	tenantB = b;
});

afterAll(async () => {
	await cleanDb();
	await closeDb();
});

describe('createService', () => {
	test('creates a service and returns it with all fields', async () => {
		const result = await createService(db, tenantA.id, {
			name: 'Haarschnitt',
			durationMinutes: 30,
			price: 2500,
			currency: 'EUR'
		});

		expect(result).toBeDefined();
		expect(result.id).toEqual(expect.any(String));
		expect(result.tenantId).toBe(tenantA.id);
		expect(result.name).toBe('Haarschnitt');
		expect(result.durationMinutes).toBe(30);
		expect(result.price).toBe(2500);
		expect(result.currency).toBe('EUR');
		expect(result.active).toBe(true);
		expect(result.sortOrder).toBe(0);
		expect(result.createdAt).toBeInstanceOf(Date);
		expect(result.updatedAt).toBeInstanceOf(Date);
	});

	test('creates a service with optional description', async () => {
		const result = await createService(db, tenantA.id, {
			name: 'Färben',
			description: 'Professionelle Haarfärbung',
			durationMinutes: 60,
			price: 5000,
			currency: 'EUR'
		});

		expect(result.description).toBe('Professionelle Haarfärbung');
	});
});

describe('getServices', () => {
	test('returns only active services by default', async () => {
		const result = await getServices(db, tenantA.id);

		expect(result.length).toBeGreaterThanOrEqual(1);
		expect(result.every((s) => s.active === true)).toBe(true);
	});

	test('returns all services when includeInactive is true', async () => {
		// First deactivate one so we have both active and inactive
		const allBefore = await getServices(db, tenantA.id);
		if (allBefore.length > 0) {
			await deactivateService(db, tenantA.id, allBefore[0].id);
		}

		const allIncluding = await getServices(db, tenantA.id, { includeInactive: true });
		const activeOnly = await getServices(db, tenantA.id);

		expect(allIncluding.length).toBeGreaterThanOrEqual(activeOnly.length);
	});
});

describe('getServiceById', () => {
	let serviceId: string;

	beforeAll(async () => {
		const created = await createService(db, tenantA.id, {
			name: 'Bartpflege',
			durationMinutes: 20,
			price: 1500,
			currency: 'EUR'
		});
		serviceId = created.id;
	});

	test('returns the service when found', async () => {
		const result = await getServiceById(db, tenantA.id, serviceId);
		expect(result).not.toBeNull();
		expect(result!.id).toBe(serviceId);
		expect(result!.name).toBe('Bartpflege');
	});

	test('returns null for non-existent id', async () => {
		const result = await getServiceById(
			db,
			tenantA.id,
			'00000000-0000-0000-0000-000000000000'
		);
		expect(result).toBeNull();
	});

	test('returns null when querying from wrong tenant (tenant isolation)', async () => {
		const result = await getServiceById(db, tenantB.id, serviceId);
		expect(result).toBeNull();
	});
});

describe('updateService', () => {
	let serviceId: string;

	beforeAll(async () => {
		const created = await createService(db, tenantA.id, {
			name: 'Waschen',
			durationMinutes: 10,
			price: 800,
			currency: 'EUR'
		});
		serviceId = created.id;
	});

	test('updates the service and returns updated row', async () => {
		const result = await updateService(db, tenantA.id, serviceId, {
			name: 'Waschen & Föhnen',
			price: 1200
		});

		expect(result).not.toBeNull();
		expect(result!.name).toBe('Waschen & Föhnen');
		expect(result!.price).toBe(1200);
		// Unchanged field
		expect(result!.durationMinutes).toBe(10);
	});

	test('returns null when updating from wrong tenant', async () => {
		const result = await updateService(db, tenantB.id, serviceId, {
			name: 'Hijacked'
		});

		expect(result).toBeNull();
	});
});

describe('deactivateService', () => {
	let serviceId: string;

	beforeAll(async () => {
		const created = await createService(db, tenantA.id, {
			name: 'Augenbrauen',
			durationMinutes: 15,
			price: 1000,
			currency: 'EUR'
		});
		serviceId = created.id;
	});

	test('sets active to false and returns the deactivated service', async () => {
		const result = await deactivateService(db, tenantA.id, serviceId);
		expect(result).not.toBeNull();
		expect(result!.active).toBe(false);
		expect(result!.id).toBe(serviceId);
	});

	test('returns null when deactivating from wrong tenant', async () => {
		// Create a service in tenant A, try to deactivate from tenant B
		const created = await createService(db, tenantA.id, {
			name: 'Geschützt',
			durationMinutes: 10,
			price: 500,
			currency: 'EUR'
		});

		const result = await deactivateService(db, tenantB.id, created.id);
		expect(result).toBeNull();
	});
});

describe('tenant isolation (services)', () => {
	beforeAll(async () => {
		// Ensure tenant B has its own service
		await createService(db, tenantB.id, {
			name: 'Beta Rasur',
			durationMinutes: 25,
			price: 2000,
			currency: 'EUR'
		});
	});

	test('tenant A and tenant B see only their own services', async () => {
		const servicesA = await getServices(db, tenantA.id, { includeInactive: true });
		const servicesB = await getServices(db, tenantB.id, { includeInactive: true });

		expect(servicesA.every((s) => s.tenantId === tenantA.id)).toBe(true);
		expect(servicesB.every((s) => s.tenantId === tenantB.id)).toBe(true);

		const namesA = servicesA.map((s) => s.name);
		const namesB = servicesB.map((s) => s.name);

		expect(namesA).not.toContain('Beta Rasur');
		expect(namesB).not.toContain('Haarschnitt');
	});
});
