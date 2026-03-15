<script lang="ts">
	import { Spinner } from '@repo/ui/components/ui/spinner';
	import CheckIcon from '@lucide/svelte/icons/check';
	import { m } from '$lib/paraglide/messages';

	interface Props {
		toolName: string;
		status: 'running' | 'complete';
	}

	let { toolName, status }: Props = $props();

	/**
	 * Map tool names to user-friendly i18n descriptions.
	 */
	const toolDescriptions: Record<string, () => string> = {
		list_services: () => m.chat_tool_list_services(),
		list_staff: () => m.chat_tool_list_staff(),
		check_availability: () => m.chat_tool_check_availability(),
<<<<<<< HEAD
<<<<<<< HEAD
		create_appointment: () => m.chat_tool_create_appointment(),
		list_my_appointments: () => m.chat_tool_list_my_appointments(),
		reschedule_appointment: () => m.chat_tool_reschedule_appointment(),
		cancel_appointment: () => m.chat_tool_cancel_appointment(),
		show_calendar: () => m.chat_tool_show_calendar()
=======
		create_appointment: () => m.chat_tool_create_appointment()
>>>>>>> gsd/M002/S01
=======
		create_appointment: () => m.chat_tool_create_appointment(),
		list_my_appointments: () => m.chat_tool_list_my_appointments(),
		reschedule_appointment: () => m.chat_tool_reschedule_appointment(),
<<<<<<< HEAD
		cancel_appointment: () => m.chat_tool_cancel_appointment()
>>>>>>> gsd/M002/S03
=======
		cancel_appointment: () => m.chat_tool_cancel_appointment(),
		show_calendar: () => m.chat_tool_show_calendar()
>>>>>>> gsd/M002/S04
	};

	const description = $derived(toolDescriptions[toolName]?.() ?? `${toolName}...`);
</script>

<div class="text-muted-foreground flex items-center gap-2 px-1 py-0.5 text-xs">
	{#if status === 'running'}
		<Spinner class="size-3" />
	{:else}
		<CheckIcon class="text-primary size-3" />
	{/if}
	<span>{description}</span>
</div>
