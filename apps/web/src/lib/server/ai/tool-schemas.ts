/**
 * Zod v3 parameter schemas for OpenAI function-calling tools.
 *
 * Uses `zod/v3` import — required by `zodFunction()` from `openai/helpers/zod`.
 * Keep this file isolated from the rest of the codebase (which uses zod v4).
 *
 * NOTE: OpenAI structured outputs require `.nullable()` on optional fields.
 * Pattern: `.optional().nullable()` instead of just `.optional()`.
 */
import z from 'zod/v3';

// ---------------------------------------------------------------------------
// list_services — no parameters
// ---------------------------------------------------------------------------

export const listServicesParams = z.object({});

// ---------------------------------------------------------------------------
// list_staff — optionally filter by service
// ---------------------------------------------------------------------------

export const listStaffParams = z.object({
	serviceId: z
		.string()
		.uuid()
		.nullable()
		.optional()
		.describe('Filter staff by service capability. Omit or null to list all staff.')
});

// ---------------------------------------------------------------------------
// check_availability — date required, optional filters
// ---------------------------------------------------------------------------

export const checkAvailabilityParams = z.object({
	date: z
		.string()
		.regex(/^\d{4}-\d{2}-\d{2}$/)
		.describe('Date in YYYY-MM-DD format. Resolve relative dates before calling.'),
	serviceId: z
		.string()
		.uuid()
		.nullable()
		.optional()
		.describe('Filter slots by service (determines duration).'),
	staffId: z
		.string()
		.uuid()
		.nullable()
		.optional()
		.describe('Filter slots by specific staff member.')
});

// ---------------------------------------------------------------------------
// create_appointment — all booking details
// ---------------------------------------------------------------------------

export const createAppointmentParams = z.object({
	staffId: z.string().uuid().describe('Staff member ID for the appointment.'),
	serviceId: z.string().uuid().describe('Service ID being booked.'),
	startTime: z
		.string()
		.datetime()
		.describe('Appointment start in ISO 8601 format (e.g. 2026-03-19T14:00:00Z).'),
	endTime: z
		.string()
		.datetime()
		.describe('Appointment end in ISO 8601 format.'),
	customerName: z
		.string()
		.min(1)
		.describe('Customer full name. MUST be collected before booking.'),
	customerPhone: z
		.string()
		.nullable()
		.optional()
		.describe('Customer phone number (optional).'),
	bufferMinutes: z
		.number()
		.int()
		.min(0)
		.nullable()
		.optional()
		.describe('Buffer time after appointment in minutes. Defaults to 0.')
});
<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S03

// ---------------------------------------------------------------------------
// list_my_appointments — no parameters (customerId comes from context)
// ---------------------------------------------------------------------------

export const listMyAppointmentsParams = z.object({});

// ---------------------------------------------------------------------------
// reschedule_appointment — move an existing appointment to a new slot
// ---------------------------------------------------------------------------

export const rescheduleAppointmentParams = z.object({
	appointmentId: z.string().uuid().describe('ID of the appointment to reschedule.'),
	date: z
		.string()
		.regex(/^\d{4}-\d{2}-\d{2}$/)
		.describe('Target date in YYYY-MM-DD format.'),
	startTime: z
		.string()
		.datetime()
		.describe('New appointment start in ISO 8601 format.'),
	endTime: z
		.string()
		.datetime()
		.describe('New appointment end in ISO 8601 format.'),
	staffId: z
		.string()
		.uuid()
		.nullable()
		.optional()
		.describe('New staff member ID. Omit or null to keep the same staff.')
});

// ---------------------------------------------------------------------------
// cancel_appointment — cancel an existing appointment
// ---------------------------------------------------------------------------

export const cancelAppointmentParams = z.object({
	appointmentId: z.string().uuid().describe('ID of the appointment to cancel.')
});
<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S04

// ---------------------------------------------------------------------------
// show_calendar — visual calendar fallback with optional pre-filters
// ---------------------------------------------------------------------------

export const showCalendarParams = z.object({
	serviceId: z
		.string()
		.uuid()
		.nullable()
		.optional()
		.describe('Pre-filter calendar by service. Omit or null to show all services.'),
	staffId: z
		.string()
		.uuid()
		.nullable()
		.optional()
		.describe('Pre-filter calendar by staff member. Omit or null to show all staff.'),
	date: z
		.string()
		.regex(/^\d{4}-\d{2}-\d{2}$/)
		.nullable()
		.optional()
		.describe('Initial date to show in YYYY-MM-DD format. Defaults to today if omitted or null.')
});
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S01
=======
>>>>>>> gsd/M002/S03
=======
>>>>>>> gsd/M002/S04
