<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { adminFetchJSON, adminFetch } from '$lib/admin/api';
	import { toast } from 'svelte-sonner';
	import { Button } from '@repo/ui/components/ui/button';
	import { Badge } from '@repo/ui/components/ui/badge';
	import * as Select from '@repo/ui/components/ui/select';
	import XIcon from '@lucide/svelte/icons/x';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import type { CapabilityRow, ServiceRow } from '../../routes/admin/staff/[id]/+page';

	interface Props {
		staffId: string;
		capabilities: CapabilityRow[];
		allServices: ServiceRow[];
		tenantId: string;
	}

	let { staffId, capabilities = $bindable(), allServices, tenantId }: Props = $props();

	let selectedServiceId = $state<string>('');
	let adding = $state(false);
	let removingId = $state<string | null>(null);

	/** Services that are active and not yet assigned */
	let availableServices = $derived(
		allServices.filter(
			(s) => s.active && !capabilities.some((c) => c.serviceId === s.id)
		)
	);

	async function addCapability() {
		if (!selectedServiceId) return;
		adding = true;

		try {
			const created = await adminFetchJSON<CapabilityRow>(
				`/api/staff/${staffId}/capabilities`,
				tenantId,
				{
					method: 'POST',
					body: JSON.stringify({ serviceId: selectedServiceId })
				}
			);
			// The API returns the capability without joined service, so build it
			const service = allServices.find((s) => s.id === selectedServiceId);
			if (service) {
				capabilities = [
					...capabilities,
					{
						...created,
						service: {
							id: service.id,
							name: service.name,
							durationMinutes: service.durationMinutes,
							price: service.price,
							active: service.active
						}
					}
				];
			}
			toast.success(m.admin_staff_detail_capability_added());
			selectedServiceId = '';
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			toast.error(m.admin_toast_error({ message }));
		} finally {
			adding = false;
		}
	}

	async function removeCapability(serviceId: string) {
		removingId = serviceId;

		try {
			await adminFetch(`/api/staff/${staffId}/capabilities`, tenantId, {
				method: 'DELETE',
				body: JSON.stringify({ serviceId })
			});
			capabilities = capabilities.filter((c) => c.serviceId !== serviceId);
			toast.success(m.admin_staff_detail_capability_removed());
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			toast.error(m.admin_toast_error({ message }));
		} finally {
			removingId = null;
		}
	}
</script>

<div class="space-y-4">
	<!-- Assigned capabilities as badges -->
	{#if capabilities.length > 0}
		<div class="flex flex-wrap gap-2">
			{#each capabilities as cap (cap.id)}
				<Badge variant="secondary" class="gap-1 py-1 pl-3 pr-1 text-sm">
					{cap.service.name}
					<button
						type="button"
						class="hover:bg-muted ml-1 rounded-full p-0.5 transition-colors"
						disabled={removingId === cap.serviceId}
						onclick={() => removeCapability(cap.serviceId)}
					>
						<XIcon class="size-3" />
						<span class="sr-only">{m.admin_staff_detail_capability_remove()}</span>
					</button>
				</Badge>
			{/each}
		</div>
	{:else}
		<p class="text-muted-foreground text-sm">{m.admin_staff_detail_no_capabilities()}</p>
	{/if}

	<!-- Add capability controls -->
	{#if availableServices.length > 0}
		<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
			<Select.Root type="single" bind:value={selectedServiceId}>
				<Select.Trigger class="w-full sm:w-[240px]">
					{#if selectedServiceId}
						{availableServices.find((s) => s.id === selectedServiceId)?.name ?? m.admin_staff_detail_capability_select()}
					{:else}
						{m.admin_staff_detail_capability_select()}
					{/if}
				</Select.Trigger>
				<Select.Content>
					{#each availableServices as service (service.id)}
						<Select.Item value={service.id} label={service.name} />
					{/each}
				</Select.Content>
			</Select.Root>
			<Button
				size="sm"
				disabled={!selectedServiceId || adding}
				onclick={addCapability}
			>
				<PlusIcon class="mr-1 size-4" />
				{m.admin_staff_detail_capability_add()}
			</Button>
		</div>
	{/if}
</div>
