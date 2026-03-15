import { and, eq, sql as drizzleSql } from 'drizzle-orm';
import { customers, tenants } from '@repo/db/schema';
import type { Database } from '@repo/db/client';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type CustomerRow = typeof customers.$inferSelect;

export type ReputationStatus = {
	noShowCount: number;
	lastNoShowAt: Date | null;
	depositRequiredOverride: boolean;
	noShowThreshold: number;
	thresholdReached: boolean;
};

export type RecordNoShowResult = {
	customer: CustomerRow;
	thresholdJustCrossed: boolean;
};

// ---------------------------------------------------------------------------
// recordNoShow
// ---------------------------------------------------------------------------

/**
 * Record a no-show for a customer, using SQL-level atomic increment.
 * If the customer's no_show_count reaches or exceeds the tenant threshold,
 * `deposit_required_override` is auto-set to true.
 *
 * @returns The updated customer row + whether the threshold was just crossed.
 */
export async function recordNoShow(
	db: Database,
	tenantId: string,
	customerId: string
): Promise<RecordNoShowResult | null> {
	console.log(`[reputation] recordNoShow: tenantId=${tenantId} customerId=${customerId}`);

	// Fetch tenant threshold first
	const [tenant] = await db
		.select({ noShowThreshold: tenants.noShowThreshold })
		.from(tenants)
		.where(eq(tenants.id, tenantId))
		.limit(1);

	if (!tenant) {
		console.log(`[reputation] recordNoShow: tenant not found`);
		return null;
	}

	const threshold = tenant.noShowThreshold;

	// Atomic increment + set lastNoShowAt in a single UPDATE
	const [updated] = await db
		.update(customers)
		.set({
			noShowCount: drizzleSql`${customers.noShowCount} + 1`,
			lastNoShowAt: new Date(),
			updatedAt: new Date()
		} as any)
		.where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
		.returning();

	if (!updated) {
		console.log(`[reputation] recordNoShow: customer not found`);
		return null;
	}

	const thresholdJustCrossed = updated.noShowCount === threshold;

	// Auto-set depositRequiredOverride if threshold reached (and not already set)
	if (updated.noShowCount >= threshold && !updated.depositRequiredOverride) {
		console.log(
			`[reputation] recordNoShow: threshold reached (${updated.noShowCount}/${threshold}), setting depositRequiredOverride`
		);
		const [overrideUpdated] = await db
			.update(customers)
			.set({
				depositRequiredOverride: true,
				updatedAt: new Date()
			})
			.where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
			.returning();

		if (overrideUpdated) {
			return { customer: overrideUpdated, thresholdJustCrossed };
		}
	}

	return { customer: updated, thresholdJustCrossed };
}

// ---------------------------------------------------------------------------
// getReputationStatus
// ---------------------------------------------------------------------------

/**
 * Get the full reputation status for a customer, including the tenant threshold.
 */
export async function getReputationStatus(
	db: Database,
	tenantId: string,
	customerId: string
): Promise<ReputationStatus | null> {
	console.log(`[reputation] getReputationStatus: tenantId=${tenantId} customerId=${customerId}`);

	const [customer] = await db
		.select({
			noShowCount: customers.noShowCount,
			lastNoShowAt: customers.lastNoShowAt,
			depositRequiredOverride: customers.depositRequiredOverride
		})
		.from(customers)
		.where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
		.limit(1);

	if (!customer) {
		console.log(`[reputation] getReputationStatus: customer not found`);
		return null;
	}

	const [tenant] = await db
		.select({ noShowThreshold: tenants.noShowThreshold })
		.from(tenants)
		.where(eq(tenants.id, tenantId))
		.limit(1);

	if (!tenant) {
		console.log(`[reputation] getReputationStatus: tenant not found`);
		return null;
	}

	return {
		noShowCount: customer.noShowCount,
		lastNoShowAt: customer.lastNoShowAt,
		depositRequiredOverride: customer.depositRequiredOverride,
		noShowThreshold: tenant.noShowThreshold,
		thresholdReached: customer.noShowCount >= tenant.noShowThreshold
	};
}

// ---------------------------------------------------------------------------
// isDepositRequired
// ---------------------------------------------------------------------------

/**
 * Determine if a deposit is required for a given customer.
 * Combines tenant-level `depositRequired` and customer-level `depositRequiredOverride`.
 * Handles null/undefined customerId by falling back to tenant default.
 */
export async function isDepositRequired(
	db: Database,
	tenantId: string,
	customerId?: string | null
): Promise<boolean> {
	console.log(
		`[reputation] isDepositRequired: tenantId=${tenantId} customerId=${customerId ?? 'null'}`
	);

	// Always check tenant-level setting
	const [tenant] = await db
		.select({ depositRequired: tenants.depositRequired })
		.from(tenants)
		.where(eq(tenants.id, tenantId))
		.limit(1);

	if (!tenant) {
		console.log(`[reputation] isDepositRequired: tenant not found, returning false`);
		return false;
	}

	// If tenant requires deposits globally, always true
	if (tenant.depositRequired) {
		return true;
	}

	// If no customerId, fall back to tenant default (which is false at this point)
	if (!customerId) {
		return false;
	}

	// Check customer-level override
	const [customer] = await db
		.select({ depositRequiredOverride: customers.depositRequiredOverride })
		.from(customers)
		.where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
		.limit(1);

	if (!customer) {
		console.log(`[reputation] isDepositRequired: customer not found, returning tenant default`);
		return false;
	}

	return customer.depositRequiredOverride;
}

// ---------------------------------------------------------------------------
// resetReputation
// ---------------------------------------------------------------------------

/**
 * Reset a customer's reputation counters.
 * Resets `noShowCount` to 0 and `lastNoShowAt` to null.
 * Does NOT clear `depositRequiredOverride` — that is independently controllable.
 */
export async function resetReputation(
	db: Database,
	tenantId: string,
	customerId: string
): Promise<CustomerRow | null> {
	console.log(`[reputation] resetReputation: tenantId=${tenantId} customerId=${customerId}`);

	const [updated] = await db
		.update(customers)
		.set({
			noShowCount: 0,
			lastNoShowAt: null,
			updatedAt: new Date()
		})
		.where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
		.returning();

	if (!updated) {
		console.log(`[reputation] resetReputation: customer not found`);
		return null;
	}

	console.log(`[reputation] resetReputation: success`);
	return updated;
}
