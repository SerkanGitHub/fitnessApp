/**
 * Integration tests for the appointment CRUD layer.
 *
 * Tests exercise createAppointment(), rescheduleAppointment(), cancelAppointment(),
 * getAppointments(), and createWalkInReservation() against a real PostgreSQL database.
 *
 * Concurrency safety is proven by firing parallel createAppointment() calls for
 * the same slot — exactly one must succeed, the rest throw SlotConflictError.
 */
import { and, eq } from 'drizzle-orm';
import { describe, test, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { db, cleanDb, closeDb } from './setup';
import {
	tenants,
	staff,
	studioHours,
	services,
	staffCapabilities,
	staffShifts,
<<<<<<< HEAD
<<<<<<< HEAD
	appointments,
	customers
=======
	appointments
>>>>>>> gsd/M001/S04
=======
	appointments,
	customers
>>>>>>> gsd/M002/S03
} from '../schema/index';

import {
	createAppointment,
	rescheduleAppointment,
	cancelAppointment,
	getAppointments,
	createWalkInReservation,
	SlotConflictError,
	AppointmentNotFoundError,
	hashLockKey
} from '../../../../apps/web/src/lib/server/appointments/index';

// ---------------------------------------------------------------------------
// Seed data holders
// ---------------------------------------------------------------------------

let tenantId: string;
let tenantBId: string;
let staffA: { id: string };
let staffB: { id: string };
let service30: { id: string };
let service60: { id: string };
<<<<<<< HEAD
<<<<<<< HEAD
let customerX: { id: string };
let customerY: { id: string };
=======
>>>>>>> gsd/M001/S04
=======
let customerX: { id: string };
let customerY: { id: string };
>>>>>>> gsd/M002/S03

// 2026-03-16 is a Monday (UTC day-of-week = 1)
const MONDAY = '2026-03-16';

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

beforeAll(async () => {
	await cleanDb();

	// --- Tenants ---
	const [tA] = await db
		.insert(tenants)
		.values({ name: 'Appointment-Test-A', slug: 'appt-test-a' })
		.returning();
	tenantId = tA.id;

	const [tB] = await db
		.insert(tenants)
		.values({ name: 'Appointment-Test-B', slug: 'appt-test-b' })
		.returning();
	tenantBId = tB.id;

	// --- Staff (tenant A) ---
	const [sa] = await db
		.insert(staff)
		.values({ tenantId, name: 'Alice' })
		.returning();
	const [sb] = await db
		.insert(staff)
		.values({ tenantId, name: 'Bob' })
		.returning();
	staffA = sa;
	staffB = sb;

<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S03
	// --- Customers (tenant A) ---
	const [cx] = await db
		.insert(customers)
		.values({ tenantId, phone: '+49111000001', name: 'Customer X' })
		.returning();
	const [cy] = await db
		.insert(customers)
		.values({ tenantId, phone: '+49111000002', name: 'Customer Y' })
		.returning();
	customerX = cx;
	customerY = cy;

<<<<<<< HEAD
=======
>>>>>>> gsd/M001/S04
=======
>>>>>>> gsd/M002/S03
	// --- Staff (tenant B) — for isolation test ---
	const [sbTenantB] = await db
		.insert(staff)
		.values({ tenantId: tenantBId, name: 'Dave' })
		.returning();

	// --- Services ---
	const [s30] = await db
		.insert(services)
		.values({ tenantId, name: 'Haircut', durationMinutes: 30, price: 2500 })
		.returning();
	const [s60] = await db
		.insert(services)
		.values({ tenantId, name: 'Color', durationMinutes: 60, price: 5000 })
		.returning();
	service30 = s30;
	service60 = s60;

	// Service for tenant B
	const [sBService] = await db
		.insert(services)
		.values({ tenantId: tenantBId, name: 'Trim', durationMinutes: 30, price: 2000 })
		.returning();

	// --- Capabilities ---
	await db.insert(staffCapabilities).values([
		{ tenantId, staffId: staffA.id, serviceId: service30.id },
		{ tenantId, staffId: staffA.id, serviceId: service60.id },
		{ tenantId, staffId: staffB.id, serviceId: service30.id },
		{ tenantId: tenantBId, staffId: sbTenantB.id, serviceId: sBService.id }
	]);

	// --- Studio hours: Mon-Fri 09:00-18:00 (both tenants) ---
	const hourRows = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
		dayOfWeek: day,
		openTime: '09:00',
		closeTime: '18:00',
		isClosed: day === 0 || day === 6 // closed Sun + Sat
	}));

	await db.insert(studioHours).values(hourRows.map((h) => ({ tenantId, ...h })));
	await db.insert(studioHours).values(hourRows.map((h) => ({ tenantId: tenantBId, ...h })));

	// --- Shifts: Alice and Bob work full Monday 09:00-18:00 ---
	await db.insert(staffShifts).values([
		{ tenantId, staffId: staffA.id, dayOfWeek: 1, startTime: '09:00', endTime: '18:00' },
		{ tenantId, staffId: staffB.id, dayOfWeek: 1, startTime: '09:00', endTime: '18:00' },
		{ tenantId: tenantBId, staffId: sbTenantB.id, dayOfWeek: 1, startTime: '09:00', endTime: '18:00' }
	]);
});

