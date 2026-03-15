/**
 * Shared types for the chat UI components.
 */

/** A chat message in the conversation. */
export interface ChatMessageData {
	id: string;
	role: 'user' | 'assistant';
	content: string;
	isStreaming: boolean;
	toolStatuses: ToolStatus[];
}

/** A tool call status shown inline during AI processing. */
export interface ToolStatus {
	name: string;
	status: 'running' | 'complete';
}

/**
 * Streaming event types received from /api/chat.
 * Mirrors the server-side ChatStreamEvent union.
 */
export type StreamEvent =
	| { type: 'session'; sessionId: string }
	| { type: 'text'; content: string }
	| { type: 'tool_call'; name: string; args: Record<string, unknown> }
	| { type: 'tool_result'; name: string; result: unknown }
	| { type: 'done' }
	| { type: 'error'; message: string; code?: string };

// ---------------------------------------------------------------------------
// Payment / deposit types (S02)
// ---------------------------------------------------------------------------

/** State of the inline payment form in the chat. */
export type PaymentState = 'idle' | 'processing' | 'success' | 'error';

/** Deposit payment info extracted from a create_appointment tool result. */
export interface DepositPaymentInfo {
	depositRequired: boolean;
	clientSecret: string;
	amount: number;
	currency: string;
	depositId: string;
}

/** A chat entry representing an inline payment form. */
export interface PaymentEntry {
	id: string;
	depositInfo: DepositPaymentInfo;
	state: PaymentState;
}

// ---------------------------------------------------------------------------
// Calendar slot picker types (S04)
// ---------------------------------------------------------------------------

/** A service option for the calendar filter dropdown. */
export interface CalendarService {
	id: string;
	name: string;
	durationMinutes: number;
	price: number;
	currency: string;
}

/** A staff option for the calendar filter dropdown. */
export interface CalendarStaff {
	id: string;
	name: string;
}

/** A single available time slot returned by the availability API. */
export interface AvailabilitySlot {
	staffId: string;
	startTime: string; // ISO datetime
	endTime: string; // ISO datetime
}

/** Pre-selected values from the AI tool result. */
export interface CalendarPreSelected {
	serviceId?: string;
	staffId?: string;
	date?: string; // YYYY-MM-DD
}

/** Context passed to the CalendarSlotPicker from the AI tool result or user action. */
export interface CalendarContext {
	services: CalendarService[];
	staff: CalendarStaff[];
	preSelected: CalendarPreSelected;
}

/** Parameters emitted when the user taps a time slot to book. */
export interface CalendarBookParams {
	staffId: string;
	serviceId: string;
	staffName: string;
	serviceName: string;
	date: string; // YYYY-MM-DD
	startTime: string; // ISO datetime
	endTime: string; // ISO datetime
}

