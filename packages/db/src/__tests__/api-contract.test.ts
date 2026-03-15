/**
<<<<<<< HEAD
<<<<<<< HEAD
 * API contract tests — verify the return shapes of service, staff, scheduling,
 * and appointment layer functions.
 *
 * These tests ensure that the functions return objects with all expected fields,
 * validating the contract that API routes and UI consumers depend on.
=======
 * API contract tests — verify the return shapes of service and staff layer functions.
 *
 * These tests ensure that the functions return objects with all expected fields,
 * validating the contract that S04/S05 consumers (API routes, UI) depend on.
 *
 * Will fail with import errors until T02/T03 create the service and staff layers.
>>>>>>> gsd/M001/S02
=======
 * API contract tests — verify the return shapes of service, staff, scheduling,
 * and appointment layer functions.
 *
 * These tests ensure that the functions return objects with all expected fields,
 * validating the contract that API routes and UI consumers depend on.
>>>>>>> gsd/M001/S04
 */
import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { db, cleanDb, closeDb } from './setup';
import { tenants, services } from '../schema/index';

<<<<<<< HEAD
<<<<<<< HEAD
// Service & Staff imports
=======
// These imports will fail until T02/T03
>>>>>>> gsd/M001/S02
=======
// Service & Staff imports
>>>>>>> gsd/M001/S04
import {
	createService,
	getServiceById
} from '../../../../apps/web/src/lib/server/services/index';
import {
	createStaff,
	assignCapability,
	getCapabilitiesForStaff
} from '../../../../apps/web/src/lib/server/staff/index';

<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M001/S04
// Scheduling engine
import {
	getAvailableSlots
} from '../../../../apps/web/src/lib/server/scheduling/index';

// Appointment CRUD + error types
import {
	createAppointment,
	rescheduleAppointment,
	cancelAppointment,
	getAppointments,
	SlotConflictError,
	AppointmentNotFoundError
} from '../../../../apps/web/src/lib/server/appointments/index';

<<<<<<< HEAD
=======
>>>>>>> gsd/M001/S02
=======
>>>>>>> gsd/M001/S04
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