afterAll(async () => {
	await cleanDb();
	await closeDb();
});

// Clean appointments before each test to avoid cross-test interference
beforeEach(async () => {
	await db.delete(appointments);
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('appointment CRUD — createAppointment', () => {
	test('create happy path: returns appointment with correct fields', async () => {
		const appt = await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'John Doe',
			customerPhone: '+491234567',
			startTime: new Date(MONDAY + 'T10:00:00Z'),
			endTime: new Date(MONDAY + 'T10:30:00Z'),
			notes: 'First visit'
		});

		expect(appt.id).toBeDefined();
		expect(appt.tenantId).toBe(tenantId);
		expect(appt.staffId).toBe(staffA.id);
		expect(appt.serviceId).toBe(service30.id);
		expect(appt.customerName).toBe('John Doe');
		expect(appt.customerPhone).toBe('+491234567');
		expect(appt.status).toBe('scheduled');
		expect(appt.bufferMinutes).toBe(0);
		expect(appt.isWalkIn).toBe(false);
		expect(appt.notes).toBe('First visit');
		expect(appt.startTime.toISOString()).toBe('2026-03-16T10:00:00.000Z');
		expect(appt.endTime.toISOString()).toBe('2026-03-16T10:30:00.000Z');
	});

	test('create with buffer: bufferMinutes stored correctly', async () => {
		const appt = await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Jane Buffer',
			startTime: new Date(MONDAY + 'T11:00:00Z'),
			endTime: new Date(MONDAY + 'T11:30:00Z'),
			bufferMinutes: 15
		});

		expect(appt.bufferMinutes).toBe(15);
		expect(appt.status).toBe('scheduled');
	});

	test('create walk-in: createWalkInReservation sets isWalkIn true', async () => {
		const appt = await createWalkInReservation(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Walk-In Guest',
			startTime: new Date(MONDAY + 'T12:00:00Z'),
			endTime: new Date(MONDAY + 'T12:30:00Z')
		});

		expect(appt.isWalkIn).toBe(true);
		expect(appt.status).toBe('scheduled');
		expect(appt.customerName).toBe('Walk-In Guest');
	});

	test('create conflict: second appointment at same time throws SlotConflictError', async () => {
		// First booking succeeds
		await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'First',
			startTime: new Date(MONDAY + 'T14:00:00Z'),
			endTime: new Date(MONDAY + 'T14:30:00Z')
		});

		// Second booking at same time → conflict
		await expect(
			createAppointment(db, tenantId, {
				staffId: staffA.id,
				serviceId: service30.id,
				customerName: 'Second',
				startTime: new Date(MONDAY + 'T14:00:00Z'),
				endTime: new Date(MONDAY + 'T14:30:00Z')
			})
		).rejects.toThrow(SlotConflictError);

		try {
			await createAppointment(db, tenantId, {
				staffId: staffA.id,
				serviceId: service30.id,
				customerName: 'Third',
				startTime: new Date(MONDAY + 'T14:00:00Z'),
				endTime: new Date(MONDAY + 'T14:30:00Z')
			});
		} catch (err) {
			expect(err).toBeInstanceOf(SlotConflictError);
			expect((err as SlotConflictError).code).toBe('SLOT_CONFLICT');
			expect((err as SlotConflictError).staffId).toBe(staffA.id);
			expect((err as SlotConflictError).date).toBe(MONDAY);
		}
	});
});

