import { and, eq, gte, lt, notInArray } from 'drizzle-orm';
import { appointments, services } from '@repo/db/schema';
import { tenantDb } from '@repo/db/tenant';
import type { Database } from '@repo/db/client';
import { getStudioHours, isHoliday } from '../hours/index';
import { getStaffShifts } from '../shifts/index';
import { getStaff, getStaffForService } from '../staff/index';
import { getServiceById } from '../services/index';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type AvailableSlot = {
	staffId: string;
	startTime: Date;
	endTime: Date;
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Convert a "HH:MM" or "HH:MM:SS" time string to minutes since midnight.
 */
export function timeToMinutes(timeStr: string): number {
	const parts = timeStr.split(':');
	return Number(parts[0]) * 60 + Number(parts[1]);
}

/**
 * Create a Date object representing a specific minute-of-day on a given date.
 * Uses UTC to avoid timezone drift (D028 convention).
 */
export function minutesToDate(dateStr: string, minutes: number): Date {
	const d = new Date(dateStr + 'T00:00:00Z');
	d.setUTCHours(0, 0, 0, 0);
	d.setUTCMinutes(minutes);
	return d;
}

// ---------------------------------------------------------------------------
// Statuses that block slots — only active appointments occupy time
// ---------------------------------------------------------------------------

const BLOCKING_STATUSES = ['scheduled', 'confirmed', 'in_progress'] as const;

// ---------------------------------------------------------------------------
// Core Engine
// ---------------------------------------------------------------------------

/**
 * Compute available appointment slots for a given date.
 *
 * Intersects five constraint layers:
 *   1. Studio hours — is the studio open this day?
 *   2. Holidays — is the date a closed holiday?
 *   3. Staff eligibility — filtered by staffId/serviceId or all active
 *   4. Staff shifts — windows where each staff member works
 *   5. Existing bookings — occupied time including buffer
 *
 * Returns slots at 15-minute intervals, sorted by startTime then staffId.
 */
export async function getAvailableSlots(
	db: Database,
	tenantId: string,
	date: string,
	serviceId?: string,
	staffId?: string
): Promise<AvailableSlot[]> {
	const SLOT_INTERVAL = 15; // minutes

	// -----------------------------------------------------------------------
	// 1. Studio hours — check if studio is open on this day of week
	// -----------------------------------------------------------------------
	const dayOfWeek = new Date(date).getUTCDay();
	const allHours = await getStudioHours(db, tenantId);
	const dayHours = allHours.find((h) => h.dayOfWeek === dayOfWeek);

	// No hours configured or studio explicitly closed → no slots
	if (!dayHours || dayHours.isClosed) {
		return [];
	}

	const studioOpenMin = timeToMinutes(dayHours.openTime);
	const studioCloseMin = timeToMinutes(dayHours.closeTime);

	// -----------------------------------------------------------------------
	// 2. Holidays — if closed holiday, no slots
	// -----------------------------------------------------------------------
	if (await isHoliday(db, tenantId, date)) {
		return [];
	}

	// -----------------------------------------------------------------------
	// 3. Determine service duration (defaults to SLOT_INTERVAL if no service)
	// -----------------------------------------------------------------------
	let serviceDuration = SLOT_INTERVAL;
	if (serviceId) {
		const svc = await getServiceById(db, tenantId, serviceId);
		if (svc) {
			serviceDuration = svc.durationMinutes;
		}
	}

	// -----------------------------------------------------------------------
	// 4. Determine eligible staff
	// -----------------------------------------------------------------------
	let eligibleStaff: { id: string }[];

	if (staffId) {
		eligibleStaff = [{ id: staffId }];
	} else if (serviceId) {
		eligibleStaff = await getStaffForService(db, tenantId, serviceId);
	} else {
		eligibleStaff = await getStaff(db, tenantId);
	}

	if (eligibleStaff.length === 0) {
		return [];
	}

	// -----------------------------------------------------------------------
	// 5. Compute day boundaries for appointment query
	// -----------------------------------------------------------------------
	const dayStart = minutesToDate(date, 0);
	const dayEnd = minutesToDate(date, 24 * 60);

	// -----------------------------------------------------------------------
	// 6. For each staff member, compute available slots
	// -----------------------------------------------------------------------
	const slots: AvailableSlot[] = [];

	for (const member of eligibleStaff) {
		// 6a. Get shifts for this day of week
		const allShifts = await getStaffShifts(db, tenantId, member.id);
		const dayShifts = allShifts.filter((s) => s.dayOfWeek === dayOfWeek);

		if (dayShifts.length === 0) {
			continue; // No shifts → no slots for this staff member
		}

		// 6b. Fetch existing non-cancelled appointments for this staff member today
		const existingAppointments = await db
			.select()
			.from(appointments)
			.where(
				and(
					eq(appointments.tenantId, tenantId),
					eq(appointments.staffId, member.id),
					gte(appointments.startTime, dayStart),
					lt(appointments.startTime, dayEnd),
					notInArray(appointments.status, ['cancelled', 'no_show'])
				)
			);

		// Convert existing appointments to occupied minute-ranges [startMin, endMin)
		// endMin includes bufferMinutes
		const occupied = existingAppointments.map((appt) => {
			const startMin =
				appt.startTime.getUTCHours() * 60 + appt.startTime.getUTCMinutes();
			const endMin =
				appt.endTime.getUTCHours() * 60 +
				appt.endTime.getUTCMinutes() +
				appt.bufferMinutes;
			return { startMin, endMin };
		});

		// 6c. Generate candidate slots within each shift
		for (const shift of dayShifts) {
			const shiftStartMin = timeToMinutes(shift.startTime);
			const shiftEndMin = timeToMinutes(shift.endTime);

			for (
				let candidateMin = shiftStartMin;
				candidateMin + serviceDuration <= shiftEndMin &&
				candidateMin + serviceDuration <= studioCloseMin;
				candidateMin += SLOT_INTERVAL
			) {
				// Ensure candidate starts no earlier than studio open
				if (candidateMin < studioOpenMin) {
					continue;
				}

				const candidateEndMin = candidateMin + serviceDuration;

				// Check overlap with occupied windows
				const isBlocked = occupied.some(
					(o) => candidateMin < o.endMin && candidateEndMin > o.startMin
				);

				if (!isBlocked) {
					slots.push({
						staffId: member.id,
						startTime: minutesToDate(date, candidateMin),
						endTime: minutesToDate(date, candidateEndMin)
					});
				}
			}
		}
	}

	// -----------------------------------------------------------------------
	// 7. Sort by startTime, then by staffId for deterministic output
	// -----------------------------------------------------------------------
	slots.sort((a, b) => {
		const timeDiff = a.startTime.getTime() - b.startTime.getTime();
		if (timeDiff !== 0) return timeDiff;
		return a.staffId.localeCompare(b.staffId);
	});

	return slots;
}
