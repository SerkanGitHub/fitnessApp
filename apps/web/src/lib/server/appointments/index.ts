import { and, eq, gte, lte, lt, notInArray, sql as drizzleSql } from 'drizzle-orm';
import { appointments } from '@repo/db/schema';
import { tenantDb } from '@repo/db/tenant';
import type { Database } from '@repo/db/client';
import { getServiceById } from '../services/index';
import { getStaffById, getStaffForService } from '../staff/index';
import { isStaffAvailable } from '../shifts/index';

// ---------------------------------------------------------------------------
// Error Types
// ---------------------------------------------------------------------------

/**
 * Thrown when a booking attempt targets a slot that is already occupied.
 * Carries correlation data for diagnostic inspection.
 *
 * Callers check `error.code === 'SLOT_CONFLICT'` programmatically.
 */
export class SlotConflictError extends Error {
	readonly code = 'SLOT_CONFLICT' as const;
	readonly staffId: string;
	readonly date: string;

	constructor(staffId: string, date: string, requestedSlot?: string) {
		super(
			`Slot conflict for staff ${staffId} on ${date}${requestedSlot ? ` at ${requestedSlot}` : ''}`
		);
		this.name = 'SlotConflictError';
		this.staffId = staffId;
		this.date = date;
	}
}

/**
 * Thrown when a mutation targets an appointment ID that doesn't exist or belongs to another tenant.
 *
 * Callers check `error.code === 'APPOINTMENT_NOT_FOUND'` programmatically.
 */
export class AppointmentNotFoundError extends Error {
	readonly code = 'APPOINTMENT_NOT_FOUND' as const;

	constructor(appointmentId: string) {
		super(`Appointment not found: ${appointmentId}`);
		this.name = 'AppointmentNotFoundError';
	}
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CreateAppointmentInput = {
	staffId: string;
	serviceId: string;
	customerName: string;
	customerPhone?: string;
<<<<<<< HEAD
<<<<<<< HEAD
	customerId?: string;
=======
>>>>>>> gsd/M001/S04
=======
	customerId?: string;
>>>>>>> gsd/M002/S02
	startTime: Date;
	endTime: Date;
	bufferMinutes?: number;
	isWalkIn?: boolean;
	notes?: string;
};

export type RescheduleInput = {
	startTime: Date;
	endTime: Date;
	staffId?: string;
};

export type GetAppointmentsOpts = {
	from?: Date;
	to?: Date;
	staffId?: string;
	status?: string;
<<<<<<< HEAD
<<<<<<< HEAD
	customerId?: string;
=======
>>>>>>> gsd/M001/S04
=======
	customerId?: string;
>>>>>>> gsd/M002/S03
};

type AppointmentRow = typeof appointments.$inferSelect;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Deterministic bigint hash for advisory lock key.
 *
 * Combines tenantId + staffId + date into a single string, then computes
 * a FNV-1a 32-bit hash (safe for JS number / PG bigint).
 */
export function hashLockKey(tenantId: string, staffId: string, date: string): string {
	const input = `${tenantId}:${staffId}:${date}`;

	let hash = 0x811c9dc5; // FNV offset basis
	for (let i = 0; i < input.length; i++) {
		hash ^= input.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193); // FNV prime
	}

	// Convert to unsigned 32-bit to avoid negative bigint in PG
	return String(hash >>> 0);
}

/**
 * Format a Date to "YYYY-MM-DD" in UTC (for lock key derivation).
 */
function dateToDateStr(d: Date): string {
	return d.toISOString().slice(0, 10);
}

/**
 * Statuses that do NOT block time slots.
 * Cancelled and no_show appointments are non-blocking.
 */
const NON_BLOCKING_STATUSES = ['cancelled', 'no_show'] as const;

// ---------------------------------------------------------------------------
// Core Functions
// ---------------------------------------------------------------------------

/**
 * Create a new appointment with advisory-lock concurrency safety.
 *
 * Flow:
 *   1. Pre-validate: service exists & active, staff exists & active, staff can perform service, staff is available
 *   2. Open transaction → acquire pg_advisory_xact_lock on (tenant, staff, date)
 *   3. Re-query existing appointments to check for overlap
 *   4. Insert if free, throw SlotConflictError if taken
 *   5. Return created appointment row
 *
 * The advisory lock is executed via `tx.execute()` inside the drizzle transaction,
 * ensuring the lock and overlap check share the same database connection.
 */
