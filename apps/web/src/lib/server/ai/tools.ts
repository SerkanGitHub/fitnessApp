/**
 * OpenAI function-calling tool definitions and executor.
 *
 * Tool definitions use `zodFunction()` for auto JSON Schema conversion.
 * The executor dispatches to M1 service layer functions directly (D051).
 */
import { zodFunction } from 'openai/helpers/zod';
import type { AutoParseableTool } from 'openai/lib/parser';
import type { Database } from '@repo/db/client';
import {
	listServicesParams,
	listStaffParams,
	checkAvailabilityParams,
	createAppointmentParams,
	listMyAppointmentsParams,
	rescheduleAppointmentParams,
	cancelAppointmentParams,
	showCalendarParams
} from './tool-schemas';
import type { CustomerContext } from './system-prompt';
import { getServices, getServiceById } from '../services/index';
import { getStaff, getStaffForService, getStaffById } from '../staff/index';
import { getAvailableSlots } from '../scheduling/index';
import {
	createAppointment,
	getAppointments,
	rescheduleAppointment,
	cancelAppointment,
	SlotConflictError,
	AppointmentNotFoundError

} from '../appointments/index';
import { eq, and } from 'drizzle-orm';
import { customers, tenants, deposits } from '@repo/db';
import {
	notifyBookingConfirmation,
	notifyStaffNewBooking,
	scheduleReminders,
	cancelReminders,
	notifyReschedule,
	notifyCancellation,
	notifyDepositRefunded,
	notifyDepositForfeited
} from '../notifications/index';
import { createDepositIntent, refundDeposit, forfeitDeposit, canCancelFree } from '../payments/index';
import { isDepositRequired } from '../customers/reputation';

// ---------------------------------------------------------------------------
// Tool Definitions
// ---------------------------------------------------------------------------

/**
 * Returns the 4 tool definitions for OpenAI function calling.
 * Each tool has a zod schema for auto-parsing of arguments.
 */
export function getToolDefinitions(): AutoParseableTool<any, true>[] {
	return [
		zodFunction({
			name: 'list_services',
			description:
				'List all available services the salon offers, including name, duration, and price.',
			parameters: listServicesParams
		}),
		zodFunction({
			name: 'list_staff',
			description:
				'List staff members. Optionally filter by serviceId to show only staff who can perform that service.',
			parameters: listStaffParams
		}),
		zodFunction({
			name: 'check_availability',
			description:
				'Check available appointment slots for a specific date. Returns time slots with staff assignments. Always resolve relative dates (like "Thursday") to YYYY-MM-DD before calling.',
			parameters: checkAvailabilityParams
		}),
		zodFunction({
			name: 'create_appointment',
			description:
				'Book an appointment. Requires staffId, serviceId, start/end times, and customerName. Always confirm details with the customer before calling this.',
			parameters: createAppointmentParams
		}),
		zodFunction({
			name: 'list_my_appointments',
			description:
				'List the authenticated customer\'s upcoming appointments. No parameters needed — the customer is identified from their session. Returns appointments with staff and service names.',
			parameters: listMyAppointmentsParams
		}),
		zodFunction({
			name: 'reschedule_appointment',
			description:
				'Reschedule an existing appointment to a new date/time. Requires appointmentId and the new slot details. Optionally change the staff member. Always confirm with the customer before calling.',
			parameters: rescheduleAppointmentParams
		}),
		zodFunction({
			name: 'cancel_appointment',
			description:
				'Cancel an existing appointment. Requires the appointmentId. Always confirm with the customer before calling this — cancellation cannot be undone.',
			parameters: cancelAppointmentParams
		}),
		zodFunction({
			name: 'show_calendar',
			description:
				'Show an interactive calendar with available time slots. Call when the customer asks to see the calendar, says "show me available times", or when the conversation hasn\'t converged on a specific slot after 2-3 turns. Pre-filters by service/staff if known from the conversation.',
			parameters: showCalendarParams

		})
	];
}

// ---------------------------------------------------------------------------
// Tool Result Types
// ---------------------------------------------------------------------------

type ToolResult =
	| { success: true; data: unknown }
	| { success: false; error: string; code?: string };

