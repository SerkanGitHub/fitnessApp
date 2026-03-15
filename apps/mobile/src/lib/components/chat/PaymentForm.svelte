<!--
  PaymentForm.svelte — Inline Stripe payment form for deposit collection.

  Accepts clientSecret, amount, currency, and depositId from the AI tool result.
  In dev mode (no PUBLIC_STRIPE_PUBLISHABLE_KEY or key starts with pk_test_),
  shows a "Dev Payment" button that auto-completes.
  In production, mounts the Stripe Payment Element and handles confirmPayment.

  Signals:
    [payment-form] Dev bypass: payment auto-completed
    [payment-form] Payment confirmed: depositId=<id>
    [payment-form] Payment failed: <error>
    [payment-form] Stripe Elements mounted
-->
<script lang="ts">
	import { Spinner } from '@repo/ui/components/ui/spinner';
	import { Button } from '@repo/ui/components/ui/button';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CreditCardIcon from '@lucide/svelte/icons/credit-card';
	import AlertCircleIcon from '@lucide/svelte/icons/alert-circle';
	import type { PaymentState } from './types';

	interface Props {
		clientSecret: string;
		amount: number;
		currency: string;
		depositId: string;
		onpaymentcomplete?: (depositId: string) => void;
		onpaymenterror?: (error: string) => void;
	}

	let {
		clientSecret,
		amount,
		currency,
		depositId,
		onpaymentcomplete,
		onpaymenterror
	}: Props = $props();

	let state = $state<PaymentState>('idle');
	let errorMessage = $state<string>('');
	let stripeElementsContainer = $state<HTMLDivElement | null>(null);

	// Stripe references (loaded dynamically)
	let stripe: import('@stripe/stripe-js').Stripe | null = null;
	let elements: import('@stripe/stripe-js').StripeElements | null = null;
	let paymentElement: import('@stripe/stripe-js').StripePaymentElement | null = null;

	/**
	 * Determine if we're in dev mode:
	 * - No publishable key set
	 * - Key starts with pk_test_
	 *
	 * In both cases, we show a dev bypass button instead of real Stripe Elements.
	 */
	const publishableKey: string = import.meta.env.PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';
	const isDevMode = !publishableKey || publishableKey.startsWith('pk_test_');

	/** Format amount from cents to display string. */
	const formattedAmount = $derived(
		new Intl.NumberFormat('de-DE', {
			style: 'currency',
			currency: currency.toUpperCase()
		}).format(amount / 100)
	);

	/**
	 * Dev bypass: immediately resolve payment as success.
	 */
	async function handleDevPayment() {
		state = 'processing';
		// Simulate brief processing delay
		await new Promise((r) => setTimeout(r, 800));
		state = 'success';
		console.log('[payment-form] Dev bypass: payment auto-completed');
		onpaymentcomplete?.(depositId);
	}

	/**
	 * Production: confirm payment via Stripe.
	 */
	async function handleStripePayment() {
		if (!stripe || !elements) return;

		state = 'processing';
		errorMessage = '';

		try {
			const { error } = await stripe.confirmPayment({
				elements,
				confirmParams: {
					return_url: window.location.href
				},
				redirect: 'if_required'
			});

			if (error) {
				state = 'error';
				errorMessage = error.message ?? 'Payment failed';
				console.log(`[payment-form] Payment failed: ${errorMessage}`);
				onpaymenterror?.(errorMessage);
			} else {
				state = 'success';
				console.log(`[payment-form] Payment confirmed: depositId=${depositId}`);
				onpaymentcomplete?.(depositId);
			}
		} catch (err) {
			state = 'error';
			errorMessage = err instanceof Error ? err.message : 'Payment failed';
			console.log(`[payment-form] Payment failed: ${errorMessage}`);
			onpaymenterror?.(errorMessage);
		}
	}

	/**
	 * Mount Stripe Elements when not in dev mode.
	 * Uses $effect to ensure the container DOM element exists.
	 */
	$effect(() => {
		if (isDevMode || !stripeElementsContainer || stripe) return;

		let mounted = true;

		(async () => {
			try {
				const { loadStripe } = await import('@stripe/stripe-js');
				const stripeInstance = await loadStripe(publishableKey);
				if (!stripeInstance || !mounted) return;

				stripe = stripeInstance;
				elements = stripe.elements({
					clientSecret,
					appearance: {
						theme: 'stripe',
						variables: {
							borderRadius: '8px'
						}
					}
				});

				paymentElement = elements.create('payment');
				if (stripeElementsContainer && mounted) {
					paymentElement.mount(stripeElementsContainer);
					console.log('[payment-form] Stripe Elements mounted');
				}
			} catch (err) {
				console.error('[payment-form] Failed to load Stripe:', err);
				state = 'error';
				errorMessage = 'Failed to load payment form';
			}
		})();

		return () => {
			mounted = false;
			paymentElement?.destroy();
		};
	});

	function handleRetry() {
		state = 'idle';
		errorMessage = '';
	}
</script>

<div class="bg-muted/50 border-border mx-3 my-2 rounded-xl border p-4">
	<!-- Header -->
	<div class="mb-3 flex items-center gap-2">
		<CreditCardIcon class="text-primary size-5" />
		<span class="text-sm font-medium">Anzahlung erforderlich</span>
	</div>

	<!-- Amount display -->
	<div class="bg-background mb-3 rounded-lg p-3 text-center">
		<span class="text-2xl font-bold">{formattedAmount}</span>
	</div>

	{#if state === 'success'}
		<!-- Success state -->
		<div class="flex flex-col items-center gap-2 py-2">
			<div class="bg-primary/10 flex size-10 items-center justify-center rounded-full">
				<CheckIcon class="text-primary size-5" />
			</div>
			<span class="text-sm font-medium text-green-600">Zahlung erfolgreich</span>
		</div>
	{:else if state === 'error'}
		<!-- Error state -->
		<div class="flex flex-col items-center gap-2 py-2">
			<div class="flex size-10 items-center justify-center rounded-full bg-red-100">
				<AlertCircleIcon class="size-5 text-red-600" />
			</div>
			<span class="text-sm text-red-600">{errorMessage}</span>
			<Button variant="outline" size="sm" onclick={handleRetry}>
				Erneut versuchen
			</Button>
		</div>
	{:else if state === 'processing'}
		<!-- Processing state -->
		<div class="flex flex-col items-center gap-2 py-4">
			<Spinner class="size-6" />
			<span class="text-muted-foreground text-sm">Zahlung wird verarbeitet...</span>
		</div>
	{:else if isDevMode}
		<!-- Dev bypass -->
		<Button class="w-full" onclick={handleDevPayment}>
			Dev-Zahlung ({formattedAmount})
		</Button>
		<p class="text-muted-foreground mt-2 text-center text-xs">
			Entwicklungsmodus — keine echte Zahlung
		</p>
	{:else}
		<!-- Production Stripe Elements -->
		<div bind:this={stripeElementsContainer} class="mb-3 min-h-[200px]"></div>
		<Button class="w-full" onclick={handleStripePayment}>
			{formattedAmount} bezahlen
		</Button>
	{/if}
</div>
