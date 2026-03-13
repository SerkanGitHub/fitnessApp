<script lang="ts">
	import '@repo/ui/globals.css';
	import { ModeWatcher } from 'mode-watcher';
	import { setContext } from 'svelte';
	import { m } from '$lib/paraglide/messages';
	import type { TenantInfo } from '$lib/api';
	import { TENANT_CONTEXT_KEY } from '$lib/tenant-context';

	let { data, children } = $props();

	setContext<TenantInfo | null>(TENANT_CONTEXT_KEY, data.tenant);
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
{:else}
	<div class="bg-background flex h-dvh flex-col overflow-hidden">
		{@render children()}
	</div>
{/if}
