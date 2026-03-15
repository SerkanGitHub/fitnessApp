/**
 * Notification orchestration layer.
 *
 * All functions are fire-and-forget safe — they catch all errors internally
 * and never throw to the caller. Failed operations are logged and recorded
 * in the notifications table with status='failed' and failureReason.
 *
 * Functions:
 *   notifyBookingConfirmation() — push + SMS to customer
 *   notifyStaffNewBooking()     — in_app notification for staff (R026)
 *   notifyReschedule()          — push + SMS reschedule confirmation to customer
 *   notifyCancellation()        — push + SMS cancellation notification to customer
 *   scheduleReminders()         — 24h + 1h reminders via pg-boss sendAfter
 *   cancelReminders()           — cancel pending pg-boss reminder jobs
 *
 * Signals:
 *   [notifications] Created booking confirmation (push+SMS) for appointment <id>
 *   [notifications] Created staff notification for appointment <id>
 *   [notifications] Created reschedule notification (push+SMS) for appointment <id>
 *   [notifications] Created cancellation notification (push+SMS) for appointment <id>
 *   [notifications] Scheduled reminder <type> for appointment <id> at <time>
 *   [notifications] Skipped reminder <type> for appointment <id> — time is in the past
 *   [notifications] Cancelled <n> reminders for appointment <id>
 */

import { eq, and } from 'drizzle-orm';
import type { Database } from '@repo/db';
import { notifications, deposits, appointments, customers, services, staff } from '@repo/db';
import { sendPush } from './push';
import { sendSms } from './sms';
import { getNotificationBody, type NotificationParams } from './templates';
import { getBoss } from '../jobs/boss';

// Queue names matching handler registration
const QUEUE_REMINDER_24H = 'appointment-reminder-24h';
const QUEUE_REMINDER_1H = 'appointment-reminder-1h';

type Appointment = {
	id: string;
	startTime: Date;
	customerName: string;
	customerPhone: string | null;
};

type Customer = {
	id: string;
	phone: string;
	name: string;
	locale: string | null;
	pushToken: string | null;
};

type StaffMember = {
	id: string;
	name: string;
};