describe('appointment CRUD — concurrent booking', () => {
	test('concurrent: Promise.all with same slot — exactly one succeeds', async () => {
		const input = {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Concurrent',
			startTime: new Date(MONDAY + 'T09:00:00Z'),
			endTime: new Date(MONDAY + 'T09:30:00Z')
		};

		// Fire 3 concurrent booking attempts for the exact same slot
		const results = await Promise.allSettled([
			createAppointment(db, tenantId, { ...input, customerName: 'Racer-1' }),
			createAppointment(db, tenantId, { ...input, customerName: 'Racer-2' }),
			createAppointment(db, tenantId, { ...input, customerName: 'Racer-3' })
		]);

		const successes = results.filter((r) => r.status === 'fulfilled');
		const failures = results.filter((r) => r.status === 'rejected');

		// Exactly one must succeed
		expect(successes).toHaveLength(1);
		// The rest must fail with SlotConflictError
		expect(failures.length).toBeGreaterThanOrEqual(2);

		for (const fail of failures) {
			const err = (fail as PromiseRejectedResult).reason;
			expect(err).toBeInstanceOf(SlotConflictError);
			expect(err.code).toBe('SLOT_CONFLICT');
		}
	});
});

describe('appointment CRUD — reschedule', () => {
	test('reschedule happy path: old cancelled, new scheduled', async () => {
		const original = await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Reschedule Test',
			startTime: new Date(MONDAY + 'T10:00:00Z'),
			endTime: new Date(MONDAY + 'T10:30:00Z')
		});

		const newAppt = await rescheduleAppointment(db, tenantId, original.id, {
			startTime: new Date(MONDAY + 'T15:00:00Z'),
			endTime: new Date(MONDAY + 'T15:30:00Z')
		});

		// New appointment created
		expect(newAppt.id).not.toBe(original.id);
		expect(newAppt.status).toBe('scheduled');
		expect(newAppt.customerName).toBe('Reschedule Test');
		expect(newAppt.startTime.toISOString()).toBe('2026-03-16T15:00:00.000Z');

		// Old appointment marked cancelled
		const [old] = await db
			.select()
			.from(appointments)
			.where(eq(appointments.id, original.id));
		expect(old.status).toBe('cancelled');
	});

	test('reschedule to conflict: throws SlotConflictError, original unchanged', async () => {
		// Create two appointments
		const apptA = await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Stays',
			startTime: new Date(MONDAY + 'T11:00:00Z'),
			endTime: new Date(MONDAY + 'T11:30:00Z')
		});

		const apptB = await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Moves',
			startTime: new Date(MONDAY + 'T13:00:00Z'),
			endTime: new Date(MONDAY + 'T13:30:00Z')
		});

		// Try to reschedule B into A's slot → conflict
		await expect(
			rescheduleAppointment(db, tenantId, apptB.id, {
				startTime: new Date(MONDAY + 'T11:00:00Z'),
				endTime: new Date(MONDAY + 'T11:30:00Z')
			})
		).rejects.toThrow(SlotConflictError);

		// Original appointment B should be UNCHANGED (transaction rolled back)
		const [unchanged] = await db
			.select()
			.from(appointments)
			.where(eq(appointments.id, apptB.id));
		expect(unchanged.status).toBe('scheduled');
		expect(unchanged.startTime.toISOString()).toBe('2026-03-16T13:00:00.000Z');
	});
});

describe('appointment CRUD — cancel', () => {
	test('cancel: sets status to cancelled', async () => {
		const appt = await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Cancel Test',
			startTime: new Date(MONDAY + 'T16:00:00Z'),
			endTime: new Date(MONDAY + 'T16:30:00Z')
		});

		const cancelled = await cancelAppointment(db, tenantId, appt.id);
		expect(cancelled.status).toBe('cancelled');
		expect(cancelled.id).toBe(appt.id);
	});

	test('cancel non-existent: throws AppointmentNotFoundError', async () => {
		const fakeId = '00000000-0000-0000-0000-000000000000';

		await expect(
			cancelAppointment(db, tenantId, fakeId)
		).rejects.toThrow(AppointmentNotFoundError);

		try {
			await cancelAppointment(db, tenantId, fakeId);
		} catch (err) {
			expect((err as AppointmentNotFoundError).code).toBe('APPOINTMENT_NOT_FOUND');
		}
	});
});