// ---------------------------------------------------------------------------
// Tool Executor
// ---------------------------------------------------------------------------

/**
 * Execute a tool call by dispatching to the correct service layer function.
 *
 * Returns structured results (never throws). Errors are caught and returned
 * as `{ success: false, error, code? }` so the AI can explain the failure
 * to the user.
 */
export async function executeToolCall(
	db: Database,
	tenantId: string,
	toolName: string,
	args: Record<string, unknown>,
	customerContext?: CustomerContext
): Promise<ToolResult> {
	try {
		switch (toolName) {
			case 'list_services':
				return await handleListServices(db, tenantId);
			case 'list_staff':
				return await handleListStaff(db, tenantId, args as { serviceId?: string });
			case 'check_availability':
				return await handleCheckAvailability(
					db,
					tenantId,
					args as { date: string; serviceId?: string; staffId?: string }
				);
			case 'create_appointment':
				return await handleCreateAppointment(
					db,
					tenantId,
					args as {
						staffId: string;
						serviceId: string;
						startTime: string;
						endTime: string;
						customerName: string;
						customerPhone?: string;
						bufferMinutes?: number;
					},
					customerContext
				);
			case 'list_my_appointments':
				return await handleListMyAppointments(db, tenantId, customerContext);
			case 'reschedule_appointment':
				return await handleRescheduleAppointment(
					db,
					tenantId,
					args as {
						appointmentId: string;
						date: string;
						startTime: string;
						endTime: string;
						staffId?: string | null;
					},
					customerContext
				);
			case 'cancel_appointment':
				return await handleCancelAppointment(
					db,
					tenantId,
					args as { appointmentId: string },
					customerContext
				);
			case 'show_calendar':
				return await handleShowCalendar(
					db,
					tenantId,
					args as { serviceId?: string | null; staffId?: string | null; date?: string | null }
				);
			default:
				return { success: false, error: `Unknown tool: ${toolName}`, code: 'UNKNOWN_TOOL' };
		}
	} catch (err) {
		// Catch-all for unexpected errors
		const message = err instanceof Error ? err.message : 'Unknown error';
		return { success: false, error: message, code: 'INTERNAL_ERROR' };
	}
}

// ---------------------------------------------------------------------------
// Individual tool handlers
// ---------------------------------------------------------------------------

async function handleListServices(
	db: Database,
	tenantId: string
): Promise<ToolResult> {
	const services = await getServices(db, tenantId);
	return {
		success: true,
		data: {
			services: services.map((s) => ({
				id: s.id,
				name: s.name,
				description: s.description,
				durationMinutes: s.durationMinutes,
				price: s.price,
				currency: s.currency
			}))
		}
	};
}

async function handleListStaff(
	db: Database,
	tenantId: string,
	args: { serviceId?: string | null }
): Promise<ToolResult> {
	const serviceId = args.serviceId ?? undefined;
	const staffList = serviceId
		? await getStaffForService(db, tenantId, serviceId)
		: await getStaff(db, tenantId);

	return {
		success: true,
		data: {
			staff: staffList.map((s) => ({
				id: s.id,
				name: s.name
			}))
		}
	};
}

async function handleCheckAvailability(
	db: Database,
	tenantId: string,
	args: { date: string; serviceId?: string | null; staffId?: string | null }
): Promise<ToolResult> {
	const slots = await getAvailableSlots(
		db,
		tenantId,
		args.date,
		args.serviceId ?? undefined,
		args.staffId ?? undefined
	);

	// Enrich slots with staff names for AI readability
	const staffCache = new Map<string, string>();
	const enrichedSlots = await Promise.all(
		slots.map(async (slot) => {
			let staffName = staffCache.get(slot.staffId);
			if (!staffName) {
				const member = await getStaffById(db, tenantId, slot.staffId);
				staffName = member?.name ?? 'Unknown';
				staffCache.set(slot.staffId, staffName);
			}
			return {
				staffId: slot.staffId,
				staffName,
				startTime: slot.startTime.toISOString(),
				endTime: slot.endTime.toISOString()
			};
		})
	);

	return {
		success: true,
		data: {
			date: args.date,
			totalSlots: enrichedSlots.length,
			slots: enrichedSlots
		}
	};
}