type Service = {
	name: string;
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

function buildParams(
	appointment: Appointment,
	staffMember: StaffMember,
	service: Service,
	customerName?: string
): NotificationParams {
	return {
		serviceName: service.name,
		staffName: staffMember.name,
		customerName: customerName ?? appointment.customerName,
		date: formatDate(appointment.startTime),
		time: formatTime(appointment.startTime)
	};
}

/**
 * Send booking confirmation to a customer (push + SMS).
 * Creates notification records and dispatches both channels fire-and-forget.
 */
export async function notifyBookingConfirmation(
	db: Database,
	tenantId: string,
	appointment: Appointment,
	customer: Customer,
	staffMember: StaffMember,
	service: Service
): Promise<void> {
	try {
		const params = buildParams(appointment, staffMember, service, customer.name);
		const { title, body } = getNotificationBody(
			'booking_confirmation',
			customer.locale,
			params
		);

		// Create push notification record
		const [pushRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId: appointment.id,
				type: 'booking_confirmation',
				channel: 'push',
				status: 'pending',
				body: `${title}: ${body}`
			})
			.returning();

		// Create SMS notification record
		const [smsRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId: appointment.id,
				type: 'booking_confirmation',
				channel: 'sms',
				status: 'pending',
				body
			})
			.returning();

		console.log(
			`[notifications] Created booking confirmation (push+SMS) for appointment ${appointment.id}`
		);

		// Dispatch push (fire-and-forget)
		if (customer.pushToken) {
			sendPush(customer.pushToken, title, body, { appointmentId: appointment.id })
				.then(async (result) => {
					await db
						.update(notifications)
						.set({
							status: result.success ? 'sent' : 'failed',
							sentAt: result.success ? new Date() : undefined,
							failureReason: result.success
								? undefined
								: result.staleToken
									? 'stale_push_token'
									: result.error
						})
						.where(eq(notifications.id, pushRecord.id));
				})
				.catch(async (err) => {
					console.error(`[notifications] Push dispatch error: ${err.message}`);
					await db
						.update(notifications)
						.set({ status: 'failed', failureReason: err.message })
						.where(eq(notifications.id, pushRecord.id));
				});
		} else {
			// No push token — mark as failed
			await db
				.update(notifications)
				.set({ status: 'failed', failureReason: 'no_push_token' })
				.where(eq(notifications.id, pushRecord.id));
		}

		// Dispatch SMS (fire-and-forget)
		sendSms(customer.phone, body)
			.then(async (result) => {
				await db
					.update(notifications)
					.set({
						status: result.success ? 'sent' : 'failed',
						sentAt: result.success ? new Date() : undefined,
						failureReason: result.success ? undefined : result.error
					})
					.where(eq(notifications.id, smsRecord.id));
			})
			.catch(async (err) => {
				console.error(`[notifications] SMS dispatch error: ${err.message}`);
				await db
					.update(notifications)
					.set({ status: 'failed', failureReason: err.message })
					.where(eq(notifications.id, smsRecord.id));
			});
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[notifications] Error creating booking confirmation for appointment ${appointment.id}: ${message}`
		);
	}
}

/**
 * Create an in_app notification record for staff about a new booking (R026).
 */
export async function notifyStaffNewBooking(
	db: Database,
	tenantId: string,
	appointment: Appointment,
	staffMember: StaffMember,
	service: Service,
	customer: Customer
): Promise<void> {
	try {
		const params = buildParams(appointment, staffMember, service, customer.name);
		const { title, body } = getNotificationBody(
			'new_booking_staff',
			'de', // Staff notifications always in base locale
			params
		);

		await db.insert(notifications).values({
			tenantId,
			staffId: staffMember.id,
			appointmentId: appointment.id,
			type: 'new_booking_staff',
			channel: 'in_app',
			status: 'sent',
			body: `${title}: ${body}`,
			sentAt: new Date()
		});

		console.log(
			`[notifications] Created staff notification for appointment ${appointment.id}`
		);
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[notifications] Error creating staff notification for appointment ${appointment.id}: ${message}`
		);
	}
}

/**
 * Schedule 24h and 1h reminders for an appointment via pg-boss.
 * Skips reminders where the scheduled time is already past.
 * Uses singleton keys for deduplication: appt-{id}-24h / appt-{id}-1h.
 */
