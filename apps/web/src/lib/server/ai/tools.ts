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
	cancelAppointmentParams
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
				}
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

		const cancelled = await cancelAppointment(db, tenantId, args.appointmentId);

		// Enrich with human-readable names
		const [staffMember, service] = await Promise.all([
			getStaffById(db, tenantId, cancelled.staffId),
			getServiceById(db, tenantId, cancelled.serviceId)
		]);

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
				}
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
