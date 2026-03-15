/**
 * POST /api/webhooks/stripe
 *
 * Stripe webhook endpoint. Processes payment status changes with raw-body
 * signature verification (D085) and idempotent event handling.
 *
 * Events handled:
 *   payment_intent.succeeded  → deposit status = captured, fire deposit_confirmation notification
 *   payment_intent.payment_failed → deposit status = failed
 *
 * Returns 200 for all event types (Stripe best practice — non-2xx triggers retries).
 *
 * Idempotency: Before updating, checks if the deposit already has the target status.
 * This prevents duplicate processing on Stripe retries.
 *
 * Signals:
 *   [stripe-webhook] Received event: type=<type> id=<eventId>
 *   [stripe-webhook] Processed payment_intent.succeeded: deposit=<id> pi=<piId>
 *   [stripe-webhook] Processed payment_intent.payment_failed: deposit=<id> pi=<piId>
 *   [stripe-webhook] Skipped (already processed): deposit=<id> status=<status>
 *   [stripe-webhook] No deposit found for pi=<piId>
 *   [stripe-webhook] Unhandled event type: <type>
 *   [stripe-webhook] Signature verification failed: <error>
 *   [stripe-webhook] Processing error: event=<id> — <error>
 *
 * REDACTION: client_secret is never logged.
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { eq } from 'drizzle-orm';
import { getDb } from '@repo/db/client';
import { deposits } from '@repo/db/schema';
import { constructWebhookEvent } from '$lib/server/payments/stripe';
import { notifyDepositConfirmation } from '$lib/server/notifications/index';

export const POST: RequestHandler = async (event) => {
	// D085: Read raw body before any JSON parsing
	const rawBody = await event.request.text();
	const signature = event.request.headers.get('stripe-signature') ?? '';

	// --- Verify webhook signature (dev bypass handled inside constructWebhookEvent) ---
	let stripeEvent: { id: string; type: string; data: { object: Record<string, unknown> } };
	try {
		stripeEvent = await constructWebhookEvent(rawBody, signature) as typeof stripeEvent;
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(`[stripe-webhook] Signature verification failed: ${message}`);
		return json({ error: 'Webhook signature verification failed' }, { status: 400 });
	}

	console.log(`[stripe-webhook] Received event: type=${stripeEvent.type} id=${stripeEvent.id}`);

	const db = getDb();

	// --- Process events ---
	try {
		switch (stripeEvent.type) {
			case 'payment_intent.succeeded': {
				const piId = stripeEvent.data.object.id as string;
				await handlePaymentSucceeded(db, piId, stripeEvent.id);
				break;
			}

			case 'payment_intent.payment_failed': {
				const piId = stripeEvent.data.object.id as string;
				await handlePaymentFailed(db, piId, stripeEvent.id);
				break;
			}

			default:
				console.log(`[stripe-webhook] Unhandled event type: ${stripeEvent.type}`);
		}
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(`[stripe-webhook] Processing error: event=${stripeEvent.id} — ${message}`);
		// Return 200 even on processing errors — Stripe retries on non-2xx
	}

	return json({ received: true });
};

/**
 * Handle payment_intent.succeeded: update deposit to captured, fire notification.
 */
async function handlePaymentSucceeded(
	db: ReturnType<typeof getDb>,
	paymentIntentId: string,
	eventId: string
): Promise<void> {
	const [deposit] = await db
		.select()
		.from(deposits)
		.where(eq(deposits.stripePaymentIntentId, paymentIntentId))
		.limit(1);

	if (!deposit) {
		console.log(`[stripe-webhook] No deposit found for pi=${paymentIntentId}`);
		return;
	}

	// Idempotency: skip if already captured
	if (deposit.status === 'captured') {
		console.log(
			`[stripe-webhook] Skipped (already processed): deposit=${deposit.id} status=captured`
		);
		return;
	}

	await db
		.update(deposits)
		.set({
			status: 'captured',
			capturedAt: new Date(),
			updatedAt: new Date()
		})
		.where(eq(deposits.id, deposit.id));

	console.log(
		`[stripe-webhook] Processed payment_intent.succeeded: deposit=${deposit.id} pi=${paymentIntentId}`
	);

	// Fire deposit confirmation notification (fire-and-forget)
	notifyDepositConfirmation(db, deposit.tenantId, deposit.id).catch((err) => {
		console.error(
			`[stripe-webhook] Notification error for deposit=${deposit.id}: ${err instanceof Error ? err.message : String(err)}`
		);
	});
}

/**
 * Handle payment_intent.payment_failed: update deposit to failed.
 */
async function handlePaymentFailed(
	db: ReturnType<typeof getDb>,
	paymentIntentId: string,
	eventId: string
): Promise<void> {
	const [deposit] = await db
		.select()
		.from(deposits)
		.where(eq(deposits.stripePaymentIntentId, paymentIntentId))
		.limit(1);

	if (!deposit) {
		console.log(`[stripe-webhook] No deposit found for pi=${paymentIntentId}`);
		return;
	}

	// Idempotency: skip if already failed
	if (deposit.status === 'failed') {
		console.log(
			`[stripe-webhook] Skipped (already processed): deposit=${deposit.id} status=failed`
		);
		return;
	}

	await db
		.update(deposits)
		.set({
			status: 'failed',
			updatedAt: new Date()
		})
		.where(eq(deposits.id, deposit.id));

	console.log(
		`[stripe-webhook] Processed payment_intent.payment_failed: deposit=${deposit.id} pi=${paymentIntentId}`
	);
}
