<script lang="ts">
	import { Button } from '@repo/ui/components/ui/button';
	import SendIcon from '@lucide/svelte/icons/send-horizontal';
<<<<<<< HEAD
<<<<<<< HEAD
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
=======
>>>>>>> gsd/M002/S01
=======
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
>>>>>>> gsd/M002/S04
	import { m } from '$lib/paraglide/messages';

	interface Props {
		disabled?: boolean;
		onsend: (message: string) => void;
<<<<<<< HEAD
<<<<<<< HEAD
		oncalendar?: () => void;
	}

	let { disabled = false, onsend, oncalendar }: Props = $props();
=======
	}

	let { disabled = false, onsend }: Props = $props();
>>>>>>> gsd/M002/S01
=======
		oncalendar?: () => void;
	}

	let { disabled = false, onsend, oncalendar }: Props = $props();
>>>>>>> gsd/M002/S04

	let inputValue = $state('');
	let textareaRef = $state<HTMLTextAreaElement | null>(null);

	const canSend = $derived(inputValue.trim().length > 0 && !disabled);

	function send() {
		const text = inputValue.trim();
		if (!text || disabled) return;
		onsend(text);
		inputValue = '';
		// Reset textarea height after clearing
		if (textareaRef) {
			textareaRef.style.height = 'auto';
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			send();
		}
	}

	/**
	 * Auto-resize the textarea based on content.
	 * Caps at ~4 lines (approx 6rem).
	 */
	function handleInput() {
		if (!textareaRef) return;
		textareaRef.style.height = 'auto';
		textareaRef.style.height = `${Math.min(textareaRef.scrollHeight, 96)}px`;
	}
</script>

<div class="border-border bg-background flex items-end gap-2 border-t p-3">
	<textarea
		bind:this={textareaRef}
		bind:value={inputValue}
		onkeydown={handleKeydown}
		oninput={handleInput}
		{disabled}
		placeholder={m.chat_input_placeholder()}
		rows={1}
		class="border-input bg-muted/50 placeholder:text-muted-foreground focus-visible:ring-ring/50 flex-1 resize-none rounded-xl border px-4 py-2.5 text-sm leading-normal outline-none transition-shadow focus-visible:ring-2"
		style="max-height: 6rem;"
	></textarea>

<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S04
	{#if oncalendar}
		<Button
			size="icon"
			variant="ghost"
			onclick={oncalendar}
			class="shrink-0 rounded-xl"
			aria-label={m.calendar_open_aria_label()}
		>
			<CalendarDaysIcon class="size-4" />
		</Button>
	{/if}

<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S01
=======
>>>>>>> gsd/M002/S04
	<Button
		size="icon"
		variant="default"
		disabled={!canSend}
		onclick={send}
		class="shrink-0 rounded-xl"
		aria-label={m.chat_send_aria_label()}
	>
		<SendIcon class="size-4" />
	</Button>
</div>
