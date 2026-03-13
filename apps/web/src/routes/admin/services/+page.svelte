<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { adminFetchJSON, adminFetch } from '$lib/admin/api';
	import { toast } from 'svelte-sonner';
	import { invalidateAll } from '$app/navigation';
	import { Button } from '@repo/ui/components/ui/button';
	import { Badge } from '@repo/ui/components/ui/badge';
	import * as Table from '@repo/ui/components/ui/table';
	import * as Dialog from '@repo/ui/components/ui/dialog';
	import * as AlertDialog from '@repo/ui/components/ui/alert-dialog';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import PencilIcon from '@lucide/svelte/icons/pencil';
	import PowerIcon from '@lucide/svelte/icons/power';
	import PowerOffIcon from '@lucide/svelte/icons/power-off';
	import ScissorsIcon from '@lucide/svelte/icons/scissors';
	import ServiceForm from '$lib/components/admin/ServiceForm.svelte';
	import EmptyState from '$lib/components/admin/EmptyState.svelte';
	import type { ServiceRow } from './+page';

	let { data } = $props();

	let createDialogOpen = $state(false);
	let editDialogOpen = $state(false);
	let deactivateDialogOpen = $state(false);
	let editingService = $state<ServiceRow | undefined>(undefined);
	let deactivatingService = $state<ServiceRow | undefined>(undefined);

	function formatPrice(cents: number, currency: string): string {
		return new Intl.NumberFormat('de-DE', {
			style: 'currency',
			currency
		}).format(cents / 100);
	}

	function formatDuration(minutes: number): string {
		return `${minutes} Min.`;
	}

	function openEdit(service: ServiceRow) {
		editingService = service;
		editDialogOpen = true;
	}

	function openDeactivate(service: ServiceRow) {
		deactivatingService = service;
		deactivateDialogOpen = true;
	}

	async function handleCreateSuccess() {
		createDialogOpen = false;
		await invalidateAll();
	}

	async function handleEditSuccess() {
		editDialogOpen = false;
		editingService = undefined;
		await invalidateAll();
	}

	async function handleDeactivate() {
		if (!deactivatingService) return;

		try {
			await adminFetch(`/api/services/${deactivatingService.id}`, data.tenantId, {
				method: 'DELETE'
			});
			toast.success(m.admin_toast_delete_success());
			deactivateDialogOpen = false;
			deactivatingService = undefined;
			await invalidateAll();
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			toast.error(m.admin_toast_error({ message }));
		}
	}

	async function handleReactivate(service: ServiceRow) {
		try {
			await adminFetchJSON(`/api/services/${service.id}`, data.tenantId, {
				method: 'PUT',
				body: JSON.stringify({ active: true })
			});
			toast.success(m.admin_toast_update_success());
			await invalidateAll();
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			toast.error(m.admin_toast_error({ message }));
		}
	}
</script>

<div class="space-y-6">
	<!-- Header -->
	<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<h1 class="text-2xl font-bold tracking-tight">{m.admin_page_title_services()}</h1>
			<p class="text-muted-foreground text-sm">{m.admin_services_subtitle()}</p>
		</div>
		<Dialog.Root bind:open={createDialogOpen}>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>
						<PlusIcon class="mr-2 size-4" />
						{m.admin_services_new()}
					</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content class="sm:max-w-lg">
				<Dialog.Header>
					<Dialog.Title>{m.admin_services_new()}</Dialog.Title>
					<Dialog.Description>{m.admin_services_create_description()}</Dialog.Description>
				</Dialog.Header>
				{#if createDialogOpen}
					<ServiceForm mode="create" tenantId={data.tenantId} onSuccess={handleCreateSuccess} />
				{/if}
			</Dialog.Content>
		</Dialog.Root>
	</div>

	<!-- Table -->
	{#if data.services.length === 0}
		<EmptyState
			icon={ScissorsIcon}
			title={m.admin_services_empty()}
			actionLabel={m.admin_services_new()}
			onAction={() => (createDialogOpen = true)}
		/>
	{:else}
		<div class="overflow-x-auto rounded-md border">
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head>{m.admin_services_col_name()}</Table.Head>
						<Table.Head>{m.admin_services_col_duration()}</Table.Head>
						<Table.Head>{m.admin_services_col_price()}</Table.Head>
						<Table.Head>{m.admin_services_col_status()}</Table.Head>
						<Table.Head class="text-right">{m.admin_services_col_actions()}</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each data.services as service (service.id)}
						<Table.Row class={service.active ? '' : 'opacity-60'}>
							<Table.Cell>
								<div>
									<span class="font-medium">{service.name}</span>
									{#if service.description}
										<p class="text-muted-foreground text-xs">{service.description}</p>
									{/if}
								</div>
							</Table.Cell>
							<Table.Cell>{formatDuration(service.durationMinutes)}</Table.Cell>
							<Table.Cell>{formatPrice(service.price, service.currency)}</Table.Cell>
							<Table.Cell>
								{#if service.active}
									<Badge variant="default">{m.admin_status_active()}</Badge>
								{:else}
									<Badge variant="secondary">{m.admin_status_inactive()}</Badge>
								{/if}
							</Table.Cell>
							<Table.Cell class="text-right">
								<div class="flex items-center justify-end gap-1">
									<Button variant="ghost" size="icon" onclick={() => openEdit(service)}>
										<PencilIcon class="size-4" />
										<span class="sr-only">{m.admin_action_edit()}</span>
									</Button>
									{#if service.active}
										<Button
											variant="ghost"
											size="icon"
											onclick={() => openDeactivate(service)}
										>
											<PowerOffIcon class="size-4" />
											<span class="sr-only">{m.admin_action_deactivate()}</span>
										</Button>
									{:else}
										<Button
											variant="ghost"
											size="icon"
											onclick={() => handleReactivate(service)}
										>
											<PowerIcon class="size-4" />
											<span class="sr-only">{m.admin_action_reactivate()}</span>
										</Button>
									{/if}
								</div>
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	{/if}

	<!-- Edit Dialog -->
	<Dialog.Root bind:open={editDialogOpen}>
		<Dialog.Content class="sm:max-w-lg">
			<Dialog.Header>
				<Dialog.Title>{m.admin_services_edit()}</Dialog.Title>
				<Dialog.Description>{m.admin_services_edit_description()}</Dialog.Description>
			</Dialog.Header>
			{#if editDialogOpen && editingService}
				<ServiceForm
					mode="edit"
					initialData={editingService}
					tenantId={data.tenantId}
					onSuccess={handleEditSuccess}
				/>
			{/if}
		</Dialog.Content>
	</Dialog.Root>

	<!-- Deactivate Confirmation -->
	<AlertDialog.Root bind:open={deactivateDialogOpen}>
		<AlertDialog.Content>
			<AlertDialog.Header>
				<AlertDialog.Title>{m.admin_action_confirm_deactivate()}</AlertDialog.Title>
				<AlertDialog.Description>
					{m.admin_services_deactivate_confirm({ name: deactivatingService?.name ?? '' })}
				</AlertDialog.Description>
			</AlertDialog.Header>
			<AlertDialog.Footer>
				<AlertDialog.Cancel>{m.admin_action_cancel()}</AlertDialog.Cancel>
				<AlertDialog.Action onclick={handleDeactivate}>
					{m.admin_action_deactivate()}
				</AlertDialog.Action>
			</AlertDialog.Footer>
		</AlertDialog.Content>
	</AlertDialog.Root>
</div>
