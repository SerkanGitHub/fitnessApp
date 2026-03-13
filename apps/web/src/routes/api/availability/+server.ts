import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { getAvailableSlots } from '$lib/server/scheduling';
import { availabilityQuerySchema } from '$lib/server/validation/schemas';
import { requireTenantId } from '$lib/server/api/utils';

/**
 * GET /api/availability?date=YYYY-MM-DD&serviceId=...&staffId=...
 * Returns available appointment slots for the given date.
 *
 * Query params validated against availabilityQuerySchema.
 * `date` is required; `serviceId` and `staffId` are optional filters.
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	// Parse query params into a plain object for zod validation
	const raw = {
		date: event.url.searchParams.get('date') ?? undefined,
		serviceId: event.url.searchParams.get('serviceId') ?? undefined,
		staffId: event.url.searchParams.get('staffId') ?? undefined
	};

	const result = availabilityQuerySchema.safeParse(raw);
	if (!result.success) {
		const firstIssue = result.error.issues[0];
		const path = firstIssue?.path?.join('.') || '';
		const message = path
			? `${path}: ${firstIssue?.message}`
			: firstIssue?.message ?? 'Validation failed';
		return json({ error: message }, { status: 400 });
	}

	const { date, serviceId, staffId } = result.data;

	const db = getDb();
	const slots = await getAvailableSlots(db, tenantId, date, serviceId, staffId);

	return json({ data: slots });
};
