/**
 * Integration tests for the scheduling engine — slot computation.
 *
 * Tests exercise `getAvailableSlots()` against a real PostgreSQL database,
 * covering all five constraint layers: studio hours, holidays, staff shifts,
 * existing bookings (with buffer time), and walk-in reservations.
 */
import { and, eq } from 'drizzle-orm';
import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { db, cleanDb, closeDb } from './setup';
import {
	tenants,
	staff,
	studioHours,
	services,
	staffCapabilities,
	staffShifts,
	appointments
} from '../schema/index';

import { getAvailableSlots } from '../../../../apps/web/src/lib/server/scheduling/index';
import { addHoliday } from '../../../../apps/web/src/lib/server/hours/index';

// ---------------------------------------------------------------------------
// Seed data holders
// ---------------------------------------------------------------------------

let tenantId: string;
let staffA: { id: string }; // Full-day shift 09:00-18:00
let staffB: { id: string }; // Split shift 09:00-12:00, 14:00-18:00
let staffNoShifts: { id: string }; // No shifts configured
let service30: { id: string }; // 30-minute service
let service120: { id: string }; // 120-minute (2-hour) service

// A Monday date in UTC (day-of-week = 1). 2026-03-16 is a Monday.
const MONDAY = '2026-03-16';
// A Sunday date in UTC (day-of-week = 0). 2026-03-15 is a Sunday.
const SUNDAY = '2026-03-15';
// A holiday date (also a Monday for consistency)
const HOLIDAY_DATE = '2026-03-23';

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

beforeAll(async () => {
	await cleanDb();

	// --- Tenant ---
	const [t] = await db
		.insert(tenants)
		.values({ name: 'Scheduling-Test', slug: 'scheduling-test' })
		.returning();
	tenantId = t.id;

	// --- Staff ---
	const [sa] = await db
		.insert(staff)
		.values({ tenantId, name: 'Alice' })
		.returning();
	const [sb] = await db
		.insert(staff)
		.values({ tenantId, name: 'Bob' })
		.returning();
	const [sc] = await db
		.insert(staff)
		.values({ tenantId, name: 'Carol-NoShifts' })
		.returning();
	staffA = sa;
	staffB = sb;
	staffNoShifts = sc;

	// --- Services ---
	const [s30] = await db
		.insert(services)
		.values({ tenantId, name: 'Haircut', durationMinutes: 30, price: 2500 })
		.returning();
	const [s120] = await db
		.insert(services)
		.values({ tenantId, name: 'Full Treatment', durationMinutes: 120, price: 8000 })
		.returning();
	service30 = s30;
	service120 = s120;

	// --- Capabilities: Alice can do both, Bob can only do Haircut ---
	await db.insert(staffCapabilities).values([
		{ tenantId, staffId: staffA.id, serviceId: service30.id },
		{ tenantId, staffId: staffA.id, serviceId: service120.id },
		{ tenantId, staffId: staffB.id, serviceId: service30.id }
	]);

	// --- Studio hours: Mon-Fri 09:00-18:00, Sat 09:00-14:00, Sun closed ---
	await db.insert(studioHours).values([
		{ tenantId, dayOfWeek: 0, openTime: '00:00', closeTime: '00:00', isClosed: true }, // Sunday
		{ tenantId, dayOfWeek: 1, openTime: '09:00', closeTime: '18:00', isClosed: false }, // Monday
		{ tenantId, dayOfWeek: 2, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId, dayOfWeek: 3, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId, dayOfWeek: 4, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId, dayOfWeek: 5, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId, dayOfWeek: 6, openTime: '09:00', closeTime: '14:00', isClosed: false } // Saturday
	]);

	// --- Shifts ---
	// Alice: full day Mon shift 09:00-18:00
	// Bob: split shifts Mon 09:00-12:00 and 14:00-18:00
	await db.insert(staffShifts).values([
		{ tenantId, staffId: staffA.id, dayOfWeek: 1, startTime: '09:00', endTime: '18:00' },
		{ tenantId, staffId: staffB.id, dayOfWeek: 1, startTime: '09:00', endTime: '12:00' },
		{ tenantId, staffId: staffB.id, dayOfWeek: 1, startTime: '14:00', endTime: '18:00' }
	]);
	// Carol has NO shifts (intentionally)

	// --- Holiday ---
	await addHoliday(db, tenantId, { date: HOLIDAY_DATE, name: 'Test Holiday', isClosed: true });
});