export async function scheduleReminders(
	db: Database,
	tenantId: string,
	appointment: Appointment,
	customer: Customer
): Promise<void> {
	try {
		const boss = getBoss();
		const now = new Date();

		const reminders: Array<{
			type: 'reminder_24h' | 'reminder_1h';
			queue: string;
			hoursBeforeMs: number;
		}> = [
			{
				type: 'reminder_24h',
				queue: QUEUE_REMINDER_24H,
				hoursBeforeMs: 24 * 60 * 60 * 1000
			},
			{
				type: 'reminder_1h',
				queue: QUEUE_REMINDER_1H,
				hoursBeforeMs: 1 * 60 * 60 * 1000
			}
		];

		for (const reminder of reminders) {
			const scheduledAt = new Date(
				appointment.startTime.getTime() - reminder.hoursBeforeMs
			);

			// Skip if time is in the past
			if (scheduledAt <= now) {
				console.log(
					`[notifications] Skipped reminder ${reminder.type} for appointment ${appointment.id} — time is in the past`
				);
				continue;
			}

			const singletonKey = `appt-${appointment.id}-${reminder.type === 'reminder_24h' ? '24h' : '1h'}`;

			// Create notification record first
			const [notifRecord] = await db
				.insert(notifications)
				.values({
					tenantId,
					customerId: customer.id,
					appointmentId: appointment.id,
					type: reminder.type,
					channel: 'push',
					status: 'pending',
					body: '', // Will be generated by handler at execution time
					scheduledAt
				})
				.returning();

			// Schedule pg-boss job with sendAfter
			const jobId = await boss.send(
				reminder.queue,
				{
					appointmentId: appointment.id,
					tenantId,
					customerId: customer.id,
					notificationId: notifRecord.id,
					reminderType: reminder.type
				},
				{
					singletonKey,
					sendAfter: scheduledAt
				} as any // pg-boss types don't expose sendAfter in all overloads
			);

			if (jobId) {
				// Update notification record with pg-boss job ID
				await db
					.update(notifications)
					.set({ pgBossJobId: jobId })
					.where(eq(notifications.id, notifRecord.id));

				console.log(
					`[notifications] Scheduled reminder ${reminder.type} for appointment ${appointment.id} at ${scheduledAt.toISOString()}`
				);
			} else {
				// Job was deduplicated (singleton key already exists)
				console.log(
					`[notifications] Reminder ${reminder.type} for appointment ${appointment.id} already scheduled (deduplicated)`
				);
				// Clean up the orphaned notification record
				await db
					.update(notifications)
					.set({ status: 'cancelled', failureReason: 'deduplicated' })
					.where(eq(notifications.id, notifRecord.id));
			}
		}
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[notifications] Error scheduling reminders for appointment ${appointment.id}: ${message}`
		);
	}
}

/**
 * Cancel pending reminders for an appointment.
 * Queries notification records with status='pending' and a pgBossJobId,
 * cancels each pg-boss job, and updates notification status to 'cancelled'.
 */
export async function cancelReminders(
	db: Database,
	tenantId: string,
	appointmentId: string
): Promise<void> {
	try {
		const boss = getBoss();

		// Find pending reminders with pg-boss job IDs
		const pendingReminders = await db
			.select()
			.from(notifications)
			.where(
				and(
					eq(notifications.tenantId, tenantId),
					eq(notifications.appointmentId, appointmentId),
					eq(notifications.status, 'pending')
				)
			);

		const remindersWithJobs = pendingReminders.filter((r) => r.pgBossJobId);

		for (const reminder of remindersWithJobs) {
			try {
				// Determine the queue from the reminder type
				const queue =
					reminder.type === 'reminder_24h'
						? QUEUE_REMINDER_24H
						: reminder.type === 'reminder_1h'
							? QUEUE_REMINDER_1H
							: null;

				if (queue && reminder.pgBossJobId) {
					await boss.cancel(queue, reminder.pgBossJobId);
				}
			} catch (cancelErr) {
				// Job may already be completed/expired — log but don't fail
				const msg = cancelErr instanceof Error ? cancelErr.message : String(cancelErr);
				console.warn(
					`[notifications] Could not cancel pg-boss job ${reminder.pgBossJobId}: ${msg}`
				);
			}

			await db
				.update(notifications)
				.set({ status: 'cancelled' })
				.where(eq(notifications.id, reminder.id));
		}

		// Also cancel any pending reminders without job IDs
		const noJobReminders = pendingReminders.filter((r) => !r.pgBossJobId);
		for (const reminder of noJobReminders) {
			await db
				.update(notifications)
				.set({ status: 'cancelled' })
				.where(eq(notifications.id, reminder.id));
		}

		const total = remindersWithJobs.length + noJobReminders.length;
		if (total > 0) {
			console.log(
				`[notifications] Cancelled ${total} reminders for appointment ${appointmentId}`
			);
		}
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[notifications] Error cancelling reminders for appointment ${appointmentId}: ${message}`
		);
	}
}

/**
 * Send a reschedule confirmation to a customer (push + SMS).
 * Creates notification records and dispatches both channels fire-and-forget.
 */
