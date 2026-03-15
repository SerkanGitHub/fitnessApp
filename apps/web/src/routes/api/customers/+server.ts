import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { eq } from 'drizzle-orm';
import { customers, tenants } from '@repo/db';
import { requireTenantId } from '$lib/server/api/utils';

/**
 * GET /api/customers?withNoShowOnly=true
 * Tenant-scoped list of customers with reputation fields.
 * Supports optional `?withNoShowOnly=true` to filter customers with no-show history.
 * Returns `noShowThreshold` from tenant settings alongside customer rows.
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const withNoShowOnly = event.url.searchParams.get('withNoShowOnly') === 'true';
	const db = getDb();

	const [rows, tenantRows] = await Promise.all([
		db
			.select({
				id: customers.id,
				name: customers.name,
				phone: customers.phone,
				noShowCount: customers.noShowCount,
				lastNoShowAt: customers.lastNoShowAt,
				depositRequiredOverride: customers.depositRequiredOverride
			})
			.from(customers)
			.where(eq(customers.tenantId, tenantId)),
		db
			.select({ noShowThreshold: tenants.noShowThreshold })
			.from(tenants)
			.where(eq(tenants.id, tenantId))
			.limit(1)
	]);

	const noShowThreshold = tenantRows[0]?.noShowThreshold ?? 3;
	const data = withNoShowOnly ? rows.filter((c) => c.noShowCount > 0) : rows;
	return json({ data, noShowThreshold });
};
