import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
<<<<<<< HEAD
<<<<<<< HEAD
import { getStaff, createStaff, getStaffForService } from '$lib/server/staff';
=======
import { getStaff, createStaff } from '$lib/server/staff';
>>>>>>> gsd/M001/S02
=======
import { getStaff, createStaff, getStaffForService } from '$lib/server/staff';
>>>>>>> gsd/M001/S06
import { createStaffSchema } from '$lib/server/validation/schemas';
import { requireTenantId, validateBody } from '$lib/server/api/utils';

/**
 * GET /api/staff
 * List staff members for the tenant.
 * Query param `?all=true` includes inactive staff.
<<<<<<< HEAD
<<<<<<< HEAD
 * Query param `?serviceId=UUID` filters to staff capable of performing the service.
=======
>>>>>>> gsd/M001/S02
=======
 * Query param `?serviceId=UUID` filters to staff capable of performing the service.
>>>>>>> gsd/M001/S06
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, err] = requireTenantId(event);
	if (err) return err;

<<<<<<< HEAD
<<<<<<< HEAD
	const db = getDb();
	const serviceId = event.url.searchParams.get('serviceId');

	if (serviceId) {
		const data = await getStaffForService(db, tenantId, serviceId);
		return json({ data });
	}

	const includeInactive = event.url.searchParams.get('all') === 'true';
=======
	const includeInactive = event.url.searchParams.get('all') === 'true';
	const db = getDb();
>>>>>>> gsd/M001/S02
=======
	const db = getDb();
	const serviceId = event.url.searchParams.get('serviceId');

	if (serviceId) {
		const data = await getStaffForService(db, tenantId, serviceId);
		return json({ data });
	}

	const includeInactive = event.url.searchParams.get('all') === 'true';
>>>>>>> gsd/M001/S06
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
