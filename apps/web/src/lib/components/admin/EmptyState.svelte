<script lang="ts">
	import type { Component } from 'svelte';
	import { Button } from '@repo/ui/components/ui/button';
	import PlusIcon from '@lucide/svelte/icons/plus';

	interface Props {
		icon: Component;
		title: string;
		description?: string;
		actionLabel?: string;
		onAction?: () => void;
	}

	let { icon: Icon, title, description, actionLabel, onAction }: Props = $props();
</script>

<div
	class="flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-12 text-center"
>
	<div class="bg-muted text-muted-foreground mb-4 flex size-12 items-center justify-center rounded-full">
		<Icon class="size-6" />
	</div>
	<h3 class="text-sm font-medium">{title}</h3>
	{#if description}
		<p class="text-muted-foreground mt-1 text-sm">{description}</p>
	{/if}
	{#if actionLabel && onAction}
		<Button variant="outline" class="mt-4" onclick={onAction}>
			<PlusIcon class="mr-2 size-4" />
			{actionLabel}
		</Button>
	{/if}
</div>
