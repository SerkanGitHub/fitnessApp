import type { PageLoad } from './$types';
import { adminFetchJSON } from '$lib/admin/api';

export const ssr = false;

export interface ServiceRow {
	id: string;
	tenantId: string;
	name: string;
	description: string | null;
	durationMinutes: number;
	price: number;
	currency: string;
	active: boolean;
	sortOrder: number;
	createdAt: string;
	updatedAt: string;
}

export const load: PageLoad = async ({ parent }) => {
	const { tenantId } = await parent();

	const services = await adminFetchJSON<ServiceRow[]>(
		'/api/services?all=true',
		tenantId
	);

	return { services, tenantId };
};
