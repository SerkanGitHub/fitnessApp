import {
	boolean,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';
import { tenants } from './tenants.js';
import { services } from './services.js';

export const staff = pgTable(
	'staff',
	{
		id: uuid().defaultRandom().primaryKey(),
		tenantId: uuid('tenant_id')
			.notNull()
			.references(() => tenants.id),
		name: text().notNull(),
		email: text(),
		phone: text(),
		active: boolean().notNull().default(true),
		sortOrder: integer('sort_order').notNull().default(0),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('staff_tenant_id_idx').on(table.tenantId)]
);

export const staffCapabilities = pgTable(
	'staff_capabilities',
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
			.references(() => services.id)
	},
	(table) => [
		uniqueIndex('staff_capabilities_tenant_staff_service_idx').on(
			table.tenantId,
			table.staffId,
			table.serviceId
		),
		index('staff_capabilities_tenant_id_idx').on(table.tenantId)
	]
);
