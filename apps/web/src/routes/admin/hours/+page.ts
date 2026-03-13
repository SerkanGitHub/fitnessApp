import type { PageLoad } from './$types';
import { adminFetchJSON } from '$lib/admin/api';

export const ssr = false;

export interface StudioHourRow {
	id: string;
	tenantId: string;
	dayOfWeek: number;
	openTime: string;
	closeTime: string;
	isClosed: boolean;
}

export interface HolidayRow {
	id: string;
	tenantId: string;
	date: string;
	name: string | null;
	isClosed: boolean;
}

export const load: PageLoad = async ({ parent }) => {
	const { tenantId } = await parent();

	const [hours, holidays] = await Promise.all([
		adminFetchJSON<StudioHourRow[]>('/api/hours', tenantId),
		adminFetchJSON<HolidayRow[]>('/api/holidays', tenantId)
	]);

	return { hours, holidays, tenantId };
};
