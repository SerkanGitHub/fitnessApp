import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireTenantId, validateUuid } from '$lib/server/api/utils';
import { getDb } from '@repo/db/client';
import { getByDeviceToken } from '$lib/server/customers';
import { customers } from '@repo/db/schema';
import { eq } from 'drizzle-orm';

/**
 * POST /api/push/register
 *
 * Registers an FCM push token for a customer.
 * Called on every app launch (D082 — tokens can rotate).
 *
 * Auth: x-tenant-id + x-device-token headers (same as /api/auth/me).
 * Body: { token: string } — the FCM registration token.
 *
 * Updates the customer's pushToken column and returns { data: { registered: true } }.
 */
export const POST: RequestHandler = async (event) => {
	// Validate tenant
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	// Validate device token auth
	const deviceToken = event.request.headers.get('x-device-token');
	if (!deviceToken) {
		return json({ error: 'Missing device token' }, { status: 401 });
	}

	const [validToken, uuidErr] = validateUuid(deviceToken);
	if (uuidErr) {
		return json({ error: 'Invalid device token' }, { status: 401 });
	}

	// Look up customer by device token
	const db = getDb();
	const customer = await getByDeviceToken(db, tenantId, validToken);
	if (!customer) {
		return json({ error: 'Customer not found' }, { status: 401 });
	}

	// Parse and validate body
	let body: unknown;
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid JSON body' }, { status: 400 });
	}

	const token =
		typeof body === 'object' && body !== null && 'token' in body
			? (body as { token: unknown }).token
			: undefined;

	if (!token || typeof token !== 'string' || token.trim().length === 0) {
		return json({ error: 'Missing or empty token' }, { status: 400 });
	}

	// Persist the push token on the customer row
	await db
		.update(customers)
		.set({ pushToken: token.trim(), updatedAt: new Date() })
		.where(eq(customers.id, customer.id));

	// Mask phone for logging: show last 4 digits
	const maskedPhone = `***${customer.phone.slice(-4)}`;
	console.log(`[push] Registered push token for customer ${maskedPhone}`);

	return json({ data: { registered: true } });
};
