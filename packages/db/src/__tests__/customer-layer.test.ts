/**
 * Integration tests for the customer service layer and phone normalization.
 *
 * Covers: customer creation, upsert on phone conflict, getByDeviceToken,
 * getByPhone, preference extraction with 0/1/3+ appointments, and
 * phone normalization edge cases.
 */
import { describe, test, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { db, cleanDb, closeDb } from './setup';
import { tenants, staff, services, appointments, customers } from '../schema/index';

import {
	createOrUpdateByPhone,
	getByDeviceToken,
	getByPhone,
	updateDeviceToken,
	getCustomerPreferences
} from '../../../../apps/web/src/lib/server/customers/index';
import { normalizePhone } from '../../../../apps/web/src/lib/server/customers/phone';

let tenantA: { id: string };
let tenantB: { id: string };
let staffMember: { id: string; name: string };
let service1: { id: string; name: string };
let service2: { id: string; name: string };

beforeAll(async () => {
	await cleanDb();

	const [a] = await db
		.insert(tenants)
		.values({ name: 'Customer-Test Alpha', slug: 'customer-alpha' })
		.returning();
	const [b] = await db
		.insert(tenants)
		.values({ name: 'Customer-Test Beta', slug: 'customer-beta' })
		.returning();

	tenantA = a;
	tenantB = b;

	// Create staff and services for preference extraction tests
	const [s] = await db
		.insert(staff)
		.values({ tenantId: tenantA.id, name: 'Anna Stylistin' })
		.returning();
	staffMember = { id: s.id, name: s.name };

	const [svc1] = await db
		.insert(services)
		.values({
			tenantId: tenantA.id,
			name: 'Haarschnitt',
			durationMinutes: 30,
			price: 2500
		})
		.returning();
	const [svc2] = await db
		.insert(services)
		.values({
			tenantId: tenantA.id,
			name: 'Färben',
			durationMinutes: 60,
			price: 5000
		})
		.returning();

	service1 = { id: svc1.id, name: svc1.name };
	service2 = { id: svc2.id, name: svc2.name };
});

afterAll(async () => {
	await cleanDb();
	await closeDb();
});

// ---------------------------------------------------------------------------
// Phone Normalization
// ---------------------------------------------------------------------------

describe('normalizePhone', () => {
	test('strips spaces from phone number', () => {
		expect(normalizePhone('+49 151 1111111')).toBe('+491511111111');
	});

	test('replaces leading 00 with + and strips dashes', () => {
		expect(normalizePhone('0049-151-1111111')).toBe('+491511111111');
	});

	test('already E.164 passes through unchanged', () => {
		expect(normalizePhone('+491511111111')).toBe('+491511111111');
	});

	test('strips parentheses and spaces', () => {
		expect(normalizePhone('(0151) 1111111')).toBe('+01511111111');
	});

	test('strips dots', () => {
		expect(normalizePhone('+49.151.1111111')).toBe('+491511111111');
	});

	test('throws on empty string', () => {
		expect(() => normalizePhone('')).toThrow('input must be a non-empty string');
	});

	test('throws on string with no digits', () => {
		expect(() => normalizePhone('abc')).toThrow('invalid phone number');
	});

	test('throws on too few digits', () => {
		expect(() => normalizePhone('+12')).toThrow('invalid phone number');
	});

	test('all German formats normalize to same output', () => {
		const expected = '+491511111111';
		expect(normalizePhone('+49 151 1111111')).toBe(expected);
		expect(normalizePhone('0049-151-1111111')).toBe(expected);
		expect(normalizePhone('+491511111111')).toBe(expected);
		expect(normalizePhone('+49.151.1111111')).toBe(expected);
	});
});

// ---------------------------------------------------------------------------
// Customer Creation
// ---------------------------------------------------------------------------

describe('createOrUpdateByPhone', () => {
	beforeEach(async () => {
		// Clean customers between tests to avoid conflicts
		await db.delete(customers);
	});

	test('creates a customer with normalized phone', async () => {
		const customer = await createOrUpdateByPhone(db, tenantA.id, '+49 151 2222222', 'Max');

		expect(customer).toBeDefined();
		expect(customer.id).toEqual(expect.any(String));
		expect(customer.tenantId).toBe(tenantA.id);
		expect(customer.phone).toBe('+491512222222');
		expect(customer.name).toBe('Max');
		expect(customer.deviceToken).toBeNull();
		expect(customer.preferredStaffId).toBeNull();
		expect(customer.preferredServiceId).toBeNull();
		expect(customer.createdAt).toBeInstanceOf(Date);
		expect(customer.updatedAt).toBeInstanceOf(Date);
	});

	test('uses phone as name when name not provided', async () => {
		const customer = await createOrUpdateByPhone(db, tenantA.id, '+491513333333');

		expect(customer.name).toBe('+491513333333');
	});

	test('upserts on phone conflict — updates name', async () => {
		const first = await createOrUpdateByPhone(db, tenantA.id, '+491514444444', 'First Name');
		const second = await createOrUpdateByPhone(db, tenantA.id, '+491514444444', 'Updated Name');

		expect(second.id).toBe(first.id);
		expect(second.name).toBe('Updated Name');
	});

	test('upsert without name does not overwrite existing name', async () => {
		await createOrUpdateByPhone(db, tenantA.id, '+491515555555', 'Keep Me');
		const updated = await createOrUpdateByPhone(db, tenantA.id, '+491515555555');

		expect(updated.name).toBe('Keep Me');
	});

	test('same phone different tenants creates separate customers', async () => {
		const customerA = await createOrUpdateByPhone(db, tenantA.id, '+491516666666', 'TenantA');
		const customerB = await createOrUpdateByPhone(db, tenantB.id, '+491516666666', 'TenantB');

		expect(customerA.id).not.toBe(customerB.id);
		expect(customerA.tenantId).toBe(tenantA.id);
		expect(customerB.tenantId).toBe(tenantB.id);
	});

	test('normalizes different formats to same customer', async () => {
		const first = await createOrUpdateByPhone(db, tenantA.id, '+49 151 7777777', 'Lena');
		const second = await createOrUpdateByPhone(db, tenantA.id, '0049-151-7777777', 'Lena Updated');

		expect(second.id).toBe(first.id);
	});
});

// ---------------------------------------------------------------------------
// Get By Device Token
// ---------------------------------------------------------------------------

describe('getByDeviceToken', () => {
	let testCustomer: { id: string };
	const testToken = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

	beforeAll(async () => {
		await db.delete(customers);
		const customer = await createOrUpdateByPhone(db, tenantA.id, '+491518888888', 'Token User');
		await updateDeviceToken(db, tenantA.id, customer.id, testToken);
		testCustomer = customer;
	});

	test('finds customer by device token', async () => {
		const found = await getByDeviceToken(db, tenantA.id, testToken);

		expect(found).not.toBeNull();
		expect(found!.id).toBe(testCustomer.id);
		expect(found!.deviceToken).toBe(testToken);
	});

	test('returns null for non-existent token', async () => {
		const found = await getByDeviceToken(db, tenantA.id, '00000000-0000-0000-0000-000000000000');

		expect(found).toBeNull();
	});

	test('returns null for token in different tenant', async () => {
		const found = await getByDeviceToken(db, tenantB.id, testToken);

		expect(found).toBeNull();
	});
});

// ---------------------------------------------------------------------------
// Get By Phone
// ---------------------------------------------------------------------------

describe('getByPhone', () => {
	beforeAll(async () => {
		await db.delete(customers);
		await createOrUpdateByPhone(db, tenantA.id, '+491519999999', 'Phone User');
	});

	test('finds customer by phone', async () => {
		const found = await getByPhone(db, tenantA.id, '+491519999999');

		expect(found).not.toBeNull();
		expect(found!.name).toBe('Phone User');
	});

	test('finds customer with different phone format', async () => {
		const found = await getByPhone(db, tenantA.id, '+49 151 9999999');

		expect(found).not.toBeNull();
		expect(found!.name).toBe('Phone User');
	});

	test('returns null for non-existent phone', async () => {
		const found = await getByPhone(db, tenantA.id, '+491510000000');

		expect(found).toBeNull();
	});

	test('returns null for phone in different tenant', async () => {
		const found = await getByPhone(db, tenantB.id, '+491519999999');

		expect(found).toBeNull();
	});
});

// ---------------------------------------------------------------------------
// Update Device Token
// ---------------------------------------------------------------------------

describe('updateDeviceToken', () => {
	test('sets device token on customer', async () => {
		await db.delete(customers);
		const customer = await createOrUpdateByPhone(db, tenantA.id, '+491511010101', 'Token Test');
		const token = '11111111-2222-3333-4444-555555555555';

		const updated = await updateDeviceToken(db, tenantA.id, customer.id, token);

		expect(updated).not.toBeNull();
		expect(updated!.deviceToken).toBe(token);
	});

	test('clears device token with null', async () => {
		await db.delete(customers);
		const customer = await createOrUpdateByPhone(db, tenantA.id, '+491511020202', 'Clear Token');
		await updateDeviceToken(db, tenantA.id, customer.id, 'aaaaaaaa-1111-2222-3333-444444444444');
		const cleared = await updateDeviceToken(db, tenantA.id, customer.id, null);

		expect(cleared).not.toBeNull();
		expect(cleared!.deviceToken).toBeNull();
	});

	test('returns null for non-existent customer', async () => {
		const result = await updateDeviceToken(
			db,
			tenantA.id,
			'00000000-0000-0000-0000-000000000000',
			'11111111-1111-1111-1111-111111111111'
		);

		expect(result).toBeNull();
	});
});

// ---------------------------------------------------------------------------
// Customer Preferences
// ---------------------------------------------------------------------------

describe('getCustomerPreferences', () => {
	test('returns null preferences for customer with no appointments', async () => {
		await db.delete(appointments);
		await db.delete(customers);
		const customer = await createOrUpdateByPhone(db, tenantA.id, '+491511111111', 'New User');

		const prefs = await getCustomerPreferences(db, tenantA.id, customer.id);

		expect(prefs.preferredStaffId).toBeNull();
		expect(prefs.preferredStaffName).toBeNull();
		expect(prefs.preferredServiceId).toBeNull();
		expect(prefs.preferredServiceName).toBeNull();
	});

	test('returns preferences from single completed appointment', async () => {
		await db.delete(appointments);
		await db.delete(customers);
		const customer = await createOrUpdateByPhone(db, tenantA.id, '+491512222222', 'Single Appt');

		await db.insert(appointments).values({
			tenantId: tenantA.id,
			staffId: staffMember.id,
			serviceId: service1.id,
			customerId: customer.id,
			customerName: 'Single Appt',
			startTime: new Date('2026-01-10T10:00:00Z'),
			endTime: new Date('2026-01-10T10:30:00Z'),
			status: 'completed'
		});

		const prefs = await getCustomerPreferences(db, tenantA.id, customer.id);

		expect(prefs.preferredStaffId).toBe(staffMember.id);
		expect(prefs.preferredStaffName).toBe('Anna Stylistin');
		expect(prefs.preferredServiceId).toBe(service1.id);
		expect(prefs.preferredServiceName).toBe('Haarschnitt');
	});

	test('returns most frequent staff/service from 3+ completed appointments', async () => {
		await db.delete(appointments);
		await db.delete(customers);
		const customer = await createOrUpdateByPhone(db, tenantA.id, '+491513333333', 'Frequent');

		// Create a second staff member
		const [staffB] = await db
			.insert(staff)
			.values({ tenantId: tenantA.id, name: 'Bernd Friseur' })
			.returning();

		// 2 appointments with Anna + Haarschnitt, 1 with Bernd + Färben
		const baseAppts = [
			{
				tenantId: tenantA.id,
				staffId: staffMember.id,
				serviceId: service1.id,
				customerId: customer.id,
				customerName: 'Frequent',
				startTime: new Date('2026-01-10T10:00:00Z'),
				endTime: new Date('2026-01-10T10:30:00Z'),
				status: 'completed' as const
			},
			{
				tenantId: tenantA.id,
				staffId: staffMember.id,
				serviceId: service1.id,
				customerId: customer.id,
				customerName: 'Frequent',
				startTime: new Date('2026-01-11T10:00:00Z'),
				endTime: new Date('2026-01-11T10:30:00Z'),
				status: 'completed' as const
			},
			{
				tenantId: tenantA.id,
				staffId: staffB.id,
				serviceId: service2.id,
				customerId: customer.id,
				customerName: 'Frequent',
				startTime: new Date('2026-01-12T10:00:00Z'),
				endTime: new Date('2026-01-12T11:00:00Z'),
				status: 'completed' as const
			}
		];

		await db.insert(appointments).values(baseAppts);

		const prefs = await getCustomerPreferences(db, tenantA.id, customer.id);

		expect(prefs.preferredStaffId).toBe(staffMember.id);
		expect(prefs.preferredStaffName).toBe('Anna Stylistin');
		expect(prefs.preferredServiceId).toBe(service1.id);
		expect(prefs.preferredServiceName).toBe('Haarschnitt');
	});

	test('ignores non-completed appointments', async () => {
		await db.delete(appointments);
		await db.delete(customers);
		const customer = await createOrUpdateByPhone(db, tenantA.id, '+491514444444', 'Cancelled');

		await db.insert(appointments).values({
			tenantId: tenantA.id,
			staffId: staffMember.id,
			serviceId: service1.id,
			customerId: customer.id,
			customerName: 'Cancelled',
			startTime: new Date('2026-01-10T10:00:00Z'),
			endTime: new Date('2026-01-10T10:30:00Z'),
			status: 'cancelled'
		});

		const prefs = await getCustomerPreferences(db, tenantA.id, customer.id);

		expect(prefs.preferredStaffId).toBeNull();
	});

	test('only considers last 3 appointments', async () => {
		await db.delete(appointments);
		await db.delete(customers);
		const customer = await createOrUpdateByPhone(db, tenantA.id, '+491515555555', 'History');

		const [staffB] = await db
			.insert(staff)
			.values({ tenantId: tenantA.id, name: 'Carl Stylist' })
			.returning();

		// 4 appointments total: first (oldest) with staffB, latest 3 with staffMember
		const appts = [
			{
				tenantId: tenantA.id,
				staffId: staffB.id,
				serviceId: service2.id,
				customerId: customer.id,
				customerName: 'History',
				startTime: new Date('2026-01-01T10:00:00Z'),
				endTime: new Date('2026-01-01T10:30:00Z'),
				status: 'completed' as const
			},
			{
				tenantId: tenantA.id,
				staffId: staffMember.id,
				serviceId: service1.id,
				customerId: customer.id,
				customerName: 'History',
				startTime: new Date('2026-01-10T10:00:00Z'),
				endTime: new Date('2026-01-10T10:30:00Z'),
				status: 'completed' as const
			},
			{
				tenantId: tenantA.id,
				staffId: staffMember.id,
				serviceId: service1.id,
				customerId: customer.id,
				customerName: 'History',
				startTime: new Date('2026-01-11T10:00:00Z'),
				endTime: new Date('2026-01-11T10:30:00Z'),
				status: 'completed' as const
			},
			{
				tenantId: tenantA.id,
				staffId: staffMember.id,
				serviceId: service1.id,
				customerId: customer.id,
				customerName: 'History',
				startTime: new Date('2026-01-12T10:00:00Z'),
				endTime: new Date('2026-01-12T10:30:00Z'),
				status: 'completed' as const
			}
		];

		await db.insert(appointments).values(appts);

		const prefs = await getCustomerPreferences(db, tenantA.id, customer.id);

		// Last 3 are all staffMember, so should prefer Anna not Carl
		expect(prefs.preferredStaffId).toBe(staffMember.id);
		expect(prefs.preferredStaffName).toBe('Anna Stylistin');
	});
});
