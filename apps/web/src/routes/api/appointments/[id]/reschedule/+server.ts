import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import {
	rescheduleAppointment,
	SlotConflictError,
	AppointmentNotFoundError
} from '$lib/server/appointments';
import { rescheduleAppointmentSchema } from '$lib/server/validation/schemas';
import {
	requireTenantId,
	validateBody,
	validateUuid,
	notFound,
	conflict
} from '$lib/server/api/utils';

/**
 * POST /api/appointments/[id]/reschedule
 * Reschedule an existing appointment to a new time slot.
 * Returns 404 if appointment not found, 409 on slot conflict.
 * Body validated against rescheduleAppointmentSchema.
 */
export const POST: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [id, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const [data, bodyErr] = await validateBody(event.request, rescheduleAppointmentSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();

	try {
		const appointment = await rescheduleAppointment(db, tenantId, id, {
			startTime: new Date(data.startTime),
			endTime: new Date(data.endTime),
			staffId: data.staffId
		});

		return json({ data: appointment });
	} catch (err) {
		if (err instanceof SlotConflictError) {
			return conflict(err.message);
		}
		if (err instanceof AppointmentNotFoundError) {
			return notFound();
		}
		throw err;
	}
};
