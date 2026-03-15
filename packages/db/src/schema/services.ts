import { boolean, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { tenants } from './tenants.js';

export const services = pgTable(
	'services',
	{
		id: uuid().defaultRandom().primaryKey(),
		tenantId: uuid('tenant_id')
			.notNull()
			.references(() => tenants.id),
		name: text().notNull(),
		description: text(),
		durationMinutes: integer('duration_minutes').notNull(),
		price: integer().notNull(),
		currency: text().notNull().default('EUR'),
		active: boolean().notNull().default(true),
		sortOrder: integer('sort_order').notNull().default(0),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('services_tenant_id_idx').on(table.tenantId)]
);