<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M001/S04
describe('appointment-api contract', () => {
	let apptTenantId: string;
	let apptStaffId: string;
	let apptServiceId: string;

	beforeAll(async () => {
		// Create dedicated tenant + staff + service + capability + hours + shift
		// so appointment contract tests are self-contained.
		const [t] = await db
			.insert(tenants)
			.values({ name: 'Appt-Contract', slug: 'appt-contract' })
			.returning();
		apptTenantId = t.id;

		const svc = await createService(db, apptTenantId, {
			name: 'Appt-Service',
			durationMinutes: 30,
			price: 2000,
			currency: 'EUR'
		});
		apptServiceId = svc.id;

		const staffMember = await createStaff(db, apptTenantId, {
			name: 'Appt-Staff'
		});
		apptStaffId = staffMember.id;

		await assignCapability(db, apptTenantId, apptStaffId, apptServiceId);

		// Studio hours: Monday open 09:00-18:00
		const { setStudioHours } = await import(
			'../../../../apps/web/src/lib/server/hours/index'
		);
		const hours = Array.from({ length: 7 }, (_, i) => ({
			dayOfWeek: i,
			openTime: '09:00',
			closeTime: '18:00',
			isClosed: i === 0 || i === 6 // closed Sun + Sat
		}));
		await setStudioHours(db, apptTenantId, hours);

		// Staff shift: Monday 09:00-18:00
		const { setStaffShifts } = await import(
			'../../../../apps/web/src/lib/server/shifts/index'
		);
		await setStaffShifts(db, apptTenantId, apptStaffId, [
			{ dayOfWeek: 1, startTime: '09:00', endTime: '18:00' }
		]);
	});

	// Monday 2026-03-16
	const MONDAY = '2026-03-16';

	test('getAvailableSlots returns correctly shaped slot array', async () => {
		const slots = await getAvailableSlots(
			db,
			apptTenantId,
			MONDAY,
			apptServiceId,
			apptStaffId
		);

		expect(Array.isArray(slots)).toBe(true);
		expect(slots.length).toBeGreaterThan(0);

		const slot = slots[0];
		expect(slot).toHaveProperty('staffId', apptStaffId);
		expect(slot.startTime).toBeInstanceOf(Date);
		expect(slot.endTime).toBeInstanceOf(Date);
	});

	test('createAppointment returns full appointment row with 201-level data', async () => {
		const result = await createAppointment(db, apptTenantId, {
			staffId: apptStaffId,
			serviceId: apptServiceId,
			customerName: 'Contract Test',
			startTime: new Date(`${MONDAY}T09:00:00Z`),
			endTime: new Date(`${MONDAY}T09:30:00Z`)
		});

		const expectedKeys = [
			'id',
			'tenantId',
			'staffId',
			'serviceId',
			'customerName',
			'customerPhone',
			'startTime',
			'endTime',
			'status',
			'bufferMinutes',
			'isWalkIn',
			'notes',
			'createdAt',
			'updatedAt'
		];
		for (const key of expectedKeys) {
			expect(result).toHaveProperty(key);
		}

		expect(result.status).toBe('scheduled');
		expect(result.tenantId).toBe(apptTenantId);
		expect(result.startTime).toBeInstanceOf(Date);
		expect(result.createdAt).toBeInstanceOf(Date);
	});

	test('createAppointment throws SlotConflictError with code on conflict (409)', async () => {
		try {
			await createAppointment(db, apptTenantId, {
				staffId: apptStaffId,
				serviceId: apptServiceId,
				customerName: 'Conflict Test',
				startTime: new Date(`${MONDAY}T09:00:00Z`),
				endTime: new Date(`${MONDAY}T09:30:00Z`)
			});
			expect.unreachable('Should have thrown');
		} catch (err: unknown) {
			expect(err).toBeInstanceOf(SlotConflictError);
			const conflict = err as SlotConflictError;
			expect(conflict.code).toBe('SLOT_CONFLICT');
			expect(conflict.staffId).toBe(apptStaffId);
			expect(conflict.date).toBe(MONDAY);
		}
	});

	test('cancelAppointment returns cancelled appointment data', async () => {
		// Create one to cancel
		const appt = await createAppointment(db, apptTenantId, {
			staffId: apptStaffId,
			serviceId: apptServiceId,
			customerName: 'Cancel Test',
			startTime: new Date(`${MONDAY}T10:00:00Z`),
			endTime: new Date(`${MONDAY}T10:30:00Z`)
		});

		const result = await cancelAppointment(db, apptTenantId, appt.id);
		expect(result.status).toBe('cancelled');
		expect(result.id).toBe(appt.id);
	});

	test('cancelAppointment throws AppointmentNotFoundError for missing id (404)', async () => {
		const fakeId = '00000000-0000-0000-0000-000000000000';
		try {
			await cancelAppointment(db, apptTenantId, fakeId);
			expect.unreachable('Should have thrown');
		} catch (err: unknown) {
			expect(err).toBeInstanceOf(AppointmentNotFoundError);
			const notFound = err as AppointmentNotFoundError;
			expect(notFound.code).toBe('APPOINTMENT_NOT_FOUND');
		}
	});

	test('rescheduleAppointment returns new appointment data', async () => {
		const appt = await createAppointment(db, apptTenantId, {
			staffId: apptStaffId,
			serviceId: apptServiceId,
			customerName: 'Reschedule Test',
			startTime: new Date(`${MONDAY}T11:00:00Z`),
			endTime: new Date(`${MONDAY}T11:30:00Z`)
		});

		const result = await rescheduleAppointment(db, apptTenantId, appt.id, {
			startTime: new Date(`${MONDAY}T14:00:00Z`),
			endTime: new Date(`${MONDAY}T14:30:00Z`)
		});

		expect(result.id).not.toBe(appt.id); // New row
		expect(result.customerName).toBe('Reschedule Test');
		expect(result.status).toBe('scheduled');
	});

	test('getAppointments returns array with correct shape', async () => {
		const results = await getAppointments(db, apptTenantId, {
			from: new Date(`${MONDAY}T00:00:00Z`),
			to: new Date(`${MONDAY}T23:59:59Z`)
		});

		expect(Array.isArray(results)).toBe(true);
		expect(results.length).toBeGreaterThan(0);

		const appt = results[0];
		expect(appt).toHaveProperty('id');
		expect(appt).toHaveProperty('tenantId', apptTenantId);
		expect(appt).toHaveProperty('status');
		expect(appt.startTime).toBeInstanceOf(Date);
	});
});

<<<<<<< HEAD
=======
>>>>>>> gsd/M001/S02
=======
>>>>>>> gsd/M001/S04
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
