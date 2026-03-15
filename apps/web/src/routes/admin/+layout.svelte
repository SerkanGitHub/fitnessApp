<script lang="ts">
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import { Toaster } from '@repo/ui/components/ui/sonner';
	import * as Sidebar from '@repo/ui/components/ui/sidebar';
	import ScissorsIcon from '@lucide/svelte/icons/scissors';
	import UsersIcon from '@lucide/svelte/icons/users';
	import UsersRoundIcon from '@lucide/svelte/icons/users-round';
	import ClockIcon from '@lucide/svelte/icons/clock';
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import LayoutDashboardIcon from '@lucide/svelte/icons/layout-dashboard';
	import SettingsIcon from '@lucide/svelte/icons/settings';

	let { data, children } = $props();

	const navItems = $derived([
		{
			href: '/admin',
			label: m.admin_nav_dashboard(),
			icon: LayoutDashboardIcon,
			exact: true
		},
		{
			href: '/admin/services',
			label: m.admin_nav_services(),
			icon: ScissorsIcon,
			exact: false
		},
		{
			href: '/admin/staff',
			label: m.admin_nav_staff(),
			icon: UsersIcon,
			exact: false
		},
		{
			href: '/admin/hours',
			label: m.admin_nav_hours(),
			icon: ClockIcon,
			exact: false
		},
		{
			href: '/admin/appointments',
			label: m.admin_nav_appointments(),
			icon: CalendarDaysIcon,
			exact: false

		},
		{
			href: '/admin/customers',
			label: m.admin_nav_customers(),
			icon: UsersRoundIcon,
			exact: false
		},
		{
			href: '/admin/settings',
			label: m.admin_nav_settings(),
			icon: SettingsIcon,
			exact: false
		}
	]);

	function isActive(href: string, exact: boolean): boolean {
		if (exact) return page.url.pathname === href;
		return page.url.pathname.startsWith(href);
	}
</script>

<Sidebar.Provider>
	<Sidebar.Root>
		<Sidebar.Header>
			<div class="flex items-center gap-2 px-2 py-1.5">
				<div
					class="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-md text-xs font-bold"
				>
					CT
				</div>
				<span class="text-sm font-semibold tracking-tight">
					{m.admin_brand_name()}
				</span>
			</div>
		</Sidebar.Header>

		<Sidebar.Content>
			<Sidebar.Group>
				<Sidebar.GroupLabel>{m.admin_nav_group_label()}</Sidebar.GroupLabel>
				<Sidebar.GroupContent>
					<Sidebar.Menu>
						{#each navItems as item (item.href)}
							<Sidebar.MenuItem>
								<Sidebar.MenuButton
									isActive={isActive(item.href, item.exact)}
									tooltipContent={item.label}
								>
									{#snippet child({ props })}
										<a href={item.href} {...props}>
											<item.icon />
											<span>{item.label}</span>
										</a>
									{/snippet}
								</Sidebar.MenuButton>
							</Sidebar.MenuItem>
						{/each}
					</Sidebar.Menu>
				</Sidebar.GroupContent>
			</Sidebar.Group>
		</Sidebar.Content>

		<Sidebar.Footer>
			<div class="text-muted-foreground px-2 py-1.5 text-xs">
				{data.tenantName}
			</div>
		</Sidebar.Footer>

		<Sidebar.Rail />
	</Sidebar.Root>

	<Sidebar.Inset>
		<header
			class="bg-background/95 supports-[backdrop-filter]:bg-background/60 sticky top-0 z-20 flex h-14 items-center gap-2 border-b px-4 backdrop-blur"
		>
			<Sidebar.Trigger class="-ml-1" />
			<div class="text-muted-foreground text-sm font-medium">
				{m.admin_brand_name()}
			</div>
		</header>

		<main class="flex-1 p-4 md:p-6">
			{@render children()}
		</main>
	</Sidebar.Inset>
</Sidebar.Provider>

<Toaster richColors closeButton />
