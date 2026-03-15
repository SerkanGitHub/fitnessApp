import { relations } from 'drizzle-orm';
import { tenants } from './tenants';
import { services } from './services';
import { staff, staffCapabilities } from './staff';
import { appointments } from './appointments';
import { studioHours, holidays, staffShifts } from './hours';
import { chatSessions, chatMessages } from './chat';
<<<<<<< HEAD
<<<<<<< HEAD
import { customers } from './customers';
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S01
=======
import { customers } from './customers';
>>>>>>> gsd/M002/S02
=======
import { notifications } from './notifications';
>>>>>>> gsd/M003/S01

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
<<<<<<< HEAD
<<<<<<< HEAD
	chatMessages: many(chatMessages),
<<<<<<< HEAD
	customers: many(customers)
=======
	chatMessages: many(chatMessages)
>>>>>>> gsd/M002/S01
=======
	chatMessages: many(chatMessages),
	customers: many(customers)
>>>>>>> gsd/M002/S02
=======
	customers: many(customers),
	notifications: many(notifications)
>>>>>>> gsd/M003/S01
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
	notifications: many(notifications)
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
<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S02
	customer: one(customers, {
		fields: [chatSessions.customerId],
		references: [customers.id]
	}),
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S01
=======
>>>>>>> gsd/M002/S02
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
<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S02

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
	notifications: many(notifications)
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
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S01
=======
>>>>>>> gsd/M002/S02
