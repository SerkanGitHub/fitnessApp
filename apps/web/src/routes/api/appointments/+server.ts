import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import {
	getAppointments,
	createAppointment,
	SlotConflictError
} from '$lib/server/appointments';
import { createAppointmentSchema } from '$lib/server/validation/schemas';
import { requireTenantId, validateBody, conflict } from '$lib/server/api/utils';

/**
 * GET /api/appointments?from=ISO&to=ISO&staffId=UUID&status=string
 * List appointments for the tenant with optional filters.
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const fromParam = event.url.searchParams.get('from');
	const toParam = event.url.searchParams.get('to');
	const staffId = event.url.searchParams.get('staffId') ?? undefined;
	const status = event.url.searchParams.get('status') ?? undefined;

	const db = getDb();
	const data = await getAppointments(db, tenantId, {
		from: fromParam ? new Date(fromParam) : undefined,
		to: toParam ? new Date(toParam) : undefined,
		staffId,
		status
	});

	return json({ data });
};

/**
 * POST /api/appointments
 * Create a new appointment.
 * Returns 201 on success, 409 on slot conflict.
 * Body validated against createAppointmentSchema.
 */
export const POST: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [data, bodyErr] = await validateBody(event.request, createAppointmentSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();

	try {
		const appointment = await createAppointment(db, tenantId, {
			staffId: data.staffId,
			serviceId: data.serviceId,
			customerName: data.customerName,
			customerPhone: data.customerPhone,
			startTime: new Date(data.startTime),
			endTime: new Date(data.endTime),
			bufferMinutes: data.bufferMinutes,
			isWalkIn: data.isWalkIn,
			notes: data.notes
		});

		return json({ data: appointment }, { status: 201 });
	} catch (err) {
		if (err instanceof SlotConflictError) {
			return conflict(err.message);
		}
		throw err;
	}
};
