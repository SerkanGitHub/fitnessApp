import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireTenantId, validateBody } from '$lib/server/api/utils';
import { requestOtpSchema } from '$lib/validation/schemas';
import { normalizePhone } from '$lib/server/customers/phone';
import { checkRateLimit } from '$lib/server/auth/rate-limiter';
import { sendOtp } from '$lib/server/auth/twilio';

/**
 * POST /api/auth/request-otp
 *
 * Normalize phone → rate limit check → send OTP.
 * In dev mode, succeeds without Twilio credentials.
 */
export const POST: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [data, bodyErr] = await validateBody(event.request, requestOtpSchema);
	if (bodyErr) return bodyErr;

	let phone: string;
	try {
		phone = normalizePhone(data.phone);
	} catch {
		return json({ error: 'Invalid phone number' }, { status: 400 });
	}

	// Rate limit check
	const limit = checkRateLimit(phone);
	if (!limit.allowed) {
		const masked = '***' + phone.slice(-4);
		console.error(`[auth] Rate limit exceeded for ${masked}`);
		return json(
			{ error: 'RATE_LIMITED', retryAfter: limit.retryAfter },
			{ status: 429 }
		);
	}

	// Send OTP
	const result = await sendOtp(phone);
	if (!result.success) {
		return json(
			{ error: result.error ?? 'TWILIO_ERROR' },
			{ status: 502 }
		);
	}

	return json({ data: { sent: true } });
};
