/**
 * TypeScript types for AI chat streaming events.
 *
 * These types define the structured events yielded by `handleChatTurn()`.
 * Each event has a `type` discriminator for exhaustive matching.
 */

/** Incremental text chunk from the AI response. */
export type TextEvent = {
	type: 'text';
	content: string;
};

/** AI initiated a tool call (emitted before execution). */
export type ToolCallEvent = {
	type: 'tool_call';
	name: string;
	args: Record<string, unknown>;
};

/** Tool execution completed with a result. */
export type ToolResultEvent = {
	type: 'tool_result';
	name: string;
	result: unknown;
};

/** Stream completed successfully. */
export type DoneEvent = {
	type: 'done';
};

/** Error during streaming (OpenAI API or service layer). */
export type ErrorEvent = {
	type: 'error';
	message: string;
	code?: string;
};

/** Union of all streaming event types. */
export type ChatStreamEvent =
	| TextEvent
	| ToolCallEvent
	| ToolResultEvent
	| DoneEvent
	| ErrorEvent;
