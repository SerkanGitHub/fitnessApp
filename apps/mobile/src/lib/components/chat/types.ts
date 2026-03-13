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
