<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { adminFetch, adminFetchJSON } from '$lib/admin/api';
	import { Button } from '@repo/ui/components/ui/button';
	import { Badge } from '@repo/ui/components/ui/badge';
	import { Calendar } from '@repo/ui/components/ui/calendar';
	import { Calendar as CalendarPrimitive } from 'bits-ui';
	import { buttonVariants } from '@repo/ui/components/ui/button';
	import * as Dialog from '@repo/ui/components/ui/dialog';
	import * as AlertDialog from '@repo/ui/components/ui/alert-dialog';
	import { cn } from '@repo/ui/utils';
	import { toast } from 'svelte-sonner';
	import {
		today,
		getLocalTimeZone,
		type DateValue
	} from '@internationalized/date';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import CalendarClockIcon from '@lucide/svelte/icons/calendar-clock';
	import XIcon from '@lucide/svelte/icons/x';
	import UserXIcon from '@lucide/svelte/icons/user-x';
	import UserIcon from '@lucide/svelte/icons/user';
	import EmptyState from '$lib/components/admin/EmptyState.svelte';
	import AppointmentForm from '$lib/components/admin/AppointmentForm.svelte';
	import RescheduleForm from '$lib/components/admin/RescheduleForm.svelte';
	import type { AppointmentRow, ServiceRow, StaffRow } from './+page';

	let { data } = $props();

	// Reactive state
	let appointments = $state<AppointmentRow[]>(data.appointments);
	let selectedDate = $state<DateValue>(today(getLocalTimeZone()));
	let displayedMonth = $state<DateValue>(today(getLocalTimeZone()));
	let currentMonth = $state(data.initialMonth);
	let currentYear = $state(data.initialYear);
	let createDialogOpen = $state(false);

	// Reschedule state
	let rescheduleDialogOpen = $state(false);
	let reschedulingAppointment = $state<AppointmentRow | null>(null);

	// Cancel state
	let cancelDialogOpen = $state(false);
	let cancellingAppointment = $state<AppointmentRow | null>(null);
	let cancelLoading = $state(false);

	// No-Show state
	let noShowDialogOpen = $state(false);
	let noShowAppointment = $state<AppointmentRow | null>(null);
	let noShowLoading = $state(false);

	// Build lookup maps for services and staff
	const serviceMap = $derived(
		new Map(data.services.map((s) => [s.id, s]))
	);
	const staffMap = $derived(
		new Map(data.staff.map((s) => [s.id, s]))
	);

	// Build per-day appointment count map (date string -> count)
	const dayCountMap = $derived.by(() => {
		const map = new Map<string, number>();
		for (const appt of appointments) {
			const dateKey = appt.startTime.slice(0, 10);
			map.set(dateKey, (map.get(dateKey) ?? 0) + 1);
		}
		return map;
	});

	// Appointments for the selected day
	const selectedDateStr = $derived(
		`${selectedDate.year}-${String(selectedDate.month).padStart(2, '0')}-${String(selectedDate.day).padStart(2, '0')}`
	);

	const dayAppointments = $derived(
		appointments
			.filter((a) => a.startTime.slice(0, 10) === selectedDateStr)
			.sort((a, b) => a.startTime.localeCompare(b.startTime))
	);

	// Statuses that allow reschedule/cancel actions
	const actionableStatuses = new Set<AppointmentRow['status']>([
		'scheduled',
		'confirmed',
		'in_progress'
	]);

	// Format a DateValue to a display string
	function formatDisplayDate(dv: DateValue): string {
		const d = new Date(dv.year, dv.month - 1, dv.day);
		return d.toLocaleDateString('de-DE', {
			weekday: 'long',
			day: 'numeric',
			month: 'long',
			year: 'numeric'
		});
	}

	// Format ISO timestamp to HH:MM
	function formatTime(iso: string): string {
		const d = new Date(iso);
		return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
	}

	// Format ISO date to short display format
	function formatDateShort(iso: string): string {
		const d = new Date(iso);
		return d.toLocaleDateString('de-DE', {
			day: 'numeric',
			month: 'long',
			year: 'numeric'
		});
	}

	// DateValue -> ISO date string
	function dateValueToISO(dv: DateValue): string {
		return `${dv.year}-${String(dv.month).padStart(2, '0')}-${String(dv.day).padStart(2, '0')}`;
	}

	// Month range for API queries
	function getMonthRange(year: number, month: number): { from: string; to: string } {
		const from = new Date(year, month - 1, -6);
		const to = new Date(year, month, 7);
		return {
			from: formatDateISO(from),
			to: formatDateISO(to)
		};
	}

	function formatDateISO(d: Date): string {
		const y = d.getFullYear();
		const mo = String(d.getMonth() + 1).padStart(2, '0');
		const day = String(d.getDate()).padStart(2, '0');
		return `${y}-${mo}-${day}`;
	}

	// Refetch when displayed month changes
	$effect(() => {
		const newMonth = displayedMonth.month;
		const newYear = displayedMonth.year;

		if (newMonth !== currentMonth || newYear !== currentYear) {
			currentMonth = newMonth;
			currentYear = newYear;

			refetchAppointments(newYear, newMonth);
		}
	});

	async function refetchAppointments(year: number = currentYear, month: number = currentMonth) {
		const { from, to } = getMonthRange(year, month);
		const result = await adminFetchJSON<AppointmentRow[]>(
			`/api/appointments?from=${from}&to=${to}`,
			data.tenantId
		);
		appointments = result;
	}

	function handleCreateSuccess() {
		createDialogOpen = false;
		refetchAppointments();
	}

	// ---------------------------------------------------------------------------
	// Reschedule
	// ---------------------------------------------------------------------------

	function openReschedule(appt: AppointmentRow) {
		reschedulingAppointment = appt;
		rescheduleDialogOpen = true;
	}

	function handleRescheduleSuccess() {
		rescheduleDialogOpen = false;
		reschedulingAppointment = null;
		refetchAppointments();
	}

	// ---------------------------------------------------------------------------
	// Cancel
	// ---------------------------------------------------------------------------

	function openCancel(appt: AppointmentRow) {
		cancellingAppointment = appt;
		cancelDialogOpen = true;
	}

	async function handleCancelConfirm() {
		if (!cancellingAppointment) return;

		cancelLoading = true;
		try {
			const res = await adminFetch(
				`/api/appointments/${cancellingAppointment.id}`,
				data.tenantId,
				{ method: 'DELETE' }
			);
			if (!res.ok) {
				const body = await res.json().catch(() => ({ error: 'Unknown error' }));
				if (res.status === 404) {
					toast.error(m.admin_appointments_cancel_not_found());
				} else {
					toast.error(m.admin_toast_error({ message: body.error ?? `API error ${res.status}` }));
				}
				return;
			}
			toast.success(m.admin_appointments_cancel_success());
			refetchAppointments();
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			toast.error(m.admin_toast_error({ message }));
		} finally {
			cancelLoading = false;
			cancelDialogOpen = false;
			cancellingAppointment = null;
		}
	}

	// ---------------------------------------------------------------------------
	// No-Show
	// ---------------------------------------------------------------------------

	function openNoShow(appt: AppointmentRow) {
		noShowAppointment = appt;
		noShowDialogOpen = true;
	}

	async function handleNoShowConfirm() {
		if (!noShowAppointment) return;

		noShowLoading = true;
		try {
			const res = await adminFetch(
				`/api/appointments/${noShowAppointment.id}/status`,
				data.tenantId,
				{
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ status: 'no_show' })
				}
			);
			if (!res.ok) {
				const body = await res.json().catch(() => ({ error: 'Unknown error' }));
				if (res.status === 404) {
					toast.error(m.admin_appointments_no_show_not_found());
				} else {
					toast.error(m.admin_toast_error({ message: body.error ?? `API error ${res.status}` }));
				}
				return;
			}
			toast.success(m.admin_appointments_no_show_success());
			refetchAppointments();
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			toast.error(m.admin_toast_error({ message }));
		} finally {
			noShowLoading = false;
			noShowDialogOpen = false;
			noShowAppointment = null;
		}
	}

	function getStatusLabel(status: AppointmentRow['status']): string {
		switch (status) {
			case 'scheduled': return m.admin_appointments_status_scheduled();
			case 'confirmed': return m.admin_appointments_status_confirmed();
			case 'in_progress': return m.admin_appointments_status_in_progress();
			case 'completed': return m.admin_appointments_status_completed();
			case 'cancelled': return m.admin_appointments_status_cancelled();
			case 'no_show': return m.admin_appointments_status_no_show();
			default: return status;
		}
	}

	// Status badge color classes
	function getStatusClasses(status: AppointmentRow['status']): string {
		switch (status) {
			case 'scheduled': return 'border-border text-foreground';
			case 'confirmed': return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800';
			case 'in_progress': return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-800';
			case 'completed': return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800';
			case 'cancelled': return 'bg-muted text-muted-foreground border-border';
			case 'no_show': return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800';
			default: return '';
		}
	}
