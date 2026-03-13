// Schema barrel — re-exports all tables, relations, and enums.

// Tables
export { tenants } from './tenants';
export { services } from './services';
export { staff, staffCapabilities } from './staff';
export { appointmentStatusEnum, appointments } from './appointments';
export { studioHours, holidays, staffShifts } from './hours';
export { chatSessions, chatMessages } from './chat';
export { customers } from './customers';
export { notifications } from './notifications';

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
	notificationsRelations
} from './relations';
