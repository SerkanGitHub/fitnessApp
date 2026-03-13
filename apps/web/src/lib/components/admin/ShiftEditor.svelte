<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { adminFetchJSON } from '$lib/admin/api';
	import { toast } from 'svelte-sonner';
	import { Button } from '@repo/ui/components/ui/button';
	import { Input } from '@repo/ui/components/ui/input';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import TrashIcon from '@lucide/svelte/icons/trash-2';
	import type { ShiftRow } from '../../routes/admin/staff/[id]/+page';

	interface Props {
		staffId: string;
		shifts: ShiftRow[];
		tenantId: string;
	}

	let { staffId, shifts = $bindable(), tenantId }: Props = $props();

	/** Day labels using i18n (0=Sun, 1=Mon, ..., 6=Sat — JS Date convention) */
	const dayLabels = $derived([
		m.admin_day_sunday(),
		m.admin_day_monday(),
		m.admin_day_tuesday(),
		m.admin_day_wednesday(),
		m.admin_day_thursday(),
		m.admin_day_friday(),
		m.admin_day_saturday()
	]);

	/** Display order: Monday first, Sunday last */
	const dayOrder = [1, 2, 3, 4, 5, 6, 0];

	interface EditableShift {
		dayOfWeek: number;
		startTime: string;
		endTime: string;
	}

	// Local editable copy of shifts
	let editableShifts = $state<EditableShift[]>(
		shifts.map((s) => ({
			dayOfWeek: s.dayOfWeek,
			startTime: s.startTime.slice(0, 5),
			endTime: s.endTime.slice(0, 5)
		}))
	);

	let saving = $state(false);
	let dirty = $state(false);

	/** Group shifts by day of week (0-6) */
	function shiftsByDay(day: number): { index: number; shift: EditableShift }[] {
		return editableShifts
			.map((shift, index) => ({ index, shift }))
			.filter(({ shift }) => shift.dayOfWeek === day);
	}

	function addShift(day: number) {
		editableShifts = [
			...editableShifts,
			{ dayOfWeek: day, startTime: '09:00', endTime: '17:00' }
		];
		dirty = true;
	}

	function removeShift(index: number) {
		editableShifts = editableShifts.filter((_, i) => i !== index);
		dirty = true;
	}

	function updateShiftStart(index: number, value: string) {
		editableShifts[index].startTime = value;
		dirty = true;
	}

	function updateShiftEnd(index: number, value: string) {
		editableShifts[index].endTime = value;
		dirty = true;
	}

	async function saveShifts() {
		saving = true;

		const payload = editableShifts.map((s) => ({
			dayOfWeek: s.dayOfWeek,
			startTime: s.startTime,
			endTime: s.endTime
		}));

		try {
			const updated = await adminFetchJSON<ShiftRow[]>(
				`/api/staff/${staffId}/shifts`,
				tenantId,
				{
					method: 'PUT',
					body: JSON.stringify(payload)
				}
			);
			// Sync the parent binding and local state
			shifts = updated;
			editableShifts = updated.map((s) => ({
				dayOfWeek: s.dayOfWeek,
				startTime: s.startTime.slice(0, 5),
				endTime: s.endTime.slice(0, 5)
			}));
			dirty = false;
			toast.success(m.admin_staff_detail_shifts_saved());
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			toast.error(m.admin_toast_error({ message }));
		} finally {
			saving = false;
		}
	}
</script>

<div class="space-y-4">
	{#each dayOrder as day, idx}
		{@const dayShifts = shiftsByDay(day)}
		<div class="flex flex-col gap-2 sm:flex-row sm:items-start">
			<div class="w-28 shrink-0 pt-2 text-sm font-medium">{dayLabels[day]}</div>
			<div class="flex flex-1 flex-col gap-2">
				{#if dayShifts.length === 0}
					<span class="text-muted-foreground py-2 text-sm">{m.admin_staff_detail_shifts_no_shift()}</span>
				{/if}
				{#each dayShifts as { index, shift } (index)}
					<div class="flex items-center gap-2">
						<Input
							type="time"
							value={shift.startTime}
							oninput={(e) => updateShiftStart(index, (e.target as HTMLInputElement).value)}
							class="w-28"
						/>
						<span class="text-muted-foreground text-sm">–</span>
						<Input
							type="time"
							value={shift.endTime}
							oninput={(e) => updateShiftEnd(index, (e.target as HTMLInputElement).value)}
							class="w-28"
						/>
						<Button
							variant="ghost"
							size="icon"
							onclick={() => removeShift(index)}
						>
							<TrashIcon class="size-4" />
							<span class="sr-only">{m.admin_action_delete()}</span>
						</Button>
					</div>
				{/each}
				<Button
					variant="outline"
					size="sm"
					class="w-fit"
					onclick={() => addShift(day)}
				>
					<PlusIcon class="mr-1 size-4" />
					{m.admin_staff_detail_shifts_add()}
				</Button>
			</div>
		</div>
		{#if idx < dayOrder.length - 1}
			<hr class="border-border" />
		{/if}
	{/each}

	<!-- Save button -->
	<div class="flex justify-end pt-4">
		<Button onclick={saveShifts} disabled={saving || !dirty}>
			{#if saving}
				{m.admin_action_save()}…
			{:else}
				{m.admin_staff_detail_shifts_save()}
			{/if}
		</Button>
	</div>
</div>
