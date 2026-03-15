/**
 * GET  /api/tenants/settings — Read current deposit settings for the tenant.
 * PUT  /api/tenants/settings — Update deposit settings for the tenant.
 *
 * Both require x-tenant-id header (D010: no auth, tenant resolved by middleware).
 */
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { tenants } from '@repo/db/schema';
import { eq } from 'drizzle-orm';
import { depositSettingsSchema } from '$lib/validation/schemas';
import { requireTenantId, validateBody } from '$lib/server/api/utils';

/**
 * GET /api/tenants/settings
 * Returns depositAmountCents, cancellationCutoffHours, depositRequired for the tenant.
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const db = getDb();
	const [tenant] = await db
		.select({
			depositAmountCents: tenants.depositAmountCents,
			cancellationCutoffHours: tenants.cancellationCutoffHours,
			depositRequired: tenants.depositRequired
		})
		.from(tenants)
		.where(eq(tenants.id, tenantId))
		.limit(1);

	if (!tenant) {
		return json({ error: 'Tenant not found' }, { status: 404 });
	}

	return json({ data: tenant });
};

/**
 * PUT /api/tenants/settings
 * Validates body with depositSettingsSchema, updates tenant row.
 */
export const PUT: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [data, bodyErr] = await validateBody(event.request, depositSettingsSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();
	const [updated] = await db
		.update(tenants)
		.set({
			depositAmountCents: data.depositAmountCents,
			cancellationCutoffHours: data.cancellationCutoffHours,
			depositRequired: data.depositRequired,
			updatedAt: new Date()
		})
		.where(eq(tenants.id, tenantId))
		.returning({
			depositAmountCents: tenants.depositAmountCents,
			cancellationCutoffHours: tenants.cancellationCutoffHours,
			depositRequired: tenants.depositRequired
		});

	if (!updated) {
		return json({ error: 'Tenant not found' }, { status: 404 });
	}

	console.log(`[settings] Updated deposit settings for tenant ${tenantId}`);

	return json({ data: updated });
};
