import { boolean, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const tenants = pgTable('tenants', {
	id: uuid().defaultRandom().primaryKey(),
	name: text().notNull(),
	slug: text().notNull().unique(),
	depositAmountCents: integer('deposit_amount_cents').notNull().default(0),
	cancellationCutoffHours: integer('cancellation_cutoff_hours').notNull().default(24),
	depositRequired: boolean('deposit_required').notNull().default(false),
	noShowThreshold: integer('no_show_threshold').notNull().default(3),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});
