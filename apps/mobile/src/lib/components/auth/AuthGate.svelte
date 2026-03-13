<script lang="ts">
	import PhoneInput from './PhoneInput.svelte';
	import OtpVerify from './OtpVerify.svelte';
	import { mobileFetch } from '$lib/api';
	import { saveDeviceToken, saveCustomerProfile } from '$lib/auth';
	import type { CustomerProfile, CustomerPreferences } from '$lib/auth';
	import { getTenantContext } from '$lib/tenant-context';
	import { m } from '$lib/paraglide/messages';

	interface Props {
		onAuthenticated: (customer: CustomerProfile, deviceToken: string, preferences: CustomerPreferences | null) => void;
	}

	let { onAuthenticated }: Props = $props();

	const tenant = getTenantContext();

	/** Auth flow step */
	let step = $state<'phone' | 'otp'>('phone');

	/** Phone entered in step 1 */
	let phone = $state('');

	/** Loading state for API calls */
	let loading = $state(false);

	/** Error message to display */
	let error = $state<string | null>(null);

	/** Resend cooldown in seconds (0 = can resend) */
	let resendCooldown = $state(0);

	/** Interval handle for cooldown timer */
	let cooldownInterval: ReturnType<typeof setInterval> | null = null;

	function startCooldown(seconds: number) {
		clearCooldown();
		resendCooldown = seconds;
		cooldownInterval = setInterval(() => {
			resendCooldown -= 1;
			if (resendCooldown <= 0) {
				clearCooldown();
			}
		}, 1000);
	}

	function clearCooldown() {
		if (cooldownInterval) {
			clearInterval(cooldownInterval);
			cooldownInterval = null;
		}
		resendCooldown = 0;
	}

	/**
	 * Step 1: Request OTP for the given phone number.
	 */
	async function handlePhoneSubmit(phoneInput: string) {
		phone = phoneInput;
		loading = true;
		error = null;

		try {
			const res = await mobileFetch('/api/auth/request-otp', tenant.id, {
				method: 'POST',
				body: JSON.stringify({ phone })
			});

			if (res.ok) {
				step = 'otp';
				error = null;
				// Start a 60s cooldown before resend is available
				startCooldown(60);
			} else if (res.status === 429) {
				const body = await res.json();
				const retryAfter = body.retryAfter ?? 60;
				error = m.auth_error_rate_limited({ seconds: String(retryAfter) });
			} else {
				const body = await res.json().catch(() => ({}));
				error = body.error === 'Invalid phone number'
					? body.error
					: m.auth_error_generic();
			}
		} catch {
			error = m.auth_error_generic();
		} finally {
			loading = false;
		}
	}

	/**
	 * Step 2: Verify the OTP code.
	 */
	async function handleOtpVerify(code: string) {
		loading = true;
		error = null;

		try {
			const res = await mobileFetch('/api/auth/verify-otp', tenant.id, {
				method: 'POST',
				body: JSON.stringify({ phone, code })
			});

			if (res.ok) {
				const body = await res.json();
				const { customer, deviceToken } = body.data as {
					customer: CustomerProfile;
					deviceToken: string;
				};

				// Persist auth state
				await saveDeviceToken(deviceToken);
				await saveCustomerProfile(customer);

				clearCooldown();
				onAuthenticated(customer, deviceToken, null);
			} else {
				const body = await res.json().catch(() => ({}));
				if (body.error === 'INVALID_CODE') {
					error = m.auth_error_invalid_code();
				} else if (body.error === 'RATE_LIMITED') {
					const retryAfter = body.retryAfter ?? 60;
					error = m.auth_error_rate_limited({ seconds: String(retryAfter) });
				} else {
					error = m.auth_error_generic();
				}
			}
		} catch {
			error = m.auth_error_generic();
		} finally {
			loading = false;
		}
	}

	/**
	 * Resend OTP code.
	 */
	async function handleResend() {
		loading = true;
		error = null;

		try {
			const res = await mobileFetch('/api/auth/request-otp', tenant.id, {
				method: 'POST',
				body: JSON.stringify({ phone })
			});

			if (res.ok) {
				startCooldown(60);
			} else if (res.status === 429) {
				const body = await res.json();
				const retryAfter = body.retryAfter ?? 60;
				startCooldown(retryAfter);
				error = m.auth_error_rate_limited({ seconds: String(retryAfter) });
			} else {
				error = m.auth_error_generic();
			}
		} catch {
			error = m.auth_error_generic();
		} finally {
			loading = false;
		}
	}

	/**
	 * Go back to phone input step.
	 */
	function handleBack() {
		step = 'phone';
		error = null;
		clearCooldown();
	}
</script>

{#if step === 'phone'}
	<PhoneInput
		onSubmit={handlePhoneSubmit}
		{loading}
		{error}
	/>
{:else}
	<OtpVerify
		{phone}
		onVerify={handleOtpVerify}
		onResend={handleResend}
		onBack={handleBack}
		{loading}
		{error}
		{resendCooldown}
	/>
{/if}
