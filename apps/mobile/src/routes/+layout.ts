import type { LayoutLoad } from './$types';
import { resolveTenant, SEED_TENANT_SLUG } from '$lib/api';

export const ssr = false;

export const load: LayoutLoad = async () => {
	try {
		const tenant = await resolveTenant(SEED_TENANT_SLUG);

		return {
			tenant,
			tenantError: null as string | null
		};
	} catch (err) {
		const message =
			err instanceof Error ? err.message : 'Failed to connect to API';

		console.error('[mobile] Tenant resolution failed:', message);

		return {
			tenant: null as import('$lib/api').TenantInfo | null,
			tenantError: message
		};
	}
};
