/**
 * Integration tests for the staff CRUD + capability management layer.
 *
 * These tests import from `apps/web/src/lib/server/staff/index.ts`.
 * They will fail with import errors until T03 creates the staff layer.
 * Once the staff layer exists, these tests exercise full CRUD, capability
 * assignment/removal, and tenant isolation.
 */
import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { db, cleanDb, closeDb } from './setup';
import { tenants, services } from '../schema/index';

// This import will fail until T03 creates the staff layer
import {
	createStaff,
	getStaff,
	getStaffById,
	updateStaff,
	deactivateStaff,
	assignCapability,
	removeCapability,
	getCapabilitiesForStaff,
	getStaffForService
} from '../../../../apps/web/src/lib/server/staff/index';

let tenantA: { id: string };
let tenantB: { id: string };
let serviceAId: string;
let serviceBId: string;

beforeAll(async () => {
	await cleanDb();

	const [a] = await db
		.insert(tenants)
		.values({ name: 'Staff-Test Alpha', slug: 'staff-alpha' })
		.returning();
	const [b] = await db
		.insert(tenants)
		.values({ name: 'Staff-Test Beta', slug: 'staff-beta' })
		.returning();

	tenantA = a;
	tenantB = b;

	// Create services that staff will be assigned to
	const [sA] = await db
		.insert(services)
		.values({
			tenantId: tenantA.id,
			name: 'Haarschnitt',
			durationMinutes: 30,
			price: 2500,
			currency: 'EUR',
			sortOrder: 0
		})
		.returning();
	const [sB] = await db
		.insert(services)
		.values({
			tenantId: tenantA.id,
			name: 'Färben',
			durationMinutes: 60,
			price: 5000,
			currency: 'EUR',
			sortOrder: 1
		})
		.returning();

	serviceAId = sA.id;
	serviceBId = sB.id;
});

afterAll(async () => {
	await cleanDb();
	await closeDb();
});

describe('createStaff', () => {
	test('creates a staff member and returns it with all fields', async () => {
		const result = await createStaff(db, tenantA.id, {
			name: 'Anna Alpha',
			email: 'anna@alpha.de',
			phone: '+49123456789'
		});

		expect(result).toBeDefined();
		expect(result.id).toEqual(expect.any(String));
		expect(result.tenantId).toBe(tenantA.id);
		expect(result.name).toBe('Anna Alpha');
		expect(result.email).toBe('anna@alpha.de');
		expect(result.phone).toBe('+49123456789');
		expect(result.active).toBe(true);
		expect(result.sortOrder).toBe(0);
		expect(result.createdAt).toBeInstanceOf(Date);
		expect(result.updatedAt).toBeInstanceOf(Date);
	});

	test('creates staff with minimal fields (only name)', async () => {
		const result = await createStaff(db, tenantA.id, {
			name: 'Boris Minimal'
		});

		expect(result.name).toBe('Boris Minimal');
		expect(result.email).toBeNull();
		expect(result.phone).toBeNull();
	});
});

describe('getStaff', () => {
	test('returns staff members for the tenant', async () => {
		const result = await getStaff(db, tenantA.id);
		expect(result.length).toBeGreaterThanOrEqual(1);
		expect(result.every((s) => s.tenantId === tenantA.id)).toBe(true);
	});
});

describe('getStaffById', () => {
	let staffId: string;

	beforeAll(async () => {
		const created = await createStaff(db, tenantA.id, {
			name: 'Clara Lookup',
			email: 'clara@alpha.de'
		});
		staffId = created.id;
	});

	test('returns the staff member when found', async () => {
		const result = await getStaffById(db, tenantA.id, staffId);
		expect(result).not.toBeNull();
		expect(result!.id).toBe(staffId);
		expect(result!.name).toBe('Clara Lookup');
	});

	test('returns null for non-existent id', async () => {
		const result = await getStaffById(
			db,
			tenantA.id,
			'00000000-0000-0000-0000-000000000000'
		);
		expect(result).toBeNull();
	});

	test('returns null when querying from wrong tenant (tenant isolation)', async () => {
		const result = await getStaffById(db, tenantB.id, staffId);
		expect(result).toBeNull();
	});
});

describe('updateStaff', () => {
	let staffId: string;

	beforeAll(async () => {
		const created = await createStaff(db, tenantA.id, {
			name: 'David Update',
			email: 'david@alpha.de'
		});
		staffId = created.id;
	});

	test('updates the staff member and returns updated row', async () => {
		const result = await updateStaff(db, tenantA.id, staffId, {
			name: 'David Updated',
			phone: '+49999888777'
		});

		expect(result).not.toBeNull();
		expect(result!.name).toBe('David Updated');
		expect(result!.phone).toBe('+49999888777');
		// Email unchanged
		expect(result!.email).toBe('david@alpha.de');
	});

	test('returns null when updating from wrong tenant', async () => {
		const result = await updateStaff(db, tenantB.id, staffId, {
			name: 'Hijacked'
		});
		expect(result).toBeNull();
	});
});

