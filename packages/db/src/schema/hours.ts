import { boolean, date, index, integer, pgTable, text, time, uuid } from 'drizzle-orm/pg-core';
import { tenants } from './tenants.js';
import { staff } from './staff.js';

export const studioHours = pgTable(
	'studio_hours',
	{
		id: uuid().defaultRandom().primaryKey(),
		tenantId: uuid('tenant_id')
			.notNull()
			.references(() => tenants.id),
		dayOfWeek: integer('day_of_week').notNull(),
		openTime: time('open_time').notNull(),
		closeTime: time('close_time').notNull(),
		isClosed: boolean('is_closed').notNull().default(false)
	},
	(table) => [index('studio_hours_tenant_day_idx').on(table.tenantId, table.dayOfWeek)]
);

export const holidays = pgTable(
	'holidays',
	{
		id: uuid().defaultRandom().primaryKey(),
		tenantId: uuid('tenant_id')
			.notNull()
			.references(() => tenants.id),
		date: date().notNull(),
		name: text(),
		isClosed: boolean('is_closed').notNull().default(true)
	},
	(table) => [index('holidays_tenant_date_idx').on(table.tenantId, table.date)]
);

export const staffShifts = pgTable(
	'staff_shifts',
	{
		id: uuid().defaultRandom().primaryKey(),
		tenantId: uuid('tenant_id')
			.notNull()
			.references(() => tenants.id),
		staffId: uuid('staff_id')
			.notNull()
			.references(() => staff.id),
		dayOfWeek: integer('day_of_week').notNull(),
		startTime: time('start_time').notNull(),
		endTime: time('end_time').notNull()
	},
	(table) => [
		index('staff_shifts_tenant_staff_day_idx').on(
			table.tenantId,
			table.staffId,
			table.dayOfWeek
		)
	]
);
