<script lang="ts">
	import { m } from '$lib/paraglide/messages';
</script>

<svelte:head>
	<title>{m.terms_title()} — CUTTIME</title>
</svelte:head>

<div class="mx-auto max-w-3xl px-4 py-12">
	<h1 class="mb-2 text-3xl font-bold tracking-tight">{m.terms_title()}</h1>
	<p class="text-muted-foreground mb-8 text-sm">{m.terms_last_updated({ date: '2026-03-14' })}</p>

	<p class="mb-8 leading-relaxed">{m.terms_intro()}</p>

	<h2 class="mb-3 mt-10 text-xl font-semibold">{m.terms_service_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.terms_service_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.terms_obligations_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.terms_obligations_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.terms_payments_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.terms_payments_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.terms_cancellation_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.terms_cancellation_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.terms_liability_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.terms_liability_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.terms_changes_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.terms_changes_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.terms_governing_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.terms_governing_body()}</p>

	<h2 class="mb-3 mt-8 text-xl font-semibold">{m.terms_contact_title()}</h2>
	<p class="mb-6 leading-relaxed">{m.terms_contact_body()}</p>

	<hr class="my-10" />
	<p class="text-muted-foreground text-sm">
		<a href="/privacy" class="underline hover:no-underline">{m.terms_privacy_link()}</a>
	</p>
</div>
