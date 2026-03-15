/**
 * AI chat orchestration — streaming conversation handler.
 *
 * `handleChatTurn()` is the main entry point: it takes conversation messages,
 * runs OpenAI function calling with streaming, and yields typed events.
 *
 * Uses `runTools()` with `stream: true` for automatic multi-turn tool execution.
 * Tool calls are dispatched to the M1 service layer via `executeToolCall()`.
 */
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import { zodFunction } from 'openai/helpers/zod';
import type { Database } from '@repo/db/client';
import { getOpenAIClient, CHAT_MODEL } from './client';
<<<<<<< HEAD
<<<<<<< HEAD
import { buildSystemPrompt, type CustomerContext } from './system-prompt';
=======
import { buildSystemPrompt } from './system-prompt';
>>>>>>> gsd/M002/S01
=======
import { buildSystemPrompt, type CustomerContext } from './system-prompt';
>>>>>>> gsd/M002/S02
import { executeToolCall } from './tools';
import {
	listServicesParams,
	listStaffParams,
	checkAvailabilityParams,
<<<<<<< HEAD
<<<<<<< HEAD
	createAppointmentParams,
	listMyAppointmentsParams,
	rescheduleAppointmentParams,
	cancelAppointmentParams,
	showCalendarParams
=======
	createAppointmentParams
>>>>>>> gsd/M002/S01
=======
	createAppointmentParams,
	listMyAppointmentsParams,
	rescheduleAppointmentParams,
<<<<<<< HEAD
	cancelAppointmentParams
>>>>>>> gsd/M002/S03
=======
	cancelAppointmentParams,
	showCalendarParams
>>>>>>> gsd/M002/S04
} from './tool-schemas';
import type { ChatStreamEvent } from './types';

export type { ChatStreamEvent } from './types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Maximum non-system messages to send to OpenAI (D053 sliding window). */
const MAX_CONTEXT_MESSAGES = 20;

// ---------------------------------------------------------------------------
// Sliding Window
// ---------------------------------------------------------------------------

/**
 * Apply a sliding window to conversation messages.
 * Always keeps system messages, then takes the most recent N non-system messages.
 */
function applySlidingWindow(
	messages: ChatCompletionMessageParam[]
): ChatCompletionMessageParam[] {
	if (messages.length <= MAX_CONTEXT_MESSAGES + 1) return messages;

	const systemMessages = messages.filter((m) => m.role === 'system');
	const nonSystemMessages = messages.filter((m) => m.role !== 'system');

	return [...systemMessages, ...nonSystemMessages.slice(-MAX_CONTEXT_MESSAGES)];
}

// ---------------------------------------------------------------------------
// Runnable Tool Builder
// ---------------------------------------------------------------------------

/**
 * Build tool definitions with function implementations for `runTools()`.
 *
 * Each tool uses `zodFunction()` for auto-parsing of arguments and includes
 * a `function` property that dispatches to the service layer via `executeToolCall()`.
 *
 * The function must return a string (serialized JSON) — this is what the SDK
 * feeds back to the model as the tool result.
 */
