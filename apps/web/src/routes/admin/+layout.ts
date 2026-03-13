import type { LayoutLoad } from './$types';
import { resolveTenant, SEED_TENANT_SLUG } from '$lib/admin/api';

export const ssr = false;

export const load: LayoutLoad = async ({ fetch }) => {
	const tenant = await resolveTenant(fetch, SEED_TENANT_SLUG);

	return {
		tenantId: tenant.id,
		tenantName: tenant.name,
		tenantSlug: tenant.slug
	};
};
