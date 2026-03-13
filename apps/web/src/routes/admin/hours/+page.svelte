<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { adminFetch } from '$lib/admin/api';
	import { toast } from 'svelte-sonner';
	import { invalidateAll } from '$app/navigation';
	import { Button } from '@repo/ui/components/ui/button';
	import { Badge } from '@repo/ui/components/ui/badge';
	import * as Card from '@repo/ui/components/ui/card';
	import * as Table from '@repo/ui/components/ui/table';
	import * as AlertDialog from '@repo/ui/components/ui/alert-dialog';
	import TrashIcon from '@lucide/svelte/icons/trash-2';
	import CalendarOffIcon from '@lucide/svelte/icons/calendar-off';
	import StudioHoursForm from '$lib/components/admin/StudioHoursForm.svelte';
	import HolidayForm from '$lib/components/admin/HolidayForm.svelte';
	import EmptyState from '$lib/components/admin/EmptyState.svelte';
	import type { HolidayRow } from './+page';

	let { data } = $props();

	let deleteDialogOpen = $state(false);
	let deletingHoliday = $state<HolidayRow | undefined>(undefined);

	function formatDate(dateStr: string): string {
		const [year, month, day] = dateStr.split('-');
		return `${day}.${month}.${year}`;
	}

	function openDelete(holiday: HolidayRow) {
		deletingHoliday = holiday;
		deleteDialogOpen = true;
	}

	async function handleDelete() {
		if (!deletingHoliday) return;

		try {
			await adminFetch(`/api/holidays/${deletingHoliday.id}`, data.tenantId, {
				method: 'DELETE'
			});
			toast.success(m.admin_holidays_deleted());
			deleteDialogOpen = false;
			deletingHoliday = undefined;
			await invalidateAll();
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			toast.error(m.admin_toast_error({ message }));
		}
	}

	async function handleHolidayAdded() {
		await invalidateAll();
	}

	async function handleHoursSaved() {
		await invalidateAll();
	}
</script>

<div class="space-y-8">
	<!-- Page Header -->
	<div>
		<h1 class="text-2xl font-bold tracking-tight">{m.admin_page_title_hours()}</h1>
		<p class="text-muted-foreground text-sm">{m.admin_hours_subtitle()}</p>
	</div>

	<!-- Studio Hours Section -->
	<Card.Root>
		<Card.Header>
			<Card.Title>{m.admin_hours_section_title()}</Card.Title>
			<Card.Description>{m.admin_hours_section_description()}</Card.Description>
		</Card.Header>
		<Card.Content>
			<StudioHoursForm hours={data.hours} tenantId={data.tenantId} />
		</Card.Content>
	</Card.Root>

	<!-- Holidays Section -->
	<Card.Root>
		<Card.Header>
			<Card.Title>{m.admin_holidays_section_title()}</Card.Title>
			<Card.Description>{m.admin_holidays_section_description()}</Card.Description>
		</Card.Header>
		<Card.Content class="space-y-6">
			<!-- Add Holiday Form -->
			<HolidayForm tenantId={data.tenantId} onAdded={handleHolidayAdded} />

			<!-- Holidays List -->
			{#if data.holidays.length === 0}
				<EmptyState
					icon={CalendarOffIcon}
					title={m.admin_holidays_empty()}
				/>
			{:else}
				<div class="overflow-x-auto rounded-md border">
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.Head>{m.admin_holidays_col_date()}</Table.Head>
								<Table.Head>{m.admin_holidays_col_name()}</Table.Head>
								<Table.Head>{m.admin_holidays_col_status()}</Table.Head>
								<Table.Head class="text-right">{m.admin_holidays_col_actions()}</Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#each data.holidays as holiday (holiday.id)}
								<Table.Row>
									<Table.Cell class="font-medium">{formatDate(holiday.date)}</Table.Cell>
									<Table.Cell>{holiday.name ?? '—'}</Table.Cell>
									<Table.Cell>
										{#if holiday.isClosed}
											<Badge variant="destructive">{m.admin_hours_closed()}</Badge>
										{:else}
											<Badge variant="secondary">{m.admin_holidays_modified_hours()}</Badge>
										{/if}
									</Table.Cell>
									<Table.Cell class="text-right">
										<Button variant="ghost" size="icon" onclick={() => openDelete(holiday)}>
											<TrashIcon class="size-4" />
											<span class="sr-only">{m.admin_action_delete()}</span>
										</Button>
									</Table.Cell>
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				</div>
			{/if}
		</Card.Content>
	</Card.Root>

	<!-- Delete Holiday Confirmation -->
	<AlertDialog.Root bind:open={deleteDialogOpen}>
		<AlertDialog.Content>
			<AlertDialog.Header>
				<AlertDialog.Title>{m.admin_holidays_delete_confirm_title()}</AlertDialog.Title>
				<AlertDialog.Description>
					{m.admin_holidays_delete_confirm({
						name: deletingHoliday?.name ?? deletingHoliday?.date ?? ''
					})}
				</AlertDialog.Description>
			</AlertDialog.Header>
			<AlertDialog.Footer>
				<AlertDialog.Cancel>{m.admin_action_cancel()}</AlertDialog.Cancel>
				<AlertDialog.Action onclick={handleDelete}>
					{m.admin_action_delete()}
				</AlertDialog.Action>
			</AlertDialog.Footer>
		</AlertDialog.Content>
	</AlertDialog.Root>
</div>
