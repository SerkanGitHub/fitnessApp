import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { getStudioHours, setStudioHours } from '$lib/server/hours';
import { setStudioHoursSchema } from '$lib/server/validation/schemas';
import { requireTenantId, validateBody } from '$lib/server/api/utils';

/**
 * GET /api/hours
 * List studio hours for the tenant (all 7 days).
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, err] = requireTenantId(event);
	if (err) return err;

	const db = getDb();
	const data = await getStudioHours(db, tenantId);

	return json({ data });
};

/**
 * PUT /api/hours
 * Set all 7 studio hours atomically.
 * Body validated against setStudioHoursSchema (exactly 7 entries).
 */
export const PUT: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [data, bodyErr] = await validateBody(event.request, setStudioHoursSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();
	const updated = await setStudioHours(db, tenantId, data);

	return json({ data: updated });
};