async function handleCreateAppointment(
	db: Database,
	tenantId: string,
	args: {
		staffId: string;
		serviceId: string;
		startTime: string;
		endTime: string;
		customerName: string;
		customerPhone?: string | null;
		bufferMinutes?: number | null;
	},
	customerContext?: CustomerContext
): Promise<ToolResult> {
	try {
		// When customer is authenticated, auto-populate name and phone from their profile
		const effectiveName = customerContext?.name ?? args.customerName;
		const effectivePhone = customerContext?.phone ?? args.customerPhone ?? undefined;
		const effectiveCustomerId = customerContext?.customerId ?? undefined;

		const appointment = await createAppointment(db, tenantId, {
			staffId: args.staffId,
			serviceId: args.serviceId,
			startTime: new Date(args.startTime),
			endTime: new Date(args.endTime),
			customerName: effectiveName,
			customerPhone: effectivePhone,
			bufferMinutes: args.bufferMinutes ?? 0,
			customerId: effectiveCustomerId

		});

		// Enrich with human-readable names
		const [staffMember, service] = await Promise.all([
			getStaffById(db, tenantId, appointment.staffId),
			getServiceById(db, tenantId, appointment.serviceId)
		]);

		// --- Notification triggers (fire-and-forget, D084) ---
		const notifAppointment = {
			id: appointment.id,
			startTime: appointment.startTime,
			customerName: appointment.customerName,
			customerPhone: appointment.customerPhone ?? null
		};
		const notifStaff = { id: appointment.staffId, name: staffMember?.name ?? 'Unknown' };
		const notifService = { name: service?.name ?? 'Unknown' };

		if (effectiveCustomerId) {
			// Load full customer row for locale + pushToken
			const [customerRow] = await db
				.select()
				.from(customers)
				.where(
					and(eq(customers.id, effectiveCustomerId), eq(customers.tenantId, tenantId))
				)
				.limit(1);

			if (customerRow) {
				const notifCustomer = {
					id: customerRow.id,
					phone: customerRow.phone,
					name: customerRow.name,
					locale: customerRow.locale,
					pushToken: customerRow.pushToken
				};
				Promise.resolve()
					.then(async () => {
						await notifyBookingConfirmation(
							db,
							tenantId,
							notifAppointment,
							notifCustomer,
							notifStaff,
							notifService
						);
						await notifyStaffNewBooking(
							db,
							tenantId,
							notifAppointment,
							notifStaff,
							notifService,
							notifCustomer
						);
						await scheduleReminders(db, tenantId, notifAppointment, notifCustomer);
					})
					.catch((err) =>
						console.error('[notifications] trigger error:', err)
					);
			}
		} else {
			// Anonymous booking — still notify staff
			Promise.resolve()
				.then(async () => {
					// Create a minimal customer stand-in for staff notification
					const anonCustomer = {
						id: '',
						phone: appointment.customerPhone ?? '',
						name: appointment.customerName,
						locale: null,
						pushToken: null
					};
					await notifyStaffNewBooking(
						db,
						tenantId,
						notifAppointment,
						notifStaff,
						notifService,
						anonCustomer
					);
				})
				.catch((err) =>
					console.error('[notifications] trigger error:', err)
				);
		}

		// --- S02/S03: Deposit intent creation (when deposit is required) ---
		let depositData: {
			depositRequired: true;
			clientSecret: string;
			depositAmount: number;
			depositCurrency: string;
			depositId: string;
		} | null = null;

		if (effectiveCustomerId) {
			try {
				// Check reputation-aware deposit requirement (tenant default + customer override)
				const depositRequired = await isDepositRequired(db, tenantId, effectiveCustomerId);

				if (depositRequired) {
					// Still need depositAmountCents from tenant settings
					const [tenantRow] = await db
						.select({
							depositAmountCents: tenants.depositAmountCents
						})
						.from(tenants)
						.where(eq(tenants.id, tenantId))
						.limit(1);

					if (tenantRow && tenantRow.depositAmountCents >= 50) {
						const depositResult = await createDepositIntent(
							db,
							tenantId,
							effectiveCustomerId,
							appointment.id,
							tenantRow.depositAmountCents,
							'eur'
						);

						if (depositResult.success) {
							depositData = {
								depositRequired: true,
								clientSecret: depositResult.clientSecret,
								depositAmount: tenantRow.depositAmountCents,
								depositCurrency: 'eur',
								depositId: depositResult.depositId
							};
							console.log(
								`[payments] Deposit intent for appointment: apptId=${appointment.id} depositId=${depositResult.depositId} amount=${tenantRow.depositAmountCents}`
							);
						} else {
							console.error(
								`[payments] Deposit intent failed for appointment=${appointment.id}: ${depositResult.error}`
							);
						}
					}
				}
			} catch (err) {
				console.error('[payments] Deposit check failed:', err);
				// Non-fatal — appointment still created, just no deposit required
			}
		}

		return {
			success: true,
			data: {
				appointment: {
					id: appointment.id,
					staffName: staffMember?.name ?? 'Unknown',
					serviceName: service?.name ?? 'Unknown',
					startTime: appointment.startTime.toISOString(),
					endTime: appointment.endTime.toISOString(),
					status: appointment.status,
					customerName: appointment.customerName
				},
				...(depositData ?? {})
			}
		};
	} catch (err) {
		if (err instanceof SlotConflictError) {
			return {
				success: false,
				error: `The requested time slot is no longer available. Please choose a different time.`,
				code: 'SLOT_CONFLICT'
			};
		}
		throw err; // Re-throw unexpected errors for the outer catch
	}
}

