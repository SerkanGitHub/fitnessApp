/**
 * Device token and customer profile persistence via @capacitor/preferences.
 *
 * Persists auth state across app restarts so returning users skip OTP.
 * Preferences stores string values — objects are JSON serialized.
 */
import { Preferences } from '@capacitor/preferences';

const DEVICE_TOKEN_KEY = 'deviceToken';
const CUSTOMER_PROFILE_KEY = 'customerProfile';

/** Shape of the cached customer profile (mirrors /api/auth/me response). */
export interface CustomerProfile {
	id: string;
	name: string;
	phone: string;
}

/** Shape of customer preferences returned from /api/auth/me. */
export interface CustomerPreferences {
	preferredStaffId: string | null;
	preferredStaffName: string | null;
	preferredServiceId: string | null;
	preferredServiceName: string | null;
	lastVisit: string | null;
	visitCount: number;
}

/**
 * Save the device token to persistent storage.
 */
export async function saveDeviceToken(token: string): Promise<void> {
	await Preferences.set({ key: DEVICE_TOKEN_KEY, value: token });
}

/**
 * Load the device token from persistent storage.
 * Returns null if no token has been saved.
 */
export async function loadDeviceToken(): Promise<string | null> {
	const { value } = await Preferences.get({ key: DEVICE_TOKEN_KEY });
	return value;
}

/**
 * Remove the device token from persistent storage.
 */
export async function clearDeviceToken(): Promise<void> {
	await Preferences.remove({ key: DEVICE_TOKEN_KEY });
}

/**
 * Save the customer profile to persistent storage.
 * JSON-serialized since Preferences is string-only.
 */
export async function saveCustomerProfile(profile: CustomerProfile): Promise<void> {
	await Preferences.set({
		key: CUSTOMER_PROFILE_KEY,
		value: JSON.stringify(profile)
	});
}

/**
 * Load the cached customer profile from persistent storage.
 * Returns null if no profile has been saved or if parsing fails.
 */
export async function loadCustomerProfile(): Promise<CustomerProfile | null> {
	const { value } = await Preferences.get({ key: CUSTOMER_PROFILE_KEY });
	if (!value) return null;

	try {
		return JSON.parse(value) as CustomerProfile;
	} catch {
		console.error('[auth] Failed to parse cached customer profile, clearing');
		await Preferences.remove({ key: CUSTOMER_PROFILE_KEY });
		return null;
	}
}

/**
 * Clear all auth-related persistent storage.
 * Called when a token is invalid/expired or user logs out.
 */
export async function clearAuthStorage(): Promise<void> {
	await Promise.all([
		Preferences.remove({ key: DEVICE_TOKEN_KEY }),
		Preferences.remove({ key: CUSTOMER_PROFILE_KEY })
	]);
}