export async function notifyReschedule(
	db: Database,
	tenantId: string,
	appointment: Appointment,
	customer: Customer,
	staffMember: StaffMember,
	service: Service
): Promise<void> {
	try {
		const params = buildParams(appointment, staffMember, service, customer.name);
		const { title, body } = getNotificationBody('reschedule', customer.locale, params);

		// Create push notification record
		const [pushRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId: appointment.id,
				type: 'reschedule',
				channel: 'push',
				status: 'pending',
				body: `${title}: ${body}`
			})
			.returning();

		// Create SMS notification record
		const [smsRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId: appointment.id,
				type: 'reschedule',
				channel: 'sms',
				status: 'pending',
				body
			})
			.returning();

		console.log(
			`[notifications] Created reschedule notification (push+SMS) for appointment ${appointment.id}`
		);

		// Dispatch push (fire-and-forget)
		if (customer.pushToken) {
			sendPush(customer.pushToken, title, body, { appointmentId: appointment.id })
				.then(async (result) => {
					await db
						.update(notifications)
						.set({
							status: result.success ? 'sent' : 'failed',
							sentAt: result.success ? new Date() : undefined,
							failureReason: result.success
								? undefined
								: result.staleToken
									? 'stale_push_token'
									: result.error
						})
						.where(eq(notifications.id, pushRecord.id));
				})
				.catch(async (err) => {
					console.error(`[notifications] Push dispatch error: ${err.message}`);
					await db
						.update(notifications)
						.set({ status: 'failed', failureReason: err.message })
						.where(eq(notifications.id, pushRecord.id));
				});
		} else {
			await db
				.update(notifications)
				.set({ status: 'failed', failureReason: 'no_push_token' })
				.where(eq(notifications.id, pushRecord.id));
		}

		// Dispatch SMS (fire-and-forget)
		sendSms(customer.phone, body)
			.then(async (result) => {
				await db
					.update(notifications)
					.set({
						status: result.success ? 'sent' : 'failed',
						sentAt: result.success ? new Date() : undefined,
						failureReason: result.success ? undefined : result.error
					})
					.where(eq(notifications.id, smsRecord.id));
			})
			.catch(async (err) => {
				console.error(`[notifications] SMS dispatch error: ${err.message}`);
				await db
					.update(notifications)
					.set({ status: 'failed', failureReason: err.message })
					.where(eq(notifications.id, smsRecord.id));
			});
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[notifications] Error creating reschedule notification for appointment ${appointment.id}: ${message}`
		);
	}
}

/**
 * Send a cancellation notification to a customer (push + SMS).
 * Creates notification records and dispatches both channels fire-and-forget.
 */
export async function notifyCancellation(
	db: Database,
	tenantId: string,
	appointment: Appointment,
	customer: Customer,
	staffMember: StaffMember,
	service: Service
): Promise<void> {
	try {
		const params = buildParams(appointment, staffMember, service, customer.name);
		const { title, body } = getNotificationBody('cancellation', customer.locale, params);

		// Create push notification record
		const [pushRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId: appointment.id,
				type: 'cancellation',
				channel: 'push',
				status: 'pending',
				body: `${title}: ${body}`
			})
			.returning();

		// Create SMS notification record
		const [smsRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId: appointment.id,
				type: 'cancellation',
				channel: 'sms',
				status: 'pending',
				body
			})
			.returning();

		console.log(
			`[notifications] Created cancellation notification (push+SMS) for appointment ${appointment.id}`
		);

		// Dispatch push (fire-and-forget)
		if (customer.pushToken) {
			sendPush(customer.pushToken, title, body, { appointmentId: appointment.id })
				.then(async (result) => {
					await db
						.update(notifications)
						.set({
							status: result.success ? 'sent' : 'failed',
							sentAt: result.success ? new Date() : undefined,
							failureReason: result.success
								? undefined
								: result.staleToken
									? 'stale_push_token'
									: result.error
						})
						.where(eq(notifications.id, pushRecord.id));
				})
				.catch(async (err) => {
					console.error(`[notifications] Push dispatch error: ${err.message}`);
					await db
						.update(notifications)
						.set({ status: 'failed', failureReason: err.message })
						.where(eq(notifications.id, pushRecord.id));
				});
		} else {
			await db
				.update(notifications)
				.set({ status: 'failed', failureReason: 'no_push_token' })
				.where(eq(notifications.id, pushRecord.id));
		}

		// Dispatch SMS (fire-and-forget)
		sendSms(customer.phone, body)
			.then(async (result) => {
				await db
					.update(notifications)
					.set({
						status: result.success ? 'sent' : 'failed',
						sentAt: result.success ? new Date() : undefined,
						failureReason: result.success ? undefined : result.error
					})
					.where(eq(notifications.id, smsRecord.id));
			})
			.catch(async (err) => {
				console.error(`[notifications] SMS dispatch error: ${err.message}`);
				await db
					.update(notifications)
					.set({ status: 'failed', failureReason: err.message })
					.where(eq(notifications.id, smsRecord.id));
			});
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[notifications] Error creating cancellation notification for appointment ${appointment.id}: ${message}`
		);
	}
}

