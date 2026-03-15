import type { PageLoad } from './$types';
import { adminFetchJSON } from '$lib/admin/api';

export const ssr = false;

export interface DepositSettings {
	depositAmountCents: number;
	cancellationCutoffHours: number;
	depositRequired: boolean;
}

export const load: PageLoad = async ({ parent }) => {
	const { tenantId } = await parent();

	const settings = await adminFetchJSON<DepositSettings>(
		'/api/tenants/settings',
		tenantId
	);

	return { settings, tenantId };
};
