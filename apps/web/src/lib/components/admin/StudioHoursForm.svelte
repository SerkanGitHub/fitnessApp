<script lang="ts">
	import { defaults, superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { studioHourSchema } from '$lib/validation/schemas';
	import { adminFetchJSON } from '$lib/admin/api';
	import { toast } from 'svelte-sonner';
	import { m } from '$lib/paraglide/messages';
	import { z } from 'zod';
	import { Button } from '@repo/ui/components/ui/button';
	import { Input } from '@repo/ui/components/ui/input';
	import { Switch } from '@repo/ui/components/ui/switch';
	import { Label } from '@repo/ui/components/ui/label';
	import type { StudioHourRow } from '../../routes/admin/hours/+page';

	interface Props {
		hours: StudioHourRow[];
		tenantId: string;
	}

	let { hours, tenantId }: Props = $props();

	// Capture initial hours for form defaults (intentionally non-reactive)
	const initialHours = hours;

	/** Day labels (0=Sun, 1=Mon, ..., 6=Sat — JS Date convention) */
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

	/**
	 * Superforms requires an object at the root level.
	 * Wrap the hours array in an object with an `hours` key.
	 */
	const wrappedSchema = z.object({
		hours: z.array(studioHourSchema).length(7)
	});

	/** Build initial form data from hours array, keyed by day of week */
	function buildHoursArray(hoursData: StudioHourRow[]) {
		return dayOrder.map((day) => {
			const existing = hoursData.find((h) => h.dayOfWeek === day);
			return {
				dayOfWeek: day,
				openTime: existing?.openTime?.slice(0, 5) ?? '09:00',
				closeTime: existing?.closeTime?.slice(0, 5) ?? '18:00',
				isClosed: existing?.isClosed ?? false
			};
		});
	}

	const form = superForm(
		defaults({ hours: buildHoursArray(initialHours) }, zod4Client(wrappedSchema)),
		{
			SPA: true,
			id: 'studio-hours',
			dataType: 'json',
			validators: zod4Client(wrappedSchema),
			onUpdate: async ({ form: formResult }) => {
				if (!formResult.valid) return;

				try {
					const updated = await adminFetchJSON<StudioHourRow[]>('/api/hours', tenantId, {
						method: 'PUT',
						body: JSON.stringify(formResult.data.hours)
					});
					// Update local form data with server response
					$formData.hours = buildHoursArray(updated);
					toast.success(m.admin_hours_saved());
				} catch (err) {
					const message = err instanceof Error ? err.message : String(err);
					toast.error(m.admin_toast_error({ message }));
				}
			}
		}
	);

	const { form: formData, enhance, submitting } = form;
</script>

<form method="POST" use:enhance class="space-y-4">
	{#each dayOrder as day, idx}
		{@const formIndex = idx}
		<div class="flex flex-col gap-3 sm:flex-row sm:items-center">
			<div class="w-28 shrink-0 text-sm font-medium">{dayLabels[day]}</div>
			<div class="flex flex-1 items-center gap-3">
				<Input
					type="time"
					value={$formData.hours[formIndex].openTime}
					oninput={(e) => {
						$formData.hours[formIndex].openTime = (e.target as HTMLInputElement).value;
					}}
					disabled={$formData.hours[formIndex].isClosed}
					class="w-28 {$formData.hours[formIndex].isClosed ? 'opacity-40' : ''}"
				/>
				<span class="text-muted-foreground text-sm">–</span>
				<Input
					type="time"
					value={$formData.hours[formIndex].closeTime}
					oninput={(e) => {
						$formData.hours[formIndex].closeTime = (e.target as HTMLInputElement).value;
					}}
					disabled={$formData.hours[formIndex].isClosed}
					class="w-28 {$formData.hours[formIndex].isClosed ? 'opacity-40' : ''}"
				/>
				<div class="flex items-center gap-2">
					<Switch
						checked={$formData.hours[formIndex].isClosed}
						onCheckedChange={(checked) => {
							$formData.hours[formIndex].isClosed = checked;
						}}
					/>
					<Label class="text-muted-foreground text-sm">{m.admin_hours_closed()}</Label>
				</div>
			</div>
		</div>
		{#if idx < dayOrder.length - 1}
			<hr class="border-border" />
		{/if}
	{/each}

	<div class="flex justify-end pt-4">
		<Button type="submit" disabled={$submitting}>
			{#if $submitting}
				{m.admin_action_save()}…
			{:else}
				{m.admin_action_save()}
			{/if}
		</Button>
	</div>
</form>
