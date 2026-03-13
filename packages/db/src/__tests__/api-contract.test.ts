/**
 * API contract tests — verify the return shapes of service and staff layer functions.
 *
 * These tests ensure that the functions return objects with all expected fields,
 * validating the contract that S04/S05 consumers (API routes, UI) depend on.
 *
 * Will fail with import errors until T02/T03 create the service and staff layers.
 */
import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { db, cleanDb, closeDb } from './setup';
import { tenants, services } from '../schema/index';

// These imports will fail until T02/T03
import {
	createService,
	getServiceById
} from '../../../../apps/web/src/lib/server/services/index';
import {
	createStaff,
	assignCapability,
	getCapabilitiesForStaff
} from '../../../../apps/web/src/lib/server/staff/index';

let tenantId: string;

beforeAll(async () => {
	await cleanDb();

	const [t] = await db
		.insert(tenants)
		.values({ name: 'Contract-Test', slug: 'contract-test' })
		.returning();
	tenantId = t.id;
});

afterAll(async () => {
	await cleanDb();
	await closeDb();
});

describe('createService return shape', () => {
	test('returns object with all expected fields', async () => {
		const result = await createService(db, tenantId, {
			name: 'Contract Haarschnitt',
			durationMinutes: 30,
			price: 2500,
			currency: 'EUR'
		});

		// Verify every field exists and has correct type
		expect(result).toMatchObject({
			id: expect.any(String),
			tenantId: tenantId,
			name: 'Contract Haarschnitt',
			durationMinutes: 30,
			price: 2500,
			currency: 'EUR',
			active: true,
			sortOrder: 0
		});

		// Timestamps
		expect(result.createdAt).toBeInstanceOf(Date);
		expect(result.updatedAt).toBeInstanceOf(Date);

		// Description is nullable, should be present
		expect(result).toHaveProperty('description');

		// Verify no unexpected missing fields — all schema columns present
		const expectedKeys = [
			'id',
			'tenantId',
			'name',
			'description',
			'durationMinutes',
			'price',
			'currency',
			'active',
			'sortOrder',
			'createdAt',
			'updatedAt'
		];
		for (const key of expectedKeys) {
			expect(result).toHaveProperty(key);
		}
	});
});

describe('createStaff return shape', () => {
	test('returns object with all expected fields', async () => {
		const result = await createStaff(db, tenantId, {
			name: 'Contract Anna',
			email: 'anna@contract.de',
			phone: '+49111222333'
		});

		expect(result).toMatchObject({
			id: expect.any(String),
			tenantId: tenantId,
			name: 'Contract Anna',
			email: 'anna@contract.de',
			phone: '+49111222333',
			active: true,
			sortOrder: 0
		});

		expect(result.createdAt).toBeInstanceOf(Date);
		expect(result.updatedAt).toBeInstanceOf(Date);

		const expectedKeys = [
			'id',
			'tenantId',
			'name',
			'email',
			'phone',
			'active',
			'sortOrder',
			'createdAt',
			'updatedAt'
		];
		for (const key of expectedKeys) {
			expect(result).toHaveProperty(key);
		}
	});
});

describe('getCapabilitiesForStaff return shape', () => {
	test('returns array with service details attached', async () => {
		// Create a service + staff + capability
		const service = await createService(db, tenantId, {
			name: 'Contract Färben',
			durationMinutes: 45,
			price: 4000,
			currency: 'EUR'
		});

		const staffMember = await createStaff(db, tenantId, {
			name: 'Contract Boris'
		});

		await assignCapability(db, tenantId, staffMember.id, service.id);

		const caps = await getCapabilitiesForStaff(db, tenantId, staffMember.id);

		expect(caps).toHaveLength(1);

		const cap = caps[0];
		expect(cap).toHaveProperty('serviceId', service.id);
		expect(cap).toHaveProperty('staffId', staffMember.id);
		expect(cap).toHaveProperty('tenantId', tenantId);
		expect(cap).toHaveProperty('id');

		// Service details should be attached
		expect(cap).toHaveProperty('service');
		expect(cap.service).toMatchObject({
			id: service.id,
			name: 'Contract Färben',
			durationMinutes: 45,
			price: 4000
		});
	});
});
