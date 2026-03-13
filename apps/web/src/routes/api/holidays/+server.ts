import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { getHolidays, addHoliday } from '$lib/server/hours';
import { addHolidaySchema } from '$lib/server/validation/schemas';
import { requireTenantId, validateBody } from '$lib/server/api/utils';

/**
 * GET /api/holidays
 * List all holidays for the tenant, sorted by date ascending.
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, err] = requireTenantId(event);
	if (err) return err;

	const db = getDb();
	const data = await getHolidays(db, tenantId);

	return json({ data });
};

/**
 * POST /api/holidays
 * Create a new holiday.
 * Body validated against addHolidaySchema.
 */
export const POST: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [data, bodyErr] = await validateBody(event.request, addHolidaySchema);
	if (bodyErr) return bodyErr;

	const db = getDb();
	const created = await addHoliday(db, tenantId, data);

	return json({ data: created }, { status: 201 });
};