// ---------------------------------------------------------------------------
// Reschedule & Cancel handlers (S03)
// ---------------------------------------------------------------------------

async function handleListMyAppointments(
	db: Database,
	tenantId: string,
	customerContext?: CustomerContext
): Promise<ToolResult> {
	if (!customerContext?.customerId) {
		return {
			success: false,
			error: 'You need to verify your phone number first so I can look up your appointments.',
			code: 'NOT_AUTHENTICATED'
		};
	}

	const allAppointments = await getAppointments(db, tenantId, {
		customerId: customerContext.customerId,
		from: new Date()
	});

	// Only show active appointments (scheduled or confirmed)
	const upcoming = allAppointments.filter(
		(a) => a.status === 'scheduled' || a.status === 'confirmed'
	);

	if (upcoming.length === 0) {
		return {
			success: false,
			error: 'No upcoming appointments found.',
			code: 'NO_UPCOMING_APPOINTMENTS'
		};
	}

	// Enrich with staff and service names
	const staffCache = new Map<string, string>();
	const serviceCache = new Map<string, string>();

	const enriched = await Promise.all(
		upcoming.map(async (appt) => {
			let staffName = staffCache.get(appt.staffId);
			if (!staffName) {
				const member = await getStaffById(db, tenantId, appt.staffId);
				staffName = member?.name ?? 'Unknown';
				staffCache.set(appt.staffId, staffName);
			}

			let serviceName = serviceCache.get(appt.serviceId);
			if (!serviceName) {
				const svc = await getServiceById(db, tenantId, appt.serviceId);
				serviceName = svc?.name ?? 'Unknown';
				serviceCache.set(appt.serviceId, serviceName);
			}

			return {
				id: appt.id,
				staffName,
				serviceName,
				startTime: appt.startTime.toISOString(),
				endTime: appt.endTime.toISOString(),
				status: appt.status
			};
		})
	);

	return {
		success: true,
		data: { appointments: enriched }
	};
}

