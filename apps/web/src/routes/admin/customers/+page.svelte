<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { adminFetch } from '$lib/admin/api';
	import { Button } from '@repo/ui/components/ui/button';
	import { Badge } from '@repo/ui/components/ui/badge';
	import * as Table from '@repo/ui/components/ui/table';
	import * as AlertDialog from '@repo/ui/components/ui/alert-dialog';
	import { buttonVariants } from '@repo/ui/components/ui/button';
	import { cn } from '@repo/ui/utils';
	import { toast } from 'svelte-sonner';
	import UsersRoundIcon from '@lucide/svelte/icons/users-round';
	import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
	import LockIcon from '@lucide/svelte/icons/lock';
	import LockOpenIcon from '@lucide/svelte/icons/lock-open';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import ChevronUpIcon from '@lucide/svelte/icons/chevron-up';
	import EmptyState from '$lib/components/admin/EmptyState.svelte';
	import type { CustomerRow } from './+page';

	let { data } = $props();

	let customers = $state<CustomerRow[]>(data.customers);
	let noShowThreshold = $state(data.noShowThreshold);

	// Expanded row tracking
	let expandedIds = $state(new Set<string>());
	let noShowHistory = $state<Record<string, any[]>>({});

	// Reset dialog state
	let resetDialogOpen = $state(false);
	let resetTarget = $state<CustomerRow | null>(null);
	let resetClearOverride = $state(false);
	let resetLoading = $state(false);

	function toggleExpand(customerId: string) {
		const next = new Set(expandedIds);
		if (next.has(customerId)) {
			next.delete(customerId);
		} else {
			next.add(customerId);
			// Fetch no-show appointments if not already loaded
			if (!noShowHistory[customerId]) {
				fetchNoShowHistory(customerId);
			}
		}
		expandedIds = next;
	}

	async function fetchNoShowHistory(customerId: string) {
		try {
			const res = await adminFetch(
				`/api/appointments?customerId=${customerId}&status=no_show`,
				data.tenantId
			);
			const body = await res.json();
			if (res.ok) {
				noShowHistory = { ...noShowHistory, [customerId]: body.data ?? [] };
			}
		} catch {
			// Silently fail — history is supplementary
		}
	}

	function getStatusBadge(customer: CustomerRow): { label: string; classes: string } {
		if (customer.depositRequiredOverride) {
			return {
				label: m.admin_customers_status_blocked(),
				classes: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800'
			};
		}
		if (customer.noShowCount > 0) {
			return {
				label: m.admin_customers_status_warning(),
				classes: 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-800'
			};
		}
		return {
			label: m.admin_customers_status_good(),
			classes: 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800'
		};
	}

	function openReset(customer: CustomerRow, clearOverride: boolean) {
		resetTarget = customer;
		resetClearOverride = clearOverride;
		resetDialogOpen = true;
	}

	async function handleResetConfirm() {
		if (!resetTarget) return;

		resetLoading = true;
		try {
			const res = await adminFetch(
				`/api/customers/${resetTarget.id}/reputation`,
				data.tenantId,
				{
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						clearOverride: resetClearOverride
					})
				}
			);
			if (!res.ok) {
				const body = await res.json().catch(() => ({ error: 'Unknown error' }));
				if (res.status === 404) {
					toast.error(m.admin_customers_reset_not_found());
				} else {
					toast.error(m.admin_toast_error({ message: body.error ?? `API error ${res.status}` }));
				}
				return;
			}
			toast.success(m.admin_customers_reset_success());
			await refetchCustomers();
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			toast.error(m.admin_toast_error({ message }));
		} finally {
			resetLoading = false;
			resetDialogOpen = false;
			resetTarget = null;
		}
	}

	async function refetchCustomers() {
		try {
			const res = await adminFetch('/api/customers', data.tenantId);
			const body = await res.json();
			if (res.ok) {
				customers = body.data;
				noShowThreshold = body.noShowThreshold;
				noShowHistory = {};
				expandedIds = new Set();
			}
		} catch {
			// Swallow — stale data is acceptable
		}
	}

	function formatDate(iso: string): string {
		const d = new Date(iso);
		return d.toLocaleDateString('de-DE', {
			day: 'numeric',
			month: 'long',
			year: 'numeric'
		});
	}

	function formatDateTime(iso: string): string {
		const d = new Date(iso);
		return d.toLocaleDateString('de-DE', {
			day: 'numeric',
			month: 'short',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}
</script>

<div class="space-y-6">
	<!-- Page header -->
	<div>
		<h1 class="text-2xl font-bold tracking-tight">{m.admin_customers_title()}</h1>
		<p class="text-muted-foreground text-sm">{m.admin_customers_subtitle()}</p>
	</div>

	{#if customers.length === 0}
		<EmptyState
			icon={UsersRoundIcon}
			title={m.admin_customers_empty_title()}
			description={m.admin_customers_empty_description()}
		/>
	{:else}
		<div class="rounded-md border">
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head class="w-10"></Table.Head>
						<Table.Head>{m.admin_customers_col_name()}</Table.Head>
						<Table.Head>{m.admin_customers_col_phone()}</Table.Head>
						<Table.Head class="text-center">{m.admin_customers_col_no_show_count()}</Table.Head>
						<Table.Head>{m.admin_customers_col_status()}</Table.Head>
						<Table.Head class="text-right">{m.admin_customers_col_actions()}</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each customers as customer (customer.id)}
						{@const status = getStatusBadge(customer)}
						{@const isExpanded = expandedIds.has(customer.id)}
						{@const history = noShowHistory[customer.id]}
						<Table.Row
							class={cn('cursor-pointer transition-colors', isExpanded && 'bg-muted/50')}
							onclick={() => toggleExpand(customer.id)}
						>
							<Table.Cell class="w-10">
								{#if isExpanded}
									<ChevronUpIcon class="text-muted-foreground size-4" />
								{:else}
									<ChevronDownIcon class="text-muted-foreground size-4" />
								{/if}
							</Table.Cell>
							<Table.Cell class="font-medium">
								<div class="flex items-center gap-2">
									{customer.name}
									{#if customer.depositRequiredOverride}
										<LockIcon class="text-red-500 size-3.5" title={m.admin_customers_deposit_override_badge()} />
									{/if}
								</div>
							</Table.Cell>
							<Table.Cell class="text-muted-foreground">{customer.phone ?? '—'}</Table.Cell>
							<Table.Cell class="text-center">
								<span class={cn(
									'tabular-nums font-medium',
									customer.noShowCount >= noShowThreshold && 'text-red-600 dark:text-red-400',
									customer.noShowCount > 0 && customer.noShowCount < noShowThreshold && 'text-yellow-600 dark:text-yellow-400'
								)}>
									{customer.noShowCount}
								</span>
								<span class="text-muted-foreground text-xs">/ {noShowThreshold}</span>
							</Table.Cell>
							<Table.Cell>
								<Badge variant="outline" class={cn('text-xs', status.classes)}>
									{status.label}
								</Badge>
							</Table.Cell>
							<Table.Cell class="text-right">
								<div class="flex items-center justify-end gap-1" role="group" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()}>
									{#if customer.depositRequiredOverride}
										<Button
											variant="ghost"
											size="sm"
											class="text-xs h-7"
											title={m.admin_customers_remove_override()}
											onclick={() => openReset(customer, true)}
										>
											<LockOpenIcon class="mr-1 size-3.5" />
											{m.admin_customers_remove_override()}
										</Button>
									{/if}
									{#if customer.noShowCount > 0}
										<Button
											variant="ghost"
											size="sm"
											class="text-xs h-7"
											title={m.admin_customers_reset_button()}
											onclick={() => openReset(customer, false)}
										>
											<RotateCcwIcon class="mr-1 size-3.5" />
											{m.admin_customers_reset_button()}
										</Button>
									{/if}
								</div>
							</Table.Cell>
						</Table.Row>

						<!-- Expanded detail row -->
						{#if isExpanded}
							<Table.Row class="bg-muted/30 hover:bg-muted/30">
								<Table.Cell colspan={6} class="p-4">
									<div class="space-y-2">
										{#if customer.lastNoShowAt}
											<p class="text-muted-foreground text-xs">
												{m.admin_customers_last_no_show({ date: formatDate(customer.lastNoShowAt) })}
											</p>
										{/if}

										{#if history === undefined}
											<p class="text-muted-foreground text-xs italic">
												{m.admin_customers_loading_history()}
											</p>
										{:else if history.length === 0}
											<p class="text-muted-foreground text-xs">
												{m.admin_customers_no_history()}
											</p>
										{:else}
											<div class="space-y-1">
												<p class="text-xs font-medium">{m.admin_customers_history_title()}</p>
												{#each history as appt}
													<div class="text-muted-foreground flex items-center gap-3 text-xs">
														<span class="tabular-nums">{formatDateTime(appt.startTime)}</span>
														<span>{appt.customerName}</span>
													</div>
												{/each}
											</div>
										{/if}
									</div>
								</Table.Cell>
							</Table.Row>
						{/if}
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	{/if}
</div>

<!-- Reset Confirmation AlertDialog -->
<AlertDialog.Root bind:open={resetDialogOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>
				{resetClearOverride
					? m.admin_customers_remove_override_title()
					: m.admin_customers_reset_title()}
			</AlertDialog.Title>
			<AlertDialog.Description>
				{#if resetTarget}
					{resetClearOverride
						? m.admin_customers_remove_override_confirm({ customerName: resetTarget.name })
						: m.admin_customers_reset_confirm({ customerName: resetTarget.name })}
				{/if}
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>{m.admin_action_cancel()}</AlertDialog.Cancel>
			<AlertDialog.Action
				class={buttonVariants({ variant: 'default' })}
				onclick={handleResetConfirm}
				disabled={resetLoading}
			>
				{resetClearOverride
					? m.admin_customers_remove_override()
					: m.admin_customers_reset_button()}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
