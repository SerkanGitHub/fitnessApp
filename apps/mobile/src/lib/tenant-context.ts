/**
 * Tenant context utilities for the mobile app.
 *
 * Usage in child components:
 *   import { getTenantContext } from '$lib/tenant-context';
 *   const tenant = getTenantContext();
 *   // tenant.id, tenant.name, tenant.slug
 */
import { getContext } from 'svelte';
import type { TenantInfo } from '$lib/api';

const TENANT_CONTEXT_KEY = 'tenant';

/**
 * Get the tenant context set by the root layout.
 * Throws if tenant was not resolved (API unreachable).
 */
export function getTenantContext(): TenantInfo {
	const tenant = getContext<TenantInfo | null>(TENANT_CONTEXT_KEY);
	if (!tenant) {
		throw new Error(
			'Tenant context not available — is the API server running?'
		);
	}
	return tenant;
}

/** Context key exported for the layout to use. */
export { TENANT_CONTEXT_KEY };
