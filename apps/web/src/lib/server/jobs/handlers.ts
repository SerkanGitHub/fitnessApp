/**
 * pg-boss job handlers for scheduled notification delivery.
 *
 * Registers workers for:
 *   - appointment-reminder-24h
 *   - appointment-reminder-1h
 *
 * Each handler:
 *   1. Loads appointment from DB (skips if cancelled/no_show)
 *   2. Loads customer
 *   3. Generates localized notification body via templates
 *   4. Dispatches push + SMS
 *   5. Updates notification records
 *
 * Signals:
 *   [pg-boss] Handler: appointment-reminder-<type> for appointment <id>
 *   [pg-boss] Handler: skipping reminder — appointment <id> is <status>
 *   [pg-boss] Handlers registered
 */

import type { PgBoss } from 'pg-boss';
import { eq, and } from 'drizzle-orm';
import { getDb, type Database } from '@repo/db';
import {
	appointments,
	customers,
	staff,
	services,
	notifications
} from '@repo/db';
import { sendPush } from '../notifications/push';
import { sendSms } from '../notifications/sms';
import { getNotificationBody, type NotificationType } from '../notifications/templates';

const QUEUE_REMINDER_24H = 'appointment-reminder-24h';
const QUEUE_REMINDER_1H = 'appointment-reminder-1h';

type ReminderJobData = {
	appointmentId: string;
	tenantId: string;
	customerId: string;
	notificationId: string;
	reminderType: string;
};

function formatDate(date: Date): string {
	return date.toLocaleDateString('de-DE', {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric'
	});
}

function formatTime(date: Date): string {
	return date.toLocaleTimeString('de-DE', {
		hour: '2-digit',
		minute: '2-digit'
	});
}

async function handleReminder(
	type: NotificationType,
	data: ReminderJobData
): Promise<void> {
	const db: Database = getDb();
	const { appointmentId, tenantId, customerId, notificationId } = data;

	console.log(`[pg-boss] Handler: appointment-${type} for appointment ${appointmentId}`);

	try {
		// Load appointment
		const [appointment] = await db
			.select()
			.from(appointments)
			.where(eq(appointments.id, appointmentId))
			.limit(1);

		if (!appointment) {
			console.warn(`[pg-boss] Handler: appointment ${appointmentId} not found — skipping`);
			return;
		}

		// Skip if cancelled or no_show
		if (appointment.status === 'cancelled' || appointment.status === 'no_show') {
			console.log(
				`[pg-boss] Handler: skipping reminder — appointment ${appointmentId} is ${appointment.status}`
			);
			// Mark notification as cancelled
			if (notificationId) {
				await db
					.update(notifications)
					.set({ status: 'cancelled', failureReason: `appointment_${appointment.status}` })
					.where(eq(notifications.id, notificationId));
			}
			return;
		}

		// Load customer
		const [customer] = await db
			.select()
			.from(customers)
			.where(eq(customers.id, customerId))
			.limit(1);

		if (!customer) {
			console.warn(`[pg-boss] Handler: customer ${customerId} not found — skipping`);
			return;
		}

		// Load staff
		const [staffMember] = await db
			.select()
			.from(staff)
			.where(eq(staff.id, appointment.staffId))
			.limit(1);

		// Load service
		const [service] = await db
			.select()
			.from(services)
			.where(eq(services.id, appointment.serviceId))
			.limit(1);

		const params = {
			serviceName: service?.name ?? 'Termin',
			staffName: staffMember?.name ?? 'Team',
			customerName: customer.name,
			date: formatDate(appointment.startTime),
			time: formatTime(appointment.startTime)
		};

		const { title, body } = getNotificationBody(type, customer.locale, params);

		// Update the existing notification record body
		if (notificationId) {
			await db
				.update(notifications)
				.set({ body: `${title}: ${body}` })
				.where(eq(notifications.id, notificationId));
		}

		// Dispatch push
		if (customer.pushToken) {
			const pushResult = await sendPush(customer.pushToken, title, body, {
				appointmentId
			});

			if (notificationId) {
				await db
					.update(notifications)
					.set({
						status: pushResult.success ? 'sent' : 'failed',
						sentAt: pushResult.success ? new Date() : undefined,
						failureReason: pushResult.success
							? undefined
							: pushResult.staleToken
								? 'stale_push_token'
								: pushResult.error
					})
					.where(eq(notifications.id, notificationId));
			}
		} else {
			// No push token — still try SMS
			if (notificationId) {
				await db
					.update(notifications)
					.set({ status: 'failed', failureReason: 'no_push_token' })
					.where(eq(notifications.id, notificationId));
			}
		}

		// Also send SMS reminder
		const smsBody = body;
		const [smsRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId,
				type,
				channel: 'sms',
				status: 'pending',
				body: smsBody
			})
			.returning();

		const smsResult = await sendSms(customer.phone, smsBody);
		await db
			.update(notifications)
			.set({
				status: smsResult.success ? 'sent' : 'failed',
				sentAt: smsResult.success ? new Date() : undefined,
				failureReason: smsResult.success ? undefined : smsResult.error
			})
			.where(eq(notifications.id, smsRecord.id));
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[pg-boss] Handler error for appointment-${type} (${appointmentId}): ${message}`
		);

		// Mark notification as failed
		if (notificationId) {
			try {
				await db
					.update(notifications)
					.set({ status: 'failed', failureReason: message })
					.where(eq(notifications.id, notificationId));
			} catch {
				// Swallow — can't update notification
			}
		}
	}
}

/**
 * Register pg-boss job handlers for reminder queues.
 * Creates queues and attaches worker functions.
 */
export async function registerHandlers(boss: PgBoss): Promise<void> {
	// Create queues first (required by pg-boss v12 — D093)
	await boss.createQueue(QUEUE_REMINDER_24H);
	await boss.createQueue(QUEUE_REMINDER_1H);

	// Register workers — pg-boss v12 work() callback receives a Job array (D093)
	await boss.work<ReminderJobData>(QUEUE_REMINDER_24H, async (jobs) => {
		for (const job of jobs) {
			await handleReminder('reminder_24h', job.data);
		}
	});

	await boss.work<ReminderJobData>(QUEUE_REMINDER_1H, async (jobs) => {
		for (const job of jobs) {
			await handleReminder('reminder_1h', job.data);
		}
	});

	console.log('[pg-boss] Handlers registered');
}
