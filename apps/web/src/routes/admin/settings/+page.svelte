<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import DepositSettingsForm from '$lib/components/admin/DepositSettingsForm.svelte';

	let { data } = $props();
</script>

<div class="mx-auto max-w-2xl space-y-6">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">{m.admin_settings_title()}</h1>
		<p class="text-muted-foreground text-sm">{m.admin_settings_subtitle()}</p>
	</div>

	<DepositSettingsForm initialData={data.settings} tenantId={data.tenantId} />
</div>
