import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireTenantId, validateBody } from '$lib/server/api/utils';
import { verifyOtpSchema } from '$lib/validation/schemas';
import { normalizePhone } from '$lib/server/customers/phone';
import { verifyOtp } from '$lib/server/auth/twilio';
import { getDb } from '@repo/db/client';
import {
	createOrUpdateByPhone,
	updateDeviceToken
} from '$lib/server/customers';

/**
 * POST /api/auth/verify-otp
 *
 * Normalize phone → verify OTP code → upsert customer → generate device token → return profile.
 * In dev mode, code "000000" is accepted without Twilio.
 */
export const POST: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [data, bodyErr] = await validateBody(event.request, verifyOtpSchema);
	if (bodyErr) return bodyErr;

	let phone: string;
	try {
		phone = normalizePhone(data.phone);
	} catch {
		return json({ error: 'Invalid phone number' }, { status: 400 });
	}

	// Verify OTP
	const result = await verifyOtp(phone, data.code);
	if (!result.success) {
		const status = result.error === 'TWILIO_ERROR' ? 502 : 400;
		return json({ error: result.error ?? 'INVALID_CODE' }, { status });
	}

	// Upsert customer by phone
	const db = getDb();
	const customer = await createOrUpdateByPhone(db, tenantId, phone);

	// Generate UUID device token and persist
	const deviceToken = crypto.randomUUID();
	await updateDeviceToken(db, tenantId, customer.id, deviceToken);

	return json({
		data: {
			customer: {
				id: customer.id,
				name: customer.name,
				phone: customer.phone
			},
			deviceToken
		}
	});
};
