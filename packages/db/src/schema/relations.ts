import { relations } from 'drizzle-orm';
import { tenants } from './tenants.js';
import { services } from './services.js';
import { staff, staffCapabilities } from './staff.js';
import { appointments } from './appointments.js';
import { studioHours, holidays, staffShifts } from './hours.js';
import { chatSessions, chatMessages } from './chat.js';
import { customers } from './customers.js';
import { notifications } from './notifications.js';
import { deposits } from './deposits.js';


// --- Tenants ---
export const tenantsRelations = relations(tenants, ({ many }) => ({
	services: many(services),
	staff: many(staff),
	appointments: many(appointments),
	studioHours: many(studioHours),
	holidays: many(holidays),
	staffShifts: many(staffShifts),
	staffCapabilities: many(staffCapabilities),
	chatSessions: many(chatSessions),
	chatMessages: many(chatMessages),
	customers: many(customers),
	deposits: many(deposits)
}));

// --- Services ---
export const servicesRelations = relations(services, ({ one, many }) => ({
	tenant: one(tenants, {
		fields: [services.tenantId],
		references: [tenants.id]
	}),
	staffCapabilities: many(staffCapabilities),
	appointments: many(appointments)
}));

// --- Staff ---
export const staffRelations = relations(staff, ({ one, many }) => ({
	tenant: one(tenants, {
		fields: [staff.tenantId],
		references: [tenants.id]
	}),
	capabilities: many(staffCapabilities),
	appointments: many(appointments),
	shifts: many(staffShifts),
	notifications: many(notifications)
}));

// --- Staff Capabilities ---
export const staffCapabilitiesRelations = relations(staffCapabilities, ({ one }) => ({
	tenant: one(tenants, {
		fields: [staffCapabilities.tenantId],
		references: [tenants.id]
	}),
	staff: one(staff, {
		fields: [staffCapabilities.staffId],
		references: [staff.id]
	}),
	service: one(services, {
		fields: [staffCapabilities.serviceId],
		references: [services.id]
	})
}));

// --- Appointments ---
export const appointmentsRelations = relations(appointments, ({ one, many }) => ({
	tenant: one(tenants, {
		fields: [appointments.tenantId],
		references: [tenants.id]
	}),
	staff: one(staff, {
		fields: [appointments.staffId],
		references: [staff.id]
	}),
	service: one(services, {
		fields: [appointments.serviceId],
		references: [services.id]
	}),
	customer: one(customers, {
		fields: [appointments.customerId],
		references: [customers.id]
	}),
	notifications: many(notifications),
	deposits: many(deposits)
}));

// --- Studio Hours ---
export const studioHoursRelations = relations(studioHours, ({ one }) => ({
	tenant: one(tenants, {
		fields: [studioHours.tenantId],
		references: [tenants.id]
	})
}));

// --- Holidays ---
export const holidaysRelations = relations(holidays, ({ one }) => ({
	tenant: one(tenants, {
		fields: [holidays.tenantId],
		references: [tenants.id]
	})
}));

// --- Staff Shifts ---
export const staffShiftsRelations = relations(staffShifts, ({ one }) => ({
	tenant: one(tenants, {
		fields: [staffShifts.tenantId],
		references: [tenants.id]
	}),
	staff: one(staff, {
		fields: [staffShifts.staffId],
		references: [staff.id]
	})
}));

// --- Chat Sessions ---
export const chatSessionsRelations = relations(chatSessions, ({ one, many }) => ({
	tenant: one(tenants, {
		fields: [chatSessions.tenantId],
		references: [tenants.id]
	}),
	customer: one(customers, {
		fields: [chatSessions.customerId],
		references: [customers.id]
	}),

	messages: many(chatMessages)
}));

// --- Chat Messages ---
export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
	session: one(chatSessions, {
		fields: [chatMessages.sessionId],
		references: [chatSessions.id]
	}),
	tenant: one(tenants, {
		fields: [chatMessages.tenantId],
		references: [tenants.id]
	})
}));

// --- Customers ---
export const customersRelations = relations(customers, ({ one, many }) => ({
	tenant: one(tenants, {
		fields: [customers.tenantId],
		references: [tenants.id]
	}),
	preferredStaff: one(staff, {
		fields: [customers.preferredStaffId],
		references: [staff.id]
	}),
	preferredService: one(services, {
		fields: [customers.preferredServiceId],
		references: [services.id]
	}),
	appointments: many(appointments),
	chatSessions: many(chatSessions),
	notifications: many(notifications),
	deposits: many(deposits)
}));

// --- Notifications ---
export const notificationsRelations = relations(notifications, ({ one }) => ({
	tenant: one(tenants, {
		fields: [notifications.tenantId],
		references: [tenants.id]
	}),
	customer: one(customers, {
		fields: [notifications.customerId],
		references: [customers.id]
	}),
	staff: one(staff, {
		fields: [notifications.staffId],
		references: [staff.id]
	}),
	appointment: one(appointments, {
		fields: [notifications.appointmentId],
		references: [appointments.id]
	})
}));

// --- Deposits ---
export const depositsRelations = relations(deposits, ({ one }) => ({
	tenant: one(tenants, {
		fields: [deposits.tenantId],
		references: [tenants.id]
	}),
	customer: one(customers, {
		fields: [deposits.customerId],
		references: [customers.id]
	}),
	appointment: one(appointments, {
		fields: [deposits.appointmentId],
		references: [appointments.id]
	})
}));

