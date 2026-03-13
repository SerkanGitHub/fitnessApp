<script lang="ts">
	import { today, getLocalTimeZone, type DateValue } from '@internationalized/date';
	import { Calendar } from '@repo/ui/components/ui/calendar';
	import * as Drawer from '@repo/ui/components/ui/drawer';
	import * as Select from '@repo/ui/components/ui/select';
	import { Button } from '@repo/ui/components/ui/button';
	import { Skeleton } from '@repo/ui/components/ui/skeleton';
	import { ScrollArea } from '@repo/ui/components/ui/scroll-area';
	import { mobileFetchJSON } from '$lib/api';
	import { m } from '$lib/paraglide/messages';
	import type {
		CalendarService,
		CalendarStaff,
		CalendarBookParams,
		AvailabilitySlot
	} from './types';

	interface Props {
		open: boolean;
		tenantId: string;
		deviceToken: string | null;
		services: CalendarService[];
		staff: CalendarStaff[];
		locale: string;
		isAuthenticated: boolean;
		bookingDisabled?: boolean;
		reloadSignal?: number;
		preSelectedServiceId?: string;
		preSelectedStaffId?: string;
		preSelectedDate?: string;
		onbook: (params: CalendarBookParams) => void;
	}

	let {
		open = $bindable(false),
		tenantId,
		deviceToken,
		services,
		staff,
		locale,
		isAuthenticated,
		bookingDisabled = false,
		reloadSignal = 0,
		preSelectedServiceId,
		preSelectedStaffId,
		preSelectedDate,
		onbook
	}: Props = $props();

	/** Whether the auth-required message is shown (user tapped slot while unauthenticated). */
	let showAuthMessage = $state(false);

	// ---------------------------------------------------------------------------
	// State
	// ---------------------------------------------------------------------------

	const todayDate = today(getLocalTimeZone());

	let selectedDate = $state<DateValue | undefined>(undefined);
	let selectedServiceId = $state<string | undefined>(undefined);
	let selectedStaffId = $state<string | undefined>(undefined);

	let slots = $state<AvailabilitySlot[]>([]);
	let slotsLoading = $state(false);
	let slotsError = $state<string | null>(null);
	let fetchVersion = $state(0);

	// ---------------------------------------------------------------------------
	// Derived
	// ---------------------------------------------------------------------------

	/** Staff filtered by selected service (if any service is selected). */
	const filteredStaff = $derived.by(() => {
		if (!selectedServiceId) return staff;
		// All staff are eligible — the API filters by serviceId server-side.
		// We show all staff but let the API handle eligibility.
		return staff;
	});

	/** The YYYY-MM-DD string for the selected date. */
	const selectedDateString = $derived.by(() => {
		if (!selectedDate) return null;
		return selectedDate.toString(); // DateValue.toString() returns YYYY-MM-DD
	});

	/** Map of staff by ID for name lookups. */
	const staffMap = $derived(new Map(staff.map((s) => [s.id, s])));

	/** Map of services by ID for name lookups. */
	const serviceMap = $derived(new Map(services.map((s) => [s.id, s])));

	// ---------------------------------------------------------------------------
	// Effects
	// ---------------------------------------------------------------------------

	/** Apply pre-selections when the drawer opens; reset auth message. */
	$effect(() => {
		if (open) {
			selectedServiceId = preSelectedServiceId;
			selectedStaffId = preSelectedStaffId;
			showAuthMessage = false;
			// Note: preSelectedDate is handled below via calendar placeholder
		}
	});

	/**
	 * Re-fetch availability when the reload signal increments.
	 * Used after a SLOT_CONFLICT to refresh stale slots.
	 */
	let lastReloadSignal = $state(0);
	$effect(() => {
		if (reloadSignal > lastReloadSignal) {
			lastReloadSignal = reloadSignal;
			// Force re-fetch by toggling loading state — the main fetch effect
			// depends on selectedDateString which hasn't changed, so we need to
			// bump a dependency. We'll use a fetchVersion counter.
			fetchVersion++;
		}
	});

	/** Fetch availability when date, filters, or fetchVersion change. */
	$effect(() => {
		const dateStr = selectedDateString;
		const serviceId = selectedServiceId;
		const staffId = selectedStaffId;
		const _version = fetchVersion; // track dependency for reload signal

		if (!dateStr) {
			slots = [];
			return;
		}

		// Use IIFE for async in effect
		let cancelled = false;
		slotsLoading = true;
		slotsError = null;

		const params = new URLSearchParams({ date: dateStr });
		if (serviceId) params.set('serviceId', serviceId);
		if (staffId) params.set('staffId', staffId);

		mobileFetchJSON<AvailabilitySlot[]>(
			`/api/availability?${params.toString()}`,
			tenantId,
			{},
			deviceToken
		)
			.then((data) => {
				if (!cancelled) {
					slots = data;
					slotsLoading = false;
				}
			})
			.catch((err) => {
				if (!cancelled) {
					slotsError = err instanceof Error ? err.message : String(err);
					slotsLoading = false;
					slots = [];
					console.error('[calendar] Availability fetch failed:', err);
				}
			});

		return () => {
			cancelled = true;
		};
	});

	// ---------------------------------------------------------------------------
	// Helpers
	// ---------------------------------------------------------------------------

	function isDateDisabled(date: DateValue): boolean {
		return date.compare(todayDate) < 0;
	}

	/** Format an ISO datetime to localized HH:MM. */
	function formatTime(isoString: string): string {
		const date = new Date(isoString);
		return date.toLocaleTimeString(locale, {
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		});
	}

	/** Group slots by staff member for display. */
	const groupedSlots = $derived.by(() => {
		if (selectedStaffId) {
			// Specific staff selected — show flat grid
			return [{ staffId: selectedStaffId, staffName: staffMap.get(selectedStaffId)?.name ?? '', slots }];
		}

		// Group by staff
		const groups = new Map<string, AvailabilitySlot[]>();
		for (const slot of slots) {
			const existing = groups.get(slot.staffId) ?? [];
			existing.push(slot);
			groups.set(slot.staffId, existing);
		}

		return Array.from(groups.entries()).map(([staffId, staffSlots]) => ({
			staffId,
			staffName: staffMap.get(staffId)?.name ?? staffId,
			slots: staffSlots
		}));
	});

	function handleSlotTap(slot: AvailabilitySlot) {
		if (!selectedServiceId || !selectedDateString) return;
		if (bookingDisabled) return;

		// Auth guard: show message instead of booking
		if (!isAuthenticated) {
			showAuthMessage = true;
			return;
		}

		const service = serviceMap.get(selectedServiceId);
		const staffMember = staffMap.get(slot.staffId);

		onbook({
			staffId: slot.staffId,
			serviceId: selectedServiceId,
			staffName: staffMember?.name ?? '',
			serviceName: service?.name ?? '',
			date: selectedDateString,
			startTime: slot.startTime,
			endTime: slot.endTime
		});
	}
