import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import {
	getServiceById,
	updateService,
	deactivateService
} from '$lib/server/services';
import { updateServiceSchema } from '$lib/server/validation/schemas';
import {
	requireTenantId,
	validateBody,
	validateUuid,
	notFound
} from '$lib/server/api/utils';

/**
 * GET /api/services/[id]
 * Get a single service by ID.
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [id, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const db = getDb();
	const service = await getServiceById(db, tenantId, id);
	if (!service) return notFound();

	return json({ data: service });
};

/**
 * PUT /api/services/[id]
 * Update an existing service.
 */
export const PUT: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [id, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const [data, bodyErr] = await validateBody(event.request, updateServiceSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();
	const updated = await updateService(db, tenantId, id, data);
	if (!updated) return notFound();

	return json({ data: updated });
};

/**
 * DELETE /api/services/[id]
 * Soft-delete (deactivate) a service.
 */
export const DELETE: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [id, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const db = getDb();
	const deactivated = await deactivateService(db, tenantId, id);
	if (!deactivated) return notFound();

	return json({ data: deactivated });
};