</script>

<div class="space-y-6">
	<!-- Page header -->
	<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<h1 class="text-2xl font-bold tracking-tight">{m.admin_appointments_title()}</h1>
			<p class="text-muted-foreground text-sm">{m.admin_appointments_subtitle()}</p>
		</div>
		<Dialog.Root bind:open={createDialogOpen}>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>
						<PlusIcon class="mr-2 size-4" />
						{m.admin_appointments_new()}
					</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content class="sm:max-w-lg max-h-[90vh] overflow-y-auto">
				<Dialog.Header>
					<Dialog.Title>{m.admin_appointments_new()}</Dialog.Title>
					<Dialog.Description>{m.admin_appointments_create_description()}</Dialog.Description>
				</Dialog.Header>
				{#if createDialogOpen}
					<AppointmentForm
						tenantId={data.tenantId}
						services={data.services}
						staff={data.staff}
						initialDate={selectedDate}
						onSuccess={handleCreateSuccess}
					/>
				{/if}
			</Dialog.Content>
		</Dialog.Root>
	</div>

	<!-- Calendar + Day Detail layout -->
	<div class="grid gap-6 lg:grid-cols-[auto_1fr]">
		<!-- Calendar -->
		<div class="rounded-lg border p-1">
			<Calendar
				weekStartsOn={1}
				locale="de-DE"
				bind:value={selectedDate}
				bind:placeholder={displayedMonth}
			>
				{#snippet day({ day: dayValue, outsideMonth })}
					{@const dateKey = dateValueToISO(dayValue)}
					{@const count = dayCountMap.get(dateKey) ?? 0}
					<CalendarPrimitive.Day
						class={cn(
							buttonVariants({ variant: 'ghost' }),
							'relative flex size-(--cell-size) flex-col items-center justify-center gap-0.5 p-0 leading-none font-normal whitespace-nowrap select-none',
							'[&[data-today]:not([data-selected])]:bg-accent [&[data-today]:not([data-selected])]:text-accent-foreground',
							'data-[selected]:bg-primary dark:data-[selected]:hover:bg-accent/50 data-[selected]:text-primary-foreground',
							outsideMonth && 'text-muted-foreground hover:text-accent-foreground',
							'data-[disabled]:text-muted-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
							'dark:hover:text-accent-foreground',
							'focus:border-ring focus:ring-ring/50 focus:relative'
						)}
					>
						<span class="text-sm">{dayValue.day}</span>
						{#if count > 0 && !outsideMonth}
							<span class="bg-primary data-[selected]:bg-primary-foreground absolute bottom-1 size-1.5 rounded-full"></span>
						{/if}
					</CalendarPrimitive.Day>
				{/snippet}
			</Calendar>
		</div>

		<!-- Day Detail Panel -->
		<div class="min-w-0">
			<h2 class="mb-4 text-lg font-semibold">
				{m.admin_appointments_selected_day({ date: formatDisplayDate(selectedDate) })}
			</h2>

			{#if dayAppointments.length === 0}
				<EmptyState
					icon={CalendarDaysIcon}
					title={m.admin_appointments_empty_day()}
					description={m.admin_appointments_empty_day_desc()}
				/>
			{:else}
				<div class="space-y-3">
					{#each dayAppointments as appt (appt.id)}
						{@const service = serviceMap.get(appt.serviceId)}
						{@const staffMember = staffMap.get(appt.staffId)}
						{@const isActionable = actionableStatuses.has(appt.status)}
						{@const isCancelled = appt.status === 'cancelled'}
						<div
							class={cn(
								'rounded-lg border p-4 transition-colors',
								isCancelled
									? 'border-border/50 bg-muted/30 opacity-60'
									: 'hover:bg-accent/50'
							)}
						>
							<div class="flex items-start justify-between gap-3">
								<div class={cn('min-w-0 flex-1 space-y-1', isCancelled && 'line-through decoration-muted-foreground/50')}>
									<!-- Time + Service name -->
									<div class="flex items-center gap-2">
										<span class="text-sm font-semibold tabular-nums">
											{formatTime(appt.startTime)} – {formatTime(appt.endTime)}
										</span>
									</div>
									<p class="text-sm font-medium">
										{service?.name ?? appt.serviceId}
									</p>

									<!-- Staff + Customer -->
									<div class="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
										{#if staffMember}
											<span class="flex items-center gap-1">
												<UserIcon class="size-3" />
												{staffMember.name}
											</span>
										{/if}
										<span>{appt.customerName}</span>
									</div>
								</div>

								<!-- Status + Walk-in badges + Action buttons -->
								<div class="flex shrink-0 flex-col items-end gap-1.5">
									<Badge
										variant="outline"
										class={cn('text-xs', getStatusClasses(appt.status))}
									>
										{getStatusLabel(appt.status)}
									</Badge>
									{#if appt.isWalkIn}
										<Badge variant="outline" class="text-xs">
											{m.admin_appointments_walk_in()}
										</Badge>
									{/if}

									<!-- Action buttons: only for actionable statuses -->
									{#if isActionable}
										<div class="mt-1 flex items-center gap-1">
											<Button
												variant="ghost"
												size="icon"
												class="size-7"
												title={m.admin_appointments_reschedule()}
												onclick={() => openReschedule(appt)}
											>
												<CalendarClockIcon class="size-3.5" />
											</Button>
											<Button
												variant="ghost"
												size="icon"
												class="text-orange-600 hover:text-orange-700 dark:text-orange-400 dark:hover:text-orange-300 size-7"
												title={m.admin_appointments_no_show_action()}
												onclick={() => openNoShow(appt)}
											>
												<UserXIcon class="size-3.5" />
											</Button>
											<Button
												variant="ghost"
												size="icon"
												class="text-destructive hover:text-destructive size-7"
												title={m.admin_appointments_cancel_action()}
												onclick={() => openCancel(appt)}
											>
												<XIcon class="size-3.5" />
											</Button>
										</div>
									{/if}
								</div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</div>

<!-- Reschedule Dialog -->
<Dialog.Root bind:open={rescheduleDialogOpen}>
	<Dialog.Content class="sm:max-w-lg max-h-[90vh] overflow-y-auto">
		<Dialog.Header>
			<Dialog.Title>{m.admin_appointments_reschedule_title()}</Dialog.Title>
			<Dialog.Description>{m.admin_appointments_reschedule_description()}</Dialog.Description>
		</Dialog.Header>
		{#if rescheduleDialogOpen && reschedulingAppointment}
			{@const service = serviceMap.get(reschedulingAppointment.serviceId)}
			{@const staff = staffMap.get(reschedulingAppointment.staffId)}
			<RescheduleForm
				tenantId={data.tenantId}
				appointment={{
					id: reschedulingAppointment.id,
					staffId: reschedulingAppointment.staffId,
					serviceId: reschedulingAppointment.serviceId,
					customerName: reschedulingAppointment.customerName,
					startTime: reschedulingAppointment.startTime,
					endTime: reschedulingAppointment.endTime
				}}
				serviceName={service?.name ?? reschedulingAppointment.serviceId}
				staffName={staff?.name ?? reschedulingAppointment.staffId}
				serviceDuration={service?.durationMinutes ?? 30}
				onSuccess={handleRescheduleSuccess}
			/>
		{/if}
	</Dialog.Content>
</Dialog.Root>

<!-- Cancel Confirmation AlertDialog -->
<AlertDialog.Root bind:open={cancelDialogOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>{m.admin_appointments_cancel_title()}</AlertDialog.Title>
			<AlertDialog.Description>
				{#if cancellingAppointment}
					{m.admin_appointments_cancel_confirm({
						customerName: cancellingAppointment.customerName,
						date: formatDateShort(cancellingAppointment.startTime),
						time: formatTime(cancellingAppointment.startTime)
					})}
				{/if}
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>{m.admin_action_cancel()}</AlertDialog.Cancel>
			<AlertDialog.Action
				class={buttonVariants({ variant: 'destructive' })}
				onclick={handleCancelConfirm}
				disabled={cancelLoading}
			>
				{m.admin_appointments_cancel_action()}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>

<!-- No-Show Confirmation AlertDialog -->
<AlertDialog.Root bind:open={noShowDialogOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>{m.admin_appointments_no_show_title()}</AlertDialog.Title>
			<AlertDialog.Description>
				{#if noShowAppointment}
					{m.admin_appointments_no_show_confirm({
						customerName: noShowAppointment.customerName,
						date: formatDateShort(noShowAppointment.startTime),
						time: formatTime(noShowAppointment.startTime)
					})}
				{/if}
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>{m.admin_action_cancel()}</AlertDialog.Cancel>
			<AlertDialog.Action
				class={buttonVariants({ variant: 'destructive' })}
				onclick={handleNoShowConfirm}
				disabled={noShowLoading}
			>
				{m.admin_appointments_no_show_action()}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
