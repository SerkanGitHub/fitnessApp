import type { LayoutLoad } from './$types';
<<<<<<< HEAD
<<<<<<< HEAD
import { resolveTenant, mobileFetch, SEED_TENANT_SLUG } from '$lib/api';
import { loadDeviceToken, clearAuthStorage } from '$lib/auth';
import type { CustomerProfile, CustomerPreferences } from '$lib/auth';

export const ssr = false;

/** Response shape from GET /api/auth/me */
interface AuthMeResponse {
	customer: {
		id: string;
		name: string;
		phone: string;
	};
	preferences: CustomerPreferences;
}

export const load: LayoutLoad = async () => {
	// 1. Resolve tenant
	let tenant;
	try {
		tenant = await resolveTenant(SEED_TENANT_SLUG);
	} catch (err) {
		const message =
			err instanceof Error ? err.message : 'Failed to connect to API';
		console.error('[mobile] Tenant resolution failed:', message);
		return {
			tenant: null as import('$lib/api').TenantInfo | null,
			tenantError: message,
			customer: null as CustomerProfile | null,
			deviceToken: null as string | null,
			preferences: null as CustomerPreferences | null
		};
	}

	// 2. Attempt auth restoration from stored device token
	let deviceToken: string | null = null;
	let customer: CustomerProfile | null = null;
	let preferences: CustomerPreferences | null = null;

	try {
		deviceToken = await loadDeviceToken();
	} catch (err) {
		console.error('[auth] Failed to load stored device token:', err);
	}

	if (deviceToken) {
		try {
			const res = await mobileFetch('/api/auth/me', tenant.id, {}, deviceToken);

			if (res.ok) {
				const body = await res.json();
				const data = body.data as AuthMeResponse;
				customer = data.customer;
				preferences = data.preferences;
				console.log(`[auth] Restored session for customer: ${customer.name}`);
			} else {
				// Token invalid or expired — clear stored auth
				console.error('[auth] Token validation failed, clearing stored auth');
				await clearAuthStorage();
				deviceToken = null;
			}
		} catch (err) {
			// Network error validating token — clear to avoid stale state
			console.error('[auth] Token validation failed, clearing stored auth');
			await clearAuthStorage();
			deviceToken = null;
		}
	}

	return {
		tenant,
		tenantError: null as string | null,
		customer,
		deviceToken,
		preferences
	};
=======
import { resolveTenant, SEED_TENANT_SLUG } from '$lib/api';
=======
import { resolveTenant, mobileFetch, SEED_TENANT_SLUG } from '$lib/api';
import { loadDeviceToken, clearAuthStorage } from '$lib/auth';
import type { CustomerProfile, CustomerPreferences } from '$lib/auth';
>>>>>>> gsd/M002/S02

export const ssr = false;

/** Response shape from GET /api/auth/me */
interface AuthMeResponse {
	customer: {
		id: string;
		name: string;
		phone: string;
	};
	preferences: CustomerPreferences;
}

export const load: LayoutLoad = async () => {
	// 1. Resolve tenant
	let tenant;
	try {
		tenant = await resolveTenant(SEED_TENANT_SLUG);
	} catch (err) {
		const message =
			err instanceof Error ? err.message : 'Failed to connect to API';
		console.error('[mobile] Tenant resolution failed:', message);
		return {
			tenant: null as import('$lib/api').TenantInfo | null,
			tenantError: message,
			customer: null as CustomerProfile | null,
			deviceToken: null as string | null,
			preferences: null as CustomerPreferences | null
		};
	}
<<<<<<< HEAD
>>>>>>> gsd/M002/S01
=======

	// 2. Attempt auth restoration from stored device token
	let deviceToken: string | null = null;
	let customer: CustomerProfile | null = null;
	let preferences: CustomerPreferences | null = null;

	try {
		deviceToken = await loadDeviceToken();
	} catch (err) {
		console.error('[auth] Failed to load stored device token:', err);
	}

	if (deviceToken) {
		try {
			const res = await mobileFetch('/api/auth/me', tenant.id, {}, deviceToken);

			if (res.ok) {
				const body = await res.json();
				const data = body.data as AuthMeResponse;
				customer = data.customer;
				preferences = data.preferences;
				console.log(`[auth] Restored session for customer: ${customer.name}`);
			} else {
				// Token invalid or expired — clear stored auth
				console.error('[auth] Token validation failed, clearing stored auth');
				await clearAuthStorage();
				deviceToken = null;
			}
		} catch (err) {
			// Network error validating token — clear to avoid stale state
			console.error('[auth] Token validation failed, clearing stored auth');
			await clearAuthStorage();
			deviceToken = null;
		}
	}

	return {
		tenant,
		tenantError: null as string | null,
		customer,
		deviceToken,
		preferences
	};
>>>>>>> gsd/M002/S02
};
