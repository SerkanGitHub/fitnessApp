<script lang="ts">
	import '@repo/ui/globals.css';
	import { ModeWatcher } from 'mode-watcher';
	import { setContext } from 'svelte';
	import { m } from '$lib/paraglide/messages';
	import type { TenantInfo } from '$lib/api';
	import { TENANT_CONTEXT_KEY } from '$lib/tenant-context';
<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S02
	import {
		setCustomerContext,
		createAuthenticatedContext,
		createUnauthenticatedContext
	} from '$lib/customer-context';
	import type { CustomerProfile, CustomerPreferences } from '$lib/auth';
	import AuthGate from '$lib/components/auth/AuthGate.svelte';
<<<<<<< HEAD
<<<<<<< HEAD
=======
	import { initPushNotifications } from '$lib/push';
>>>>>>> gsd/M003/S01

	let { data, children } = $props();

	// Set tenant context (existing)
	setContext<TenantInfo | null>(TENANT_CONTEXT_KEY, data.tenant);

	// Reactive auth state — allows transition from unauth → auth without full reload
	let isAuthenticated = $state(
		!!(data.customer && data.deviceToken)
	);

	// Set initial customer auth context
	const customerCtx = isAuthenticated
		? createAuthenticatedContext(data.customer!, data.deviceToken!, data.preferences)
		: createUnauthenticatedContext();
	setCustomerContext(customerCtx);

	// D082: Re-register push token on every app launch (tokens rotate)
	if (isAuthenticated && data.tenant) {
		initPushNotifications(data.tenant.id, data.deviceToken!);
	}

	/**
	 * Called when the user completes OTP verification.
	 * Updates auth state and context so the chat view renders.
	 */
	function handleAuthenticated(
		customer: CustomerProfile,
		deviceToken: string,
		preferences: CustomerPreferences | null
	) {
		// Update the context object in place so child components see the change
		customerCtx.customer = customer;
		customerCtx.deviceToken = deviceToken;
		customerCtx.preferences = preferences;
		customerCtx.isAuthenticated = true;

		// Flip the reactive gate
		isAuthenticated = true;

		// Register push notifications after fresh auth (D082)
		if (data.tenant) {
			initPushNotifications(data.tenant.id, deviceToken);
		}
	}
=======
=======
>>>>>>> gsd/M002/S02

	let { data, children } = $props();

	// Set tenant context (existing)
	setContext<TenantInfo | null>(TENANT_CONTEXT_KEY, data.tenant);
<<<<<<< HEAD
>>>>>>> gsd/M002/S01
=======

	// Reactive auth state — allows transition from unauth → auth without full reload
	let isAuthenticated = $state(
		!!(data.customer && data.deviceToken)
	);

	// Set initial customer auth context
	const customerCtx = isAuthenticated
		? createAuthenticatedContext(data.customer!, data.deviceToken!, data.preferences)
		: createUnauthenticatedContext();
	setCustomerContext(customerCtx);

	/**
	 * Called when the user completes OTP verification.
	 * Updates auth state and context so the chat view renders.
	 */
	function handleAuthenticated(
		customer: CustomerProfile,
		deviceToken: string,
		preferences: CustomerPreferences | null
	) {
		// Update the context object in place so child components see the change
		customerCtx.customer = customer;
		customerCtx.deviceToken = deviceToken;
		customerCtx.preferences = preferences;
		customerCtx.isAuthenticated = true;

		// Flip the reactive gate
		isAuthenticated = true;
	}
>>>>>>> gsd/M002/S02
</script>

<ModeWatcher />

{#if data.tenantError}
	<div class="flex h-dvh items-center justify-center p-4">
		<div class="text-center">
			<h1 class="text-destructive text-lg font-semibold">
				{m.chat_connection_error_title()}
			</h1>
			<p class="text-muted-foreground mt-2 text-sm">
				{data.tenantError}
			</p>
		</div>
	</div>
<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S02
{:else if !isAuthenticated}
	<!-- Auth gate: user has no valid device token, show OTP flow -->
	<div class="bg-background flex h-dvh flex-col overflow-hidden">
		<div class="flex flex-1 flex-col items-center justify-center gap-6 p-4">
			<div class="text-center">
				<h1 class="text-2xl font-bold tracking-tight">{m.app_title()}</h1>
				<p class="text-muted-foreground mt-1 text-sm">{m.app_description()}</p>
			</div>
			<AuthGate onAuthenticated={handleAuthenticated} />
		</div>
	</div>
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S01
=======
>>>>>>> gsd/M002/S02
{:else}
	<div class="bg-background flex h-dvh flex-col overflow-hidden">
		{@render children()}
	</div>
{/if}