export async function createAppointment(
	db: Database,
	tenantId: string,
	input: CreateAppointmentInput
): Promise<AppointmentRow> {
	const {
		staffId,
		serviceId,
		customerName,
		customerPhone,
<<<<<<< HEAD
<<<<<<< HEAD
		customerId,
=======
>>>>>>> gsd/M001/S04
=======
		customerId,
>>>>>>> gsd/M002/S02
		startTime,
		endTime,
		bufferMinutes = 0,
		isWalkIn = false,
		notes
	} = input;

	// -----------------------------------------------------------------------
	// 1. Pre-validate: service, staff, capability, availability
	// -----------------------------------------------------------------------
	const service = await getServiceById(db, tenantId, serviceId);
	if (!service || !service.active) {
		throw new Error(`Service not found or inactive: ${serviceId}`);
	}

	const staffMember = await getStaffById(db, tenantId, staffId);
	if (!staffMember || !staffMember.active) {
		throw new Error(`Staff not found or inactive: ${staffId}`);
	}

	const capableStaff = await getStaffForService(db, tenantId, serviceId);
	const hasCapability = capableStaff.some((s) => s.id === staffId);
	if (!hasCapability) {
		throw new Error(`Staff ${staffId} cannot perform service ${serviceId}`);
	}

	const dateStr = dateToDateStr(startTime);
	const startTimeStr = startTime.toISOString().slice(11, 19); // HH:MM:SS for PG time comparison
	const endTimeStr = endTime.toISOString().slice(11, 19);
	const available = await isStaffAvailable(db, tenantId, staffId, dateStr, startTimeStr, endTimeStr);
	if (!available) {
		throw new Error(`Staff ${staffId} is not available at the requested time`);
	}

	// -----------------------------------------------------------------------
	// 2-4. Transaction with advisory lock + overlap check + insert
	// -----------------------------------------------------------------------
	const lockKey = hashLockKey(tenantId, staffId, dateStr);
	const dayStart = new Date(dateStr + 'T00:00:00Z');
	const dayEnd = new Date(dateStr + 'T23:59:59.999Z');

	const result = await db.transaction(async (tx) => {
		// Acquire advisory lock scoped to this transaction
		await tx.execute(drizzleSql`SELECT pg_advisory_xact_lock(${lockKey}::bigint)`);

		// Re-query existing appointments for overlap check inside the lock
		const existing = await tx
			.select()
			.from(appointments)
			.where(
				and(
					eq(appointments.tenantId, tenantId),
					eq(appointments.staffId, staffId),
					gte(appointments.startTime, dayStart),
					lte(appointments.startTime, dayEnd),
					notInArray(appointments.status, [...NON_BLOCKING_STATUSES])
				)
			);

		// Check overlap: new [startTime, endTime) vs existing [existStart, existEnd + buffer)
		const startMs = startTime.getTime();
		const endMs = endTime.getTime();

		for (const appt of existing) {
			const existStartMs = appt.startTime.getTime();
			const existEndMs = appt.endTime.getTime() + appt.bufferMinutes * 60_000;

			if (startMs < existEndMs && endMs > existStartMs) {
				throw new SlotConflictError(staffId, dateStr, startTimeStr);
			}
		}

		// Insert the appointment
		const [created] = await tx
			.insert(appointments)
			.values({
				tenantId,
				staffId,
				serviceId,
				customerName,
				customerPhone: customerPhone ?? null,
<<<<<<< HEAD
<<<<<<< HEAD
				customerId: customerId ?? null,
=======
>>>>>>> gsd/M001/S04
=======
				customerId: customerId ?? null,
>>>>>>> gsd/M002/S02
				startTime,
				endTime,
				status: 'scheduled',
				bufferMinutes,
				isWalkIn,
				notes: notes ?? null
			})
			.returning();

		return created;
	});

	return result;
}

/**
 * Reschedule an appointment atomically: cancel old + book new in one transaction.
 *
 * If the new slot is occupied, the entire operation rolls back — the old
 * appointment remains unchanged with its original status.
 *
 * @throws AppointmentNotFoundError if the appointment doesn't exist
 * @throws SlotConflictError if the new slot is occupied
 */
