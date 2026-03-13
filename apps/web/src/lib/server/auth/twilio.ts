/**
 * Twilio Verify wrapper with dev-mode bypass (D055).
 *
 * In non-production (NODE_ENV !== 'production'):
 *   - sendOtp() returns success immediately (no Twilio credentials needed)
 *   - verifyOtp() accepts code "000000" as valid
 *
 * In production:
 *   - Uses Twilio Verify V2 API via environment variables:
 *     TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SID
 */

import { env } from '$env/dynamic/private';

const DEV_CODE = '000000';
const TWILIO_TIMEOUT_MS = 5_000;

type OtpResult = {
	success: boolean;
	error?: string;
};

function isProduction(): boolean {
	return env.NODE_ENV === 'production';
}

function maskPhone(phone: string): string {
	if (phone.length <= 4) return '***' + phone;
	return '***' + phone.slice(-4);
}

// ---------------------------------------------------------------------------
// Send OTP
// ---------------------------------------------------------------------------

/**
 * Request an OTP to be sent to the given phone number.
 *
 * In dev: returns success immediately without calling Twilio.
 * In prod: calls Twilio Verify to send an SMS code.
 */
export async function sendOtp(phone: string): Promise<OtpResult> {
	// Dev bypass — BEFORE any Twilio call
	if (!isProduction()) {
		return { success: true };
	}

	// Production — Twilio Verify
	const accountSid = env.TWILIO_ACCOUNT_SID;
	const authToken = env.TWILIO_AUTH_TOKEN;
	const verifySid = env.TWILIO_VERIFY_SID;

	if (!accountSid || !authToken || !verifySid) {
		console.error('[auth] Twilio credentials not configured');
		return { success: false, error: 'TWILIO_ERROR' };
	}

	try {
		const url = `https://verify.twilio.com/v2/Services/${verifySid}/Verifications`;
		const credentials = btoa(`${accountSid}:${authToken}`);

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), TWILIO_TIMEOUT_MS);

		const response = await fetch(url, {
			method: 'POST',
			headers: {
				Authorization: `Basic ${credentials}`,
				'Content-Type': 'application/x-www-form-urlencoded'
			},
			body: new URLSearchParams({ To: phone, Channel: 'sms' }),
			signal: controller.signal
		});

		clearTimeout(timeout);

		if (!response.ok) {
			const body = await response.text();
			console.error(
				`[auth] Twilio error sending OTP to ${maskPhone(phone)}: ${response.status} ${body}`
			);
			return { success: false, error: 'TWILIO_ERROR' };
		}

		return { success: true };
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(`[auth] Twilio error: ${message}`);
		return { success: false, error: 'TWILIO_ERROR' };
	}
}

// ---------------------------------------------------------------------------
// Verify OTP
// ---------------------------------------------------------------------------

/**
 * Verify an OTP code against the given phone number.
 *
 * In dev: accepts "000000" as valid.
 * In prod: calls Twilio Verify to check the code.
 */
export async function verifyOtp(
	phone: string,
	code: string
): Promise<OtpResult> {
	// Dev bypass — BEFORE any Twilio call
	if (!isProduction()) {
		if (code === DEV_CODE) {
			return { success: true };
		}
		return { success: false, error: 'INVALID_CODE' };
	}

	// Production — Twilio Verify
	const accountSid = env.TWILIO_ACCOUNT_SID;
	const authToken = env.TWILIO_AUTH_TOKEN;
	const verifySid = env.TWILIO_VERIFY_SID;

	if (!accountSid || !authToken || !verifySid) {
		console.error('[auth] Twilio credentials not configured');
		return { success: false, error: 'TWILIO_ERROR' };
	}

	try {
		const url = `https://verify.twilio.com/v2/Services/${verifySid}/VerificationCheck`;
		const credentials = btoa(`${accountSid}:${authToken}`);

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), TWILIO_TIMEOUT_MS);

		const response = await fetch(url, {
			method: 'POST',
			headers: {
				Authorization: `Basic ${credentials}`,
				'Content-Type': 'application/x-www-form-urlencoded'
			},
			body: new URLSearchParams({ To: phone, Code: code }),
			signal: controller.signal
		});

		clearTimeout(timeout);

		if (!response.ok) {
			const body = await response.text();
			console.error(
				`[auth] Twilio verification error for ${maskPhone(phone)}: ${response.status} ${body}`
			);
			return { success: false, error: 'TWILIO_ERROR' };
		}

		const data = await response.json();

		if (data.status === 'approved') {
			return { success: true };
		}

		return { success: false, error: 'INVALID_CODE' };
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(`[auth] Twilio error: ${message}`);
		return { success: false, error: 'TWILIO_ERROR' };
	}
}
