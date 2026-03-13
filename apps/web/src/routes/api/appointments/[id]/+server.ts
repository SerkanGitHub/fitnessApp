import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import {
	cancelAppointment,
	AppointmentNotFoundError
} from '$lib/server/appointments';
import { requireTenantId, validateUuid, notFound } from '$lib/server/api/utils';

/**
 * DELETE /api/appointments/[id]
 * Cancel an appointment by setting its status to 'cancelled'.
 * Returns 404 if the appointment doesn't exist.
 */
export const DELETE: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [id, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const db = getDb();

	try {
		const appointment = await cancelAppointment(db, tenantId, id);
		return json({ data: appointment });
	} catch (err) {
		if (err instanceof AppointmentNotFoundError) {
			return notFound();
		}
		throw err;
	}
};
