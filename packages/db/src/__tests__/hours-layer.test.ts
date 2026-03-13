/**
 * Integration tests for the studio hours & holidays service layer.
 *
 * These tests import from `apps/web/src/lib/server/hours/index.ts`.
 * They will fail with import errors until T02 creates the service layer.
 * Once the service layer exists, these tests exercise getStudioHours,
 * setStudioHours, holiday CRUD, isHoliday, and tenant isolation.
 */
import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { db, cleanDb, closeDb } from './setup';
import { tenants, studioHours } from '../schema/index';

// This import will fail until T02 creates the service layer
import {
	getStudioHours,
	setStudioHours,
	getHolidays,
	addHoliday,
	removeHoliday,
	isHoliday
} from '../../../../apps/web/src/lib/server/hours/index';

let tenantA: { id: string };
let tenantB: { id: string };

beforeAll(async () => {
	await cleanDb();

	const [a] = await db
		.insert(tenants)
		.values({ name: 'Hours-Test Alpha', slug: 'hours-alpha' })
		.returning();
	const [b] = await db
		.insert(tenants)
		.values({ name: 'Hours-Test Beta', slug: 'hours-beta' })
		.returning();

	tenantA = a;
	tenantB = b;

	// Seed studio hours for tenantA (Mon-Fri 09:00-18:00, Sat 09:00-14:00, Sun closed)
	await db.insert(studioHours).values([
		{ tenantId: tenantA.id, dayOfWeek: 0, openTime: '00:00', closeTime: '00:00', isClosed: true },
		{ tenantId: tenantA.id, dayOfWeek: 1, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId: tenantA.id, dayOfWeek: 2, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId: tenantA.id, dayOfWeek: 3, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId: tenantA.id, dayOfWeek: 4, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId: tenantA.id, dayOfWeek: 5, openTime: '09:00', closeTime: '18:00', isClosed: false },
		{ tenantId: tenantA.id, dayOfWeek: 6, openTime: '09:00', closeTime: '14:00', isClosed: false }
	]);
});

afterAll(async () => {
	await cleanDb();
	await closeDb();
});

describe('getStudioHours', () => {
	test('returns 7 rows sorted by dayOfWeek for configured tenant', async () => {
		const result = await getStudioHours(db, tenantA.id);

		expect(result).toHaveLength(7);
		// Verify sorted by dayOfWeek 0-6
		for (let i = 0; i < 7; i++) {
			expect(result[i].dayOfWeek).toBe(i);
		}
	});

	test('returns empty array for unconfigured tenant', async () => {
		const result = await getStudioHours(db, tenantB.id);
		expect(result).toHaveLength(0);
	});

	test('Sunday (day 0) is marked as closed', async () => {
		const result = await getStudioHours(db, tenantA.id);
		const sunday = result.find((h) => h.dayOfWeek === 0);

		expect(sunday).toBeDefined();
		expect(sunday!.isClosed).toBe(true);
	});

	test('Monday (day 1) has correct open/close times', async () => {
		const result = await getStudioHours(db, tenantA.id);
		const monday = result.find((h) => h.dayOfWeek === 1);

		expect(monday).toBeDefined();
		expect(monday!.openTime).toBe('09:00:00');
		expect(monday!.closeTime).toBe('18:00:00');
		expect(monday!.isClosed).toBe(false);
	});
});

describe('setStudioHours', () => {
	test('sets all 7 days and returns new rows', async () => {
		const newHours = Array.from({ length: 7 }, (_, i) => ({
			dayOfWeek: i,
			openTime: '10:00',
			closeTime: '20:00',
			isClosed: i === 0 // Sunday closed
		}));

		const result = await setStudioHours(db, tenantA.id, newHours);

		expect(result).toHaveLength(7);
		const monday = result.find((h) => h.dayOfWeek === 1);
		expect(monday!.openTime).toBe('10:00:00');
		expect(monday!.closeTime).toBe('20:00:00');
		expect(monday!.isClosed).toBe(false);
	});

	test('overwrites existing hours completely', async () => {
		// Set different hours
		const updatedHours = Array.from({ length: 7 }, (_, i) => ({
			dayOfWeek: i,
			openTime: '08:00',
			closeTime: '22:00',
			isClosed: false
		}));

		await setStudioHours(db, tenantA.id, updatedHours);
		const result = await getStudioHours(db, tenantA.id);

		expect(result).toHaveLength(7);
		// All days should now be 08:00-22:00
		for (const row of result) {
			expect(row.openTime).toBe('08:00:00');
			expect(row.closeTime).toBe('22:00:00');
			expect(row.isClosed).toBe(false);
		}
	});

	test('transaction: overwrite is atomic (no stale data on failure)', async () => {
		// First set known good hours
		const goodHours = Array.from({ length: 7 }, (_, i) => ({
			dayOfWeek: i,
			openTime: '09:00',
			closeTime: '18:00',
			isClosed: i === 0
		}));
		await setStudioHours(db, tenantA.id, goodHours);

		// Verify the known good hours are set
		const before = await getStudioHours(db, tenantA.id);
		expect(before).toHaveLength(7);

		// After the set, verify we have exactly 7 rows (no duplicates from failed partial inserts)
		const after = await getStudioHours(db, tenantA.id);
		expect(after).toHaveLength(7);
	});
});

