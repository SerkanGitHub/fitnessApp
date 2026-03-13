<script lang="ts">
	import { defaults, superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { createServiceSchema, updateServiceSchema } from '$lib/validation/schemas';
	import { adminFetchJSON } from '$lib/admin/api';
	import { toast } from 'svelte-sonner';
	import { m } from '$lib/paraglide/messages';
	import * as Form from '@repo/ui/components/ui/form';
	import { Input } from '@repo/ui/components/ui/input';
	import { Textarea } from '@repo/ui/components/ui/textarea';
	import { Button } from '@repo/ui/components/ui/button';
	import type { ServiceRow } from '../../routes/admin/services/+page';

	interface Props {
		mode: 'create' | 'edit';
		initialData?: ServiceRow;
		tenantId: string;
		onSuccess: () => void;
	}

	let { mode, initialData, tenantId, onSuccess }: Props = $props();

	const schema = mode === 'create' ? createServiceSchema : updateServiceSchema;

	const initialFormData = initialData
		? {
				name: initialData.name,
				description: initialData.description ?? '',
				durationMinutes: initialData.durationMinutes,
				price: initialData.price / 100,
				sortOrder: initialData.sortOrder
			}
		: {
				name: '',
				description: '',
				durationMinutes: 30,
				price: 0,
				sortOrder: 0
			};

	const form = superForm(defaults(initialFormData, zod4Client(schema)), {
		SPA: true,
		validators: zod4Client(schema),
		onUpdate: async ({ form: formResult }) => {
			if (!formResult.valid) return;

			const payload = {
				...formResult.data,
				price: Math.round((formResult.data.price ?? 0) * 100),
				description: formResult.data.description || undefined,
				sortOrder: formResult.data.sortOrder ?? 0
			};

			try {
				if (mode === 'create') {
					await adminFetchJSON('/api/services', tenantId, {
						method: 'POST',
						body: JSON.stringify(payload)
					});
					toast.success(m.admin_toast_create_success());
				} else if (initialData) {
					await adminFetchJSON(`/api/services/${initialData.id}`, tenantId, {
						method: 'PUT',
						body: JSON.stringify(payload)
					});
					toast.success(m.admin_toast_update_success());
				}
				onSuccess();
			} catch (err) {
				const message = err instanceof Error ? err.message : String(err);
				toast.error(m.admin_toast_error({ message }));
			}
		}
	});

	const { form: formData, enhance, errors, submitting } = form;
</script>

<form method="POST" use:enhance class="space-y-4">
	<Form.Field {form} name="name">
		{#snippet children({ constraints })}
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>{m.admin_services_field_name()}</Form.Label>
					<Input {...props} {...constraints} bind:value={$formData.name} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		{/snippet}
	</Form.Field>

	<Form.Field {form} name="description">
		{#snippet children({ constraints })}
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>{m.admin_services_field_description()}</Form.Label>
					<Textarea {...props} {...constraints} bind:value={$formData.description} rows={3} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		{/snippet}
	</Form.Field>

	<div class="grid grid-cols-2 gap-4">
		<Form.Field {form} name="durationMinutes">
			{#snippet children({ constraints })}
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>{m.admin_services_field_duration()}</Form.Label>
						<Input
							{...props}
							{...constraints}
							type="number"
							min={1}
							bind:value={$formData.durationMinutes}
						/>
					{/snippet}
				</Form.Control>
				<Form.FieldErrors />
			{/snippet}
		</Form.Field>

		<Form.Field {form} name="price">
			{#snippet children({ constraints })}
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>{m.admin_services_field_price()}</Form.Label>
						<Input
							{...props}
							{...constraints}
							type="number"
							min={0}
							step={0.01}
							bind:value={$formData.price}
						/>
					{/snippet}
				</Form.Control>
				<Form.Description>{m.admin_services_price_hint()}</Form.Description>
				<Form.FieldErrors />
			{/snippet}
		</Form.Field>
	</div>

	<Form.Field {form} name="sortOrder">
		{#snippet children({ constraints })}
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>{m.admin_services_field_sort_order()}</Form.Label>
					<Input
						{...props}
						{...constraints}
						type="number"
						min={0}
						bind:value={$formData.sortOrder}
					/>
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		{/snippet}
	</Form.Field>

	<div class="flex justify-end gap-2 pt-2">
		<Button type="submit" disabled={$submitting}>
			{#if $submitting}
				{m.admin_action_save()}…
			{:else}
				{m.admin_action_save()}
			{/if}
		</Button>
	</div>
</form>