// ---------------------------------------------------------------------------
// Deposit Notification Helpers
// ---------------------------------------------------------------------------

/**
 * Format deposit amount in cents to a human-readable EUR string.
 * e.g. 500 → "5,00 EUR"
 */
function formatAmount(cents: number, currency: string = 'eur'): string {
	const euros = (cents / 100).toFixed(2).replace('.', ',');
	return `${euros} ${currency.toUpperCase()}`;
}

/**
 * Look up the full context for a deposit: deposit row, appointment, customer, service, staff.
 * Returns null if any required entity is missing.
 */
async function resolveDepositContext(db: Database, depositId: string) {
	const [deposit] = await db
		.select()
		.from(deposits)
		.where(eq(deposits.id, depositId))
		.limit(1);

	if (!deposit) return null;

	const [appointment] = await db
		.select()
		.from(appointments)
		.where(eq(appointments.id, deposit.appointmentId))
		.limit(1);

	if (!appointment) return null;

	const [customer] = await db
		.select()
		.from(customers)
		.where(eq(customers.id, deposit.customerId))
		.limit(1);

	if (!customer) return null;

	const [service] = await db
		.select()
		.from(services)
		.where(eq(services.id, appointment.serviceId))
		.limit(1);

	const [staffMember] = await db
		.select()
		.from(staff)
		.where(eq(staff.id, appointment.staffId))
		.limit(1);

	return {
		deposit,
		appointment,
		customer,
		service: service ?? { name: 'Unknown' },
		staffMember: staffMember ?? { id: '', name: 'Unknown' }
	};
}

/**
 * Send a deposit confirmation notification to the customer (push + SMS).
 * Fire-and-forget — never throws.
 *
 * Signal: [notifications] Created deposit confirmation for deposit <id>
 */
