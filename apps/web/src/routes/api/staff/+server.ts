import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { getStaff, createStaff } from '$lib/server/staff';
import { createStaffSchema } from '$lib/server/validation/schemas';
import { requireTenantId, validateBody } from '$lib/server/api/utils';

/**
 * GET /api/staff
 * List staff members for the tenant.
 * Query param `?all=true` includes inactive staff.
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, err] = requireTenantId(event);
	if (err) return err;

	const includeInactive = event.url.searchParams.get('all') === 'true';
	const db = getDb();
	const data = await getStaff(db, tenantId, { includeInactive });

	return json({ data });
};

/**
 * POST /api/staff
 * Create a new staff member.
 * Body validated against createStaffSchema.
 */
export const POST: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [data, bodyErr] = await validateBody(event.request, createStaffSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();
	const created = await createStaff(db, tenantId, data);

	return json({ data: created }, { status: 201 });
};
