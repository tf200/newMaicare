<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import {
		LayoutDashboard,
		UsersRound,
		Calendar,
		CalendarCheck,
		Clock,
		X,
		ChevronDown,
		HeartHandshake,
		ArrowLeft,
		CircleUser,
		BadgeEuro
	} from 'lucide-svelte';
	import Tooltip from '$lib/components/ui/Tooltip.svelte';
	import PermissionGuard from '$lib/components/ui/PermissionGuard.svelte';
	import { m } from '$lib/paraglide/messages';
	import { localizeHref, deLocalizeUrl } from '$lib/paraglide/runtime';
	import { slide } from 'svelte/transition';
	import { sidebarState } from '$lib/state/sidebar.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';

	interface NavItem {
		label: string;
		href?: string;
		icon: typeof LayoutDashboard;
		permission?: string;
		anyOf?: string[];
		children?: { label: string; href: string; permission?: string }[];
	}

	const defaultItems: NavItem[] = [
		{
			label: m.dashboard(),
			href: '/dashboard',
			icon: LayoutDashboard,
			permission: 'DASHBOARD.VIEW'
		},
		{ label: m.clients(), href: '/clients', icon: UsersRound, permission: 'CLIENT.VIEW' },
		{
			label: m.calendar(),
			href: '/calendar',
			icon: Calendar,
			permission: PERMISSIONS.APPOINTMENT.VIEW
		},
		{
			label: m.employees(),
			href: '/employees',
			icon: CircleUser,
			permission: 'EMPLOYEE.VIEW'
		},
		{
			label: m.appointments(),
			href: '/appointments',
			icon: CalendarCheck,
			permission: 'DASHBOARD.VIEW'
		},
		{
			label: m.schedules(),
			href: '/schedules',
			icon: Clock,
			permission: 'DASHBOARD.VIEW'
		},
		{
			label: m.care_coordination(),
			icon: HeartHandshake,
			anyOf: [
				PERMISSIONS.CARE_COORDINATION.VIEW,
				PERMISSIONS.CONTRACT.VIEW,
				PERMISSIONS.CLIENT.EVALUATION_VIEW,
				PERMISSIONS.CLIENT.INCIDENT_VIEW
			],
			children: [
				{
					label: m.organization(),
					href: '/organization',
					permission: PERMISSIONS.ORGANISATION.VIEW
				},
				{
					label: m.contracts(),
					href: '/contracts',
					permission: PERMISSIONS.CONTRACT.VIEW
				},
				{ label: m.senders(), href: '/senders', permission: 'SENDER.VIEW' },
				{
					label: m.registrations(),
					href: '/registrations',
					permission: PERMISSIONS.REGISTRATION_FORM.VIEW
				},
				{
					label: m.intake(),
					href: '/intakes',
					permission: PERMISSIONS.INTAKE_FORM.VIEW
				},
				{
					label: m.waiting_for_selection(),
					href: '/waiting-list',
					permission: PERMISSIONS.CLIENT.VIEW
				},
				{
					label: m.in_care(),
					href: '/in-care',
					permission: PERMISSIONS.CLIENT.VIEW
				},
				{
					label: m.evaluations(),
					href: '/evaluations',
					permission: PERMISSIONS.CLIENT.EVALUATION_VIEW
				},
				{
					label: m.incidents(),
					href: '/incidents',
					permission: PERMISSIONS.CLIENT.INCIDENT_VIEW
				}
			]
		},
		{
			label: m.finances(),
			icon: BadgeEuro,
			permission: 'FINANCE.VIEW',
			children: [
				{
					label: m.invoices(),
					href: '/finances/invoices',
					permission: 'INVOICE.VIEW'
				}
			]
		}
	];

	// localizeHref adds the locale prefix that resolve() alone would drop.
	function navigate(href: string) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(localizeHref(href));
	}

	const items = $derived(sidebarState.scopedConfig?.items ?? defaultItems);
	const title = $derived(sidebarState.scopedConfig?.title);

	let { collapsed = $bindable(false), mobileOpen = $bindable(false) } = $props();

	let expandedItems = $state<Record<string, boolean>>({
		[m.care_coordination()]: true,
		[m.finances()]: true
	});

	const toggleExpand = (label: string) => {
		if (collapsed) return;
		expandedItems[label] = !expandedItems[label];
	};

	const transitionClass = 'transition-all duration-300 ease-in-out';

	const baseItem = `group relative flex h-9 w-full items-center gap-3 rounded-control px-2.5 text-sm font-medium ${transitionClass} active:scale-95 outline-none focus-visible:ring-2 focus-visible:ring-white/30`;

	const activeItem = 'bg-white/15 text-white';

	const inactiveItem = 'text-white/80 hover:bg-white/10 hover:text-white';

	const normalizePath = (path: string) =>
		path !== '/' && path.endsWith('/') ? path.slice(0, -1) : path;

	const isActive = (href: string, exact = false) => {
		const path = normalizePath(deLocalizeUrl(page.url).pathname);
		const normalizedHref = normalizePath(href);
		if (exact) return path === normalizedHref;
		return path === normalizedHref || path.startsWith(`${normalizedHref}/`);
	};

	const isItemActive = (item: NavItem) => {
		const exact = !!sidebarState.scopedConfig;
		if (item.href && isActive(item.href, exact)) return true;
		if (item.children) {
			return item.children.some((child) => isActive(child.href, exact));
		}
		return false;
	};

	const getActiveChildHref = (item: NavItem) => {
		if (!item.children) return null;
		const path = normalizePath(deLocalizeUrl(page.url).pathname);
		let activeHref: string | null = null;
		for (const child of item.children) {
			const childHref = normalizePath(child.href);
			if (path === childHref || path.startsWith(`${childHref}/`)) {
				if (!activeHref || child.href.length > activeHref.length) {
					activeHref = child.href;
				}
			}
		}
		return activeHref;
	};