async function handleRescheduleAppointment(
	db: Database,
	tenantId: string,
	args: {
		appointmentId: string;
		date: string;
		startTime: string;
		endTime: string;
		staffId?: string | null;
	},
	customerContext?: CustomerContext
): Promise<ToolResult> {
	if (!customerContext?.customerId) {
		return {
			success: false,
			error: 'You need to verify your phone number first so I can modify your appointments.',
			code: 'NOT_AUTHENTICATED'
		};
	}

	try {
		// Verify the appointment belongs to this customer
		const existing = await getAppointments(db, tenantId, {
			customerId: customerContext.customerId
		});
		const appt = existing.find((a) => a.id === args.appointmentId);

		if (!appt) {
			return {
				success: false,
				error: 'Appointment not found or does not belong to you.',
				code: 'APPOINTMENT_NOT_FOUND'
			};
		}

		// Guard against past appointments
		if (appt.startTime.getTime() < Date.now()) {
			return {
				success: false,
				error: 'This appointment is in the past and cannot be rescheduled.',
				code: 'APPOINTMENT_IN_PAST'
			};
		}

		const rescheduled = await rescheduleAppointment(db, tenantId, args.appointmentId, {
			startTime: new Date(args.startTime),
			endTime: new Date(args.endTime),
			staffId: args.staffId ?? undefined
		});

		// Enrich with human-readable names
		const [staffMember, service] = await Promise.all([
			getStaffById(db, tenantId, rescheduled.staffId),
			getServiceById(db, tenantId, rescheduled.serviceId)
		]);

		// --- Notification triggers (fire-and-forget, D084) ---
		if (customerContext?.customerId) {
			const [customerRow] = await db
				.select()
				.from(customers)
				.where(
					and(
						eq(customers.id, customerContext.customerId),
						eq(customers.tenantId, tenantId)
					)
				)
				.limit(1);

			if (customerRow) {
				const notifAppointment = {
					id: rescheduled.id,
					startTime: rescheduled.startTime,
					customerName: rescheduled.customerName,
					customerPhone: rescheduled.customerPhone ?? null
				};
				const notifCustomer = {
					id: customerRow.id,
					phone: customerRow.phone,
					name: customerRow.name,
					locale: customerRow.locale,
					pushToken: customerRow.pushToken
				};
				const notifStaff = {
					id: rescheduled.staffId,
					name: staffMember?.name ?? 'Unknown'
				};
				const notifService = { name: service?.name ?? 'Unknown' };

				Promise.resolve()
					.then(async () => {
						// Cancel old reminders first
						await cancelReminders(db, tenantId, args.appointmentId);
						// Send reschedule notification
						await notifyReschedule(
							db,
							tenantId,
							notifAppointment,
							notifCustomer,
							notifStaff,
							notifService
						);
						// Schedule new reminders
						await scheduleReminders(db, tenantId, notifAppointment, notifCustomer);
					})
					.catch((err) =>
						console.error('[notifications] trigger error:', err)
					);
			}
		}

		return {
			success: true,
			data: {
				appointment: {
					id: rescheduled.id,
					staffName: staffMember?.name ?? 'Unknown',
					serviceName: service?.name ?? 'Unknown',
					startTime: rescheduled.startTime.toISOString(),
					endTime: rescheduled.endTime.toISOString(),
					status: rescheduled.status,
					customerName: rescheduled.customerName
				}
			}
		};
	} catch (err) {
		if (err instanceof SlotConflictError) {
			return {
				success: false,
				error: 'The requested time slot is no longer available. Please choose a different time.',
				code: 'SLOT_CONFLICT'
			};
		}
		if (err instanceof AppointmentNotFoundError) {
			return {
				success: false,
				error: 'Appointment not found.',
				code: 'APPOINTMENT_NOT_FOUND'
			};
		}
		throw err;
	}
}

