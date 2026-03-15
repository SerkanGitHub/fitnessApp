import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { tenants } from './tenants';
<<<<<<< HEAD
import { customers } from './customers';
=======
>>>>>>> gsd/M002/S01

export const chatSessions = pgTable(
	'chat_sessions',
	{
		id: uuid().defaultRandom().primaryKey(),
		tenantId: uuid('tenant_id')
			.notNull()
			.references(() => tenants.id),
<<<<<<< HEAD
		customerId: uuid('customer_id').references(() => customers.id),
=======
>>>>>>> gsd/M002/S01
		status: text().notNull().default('active'),
		locale: text(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
<<<<<<< HEAD
	(table) => [
		index('chat_sessions_tenant_id_idx').on(table.tenantId),
		index('chat_sessions_customer_id_idx').on(table.customerId)
	]
=======
	(table) => [index('chat_sessions_tenant_id_idx').on(table.tenantId)]
>>>>>>> gsd/M002/S01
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
