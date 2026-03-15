import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { tenants } from './tenants.js';
import { customers } from './customers.js';
import { staff } from './staff.js';
import { appointments } from './appointments.js';

export const notifications = pgTable(
	'notifications',
	{
		id: uuid().defaultRandom().primaryKey(),
		tenantId: uuid('tenant_id')
			.notNull()
			.references(() => tenants.id),
		customerId: uuid('customer_id').references(() => customers.id),
		staffId: uuid('staff_id').references(() => staff.id),
		appointmentId: uuid('appointment_id').references(() => appointments.id),
		type: text().notNull(),
		channel: text().notNull(),
		status: text().notNull().default('pending'),
		body: text().notNull(),
		failureReason: text('failure_reason'),
		scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
		sentAt: timestamp('sent_at', { withTimezone: true }),
		pgBossJobId: text('pg_boss_job_id'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('notifications_tenant_id_idx').on(table.tenantId),
		index('notifications_tenant_appointment_idx').on(table.tenantId, table.appointmentId),
		index('notifications_tenant_customer_idx').on(table.tenantId, table.customerId)
	]
);
