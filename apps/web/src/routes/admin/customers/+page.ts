import type { PageLoad } from './$types';
import { adminFetchJSON } from '$lib/admin/api';

export const ssr = false;

export interface CustomerRow {
	id: string;
	name: string;
	phone: string | null;
	noShowCount: number;
	lastNoShowAt: string | null;
	depositRequiredOverride: boolean;
}

interface CustomersResponse {
	data: CustomerRow[];
	noShowThreshold: number;
}

export const load: PageLoad = async ({ parent }) => {
	const { tenantId } = await parent();

	// adminFetchJSON extracts `body.data` — but we need the full envelope here
	// for the noShowThreshold field, so use a custom fetch
	const res = await fetch('/api/customers', {
		headers: { 'x-tenant-id': tenantId }
	});
	const body: { data: CustomerRow[]; noShowThreshold: number } = await res.json();

	if (!res.ok) {
		throw new Error((body as any).error ?? `API error ${res.status}`);
	}

	return {
		customers: body.data,
		noShowThreshold: body.noShowThreshold,
		tenantId
	};
};
