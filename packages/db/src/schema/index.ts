// Schema barrel — re-exports all tables, relations, and enums.

// Tables
export { tenants } from './tenants';
export { services } from './services';
export { staff, staffCapabilities } from './staff';
export { appointmentStatusEnum, appointments } from './appointments';
export { studioHours, holidays, staffShifts } from './hours';
export { chatSessions, chatMessages } from './chat';
<<<<<<< HEAD
export { customers } from './customers';
=======
>>>>>>> gsd/M002/S01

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
<<<<<<< HEAD
	chatMessagesRelations,
	customersRelations
=======
	chatMessagesRelations
>>>>>>> gsd/M002/S01
} from './relations';