<<<<<<< HEAD
<<<<<<< HEAD
function buildRunnableTools(db: Database, tenantId: string, customerContext?: CustomerContext) {
=======
function buildRunnableTools(db: Database, tenantId: string) {
>>>>>>> gsd/M002/S01
=======
function buildRunnableTools(db: Database, tenantId: string, customerContext?: CustomerContext) {
>>>>>>> gsd/M002/S02
	return [
		zodFunction({
			name: 'list_services',
			description:
				'List all available services the salon offers, including name, duration, and price.',
			parameters: listServicesParams,
			function: async (args: Record<string, unknown>) => {
				const result = await executeToolCall(db, tenantId, 'list_services', args);
				return JSON.stringify({ ...result, _toolName: 'list_services' });
			}
		}),
		zodFunction({
			name: 'list_staff',
			description:
				'List staff members. Optionally filter by serviceId to show only staff who can perform that service.',
			parameters: listStaffParams,
			function: async (args: { serviceId?: string | null }) => {
				const result = await executeToolCall(db, tenantId, 'list_staff', args);
				return JSON.stringify({ ...result, _toolName: 'list_staff' });
			}
		}),
		zodFunction({
			name: 'check_availability',
			description:
				'Check available appointment slots for a specific date. Returns time slots with staff assignments. Always resolve relative dates (like "Thursday") to YYYY-MM-DD before calling.',
			parameters: checkAvailabilityParams,
			function: async (args: { date: string; serviceId?: string | null; staffId?: string | null }) => {
				const result = await executeToolCall(db, tenantId, 'check_availability', args);
				return JSON.stringify({ ...result, _toolName: 'check_availability' });
			}
		}),
		zodFunction({
			name: 'create_appointment',
			description:
				'Book an appointment. Requires staffId, serviceId, start/end times, and customerName. Always confirm details with the customer before calling this.',
			parameters: createAppointmentParams,
			function: async (args: {
				staffId: string;
				serviceId: string;
				startTime: string;
				endTime: string;
				customerName: string;
				customerPhone?: string | null;
				bufferMinutes?: number | null;
			}) => {
<<<<<<< HEAD
<<<<<<< HEAD
				const result = await executeToolCall(db, tenantId, 'create_appointment', args, customerContext);
				return JSON.stringify({ ...result, _toolName: 'create_appointment' });
			}
		}),
		zodFunction({
			name: 'list_my_appointments',
			description:
				'List the authenticated customer\'s upcoming appointments. No parameters needed — the customer is identified from their session. Returns appointments with staff and service names.',
			parameters: listMyAppointmentsParams,
			function: async (args: Record<string, unknown>) => {
				const result = await executeToolCall(db, tenantId, 'list_my_appointments', args, customerContext);
				return JSON.stringify({ ...result, _toolName: 'list_my_appointments' });
			}
		}),
		zodFunction({
			name: 'reschedule_appointment',
			description:
				'Reschedule an existing appointment to a new date/time. Requires appointmentId and the new slot details. Optionally change the staff member. Always confirm with the customer before calling.',
			parameters: rescheduleAppointmentParams,
			function: async (args: {
				appointmentId: string;
				date: string;
				startTime: string;
				endTime: string;
				staffId?: string | null;
			}) => {
				const result = await executeToolCall(db, tenantId, 'reschedule_appointment', args, customerContext);
				return JSON.stringify({ ...result, _toolName: 'reschedule_appointment' });
			}
		}),
		zodFunction({
			name: 'cancel_appointment',
			description:
				'Cancel an existing appointment. Requires the appointmentId. Always confirm with the customer before calling this — cancellation cannot be undone.',
			parameters: cancelAppointmentParams,
			function: async (args: { appointmentId: string }) => {
				const result = await executeToolCall(db, tenantId, 'cancel_appointment', args, customerContext);
				return JSON.stringify({ ...result, _toolName: 'cancel_appointment' });
			}
<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S04
		}),
		zodFunction({
			name: 'show_calendar',
			description:
				'Show an interactive calendar with available time slots. Call when the customer asks to see the calendar, says "show me available times", or when the conversation hasn\'t converged on a specific slot after 2-3 turns. Pre-filters by service/staff if known from the conversation.',
			parameters: showCalendarParams,
			function: async (args: { serviceId?: string | null; staffId?: string | null; date?: string | null }) => {
				const result = await executeToolCall(db, tenantId, 'show_calendar', args);
				return JSON.stringify({ ...result, _toolName: 'show_calendar' });
			}
<<<<<<< HEAD
=======
				const result = await executeToolCall(db, tenantId, 'create_appointment', args);
=======
				const result = await executeToolCall(db, tenantId, 'create_appointment', args, customerContext);
>>>>>>> gsd/M002/S02
				return JSON.stringify({ ...result, _toolName: 'create_appointment' });
			}
>>>>>>> gsd/M002/S01
=======
>>>>>>> gsd/M002/S03
=======
>>>>>>> gsd/M002/S04
		})
	];
}

// ---------------------------------------------------------------------------
// Main Orchestration
// ---------------------------------------------------------------------------

/**
 * Handle a single chat turn: send messages to OpenAI with tools, stream the response.
 *
 * Yields typed `ChatStreamEvent` objects:
 * - `{ type: 'text', content }` — incremental text chunk
 * - `{ type: 'tool_call', name, args }` — tool invocation started
 * - `{ type: 'tool_result', name, result }` — tool execution completed
 * - `{ type: 'done' }` — stream completed
 * - `{ type: 'error', message, code? }` — error occurred
 *
 * @param db - Database instance
 * @param tenantId - Tenant UUID for scoping
 * @param messages - Conversation history (user + assistant messages, no system prompt)
 * @param tenantName - Business name for the system prompt
 * @param locale - Optional locale hint
<<<<<<< HEAD
<<<<<<< HEAD
 * @param customerContext - Optional authenticated customer data for personalization
=======
>>>>>>> gsd/M002/S01
=======
 * @param customerContext - Optional authenticated customer data for personalization
>>>>>>> gsd/M002/S02
 */
export async function* handleChatTurn(
	db: Database,
	tenantId: string,
	messages: ChatCompletionMessageParam[],
	tenantName: string,
<<<<<<< HEAD
<<<<<<< HEAD
	locale?: string,
	customerContext?: CustomerContext
): AsyncGenerator<ChatStreamEvent> {
	const currentDate = new Date().toISOString().slice(0, 10);

	// Build system prompt (with customer context if authenticated)
	const systemPrompt = buildSystemPrompt(tenantName, currentDate, locale, customerContext);
=======
	locale?: string
): AsyncGenerator<ChatStreamEvent> {
	const currentDate = new Date().toISOString().slice(0, 10);

	// Build system prompt
	const systemPrompt = buildSystemPrompt(tenantName, currentDate, locale);
>>>>>>> gsd/M002/S01
=======
	locale?: string,
	customerContext?: CustomerContext
): AsyncGenerator<ChatStreamEvent> {
	const currentDate = new Date().toISOString().slice(0, 10);

	// Build system prompt (with customer context if authenticated)
	const systemPrompt = buildSystemPrompt(tenantName, currentDate, locale, customerContext);
>>>>>>> gsd/M002/S02
	const systemMessage: ChatCompletionMessageParam = {
		role: 'system',
		content: systemPrompt
	};

	// Assemble messages: system + conversation history with sliding window
	const allMessages = [systemMessage, ...messages];
	const windowedMessages = applySlidingWindow(allMessages);

<<<<<<< HEAD
<<<<<<< HEAD
	// Build tools with function implementations (including customer context for appointment auto-population)
	const tools = buildRunnableTools(db, tenantId, customerContext);
=======
	// Build tools with function implementations
	const tools = buildRunnableTools(db, tenantId);
>>>>>>> gsd/M002/S01
=======
	// Build tools with function implementations (including customer context for appointment auto-population)
	const tools = buildRunnableTools(db, tenantId, customerContext);
>>>>>>> gsd/M002/S02

	// Get OpenAI client
	let client;
	try {
		client = getOpenAIClient();
	} catch (err) {
		yield {
			type: 'error',
			message: err instanceof Error ? err.message : 'Failed to initialize AI client',
			code: 'CLIENT_INIT_ERROR'
		};
		return;
	}

	try {
		// Create the streaming tool runner
		// runTools automatically handles multi-turn tool execution:
		// 1. Sends messages to OpenAI
		// 2. If the model wants to call tools, it calls our functions
		// 3. Feeds results back to the model
		// 4. Repeats until the model produces a final text response
		const runner = client.chat.completions.runTools({
			model: CHAT_MODEL,
			messages: windowedMessages,
			tools,
			stream: true as const
		});

		// Bridge runner events to async generator
		yield* bridgeRunnerToGenerator(runner);
	} catch (err) {
		yield mapOpenAIError(err);
	}
}

// ---------------------------------------------------------------------------
// Event Bridge
// ---------------------------------------------------------------------------

/**
 * Bridge a ChatCompletionStreamingRunner's events to an AsyncGenerator.
 *
 * Uses a push-pull queue pattern: events are pushed from callbacks,
 * the generator yields them as they arrive.
 */
async function* bridgeRunnerToGenerator(
	runner: ReturnType<
		InstanceType<typeof import('openai').default>['chat']['completions']['runTools']
	>
): AsyncGenerator<ChatStreamEvent> {
	const queue: ChatStreamEvent[] = [];
	let resolve: (() => void) | null = null;
	let finished = false;

	function push(event: ChatStreamEvent) {
		queue.push(event);
		if (resolve) {
			resolve();
			resolve = null;
		}
	}

	// Text content deltas
	runner.on('content', (delta: string) => {
		if (delta) {
			push({ type: 'text', content: delta });
		}
	});

	// Tool call arguments completed (before execution starts)
	runner.on('tool_calls.function.arguments.done', (event: { name: string; arguments: string; parsed_arguments: unknown }) => {
		let parsedArgs: Record<string, unknown> = {};
		try {
			parsedArgs =
				typeof event.parsed_arguments === 'object' && event.parsed_arguments !== null
					? (event.parsed_arguments as Record<string, unknown>)
					: JSON.parse(event.arguments);
		} catch {
			parsedArgs = {};
		}
		push({
			type: 'tool_call',
			name: event.name,
			args: parsedArgs
		});
	});

	// Tool result returned (after our function executed)
	runner.on('functionToolCallResult', (resultStr: string) => {
		try {
			const parsed = JSON.parse(resultStr);
			const toolName = parsed._toolName ?? 'unknown';
			const { _toolName, ...result } = parsed;
			push({
				type: 'tool_result',
				name: toolName,
				result
			});
		} catch {
			push({
				type: 'tool_result',
				name: 'unknown',
				result: resultStr
			});
		}
	});

	// Stream end
	runner.on('end', () => {
		finished = true;
		push({ type: 'done' });
	});

	// Error
	runner.on('error', (err: Error) => {
		finished = true;
		push(mapOpenAIError(err));
	});

	// Abort
	runner.on('abort', () => {
		if (!finished) {
			finished = true;
			push({ type: 'error', message: 'Stream aborted', code: 'ABORTED' });
		}
	});

	// Yield events as they arrive
	while (true) {
		while (queue.length > 0) {
			const event = queue.shift()!;
			yield event;
			if (event.type === 'done' || event.type === 'error') {
				return;
			}
		}

		if (finished) return;

		// Wait for more events
		await new Promise<void>((r) => {
			resolve = r;
		});
	}
}

// ---------------------------------------------------------------------------
// Error Mapping
// ---------------------------------------------------------------------------

/**
 * Map OpenAI SDK errors to structured error events.
 * Classifies by error type for client-side handling.
 */
function mapOpenAIError(err: unknown): ChatStreamEvent {
	if (err instanceof Error) {
		const msg = err.message;

		if (msg.includes('429') || msg.toLowerCase().includes('rate limit')) {
			return {
				type: 'error',
				message: 'AI service is temporarily rate limited. Please try again in a moment.',
				code: 'RATE_LIMIT'
			};
		}

		if (msg.toLowerCase().includes('timeout') || msg.includes('ETIMEDOUT')) {
			return {
				type: 'error',
				message: 'AI service timed out. Please try again.',
				code: 'TIMEOUT'
			};
		}

		if (msg.includes('401') || msg.toLowerCase().includes('invalid') && msg.toLowerCase().includes('key')) {
			return {
				type: 'error',
				message: 'AI service configuration error.',
				code: 'AUTH_ERROR'
			};
		}

		return {
			type: 'error',
			message: 'An unexpected error occurred with the AI service. Please try again.',
			code: 'OPENAI_ERROR'
		};
	}

	return {
		type: 'error',
		message: 'An unexpected error occurred.',
		code: 'UNKNOWN_ERROR'
	};
}
