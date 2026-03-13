<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { goto } from '$app/navigation';
	import { Button } from '@repo/ui/components/ui/button';
	import { Badge } from '@repo/ui/components/ui/badge';
	import * as Card from '@repo/ui/components/ui/card';
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import CapabilityManager from '$lib/components/admin/CapabilityManager.svelte';
	import ShiftEditor from '$lib/components/admin/ShiftEditor.svelte';
	import type { CapabilityRow, ShiftRow, ServiceRow } from './+page';
	import type { StaffRow } from '../+page';

	let { data } = $props();

	let capabilities = $state<CapabilityRow[]>(data.capabilities);
	let shifts = $state<ShiftRow[]>(data.shifts);

	function goBack() {
		goto('/admin/staff');
	}
</script>

{#if data.staff}
	{@const staff = data.staff}
	<div class="space-y-6">
		<!-- Header -->
		<div class="flex items-center gap-4">
			<Button variant="ghost" size="icon" onclick={goBack}>
				<ArrowLeftIcon class="size-4" />
				<span class="sr-only">{m.admin_staff_detail_back()}</span>
			</Button>
			<div>
				<h1 class="text-2xl font-bold tracking-tight">{staff.name}</h1>
				<div class="text-muted-foreground flex items-center gap-2 text-sm">
					{#if staff.email}
						<span>{staff.email}</span>
					{/if}
					{#if staff.email && staff.phone}
						<span>·</span>
					{/if}
					{#if staff.phone}
						<span>{staff.phone}</span>
					{/if}
					{#if !staff.active}
						<Badge variant="secondary">{m.admin_status_inactive()}</Badge>
					{/if}
				</div>
			</div>
		</div>

		<!-- Capabilities Section -->
		<Card.Root>
			<Card.Header>
				<Card.Title>{m.admin_staff_detail_capabilities_title()}</Card.Title>
				<Card.Description>{m.admin_staff_detail_capabilities_description()}</Card.Description>
			</Card.Header>
			<Card.Content>
				<CapabilityManager
					staffId={staff.id}
					bind:capabilities
					allServices={data.services}
					tenantId={data.tenantId}
				/>
			</Card.Content>
		</Card.Root>

		<!-- Shifts Section -->
		<Card.Root>
			<Card.Header>
				<Card.Title>{m.admin_staff_detail_shifts_title()}</Card.Title>
				<Card.Description>{m.admin_staff_detail_shifts_description()}</Card.Description>
			</Card.Header>
			<Card.Content>
				<ShiftEditor
					staffId={staff.id}
					bind:shifts
					tenantId={data.tenantId}
				/>
			</Card.Content>
		</Card.Root>
	</div>
{/if}