describe('appointment CRUD — getAppointments', () => {
	test('get by date range: filters correctly', async () => {
		await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Monday AM',
			startTime: new Date(MONDAY + 'T09:00:00Z'),
			endTime: new Date(MONDAY + 'T09:30:00Z')
		});

		await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Monday PM',
			startTime: new Date(MONDAY + 'T15:00:00Z'),
			endTime: new Date(MONDAY + 'T15:30:00Z')
		});

		// Query only AM range
		const am = await getAppointments(db, tenantId, {
			from: new Date(MONDAY + 'T00:00:00Z'),
			to: new Date(MONDAY + 'T12:00:00Z')
		});

		expect(am.length).toBe(1);
		expect(am[0].customerName).toBe('Monday AM');

		// Query full day
		const all = await getAppointments(db, tenantId, {
			from: new Date(MONDAY + 'T00:00:00Z'),
			to: new Date(MONDAY + 'T23:59:59Z')
		});

		expect(all.length).toBe(2);
		// Sorted by startTime
		expect(all[0].customerName).toBe('Monday AM');
		expect(all[1].customerName).toBe('Monday PM');
	});
});

describe('appointment CRUD — cancelled appointments free slots', () => {
	test('cancelled appointment frees slot for rebooking', async () => {
		// Book a slot
		const appt = await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Will Cancel',
			startTime: new Date(MONDAY + 'T10:00:00Z'),
			endTime: new Date(MONDAY + 'T10:30:00Z')
		});

		// Cancel it
		await cancelAppointment(db, tenantId, appt.id);

		// Rebook the same slot → should succeed
		const rebooked = await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Rebooked',
			startTime: new Date(MONDAY + 'T10:00:00Z'),
			endTime: new Date(MONDAY + 'T10:30:00Z')
		});

		expect(rebooked.customerName).toBe('Rebooked');
		expect(rebooked.status).toBe('scheduled');
	});
});

describe('appointment CRUD — tenant isolation', () => {
	test('appointment in tenant A not visible in tenant B query', async () => {
		await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Tenant A Only',
			startTime: new Date(MONDAY + 'T09:00:00Z'),
			endTime: new Date(MONDAY + 'T09:30:00Z')
		});

		const tenantBResults = await getAppointments(db, tenantBId, {
			from: new Date(MONDAY + 'T00:00:00Z'),
			to: new Date(MONDAY + 'T23:59:59Z')
		});

		expect(tenantBResults.length).toBe(0);

		// Verify tenant A can see it
		const tenantAResults = await getAppointments(db, tenantId, {
			from: new Date(MONDAY + 'T00:00:00Z'),
			to: new Date(MONDAY + 'T23:59:59Z')
		});

		expect(tenantAResults.length).toBe(1);
		expect(tenantAResults[0].customerName).toBe('Tenant A Only');
	});
});

describe('appointment helpers', () => {
	test('hashLockKey is deterministic', () => {
		const key1 = hashLockKey('t1', 's1', '2026-03-16');
		const key2 = hashLockKey('t1', 's1', '2026-03-16');
		const key3 = hashLockKey('t1', 's1', '2026-03-17');

		expect(key1).toBe(key2); // Same inputs → same key
		expect(key1).not.toBe(key3); // Different date → different key

		// Must be a valid numeric string for PG bigint
		expect(Number(key1)).toBeGreaterThan(0);
		expect(Number.isFinite(Number(key1))).toBe(true);
	});
});
<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S03

