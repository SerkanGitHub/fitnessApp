/**
 * Chat session persistence — CRUD for sessions and messages.
 *
 * All functions are tenant-scoped via `tenantDb()` pattern.
 * Messages are append-only (no update/delete).
 *
 * Inspection: Query `chat_sessions` and `chat_messages` directly to trace
 * conversations. The `toolCalls` and `toolResults` jsonb columns on messages
 * store the AI's reasoning chain for replay/debugging.
 */
import { eq, and, desc, asc } from 'drizzle-orm';
import { chatSessions, chatMessages } from '@repo/db/schema';
import { tenantDb } from '@repo/db/tenant';
import type { Database } from '@repo/db/client';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type SessionRow = typeof chatSessions.$inferSelect;
type MessageRow = typeof chatMessages.$inferSelect;

export interface ChatMessage {
	role: string;
	content: string | null;
	toolCalls: unknown;
	toolResults: unknown;
}

// ---------------------------------------------------------------------------
// Session Management
// ---------------------------------------------------------------------------

/**
 * Get an existing session or create a new one.
 *
 * If `sessionId` is provided and belongs to this tenant, returns that session.
 * Otherwise creates a new active session. Always tenant-scoped.
 */
export async function getOrCreateSession(
	db: Database,
	tenantId: string,
	sessionId?: string,
	locale?: string
): Promise<SessionRow> {
	const t = tenantDb(db, tenantId);

	// Try to load existing session if ID provided
	if (sessionId) {
		const [existing] = await t.query(
			chatSessions,
			eq(chatSessions.id, sessionId)
		);
		if (existing) return existing;
	}

	// Create new session
	const [created] = await t.insert(chatSessions, {
		status: 'active',
		locale: locale ?? null
	});

	return created;
}

// ---------------------------------------------------------------------------
// Message Queries
// ---------------------------------------------------------------------------

/**
 * Get the most recent messages for a session, ordered oldest-first.
 *
 * Loads the last `limit` messages by selecting the most recent DESC,
 * then reversing to get chronological order for the AI context window.
 */
export async function getSessionMessages(
	db: Database,
	sessionId: string,
	limit = 20
): Promise<ChatMessage[]> {
	// Get last N messages ordered by newest first
	const rows = await db
		.select({
			role: chatMessages.role,
			content: chatMessages.content,
			toolCalls: chatMessages.toolCalls,
			toolResults: chatMessages.toolResults
		})
		.from(chatMessages)
		.where(eq(chatMessages.sessionId, sessionId))
		.orderBy(desc(chatMessages.createdAt))
		.limit(limit);

	// Reverse to chronological order (oldest first)
	return rows.reverse();
}

// ---------------------------------------------------------------------------
// Message Persistence
// ---------------------------------------------------------------------------

/**
 * Save a user message to the session.
 */
export async function saveUserMessage(
	db: Database,
	sessionId: string,
	tenantId: string,
	content: string
): Promise<MessageRow> {
	const t = tenantDb(db, tenantId);
	const [msg] = await t.insert(chatMessages, {
		sessionId,
		role: 'user',
		content,
		toolCalls: null,
		toolResults: null
	});
	return msg;
}

/**
 * Save an assistant message to the session.
 *
 * Includes optional tool call/result data as jsonb for full conversation
 * replay and debugging. If the AI stream errors mid-way, the partial
 * accumulated text is still saved — future agents can find incomplete
 * sessions by checking for error events or short assistant messages.
 */
export async function saveAssistantMessage(
	db: Database,
	sessionId: string,
	tenantId: string,
	content: string,
	toolCalls?: unknown[],
	toolResults?: unknown[]
): Promise<MessageRow> {
	const t = tenantDb(db, tenantId);
	const [msg] = await t.insert(chatMessages, {
		sessionId,
		role: 'assistant',
		content: content || null,
		toolCalls: toolCalls && toolCalls.length > 0 ? toolCalls : null,
		toolResults: toolResults && toolResults.length > 0 ? toolResults : null
	});
	return msg;
}
<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S02

// ---------------------------------------------------------------------------
// Customer Linking
// ---------------------------------------------------------------------------

/**
 * Link a chat session to a customer by setting the customerId column.
 *
 * Called from the chat endpoint when an authenticated customer's session
 * doesn't yet have a customerId — enables retroactive linking of sessions
 * that were started anonymously before the customer authenticated.
 *
 * No-op if the session is already linked (checked by caller).
 */
export async function linkSessionToCustomer(
	db: Database,
	sessionId: string,
	customerId: string
): Promise<void> {
	await db
		.update(chatSessions)
		.set({ customerId })
		.where(eq(chatSessions.id, sessionId));
}
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S01
=======
>>>>>>> gsd/M002/S02
