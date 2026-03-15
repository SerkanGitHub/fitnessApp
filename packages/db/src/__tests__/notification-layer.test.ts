/**
 * Integration tests for the notification data layer.
 *
 * Covers: notification record CRUD, pushToken upsert on customer,
 * notification query by appointment/customer/status, and status transitions.
 *
 * These tests validate the schema and basic data operations.
 * Some tests define acceptance criteria for T02/T03 notification service logic.
 */
import { describe, test, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { eq, and } from 'drizzle-orm';
import { db, cleanDb, closeDb } from './setup';
import {
	tenants,
	staff,
	services,
	customers,
	appointments,
	notifications
} from '../schema/index';

let tenantA: { id: string };
let staffMember: { id: string };
let service1: { id: string };
let customer1: { id: string };
let appointment1: { id: string };

beforeAll(async () => {
	await cleanDb();

	const [t] = await db
		.insert(tenants)
		.values({ name: 'Notif-Test Salon', slug: 'notif-test' })
		.returning();
	tenantA = t;

	const [s] = await db
		.insert(staff)
		.values({ tenantId: tenantA.id, name: 'Anna Stylistin' })
		.returning();
	staffMember = s;

	const [svc] = await db
		.insert(services)
		.values({
			tenantId: tenantA.id,
			name: 'Haarschnitt',
			durationMinutes: 30,
			price: 2500
		})
		.returning();
	service1 = svc;

	const [c] = await db
		.insert(customers)
		.values({ tenantId: tenantA.id, phone: '+491511111111', name: 'Max Mustermann' })
		.returning();
	customer1 = c;

	const [a] = await db
		.insert(appointments)
		.values({
			tenantId: tenantA.id,
			staffId: staffMember.id,
			serviceId: service1.id,
			customerId: customer1.id,
			customerName: 'Max Mustermann',
			startTime: new Date('2026-04-01T10:00:00Z'),
			endTime: new Date('2026-04-01T10:30:00Z'),
			status: 'scheduled'
		})
		.returning();
	appointment1 = a;
});

afterAll(async () => {
	await cleanDb();
	await closeDb();
});

// ---------------------------------------------------------------------------
// Notification CRUD
// ---------------------------------------------------------------------------

describe('notification record creation', () => {
	beforeEach(async () => {
		await db.delete(notifications);
	});

	test('creates a notification with all fields', async () => {
		const [notif] = await db
			.insert(notifications)
			.values({
				tenantId: tenantA.id,
				customerId: customer1.id,
				appointmentId: appointment1.id,
				type: 'booking_confirmation',
				channel: 'push',
				status: 'pending',
				body: 'Ihr Termin am 01.04. um 10:00 wurde bestätigt.'
			})
			.returning();

		expect(notif.id).toEqual(expect.any(String));
		expect(notif.tenantId).toBe(tenantA.id);
		expect(notif.customerId).toBe(customer1.id);
		expect(notif.appointmentId).toBe(appointment1.id);
		expect(notif.type).toBe('booking_confirmation');
		expect(notif.channel).toBe('push');
		expect(notif.status).toBe('pending');
		expect(notif.body).toBe('Ihr Termin am 01.04. um 10:00 wurde bestätigt.');
		expect(notif.failureReason).toBeNull();
		expect(notif.scheduledAt).toBeNull();
		expect(notif.sentAt).toBeNull();
		expect(notif.pgBossJobId).toBeNull();
		expect(notif.createdAt).toBeInstanceOf(Date);
	});

	test('creates a staff notification without customerId', async () => {
		const [notif] = await db
			.insert(notifications)
			.values({
				tenantId: tenantA.id,
				staffId: staffMember.id,
				appointmentId: appointment1.id,
				type: 'new_booking_staff',
				channel: 'in_app',
				status: 'pending',
				body: 'Neuer Termin: Max Mustermann um 10:00'
			})
			.returning();

		expect(notif.customerId).toBeNull();
		expect(notif.staffId).toBe(staffMember.id);
		expect(notif.type).toBe('new_booking_staff');
		expect(notif.channel).toBe('in_app');
	});

	test('creates a scheduled reminder with scheduledAt and pgBossJobId', async () => {
		const scheduledAt = new Date('2026-03-31T10:00:00Z');
		const [notif] = await db
			.insert(notifications)
			.values({
				tenantId: tenantA.id,
				customerId: customer1.id,
				appointmentId: appointment1.id,
				type: 'reminder_24h',
				channel: 'push',
				status: 'pending',
				body: 'Erinnerung: Ihr Termin morgen um 10:00',
				scheduledAt,
				pgBossJobId: 'job-abc-123'
			})
			.returning();

		expect(notif.scheduledAt).toEqual(scheduledAt);
		expect(notif.pgBossJobId).toBe('job-abc-123');
	});

	test('defaults status to pending', async () => {
		const [notif] = await db
			.insert(notifications)
			.values({
				tenantId: tenantA.id,
				type: 'cancellation',
				channel: 'sms',
				body: 'Ihr Termin wurde storniert.'
			})
			.returning();

		expect(notif.status).toBe('pending');
	});
});

// ---------------------------------------------------------------------------
// Notification queries
// ---------------------------------------------------------------------------

describe('notification queries', () => {
	beforeEach(async () => {
		await db.delete(notifications);

		// Create a mix of notifications
		await db.insert(notifications).values([
			{
				tenantId: tenantA.id,
				customerId: customer1.id,
				appointmentId: appointment1.id,
				type: 'booking_confirmation',
				channel: 'push',
				status: 'sent',
				body: 'Bestätigung',
				sentAt: new Date()
			},
			{
				tenantId: tenantA.id,
				customerId: customer1.id,
				appointmentId: appointment1.id,
				type: 'booking_confirmation',
				channel: 'sms',
				status: 'failed',
				body: 'SMS Bestätigung',
				failureReason: 'Invalid phone number'
			},
			{
				tenantId: tenantA.id,
				staffId: staffMember.id,
				appointmentId: appointment1.id,
				type: 'new_booking_staff',
				channel: 'in_app',
				status: 'sent',
				body: 'Neuer Termin',
				sentAt: new Date()
			}
		]);
	});

	test('queries notifications by appointmentId', async () => {
		const results = await db
			.select()
			.from(notifications)
			.where(
				and(
					eq(notifications.tenantId, tenantA.id),
					eq(notifications.appointmentId, appointment1.id)
				)
			);

		expect(results).toHaveLength(3);
	});

	test('queries notifications by customerId', async () => {
		const results = await db
			.select()
			.from(notifications)
			.where(
				and(
					eq(notifications.tenantId, tenantA.id),
					eq(notifications.customerId, customer1.id)
				)
			);

		expect(results).toHaveLength(2);
	});

	test('queries failed notifications', async () => {
		const results = await db
			.select()
			.from(notifications)
			.where(
				and(eq(notifications.tenantId, tenantA.id), eq(notifications.status, 'failed'))
			);

		expect(results).toHaveLength(1);
		expect(results[0].failureReason).toBe('Invalid phone number');
	});
});

// ---------------------------------------------------------------------------
// Notification status transitions
// ---------------------------------------------------------------------------

describe('notification status transitions', () => {
	test('transitions from pending to sent', async () => {
		await db.delete(notifications);
		const [notif] = await db
			.insert(notifications)
			.values({
				tenantId: tenantA.id,
				type: 'booking_confirmation',
				channel: 'push',
				status: 'pending',
				body: 'Test'
			})
			.returning();

		const now = new Date();
		const [updated] = await db
			.update(notifications)
			.set({ status: 'sent', sentAt: now })
			.where(eq(notifications.id, notif.id))
			.returning();

		expect(updated.status).toBe('sent');
		expect(updated.sentAt).toEqual(now);
	});

	test('transitions from pending to failed with reason', async () => {
		await db.delete(notifications);
		const [notif] = await db
			.insert(notifications)
			.values({
				tenantId: tenantA.id,
				type: 'reminder_24h',
				channel: 'push',
				status: 'pending',
				body: 'Test'
			})
			.returning();

		const [updated] = await db
			.update(notifications)
			.set({ status: 'failed', failureReason: 'FCM token expired' })
			.where(eq(notifications.id, notif.id))
			.returning();

		expect(updated.status).toBe('failed');
		expect(updated.failureReason).toBe('FCM token expired');
	});

	test('transitions from pending to cancelled', async () => {
		await db.delete(notifications);
		const [notif] = await db
			.insert(notifications)
			.values({
				tenantId: tenantA.id,
				type: 'reminder_1h',
				channel: 'sms',
				status: 'pending',
				body: 'Test',
				pgBossJobId: 'job-to-cancel'
			})
			.returning();

		const [updated] = await db
			.update(notifications)
			.set({ status: 'cancelled' })
			.where(eq(notifications.id, notif.id))
			.returning();

		expect(updated.status).toBe('cancelled');
	});
});

// ---------------------------------------------------------------------------
// pushToken on customers
// ---------------------------------------------------------------------------

describe('customer pushToken', () => {
	test('pushToken is null by default', async () => {
		const [c] = await db
			.select()
			.from(customers)
			.where(eq(customers.id, customer1.id));

		expect(c.pushToken).toBeNull();
	});

	test('upserts pushToken on customer', async () => {
		const pushToken = 'fcm-token-abc123-device-xyz';

		const [updated] = await db
			.update(customers)
			.set({ pushToken })
			.where(eq(customers.id, customer1.id))
			.returning();

		expect(updated.pushToken).toBe(pushToken);
	});

	test('clears pushToken with null', async () => {
		// First set a token
		await db
			.update(customers)
			.set({ pushToken: 'temp-token' })
			.where(eq(customers.id, customer1.id));

		// Then clear it
		const [cleared] = await db
			.update(customers)
			.set({ pushToken: null })
			.where(eq(customers.id, customer1.id))
			.returning();

		expect(cleared.pushToken).toBeNull();
	});

	test('pushToken is separate from deviceToken', async () => {
		const deviceToken = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
		const pushToken = 'fcm-push-token-123';

		const [updated] = await db
			.update(customers)
			.set({ deviceToken, pushToken })
			.where(eq(customers.id, customer1.id))
			.returning();

		expect(updated.deviceToken).toBe(deviceToken);
		expect(updated.pushToken).toBe(pushToken);

		// Clean up deviceToken for other tests
		await db
			.update(customers)
			.set({ deviceToken: null, pushToken: null })
			.where(eq(customers.id, customer1.id));
	});
});
