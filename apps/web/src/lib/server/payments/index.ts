/**
 * Payment service layer — deposit lifecycle management.
 *
 * Orchestrates Stripe payment operations with database state transitions.
 * All deposit amounts are in cents (D015). Currency defaults to EUR.
 *
 * Functions:
 *   createDepositIntent — creates Stripe PaymentIntent + deposits row
 *   refundDeposit       — calls Stripe refund + updates status to refunded
 *   forfeitDeposit      — updates status to forfeited (no Stripe call)
 *   canCancelFree       — checks if cancellation is before the cutoff window
 *
 * Signals:
 *   [payments] Deposit created: deposit=<id> pi=<piId> amount=<cents>
 *   [payments] Deposit refunded: deposit=<id>
 *   [payments] Deposit forfeited: deposit=<id>
 *   [payments] Deposit refund failed: deposit=<id> — <error>
 */

import { eq } from 'drizzle-orm';
import type { Database } from '@repo/db/client';
import { deposits } from '@repo/db/schema';
import { createPaymentIntent, refundPaymentIntent } from './stripe.js';

export type DepositResult =
	| { success: true; depositId: string; clientSecret: string; stripePaymentIntentId: string }
	| { success: false; error: string };

export type RefundResult = { success: true } | { success: false; error: string };

export type ForfeitResult = { success: true } | { success: false; error: string };

/**
 * Create a deposit PaymentIntent on Stripe and persist the deposit row.
 *
 * @param db - Drizzle database instance
 * @param tenantId - Tenant UUID
 * @param customerId - Customer UUID
 * @param appointmentId - Appointment UUID
 * @param amount - Amount in cents (minimum 50 for EUR)
 * @param currency - ISO currency code (default 'eur')
 */
export async function createDepositIntent(
	db: Database,
	tenantId: string,
	customerId: string,
	appointmentId: string,
	amount: number,
	currency: string = 'eur'
): Promise<DepositResult> {
	try {
		const pi = await createPaymentIntent(amount, currency, undefined, {
			tenantId,
			customerId,
			appointmentId
		});

		const [deposit] = await db
			.insert(deposits)
			.values({
				tenantId,
				customerId,
				appointmentId,
				stripePaymentIntentId: pi.id,
				amount,
				currency,
				status: 'pending'
			})
			.returning();

		console.log(
			`[payments] Deposit created: deposit=${deposit.id} pi=${pi.id} amount=${amount}`
		);

		return {
			success: true,
			depositId: deposit.id,
			clientSecret: pi.client_secret,
			stripePaymentIntentId: pi.id
		};
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(`[payments] Deposit creation failed: ${message}`);
		return { success: false, error: message };
	}
}

/**
 * Refund a deposit via Stripe and update its status.
 *
 * @param db - Drizzle database instance
 * @param depositId - Deposit UUID
 */
export async function refundDeposit(db: Database, depositId: string): Promise<RefundResult> {
	try {
		const [deposit] = await db
			.select()
			.from(deposits)
			.where(eq(deposits.id, depositId))
			.limit(1);

		if (!deposit) {
			return { success: false, error: 'Deposit not found' };
		}

		if (deposit.status !== 'pending' && deposit.status !== 'captured') {
			return { success: false, error: `Cannot refund deposit with status: ${deposit.status}` };
		}

		await refundPaymentIntent(deposit.stripePaymentIntentId);

		await db
			.update(deposits)
			.set({
				status: 'refunded',
				refundedAt: new Date(),
				updatedAt: new Date()
			})
			.where(eq(deposits.id, depositId));

		console.log(`[payments] Deposit refunded: deposit=${depositId}`);
		return { success: true };
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(`[payments] Deposit refund failed: deposit=${depositId} — ${message}`);
		return { success: false, error: message };
	}
}

/**
 * Forfeit a deposit (late cancellation — no Stripe refund).
 *
 * @param db - Drizzle database instance
 * @param depositId - Deposit UUID
 */
export async function forfeitDeposit(db: Database, depositId: string): Promise<ForfeitResult> {
	try {
		const [deposit] = await db
			.select()
			.from(deposits)
			.where(eq(deposits.id, depositId))
			.limit(1);

		if (!deposit) {
			return { success: false, error: 'Deposit not found' };
		}

		if (deposit.status !== 'pending' && deposit.status !== 'captured') {
			return { success: false, error: `Cannot forfeit deposit with status: ${deposit.status}` };
		}

		await db
			.update(deposits)
			.set({
				status: 'forfeited',
				forfeitedAt: new Date(),
				updatedAt: new Date()
			})
			.where(eq(deposits.id, depositId));

		console.log(`[payments] Deposit forfeited: deposit=${depositId}`);
		return { success: true };
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(`[payments] Deposit forfeit failed: deposit=${depositId} — ${message}`);
		return { success: false, error: message };
	}
}

/**
 * Determine if an appointment can be cancelled for free (before cutoff).
 *
 * @param appointmentStartTime - The appointment's start time
 * @param cutoffHours - Number of hours before start time that free cancellation expires
 * @returns true if the appointment is far enough in the future to cancel for free
 */
export function canCancelFree(appointmentStartTime: Date, cutoffHours: number): boolean {
	const now = new Date();
	const cutoffMs = cutoffHours * 60 * 60 * 1000;
	const timeTillAppointment = appointmentStartTime.getTime() - now.getTime();
	return timeTillAppointment > cutoffMs;
}
