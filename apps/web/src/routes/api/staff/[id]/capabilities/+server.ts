import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import {
	getCapabilitiesForStaff,
	assignCapability,
	removeCapability,
	DuplicateCapabilityError,
	InvalidReferenceError
} from '$lib/server/staff';
import { assignCapabilitySchema } from '$lib/server/validation/schemas';
import {
	requireTenantId,
	validateBody,
	validateUuid,
	notFound,
	conflict
} from '$lib/server/api/utils';

/**
 * GET /api/staff/[id]/capabilities
 * List all capabilities (services) assigned to a staff member.
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [staffId, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const db = getDb();
	const data = await getCapabilitiesForStaff(db, tenantId, staffId);

	return json({ data });
};

/**
 * POST /api/staff/[id]/capabilities
 * Assign a service capability to a staff member.
 * Body: { serviceId: uuid }
 * Returns 409 on duplicate, 400 on invalid reference.
 */
export const POST: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [staffId, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const [body, bodyErr] = await validateBody(event.request, assignCapabilitySchema);
	if (bodyErr) return bodyErr;

	const db = getDb();

	try {
		const created = await assignCapability(db, tenantId, staffId, body.serviceId);
		return json({ data: created }, { status: 201 });
	} catch (err) {
		if (err instanceof DuplicateCapabilityError) {
			return conflict(err.message);
		}
		if (err instanceof InvalidReferenceError) {
			return json({ error: err.message }, { status: 400 });
		}
		throw err;
	}
};

/**
 * DELETE /api/staff/[id]/capabilities
 * Remove a capability assignment.
 * Body: { serviceId: uuid }
 */
export const DELETE: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [staffId, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const [body, bodyErr] = await validateBody(event.request, assignCapabilitySchema);
	if (bodyErr) return bodyErr;

	const db = getDb();
	const removed = await removeCapability(db, tenantId, staffId, body.serviceId);
	if (!removed) return notFound();

	return json({ data: removed });
};
