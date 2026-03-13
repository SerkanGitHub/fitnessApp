import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { tenants } from './tenants';

export const chatSessions = pgTable(
	'chat_sessions',
	{
		id: uuid().defaultRandom().primaryKey(),
		tenantId: uuid('tenant_id')
			.notNull()
			.references(() => tenants.id),
		status: text().notNull().default('active'),
		locale: text(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('chat_sessions_tenant_id_idx').on(table.tenantId)]
);

export const chatMessages = pgTable(
	'chat_messages',
	{
		id: uuid().defaultRandom().primaryKey(),
		sessionId: uuid('session_id')
			.notNull()
			.references(() => chatSessions.id),
		tenantId: uuid('tenant_id')
			.notNull()
			.references(() => tenants.id),
		role: text().notNull(),
		content: text(),
		toolCalls: jsonb('tool_calls'),
		toolResults: jsonb('tool_results'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('chat_messages_session_id_idx').on(table.sessionId),
		index('chat_messages_tenant_id_idx').on(table.tenantId)
	]
);
