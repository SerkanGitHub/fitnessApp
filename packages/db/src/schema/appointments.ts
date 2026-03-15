import { boolean, index, integer, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { tenants } from './tenants.js';
import { staff } from './staff.js';
import { services } from './services.js';
import { customers } from './customers.js';

export const appointmentStatusEnum = pgEnum('appointment_status', [
	'scheduled',
	'confirmed',
	'in_progress',
	'completed',
	'cancelled',
	'no_show'
]);

export const appointments = pgTable(
	'appointments',
	{
		id: uuid().defaultRandom().primaryKey(),
		tenantId: uuid('tenant_id')
			.notNull()
			.references(() => tenants.id),
		staffId: uuid('staff_id')
			.notNull()
			.references(() => staff.id),
		serviceId: uuid('service_id')
			.notNull()
			.references(() => services.id),
		customerName: text('customer_name').notNull(),
		customerPhone: text('customer_phone'),
		customerId: uuid('customer_id').references(() => customers.id),
		startTime: timestamp('start_time', { withTimezone: true }).notNull(),
		endTime: timestamp('end_time', { withTimezone: true }).notNull(),
		status: appointmentStatusEnum().notNull().default('scheduled'),
		bufferMinutes: integer('buffer_minutes').notNull().default(0),
		isWalkIn: boolean('is_walk_in').notNull().default(false),
		notes: text(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('appointments_tenant_staff_time_idx').on(
			table.tenantId,
			table.staffId,
			table.startTime,
			table.endTime
		),
		index('appointments_tenant_id_idx').on(table.tenantId),
		index('appointments_customer_id_idx').on(table.customerId)
	]
);
