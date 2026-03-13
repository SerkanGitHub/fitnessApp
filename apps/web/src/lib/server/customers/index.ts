import { and, eq, desc, sql as drizzleSql } from 'drizzle-orm';
import { customers, appointments, staff, services } from '@repo/db/schema';
import { tenantDb } from '@repo/db/tenant';
import type { Database } from '@repo/db/client';
import { normalizePhone } from './phone';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type CustomerRow = typeof customers.$inferSelect;

export type CustomerPreferences = {
	preferredStaffId: string | null;
	preferredStaffName: string | null;
	preferredServiceId: string | null;
	preferredServiceName: string | null;
};

// ---------------------------------------------------------------------------
// CRUD Functions
// ---------------------------------------------------------------------------

/**
 * Create or update a customer by phone number.
 * Uses ON CONFLICT on (tenant_id, phone) to prevent race condition duplicates.
 * Phone is normalized to E.164 before storage.
 *
 * @returns The created or updated customer row.
 */
export async function createOrUpdateByPhone(
	db: Database,
	tenantId: string,
	phone: string,
	name?: string
): Promise<CustomerRow> {
	const normalizedPhone = normalizePhone(phone);

	const [row] = await db
		.insert(customers)
		.values({
			tenantId,
			phone: normalizedPhone,
			name: name ?? normalizedPhone
		})
		.onConflictDoUpdate({
			target: [customers.tenantId, customers.phone],
			set: {
				...(name ? { name } : {}),
				updatedAt: new Date()
			}
		})
		.returning();

	return row;
}

/**
 * Get a customer by device token, scoped to tenant.
 * Returns null if no match.
 */
export async function getByDeviceToken(
	db: Database,
	tenantId: string,
	token: string
): Promise<CustomerRow | null> {
	const t = tenantDb(db, tenantId);
	const rows = await t.query(customers, eq(customers.deviceToken, token));
	return rows[0] ?? null;
}

/**
 * Get a customer by phone number, scoped to tenant.
 * Phone is normalized before lookup.
 * Returns null if no match.
 */
export async function getByPhone(
	db: Database,
	tenantId: string,
	phone: string
): Promise<CustomerRow | null> {
	const normalizedPhone = normalizePhone(phone);
	const t = tenantDb(db, tenantId);
	const rows = await t.query(customers, eq(customers.phone, normalizedPhone));
	return rows[0] ?? null;
}

/**
 * Update a customer's device token.
 * Returns the updated customer row, or null if customer not found.
 */
export async function updateDeviceToken(
	db: Database,
	tenantId: string,
	customerId: string,
	token: string | null
): Promise<CustomerRow | null> {
	const t = tenantDb(db, tenantId);
	const rows = await t.update(customers, customerId, {
		deviceToken: token,
		updatedAt: new Date()
	});
	return rows[0] ?? null;
}

/**
 * Extract customer preferences from booking history.
 *
 * Queries the last 3 completed appointments for the customer,
 * finds the most frequent staffId and serviceId, and returns
 * them with staff/service names for AI prompt enrichment.
 *
 * Returns null preferences when customer has no completed appointments.
 */
export async function getCustomerPreferences(
	db: Database,
	tenantId: string,
	customerId: string
): Promise<CustomerPreferences> {
	// Get last 3 completed appointments for this customer
	const recentAppointments = await db
		.select({
			staffId: appointments.staffId,
			serviceId: appointments.serviceId
		})
		.from(appointments)
		.where(
			and(
				eq(appointments.tenantId, tenantId),
				eq(appointments.customerId, customerId),
				eq(appointments.status, 'completed')
			)
		)
		.orderBy(desc(appointments.startTime))
		.limit(3);

	if (recentAppointments.length === 0) {
		return {
			preferredStaffId: null,
			preferredStaffName: null,
			preferredServiceId: null,
			preferredServiceName: null
		};
	}

	// Find most frequent staffId
	const staffCounts = new Map<string, number>();
	const serviceCounts = new Map<string, number>();

	for (const appt of recentAppointments) {
		staffCounts.set(appt.staffId, (staffCounts.get(appt.staffId) ?? 0) + 1);
		serviceCounts.set(appt.serviceId, (serviceCounts.get(appt.serviceId) ?? 0) + 1);
	}

	const preferredStaffId = [...staffCounts.entries()].sort((a, b) => b[1] - a[1])[0]![0];
	const preferredServiceId = [...serviceCounts.entries()].sort((a, b) => b[1] - a[1])[0]![0];

	// Fetch names for the preferred staff and service
	const [staffRow] = await db
		.select({ name: staff.name })
		.from(staff)
		.where(eq(staff.id, preferredStaffId))
		.limit(1);

	const [serviceRow] = await db
		.select({ name: services.name })
		.from(services)
		.where(eq(services.id, preferredServiceId))
		.limit(1);

	return {
		preferredStaffId,
		preferredStaffName: staffRow?.name ?? null,
		preferredServiceId,
		preferredServiceName: serviceRow?.name ?? null
	};
}
