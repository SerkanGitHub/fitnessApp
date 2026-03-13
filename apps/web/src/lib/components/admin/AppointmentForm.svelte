<script lang="ts">
	import { defaults, superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { createAppointmentSchema } from '$lib/validation/schemas';
	import { adminFetchJSON } from '$lib/admin/api';
	import { toast } from 'svelte-sonner';
	import { m } from '$lib/paraglide/messages';
	import * as Form from '@repo/ui/components/ui/form';
	import * as Select from '@repo/ui/components/ui/select';
	import { Input } from '@repo/ui/components/ui/input';
	import { Textarea } from '@repo/ui/components/ui/textarea';
	import { Button } from '@repo/ui/components/ui/button';
	import { Calendar } from '@repo/ui/components/ui/calendar';
	import { cn } from '@repo/ui/utils';
	import {
		today,
		getLocalTimeZone,
		type DateValue
	} from '@internationalized/date';
	import ClockIcon from '@lucide/svelte/icons/clock';
	import LoaderIcon from '@lucide/svelte/icons/loader';
	import type { ServiceRow, StaffRow } from '../../../routes/admin/appointments/+page';

	// ---------------------------------------------------------------------------
	// Types
	// ---------------------------------------------------------------------------

	interface AvailableSlot {
		staffId: string;
		startTime: string;
		endTime: string;
	}

	interface Props {
		tenantId: string;
		services: ServiceRow[];
		staff: StaffRow[];
		initialDate?: DateValue;
		onSuccess: () => void;
	}

	let { tenantId, services, staff, initialDate, onSuccess }: Props = $props();

	// ---------------------------------------------------------------------------
	// Sequential selection state
	// ---------------------------------------------------------------------------

	let selectedServiceId = $state<string>('');
	let selectedStaffId = $state<string>(''); // '' = not selected, 'any' = any available
	let selectedDate = $state<DateValue>(initialDate ?? today(getLocalTimeZone()));
	let selectedSlotIndex = $state<number>(-1);

	// Loading states
	let loadingStaff = $state(false);
	let loadingSlots = $state(false);

	// Data fetched per selection
	let capableStaff = $state<StaffRow[]>([]);
	let availableSlots = $state<AvailableSlot[]>([]);

	// ---------------------------------------------------------------------------
	// Derived
	// ---------------------------------------------------------------------------

	const activeServices = $derived(services.filter((s) => s.active));
	const selectedService = $derived(activeServices.find((s) => s.id === selectedServiceId));

	const selectedSlot = $derived(
		selectedSlotIndex >= 0 ? availableSlots[selectedSlotIndex] : null
	);

	const dateStr = $derived(
		`${selectedDate.year}-${String(selectedDate.month).padStart(2, '0')}-${String(selectedDate.day).padStart(2, '0')}`
	);

	// ---------------------------------------------------------------------------
	// Superform setup
	// ---------------------------------------------------------------------------

	const form = superForm(
		defaults(
			{
				staffId: '',
				serviceId: '',
				customerName: '',
				customerPhone: '',
				startTime: '',
				endTime: '',
				notes: ''
			},
			zod4Client(createAppointmentSchema)
		),
		{
			SPA: true,
			validators: zod4Client(createAppointmentSchema),
			onUpdate: async ({ form: formResult }) => {
				if (!formResult.valid) return;

				const payload = {
					...formResult.data,
					customerPhone: formResult.data.customerPhone || undefined,
					notes: formResult.data.notes || undefined
				};

				try {
					await adminFetchJSON('/api/appointments', tenantId, {
						method: 'POST',
						body: JSON.stringify(payload)
					});
					toast.success(m.admin_toast_create_success());
					onSuccess();
				} catch (err) {
					const message = err instanceof Error ? err.message : String(err);
					if (message.toLowerCase().includes('conflict') || message.toLowerCase().includes('occupied')) {
						toast.error(m.admin_appointments_form_slot_conflict());
					} else {
						toast.error(m.admin_toast_error({ message }));
					}
				}
			}
		}
	);

	const { form: formData, enhance, errors, submitting } = form;

	// ---------------------------------------------------------------------------
	// Service selection → fetch capable staff
	// ---------------------------------------------------------------------------

	function handleServiceChange(serviceId: string) {
		selectedServiceId = serviceId;
		// Reset downstream selections
		selectedStaffId = '';
		availableSlots = [];
		selectedSlotIndex = -1;

		// Update form field
		$formData.serviceId = serviceId;
		$formData.staffId = '';
		$formData.startTime = '';
		$formData.endTime = '';

		if (!serviceId) {
			capableStaff = [];
			return;
		}

		// Fetch staff capable of this service
		loadingStaff = true;
		adminFetchJSON<StaffRow[]>(`/api/staff?serviceId=${serviceId}`, tenantId)
			.then((result) => {
				capableStaff = result;
			})
			.catch(() => {
				capableStaff = [];
			})
			.finally(() => {
				loadingStaff = false;
			});
	}

	// ---------------------------------------------------------------------------
	// Staff selection → trigger slot fetch if date is ready
	// ---------------------------------------------------------------------------

	function handleStaffChange(staffId: string) {
		selectedStaffId = staffId;
		selectedSlotIndex = -1;
		$formData.staffId = '';
		$formData.startTime = '';
		$formData.endTime = '';

		if (selectedServiceId && selectedDate) {
			fetchSlots();
		}
	}

	// ---------------------------------------------------------------------------
	// Date selection → trigger slot fetch if service + staff are ready
	// ---------------------------------------------------------------------------

	function handleDateChange(date: DateValue) {
		selectedDate = date;
		selectedSlotIndex = -1;
		$formData.startTime = '';
		$formData.endTime = '';

		if (selectedServiceId && selectedStaffId) {
			fetchSlots();
		}
	}

	// ---------------------------------------------------------------------------
	// Fetch available slots from API
	// ---------------------------------------------------------------------------

	async function fetchSlots() {
		if (!selectedServiceId || !selectedStaffId) return;

		loadingSlots = true;
		availableSlots = [];
		selectedSlotIndex = -1;

		try {
			let url = `/api/availability?date=${dateStr}&serviceId=${selectedServiceId}`;
			if (selectedStaffId !== 'any') {
				url += `&staffId=${selectedStaffId}`;
			}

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

		$formData.staffId = slot.staffId;
		$formData.startTime = slot.startTime;

		// Compute endTime = startTime + service duration
		if (selectedService) {
			const start = new Date(slot.startTime);
			const end = new Date(start.getTime() + selectedService.durationMinutes * 60 * 1000);
			$formData.endTime = end.toISOString();
		} else {
			$formData.endTime = slot.endTime;
		}
	}

	// ---------------------------------------------------------------------------
	// Helpers
	// ---------------------------------------------------------------------------

	function formatSlotTime(isoString: string): string {
		const d = new Date(isoString);
		return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
	}

	function formatPrice(cents: number): string {
		return (cents / 100).toLocaleString('de-DE', {
			style: 'currency',
			currency: 'EUR'
		});
	}

	/** Deduplicate slots by startTime to show unique time options.
	 *  When "any staff" is selected, multiple slots for same time but different staff exist.
	 *  We keep the first one (any staff member is fine).
	 */
	const uniqueSlots = $derived.by(() => {
		if (selectedStaffId !== 'any') return availableSlots;
		const seen = new Set<string>();
		return availableSlots.filter((slot) => {
			const key = slot.startTime;
			if (seen.has(key)) return false;
			seen.add(key);
			return true;
		});
	});
</script>

<form method="POST" use:enhance class="space-y-5">
	<!-- Step 1: Service selection -->
	<Form.Field {form} name="serviceId">
		{#snippet children({ constraints })}
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>{m.admin_appointments_service()}</Form.Label>
					<Select.Root
						type="single"
						value={selectedServiceId}
						onValueChange={handleServiceChange}
					>
						<Select.Trigger class="w-full" {...props} {...constraints}>
							{#if selectedService}
								{selectedService.name}
							{:else}
								{m.admin_appointments_form_select_service()}
							{/if}
						</Select.Trigger>
						<Select.Content>
							{#each activeServices as service (service.id)}
								<Select.Item value={service.id} label={service.name}>
									<div class="flex w-full items-center justify-between gap-2">
										<span>{service.name}</span>
										<span class="text-muted-foreground text-xs">
											{m.admin_appointments_form_service_info({
												duration: String(service.durationMinutes),
												price: formatPrice(service.price)
											})}
										</span>
									</div>
								</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		{/snippet}
	</Form.Field>

	<!-- Step 2: Staff selection (enabled after service) -->
	{#if selectedServiceId}
		<Form.Field {form} name="staffId">
			{#snippet children({ constraints })}
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>{m.admin_appointments_staff_member()}</Form.Label>
						{#if loadingStaff}
							<div class="text-muted-foreground flex items-center gap-2 py-2 text-sm">
								<LoaderIcon class="size-4 animate-spin" />
								{m.admin_appointments_form_loading_staff()}
							</div>
						{:else if capableStaff.length === 0}
							<p class="text-muted-foreground text-sm py-2">
								{m.admin_appointments_form_no_capable_staff()}
							</p>
						{:else}
							<Select.Root
								type="single"
								value={selectedStaffId}
								onValueChange={handleStaffChange}
							>
								<Select.Trigger class="w-full" {...props} {...constraints}>
									{#if selectedStaffId === 'any'}
										{m.admin_appointments_form_any_staff()}
									{:else if selectedStaffId}
										{capableStaff.find((s) => s.id === selectedStaffId)?.name ?? m.admin_appointments_form_select_staff()}
									{:else}
										{m.admin_appointments_form_select_staff()}
									{/if}
								</Select.Trigger>
								<Select.Content>
									<Select.Item value="any" label={m.admin_appointments_form_any_staff()}>
										{m.admin_appointments_form_any_staff()}
									</Select.Item>
									{#each capableStaff as member (member.id)}
										<Select.Item value={member.id} label={member.name}>
											{member.name}
										</Select.Item>
									{/each}
								</Select.Content>
							</Select.Root>
						{/if}
					{/snippet}
				</Form.Control>
				<Form.FieldErrors />
			{/snippet}
		</Form.Field>
	{/if}

	<!-- Step 3: Date selection (enabled after staff) -->
	{#if selectedStaffId}
		<div class="space-y-2">
			<label class="text-sm font-medium">{m.admin_appointments_form_select_date()}</label>
			<div class="flex justify-center rounded-lg border p-1">
				<Calendar
					weekStartsOn={1}
					locale="de-DE"
					value={selectedDate}
					onValueChange={(v) => { if (v) handleDateChange(v); }}
				/>
			</div>
		</div>
	{/if}

	<!-- Step 4: Slot selection (enabled after date + service + staff) -->
	{#if selectedStaffId && selectedServiceId}
		<div class="space-y-2">
			<label class="text-sm font-medium">{m.admin_appointments_form_select_slot()}</label>
			{#if loadingSlots}
				<div class="text-muted-foreground flex items-center gap-2 py-2 text-sm">
					<LoaderIcon class="size-4 animate-spin" />
					{m.admin_appointments_form_loading_slots()}
				</div>
			{:else if uniqueSlots.length === 0}
				<p class="text-muted-foreground text-sm py-2">
					{m.admin_appointments_form_no_slots()}
				</p>
			{:else}
				<div class="grid grid-cols-3 gap-2 sm:grid-cols-4">
					{#each uniqueSlots as slot, i (slot.startTime + slot.staffId)}
						{@const originalIndex = availableSlots.indexOf(slot)}
						<button
							type="button"
							class={cn(
								'flex items-center justify-center gap-1 rounded-md border px-3 py-2 text-sm transition-colors',
								'hover:bg-accent hover:text-accent-foreground',
								selectedSlotIndex === originalIndex
									? 'bg-primary text-primary-foreground border-primary'
									: 'border-border'
							)}
							onclick={() => handleSlotSelect(originalIndex)}
						>
							<ClockIcon class="size-3" />
							{formatSlotTime(slot.startTime)}
						</button>
					{/each}
				</div>
			{/if}
		</div>
	{/if}

	<!-- Step 5: Customer info (always visible once slot is selected) -->
	{#if selectedSlot}
		<div class="space-y-4 border-t pt-4">
			<Form.Field {form} name="customerName">
				{#snippet children({ constraints })}
					<Form.Control>
						{#snippet children({ props })}
							<Form.Label>{m.admin_appointments_form_customer_name()}</Form.Label>
							<Input {...props} {...constraints} bind:value={$formData.customerName} />
						{/snippet}
					</Form.Control>
					<Form.FieldErrors />
				{/snippet}
			</Form.Field>

			<Form.Field {form} name="customerPhone">
				{#snippet children({ constraints })}
					<Form.Control>
						{#snippet children({ props })}
							<Form.Label>{m.admin_appointments_form_customer_phone()}</Form.Label>
							<Input {...props} {...constraints} type="tel" bind:value={$formData.customerPhone} />
						{/snippet}
					</Form.Control>
					<Form.FieldErrors />
				{/snippet}
			</Form.Field>

			<Form.Field {form} name="notes">
				{#snippet children({ constraints })}
					<Form.Control>
						{#snippet children({ props })}
							<Form.Label>{m.admin_appointments_form_notes()}</Form.Label>
							<Textarea {...props} {...constraints} bind:value={$formData.notes} rows={2} />
						{/snippet}
					</Form.Control>
					<Form.FieldErrors />
				{/snippet}
			</Form.Field>
		</div>

		<!-- Submit -->
		<div class="flex justify-end gap-2 pt-2">
			<Button type="submit" disabled={$submitting}>
				{#if $submitting}
					{m.admin_action_save()}…
				{:else}
					{m.admin_action_save()}
				{/if}
			</Button>
		</div>
	{/if}
</form>
