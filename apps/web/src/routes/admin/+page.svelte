<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import * as Card from '@repo/ui/components/ui/card';
	import ScissorsIcon from '@lucide/svelte/icons/scissors';
	import UsersIcon from '@lucide/svelte/icons/users';
	import ClockIcon from '@lucide/svelte/icons/clock';

	const sections = $derived([
		{
			href: '/admin/services',
			title: m.admin_nav_services(),
			description: m.admin_dashboard_services_desc(),
			icon: ScissorsIcon
		},
		{
			href: '/admin/staff',
			title: m.admin_nav_staff(),
			description: m.admin_dashboard_staff_desc(),
			icon: UsersIcon
		},
		{
			href: '/admin/hours',
			title: m.admin_nav_hours(),
			description: m.admin_dashboard_hours_desc(),
			icon: ClockIcon
		}
	]);
</script>

<svelte:head>
	<title>{m.admin_page_title_dashboard()}</title>
</svelte:head>

<div class="space-y-6">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">{m.admin_dashboard_welcome()}</h1>
		<p class="text-muted-foreground mt-1">{m.admin_dashboard_subtitle()}</p>
	</div>

	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
		{#each sections as section (section.href)}
			<a href={section.href} class="group">
				<Card.Root
					class="group-hover:border-primary/50 transition-colors"
				>
					<Card.Header class="flex flex-row items-center gap-3">
						<div
							class="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-lg"
						>
							<section.icon class="size-5" />
						</div>
						<div>
							<Card.Title>{section.title}</Card.Title>
							<Card.Description>{section.description}</Card.Description>
						</div>
					</Card.Header>
				</Card.Root>
			</a>
		{/each}
	</div>
</div>
