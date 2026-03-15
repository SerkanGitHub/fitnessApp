import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { eq, and } from 'drizzle-orm';
import { appointments, customers } from '@repo/db';
import { requireTenantId, validateUuid, validateBody, notFound } from '$lib/server/api/utils';
import { updateAppointmentStatusSchema } from '$lib/validation/schemas';
import { recordNoShow } from '$lib/server/customers/reputation';
import { notifyNoShowWarning } from '$lib/server/notifications/index';

// Statuses from which a transition to 'no_show' is allowed
const ALLOWED_NO_SHOW_FROM = new Set(['scheduled', 'confirmed', 'in_progress']);

/**
 * PATCH /api/appointments/[id]/status
 * Update an appointment's status. Currently supports transitioning to 'no_show'.
 * Validates that the current status allows the transition.
 * If transitioning to no_show and the appointment has a customerId,
 * records the no-show and fires a warning if the threshold was just crossed.
 */
export const PATCH: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [id, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const [body, bodyErr] = await validateBody(event.request, updateAppointmentStatusSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();

	// Fetch current appointment
	const [appointment] = await db
		.select()
		.from(appointments)
		.where(and(eq(appointments.id, id), eq(appointments.tenantId, tenantId)))
		.limit(1);

	if (!appointment) {
		return notFound();
	}

	// Validate status transition
	if (body.status === 'no_show') {
		if (!ALLOWED_NO_SHOW_FROM.has(appointment.status)) {
			return json(
				{
					error: `Cannot mark as no-show from status '${appointment.status}'. Allowed from: scheduled, confirmed, in_progress.`
				},
				{ status: 400 }
			);
		}
	}

	// Update appointment status
	const [updated] = await db
		.update(appointments)
		.set({
			status: body.status,
			updatedAt: new Date()
		})
		.where(and(eq(appointments.id, id), eq(appointments.tenantId, tenantId)))
		.returning();

	// If status is no_show and appointment has a customer, record the no-show
	if (body.status === 'no_show' && appointment.customerId) {
		console.log(
			`[appointments] Marked no-show: appointmentId=${id} customerId=${appointment.customerId}`
		);

		const result = await recordNoShow(db, tenantId, appointment.customerId);

		if (result?.thresholdJustCrossed) {
			// Fire-and-forget: notify customer about deposit requirement
			notifyNoShowWarning(db, tenantId, appointment.customerId).catch((err) =>
				console.error('[notifications] no-show warning dispatch error:', err)
			);
		}
	}

	return json({ data: updated });
};
