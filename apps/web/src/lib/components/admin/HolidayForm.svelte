<script lang="ts">
	import { defaults, superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { addHolidaySchema } from '$lib/validation/schemas';
	import { adminFetchJSON } from '$lib/admin/api';
	import { toast } from 'svelte-sonner';
	import { m } from '$lib/paraglide/messages';
	import * as Form from '@repo/ui/components/ui/form';
	import { Input } from '@repo/ui/components/ui/input';
	import { Switch } from '@repo/ui/components/ui/switch';
	import { Label } from '@repo/ui/components/ui/label';
	import { Button } from '@repo/ui/components/ui/button';
	import PlusIcon from '@lucide/svelte/icons/plus';

	interface Props {
		tenantId: string;
		onAdded: () => void;
	}

	let { tenantId, onAdded }: Props = $props();

	const form = superForm(
		defaults(
			{
				date: '',
				name: '',
				isClosed: true
			},
			zod4Client(addHolidaySchema)
		),
		{
			SPA: true,
			id: 'add-holiday',
			validators: zod4Client(addHolidaySchema),
			onUpdate: async ({ form: formResult }) => {
				if (!formResult.valid) return;

				const payload = {
					...formResult.data,
					name: formResult.data.name || undefined
				};

				try {
					await adminFetchJSON('/api/holidays', tenantId, {
						method: 'POST',
						body: JSON.stringify(payload)
					});
					toast.success(m.admin_holidays_added());
					// Reset form
					$formData.date = '';
					$formData.name = '';
					$formData.isClosed = true;
					onAdded();
				} catch (err) {
					const message = err instanceof Error ? err.message : String(err);
					toast.error(m.admin_toast_error({ message }));
				}
			}
		}
	);

	const { form: formData, enhance, submitting } = form;
</script>

<form method="POST" use:enhance class="flex flex-col gap-4 sm:flex-row sm:items-end">
	<Form.Field {form} name="date" class="flex-1">
		{#snippet children({ constraints })}
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>{m.admin_holidays_field_date()}</Form.Label>
					<Input {...props} {...constraints} type="date" bind:value={$formData.date} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		{/snippet}
	</Form.Field>

	<Form.Field {form} name="name" class="flex-1">
		{#snippet children({ constraints })}
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>{m.admin_holidays_field_name()}</Form.Label>
					<Input
						{...props}
						{...constraints}
						bind:value={$formData.name}
						placeholder={m.admin_holidays_field_name_placeholder()}
					/>
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		{/snippet}
	</Form.Field>

	<div class="flex items-center gap-2 pb-1">
		<Switch bind:checked={$formData.isClosed} />
		<Label class="text-sm">{m.admin_hours_closed()}</Label>
	</div>

	<Button type="submit" disabled={$submitting}>
		<PlusIcon class="mr-2 size-4" />
		{m.admin_holidays_add()}
	</Button>
</form>
