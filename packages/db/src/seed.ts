import { eq } from 'drizzle-orm';
import { createDb } from './client.js';
import {
	tenants,
	services,
	staff,
	staffCapabilities,
	studioHours,
	holidays,
	staffShifts,
	appointments
} from './schema/index.js';

const DATABASE_URL =
	process.env.DATABASE_URL ?? 'postgresql://cuttime:cuttime@localhost:5432/cuttime';

interface SeedSummary {
	tenantId: string;
	tenantSlug: string;
	services: number;
	staff: number;
	capabilities: number;
	studioHours: number;
	staffShifts: number;
	holidays: number;
	appointments: number;
}

async function seed(): Promise<SeedSummary> {
	const { db, sql } = createDb(DATABASE_URL);

	try {
		// --- Idempotency: check if tenant exists ---
		const existing = await db
			.select()
			.from(tenants)
			.where(eq(tenants.slug, 'salon-bella'))
			.limit(1);

		if (existing.length > 0) {
			// Clean existing seed data for this tenant in dependency order
			const tenantId = existing[0].id;
			await db.delete(appointments).where(eq(appointments.tenantId, tenantId));
			await db.delete(staffCapabilities).where(eq(staffCapabilities.tenantId, tenantId));
			await db.delete(staffShifts).where(eq(staffShifts.tenantId, tenantId));
			await db.delete(studioHours).where(eq(studioHours.tenantId, tenantId));
			await db.delete(holidays).where(eq(holidays.tenantId, tenantId));
			await db.delete(services).where(eq(services.tenantId, tenantId));
			await db.delete(staff).where(eq(staff.tenantId, tenantId));
			await db.delete(tenants).where(eq(tenants.id, tenantId));
		}

		// --- Tenant ---
		const [tenant] = await db
			.insert(tenants)
			.values({ name: 'Salon Bella', slug: 'salon-bella' })
			.returning();
		const tenantId = tenant.id;

		// --- Services ---
		const insertedServices = await db
			.insert(services)
			.values([
				{
					tenantId,
					name: 'Herrenschnitt',
					description: 'Klassischer Herrenhaarschnitt',
					durationMinutes: 30,
					price: 2500,
					currency: 'EUR',
					sortOrder: 0
				},
				{
					tenantId,
					name: 'Damenschnitt',
					description: 'Waschen, Schneiden, Föhnen',
					durationMinutes: 45,
					price: 4500,
					currency: 'EUR',
					sortOrder: 1
				},
				{
					tenantId,
					name: 'Färben',
					description: 'Komplettfärbung mit Pflege',
					durationMinutes: 120,
					price: 8900,
					currency: 'EUR',
					sortOrder: 2
				}
			])
			.returning();

		// --- Staff ---
		const insertedStaff = await db
			.insert(staff)
			.values([
				{
					tenantId,
					name: 'Anna Müller',
					email: 'anna@salonbella.de',
					phone: '+49 170 1234567',
					sortOrder: 0
				},
				{
					tenantId,
					name: 'Max Weber',
					email: 'max@salonbella.de',
					phone: '+49 170 2345678',
					sortOrder: 1
				},
				{
					tenantId,
					name: 'Lisa Schmidt',
					email: 'lisa@salonbella.de',
					phone: '+49 170 3456789',
					sortOrder: 2
				}
			])
			.returning();

		// --- Staff Capabilities (not all staff do all services) ---
		// Anna: all services
		// Max: Herrenschnitt, Damenschnitt
		// Lisa: Damenschnitt, Färben
		const [herrenschnitt, damenschnitt, faerben] = insertedServices;
		const [anna, max, lisa] = insertedStaff;

		const insertedCapabilities = await db
			.insert(staffCapabilities)
			.values([
				{ tenantId, staffId: anna.id, serviceId: herrenschnitt.id },
				{ tenantId, staffId: anna.id, serviceId: damenschnitt.id },
				{ tenantId, staffId: anna.id, serviceId: faerben.id },
				{ tenantId, staffId: max.id, serviceId: herrenschnitt.id },
				{ tenantId, staffId: max.id, serviceId: damenschnitt.id },
				{ tenantId, staffId: lisa.id, serviceId: damenschnitt.id },
				{ tenantId, staffId: lisa.id, serviceId: faerben.id }
			])
			.returning();

		// --- Studio Hours (7 days: Mon-Fri 9-18, Sat 9-14, Sun closed) ---
		// dayOfWeek: 0 = Sunday, 1 = Monday, ..., 6 = Saturday
		const insertedHours = await db
			.insert(studioHours)
			.values([
				{ tenantId, dayOfWeek: 0, openTime: '00:00', closeTime: '00:00', isClosed: true },
				{ tenantId, dayOfWeek: 1, openTime: '09:00', closeTime: '18:00', isClosed: false },
				{ tenantId, dayOfWeek: 2, openTime: '09:00', closeTime: '18:00', isClosed: false },
				{ tenantId, dayOfWeek: 3, openTime: '09:00', closeTime: '18:00', isClosed: false },
				{ tenantId, dayOfWeek: 4, openTime: '09:00', closeTime: '18:00', isClosed: false },
				{ tenantId, dayOfWeek: 5, openTime: '09:00', closeTime: '18:00', isClosed: false },
				{ tenantId, dayOfWeek: 6, openTime: '09:00', closeTime: '14:00', isClosed: false }
			])
			.returning();

		// --- Staff Shifts ---
		// Anna: Mon-Fri 09:00-18:00
		// Max: Mon-Fri 09:00-18:00
		// Lisa: Mon-Fri 09:00-18:00 + Sat 09:00-14:00
		const weekdays = [1, 2, 3, 4, 5]; // Mon-Fri
		const insertedShifts = await db
			.insert(staffShifts)
			.values([
				...weekdays.map((day) => ({ tenantId, staffId: anna.id, dayOfWeek: day, startTime: '09:00', endTime: '18:00' })),
				...weekdays.map((day) => ({ tenantId, staffId: max.id, dayOfWeek: day, startTime: '09:00', endTime: '18:00' })),
				...weekdays.map((day) => ({ tenantId, staffId: lisa.id, dayOfWeek: day, startTime: '09:00', endTime: '18:00' })),
				{ tenantId, staffId: lisa.id, dayOfWeek: 6, startTime: '09:00', endTime: '14:00' }
			])
			.returning();

		// --- Holidays ---
		const insertedHolidays = await db
			.insert(holidays)
			.values([
				{ tenantId, date: '2026-12-25', name: 'Weihnachten', isClosed: true }
			])
			.returning();

		// --- Sample Appointments ---
		// Next Monday at 10:00 and 14:00
		const now = new Date();
		const daysUntilMonday = ((1 - now.getDay() + 7) % 7) || 7;
		const nextMonday = new Date(now);
		nextMonday.setDate(now.getDate() + daysUntilMonday);
		nextMonday.setHours(0, 0, 0, 0);

		const appt1Start = new Date(nextMonday);
		appt1Start.setHours(10, 0, 0, 0);
		const appt1End = new Date(appt1Start);
		appt1End.setMinutes(appt1End.getMinutes() + herrenschnitt.durationMinutes);

		const appt2Start = new Date(nextMonday);
		appt2Start.setHours(14, 0, 0, 0);
		const appt2End = new Date(appt2Start);
		appt2End.setMinutes(appt2End.getMinutes() + damenschnitt.durationMinutes);

		const insertedAppointments = await db
			.insert(appointments)
			.values([
				{
					tenantId,
					staffId: anna.id,
					serviceId: herrenschnitt.id,
					customerName: 'Thomas Braun',
					customerPhone: '+49 151 1111111',
					startTime: appt1Start,
					endTime: appt1End,
					status: 'scheduled',
					notes: 'Stammkunde'
				},
				{
					tenantId,
					staffId: lisa.id,
					serviceId: damenschnitt.id,
					customerName: 'Maria Klein',
					customerPhone: '+49 151 2222222',
					startTime: appt2Start,
					endTime: appt2End,
					status: 'confirmed'
				}
			])
			.returning();

		const summary: SeedSummary = {
			tenantId,
			tenantSlug: 'salon-bella',
			services: insertedServices.length,
			staff: insertedStaff.length,
			capabilities: insertedCapabilities.length,
			studioHours: insertedHours.length,
			staffShifts: insertedShifts.length,
			holidays: insertedHolidays.length,
			appointments: insertedAppointments.length
		};

		console.log(JSON.stringify(summary, null, 2));
		return summary;
	} finally {
		await sql.end();
	}
}

// Run only when executed directly (not when imported by tests or other modules).
// tsx sets process.argv[1] to the script path; vitest sets process.env.VITEST.
const isDirectRun =
	typeof process !== 'undefined' &&
	!process.env.VITEST &&
	process.argv[1]?.includes('seed');

if (isDirectRun) {
	seed().catch((err) => {
		console.error('Seed failed:', err);
		process.exit(1);
	});
}

export { seed, type SeedSummary };
