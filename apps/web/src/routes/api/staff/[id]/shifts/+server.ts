import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { getStaffShifts, setStaffShifts, InvalidReferenceError } from '$lib/server/shifts';
import { setStaffShiftsSchema } from '$lib/server/validation/schemas';
import {
	requireTenantId,
	validateBody,
	validateUuid
} from '$lib/server/api/utils';

/**
 * GET /api/staff/[id]/shifts
 * List all shifts for a staff member.
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [staffId, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const db = getDb();
	const data = await getStaffShifts(db, tenantId, staffId);

	return json({ data });
};

/**
 * PUT /api/staff/[id]/shifts
 * Set all shifts for a staff member atomically.
 * Body validated against setStaffShiftsSchema.
 * Returns 400 if the staffId doesn't exist (FK violation).
 */
export const PUT: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [staffId, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const [data, bodyErr] = await validateBody(event.request, setStaffShiftsSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();

	try {
		const updated = await setStaffShifts(db, tenantId, staffId, data);
		return json({ data: updated });
	} catch (err) {
		if (err instanceof InvalidReferenceError) {
			return json({ error: err.message }, { status: 400 });
		}
		throw err;
	}
};