</script>

<!-- Mobile Backdrop -->
<div
	class="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm transition-opacity duration-300 lg:hidden"
	class:opacity-0={!mobileOpen}
	class:pointer-events-none={!mobileOpen}
	onclick={() => (mobileOpen = false)}
	aria-hidden={!mobileOpen}
></div>

<!-- Sidebar Container -->
<!-- Docked to the left edge, full height: 232px (w-sidebar), 64px when collapsed. -->
<aside
	class="fixed inset-y-0 left-0 z-50 flex w-sidebar flex-col bg-sidebar {transitionClass}"
	class:translate-x-0={mobileOpen}
	class:-translate-x-full={!mobileOpen}
	class:lg:translate-x-0={true}
	class:lg:w-16={collapsed}
>
	<!-- Header -->
	<div class="flex h-topbar shrink-0 items-center justify-between border-b border-white/10 px-3.5">
		<button
			onclick={() => navigate('/dashboard')}
			class="group flex items-center gap-3 overflow-hidden outline-none"
		>
			<!-- Logo Icon -->
			<div
				class="flex h-9 w-9 shrink-0 items-center justify-center transition-transform duration-300 group-hover:scale-105 group-active:scale-95"
			>
				<img
					src="/maicare-mark.svg"
					alt="MaiCare"
					class="h-8 w-8 object-contain brightness-0 invert"
					loading="eager"
				/>
			</div>

			<!-- Logo Text -->
			<span
				class="text-base font-bold tracking-tight whitespace-nowrap text-white {transitionClass}"
				class:opacity-0={collapsed}
				class:w-0={collapsed}
				class:translate-x-[-10px]={collapsed}
			>
				<span class="block leading-none">MAICARE</span>
				<span class="mt-1 block text-[0.52rem] font-medium tracking-[0.32em] text-white/70"
					>SOLUTIONS</span
				>
			</span>
		</button>

		<!-- Mobile Close Button -->
		<button
			onclick={() => (mobileOpen = false)}
			class="flex h-8 w-8 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white lg:hidden"
		>
			<X class="h-5 w-5" />
		</button>
	</div>

	<!-- Navigation -->
	<div class="scrollarea flex-1 overflow-x-hidden overflow-y-auto px-3 py-4">
		{#if sidebarState.scopedConfig}
			<div class="mb-4 space-y-3" transition:slide={{ duration: 300 }}>
				<!-- Back Button -->
				<button
					onclick={() => {
						sidebarState.clearScopedSidebar();
						navigate('/clients');
					}}
					class="group flex w-full items-center gap-2 rounded-control px-2.5 py-1.5 text-[13px] font-medium text-white/80 transition-all hover:bg-white/10 hover:text-white active:scale-95"
					class:justify-center={collapsed}
				>
					<ArrowLeft class="h-4 w-4 shrink-0 transition-transform group-hover:-translate-x-0.5" />
					{#if !collapsed}
						<span>{m.back()}</span>
					{/if}
				</button>

				<!-- Client Info Card -->
				<div
					class="flex items-center gap-2.5 rounded-control bg-white/10 p-2 transition-all duration-300"
					class:p-1={collapsed}
					class:justify-center={collapsed}
				>
					<div
						class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/20 text-xs font-semibold text-white transition-transform duration-300"
					>
						{sidebarState.scopedConfig.initials || 'CP'}
					</div>
					{#if !collapsed}
						<div class="flex flex-1 flex-col overflow-hidden">
							<span class="text-xs leading-none text-white/60">
								{m.client()}
							</span>
							<span class="mt-0.5 truncate text-sm font-semibold text-white">
								{title || m.client_profile()}
							</span>
						</div>
					{/if}
				</div>
			</div>

			<!-- Separator -->
			<div class="mb-4 border-b border-white/10"></div>
		{:else if title && !collapsed}
			<div class="mb-4 px-3" transition:slide={{ duration: 300 }}>
				<h2 class="text-xs font-medium text-white/60">
					{title}
				</h2>
			</div>
		{/if}
		<nav class="space-y-0.5">
			{#each items as item (item.label)}
				{@const active = isItemActive(item)}
				{@const hasChildren = item.children && item.children.length > 0}
				{@const isExpanded = expandedItems[item.label] || (hasChildren && active && !collapsed)}
				{@const activeChildHref = hasChildren ? getActiveChildHref(item) : null}

				<PermissionGuard permission={item.permission} anyOf={item.anyOf}>
					<div class="space-y-0.5">
						<Tooltip content={item.label} position="right" disabled={!collapsed}>
							<button
								onclick={() => {
									if (hasChildren) {
										toggleExpand(item.label);
									} else if (item.href) {
										navigate(item.href);
									}
								}}
								class="{baseItem} {active ? activeItem : inactiveItem}"
								aria-current={active && !hasChildren ? 'page' : undefined}
							>
								<item.icon
									class="h-[18px] w-[18px] shrink-0 transition-colors duration-300 {active
										? 'text-white'
										: 'text-white/60 group-hover:text-white/80'}"
								/>

								<span
									class="flex-1 overflow-hidden text-left whitespace-nowrap {transitionClass}"
									class:opacity-0={collapsed}
									class:w-0={collapsed}
									class:translate-x-[-10px]={collapsed}
								>
									{item.label}
								</span>

								{#if hasChildren && !collapsed}
									<ChevronDown
										class="h-4 w-4 transition-transform duration-300 {isExpanded
											? 'rotate-180'
											: ''}"
									/>
								{/if}
							</button>
						</Tooltip>

						{#if hasChildren && isExpanded && !collapsed}
							<div
								class="ml-[30px] space-y-0.5 border-l border-white/15 pl-2"
								transition:slide={{ duration: 300 }}
							>
								{#each item.children as child (child.label)}
									<PermissionGuard permission={child.permission}>
										{@const childActive = activeChildHref === child.href}
										<button
											onclick={() => navigate(child.href)}
											class="group flex h-8 w-full items-center rounded-lg px-2.5 text-[13px] font-medium {transitionClass} outline-none focus-visible:ring-2 focus-visible:ring-white/30 active:scale-95
										{childActive ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}"
										>
											{child.label}
										</button>
									</PermissionGuard>
								{/each}
							</div>
						{/if}
					</div>
				</PermissionGuard>
			{/each}
		</nav>
	</div>
</aside>

<style>
	.scrollarea::-webkit-scrollbar {
		width: 4px;
	}
	.scrollarea::-webkit-scrollbar-track {
		background: transparent;
	}
	.scrollarea::-webkit-scrollbar-thumb {
		background: rgba(255, 255, 255, 0.2);
		border-radius: 999px;
	}
	.scrollarea::-webkit-scrollbar-thumb:hover {
		background: rgba(255, 255, 255, 0.35);
	}
	.scrollarea {
		scrollbar-width: thin;
		scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
	}
</style>
