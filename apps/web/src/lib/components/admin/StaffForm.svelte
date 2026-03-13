<script lang="ts">
	import { defaults, superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { createStaffSchema, updateStaffSchema } from '$lib/validation/schemas';
	import { adminFetchJSON } from '$lib/admin/api';
	import { toast } from 'svelte-sonner';
	import { m } from '$lib/paraglide/messages';
	import * as Form from '@repo/ui/components/ui/form';
	import { Input } from '@repo/ui/components/ui/input';
	import { Button } from '@repo/ui/components/ui/button';
	import type { StaffRow } from '../../routes/admin/staff/+page';

	interface Props {
		mode: 'create' | 'edit';
		initialData?: StaffRow;
		tenantId: string;
		onSuccess: () => void;
	}

	let { mode, initialData, tenantId, onSuccess }: Props = $props();

	const schema = mode === 'create' ? createStaffSchema : updateStaffSchema;

	const initialFormData = initialData
		? {
				name: initialData.name,
				email: initialData.email ?? '',
				phone: initialData.phone ?? '',
				sortOrder: initialData.sortOrder
			}
		: {
				name: '',
				email: '',
				phone: '',
				sortOrder: 0
			};

	const form = superForm(defaults(initialFormData, zod4Client(schema)), {
		SPA: true,
		validators: zod4Client(schema),
		onUpdate: async ({ form: formResult }) => {
			if (!formResult.valid) return;

			const payload = {
				...formResult.data,
				email: formResult.data.email || undefined,
				phone: formResult.data.phone || undefined,
				sortOrder: formResult.data.sortOrder ?? 0
			};

			try {
				if (mode === 'create') {
					await adminFetchJSON('/api/staff', tenantId, {
						method: 'POST',
						body: JSON.stringify(payload)
					});
					toast.success(m.admin_toast_create_success());
				} else if (initialData) {
					await adminFetchJSON(`/api/staff/${initialData.id}`, tenantId, {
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
					<Form.Label>{m.admin_staff_field_name()}</Form.Label>
					<Input {...props} {...constraints} bind:value={$formData.name} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		{/snippet}
	</Form.Field>

	<Form.Field {form} name="email">
		{#snippet children({ constraints })}
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>{m.admin_staff_field_email()}</Form.Label>
					<Input {...props} {...constraints} type="email" bind:value={$formData.email} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		{/snippet}
	</Form.Field>

	<Form.Field {form} name="phone">
		{#snippet children({ constraints })}
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>{m.admin_staff_field_phone()}</Form.Label>
					<Input {...props} {...constraints} type="tel" bind:value={$formData.phone} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		{/snippet}
	</Form.Field>

	<Form.Field {form} name="sortOrder">
		{#snippet children({ constraints })}
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>{m.admin_staff_field_sort_order()}</Form.Label>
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