export async function rescheduleAppointment(
	db: Database,
	tenantId: string,
	appointmentId: string,
	newSlot: RescheduleInput
): Promise<AppointmentRow> {
	// Fetch existing appointment
	const t = tenantDb(db, tenantId);
	const existing = await t.query(appointments, eq(appointments.id, appointmentId));
	const oldAppt = existing[0];

	if (!oldAppt) {
		throw new AppointmentNotFoundError(appointmentId);
	}

	const targetStaffId = newSlot.staffId ?? oldAppt.staffId;
	const dateStr = dateToDateStr(newSlot.startTime);
	const lockKey = hashLockKey(tenantId, targetStaffId, dateStr);
	const dayStart = new Date(dateStr + 'T00:00:00Z');
	const dayEnd = new Date(dateStr + 'T23:59:59.999Z');
	const newStartStr = newSlot.startTime.toISOString().slice(11, 16);

	const result = await db.transaction(async (tx) => {
		// Cancel the old appointment
		await tx
			.update(appointments)
			.set({ status: 'cancelled', updatedAt: new Date() })
			.where(
				and(
					eq(appointments.tenantId, tenantId),
					eq(appointments.id, appointmentId)
				)
			);

		// Acquire advisory lock for the new slot
		await tx.execute(drizzleSql`SELECT pg_advisory_xact_lock(${lockKey}::bigint)`);

		// Re-query existing appointments for overlap check (cancelled ones excluded)
		const existingAppts = await tx
			.select()
			.from(appointments)
			.where(
				and(
					eq(appointments.tenantId, tenantId),
					eq(appointments.staffId, targetStaffId),
					gte(appointments.startTime, dayStart),
					lte(appointments.startTime, dayEnd),
					notInArray(appointments.status, [...NON_BLOCKING_STATUSES])
				)
			);

		// Check overlap
		const startMs = newSlot.startTime.getTime();
		const endMs = newSlot.endTime.getTime();

		for (const appt of existingAppts) {
			const existStartMs = appt.startTime.getTime();
			const existEndMs = appt.endTime.getTime() + appt.bufferMinutes * 60_000;

			if (startMs < existEndMs && endMs > existStartMs) {
				throw new SlotConflictError(targetStaffId, dateStr, newStartStr);
			}
		}

		// Insert the new appointment with same service/customer data
		const [created] = await tx
			.insert(appointments)
			.values({
				tenantId,
				staffId: targetStaffId,
				serviceId: oldAppt.serviceId,
				customerName: oldAppt.customerName,
				customerPhone: oldAppt.customerPhone,
<<<<<<< HEAD
<<<<<<< HEAD
				customerId: oldAppt.customerId,
=======
>>>>>>> gsd/M001/S04
=======
				customerId: oldAppt.customerId,
>>>>>>> gsd/M002/S03
				startTime: newSlot.startTime,
				endTime: newSlot.endTime,
				status: 'scheduled',
				bufferMinutes: oldAppt.bufferMinutes,
				isWalkIn: oldAppt.isWalkIn,
				notes: oldAppt.notes
			})
			.returning();

		return created;
	});

	return result;
}

/**
 * Cancel an appointment by setting its status to 'cancelled'.
 * Does NOT delete the row — preserves audit trail.
 *
 * @throws AppointmentNotFoundError if the appointment doesn't exist
 */
export async function cancelAppointment(
	db: Database,
	tenantId: string,
	appointmentId: string
): Promise<AppointmentRow> {
	const result = await db
		.update(appointments)
		.set({ status: 'cancelled', updatedAt: new Date() })
		.where(
			and(
				eq(appointments.tenantId, tenantId),
				eq(appointments.id, appointmentId)
			)
		)
		.returning();

	if (result.length === 0) {
		throw new AppointmentNotFoundError(appointmentId);
	}

	return result[0];
}

/**
 * List appointments for a tenant with optional filters.
 * Results are sorted by startTime ascending.
 */
export async function getAppointments(
	db: Database,
	tenantId: string,
	opts: GetAppointmentsOpts = {}
): Promise<AppointmentRow[]> {
	const conditions = [eq(appointments.tenantId, tenantId)];

	if (opts.from) {
		conditions.push(gte(appointments.startTime, opts.from));
	}
	if (opts.to) {
		conditions.push(lte(appointments.startTime, opts.to));
	}
	if (opts.staffId) {
		conditions.push(eq(appointments.staffId, opts.staffId));
	}
	if (opts.status) {
		conditions.push(eq(appointments.status, opts.status));
	}
<<<<<<< HEAD
<<<<<<< HEAD
	if (opts.customerId) {
		conditions.push(eq(appointments.customerId, opts.customerId));
	}
=======
>>>>>>> gsd/M001/S04
=======
	if (opts.customerId) {
		conditions.push(eq(appointments.customerId, opts.customerId));
	}
>>>>>>> gsd/M002/S03

	const rows = await db
		.select()
		.from(appointments)
		.where(and(...conditions));

	return rows.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
}

/**
 * Create a walk-in reservation.
 * Delegates to `createAppointment()` with `isWalkIn: true`.
 */
export async function createWalkInReservation(
	db: Database,
	tenantId: string,
	input: Omit<CreateAppointmentInput, 'isWalkIn'>
): Promise<AppointmentRow> {
	return createAppointment(db, tenantId, { ...input, isWalkIn: true });
}
