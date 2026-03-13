/**
 * Integration tests for the staff shifts & availability service layer.
 *
 * These tests import from `apps/web/src/lib/server/shifts/index.ts`.
 * They will fail with import errors until T03 creates the service layer.
 * Once the service layer exists, these tests exercise shift CRUD,
 * the isStaffAvailable() composite query, and tenant isolation.
 */
import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { db, cleanDb, closeDb } from './setup';
import { tenants, staff, studioHours } from '../schema/index';

// This import will fail until T03 creates the shifts service layer
import {
	getStaffShifts,
	setStaffShifts,
	getAllShifts,
	isStaffAvailable
} from '../../../../apps/web/src/lib/server/shifts/index';

// Re-import hours layer for holiday setup in isStaffAvailable tests
import { addHoliday } from '../../../../apps/web/src/lib/server/hours/index';

// InvalidReferenceError used by shifts layer for FK violations
import { InvalidReferenceError } from '../../../../apps/web/src/lib/server/staff/index';

let tenantA: { id: string };
let tenantB: { id: string };
let staffA1: { id: string }; // Staff member in tenantA
let staffA2: { id: string }; // Second staff member in tenantA (no shifts)
let staffB1: { id: string }; // Staff member in tenantB

beforeAll(async () => {
	await cleanDb();

	// --- Tenants ---
	const [a] = await db
		.insert(tenants)
		.values({ name: 'Shifts-Test Alpha', slug: 'shifts-alpha' })
		.returning();
	const [b] = await db
		.insert(tenants)
		.values({ name: 'Shifts-Test Beta', slug: 'shifts-beta' })
		.returning();

	tenantA = a;
	tenantB = b;

	// --- Staff (needed as FK targets for shifts) ---
	const [sa1] = await db
		.insert(staff)
		.values({ tenantId: tenantA.id, name: 'Shift-Anna Alpha' })
		.returning();
	const [sa2] = await db
		.insert(staff)
		.values({ tenantId: tenantA.id, name: 'Shift-Boris Alpha' })
		.returning();
	const [sb1] = await db
		.insert(staff)
		.values({ tenantId: tenantB.id, name: 'Shift-Clara Beta' })
		.returning();

	staffA1 = sa1;
	staffA2 = sa2;
	staffB1 = sb1;

	// --- Studio hours for tenantA (Mon-Fri 09:00-18:00, Sat 09:00-14:00, Sun closed) ---
	await db.insert(studioHours).values([
		{ tenantId: tenantA.id, dayOfWeek: 0, openTime: '00:00', closeTime: '00:00', isClosed: true },
		{ tenantId: tenantA.id, dayOfWeek: 1, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId: tenantA.id, dayOfWeek: 2, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId: tenantA.id, dayOfWeek: 3, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId: tenantA.id, dayOfWeek: 4, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId: tenantA.id, dayOfWeek: 5, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId: tenantA.id, dayOfWeek: 6, openTime: '09:00', closeTime: '14:00', isClosed: false }
	]);
	// tenantB has NO studio hours (empty tenant — used to test isStaffAvailable edge case)
});

afterAll(async () => {
	await cleanDb();
	await closeDb();
});

describe('getStaffShifts', () => {
	beforeAll(async () => {
		// Set shifts for staffA1: Mon-Fri 09:00-18:00
		const shifts = [1, 2, 3, 4, 5].map((day) => ({
			dayOfWeek: day,
			startTime: '09:00',
			endTime: '18:00'
		}));
		await setStaffShifts(db, tenantA.id, staffA1.id, shifts);
	});

	test('returns shifts for one staff member', async () => {
		const result = await getStaffShifts(db, tenantA.id, staffA1.id);

		expect(result.length).toBe(5);
		expect(result.every((s) => s.staffId === staffA1.id)).toBe(true);
		expect(result.every((s) => s.tenantId === tenantA.id)).toBe(true);
	});

	test('returns empty array for staff with no shifts', async () => {
		const result = await getStaffShifts(db, tenantA.id, staffA2.id);
		expect(result).toHaveLength(0);
	});
});