</script>

<Drawer.Root bind:open>
	<Drawer.Content class="max-h-[85vh]">
		<Drawer.Header>
			<Drawer.Title>{m.calendar_title()}</Drawer.Title>
			<Drawer.Description>{m.calendar_description()}</Drawer.Description>
		</Drawer.Header>

		<div class="flex flex-col gap-4 overflow-y-auto px-4 pb-4">
			<!-- Date Picker -->
			<Calendar
				{locale}
				bind:value={selectedDate}
				{isDateDisabled}
				weekdayFormat="short"
				class="mx-auto"
			/>

			<!-- Service & Staff Filters -->
			<div class="flex gap-2">
				<Select.Root type="single" bind:value={selectedServiceId}>
					<Select.Trigger class="flex-1">
						{#if selectedServiceId}
							{serviceMap.get(selectedServiceId)?.name ?? m.calendar_select_service()}
						{:else}
							{m.calendar_select_service()}
						{/if}
					</Select.Trigger>
					<Select.Content>
						{#each services as service (service.id)}
							<Select.Item value={service.id} label={service.name} />
						{/each}
					</Select.Content>
				</Select.Root>

				<Select.Root type="single" bind:value={selectedStaffId}>
					<Select.Trigger class="flex-1">
						{#if selectedStaffId}
							{staffMap.get(selectedStaffId)?.name ?? m.calendar_select_staff()}
						{:else}
							{m.calendar_select_staff()}
						{/if}
					</Select.Trigger>
					<Select.Content>
						{#each filteredStaff as member (member.id)}
							<Select.Item value={member.id} label={member.name} />
						{/each}
					</Select.Content>
				</Select.Root>
			</div>

			<!-- Time Slots -->
			{#if !selectedDateString}
				<p class="text-muted-foreground text-center text-sm">
					{m.calendar_select_date_hint()}
				</p>
			{:else if slotsLoading}
				<div class="grid grid-cols-4 gap-2">
					{#each Array(8) as _}
						<Skeleton class="h-10 w-full rounded-md" />
					{/each}
				</div>
			{:else if slotsError}
				<p class="text-destructive text-center text-sm">
					{m.calendar_slots_error()}
				</p>
			{:else if slots.length === 0}
				<div class="flex flex-col items-center gap-1 py-4">
					<p class="text-muted-foreground text-center text-sm">
						{m.calendar_no_slots()}
					</p>
					<p class="text-muted-foreground/70 text-center text-xs">
						{m.calendar_no_slots_try_other()}
					</p>
				</div>
			{:else if !selectedServiceId}
				<p class="text-muted-foreground text-center text-sm">
					{m.calendar_select_service_hint()}
				</p>
			{:else}
				<!-- Auth-required banner (shown when unauthenticated user taps a slot) -->
				{#if showAuthMessage}
					<div class="bg-destructive/10 border-destructive/30 rounded-md border px-3 py-2 text-center">
						<p class="text-destructive text-sm font-medium">
							{m.calendar_auth_required()}
						</p>
					</div>
				{/if}

				<ScrollArea class="max-h-48">
					{#each groupedSlots as group (group.staffId)}
						{#if !selectedStaffId && groupedSlots.length > 1}
							<p class="text-muted-foreground mb-1 mt-2 text-xs font-medium first:mt-0">
								{group.staffName}
							</p>
						{/if}
						<div class="grid grid-cols-4 gap-2">
							{#each group.slots as slot (slot.startTime)}
								<Button
									variant="outline"
									size="sm"
									class="text-xs"
									disabled={bookingDisabled}
									onclick={() => handleSlotTap(slot)}
								>
									{formatTime(slot.startTime)}
								</Button>
							{/each}
						</div>
					{/each}
				</ScrollArea>
			{/if}
		</div>
	</Drawer.Content>
</Drawer.Root>
