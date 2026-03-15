/**
 * POST /api/payments/create-intent
 *
 * Creates a Stripe PaymentIntent for a deposit-required booking.
 * Called by the mobile app after the AI chat signals that a deposit is needed.
 *
 * Auth: x-device-token header → resolves to customer.
 * Tenant: x-tenant-id header via requireTenantId().
 *
 * Body: { appointmentId: UUID }
 *
 * Returns: { data: { clientSecret, amount, currency, depositId } }
 *
 * Signals:
 *   [payments] create-intent: tenant=<id> appointment=<id> customer=<id>
 *   [payments] create-intent failed: <reason>
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { eq, and } from 'drizzle-orm';
import { getDb } from '@repo/db/client';
import { appointments, tenants, customers } from '@repo/db/schema';
import { requireTenantId, validateBody } from '$lib/server/api/utils';
import { createIntentSchema } from '$lib/validation/schemas';
import { createDepositIntent } from '$lib/server/payments/index';

export const POST: RequestHandler = async (event) => {
	// --- Tenant ---
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	// --- Customer auth via device token ---
	const deviceToken = event.request.headers.get('x-device-token');
	if (!deviceToken) {
		return json({ error: 'Missing device token' }, { status: 401 });
	}

	// --- Validate body ---
	const [data, bodyErr] = await validateBody(event.request, createIntentSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();

	// --- Look up customer by device token ---
	const [customer] = await db
		.select()
		.from(customers)
		.where(and(eq(customers.tenantId, tenantId), eq(customers.deviceToken, deviceToken)))
		.limit(1);

	if (!customer) {
		return json({ error: 'Invalid device token' }, { status: 401 });
	}

	// --- Look up appointment, verify it exists and belongs to tenant ---
	const [appointment] = await db
		.select()
		.from(appointments)
		.where(
			and(eq(appointments.id, data.appointmentId), eq(appointments.tenantId, tenantId))
		)
		.limit(1);

	if (!appointment) {
		console.log(`[payments] create-intent failed: appointment not found — ${data.appointmentId}`);
		return json({ error: 'Appointment not found' }, { status: 404 });
	}

	// --- Verify appointment belongs to this customer ---
	if (appointment.customerId && appointment.customerId !== customer.id) {
		console.log(`[payments] create-intent failed: appointment does not belong to customer`);
		return json({ error: 'Appointment not found' }, { status: 404 });
	}

	// --- Check tenant deposit configuration ---
	const [tenant] = await db
		.select()
		.from(tenants)
		.where(eq(tenants.id, tenantId))
		.limit(1);

	if (!tenant) {
		return json({ error: 'Tenant not found' }, { status: 404 });
	}

	if (!tenant.depositRequired) {
		console.log(`[payments] create-intent failed: deposits not required for tenant ${tenantId}`);
		return json({ error: 'Deposits not required for this studio' }, { status: 400 });
	}

	if (tenant.depositAmountCents < 50) {
		console.log(`[payments] create-intent failed: deposit amount too low — ${tenant.depositAmountCents}`);
		return json({ error: 'Deposit amount not configured' }, { status: 400 });
	}

	// --- Create deposit intent ---
	console.log(
		`[payments] create-intent: tenant=${tenantId} appointment=${data.appointmentId} customer=${customer.id}`
	);

	const result = await createDepositIntent(
		db,
		tenantId,
		customer.id,
		data.appointmentId,
		tenant.depositAmountCents,
		'eur'
	);

	if (!result.success) {
		console.error(`[payments] create-intent failed: ${result.error}`);
		return json({ error: 'Failed to create payment intent' }, { status: 500 });
	}

	return json({
		data: {
			clientSecret: result.clientSecret,
			amount: tenant.depositAmountCents,
			currency: 'eur',
			depositId: result.depositId
		}
	});
};
