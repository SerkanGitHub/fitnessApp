/**
 * Twilio Programmable SMS wrapper with dev-mode bypass (D083).
 *
 * Follows the exact raw-fetch pattern from twilio.ts (OTP module):
 *   - Basic auth with TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN
 *   - 5-second AbortController timeout
 *   - form-encoded body
 *
 * This is a separate module from twilio.ts (OTP). Both share credentials
 * but serve different Twilio products (Verify vs Programmable SMS).
 *
 * Signals:
 *   [notifications] DEV BYPASS: SMS to ***<last4> — "<truncated body>"
 *   [notifications] SMS sent to ***<last4>
 *   [notifications] SMS failed for ***<last4>: <error>
 */

import { env } from '$env/dynamic/private';

const TWILIO_TIMEOUT_MS = 5_000;

type SmsResult = {
	success: boolean;
	error?: string;
	bypassed?: boolean;
};

function isProduction(): boolean {
	return env.NODE_ENV === 'production';
}

function maskPhone(phone: string): string {
	if (phone.length <= 4) return '***' + phone;
	return '***' + phone.slice(-4);
}

function truncateBody(body: string, maxLen = 40): string {
	return body.length > maxLen ? body.slice(0, maxLen) + '…' : body;
}

/**
 * Send an SMS message via Twilio Programmable Messaging.
 *
 * In dev mode: logs bypass and returns success.
 * In production: sends via Twilio REST API.
 */
export async function sendSms(phone: string, body: string): Promise<SmsResult> {
	const masked = maskPhone(phone);

	// Dev bypass (D083)
	if (!isProduction()) {
		console.log(
			`[notifications] DEV BYPASS: SMS to ${masked} — "${truncateBody(body)}"`
		);
		return { success: true, bypassed: true };
	}

	const accountSid = env.TWILIO_ACCOUNT_SID;
	const authToken = env.TWILIO_AUTH_TOKEN;
	const fromNumber = env.TWILIO_FROM_NUMBER;

	if (!accountSid || !authToken || !fromNumber) {
		console.error('[notifications] Twilio SMS credentials not configured');
		return { success: false, error: 'TWILIO_NOT_CONFIGURED' };
	}

	try {
		const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
		const credentials = btoa(`${accountSid}:${authToken}`);

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), TWILIO_TIMEOUT_MS);

		const response = await fetch(url, {
			method: 'POST',
			headers: {
				Authorization: `Basic ${credentials}`,
				'Content-Type': 'application/x-www-form-urlencoded'
			},
			body: new URLSearchParams({
				To: phone,
				From: fromNumber,
				Body: body
			}),
			signal: controller.signal
		});

		clearTimeout(timeout);

		if (!response.ok) {
			const responseBody = await response.text();
			console.error(
				`[notifications] SMS failed for ${masked}: ${response.status} ${responseBody}`
			);
			return { success: false, error: `TWILIO_ERROR_${response.status}` };
		}

		console.log(`[notifications] SMS sent to ${masked}`);
		return { success: true };
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(`[notifications] SMS error for ${masked}: ${message}`);
		return { success: false, error: message };
	}
}
