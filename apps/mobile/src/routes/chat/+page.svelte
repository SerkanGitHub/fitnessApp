<script lang="ts">
	import { mobileFetchStream } from '$lib/api';
	import { getTenantContext } from '$lib/tenant-context';
	import { getCustomerContext } from '$lib/customer-context';
	import { m } from '$lib/paraglide/messages';
	import ChatMessage from '$lib/components/chat/ChatMessage.svelte';
	import ChatInput from '$lib/components/chat/ChatInput.svelte';
	import { ScrollArea } from '@repo/ui/components/ui/scroll-area';
	import type { ChatMessageData, StreamEvent } from '$lib/components/chat/types';

	const tenant = getTenantContext();
	const customerCtx = getCustomerContext();

	let messages = $state<ChatMessageData[]>([]);
	let isLoading = $state(false);
	let sessionId = $state<string | null>(null);
	let scrollViewport = $state<HTMLElement | null>(null);

	// Unique message ID counter
	let nextId = 0;
	function genId(): string {
		return `msg-${++nextId}`;
	}

	/**
	 * Welcome message — shown on first load.
	 */
	$effect(() => {
		if (messages.length === 0) {
			messages.push({
				id: genId(),
				role: 'assistant',
				content: m.chat_welcome_greeting(),
				isStreaming: false,
				toolStatuses: []
			});
		}
	});

	/** Auto-scroll to bottom on new messages / streaming content. */
	function scrollToBottom() {
		if (scrollViewport) {
			requestAnimationFrame(() => {
				scrollViewport!.scrollTop = scrollViewport!.scrollHeight;
			});
		}
	}

	// Scroll whenever messages change (new message or content update)
	let scrollTrigger = $derived(
		messages.map((m) => m.content.length + m.toolStatuses.length).join(',')
	);
	$effect(() => {
		scrollTrigger; // track dependency
		scrollToBottom();
	});

	/**
	 * Handle sending a user message.
	 * Creates user bubble, streams AI response, updates UI incrementally.
	 */
	async function handleSend(text: string) {
		if (isLoading) return;

		// Add user message
		const userMsg: ChatMessageData = {
			id: genId(),
			role: 'user',
			content: text,
			isStreaming: false,
			toolStatuses: []
		};
		messages.push(userMsg);

		// Add streaming assistant placeholder
		const assistantMsg: ChatMessageData = {
			id: genId(),
			role: 'assistant',
			content: '',
			isStreaming: true,
			toolStatuses: []
		};
		messages.push(assistantMsg);
		isLoading = true;

		try {
			const stream = mobileFetchStream<StreamEvent>('/api/chat', tenant.id, {
				method: 'POST',
				body: JSON.stringify({
					message: text,
					sessionId: sessionId ?? undefined,
					locale: 'de'
				})
			}, customerCtx.deviceToken);

			for await (const event of stream) {
				switch (event.type) {
					case 'session':
						sessionId = event.sessionId;
						break;

					case 'text':
						assistantMsg.content += event.content;
						break;

					case 'tool_call':
						assistantMsg.toolStatuses = [
							...assistantMsg.toolStatuses,
							{ name: event.name, status: 'running' as const }
						];
						break;

					case 'tool_result':
						assistantMsg.toolStatuses = assistantMsg.toolStatuses.map((t) =>
							t.name === event.name ? { ...t, status: 'complete' as const } : t
						);
						break;

					case 'done':
						assistantMsg.isStreaming = false;
						break;

					case 'error':
						assistantMsg.isStreaming = false;
						if (!assistantMsg.content) {
							assistantMsg.content =
								m.chat_error_generic();
						}
						console.error('[chat] Stream error:', event.message, event.code);
						break;
				}
			}
		} catch (err) {
			// Network error or stream failure
			assistantMsg.isStreaming = false;
			assistantMsg.content =
				assistantMsg.content ||
				m.chat_error_connection();
			console.error('[chat] Stream failed:', err);
		} finally {
			isLoading = false;
		}
	}
</script>

<div class="flex h-full flex-col">
	<ScrollArea class="flex-1" bind:viewportRef={scrollViewport} aria-label={m.chat_messages_aria_label()}>
		<div class="flex flex-col gap-1 pb-4 pt-4">
			{#each messages as msg (msg.id)}
				<ChatMessage
					role={msg.role}
					content={msg.content}
					isStreaming={msg.isStreaming}
					toolStatuses={msg.toolStatuses}
				/>
			{/each}
		</div>
	</ScrollArea>

	<ChatInput disabled={isLoading} onsend={handleSend} />
</div>
