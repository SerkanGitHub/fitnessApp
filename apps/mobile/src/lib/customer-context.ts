/**
 * Customer auth context for the mobile app.
 *
 * Provides customer identity and authentication state to all child components.
 * Set by the root layout after token validation / OTP verification.
 *
 * Usage in child components:
 *   import { getCustomerContext } from '$lib/customer-context';
 *   const ctx = getCustomerContext();
 *   // ctx.customer, ctx.deviceToken, ctx.isAuthenticated
 */
import { getContext, setContext } from 'svelte';
import type { CustomerProfile, CustomerPreferences } from '$lib/auth';

export const CUSTOMER_CONTEXT_KEY = 'customer';

/** The shape of the customer auth context provided to child components. */
export interface CustomerContextValue {
	/** The authenticated customer profile, or null if not authenticated. */
	customer: CustomerProfile | null;
	/** The device token used for API authentication, or null. */
	deviceToken: string | null;
	/** Customer preferences (preferred staff, service, visit history), or null. */
	preferences: CustomerPreferences | null;
	/** Whether the user is authenticated (has both customer profile and device token). */
	isAuthenticated: boolean;
}

/**
 * Set the customer context in the root layout.
 * Call this during component initialization.
 */
export function setCustomerContext(value: CustomerContextValue): CustomerContextValue {
	return setContext<CustomerContextValue>(CUSTOMER_CONTEXT_KEY, value);
}

/**
 * Get the customer context from a parent component.
 * Returns the context value — check `isAuthenticated` before accessing customer data.
 *
 * Must be called during component initialization.
 */
export function getCustomerContext(): CustomerContextValue {
	const ctx = getContext<CustomerContextValue | undefined>(CUSTOMER_CONTEXT_KEY);
	if (ctx === undefined) {
		throw new Error(
			'Customer context not available — was setCustomerContext() called in the layout?'
		);
	}
	return ctx;
}

/**
 * Create an authenticated customer context value.
 */
export function createAuthenticatedContext(
	customer: CustomerProfile,
	deviceToken: string,
	preferences: CustomerPreferences | null = null
): CustomerContextValue {
	return {
		customer,
		deviceToken,
		preferences,
		isAuthenticated: true
	};
}

/**
 * Create an unauthenticated customer context value.
 */
export function createUnauthenticatedContext(): CustomerContextValue {
	return {
		customer: null,
		deviceToken: null,
		preferences: null,
		isAuthenticated: false
	};
}