async function handleCancelAppointment(
	db: Database,
	tenantId: string,
	args: { appointmentId: string },
	customerContext?: CustomerContext
): Promise<ToolResult> {
	if (!customerContext?.customerId) {
		return {
			success: false,
			error: 'You need to verify your phone number first so I can modify your appointments.',
			code: 'NOT_AUTHENTICATED'
		};
	}

	try {
		// Verify the appointment belongs to this customer
		const existing = await getAppointments(db, tenantId, {
			customerId: customerContext.customerId
		});
		const appt = existing.find((a) => a.id === args.appointmentId);

		if (!appt) {
			return {
				success: false,
				error: 'Appointment not found or does not belong to you.',
				code: 'APPOINTMENT_NOT_FOUND'
			};
		}

		// Guard against past appointments
		if (appt.startTime.getTime() < Date.now()) {
			return {
				success: false,
				error: 'This appointment is in the past and cannot be cancelled.',
				code: 'APPOINTMENT_IN_PAST'
			};
		}

		// --- S02: Deposit policy enforcement ---
		let depositOutcome: {
			depositRefunded?: boolean;
			depositForfeited?: boolean;
			depositAmountCents?: number;
			depositCurrency?: string;
		} = {};

		try {
			// Query for a captured deposit on this appointment
			const [capturedDeposit] = await db
				.select()
				.from(deposits)
				.where(
					and(
						eq(deposits.appointmentId, args.appointmentId),
						eq(deposits.tenantId, tenantId),
						eq(deposits.status, 'captured')
					)
				)
				.limit(1);

			if (capturedDeposit) {
				// Load tenant cancellation settings
				const [tenantRow] = await db
					.select({
						cancellationCutoffHours: tenants.cancellationCutoffHours
					})
					.from(tenants)
					.where(eq(tenants.id, tenantId))
					.limit(1);

				const cutoffHours = tenantRow?.cancellationCutoffHours ?? 24;
				const isFree = canCancelFree(appt.startTime, cutoffHours);

				if (isFree) {
					// Before cutoff → refund deposit
					const refundResult = await refundDeposit(db, capturedDeposit.id);
					if (refundResult.success) {
						depositOutcome = {
							depositRefunded: true,
							depositAmountCents: capturedDeposit.amount,
							depositCurrency: capturedDeposit.currency
						};
						console.log(
							`[payments] Deposit refund on cancel: depositId=${capturedDeposit.id} appointmentId=${args.appointmentId}`
						);
					} else {
						console.error(
							`[payments] Deposit refund failed on cancel: depositId=${capturedDeposit.id} — ${refundResult.error}`
						);
					}
				} else {
					// After cutoff → forfeit deposit
					const forfeitResult = await forfeitDeposit(db, capturedDeposit.id);
					if (forfeitResult.success) {
						depositOutcome = {
							depositForfeited: true,
							depositAmountCents: capturedDeposit.amount,
							depositCurrency: capturedDeposit.currency
						};
						console.log(
							`[payments] Deposit forfeit on cancel: depositId=${capturedDeposit.id} appointmentId=${args.appointmentId}`
						);
					} else {
						console.error(
							`[payments] Deposit forfeit failed on cancel: depositId=${capturedDeposit.id} — ${forfeitResult.error}`
						);
					}
				}

				// Fire deposit notification (fire-and-forget)
				if (depositOutcome.depositRefunded || depositOutcome.depositForfeited) {
					const depositNotifFn = depositOutcome.depositRefunded
						? notifyDepositRefunded
						: notifyDepositForfeited;
					Promise.resolve()
						.then(async () => {
							await depositNotifFn(db, tenantId, capturedDeposit.id);
						})
						.catch((err) =>
							console.error('[notifications] deposit notification error:', err)
						);
				}
			} else {
				console.log(
					`[payments] No captured deposit for appointment=${args.appointmentId}`
				);
			}
		} catch (err) {
			// Deposit policy enforcement is non-fatal — cancellation still proceeds
			console.error('[payments] Deposit policy check failed:', err);
		}

		const cancelled = await cancelAppointment(db, tenantId, args.appointmentId);

		// Enrich with human-readable names
		const [staffMember, service] = await Promise.all([
			getStaffById(db, tenantId, cancelled.staffId),
			getServiceById(db, tenantId, cancelled.serviceId)
		]);

		// --- Notification triggers (fire-and-forget, D084) ---
		if (customerContext?.customerId) {
			const [customerRow] = await db
				.select()
				.from(customers)
				.where(
					and(
						eq(customers.id, customerContext.customerId),
						eq(customers.tenantId, tenantId)
					)
				)
				.limit(1);

			if (customerRow) {
				const notifAppointment = {
					id: cancelled.id,
					startTime: cancelled.startTime,
					customerName: cancelled.customerName,
					customerPhone: cancelled.customerPhone ?? null
				};
				const notifCustomer = {
					id: customerRow.id,
					phone: customerRow.phone,
					name: customerRow.name,
					locale: customerRow.locale,
					pushToken: customerRow.pushToken
				};
				const notifStaff = {
					id: cancelled.staffId,
					name: staffMember?.name ?? 'Unknown'
				};
				const notifService = { name: service?.name ?? 'Unknown' };

				Promise.resolve()
					.then(async () => {
						await cancelReminders(db, tenantId, args.appointmentId);
						await notifyCancellation(
							db,
							tenantId,
							notifAppointment,
							notifCustomer,
							notifStaff,
							notifService
						);
					})
					.catch((err) =>
						console.error('[notifications] trigger error:', err)
					);
			}
		}

		return {
			success: true,
			data: {
				appointment: {
					id: cancelled.id,
					staffName: staffMember?.name ?? 'Unknown',
					serviceName: service?.name ?? 'Unknown',
					startTime: cancelled.startTime.toISOString(),
					endTime: cancelled.endTime.toISOString(),
					status: cancelled.status,
					customerName: cancelled.customerName
				},
				...depositOutcome
			}
		};
	} catch (err) {
		if (err instanceof AppointmentNotFoundError) {
			return {
				success: false,
				error: 'Appointment not found.',
				code: 'APPOINTMENT_NOT_FOUND'
			};
		}
		throw err;
	}
}

