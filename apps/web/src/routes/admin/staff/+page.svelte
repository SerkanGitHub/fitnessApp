<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { adminFetchJSON, adminFetch } from '$lib/admin/api';
	import { toast } from 'svelte-sonner';
	import { goto, invalidateAll } from '$app/navigation';
	import { Button } from '@repo/ui/components/ui/button';
	import { Badge } from '@repo/ui/components/ui/badge';
	import * as Table from '@repo/ui/components/ui/table';
	import * as Dialog from '@repo/ui/components/ui/dialog';
	import * as AlertDialog from '@repo/ui/components/ui/alert-dialog';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import PencilIcon from '@lucide/svelte/icons/pencil';
	import PowerIcon from '@lucide/svelte/icons/power';
	import PowerOffIcon from '@lucide/svelte/icons/power-off';
	import UsersIcon from '@lucide/svelte/icons/users';
	import StaffForm from '$lib/components/admin/StaffForm.svelte';
	import EmptyState from '$lib/components/admin/EmptyState.svelte';
	import type { StaffRow } from './+page';

	let { data } = $props();

	let createDialogOpen = $state(false);
	let editDialogOpen = $state(false);
	let deactivateDialogOpen = $state(false);
	let editingStaff = $state<StaffRow | undefined>(undefined);
	let deactivatingStaff = $state<StaffRow | undefined>(undefined);

	function openEdit(member: StaffRow, event: MouseEvent) {
		event.stopPropagation();
		editingStaff = member;
		editDialogOpen = true;
	}

	function openDeactivate(member: StaffRow, event: MouseEvent) {
		event.stopPropagation();
		deactivatingStaff = member;
		deactivateDialogOpen = true;
	}

	function handleReactivateClick(member: StaffRow, event: MouseEvent) {
		event.stopPropagation();
		handleReactivate(member);
	}

	function navigateToDetail(member: StaffRow) {
		goto(`/admin/staff/${member.id}`);
	}

	async function handleCreateSuccess() {
		createDialogOpen = false;
		await invalidateAll();
	}

	async function handleEditSuccess() {
		editDialogOpen = false;
		editingStaff = undefined;
		await invalidateAll();
	}

	async function handleDeactivate() {
		if (!deactivatingStaff) return;

		try {
			await adminFetch(`/api/staff/${deactivatingStaff.id}`, data.tenantId, {
				method: 'DELETE'
			});
			toast.success(m.admin_toast_delete_success());
			deactivateDialogOpen = false;
			deactivatingStaff = undefined;
			await invalidateAll();
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			toast.error(m.admin_toast_error({ message }));
		}
	}

	async function handleReactivate(member: StaffRow) {
		try {
			await adminFetchJSON(`/api/staff/${member.id}`, data.tenantId, {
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
			<h1 class="text-2xl font-bold tracking-tight">{m.admin_page_title_staff()}</h1>
			<p class="text-muted-foreground text-sm">{m.admin_staff_subtitle()}</p>
		</div>
		<Dialog.Root bind:open={createDialogOpen}>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>
						<PlusIcon class="mr-2 size-4" />
						{m.admin_staff_new()}
					</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content class="sm:max-w-lg">
				<Dialog.Header>
					<Dialog.Title>{m.admin_staff_new()}</Dialog.Title>
					<Dialog.Description>{m.admin_staff_create_description()}</Dialog.Description>
				</Dialog.Header>
				{#if createDialogOpen}
					<StaffForm mode="create" tenantId={data.tenantId} onSuccess={handleCreateSuccess} />
				{/if}
			</Dialog.Content>
		</Dialog.Root>
	</div>

	<!-- Table -->
	{#if data.staff.length === 0}
		<EmptyState
			icon={UsersIcon}
			title={m.admin_staff_empty()}
			actionLabel={m.admin_staff_new()}
			onAction={() => (createDialogOpen = true)}
		/>
	{:else}
		<div class="overflow-x-auto rounded-md border">
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head>{m.admin_staff_col_name()}</Table.Head>
						<Table.Head>{m.admin_staff_col_email()}</Table.Head>
						<Table.Head>{m.admin_staff_col_phone()}</Table.Head>
						<Table.Head>{m.admin_staff_col_status()}</Table.Head>
						<Table.Head class="text-right">{m.admin_staff_col_actions()}</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each data.staff as member (member.id)}
						<Table.Row
							class="cursor-pointer {member.active ? '' : 'opacity-60'}"
							onclick={() => navigateToDetail(member)}
						>
							<Table.Cell>
								<span class="font-medium">{member.name}</span>
							</Table.Cell>
							<Table.Cell>
								{member.email ?? '—'}
							</Table.Cell>
							<Table.Cell>
								{member.phone ?? '—'}
							</Table.Cell>
							<Table.Cell>
								{#if member.active}
									<Badge variant="default">{m.admin_status_active()}</Badge>
								{:else}
									<Badge variant="secondary">{m.admin_status_inactive()}</Badge>
								{/if}
							</Table.Cell>
							<Table.Cell class="text-right">
								<div class="flex items-center justify-end gap-1">
									<Button variant="ghost" size="icon" onclick={(e) => openEdit(member, e)}>
										<PencilIcon class="size-4" />
										<span class="sr-only">{m.admin_action_edit()}</span>
									</Button>
									{#if member.active}
										<Button
											variant="ghost"
											size="icon"
											onclick={(e) => openDeactivate(member, e)}
										>
											<PowerOffIcon class="size-4" />
											<span class="sr-only">{m.admin_action_deactivate()}</span>
										</Button>
									{:else}
										<Button
											variant="ghost"
											size="icon"
											onclick={(e) => handleReactivateClick(member, e)}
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
				<Dialog.Title>{m.admin_staff_edit()}</Dialog.Title>
				<Dialog.Description>{m.admin_staff_edit_description()}</Dialog.Description>
			</Dialog.Header>
			{#if editDialogOpen && editingStaff}
				<StaffForm
					mode="edit"
					initialData={editingStaff}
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
					{m.admin_staff_deactivate_confirm({ name: deactivatingStaff?.name ?? '' })}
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