describe('deactivateStaff', () => {
	let staffId: string;

	beforeAll(async () => {
		const created = await createStaff(db, tenantA.id, {
			name: 'Eva Deactivate',
			email: 'eva@alpha.de'
		});
		staffId = created.id;
	});

	test('sets active to false and returns deactivated staff', async () => {
		const result = await deactivateStaff(db, tenantA.id, staffId);
		expect(result).not.toBeNull();
		expect(result!.active).toBe(false);
		expect(result!.id).toBe(staffId);
	});

	test('returns null when deactivating from wrong tenant', async () => {
		const created = await createStaff(db, tenantA.id, {
			name: 'Felix Protected'
		});
		const result = await deactivateStaff(db, tenantB.id, created.id);
		expect(result).toBeNull();
	});
});

describe('capability management', () => {
	let staffId: string;

	beforeAll(async () => {
		const created = await createStaff(db, tenantA.id, {
			name: 'Greta Capable'
		});
		staffId = created.id;
	});

	describe('assignCapability', () => {
		test('assigns a service capability to a staff member', async () => {
			const result = await assignCapability(db, tenantA.id, staffId, serviceAId);

			expect(result).toBeDefined();
			expect(result.staffId).toBe(staffId);
			expect(result.serviceId).toBe(serviceAId);
			expect(result.tenantId).toBe(tenantA.id);
		});

		test('assigning a second service works', async () => {
			const result = await assignCapability(db, tenantA.id, staffId, serviceBId);
			expect(result.serviceId).toBe(serviceBId);
		});

		test('duplicate capability assignment throws a structured error', async () => {
			await expect(
				assignCapability(db, tenantA.id, staffId, serviceAId)
			).rejects.toThrow();
		});
	});

	describe('removeCapability', () => {
		test('removes a capability and returns the removed row', async () => {
			const result = await removeCapability(db, tenantA.id, staffId, serviceBId);
			expect(result).not.toBeNull();
			expect(result!.serviceId).toBe(serviceBId);
		});

		test('removing a non-existent capability returns null', async () => {
			const result = await removeCapability(
				db,
				tenantA.id,
				staffId,
				'00000000-0000-0000-0000-000000000000'
			);
			expect(result).toBeNull();
		});
	});

	describe('getCapabilitiesForStaff', () => {
		test('returns capabilities with service details', async () => {
			const result = await getCapabilitiesForStaff(db, tenantA.id, staffId);

			expect(result.length).toBeGreaterThanOrEqual(1);
			// Should have service info attached
			const cap = result[0];
			expect(cap.serviceId).toBe(serviceAId);
			expect(cap).toHaveProperty('service');
		});
	});

	describe('getStaffForService', () => {
		test('returns staff members who can perform a service', async () => {
			const result = await getStaffForService(db, tenantA.id, serviceAId);

			expect(result.length).toBeGreaterThanOrEqual(1);
			const names = result.map((s) => s.name);
			expect(names).toContain('Greta Capable');
		});
	});
});

describe('tenant isolation (staff)', () => {
	beforeAll(async () => {
		await createStaff(db, tenantB.id, {
			name: 'Hans Beta',
			email: 'hans@beta.de'
		});
	});

	test('tenant A and tenant B see only their own staff', async () => {
		const staffA = await getStaff(db, tenantA.id);
		const staffB = await getStaff(db, tenantB.id);

		expect(staffA.every((s) => s.tenantId === tenantA.id)).toBe(true);
		expect(staffB.every((s) => s.tenantId === tenantB.id)).toBe(true);

		const namesA = staffA.map((s) => s.name);
		const namesB = staffB.map((s) => s.name);

		expect(namesA).not.toContain('Hans Beta');
		expect(namesB).not.toContain('Anna Alpha');
	});

	test('capability assignment is tenant-isolated', async () => {
		const staffB = await getStaff(db, tenantB.id);
		if (staffB.length > 0) {
			// Tenant B staff should not see tenant A capabilities
			const caps = await getCapabilitiesForStaff(db, tenantB.id, staffB[0].id);
			const serviceIds = caps.map((c) => c.serviceId);
			expect(serviceIds).not.toContain(serviceAId);
		}
	});
});
