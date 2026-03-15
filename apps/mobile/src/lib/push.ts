/**
 * Capacitor push notification module.
 *
 * Handles permission requests, FCM token registration, foreground notification
 * display, and tap handling. Called on every app launch (D082 — tokens rotate).
 *
 * On web platforms this is a no-op (bail-out to avoid crashes).
 */
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { Preferences } from '@capacitor/preferences';
import { mobileFetch } from '$lib/api';

const PUSH_FCM_TOKEN_KEY = 'pushFcmToken';

/** All active listener handles for cleanup. */
let listenerHandles: Array<{ remove: () => Promise<void> }> = [];

/**
 * Create the default Android notification channel.
 * Required for Android 8+ (API 26+) — notifications are silently dropped without a channel.
 * No-op on iOS (Capacitor guards internally).
 */
async function createDefaultChannel(): Promise<void> {
	if (Capacitor.getPlatform() !== 'android') return;

	try {
		await PushNotifications.createChannel({
			id: 'default',
			name: 'Allgemein',
			importance: 5,
			description: 'Terminbenachrichtigungen'
		});
		console.log('[push] Created default Android channel');
	} catch (err) {
		console.error('[push] Channel creation error:', err);
	}
}

/**
 * Initialize push notifications: request permissions, register with APNs/FCM,
 * and forward the token to our API on every launch.
 *
 * @param tenantId    - Tenant UUID for the API call
 * @param deviceToken - Device auth token for the x-device-token header
 */
export async function initPushNotifications(
	tenantId: string,
	deviceToken: string
): Promise<void> {
	// Bail out on web — PushNotifications plugin is native-only
	if (!Capacitor.isNativePlatform()) {
		console.log('[push] Skipping push init — not a native platform');
		return;
	}

	// Create Android notification channel (required for Android 8+)
	await createDefaultChannel();

	try {
		// Request permission
		const permResult = await PushNotifications.requestPermissions();
		if (permResult.receive !== 'granted') {
			console.log('[push] Push permission not granted:', permResult.receive);
			return;
		}

		// Register with APNs/FCM
		await PushNotifications.register();

		// Listen for successful registration → forward token to server
		const registrationHandle = await PushNotifications.addListener(
			'registration',
			async (token) => {
				console.log('[push] Registered with FCM');

				// Cache in Preferences for offline access
				await Preferences.set({ key: PUSH_FCM_TOKEN_KEY, value: token.value });

				// Forward to our API
				try {
					const res = await mobileFetch(
						'/api/push/register',
						tenantId,
						{
							method: 'POST',
							body: JSON.stringify({ token: token.value })
						},
						deviceToken
					);

					if (!res.ok) {
						const body = await res.json().catch(() => ({}));
						console.error('[push] Token registration API error:', res.status, body);
					}
				} catch (err) {
					console.error('[push] Token registration network error:', err);
				}
			}
		);
		listenerHandles.push(registrationHandle);

		// Listen for registration errors (expected on simulator)
		const errorHandle = await PushNotifications.addListener(
			'registrationError',
			(err) => {
				console.error('[push] Registration error:', err);
			}
		);
		listenerHandles.push(errorHandle);

		// Listen for foreground notifications
		const foregroundHandle = await PushNotifications.addListener(
			'pushNotificationReceived',
			(notification) => {
				console.log('[push] Foreground notification:', notification.title, notification.body);
			}
		);
		listenerHandles.push(foregroundHandle);

		// Listen for notification tap (user opened notification)
		const tapHandle = await PushNotifications.addListener(
			'pushNotificationActionPerformed',
			(action) => {
				console.log('[push] Notification tapped:', action.notification.title);
			}
		);
		listenerHandles.push(tapHandle);
	} catch (err) {
		console.error('[push] Init error:', err);
	}
}

/**
 * Remove all push notification listeners.
 * Call during component teardown or logout.
 */
export async function cleanupPushListeners(): Promise<void> {
	for (const handle of listenerHandles) {
		try {
			await handle.remove();
		} catch {
			// Ignore cleanup errors
		}
	}
	listenerHandles = [];
}