afterAll(async () => {
	await cleanDb();
	await closeDb();
});

// ---------------------------------------------------------------------------
// Helper — extract HH:MM from a UTC Date
// ---------------------------------------------------------------------------
function hhmm(d: Date): string {
	return d.toISOString().slice(11, 16);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('scheduling engine — getAvailableSlots', () => {
	// 1. Basic slot generation
	test('generates correct 15-min interval slots for a 30-min service within a full-day shift', async () => {
		const slots = await getAvailableSlots(db, tenantId, MONDAY, service30.id, staffA.id);

		// Studio 09:00-18:00, shift 09:00-18:00, 30-min service
		// First slot: 09:00-09:30, last slot: 17:30-18:00
		// Slots at 09:00, 09:15, 09:30, ..., 17:30 → (17:30-09:00)/15 + 1 = 35 slots
		expect(slots.length).toBe(35);
		expect(hhmm(slots[0].startTime)).toBe('09:00');
		expect(hhmm(slots[0].endTime)).toBe('09:30');
		expect(hhmm(slots[slots.length - 1].startTime)).toBe('17:30');
		expect(hhmm(slots[slots.length - 1].endTime)).toBe('18:00');

		// All slots belong to staffA
		expect(slots.every((s) => s.staffId === staffA.id)).toBe(true);
	});

	// 2. Holiday closure
	test('returns empty slots on a closed holiday', async () => {
		const slots = await getAvailableSlots(db, tenantId, HOLIDAY_DATE);
		expect(slots).toEqual([]);
	});

	// 3. Studio closed day
	test('returns empty slots on a studio-closed day (Sunday)', async () => {
		const slots = await getAvailableSlots(db, tenantId, SUNDAY);
		expect(slots).toEqual([]);
	});

	// 4. Shift boundary — last slot respects service duration
	test('last slot starts at shift-end minus service duration', async () => {
		// Bob's morning shift ends at 12:00, 30-min service
		// Last slot should be 11:30 (11:30 + 30 = 12:00), NOT 11:45
		const slots = await getAvailableSlots(db, tenantId, MONDAY, service30.id, staffB.id);

		// Bob has two shifts: 09:00-12:00 and 14:00-18:00
		// Morning: 09:00..11:30 → (11:30-09:00)/15 + 1 = 11 slots
		// Afternoon: 14:00..17:30 → (17:30-14:00)/15 + 1 = 15 slots
		// Total = 26
		const morningSlots = slots.filter((s) => hhmm(s.startTime) < '12:00');
		const lastMorning = morningSlots[morningSlots.length - 1];
		expect(hhmm(lastMorning.startTime)).toBe('11:30');
		expect(hhmm(lastMorning.endTime)).toBe('12:00');

		// Verify no slot at 11:45 (would extend to 12:15, past shift end)
		expect(slots.find((s) => hhmm(s.startTime) === '11:45')).toBeUndefined();
	});

	// 5. Split shifts — gap between shifts has no slots, 2-hour service can't span gap
	test('split shifts: no slots in gap, long service cannot span break', async () => {
		// Bob: 09:00-12:00 and 14:00-18:00 — 2h gap in between
		const slots30 = await getAvailableSlots(db, tenantId, MONDAY, service30.id, staffB.id);

		// No 30-min slot should start in the 12:00-14:00 gap
		const gapSlots = slots30.filter(
			(s) => hhmm(s.startTime) >= '12:00' && hhmm(s.startTime) < '14:00'
		);
		expect(gapSlots).toEqual([]);

		// 2-hour service with Bob: morning shift is only 3h (09:00-12:00)
		// Slots: 09:00, 09:15, 09:30, 09:45, 10:00 (10:00+120=12:00) → 5 morning slots
		// Afternoon: 14:00..16:00 → (16:00-14:00)/15 + 1 = 9 afternoon slots
		// Total = 14
		const slots120 = await getAvailableSlots(db, tenantId, MONDAY, service120.id, staffB.id);

		const lastMorning120 = slots120
			.filter((s) => hhmm(s.startTime) < '12:00')
			.pop();
		expect(hhmm(lastMorning120!.startTime)).toBe('10:00');
		expect(hhmm(lastMorning120!.endTime)).toBe('12:00');

		// 10:15 would end at 12:15 — past shift end, should not exist
		expect(slots120.find((s) => hhmm(s.startTime) === '10:15')).toBeUndefined();

		// No slot that spans the gap (e.g. 11:00 → 13:00 or 12:00 → 14:00)
		const spanningGap = slots120.filter(
			(s) => hhmm(s.startTime) >= '10:15' && hhmm(s.startTime) < '14:00'
		);
		expect(spanningGap).toEqual([]);
	});

	// 6. Buffer time blocks extended window
	test('existing appointment with buffer blocks the correct window', async () => {
		// Insert appointment 10:00-10:30 with 15-min buffer for Alice on MONDAY
		const apptStart = new Date(MONDAY + 'T10:00:00Z');
		const apptEnd = new Date(MONDAY + 'T10:30:00Z');

		await db.insert(appointments).values({
			tenantId,
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Buffer-Test',
			startTime: apptStart,
			endTime: apptEnd,
			bufferMinutes: 15,
			status: 'scheduled'
		});

		const slots = await getAvailableSlots(db, tenantId, MONDAY, service30.id, staffA.id);

		// Occupied window: [10:00, 10:45) (10:30 + 15 buffer)
		// A 30-min service slot is blocked if [slotStart, slotStart+30) overlaps [10:00, 10:45)
		// Blocked starts: 09:30 (09:30+30=10:00..nope, 10:00 is not < 10:00), let me think:
		// slot [09:30, 10:00) does NOT overlap [10:00, 10:45): 10:00 > 10:00? No, 10:00 is not > 10:00 → no overlap
		// slot [09:45, 10:15) overlaps [10:00, 10:45): 09:45 < 10:45 AND 10:15 > 10:00 → YES
		// slot [10:00, 10:30) overlaps → YES
		// slot [10:15, 10:45) overlaps → YES
		// slot [10:30, 11:00) overlaps [10:00, 10:45): 10:30 < 10:45 AND 11:00 > 10:00 → YES
		// slot [10:45, 11:15) overlaps: 10:45 < 10:45? No → NOT blocked

		// So blocked: 09:45, 10:00, 10:15, 10:30 (4 slots)
		expect(slots.find((s) => hhmm(s.startTime) === '09:45')).toBeUndefined();
		expect(slots.find((s) => hhmm(s.startTime) === '10:00')).toBeUndefined();
		expect(slots.find((s) => hhmm(s.startTime) === '10:15')).toBeUndefined();
		expect(slots.find((s) => hhmm(s.startTime) === '10:30')).toBeUndefined();

		// These should still be available
		expect(slots.find((s) => hhmm(s.startTime) === '09:30')).toBeDefined();
		expect(slots.find((s) => hhmm(s.startTime) === '10:45')).toBeDefined();

		// Clean up appointment for subsequent tests
		await db.delete(appointments).where(
			and(
				eq(appointments.tenantId, tenantId),
				eq(appointments.staffId, staffA.id),
				eq(appointments.customerName, 'Buffer-Test')
			)
		);
	});

	// 7. Cancelled appointment does NOT block slots
	test('cancelled appointment does not block slots', async () => {
		const apptStart = new Date(MONDAY + 'T11:00:00Z');
		const apptEnd = new Date(MONDAY + 'T11:30:00Z');

		await db.insert(appointments).values({
			tenantId,
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Cancelled-Test',
			startTime: apptStart,
			endTime: apptEnd,
			bufferMinutes: 0,
			status: 'cancelled'
		});

		const slots = await getAvailableSlots(db, tenantId, MONDAY, service30.id, staffA.id);

		// 11:00 should still be available because appointment is cancelled
		expect(slots.find((s) => hhmm(s.startTime) === '11:00')).toBeDefined();
		expect(slots.find((s) => hhmm(s.startTime) === '11:15')).toBeDefined();

		await db.delete(appointments).where(
			and(
				eq(appointments.tenantId, tenantId),
				eq(appointments.staffId, staffA.id),
				eq(appointments.customerName, 'Cancelled-Test')
			)
		);
	});

	// 8. Walk-in reservation blocks slots same as regular
	test('walk-in appointment blocks slots identically to regular', async () => {
		const apptStart = new Date(MONDAY + 'T15:00:00Z');
		const apptEnd = new Date(MONDAY + 'T15:30:00Z');

		await db.insert(appointments).values({
			tenantId,
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'Walk-In Customer',
			startTime: apptStart,
			endTime: apptEnd,
			bufferMinutes: 0,
			status: 'scheduled',
			isWalkIn: true
		});

		const slots = await getAvailableSlots(db, tenantId, MONDAY, service30.id, staffA.id);

		// Walk-in at 15:00-15:30 blocks [15:00, 15:30)
		// Blocked: slots whose [start, start+30) overlaps [15:00, 15:30)
		// 14:45 → [14:45, 15:15) overlaps → blocked
		// 15:00 → [15:00, 15:30) overlaps → blocked
		// 15:15 → [15:15, 15:45) overlaps → blocked (15:15 < 15:30)
		expect(slots.find((s) => hhmm(s.startTime) === '15:00')).toBeUndefined();

		// 15:30 → [15:30, 16:00) does not overlap [15:00, 15:30): 15:30 < 15:30? No → available
		expect(slots.find((s) => hhmm(s.startTime) === '15:30')).toBeDefined();

		await db.delete(appointments).where(
			and(
				eq(appointments.tenantId, tenantId),
				eq(appointments.staffId, staffA.id),
				eq(appointments.customerName, 'Walk-In Customer')
			)
		);
	});

	// 9. Multi-staff: returns slots for multiple staff members
	test('returns slots for multiple staff members when no staffId filter', async () => {
		const slots = await getAvailableSlots(db, tenantId, MONDAY, service30.id);

		// service30 → Alice and Bob both have capability
		const staffIds = [...new Set(slots.map((s) => s.staffId))];
		expect(staffIds).toContain(staffA.id);
		expect(staffIds).toContain(staffB.id);

		// Carol has no shifts → should not appear
		expect(staffIds).not.toContain(staffNoShifts.id);

		// Slots should be sorted by startTime, then staffId
		for (let i = 1; i < slots.length; i++) {
			const prev = slots[i - 1];
			const curr = slots[i];
			const timeDiff = curr.startTime.getTime() - prev.startTime.getTime();
			if (timeDiff === 0) {
				expect(curr.staffId.localeCompare(prev.staffId)).toBeGreaterThanOrEqual(0);
			} else {
				expect(timeDiff).toBeGreaterThan(0);
			}
		}
	});

	// 10. Service filter: serviceId filters to capable staff
	test('serviceId filter returns only staff with that capability', async () => {
		// service120 (Full Treatment) — only Alice has capability
		const slots = await getAvailableSlots(db, tenantId, MONDAY, service120.id);

		const staffIds = [...new Set(slots.map((s) => s.staffId))];
		expect(staffIds).toEqual([staffA.id]);

		// Bob should not appear (no capability for service120)
		expect(staffIds).not.toContain(staffB.id);
	});

	// 11. Staff filter: staffId returns only that staff member's slots
	test('staffId filter returns only that staff member slots', async () => {
		const slots = await getAvailableSlots(db, tenantId, MONDAY, undefined, staffB.id);

		expect(slots.length).toBeGreaterThan(0);
		expect(slots.every((s) => s.staffId === staffB.id)).toBe(true);
	});

	// 12. No shifts configured: staff with no shifts gets no slots
	test('staff with no shifts produces no slots', async () => {
		const slots = await getAvailableSlots(db, tenantId, MONDAY, undefined, staffNoShifts.id);
		expect(slots).toEqual([]);
	});

	// 13. no_show appointment does NOT block slots
	test('no_show appointment does not block slots', async () => {
		const apptStart = new Date(MONDAY + 'T16:00:00Z');
		const apptEnd = new Date(MONDAY + 'T16:30:00Z');

		await db.insert(appointments).values({
			tenantId,
			staffId: staffA.id,
			serviceId: service30.id,
			customerName: 'NoShow-Test',
			startTime: apptStart,
			endTime: apptEnd,
			bufferMinutes: 0,
			status: 'no_show'
		});

		const slots = await getAvailableSlots(db, tenantId, MONDAY, service30.id, staffA.id);
		expect(slots.find((s) => hhmm(s.startTime) === '16:00')).toBeDefined();

		await db.delete(appointments).where(
			and(
				eq(appointments.tenantId, tenantId),
				eq(appointments.staffId, staffA.id),
				eq(appointments.customerName, 'NoShow-Test')
			)
		);
	});
});