export async function notifyDepositConfirmation(
	db: Database,
	tenantId: string,
	depositId: string
): Promise<void> {
	try {
		const ctx = await resolveDepositContext(db, depositId);
		if (!ctx) {
			console.error(`[notifications] Cannot resolve deposit context for deposit ${depositId}`);
			return;
		}

		const { deposit, appointment, customer, service, staffMember } = ctx;
		const amount = formatAmount(deposit.amount, deposit.currency);

		const params: NotificationParams = {
			serviceName: service.name,
			staffName: staffMember.name,
			customerName: customer.name,
			date: formatDate(appointment.startTime),
			time: formatTime(appointment.startTime),
			amount
		};

		const { title, body } = getNotificationBody(
			'deposit_confirmation',
			customer.locale,
			params
		);

		// Create push notification record
		const [pushRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId: appointment.id,
				type: 'deposit_confirmation',
				channel: 'push',
				status: 'pending',
				body: `${title}: ${body}`
			})
			.returning();

		// Create SMS notification record
		const [smsRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId: appointment.id,
				type: 'deposit_confirmation',
				channel: 'sms',
				status: 'pending',
				body
			})
			.returning();

		console.log(`[notifications] Created deposit confirmation for deposit ${depositId}`);

		// Dispatch push (fire-and-forget)
		if (customer.pushToken) {
			sendPush(customer.pushToken, title, body, { appointmentId: appointment.id })
				.then(async (result) => {
					await db
						.update(notifications)
						.set({
							status: result.success ? 'sent' : 'failed',
							sentAt: result.success ? new Date() : undefined,
							failureReason: result.success
								? undefined
								: result.staleToken
									? 'stale_push_token'
									: result.error
						})
						.where(eq(notifications.id, pushRecord.id));
				})
				.catch(async (err) => {
					console.error(`[notifications] Push dispatch error: ${err.message}`);
					await db
						.update(notifications)
						.set({ status: 'failed', failureReason: err.message })
						.where(eq(notifications.id, pushRecord.id));
				});
		} else {
			await db
				.update(notifications)
				.set({ status: 'failed', failureReason: 'no_push_token' })
				.where(eq(notifications.id, pushRecord.id));
		}

		// Dispatch SMS (fire-and-forget)
		sendSms(customer.phone, body)
			.then(async (result) => {
				await db
					.update(notifications)
					.set({
						status: result.success ? 'sent' : 'failed',
						sentAt: result.success ? new Date() : undefined,
						failureReason: result.success ? undefined : result.error
					})
					.where(eq(notifications.id, smsRecord.id));
			})
			.catch(async (err) => {
				console.error(`[notifications] SMS dispatch error: ${err.message}`);
				await db
					.update(notifications)
					.set({ status: 'failed', failureReason: err.message })
					.where(eq(notifications.id, smsRecord.id));
			});
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[notifications] Error creating deposit confirmation for deposit ${depositId}: ${message}`
		);
	}
}

/**
 * Send a deposit refunded notification to the customer (push + SMS).
 * Fire-and-forget — never throws.
 *
 * Signal: [notifications] Created deposit refunded notification for deposit <id>
 */
export async function notifyDepositRefunded(
	db: Database,
	tenantId: string,
	depositId: string
): Promise<void> {
	try {
		const ctx = await resolveDepositContext(db, depositId);
		if (!ctx) {
			console.error(`[notifications] Cannot resolve deposit context for deposit ${depositId}`);
			return;
		}

		const { deposit, appointment, customer, service, staffMember } = ctx;
		const amount = formatAmount(deposit.amount, deposit.currency);

		const params: NotificationParams = {
			serviceName: service.name,
			staffName: staffMember.name,
			customerName: customer.name,
			date: formatDate(appointment.startTime),
			time: formatTime(appointment.startTime),
			amount
		};

		const { title, body } = getNotificationBody(
			'deposit_refunded',
			customer.locale,
			params
		);

		// Create push notification record
		const [pushRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId: appointment.id,
				type: 'deposit_refunded',
				channel: 'push',
				status: 'pending',
				body: `${title}: ${body}`
			})
			.returning();

		// Create SMS notification record
		const [smsRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId: appointment.id,
				type: 'deposit_refunded',
				channel: 'sms',
				status: 'pending',
				body
			})
			.returning();

		console.log(`[notifications] Created deposit refunded notification for deposit ${depositId}`);

		// Dispatch push (fire-and-forget)
		if (customer.pushToken) {
			sendPush(customer.pushToken, title, body, { appointmentId: appointment.id })
				.then(async (result) => {
					await db
						.update(notifications)
						.set({
							status: result.success ? 'sent' : 'failed',
							sentAt: result.success ? new Date() : undefined,
							failureReason: result.success
								? undefined
								: result.staleToken
									? 'stale_push_token'
									: result.error
						})
						.where(eq(notifications.id, pushRecord.id));
				})
				.catch(async (err) => {
					console.error(`[notifications] Push dispatch error: ${err.message}`);
					await db
						.update(notifications)
						.set({ status: 'failed', failureReason: err.message })
						.where(eq(notifications.id, pushRecord.id));
				});
		} else {
			await db
				.update(notifications)
				.set({ status: 'failed', failureReason: 'no_push_token' })
				.where(eq(notifications.id, pushRecord.id));
		}

		// Dispatch SMS (fire-and-forget)
		sendSms(customer.phone, body)
			.then(async (result) => {
				await db
					.update(notifications)
					.set({
						status: result.success ? 'sent' : 'failed',
						sentAt: result.success ? new Date() : undefined,
						failureReason: result.success ? undefined : result.error
					})
					.where(eq(notifications.id, smsRecord.id));
			})
			.catch(async (err) => {
				console.error(`[notifications] SMS dispatch error: ${err.message}`);
				await db
					.update(notifications)
					.set({ status: 'failed', failureReason: err.message })
					.where(eq(notifications.id, smsRecord.id));
			});
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[notifications] Error creating deposit refunded notification for deposit ${depositId}: ${message}`
		);
	}
}