describe('setStaffShifts', () => {
	test('sets shifts for a staff member and returns new rows', async () => {
		const shifts = [
			{ dayOfWeek: 1, startTime: '10:00', endTime: '19:00' },
			{ dayOfWeek: 2, startTime: '10:00', endTime: '19:00' }
		];

		const result = await setStaffShifts(db, tenantA.id, staffA2.id, shifts);

		expect(result).toHaveLength(2);
		expect(result[0].staffId).toBe(staffA2.id);
		expect(result[0].tenantId).toBe(tenantA.id);
	});

	test('overwrites existing shifts completely', async () => {
		// First set
		await setStaffShifts(db, tenantA.id, staffA2.id, [
			{ dayOfWeek: 1, startTime: '08:00', endTime: '16:00' }
		]);

		// Overwrite with different shifts
		const newShifts = [
			{ dayOfWeek: 3, startTime: '12:00', endTime: '20:00' },
			{ dayOfWeek: 4, startTime: '12:00', endTime: '20:00' }
		];
		await setStaffShifts(db, tenantA.id, staffA2.id, newShifts);

		const result = await getStaffShifts(db, tenantA.id, staffA2.id);
		expect(result).toHaveLength(2);
		// Old Monday shift should be gone
		expect(result.find((s) => s.dayOfWeek === 1)).toBeUndefined();
		expect(result.find((s) => s.dayOfWeek === 3)).toBeDefined();
	});

	test('supports multiple shifts per day (split shifts)', async () => {
		const splitShifts = [
			{ dayOfWeek: 1, startTime: '09:00', endTime: '12:00' },
			{ dayOfWeek: 1, startTime: '14:00', endTime: '18:00' }
		];

		const result = await setStaffShifts(db, tenantA.id, staffA2.id, splitShifts);

		expect(result).toHaveLength(2);
		const mondayShifts = result.filter((s) => s.dayOfWeek === 1);
		expect(mondayShifts).toHaveLength(2);
	});

	test('throws InvalidReferenceError for non-existent staffId', async () => {
		const fakeStaffId = '00000000-0000-0000-0000-000000000000';

		await expect(
			setStaffShifts(db, tenantA.id, fakeStaffId, [
				{ dayOfWeek: 1, startTime: '09:00', endTime: '18:00' }
			])
		).rejects.toThrow(InvalidReferenceError);
	});
});

describe('getAllShifts', () => {
	test('returns all shifts for the tenant', async () => {
		const result = await getAllShifts(db, tenantA.id);

		expect(result.length).toBeGreaterThanOrEqual(1);
		expect(result.every((s) => s.tenantId === tenantA.id)).toBe(true);
	});
});

