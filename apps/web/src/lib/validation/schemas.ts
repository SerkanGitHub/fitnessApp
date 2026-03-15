import { z } from 'zod';

// ---------------------------------------------------------------------------
// Service Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for creating a new service.
 * Validates all required fields and optional overrides.
 */
export const createServiceSchema = z.object({
	name: z.string().min(1),
	description: z.string().optional(),
	durationMinutes: z.int().min(1),
	price: z.int().min(0),
	currency: z.string().optional(),
	sortOrder: z.int().optional()
});

/**
 * Schema for updating an existing service.
 * All fields are optional — only provided fields are updated.
 * Includes `active` for reactivation support (soft-delete uses DELETE endpoint).
 */
export const updateServiceSchema = createServiceSchema.partial().extend({
	active: z.boolean().optional()
});

// ---------------------------------------------------------------------------
// Staff Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for creating a new staff member.
 */
export const createStaffSchema = z.object({
	name: z.string().min(1),
	email: z.union([z.email(), z.literal('')]).optional(),
	phone: z.string().optional(),
	sortOrder: z.int().optional()
});

/**
 * Schema for updating an existing staff member.
 * All fields are optional — only provided fields are updated.
 * Includes `active` for reactivation support (soft-delete uses DELETE endpoint).
 */
export const updateStaffSchema = createStaffSchema.partial().extend({
	active: z.boolean().optional()
});

// ---------------------------------------------------------------------------
// Capability Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for assigning a capability (service) to a staff member.
 */
export const assignCapabilitySchema = z.object({
	serviceId: z.uuid()
});

// ---------------------------------------------------------------------------
// Studio Hours Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for a single studio-hour entry (one day of the week).
 */
export const studioHourSchema = z.object({
	dayOfWeek: z.int().min(0).max(6),
	openTime: z.string().regex(/^\d{2}:\d{2}$/),
	closeTime: z.string().regex(/^\d{2}:\d{2}$/),
	isClosed: z.boolean()
});

/**
 * Schema for setting all 7 studio hours at once (one per day of week).
 * Must contain exactly 7 entries.
 */
export const setStudioHoursSchema = z.array(studioHourSchema).length(7);

/**
 * Schema for adding a single holiday.
 * `isClosed` defaults to true if not provided.
 */
export const addHolidaySchema = z.object({
	date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
	name: z.string().optional(),
	isClosed: z.boolean().optional()
});

// ---------------------------------------------------------------------------
// Staff Shift Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for a single staff shift entry (one time block on a day).
 */
export const staffShiftSchema = z.object({
	dayOfWeek: z.int().min(0).max(6),
	startTime: z.string().regex(/^\d{2}:\d{2}$/),
	endTime: z.string().regex(/^\d{2}:\d{2}$/)
});

/**
 * Schema for setting all shifts for a staff member at once.
 * Can be empty (to clear all shifts) or contain multiple entries per day (split shifts).
 */
export const setStaffShiftsSchema = z.array(staffShiftSchema).min(0);

// ---------------------------------------------------------------------------
// Availability Query Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for querying available appointment slots.
 * `date` is required (YYYY-MM-DD), `serviceId` and `staffId` are optional filters.
 */
export const availabilityQuerySchema = z.object({
	date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
	serviceId: z.uuid().optional(),
	staffId: z.uuid().optional()
});

// ---------------------------------------------------------------------------
// Appointment Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for creating a new appointment.
 * `startTime` and `endTime` are ISO-8601 datetime strings.
 */
export const createAppointmentSchema = z.object({
	staffId: z.uuid(),
	serviceId: z.uuid(),
	customerName: z.string().min(1),
	customerPhone: z.string().optional(),
	startTime: z.string().min(1),
	endTime: z.string().min(1),
	bufferMinutes: z.int().min(0).optional(),
	isWalkIn: z.boolean().optional(),
	notes: z.string().optional()
});

/**
 * Schema for rescheduling an appointment.
 * New time window is required; staffId is optional (defaults to original).
 */
export const rescheduleAppointmentSchema = z.object({
	startTime: z.string().min(1),
	endTime: z.string().min(1),
	staffId: z.uuid().optional()
});

// ---------------------------------------------------------------------------
// Auth Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for requesting an OTP code.
 * Phone is normalized server-side before use.
 */
export const requestOtpSchema = z.object({
	phone: z.string().min(1)
});

/**
 * Schema for verifying an OTP code.
 * Code must be exactly 6 digits.
 */
export const verifyOtpSchema = z.object({
	phone: z.string().min(1),
	code: z.string().length(6)
});

// ---------------------------------------------------------------------------

// Param Schemas
// ---------------------------------------------------------------------------

/**
 * Validates a single UUID string (for path parameters).
 */
export const uuidParamSchema = z.uuid();

// ---------------------------------------------------------------------------
// Deposit Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for deposit settings (tenant configuration).
 * depositAmountCents must be at least 50 (Stripe EUR minimum).
 * cancellationCutoffHours must be at least 1.
 */
export const depositSettingsSchema = z.object({
	depositAmountCents: z.int().min(50),
	cancellationCutoffHours: z.int().min(1),
	depositRequired: z.boolean()
});

/**
 * Schema for creating a deposit intent.
 * Requires a valid appointment UUID.
 */
export const createIntentSchema = z.object({
	appointmentId: z.uuid()
});

// ---------------------------------------------------------------------------
// Reputation Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for updating an appointment's status.
 * Status must be one of the valid appointment statuses.
 */
export const updateAppointmentStatusSchema = z.object({
	status: z.enum(['scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'])
});

/**
 * Schema for resetting a customer's reputation.
 * `clearOverride` is optional — if true, also clears `depositRequiredOverride`.
 */
export const resetReputationSchema = z.object({
	clearOverride: z.boolean().optional()
});