/**
 * Send a deposit forfeited notification to the customer (push + SMS).
 * Fire-and-forget — never throws.
 *
 * Signal: [notifications] Created deposit forfeited notification for deposit <id>
 */
export async function notifyDepositForfeited(
	db: Database,
	tenantId: string,
	depositId: string
): Promise<void> {
	try {
		const ctx = await resolveDepositContext(db, depositId);
		if (!ctx) {
			console.error(`[notifications] Cannot resolve deposit context for deposit ${depositId}`);
			return;
		}

		const { deposit, appointment, customer, service, staffMember } = ctx;
		const amount = formatAmount(deposit.amount, deposit.currency);

		const params: NotificationParams = {
			serviceName: service.name,
			staffName: staffMember.name,
			customerName: customer.name,
			date: formatDate(appointment.startTime),
			time: formatTime(appointment.startTime),
			amount
		};

		const { title, body } = getNotificationBody(
			'deposit_forfeited',
			customer.locale,
			params
		);

		// Create push notification record
		const [pushRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId: appointment.id,
				type: 'deposit_forfeited',
				channel: 'push',
				status: 'pending',
				body: `${title}: ${body}`
			})
			.returning();

		// Create SMS notification record
		const [smsRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				appointmentId: appointment.id,
				type: 'deposit_forfeited',
				channel: 'sms',
				status: 'pending',
				body
			})
			.returning();

		console.log(`[notifications] Created deposit forfeited notification for deposit ${depositId}`);

		// Dispatch push (fire-and-forget)
		if (customer.pushToken) {
			sendPush(customer.pushToken, title, body, { appointmentId: appointment.id })
				.then(async (result) => {
					await db
						.update(notifications)
						.set({
							status: result.success ? 'sent' : 'failed',
							sentAt: result.success ? new Date() : undefined,
							failureReason: result.success
								? undefined
								: result.staleToken
									? 'stale_push_token'
									: result.error
						})
						.where(eq(notifications.id, pushRecord.id));
				})
				.catch(async (err) => {
					console.error(`[notifications] Push dispatch error: ${err.message}`);
					await db
						.update(notifications)
						.set({ status: 'failed', failureReason: err.message })
						.where(eq(notifications.id, pushRecord.id));
				});
		} else {
			await db
				.update(notifications)
				.set({ status: 'failed', failureReason: 'no_push_token' })
				.where(eq(notifications.id, pushRecord.id));
		}

		// Dispatch SMS (fire-and-forget)
		sendSms(customer.phone, body)
			.then(async (result) => {
				await db
					.update(notifications)
					.set({
						status: result.success ? 'sent' : 'failed',
						sentAt: result.success ? new Date() : undefined,
						failureReason: result.success ? undefined : result.error
					})
					.where(eq(notifications.id, smsRecord.id));
			})
			.catch(async (err) => {
				console.error(`[notifications] SMS dispatch error: ${err.message}`);
				await db
					.update(notifications)
					.set({ status: 'failed', failureReason: err.message })
					.where(eq(notifications.id, smsRecord.id));
			});
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[notifications] Error creating deposit forfeited notification for deposit ${depositId}: ${message}`
		);
	}
}

// ---------------------------------------------------------------------------
// No-Show Warning Notification
// ---------------------------------------------------------------------------

/**
 * Send a no-show warning to a customer (push + SMS).
 * Warns the customer that they now require deposits for future bookings.
 * Fire-and-forget — never throws.
 *
 * Signal: [notifications] Created no-show warning for customer <id>
 */
export async function notifyNoShowWarning(
	db: Database,
	tenantId: string,
	customerId: string
): Promise<void> {
	try {
		// Load customer
		const [customer] = await db
			.select()
			.from(customers)
			.where(and(eq(customers.id, customerId), eq(customers.tenantId, tenantId)))
			.limit(1);

		if (!customer) {
			console.error(
				`[notifications] Cannot send no-show warning: customer ${customerId} not found`
			);
			return;
		}

		// No-show warning doesn't need appointment/service/staff context
		const params = {
			serviceName: '',
			staffName: '',
			customerName: customer.name,
			date: '',
			time: ''
		};

		const { title, body } = getNotificationBody('no_show_warning', customer.locale, params);

		// Create push notification record
		const [pushRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				type: 'no_show_warning',
				channel: 'push',
				status: 'pending',
				body: `${title}: ${body}`
			})
			.returning();

		// Create SMS notification record
		const [smsRecord] = await db
			.insert(notifications)
			.values({
				tenantId,
				customerId: customer.id,
				type: 'no_show_warning',
				channel: 'sms',
				status: 'pending',
				body
			})
			.returning();

		console.log(`[notifications] Created no-show warning for customer ${customerId}`);

		// Dispatch push (fire-and-forget)
		if (customer.pushToken) {
			sendPush(customer.pushToken, title, body, {})
				.then(async (result) => {
					await db
						.update(notifications)
						.set({
							status: result.success ? 'sent' : 'failed',
							sentAt: result.success ? new Date() : undefined,
							failureReason: result.success
								? undefined
								: result.staleToken
									? 'stale_push_token'
									: result.error
						})
						.where(eq(notifications.id, pushRecord.id));
				})
				.catch(async (err) => {
					console.error(`[notifications] Push dispatch error: ${err.message}`);
					await db
						.update(notifications)
						.set({ status: 'failed', failureReason: err.message })
						.where(eq(notifications.id, pushRecord.id));
				});
		} else {
			await db
				.update(notifications)
				.set({ status: 'failed', failureReason: 'no_push_token' })
				.where(eq(notifications.id, pushRecord.id));
		}

		// Dispatch SMS (fire-and-forget)
		sendSms(customer.phone, body)
			.then(async (result) => {
				await db
					.update(notifications)
					.set({
						status: result.success ? 'sent' : 'failed',
						sentAt: result.success ? new Date() : undefined,
						failureReason: result.success ? undefined : result.error
					})
					.where(eq(notifications.id, smsRecord.id));
			})
			.catch(async (err) => {
				console.error(`[notifications] SMS dispatch error: ${err.message}`);
				await db
					.update(notifications)
					.set({ status: 'failed', failureReason: err.message })
					.where(eq(notifications.id, smsRecord.id));
			});
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[notifications] Error creating no-show warning for customer ${customerId}: ${message}`
		);
	}
}
