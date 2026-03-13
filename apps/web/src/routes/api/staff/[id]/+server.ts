import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import {
	getStaffById,
	updateStaff,
	deactivateStaff
} from '$lib/server/staff';
import { updateStaffSchema } from '$lib/server/validation/schemas';
import {
	requireTenantId,
	validateBody,
	validateUuid,
	notFound
} from '$lib/server/api/utils';

/**
 * GET /api/staff/[id]
 * Get a single staff member by ID.
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [id, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const db = getDb();
	const member = await getStaffById(db, tenantId, id);
	if (!member) return notFound();

	return json({ data: member });
};

/**
 * PUT /api/staff/[id]
 * Update an existing staff member.
 */
export const PUT: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [id, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const [data, bodyErr] = await validateBody(event.request, updateStaffSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();
	const updated = await updateStaff(db, tenantId, id, data);
	if (!updated) return notFound();

	return json({ data: updated });
};

/**
 * DELETE /api/staff/[id]
 * Soft-delete (deactivate) a staff member.
 */
export const DELETE: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [id, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const db = getDb();
	const deactivated = await deactivateStaff(db, tenantId, id);
	if (!deactivated) return notFound();

	return json({ data: deactivated });
};
