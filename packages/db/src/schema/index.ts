// Schema barrel — re-exports all tables, relations, and enums.

// Tables
export { tenants } from './tenants.js';
export { services } from './services.js';
export { staff, staffCapabilities } from './staff.js';
export { appointmentStatusEnum, appointments } from './appointments.js';
export { studioHours, holidays, staffShifts } from './hours.js';
export { chatSessions, chatMessages } from './chat.js';
export { customers } from './customers.js';
export { notifications } from './notifications.js';
export { deposits } from './deposits.js';


// Relations
export {
	tenantsRelations,
	servicesRelations,
	staffRelations,
	staffCapabilitiesRelations,
	appointmentsRelations,
	studioHoursRelations,
	holidaysRelations,
	staffShiftsRelations,
	chatSessionsRelations,
	chatMessagesRelations,
	customersRelations,
	notificationsRelations,
	depositsRelations
} from './relations.js';
