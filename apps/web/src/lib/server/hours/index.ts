import { eq, and } from 'drizzle-orm';
import { studioHours, holidays } from '@repo/db/schema';
import { tenantDb } from '@repo/db/tenant';
import type { Database } from '@repo/db/client';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type StudioHourInput = {
	dayOfWeek: number;
	openTime: string;
	closeTime: string;
	isClosed: boolean;
};

export type AddHolidayInput = {
	date: string;
	name?: string;
	isClosed?: boolean;
};

type StudioHourRow = typeof studioHours.$inferSelect;
type HolidayRow = typeof holidays.$inferSelect;

// ---------------------------------------------------------------------------
// Studio Hours
// ---------------------------------------------------------------------------

/**
 * Get all studio hours for a tenant, sorted by dayOfWeek (0-6).
 * Returns empty array for unconfigured tenants.
 */
export async function getStudioHours(
	db: Database,
	tenantId: string
): Promise<StudioHourRow[]> {
	const t = tenantDb(db, tenantId);
	const rows = await t.query(studioHours);
	return rows.sort((a, b) => a.dayOfWeek - b.dayOfWeek);
}

/**
 * Set all 7 studio hours atomically via transaction.
 * Deletes all existing rows for the tenant, then inserts the new 7 rows.
 * Partial failure rolls back — no stale data left behind.
 */
export async function setStudioHours(
	db: Database,
	tenantId: string,
	hours: StudioHourInput[]
): Promise<StudioHourRow[]> {
	return db.transaction(async (tx) => {
		// Delete all existing rows for this tenant
		await tx
			.delete(studioHours)
			.where(eq(studioHours.tenantId, tenantId));

		// Insert all 7 new rows with tenantId injected
		const rows = await tx
			.insert(studioHours)
			.values(
				hours.map((h) => ({
					tenantId,
					dayOfWeek: h.dayOfWeek,
					openTime: h.openTime,
					closeTime: h.closeTime,
					isClosed: h.isClosed
				}))
			)
			.returning();

		return rows.sort((a, b) => a.dayOfWeek - b.dayOfWeek);
	});
}

// ---------------------------------------------------------------------------
// Holidays
// ---------------------------------------------------------------------------

/**
 * Get all holidays for a tenant, sorted by date ascending.
 */
export async function getHolidays(
	db: Database,
	tenantId: string
): Promise<HolidayRow[]> {
	const t = tenantDb(db, tenantId);
	const rows = await t.query(holidays);
	return rows.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Add a single holiday for a tenant.
 * `isClosed` defaults to true if not provided.
 * Returns the created row.
 */
export async function addHoliday(
	db: Database,
	tenantId: string,
	data: AddHolidayInput
): Promise<HolidayRow> {
	const t = tenantDb(db, tenantId);
	const [created] = await t.insert(holidays, {
		date: data.date,
		name: data.name ?? null,
		isClosed: data.isClosed ?? true
	});
	return created;
}

/**
 * Remove a holiday by ID, scoped to the tenant.
 * Returns the removed row, or null if not found / wrong tenant.
 */
export async function removeHoliday(
	db: Database,
	tenantId: string,
	id: string
): Promise<HolidayRow | null> {
	const t = tenantDb(db, tenantId);
	const rows = await t.delete(holidays, id);
	return rows[0] ?? null;
}

/**
 * Check if a specific date is a closed holiday for the tenant.
 * Returns true only when a holiday row exists with isClosed = true.
 */
export async function isHoliday(
	db: Database,
	tenantId: string,
	date: string
): Promise<boolean> {
	const t = tenantDb(db, tenantId);
	const rows = await t.query(
		holidays,
		eq(holidays.date, date),
		eq(holidays.isClosed, true)
	);
	return rows.length > 0;
}
