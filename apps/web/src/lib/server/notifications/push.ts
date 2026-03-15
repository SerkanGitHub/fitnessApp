/**
 * Firebase Cloud Messaging push notification wrapper.
 *
 * Dev mode bypass (D083): When NODE_ENV !== 'production', logs the push attempt
 * and returns a success stub without calling Firebase.
 *
 * Production: Uses Firebase Admin SDK with lazy initialization from
 * FIREBASE_SERVICE_ACCOUNT_KEY (JSON string env var).
 *
 * Signals:
 *   [notifications] DEV BYPASS: push — title="..." to ***<last4>
 *   [notifications] Push sent to ***<last4>
 *   [notifications] Push failed for ***<last4>: <error>
 */

import { env } from '$env/dynamic/private';

type PushResult = {
	success: boolean;
	bypassed?: boolean;
	staleToken?: boolean;
	error?: string;
};

let firebaseApp: import('firebase-admin').app.App | null = null;

function maskToken(token: string): string {
	if (token.length <= 4) return '***' + token;
	return '***' + token.slice(-4);
}

function isProduction(): boolean {
	return env.NODE_ENV === 'production';
}

/**
 * Lazily initialize Firebase Admin SDK from FIREBASE_SERVICE_ACCOUNT_KEY env var.
 * Returns the messaging instance, or null if credentials are missing.
 */
async function initFirebase(): Promise<import('firebase-admin').messaging.Messaging | null> {
	if (firebaseApp) {
		const { getMessaging } = await import('firebase-admin/messaging');
		return getMessaging(firebaseApp);
	}

	const keyJson = env.FIREBASE_SERVICE_ACCOUNT_KEY;
	if (!keyJson) {
		console.error('[notifications] FIREBASE_SERVICE_ACCOUNT_KEY not configured');
		return null;
	}

	try {
		const admin = await import('firebase-admin');
		const serviceAccount = JSON.parse(keyJson);
		firebaseApp = admin.initializeApp({
			credential: admin.credential.cert(serviceAccount)
		});
		const { getMessaging } = await import('firebase-admin/messaging');
		return getMessaging(firebaseApp);
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(`[notifications] Firebase init error: ${message}`);
		return null;
	}
}

/**
 * Send a push notification to a device token.
 *
 * In dev mode: logs bypass and returns success.
 * In production: sends via FCM and handles stale token errors.
 */
export async function sendPush(
	token: string,
	title: string,
	body: string,
	data?: Record<string, string>
): Promise<PushResult> {
	const masked = maskToken(token);

	// Dev bypass (D083)
	if (!isProduction()) {
		console.log(`[notifications] DEV BYPASS: push — title="${title}" to ${masked}`);
		return { success: true, bypassed: true };
	}

	try {
		const messaging = await initFirebase();
		if (!messaging) {
			return { success: false, error: 'Firebase not initialized' };
		}

		const message: import('firebase-admin/messaging').Message = {
			token,
			notification: { title, body },
			...(data ? { data } : {})
		};

		await messaging.send(message);
		console.log(`[notifications] Push sent to ${masked}`);
		return { success: true };
	} catch (err: unknown) {
		const error = err as { code?: string; message?: string };
		const code = error.code ?? '';
		const message = error.message ?? String(err);

		// Stale or invalid token — caller should remove it
		if (
			code === 'messaging/registration-token-not-registered' ||
			code === 'messaging/invalid-registration-token'
		) {
			console.warn(`[notifications] Stale push token for ${masked}: ${code}`);
			return { success: false, staleToken: true };
		}

		console.error(`[notifications] Push failed for ${masked}: ${message}`);
		return { success: false, error: message };
	}
}
