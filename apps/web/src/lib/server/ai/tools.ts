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
	createAppointmentParams
} from './tool-schemas';
import type { CustomerContext } from './system-prompt';
import { getServices, getServiceById } from '../services/index';
import { getStaff, getStaffForService, getStaffById } from '../staff/index';
import { getAvailableSlots } from '../scheduling/index';
import {
	createAppointment,
	SlotConflictError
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
