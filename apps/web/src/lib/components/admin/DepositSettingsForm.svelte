<script lang="ts">
	import { defaults, superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { z } from 'zod';
	import { adminFetchJSON } from '$lib/admin/api';
	import { toast } from 'svelte-sonner';
	import { m } from '$lib/paraglide/messages';
	import * as Form from '@repo/ui/components/ui/form';
	import { Input } from '@repo/ui/components/ui/input';
	import { Switch } from '@repo/ui/components/ui/switch';
	import { Button } from '@repo/ui/components/ui/button';

	/**
	 * Form-level schema: works in EUR (float) for deposit amount,
	 * converted to cents on submit to match the API's depositSettingsSchema.
	 */
	const depositFormSchema = z.object({
		depositRequired: z.boolean(),
		depositAmountEur: z.number().min(0.5),
		cancellationCutoffHours: z.int().min(1)
	});

	interface DepositSettings {
		depositAmountCents: number;
		cancellationCutoffHours: number;
		depositRequired: boolean;
	}

	interface Props {
		initialData: DepositSettings;
		tenantId: string;
	}

	let { initialData, tenantId }: Props = $props();

	const form = superForm(
		defaults(
			{
				depositRequired: initialData.depositRequired,
				depositAmountEur: initialData.depositAmountCents / 100,
				cancellationCutoffHours: initialData.cancellationCutoffHours
			},
			zod4Client(depositFormSchema)
		),
		{
			SPA: true,
			validators: zod4Client(depositFormSchema),
			onUpdate: async ({ form: formResult }) => {
				if (!formResult.valid) return;

				const payload = {
					depositRequired: formResult.data.depositRequired,
					depositAmountCents: Math.round(formResult.data.depositAmountEur * 100),
					cancellationCutoffHours: formResult.data.cancellationCutoffHours
				};

				try {
					await adminFetchJSON('/api/tenants/settings', tenantId, {
						method: 'PUT',
						body: JSON.stringify(payload)
					});
					toast.success(m.admin_toast_update_success());
				} catch (err) {
					const message = err instanceof Error ? err.message : String(err);
					toast.error(m.admin_toast_error({ message }));
				}
			}
		}
	);

	const { form: formData, enhance, submitting } = form;
</script>

<form method="POST" use:enhance class="space-y-6">
	<Form.Field {form} name="depositRequired">
		{#snippet children()}
			<Form.Control>
				{#snippet children({ props })}
					<div class="flex items-center justify-between rounded-lg border p-4">
						<div class="space-y-0.5">
							<Form.Label class="text-base">{m.admin_settings_deposit_required()}</Form.Label>
							<Form.Description>
								{m.admin_settings_deposit_required_description()}
							</Form.Description>
						</div>
						<Switch {...props} bind:checked={$formData.depositRequired} />
					</div>
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		{/snippet}
	</Form.Field>

	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
		<Form.Field {form} name="depositAmountEur">
			{#snippet children({ constraints })}
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>{m.admin_settings_deposit_amount()}</Form.Label>
						<Input
							{...props}
							{...constraints}
							type="number"
							min={0.5}
							step={0.01}
							bind:value={$formData.depositAmountEur}
						/>
					{/snippet}
				</Form.Control>
				<Form.Description>{m.admin_settings_deposit_amount_hint()}</Form.Description>
				<Form.FieldErrors />
			{/snippet}
		</Form.Field>

		<Form.Field {form} name="cancellationCutoffHours">
			{#snippet children({ constraints })}
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>{m.admin_settings_cancellation_cutoff()}</Form.Label>
						<Input
							{...props}
							{...constraints}
							type="number"
							min={1}
							bind:value={$formData.cancellationCutoffHours}
						/>
					{/snippet}
				</Form.Control>
				<Form.Description>{m.admin_settings_cancellation_cutoff_hint()}</Form.Description>
				<Form.FieldErrors />
			{/snippet}
		</Form.Field>
	</div>

	<div class="flex justify-end pt-2">
		<Button type="submit" disabled={$submitting}>
			{#if $submitting}
				{m.admin_action_save()}…
			{:else}
				{m.admin_action_save()}
			{/if}
		</Button>
	</div>
</form>