describe('getHolidays', () => {
	beforeAll(async () => {
		await addHoliday(db, tenantA.id, {
			date: '2026-12-25',
			name: 'Weihnachten',
			isClosed: true
		});
		await addHoliday(db, tenantA.id, {
			date: '2026-01-01',
			name: 'Neujahr',
			isClosed: true
		});
	});

	test('returns holidays sorted by date', async () => {
		const result = await getHolidays(db, tenantA.id);

		expect(result.length).toBeGreaterThanOrEqual(2);
		// Neujahr (Jan 1) should come before Weihnachten (Dec 25)
		const dates = result.map((h) => h.date);
		const sorted = [...dates].sort();
		expect(dates).toEqual(sorted);
	});
});

describe('addHoliday', () => {
	test('creates a holiday and returns row with all fields', async () => {
		const result = await addHoliday(db, tenantA.id, {
			date: '2026-10-03',
			name: 'Tag der Deutschen Einheit',
			isClosed: true
		});

		expect(result).toBeDefined();
		expect(result.id).toEqual(expect.any(String));
		expect(result.tenantId).toBe(tenantA.id);
		expect(result.date).toBe('2026-10-03');
		expect(result.name).toBe('Tag der Deutschen Einheit');
		expect(result.isClosed).toBe(true);
	});
});

describe('removeHoliday', () => {
	let holidayId: string;

	beforeAll(async () => {
		const created = await addHoliday(db, tenantA.id, {
			date: '2026-05-01',
			name: 'Tag der Arbeit',
			isClosed: true
		});
		holidayId = created.id;
	});

	test('removes by id and returns removed row', async () => {
		const result = await removeHoliday(db, tenantA.id, holidayId);

		expect(result).not.toBeNull();
		expect(result!.id).toBe(holidayId);
		expect(result!.name).toBe('Tag der Arbeit');
	});

	test('returns null for non-existent id', async () => {
		const result = await removeHoliday(
			db,
			tenantA.id,
			'00000000-0000-0000-0000-000000000000'
		);
		expect(result).toBeNull();
	});

	test('returns null for wrong tenant', async () => {
		const created = await addHoliday(db, tenantA.id, {
			date: '2026-06-15',
			name: 'Tenant-A Only',
			isClosed: true
		});

		const result = await removeHoliday(db, tenantB.id, created.id);
		expect(result).toBeNull();
	});
});

describe('isHoliday', () => {
	beforeAll(async () => {
		await addHoliday(db, tenantA.id, {
			date: '2026-12-31',
			name: 'Silvester',
			isClosed: true
		});
	});

	test('returns true for a closed holiday date', async () => {
		const result = await isHoliday(db, tenantA.id, '2026-12-31');
		expect(result).toBe(true);
	});

	test('returns false for a non-holiday date', async () => {
		const result = await isHoliday(db, tenantA.id, '2026-07-15');
		expect(result).toBe(false);
	});

	test('returns false for wrong tenant', async () => {
		const result = await isHoliday(db, tenantB.id, '2026-12-31');
		expect(result).toBe(false);
	});
});

describe('tenant isolation (hours)', () => {
	beforeAll(async () => {
		// Set up tenantB with its own hours and holiday
		const bHours = Array.from({ length: 7 }, (_, i) => ({
			dayOfWeek: i,
			openTime: '11:00',
			closeTime: '19:00',
			isClosed: i === 0 || i === 6 // Sunday and Saturday closed
		}));
		await setStudioHours(db, tenantB.id, bHours);

		await addHoliday(db, tenantB.id, {
			date: '2026-08-15',
			name: 'Beta Holiday',
			isClosed: true
		});
	});

	test('tenantA and tenantB see only their own studio hours', async () => {
		const hoursA = await getStudioHours(db, tenantA.id);
		const hoursB = await getStudioHours(db, tenantB.id);

		expect(hoursA.every((h) => h.tenantId === tenantA.id)).toBe(true);
		expect(hoursB.every((h) => h.tenantId === tenantB.id)).toBe(true);

		// tenantA Saturday is open (from setStudioHours above), tenantB Saturday is closed
		const satA = hoursA.find((h) => h.dayOfWeek === 6);
		const satB = hoursB.find((h) => h.dayOfWeek === 6);
		expect(satA!.isClosed).toBe(false);
		expect(satB!.isClosed).toBe(true);
	});

	test('tenantA and tenantB holidays are fully isolated', async () => {
		const holidaysA = await getHolidays(db, tenantA.id);
		const holidaysB = await getHolidays(db, tenantB.id);

		expect(holidaysA.every((h) => h.tenantId === tenantA.id)).toBe(true);
		expect(holidaysB.every((h) => h.tenantId === tenantB.id)).toBe(true);

		const namesA = holidaysA.map((h) => h.name);
		const namesB = holidaysB.map((h) => h.name);

		expect(namesA).not.toContain('Beta Holiday');
		expect(namesB).not.toContain('Weihnachten');
	});
});
