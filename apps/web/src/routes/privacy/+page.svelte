<script lang="ts">
	import { m } from '$lib/paraglide/messages';
</script>

<svelte:head>
	<title>{m.privacy_title()} — CUTTIME</title>
</svelte:head>

<div class="mx-auto max-w-3xl px-4 py-12">
	<h1 class="mb-2 text-3xl font-bold tracking-tight">{m.privacy_title()}</h1>
	<p class="text-muted-foreground mb-8 text-sm">{m.privacy_last_updated({ date: '2026-03-14' })}</p>

	<p class="mb-8 leading-relaxed">{m.privacy_intro()}</p>

	<h2 class="mb-3 mt-10 text-xl font-semibold">{m.privacy_data_collection_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.privacy_data_collection_intro()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.privacy_phone_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.privacy_phone_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.privacy_push_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.privacy_push_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.privacy_sms_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.privacy_sms_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.privacy_payments_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.privacy_payments_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.privacy_ai_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.privacy_ai_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.privacy_analytics_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.privacy_analytics_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.privacy_retention_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.privacy_retention_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.privacy_rights_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.privacy_rights_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.privacy_contact_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.privacy_contact_body()}</p>

	<hr class="my-10" />
	<p class="text-muted-foreground text-sm">
		<a href="/terms" class="underline hover:no-underline">{m.privacy_terms_link()}</a>
	</p>
</div>
