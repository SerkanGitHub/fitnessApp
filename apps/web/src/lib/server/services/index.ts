import { eq } from 'drizzle-orm';
import { services } from '@repo/db/schema';
import { tenantDb } from '@repo/db/tenant';
import type { Database } from '@repo/db/client';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CreateServiceInput = {
	name: string;
	description?: string;
	durationMinutes: number;
	price: number;
	currency?: string;
	sortOrder?: number;
};

export type UpdateServiceInput = Partial<CreateServiceInput>;

type ServiceRow = typeof services.$inferSelect;

// ---------------------------------------------------------------------------
// CRUD Functions
// ---------------------------------------------------------------------------

/**
 * Create a new service for a tenant.
 * Returns the created row with all fields.
 */
export async function createService(
	db: Database,
	tenantId: string,
	data: CreateServiceInput
): Promise<ServiceRow> {
	const t = tenantDb(db, tenantId);
	const [created] = await t.insert(services, {
		name: data.name,
		description: data.description ?? null,
		durationMinutes: data.durationMinutes,
		price: data.price,
		currency: data.currency ?? 'EUR',
		sortOrder: data.sortOrder ?? 0
	});
	return created;
}

/**
 * List services for a tenant.
 * By default returns only active services, sorted by sortOrder.
 */
export async function getServices(
	db: Database,
	tenantId: string,
	opts?: { includeInactive?: boolean }
): Promise<ServiceRow[]> {
	const t = tenantDb(db, tenantId);

	const conditions = opts?.includeInactive ? [] : [eq(services.active, true)];

	const rows = await t.query(services, ...conditions);
	return rows.sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Get a single service by ID, scoped to the tenant.
 * Returns null if not found or belongs to a different tenant.
 */
export async function getServiceById(
	db: Database,
	tenantId: string,
	id: string
): Promise<ServiceRow | null> {
	const t = tenantDb(db, tenantId);
	const rows = await t.query(services, eq(services.id, id));
	return rows[0] ?? null;
}

/**
 * Update a service by ID, scoped to the tenant.
 * Explicitly sets updatedAt to current time.
 * Returns the updated row or null if not found / wrong tenant.
 */
export async function updateService(
	db: Database,
	tenantId: string,
	id: string,
	data: UpdateServiceInput
): Promise<ServiceRow | null> {
	const t = tenantDb(db, tenantId);
	const rows = await t.update(services, id, {
		...data,
		updatedAt: new Date()
	});
	return rows[0] ?? null;
}

/**
 * Soft-delete a service by setting active to false.
 * Preserves the row for historical references.
 * Returns the deactivated row or null if not found / wrong tenant.
 */
export async function deactivateService(
	db: Database,
	tenantId: string,
	id: string
): Promise<ServiceRow | null> {
	const t = tenantDb(db, tenantId);
	const rows = await t.update(services, id, {
		active: false,
		updatedAt: new Date()
	});
	return rows[0] ?? null;
}
