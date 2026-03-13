import type { PageLoad } from './$types';
import { adminFetchJSON } from '$lib/admin/api';
import { goto } from '$app/navigation';
import type { StaffRow } from '../+page';

export interface CapabilityRow {
	id: string;
	tenantId: string;
	staffId: string;
	serviceId: string;
	service: {
		id: string;
		name: string;
		durationMinutes: number;
		price: number;
		active: boolean;
	};
}

export interface ShiftRow {
	id: string;
	tenantId: string;
	staffId: string;
	dayOfWeek: number;
	startTime: string;
	endTime: string;
}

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
}

export const ssr = false;

export const load: PageLoad = async ({ parent, params }) => {
	const { tenantId } = await parent();

	try {
		const [staff, capabilities, shifts, services] = await Promise.all([
			adminFetchJSON<StaffRow>(`/api/staff/${params.id}`, tenantId),
			adminFetchJSON<CapabilityRow[]>(`/api/staff/${params.id}/capabilities`, tenantId),
			adminFetchJSON<ShiftRow[]>(`/api/staff/${params.id}/shifts`, tenantId),
			adminFetchJSON<ServiceRow[]>('/api/services', tenantId)
		]);

		return { staff, capabilities, shifts, services, tenantId };
	} catch {
		goto('/admin/staff');
		return { staff: null, capabilities: [], shifts: [], services: [], tenantId };
	}
};
