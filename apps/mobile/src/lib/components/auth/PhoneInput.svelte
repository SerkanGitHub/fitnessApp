<script lang="ts">
	import { Button } from '@repo/ui/components/ui/button';
	import { Input } from '@repo/ui/components/ui/input';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '@repo/ui/components/ui/card';
	import { Spinner } from '@repo/ui/components/ui/spinner';
	import { m } from '$lib/paraglide/messages';

	interface Props {
		onSubmit: (phone: string) => void;
		loading: boolean;
		error: string | null;
	}

	let { onSubmit, loading, error }: Props = $props();

	let phone = $state('');

	function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		const trimmed = phone.trim();
		if (!trimmed) return;
		onSubmit(trimmed);
	}
</script>

<Card class="w-full max-w-sm border-0 shadow-none">
	<CardHeader class="text-center">
		<CardTitle class="text-xl">{m.auth_phone_title()}</CardTitle>
		<CardDescription>{m.auth_phone_description()}</CardDescription>
	</CardHeader>
	<CardContent>
		<form onsubmit={handleSubmit} class="space-y-4">
			<div class="space-y-2">
				<Input
					type="tel"
					placeholder={m.auth_phone_placeholder()}
					bind:value={phone}
					disabled={loading}
					autocomplete="tel"
					class="text-center text-lg tracking-wider"
				/>
				{#if error}
					<p class="text-destructive text-sm text-center">{error}</p>
				{/if}
			</div>
			<Button type="submit" class="w-full" disabled={loading || !phone.trim()}>
				{#if loading}
					<Spinner class="mr-2" />
					{m.auth_phone_submitting()}
				{:else}
					{m.auth_phone_submit()}
				{/if}
			</Button>
		</form>
	</CardContent>
</Card>
