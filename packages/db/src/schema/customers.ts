import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { tenants } from './tenants';
import { staff } from './staff';
import { services } from './services';

export const customers = pgTable(
	'customers',
	{
		id: uuid().defaultRandom().primaryKey(),
		tenantId: uuid('tenant_id')
			.notNull()
			.references(() => tenants.id),
		phone: text().notNull(),
		name: text().notNull(),
		deviceToken: uuid('device_token'),
		pushToken: text('push_token'),
		preferredStaffId: uuid('preferred_staff_id').references(() => staff.id),
		preferredServiceId: uuid('preferred_service_id').references(() => services.id),
		locale: text(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('customers_tenant_phone_idx').on(table.tenantId, table.phone),
		index('customers_tenant_device_token_idx').on(table.tenantId, table.deviceToken),
		index('customers_tenant_id_idx').on(table.tenantId)
	]
);
