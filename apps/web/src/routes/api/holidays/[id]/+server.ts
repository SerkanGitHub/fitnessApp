import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { removeHoliday } from '$lib/server/hours';
import { requireTenantId, validateUuid, notFound } from '$lib/server/api/utils';

/**
 * DELETE /api/holidays/[id]
 * Remove a holiday by ID.
 * Returns 404 if the holiday doesn't exist or belongs to a different tenant.
 */
export const DELETE: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [id, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const db = getDb();
	const removed = await removeHoliday(db, tenantId, id);
	if (!removed) return notFound();

	return json({ data: removed });
};
