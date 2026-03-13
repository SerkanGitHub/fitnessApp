import { eq, and } from 'drizzle-orm';
import { staffShifts, studioHours, holidays } from '@repo/db/schema';
import { tenantDb } from '@repo/db/tenant';
import type { Database } from '@repo/db/client';
import { InvalidReferenceError } from '../staff/index';

// Re-export so consumers can import from this module
export { InvalidReferenceError };

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type StaffShiftInput = {
	dayOfWeek: number;
	startTime: string;
	endTime: string;
};

type StaffShiftRow = typeof staffShifts.$inferSelect;

// ---------------------------------------------------------------------------
// Staff Shifts CRUD
// ---------------------------------------------------------------------------

/**
 * Get all shifts for a specific staff member, scoped to tenant.
 * Returns empty array if the staff member has no shifts configured.
 */
export async function getStaffShifts(
	db: Database,
	tenantId: string,
	staffId: string
): Promise<StaffShiftRow[]> {
	const t = tenantDb(db, tenantId);
	return t.query(staffShifts, eq(staffShifts.staffId, staffId));
}

/**
 * Set all shifts for a staff member atomically via transaction.
 * Deletes all existing shifts for (tenantId, staffId), then inserts new rows.
 * Throws `InvalidReferenceError` if the staffId doesn't exist (PG error 23503).
 * Pass an empty array to clear all shifts.
 */
export async function setStaffShifts(
	db: Database,
	tenantId: string,
	staffId: string,
	shifts: StaffShiftInput[]
): Promise<StaffShiftRow[]> {
	try {
		return await db.transaction(async (tx) => {
			// Delete all existing shifts for this staff member in this tenant
			await tx
				.delete(staffShifts)
				.where(
					and(
						eq(staffShifts.tenantId, tenantId),
						eq(staffShifts.staffId, staffId)
					)
				);

			// If no shifts to insert, return empty array
			if (shifts.length === 0) {
				return [];
			}

			// Insert new shift rows
			const rows = await tx
				.insert(staffShifts)
				.values(
					shifts.map((s) => ({
						tenantId,
						staffId,
						dayOfWeek: s.dayOfWeek,
						startTime: s.startTime,
						endTime: s.endTime
					}))
				)
				.returning();

			return rows;
		});
	} catch (err: unknown) {
		const pgError = err as { code?: string; detail?: string; cause?: { code?: string; detail?: string } };

		// Drizzle wraps PG errors — check both the error and its .cause
		const code = pgError.code ?? pgError.cause?.code;
		const detail = pgError.detail ?? pgError.cause?.detail;

		// PostgreSQL 23503 = foreign_key_violation (non-existent staffId)
		if (code === '23503') {
			throw new InvalidReferenceError(
				detail ?? `Invalid staffId (${staffId})`
			);
		}

		throw err;
	}
}

/**
 * Get all shifts for a tenant (all staff members).
 * Useful for admin views showing the full schedule grid.
 */
export async function getAllShifts(
	db: Database,
	tenantId: string
): Promise<StaffShiftRow[]> {
	const t = tenantDb(db, tenantId);
	return t.query(staffShifts);
}

// ---------------------------------------------------------------------------
// Composite Availability Check
// ---------------------------------------------------------------------------

/**
 * Check if a staff member is available at a given date/time range.
 * Intersects three constraint layers in order:
 *   1. Studio hours — is the studio open on this day, and does the range fit?
 *   2. Holidays — is the date a closed holiday?
 *   3. Staff shifts — does the staff member have a shift covering the full range?
 *
 * Uses UTC day-of-week to avoid timezone drift.
 *
 * @returns true only if all three layers permit the booking
 */
export async function isStaffAvailable(
	db: Database,
	tenantId: string,
	staffId: string,
	date: string,
	startTime: string,
	endTime: string
): Promise<boolean> {
	// 1. Compute day of week from date string (UTC to avoid timezone drift)
	const dayOfWeek = new Date(date).getUTCDay();

	// 2. Check studio hours for this day
	const t = tenantDb(db, tenantId);
	const studioHoursRows = await t.query(
		studioHours,
		eq(studioHours.dayOfWeek, dayOfWeek)
	);

	// No studio hours row → studio not configured for this day → unavailable
	if (studioHoursRows.length === 0) {
		return false;
	}

	const dayHours = studioHoursRows[0];

	// Studio explicitly closed on this day
	if (dayHours.isClosed) {
		return false;
	}

	// Requested range must fit within studio open/close bounds
	if (startTime < dayHours.openTime || endTime > dayHours.closeTime) {
		return false;
	}

	// 3. Check if the date is a closed holiday
	const holidayRows = await t.query(
		holidays,
		eq(holidays.date, date),
		eq(holidays.isClosed, true)
	);

	if (holidayRows.length > 0) {
		return false;
	}

	// 4. Check staff shifts for this day
	const shiftRows = await t.query(
		staffShifts,
		eq(staffShifts.staffId, staffId),
		eq(staffShifts.dayOfWeek, dayOfWeek)
	);

	// No shifts for this staff member on this day → unavailable
	if (shiftRows.length === 0) {
		return false;
	}

	// 5. Check if ANY shift covers the full requested range
	return shiftRows.some(
		(shift) => shift.startTime <= startTime && shift.endTime >= endTime
	);
}
