// Schema barrel — re-exports all tables, relations, and enums.

// Tables
export { tenants } from './tenants';
export { services } from './services';
export { staff, staffCapabilities } from './staff';
export { appointmentStatusEnum, appointments } from './appointments';
export { studioHours, holidays, staffShifts } from './hours';
export { chatSessions, chatMessages } from './chat';
<<<<<<< HEAD
<<<<<<< HEAD
export { customers } from './customers';
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S01
=======
export { customers } from './customers';
>>>>>>> gsd/M002/S02
=======
export { notifications } from './notifications';
>>>>>>> gsd/M003/S01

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
<<<<<<< HEAD
	chatMessagesRelations,
<<<<<<< HEAD
	customersRelations
=======
	chatMessagesRelations
>>>>>>> gsd/M002/S01
=======
	chatMessagesRelations,
	customersRelations
>>>>>>> gsd/M002/S02
=======
	customersRelations,
	notificationsRelations
>>>>>>> gsd/M003/S01
} from './relations';