// ---------------------------------------------------------------------------
// Calendar fallback handler (S04)
// ---------------------------------------------------------------------------

async function handleShowCalendar(
	db: Database,
	tenantId: string,
	args: { serviceId?: string | null; staffId?: string | null; date?: string | null }
): Promise<ToolResult> {
	// Resolve date — default to today if omitted or null
	const today = new Date().toISOString().slice(0, 10);
	const baseDate = args.date ?? today;

	// Compute +1 and +2 days from base date
	const baseDateObj = new Date(baseDate + 'T00:00:00Z');
	const date1 = new Date(baseDateObj);
	date1.setUTCDate(date1.getUTCDate() + 1);
	const date2 = new Date(baseDateObj);
	date2.setUTCDate(date2.getUTCDate() + 2);

	const dateStrings = [
		baseDate,
		date1.toISOString().slice(0, 10),
		date2.toISOString().slice(0, 10)
	];

	// Fetch slots for all 3 dates in parallel
	const serviceId = args.serviceId ?? undefined;
	const staffId = args.staffId ?? undefined;

	const [slotsDay0, slotsDay1, slotsDay2, allServices, allStaff] = await Promise.all([
		getAvailableSlots(db, tenantId, dateStrings[0], serviceId, staffId),
		getAvailableSlots(db, tenantId, dateStrings[1], serviceId, staffId),
		getAvailableSlots(db, tenantId, dateStrings[2], serviceId, staffId),
		getServices(db, tenantId),
		getStaff(db, tenantId)
	]);

	// Build a staff name cache from the full staff list
	const staffNameMap = new Map(allStaff.map((s) => [s.id, s.name]));

	// Enrich slots with staff names for each day
	function enrichSlots(slots: Awaited<ReturnType<typeof getAvailableSlots>>) {
		return slots.map((slot) => ({
			staffId: slot.staffId,
			staffName: staffNameMap.get(slot.staffId) ?? 'Unknown',
			startTime: slot.startTime.toISOString(),
			endTime: slot.endTime.toISOString()
		}));
	}

	const dates = [
		{ date: dateStrings[0], slots: enrichSlots(slotsDay0) },
		{ date: dateStrings[1], slots: enrichSlots(slotsDay1) },
		{ date: dateStrings[2], slots: enrichSlots(slotsDay2) }
	];

	return {
		success: true,
		data: {
			dates,
			services: allServices.map((s) => ({
				id: s.id,
				name: s.name,
				durationMinutes: s.durationMinutes,
				price: s.price,
				currency: s.currency
			})),
			staff: allStaff.map((s) => ({
				id: s.id,
				name: s.name
			})),
			preSelected: {
				serviceId: args.serviceId ?? undefined,
				staffId: args.staffId ?? undefined,
				date: baseDate
			}
		}
	};
}

