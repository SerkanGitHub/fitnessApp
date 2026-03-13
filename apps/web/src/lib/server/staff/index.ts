import { and, eq } from 'drizzle-orm';
import { staff, staffCapabilities, services } from '@repo/db/schema';
import { tenantDb } from '@repo/db/tenant';
import type { Database } from '@repo/db/client';

// ---------------------------------------------------------------------------
// Error Types
// ---------------------------------------------------------------------------

/**
 * Thrown when a staff member already has the given capability assigned.
 * Callers can check `error.code === 'DUPLICATE_CAPABILITY'` programmatically.
 */
export class DuplicateCapabilityError extends Error {
	readonly code = 'DUPLICATE_CAPABILITY' as const;

	constructor(staffId: string, serviceId: string) {
		super(
			`Staff ${staffId} already has capability for service ${serviceId}`
		);
		this.name = 'DuplicateCapabilityError';
	}
}

/**
 * Thrown when a foreign key reference is invalid (e.g. non-existent staffId or serviceId).
 * Callers can check `error.code === 'INVALID_REFERENCE'` programmatically.
 */
export class InvalidReferenceError extends Error {
	readonly code = 'INVALID_REFERENCE' as const;

	constructor(detail: string) {
		super(`Invalid reference: ${detail}`);
		this.name = 'InvalidReferenceError';
	}
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CreateStaffInput = {
	name: string;
	email?: string;
	phone?: string;
	sortOrder?: number;
};

export type UpdateStaffInput = Partial<CreateStaffInput>;

type StaffRow = typeof staff.$inferSelect;
type StaffCapabilityRow = typeof staffCapabilities.$inferSelect;

// ---------------------------------------------------------------------------
// Staff CRUD Functions
// ---------------------------------------------------------------------------

/**
 * Create a new staff member for a tenant.
 * Returns the created row with all fields.
 */
export async function createStaff(
	db: Database,
	tenantId: string,
	data: CreateStaffInput
): Promise<StaffRow> {
	const t = tenantDb(db, tenantId);
	const [created] = await t.insert(staff, {
		name: data.name,
		email: data.email ?? null,
		phone: data.phone ?? null,
		sortOrder: data.sortOrder ?? 0
	});
	return created;
}

/**
 * List staff members for a tenant.
 * By default returns only active staff, sorted by sortOrder.
 */
export async function getStaff(
	db: Database,
	tenantId: string,
	opts?: { includeInactive?: boolean }
): Promise<StaffRow[]> {
	const t = tenantDb(db, tenantId);

	const conditions = opts?.includeInactive ? [] : [eq(staff.active, true)];

	const rows = await t.query(staff, ...conditions);
	return rows.sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Get a single staff member by ID, scoped to the tenant.
 * Returns null if not found or belongs to a different tenant.
 */
export async function getStaffById(
	db: Database,
	tenantId: string,
	id: string
): Promise<StaffRow | null> {
	const t = tenantDb(db, tenantId);
	const rows = await t.query(staff, eq(staff.id, id));
	return rows[0] ?? null;
}

/**
 * Update a staff member by ID, scoped to the tenant.
 * Explicitly sets updatedAt to current time.
 * Returns the updated row or null if not found / wrong tenant.
 */
export async function updateStaff(
	db: Database,
	tenantId: string,
	id: string,
	data: UpdateStaffInput
): Promise<StaffRow | null> {
	const t = tenantDb(db, tenantId);
	const rows = await t.update(staff, id, {
		...data,
		updatedAt: new Date()
	});
	return rows[0] ?? null;
}

/**
 * Soft-delete a staff member by setting active to false.
 * Preserves capability assignments so reactivation restores original state.
 * Returns the deactivated row or null if not found / wrong tenant.
 */
export async function deactivateStaff(
	db: Database,
	tenantId: string,
	id: string
): Promise<StaffRow | null> {
	const t = tenantDb(db, tenantId);
	const rows = await t.update(staff, id, {
		active: false,
		updatedAt: new Date()
	});
	return rows[0] ?? null;
}

// ---------------------------------------------------------------------------
// Capability Management Functions
// ---------------------------------------------------------------------------

/**
 * Assign a service capability to a staff member.
 * Throws `DuplicateCapabilityError` if the assignment already exists.
 * Throws `InvalidReferenceError` if the staffId or serviceId doesn't exist.
 * Returns the created capability row.
 */
export async function assignCapability(
	db: Database,
	tenantId: string,
	staffId: string,
	serviceId: string
): Promise<StaffCapabilityRow> {
	const t = tenantDb(db, tenantId);

	try {
		const [created] = await t.insert(staffCapabilities, {
			staffId,
			serviceId
		});
		return created;
	} catch (err: unknown) {
		const pgError = err as { code?: string; constraint_name?: string; detail?: string };

		// PostgreSQL 23505 = unique_violation
		if (pgError.code === '23505') {
			throw new DuplicateCapabilityError(staffId, serviceId);
		}

		// PostgreSQL 23503 = foreign_key_violation
		if (pgError.code === '23503') {
			throw new InvalidReferenceError(
				pgError.detail ?? `Invalid staffId (${staffId}) or serviceId (${serviceId})`
			);
		}

		throw err;
	}
}

/**
 * Remove a capability assignment for a staff member.
 * Uses raw Drizzle with tenant+staff+service triple match.
 * Returns the removed row or null if not found.
 */
export async function removeCapability(
	db: Database,
	tenantId: string,
	staffId: string,
	serviceId: string
): Promise<StaffCapabilityRow | null> {
	const rows = await db
		.delete(staffCapabilities)
		.where(
			and(
				eq(staffCapabilities.tenantId, tenantId),
				eq(staffCapabilities.staffId, staffId),
				eq(staffCapabilities.serviceId, serviceId)
			)
		)
		.returning();

	return rows[0] ?? null;
}

/**
 * Get all capabilities for a staff member with service details.
 * Returns capability rows with joined `service` object containing
 * name, duration, price, etc.
 */
export async function getCapabilitiesForStaff(
	db: Database,
	tenantId: string,
	staffId: string
) {
	const rows = await db.query.staffCapabilities.findMany({
		where: and(
			eq(staffCapabilities.tenantId, tenantId),
			eq(staffCapabilities.staffId, staffId)
		),
		with: {
			service: true
		}
	});

	return rows;
}

/**
 * Get all active staff members who can perform a given service.
 * Queries staffCapabilities joined with staff, filtering to active staff only.
 */
export async function getStaffForService(
	db: Database,
	tenantId: string,
	serviceId: string
): Promise<StaffRow[]> {
	const rows = await db.query.staffCapabilities.findMany({
		where: and(
			eq(staffCapabilities.tenantId, tenantId),
			eq(staffCapabilities.serviceId, serviceId)
		),
		with: {
			staff: true
		}
	});

	// Filter to active staff only and extract staff objects
	return rows
		.map((r) => r.staff)
		.filter((s): s is StaffRow => s !== null && s.active);
}