describe('isStaffAvailable', () => {
	beforeAll(async () => {
		// Reset staffA1 shifts to a known state for availability tests:
		// Mon-Fri 09:00-18:00 full day
		const fullShifts = [1, 2, 3, 4, 5].map((day) => ({
			dayOfWeek: day,
			startTime: '09:00',
			endTime: '18:00'
		}));
		await setStaffShifts(db, tenantA.id, staffA1.id, fullShifts);

		// Set staffA2 with split shifts on Wednesday (day 3): 09:00-12:00 and 14:00-18:00
		await setStaffShifts(db, tenantA.id, staffA2.id, [
			{ dayOfWeek: 3, startTime: '09:00', endTime: '12:00' },
			{ dayOfWeek: 3, startTime: '14:00', endTime: '18:00' }
		]);

		// Add a holiday for isStaffAvailable tests
		await addHoliday(db, tenantA.id, {
			date: '2026-04-06', // a Monday
			name: 'Ostermontag',
			isClosed: true
		});
	});

	test('returns true when studio open + no holiday + staff has covering shift', async () => {
		// 2026-03-16 is a Monday (day 1), studio open, staffA1 works Mon 09-18
		const result = await isStaffAvailable(
			db,
			tenantA.id,
			staffA1.id,
			'2026-03-16',
			'10:00',
			'11:00'
		);
		expect(result).toBe(true);
	});

	test('returns false when studio is closed on that day (Sunday)', async () => {
		// 2026-03-15 is a Sunday (day 0), studio closed
		const result = await isStaffAvailable(
			db,
			tenantA.id,
			staffA1.id,
			'2026-03-15',
			'10:00',
			'11:00'
		);
		expect(result).toBe(false);
	});

	test('returns false when date is a holiday', async () => {
		// 2026-04-06 is Ostermontag, a Monday but marked as holiday
		const result = await isStaffAvailable(
			db,
			tenantA.id,
			staffA1.id,
			'2026-04-06',
			'10:00',
			'11:00'
		);
		expect(result).toBe(false);
	});

	test('returns false when staff has no shift on that day', async () => {
		// 2026-03-21 is a Saturday (day 6), staffA1 only has Mon-Fri shifts
		const result = await isStaffAvailable(
			db,
			tenantA.id,
			staffA1.id,
			'2026-03-21',
			'10:00',
			'11:00'
		);
		expect(result).toBe(false);
	});

	test('returns false when requested time is outside shift hours', async () => {
		// 2026-03-16 is a Monday, staffA1 works 09-18, requesting 07:00-08:00
		const result = await isStaffAvailable(
			db,
			tenantA.id,
			staffA1.id,
			'2026-03-16',
			'07:00',
			'08:00'
		);
		expect(result).toBe(false);
	});

	test('returns true for split shift coverage (request within one segment)', async () => {
		// 2026-03-18 is a Wednesday (day 3), staffA2 has split: 09-12, 14-18
		// Request 10:00-11:00 falls within the morning segment
		const result = await isStaffAvailable(
			db,
			tenantA.id,
			staffA2.id,
			'2026-03-18',
			'10:00',
			'11:00'
		);
		expect(result).toBe(true);
	});

	test('returns false when requested time spans a gap in split shifts', async () => {
		// 2026-03-18 is a Wednesday, staffA2 has split: 09-12, 14-18
		// Request 12:00-14:00 spans the gap between shifts
		const result = await isStaffAvailable(
			db,
			tenantA.id,
			staffA2.id,
			'2026-03-18',
			'12:00',
			'14:00'
		);
		expect(result).toBe(false);
	});

	test('returns false when no studio hours exist (empty tenant)', async () => {
		// tenantB has no studio hours and staffB1 has no shifts
		// Set a shift for staffB1 so the only missing piece is studio hours
		await setStaffShifts(db, tenantB.id, staffB1.id, [
			{ dayOfWeek: 1, startTime: '09:00', endTime: '18:00' }
		]);

		// 2026-03-16 is a Monday, but tenantB has no studio hours
		const result = await isStaffAvailable(
			db,
			tenantB.id,
			staffB1.id,
			'2026-03-16',
			'10:00',
			'11:00'
		);
		expect(result).toBe(false);
	});
});

describe('tenant isolation (shifts)', () => {
	beforeAll(async () => {
		// Ensure staffB1 has a shift
		await setStaffShifts(db, tenantB.id, staffB1.id, [
			{ dayOfWeek: 2, startTime: '10:00', endTime: '17:00' }
		]);
	});

	test('tenantA and tenantB shifts are fully isolated', async () => {
		const shiftsA = await getAllShifts(db, tenantA.id);
		const shiftsB = await getAllShifts(db, tenantB.id);

		expect(shiftsA.every((s) => s.tenantId === tenantA.id)).toBe(true);
		expect(shiftsB.every((s) => s.tenantId === tenantB.id)).toBe(true);

		// staffB1 shifts should not appear in tenantA
		const staffIdsA = shiftsA.map((s) => s.staffId);
		expect(staffIdsA).not.toContain(staffB1.id);

		// staffA1 shifts should not appear in tenantB
		const staffIdsB = shiftsB.map((s) => s.staffId);
		expect(staffIdsB).not.toContain(staffA1.id);
	});

	test('getStaffShifts returns empty for staff queried from wrong tenant', async () => {
		// staffA1 belongs to tenantA, query from tenantB
		const result = await getStaffShifts(db, tenantB.id, staffA1.id);
		expect(result).toHaveLength(0);
	});
});
