import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { getServices, createService } from '$lib/server/services';
import { createServiceSchema } from '$lib/server/validation/schemas';
import { requireTenantId, validateBody } from '$lib/server/api/utils';

/**
 * GET /api/services
 * List services for the tenant.
 * Query param `?all=true` includes inactive services.
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, err] = requireTenantId(event);
	if (err) return err;

	const includeInactive = event.url.searchParams.get('all') === 'true';
	const db = getDb();
	const data = await getServices(db, tenantId, { includeInactive });

	return json({ data });
};

/**
 * POST /api/services
 * Create a new service.
 * Body validated against createServiceSchema.
 */
export const POST: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [data, bodyErr] = await validateBody(event.request, createServiceSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();
	const created = await createService(db, tenantId, data);

	return json({ data: created }, { status: 201 });
};
