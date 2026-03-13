import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireTenantId, validateUuid } from '$lib/server/api/utils';
import { getDb } from '@repo/db/client';
import {
	getByDeviceToken,
	getCustomerPreferences
} from '$lib/server/customers';

/**
 * GET /api/auth/me
 *
 * Extract x-device-token header → look up customer → return profile with preferences.
 * Returns 401 if token is missing or invalid.
 */
export const GET: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const deviceToken = event.request.headers.get('x-device-token');
	if (!deviceToken) {
		return json(
			{ error: 'INVALID_TOKEN' },
			{ status: 401 }
		);
	}

	// Validate UUID format before querying (device_token is a UUID column)
	const [validToken, uuidErr] = validateUuid(deviceToken);
	if (uuidErr) {
		return json(
			{ error: 'INVALID_TOKEN' },
			{ status: 401 }
		);
	}

	const db = getDb();
	const customer = await getByDeviceToken(db, tenantId, validToken);

	if (!customer) {
		return json(
			{ error: 'INVALID_TOKEN' },
			{ status: 401 }
		);
	}

	const preferences = await getCustomerPreferences(db, tenantId, customer.id);

	return json({
		data: {
			customer: {
				id: customer.id,
				name: customer.name,
				phone: customer.phone
			},
			preferences
		}
	});
};
