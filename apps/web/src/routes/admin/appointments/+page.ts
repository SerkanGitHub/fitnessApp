import type { PageLoad } from './$types';
import { adminFetchJSON } from '$lib/admin/api';

export const ssr = false;

export interface AppointmentRow {
	id: string;
	tenantId: string;
	staffId: string;
	serviceId: string;
	customerName: string;
	customerPhone: string | null;
	startTime: string;
	endTime: string;
	status: 'scheduled' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
	bufferMinutes: number;
	isWalkIn: boolean;
	notes: string | null;
	createdAt: string;
	updatedAt: string;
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
	createdAt: string;
	updatedAt: string;
}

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

/**
 * Compute the first and last day of a month with a few days buffer
 * so calendar cells for adjacent months also have data.
 */
function getMonthRange(year: number, month: number): { from: string; to: string } {
	// Start from 7 days before the 1st (covers previous month overflow in calendar grid)
	const from = new Date(year, month - 1, -6);
	// End 7 days after the last day of the month (covers next month overflow)
	const to = new Date(year, month, 7);

	return {
		from: formatDateISO(from),
		to: formatDateISO(to)
	};
}

function formatDateISO(d: Date): string {
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

export const load: PageLoad = async ({ parent }) => {
	const { tenantId } = await parent();

	const now = new Date();
	const year = now.getFullYear();
	const month = now.getMonth() + 1;
	const { from, to } = getMonthRange(year, month);

	const [appointments, services, staff] = await Promise.all([
		adminFetchJSON<AppointmentRow[]>(`/api/appointments?from=${from}&to=${to}`, tenantId),
		adminFetchJSON<ServiceRow[]>('/api/services?all=true', tenantId),
		adminFetchJSON<StaffRow[]>('/api/staff?all=true', tenantId)
	]);

	return {
		appointments,
		services,
		staff,
		tenantId,
		initialMonth: month,
		initialYear: year
	};
};
