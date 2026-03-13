import type { PageLoad } from './$types';
import { adminFetchJSON } from '$lib/admin/api';

export const ssr = false;

export interface StaffRow {
	id: string;
	tenantId: string;
	name: string;
	email: string | null;
	phone: string | null;
	active: boolean;
	sortOrder: number;
	createdAt: string;
	updatedAt: string;
}

export const load: PageLoad = async ({ parent }) => {
	const { tenantId } = await parent();

	const staff = await adminFetchJSON<StaffRow[]>(
		'/api/staff?all=true',
		tenantId
	);

	return { staff, tenantId };
};
