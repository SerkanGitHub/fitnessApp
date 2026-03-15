/**
 * Stripe SDK wrapper for payment operations.
 *
 * Dev mode bypass (D083): When NODE_ENV !== 'production', logs the payment
 * attempt and returns mock objects without calling Stripe.
 *
 * Production: Uses Stripe SDK with lazy initialization from
 * STRIPE_SECRET_KEY env var.
 *
 * D079: Immediate capture (default Stripe behavior), not manual holds.
 * D015: EUR currency, amounts in cents. Stripe minimum: 50 cents for EUR.
 *
 * Signals:
 *   [payments] DEV BYPASS: createPaymentIntent — amount=<cents> currency=<cur>
 *   [payments] DEV BYPASS: refundPaymentIntent — pi=<id>
 *   [payments] DEV BYPASS: constructWebhookEvent
 *   [payments] Stripe init error: <error>
 *   [payments] PaymentIntent created: pi=<id> amount=<cents>
 *   [payments] Refund created: re=<id> for pi=<piId>
 *
 * REDACTION: client_secret is never logged. Card details never touch server.
 */

import { env } from '$env/dynamic/private';
import type Stripe from 'stripe';

let stripeInstance: Stripe | null = null;

function isProduction(): boolean {
	return env.NODE_ENV === 'production';
}

/**
 * Lazily initialize the Stripe SDK from STRIPE_SECRET_KEY env var.
 * Returns the Stripe instance, or null if the key is missing.
 */
async function initStripe(): Promise<Stripe | null> {
	if (stripeInstance) return stripeInstance;

	const secretKey = env.STRIPE_SECRET_KEY;
	if (!secretKey) {
		console.error('[payments] STRIPE_SECRET_KEY not configured');
		return null;
	}

	try {
		const { default: StripeSDK } = await import('stripe');
		stripeInstance = new StripeSDK(secretKey);
		return stripeInstance;
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(`[payments] Stripe init error: ${message}`);
		return null;
	}
}

let devCounter = 0;

/**
 * Create a Stripe PaymentIntent.
 *
 * In dev mode: returns a mock PaymentIntent-like object.
 * In production: calls Stripe API.
 */
export async function createPaymentIntent(
	amount: number,
	currency: string,
	customerId?: string,
	metadata?: Record<string, string>
): Promise<{
	id: string;
	client_secret: string;
	status: string;
	amount: number;
	currency: string;
}> {
	// Dev bypass (D083)
	if (!isProduction()) {
		devCounter++;
		const mockId = `pi_dev_${Date.now()}_${devCounter}`;
		console.log(
			`[payments] DEV BYPASS: createPaymentIntent — amount=${amount} currency=${currency}`
		);
		return {
			id: mockId,
			client_secret: `${mockId}_secret_dev`,
			status: 'succeeded',
			amount,
			currency
		};
	}

	const stripe = await initStripe();
	if (!stripe) {
		throw new Error('Stripe not initialized — STRIPE_SECRET_KEY missing');
	}

	const params: Stripe.PaymentIntentCreateParams = {
		amount,
		currency,
		...(customerId ? { customer: customerId } : {}),
		...(metadata ? { metadata } : {})
	};

	const pi = await stripe.paymentIntents.create(params);
	console.log(`[payments] PaymentIntent created: pi=${pi.id} amount=${amount}`);

	return {
		id: pi.id,
		client_secret: pi.client_secret ?? '',
		status: pi.status,
		amount: pi.amount,
		currency: pi.currency
	};
}

/**
 * Refund a PaymentIntent (full refund).
 *
 * In dev mode: returns a mock refund object.
 * In production: calls Stripe API.
 */
export async function refundPaymentIntent(paymentIntentId: string): Promise<{
	id: string;
	status: string;
	payment_intent: string;
}> {
	// Dev bypass (D083)
	if (!isProduction()) {
		devCounter++;
		const mockId = `re_dev_${Date.now()}_${devCounter}`;
		console.log(`[payments] DEV BYPASS: refundPaymentIntent — pi=${paymentIntentId}`);
		return {
			id: mockId,
			status: 'succeeded',
			payment_intent: paymentIntentId
		};
	}

	const stripe = await initStripe();
	if (!stripe) {
		throw new Error('Stripe not initialized — STRIPE_SECRET_KEY missing');
	}

	const refund = await stripe.refunds.create({ payment_intent: paymentIntentId });
	console.log(`[payments] Refund created: re=${refund.id} for pi=${paymentIntentId}`);

	return {
		id: refund.id,
		status: refund.status ?? 'unknown',
		payment_intent:
			typeof refund.payment_intent === 'string'
				? refund.payment_intent
				: (refund.payment_intent?.id ?? paymentIntentId)
	};
}

/**
 * Construct and verify a Stripe webhook event from the raw body + signature.
 *
 * In dev mode: returns a mock event parsed from the raw body.
 * In production: uses Stripe's signature verification.
 */
export async function constructWebhookEvent(
	rawBody: string,
	signature: string
): Promise<Stripe.Event> {
	// Dev bypass (D083)
	if (!isProduction()) {
		console.log('[payments] DEV BYPASS: constructWebhookEvent');
		const parsed = JSON.parse(rawBody);
		return parsed as Stripe.Event;
	}

	const stripe = await initStripe();
	if (!stripe) {
		throw new Error('Stripe not initialized — STRIPE_SECRET_KEY missing');
	}

	const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
	if (!webhookSecret) {
		throw new Error('STRIPE_WEBHOOK_SECRET not configured');
	}

	return stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
}
