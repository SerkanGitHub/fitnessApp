<script lang="ts">
	import { cn } from '@repo/ui/utils';
	import { Avatar, AvatarFallback } from '@repo/ui/components/ui/avatar';
	import { Skeleton } from '@repo/ui/components/ui/skeleton';
	import ScissorsIcon from '@lucide/svelte/icons/scissors';
	import type { ToolStatus } from './types';
	import ChatToolStatus from './ChatToolStatus.svelte';

	interface Props {
		role: 'user' | 'assistant';
		content: string;
		isStreaming?: boolean;
		toolStatuses?: ToolStatus[];
	}

	let { role, content, isStreaming = false, toolStatuses = [] }: Props = $props();

	/**
	 * Simple text processing for markdown-like content.
	 * Handles **bold**, *italic*, and line breaks.
	 * No full markdown library — keeps bundle small.
	 */
	function formatContent(text: string): string {
		return text
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
			.replace(/\*(.+?)\*/g, '<em>$1</em>')
			.replace(/\n/g, '<br />');
	}

	const isUser = $derived(role === 'user');
	const isAssistant = $derived(role === 'assistant');
	const showTypingIndicator = $derived(isStreaming && !content && toolStatuses.length === 0);
</script>

<div
	class={cn(
		'flex gap-2 px-3 py-1.5',
		isUser ? 'flex-row-reverse' : 'flex-row'
	)}
>
	{#if isAssistant}
		<Avatar class="mt-1 size-8 shrink-0">
			<AvatarFallback class="bg-primary text-primary-foreground">
				<ScissorsIcon class="size-4" />
			</AvatarFallback>
		</Avatar>
	{/if}

	<div
		class={cn(
			'flex max-w-[80%] flex-col gap-1',
			isUser ? 'items-end' : 'items-start'
		)}
	>
		{#if toolStatuses.length > 0}
			<div class="flex flex-col gap-1">
				{#each toolStatuses as tool (tool.name + tool.status)}
					<ChatToolStatus toolName={tool.name} status={tool.status} />
				{/each}
			</div>
		{/if}

		{#if showTypingIndicator}
			<div class="bg-muted rounded-2xl rounded-tl-sm px-4 py-3">
				<div class="flex items-center gap-1.5">
					<Skeleton class="size-2 rounded-full" />
					<Skeleton class="size-2 rounded-full" />
					<Skeleton class="size-2 rounded-full" />
				</div>
			</div>
		{:else if content}
			<div
				class={cn(
					'rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
					isUser
						? 'bg-primary text-primary-foreground rounded-tr-sm'
						: 'bg-muted text-foreground rounded-tl-sm'
				)}
			>
				{@html formatContent(content)}
			</div>
		{/if}
	</div>
</div>
