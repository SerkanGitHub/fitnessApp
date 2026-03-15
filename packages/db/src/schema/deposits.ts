import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { tenants } from './tenants.js';
import { customers } from './customers.js';
import { appointments } from './appointments.js';

export const deposits = pgTable(
	'deposits',
	{
		id: uuid().defaultRandom().primaryKey(),
		tenantId: uuid('tenant_id')
			.notNull()
			.references(() => tenants.id),
		customerId: uuid('customer_id')
			.notNull()
			.references(() => customers.id),
		appointmentId: uuid('appointment_id')
			.notNull()
			.references(() => appointments.id),
		stripePaymentIntentId: text('stripe_payment_intent_id').notNull(),
		amount: integer().notNull(),
		currency: text().notNull().default('eur'),
		status: text().notNull().default('pending'),
		capturedAt: timestamp('captured_at', { withTimezone: true }),
		refundedAt: timestamp('refunded_at', { withTimezone: true }),
		forfeitedAt: timestamp('forfeited_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('deposits_tenant_id_idx').on(table.tenantId),
		index('deposits_appointment_id_idx').on(table.appointmentId),
		uniqueIndex('deposits_stripe_payment_intent_id_idx').on(table.stripePaymentIntentId)
	]
);
