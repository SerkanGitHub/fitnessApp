/**
 * POST /api/chat — Streaming AI chat endpoint.
 *
 * Accepts a user message, loads or creates a chat session, feeds conversation
 * history to the AI, and streams the response back as line-delimited JSON.
 *
 * Request body: { message: string, sessionId?: string, locale?: string }
 * Required header: x-tenant-id (UUID)
 *
 * Response: ReadableStream of newline-delimited JSON events:
 *   { type: "session", sessionId }       — session ID for the client to track
 *   { type: "text", content }             — incremental text chunk
 *   { type: "tool_call", name, args }     — tool invocation started
 *   { type: "tool_result", name, result } — tool execution completed
 *   { type: "done" }                      — stream completed
 *   { type: "error", message, code? }     — error during streaming
 *
 * Observability: All messages (user + assistant) are persisted to chat_messages
 * with tool calls/results as jsonb. Query chat_messages for full conversation
 * replay and AI decision tracing.
 */
import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { eq } from 'drizzle-orm';
import { tenants } from '@repo/db/schema';
import { requireTenantId, validateBody } from '$lib/server/api/utils';
import { handleChatTurn } from '$lib/server/ai/index';
import type { ChatStreamEvent } from '$lib/server/ai/types';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import {
	getOrCreateSession,
	getSessionMessages,
	saveUserMessage,
	saveAssistantMessage
} from '$lib/server/ai/session';

// ---------------------------------------------------------------------------
// Request Schema (zod v4)
// ---------------------------------------------------------------------------

const chatRequestSchema = z.object({
	message: z.string().min(1, 'Message cannot be empty'),
	sessionId: z.uuid().optional(),
	locale: z.string().optional()
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Convert DB message rows to OpenAI ChatCompletionMessageParam format.
 *
 * Maps role and content, skipping tool call metadata (the AI module
 * handles tool context internally via runTools).
 */
function toOpenAIMessages(
	messages: { role: string; content: string | null }[]
): ChatCompletionMessageParam[] {
	return messages
		.filter((m) => m.role === 'user' || m.role === 'assistant')
		.map((m) => ({
			role: m.role as 'user' | 'assistant',
			content: m.content ?? ''
		}));
}

// ---------------------------------------------------------------------------
// POST Handler
// ---------------------------------------------------------------------------

export const POST: RequestHandler = async (event) => {
	// 1. Tenant extraction
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	// 2. Body validation
	const [data, bodyErr] = await validateBody(event.request, chatRequestSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();

	// 3. Resolve tenant name for system prompt
	const [tenant] = await db
		.select({ name: tenants.name })
		.from(tenants)
		.where(eq(tenants.id, tenantId))
		.limit(1);

	if (!tenant) {
		return json({ error: 'Tenant not found' }, { status: 404 });
	}

	// 4. Session management
	let session;
	try {
		session = await getOrCreateSession(db, tenantId, data.sessionId, data.locale);
	} catch (err) {
		console.error('[chat] Session creation failed:', err);
		return json({ error: 'Failed to create chat session' }, { status: 500 });
	}

	// 5. Load conversation history
	const dbMessages = await getSessionMessages(db, session.id);
	const history = toOpenAIMessages(dbMessages);

	// 6. Save user message immediately (before AI call)
	try {
		await saveUserMessage(db, session.id, tenantId, data.message);
	} catch (err) {
		console.error('[chat] Failed to save user message:', err);
		return json({ error: 'Failed to save message' }, { status: 500 });
	}

	// 7. Append user message to history for the AI
	history.push({ role: 'user', content: data.message });

	// 8. Stream AI response
	const stream = new ReadableStream({
		async start(controller) {
			const encoder = new TextEncoder();

			function send(event: Record<string, unknown>) {
				controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
			}

			// Emit session ID first so the client can track the conversation
			send({ type: 'session', sessionId: session.id });

			// Accumulators for persistence
			let fullText = '';
			const toolCalls: unknown[] = [];
			const toolResults: unknown[] = [];
			let hadError = false;

			try {
				const generator = handleChatTurn(
					db,
					tenantId,
					history,
					tenant.name,
					data.locale
				);

				for await (const event of generator) {
					send(event);

					// Accumulate for persistence
					switch (event.type) {
						case 'text':
							fullText += event.content;
							break;
						case 'tool_call':
							toolCalls.push({ name: event.name, args: event.args });
							break;
						case 'tool_result':
							toolResults.push({ name: event.name, result: event.result });
							break;
						case 'error':
							hadError = true;
							break;
					}
				}
			} catch (err) {
				// Unexpected error during streaming
				const errorMessage =
					err instanceof Error ? err.message : 'Unexpected streaming error';
				console.error('[chat] Streaming error:', err);
				send({ type: 'error', message: errorMessage, code: 'STREAM_ERROR' });
				hadError = true;
			}

			// Save assistant message (even partial on error, for diagnostics)
			try {
				await saveAssistantMessage(
					db,
					session.id,
					tenantId,
					fullText,
					toolCalls,
					toolResults
				);
			} catch (err) {
				console.error('[chat] Failed to save assistant message:', err);
				// Don't send another error event — the stream may already be done
			}

			controller.close();
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/plain; charset=utf-8',
			'Cache-Control': 'no-cache',
			Connection: 'keep-alive',
			'X-Chat-Session-Id': session.id
		}
	});
};