describe('rescheduleAppointment — customerId propagation', () => {
	test('reschedule copies customerId from old appointment to new appointment', async () => {
		// Create an appointment with a customerId
		const original = await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Customer X',
			customerPhone: '+49111000001',
			customerId: customerX.id,
			startTime: new Date(MONDAY + 'T10:00:00Z'),
			endTime: new Date(MONDAY + 'T10:30:00Z')
		});

		expect(original.customerId).toBe(customerX.id);

		// Reschedule to a new time
		const rescheduled = await rescheduleAppointment(db, tenantId, original.id, {
			startTime: new Date(MONDAY + 'T16:00:00Z'),
			endTime: new Date(MONDAY + 'T16:30:00Z')
		});

		// New appointment must carry the same customerId
		expect(rescheduled.id).not.toBe(original.id);
		expect(rescheduled.customerId).toBe(customerX.id);
		expect(rescheduled.customerName).toBe('Customer X');
		expect(rescheduled.status).toBe('scheduled');
	});

	test('reschedule preserves null customerId when original has none', async () => {
		// Create an appointment without customerId (walk-in scenario)
		const original = await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Walk-In',
			startTime: new Date(MONDAY + 'T10:00:00Z'),
			endTime: new Date(MONDAY + 'T10:30:00Z')
		});

		expect(original.customerId).toBeNull();

		const rescheduled = await rescheduleAppointment(db, tenantId, original.id, {
			startTime: new Date(MONDAY + 'T17:00:00Z'),
			endTime: new Date(MONDAY + 'T17:30:00Z')
		});

		expect(rescheduled.customerId).toBeNull();
	});
});

describe('getAppointments — customerId filter', () => {
	test('filters appointments by customerId, returning only matching customer', async () => {
		// Create appointments for two different customers
		await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Customer X',
			customerId: customerX.id,
			startTime: new Date(MONDAY + 'T09:00:00Z'),
			endTime: new Date(MONDAY + 'T09:30:00Z')
		});

		await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Customer X Again',
			customerId: customerX.id,
			startTime: new Date(MONDAY + 'T11:00:00Z'),
			endTime: new Date(MONDAY + 'T11:30:00Z')
		});

		await createAppointment(db, tenantId, {
			staffId: staffB.id,
			serviceId: service30.id,
			customerName: 'Customer Y',
			customerId: customerY.id,
			startTime: new Date(MONDAY + 'T10:00:00Z'),
			endTime: new Date(MONDAY + 'T10:30:00Z')
		});

		// Filter by customerX → should return 2 appointments
		const xAppts = await getAppointments(db, tenantId, { customerId: customerX.id });
		expect(xAppts).toHaveLength(2);
		expect(xAppts.every((a) => a.customerId === customerX.id)).toBe(true);
		// Sorted by startTime
		expect(xAppts[0].customerName).toBe('Customer X');
		expect(xAppts[1].customerName).toBe('Customer X Again');

		// Filter by customerY → should return 1 appointment
		const yAppts = await getAppointments(db, tenantId, { customerId: customerY.id });
		expect(yAppts).toHaveLength(1);
		expect(yAppts[0].customerId).toBe(customerY.id);
		expect(yAppts[0].customerName).toBe('Customer Y');
	});

	test('customerId filter with no matches returns empty array', async () => {
		const fakeCustomerId = '00000000-0000-0000-0000-999999999999';

		await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Someone Else',
			customerId: customerX.id,
			startTime: new Date(MONDAY + 'T09:00:00Z'),
			endTime: new Date(MONDAY + 'T09:30:00Z')
		});

		const results = await getAppointments(db, tenantId, { customerId: fakeCustomerId });
		expect(results).toHaveLength(0);
	});

	test('without customerId filter, all appointments returned', async () => {
		await createAppointment(db, tenantId, {
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Customer X',
			customerId: customerX.id,
			startTime: new Date(MONDAY + 'T09:00:00Z'),
			endTime: new Date(MONDAY + 'T09:30:00Z')
		});

		await createAppointment(db, tenantId, {
			staffId: staffB.id,
			serviceId: service30.id,
			customerName: 'Customer Y',
			customerId: customerY.id,
			startTime: new Date(MONDAY + 'T10:00:00Z'),
			endTime: new Date(MONDAY + 'T10:30:00Z')
		});

		// No customerId filter → both returned
		const all = await getAppointments(db, tenantId);
		expect(all).toHaveLength(2);
	});
});
<<<<<<< HEAD
=======
>>>>>>> gsd/M001/S04
=======
>>>>>>> gsd/M002/S03
