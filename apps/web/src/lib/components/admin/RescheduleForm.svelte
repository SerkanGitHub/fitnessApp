<script lang="ts">
	import { defaults, superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { rescheduleAppointmentSchema } from '$lib/validation/schemas';
	import { adminFetchJSON } from '$lib/admin/api';
	import { toast } from 'svelte-sonner';
	import { m } from '$lib/paraglide/messages';
	import * as Form from '@repo/ui/components/ui/form';
	import { Button } from '@repo/ui/components/ui/button';
	import { Calendar } from '@repo/ui/components/ui/calendar';
	import { cn } from '@repo/ui/utils';
	import {
		today,
		getLocalTimeZone,
		CalendarDate,
		type DateValue
	} from '@internationalized/date';
	import ClockIcon from '@lucide/svelte/icons/clock';
	import LoaderIcon from '@lucide/svelte/icons/loader';
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import UserIcon from '@lucide/svelte/icons/user';

	// ---------------------------------------------------------------------------
	// Types
	// ---------------------------------------------------------------------------

	interface AvailableSlot {
		staffId: string;
		startTime: string;
		endTime: string;
	}

	interface AppointmentInfo {
		id: string;
		staffId: string;
		serviceId: string;
		customerName: string;
		startTime: string;
		endTime: string;
	}

	interface Props {
		tenantId: string;
		appointment: AppointmentInfo;
		serviceName: string;
		staffName: string;
		serviceDuration: number; // minutes
		onSuccess: () => void;
	}

	let { tenantId, appointment, serviceName, staffName, serviceDuration, onSuccess }: Props =
		$props();

	// ---------------------------------------------------------------------------
	// State
	// ---------------------------------------------------------------------------

	// Parse the appointment's current date into a DateValue
	const currentDateParts = $derived(appointment.startTime.slice(0, 10).split('-').map(Number));
	const initialDate = $derived(
		new CalendarDate(currentDateParts[0], currentDateParts[1], currentDateParts[2])
	);

	let selectedDate = $state<DateValue | undefined>(undefined);
	let selectedSlotIndex = $state<number>(-1);
	let loadingSlots = $state(false);
	let availableSlots = $state<AvailableSlot[]>([]);

	// Initialize selectedDate once from appointment
	$effect(() => {
		if (!selectedDate && initialDate) {
			selectedDate = initialDate;
		}
	});

	const dateStr = $derived(
		selectedDate
			? `${selectedDate.year}-${String(selectedDate.month).padStart(2, '0')}-${String(selectedDate.day).padStart(2, '0')}`
			: ''
	);

	// ---------------------------------------------------------------------------
	// Superform setup
	// ---------------------------------------------------------------------------

	const form = superForm(
		defaults(
			{
				startTime: '',
				endTime: '',
				staffId: appointment.staffId
			},
			zod4Client(rescheduleAppointmentSchema)
		),
		{
			SPA: true,
			validators: zod4Client(rescheduleAppointmentSchema),
			onUpdate: async ({ form: formResult }) => {
				if (!formResult.valid) return;

				try {
					await adminFetchJSON(
						`/api/appointments/${appointment.id}/reschedule`,
						tenantId,
						{
							method: 'POST',
							body: JSON.stringify(formResult.data)
						}
					);
					toast.success(m.admin_appointments_reschedule_success());
					onSuccess();
				} catch (err) {
					const message = err instanceof Error ? err.message : String(err);
					if (
						message.toLowerCase().includes('conflict') ||
						message.toLowerCase().includes('occupied')
					) {
						toast.error(m.admin_appointments_reschedule_conflict());
					} else if (message.includes('404') || message.toLowerCase().includes('not found')) {
						toast.error(m.admin_appointments_reschedule_not_found());
					} else {
						toast.error(m.admin_toast_error({ message }));
					}
				}
			}
		}
	);

	const { form: formData, enhance, submitting } = form;

	// ---------------------------------------------------------------------------
	// Fetch available slots when date changes
	// ---------------------------------------------------------------------------

	$effect(() => {
		if (dateStr) {
			fetchSlots(dateStr);
		}
	});

	async function fetchSlots(date: string) {
		loadingSlots = true;
		availableSlots = [];
		selectedSlotIndex = -1;
		$formData.startTime = '';
		$formData.endTime = '';

		try {
			const url = `/api/availability?date=${date}&serviceId=${appointment.serviceId}&staffId=${appointment.staffId}`;
			const result = await adminFetchJSON<AvailableSlot[]>(url, tenantId);
			availableSlots = result;
		} catch {
			availableSlots = [];
		} finally {
			loadingSlots = false;
		}
	}

	// ---------------------------------------------------------------------------
	// Slot selection → populate form hidden fields
	// ---------------------------------------------------------------------------

	function handleSlotSelect(index: number) {
		selectedSlotIndex = index;
		const slot = availableSlots[index];
		if (!slot) return;

		$formData.startTime = slot.startTime;
		$formData.staffId = slot.staffId;

		// Compute endTime = startTime + service duration
		const start = new Date(slot.startTime);
		const end = new Date(start.getTime() + serviceDuration * 60 * 1000);
		$formData.endTime = end.toISOString();
	}

	// ---------------------------------------------------------------------------
	// Date change handler
	// ---------------------------------------------------------------------------

	function handleDateChange(date: DateValue) {
		selectedDate = date;
		selectedSlotIndex = -1;
		$formData.startTime = '';
		$formData.endTime = '';
	}

	// ---------------------------------------------------------------------------
	// Helpers
	// ---------------------------------------------------------------------------

	function formatSlotTime(isoString: string): string {
		const d = new Date(isoString);
		return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
	}

	function formatCurrentTime(iso: string): string {
		const d = new Date(iso);
		return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
	}

	function formatCurrentDate(iso: string): string {
		const d = new Date(iso);
		return d.toLocaleDateString('de-DE', {
			weekday: 'short',
			day: 'numeric',
			month: 'long',
			year: 'numeric'
		});
	}

	const selectedSlot = $derived(selectedSlotIndex >= 0 ? availableSlots[selectedSlotIndex] : null);
</script>

<form method="POST" use:enhance class="space-y-5">
	<!-- Current appointment info (read-only context) -->
	<div class="bg-muted/50 rounded-lg border p-3">
		<p class="text-muted-foreground mb-2 text-xs font-medium uppercase tracking-wider">
			{m.admin_appointments_reschedule_current()}
		</p>
		<div class="space-y-1 text-sm">
			<p class="font-medium">{serviceName}</p>
			<div class="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
				<span class="flex items-center gap-1">
					<UserIcon class="size-3" />
					{staffName}
				</span>
				<span class="flex items-center gap-1">
					<CalendarDaysIcon class="size-3" />
					{formatCurrentDate(appointment.startTime)}
				</span>
				<span class="flex items-center gap-1">
					<ClockIcon class="size-3" />
					{formatCurrentTime(appointment.startTime)} – {formatCurrentTime(appointment.endTime)}
				</span>
			</div>
		</div>
	</div>

	<!-- Date picker -->
	<div class="space-y-2">
		<label class="text-sm font-medium">{m.admin_appointments_reschedule_new_date()}</label>
		<div class="flex justify-center rounded-lg border p-1">
			<Calendar
				weekStartsOn={1}
				locale="de-DE"
				value={selectedDate}
				onValueChange={(v) => {
					if (v) handleDateChange(v);
				}}
			/>
		</div>
	</div>

	<!-- Slot selection -->
	<div class="space-y-2">
		<label class="text-sm font-medium">{m.admin_appointments_reschedule_new_slot()}</label>
		{#if loadingSlots}
			<div class="text-muted-foreground flex items-center gap-2 py-2 text-sm">
				<LoaderIcon class="size-4 animate-spin" />
				{m.admin_appointments_form_loading_slots()}
			</div>
		{:else if availableSlots.length === 0}
			<p class="text-muted-foreground py-2 text-sm">
				{m.admin_appointments_form_no_slots()}
			</p>
		{:else}
			<div class="grid grid-cols-3 gap-2 sm:grid-cols-4">
				{#each availableSlots as slot, i (slot.startTime + slot.staffId)}
					<button
						type="button"
						class={cn(
							'flex items-center justify-center gap-1 rounded-md border px-3 py-2 text-sm transition-colors',
							'hover:bg-accent hover:text-accent-foreground',
							selectedSlotIndex === i
								? 'bg-primary text-primary-foreground border-primary'
								: 'border-border'
						)}
						onclick={() => handleSlotSelect(i)}
					>
						<ClockIcon class="size-3" />
						{formatSlotTime(slot.startTime)}
					</button>
				{/each}
			</div>
		{/if}
	</div>

	<!-- Submit -->
	{#if selectedSlot}
		<div class="flex justify-end gap-2 pt-2">
			<Button type="submit" disabled={$submitting}>
				{#if $submitting}
					{m.admin_appointments_reschedule_submit()}…
				{:else}
					{m.admin_appointments_reschedule_submit()}
				{/if}
			</Button>
		</div>
	{/if}
</form>
