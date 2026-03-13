// Schema barrel — re-exports all tables, relations, and enums.

// Tables
export { tenants } from './tenants';
export { services } from './services';
export { staff, staffCapabilities } from './staff';
export { appointmentStatusEnum, appointments } from './appointments';
export { studioHours, holidays, staffShifts } from './hours';

// Relations
export {
	tenantsRelations,
	servicesRelations,
	staffRelations,
	staffCapabilitiesRelations,
	appointmentsRelations,
	studioHoursRelations,
	holidaysRelations,
	staffShiftsRelations
} from './relations';
