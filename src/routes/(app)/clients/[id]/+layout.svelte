<script lang="ts">
	import type { LayoutProps } from './$types';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import TabNav, { type TabNavItem } from '$lib/components/ui/TabNav.svelte';
	import {
		ClipboardList,
		IdCard,
		LayoutDashboard,
		NotebookPen,
		Stethoscope,
		Target,
		Users
	} from 'lucide-svelte';
	import { m } from '$lib/paraglide/messages';
	import { localizeHref } from '$lib/paraglide/runtime';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { mapClientOverviewByStatus } from './overview-status.mapper';
	import { createOverviewViewModel } from './overview.shared';
	import ClientHeader from './_components/shell/ClientHeader.svelte';

	let { data, children }: LayoutProps = $props();
	const auth = getAuthState();

	// The client file: one header and a row of tabs (one per section page) above every tab.
	const headerData = $derived(
		data.clientData.then((result) => {
			if (!result.client) return null;
			const overview = mapClientOverviewByStatus(result.client);
			return createOverviewViewModel(overview, result.client, overview.status);
		})
	);

	const counts = $derived(
		data.clientData.then((result) => result.client?.counts ?? null).catch(() => null)
	);

	const tabItems = (clientCounts: { reports: number; contracts: number } | null): TabNavItem[] => {
		const id = data.clientId;
		const routeId = page.route.id;
		const items: TabNavItem[] = [
			{
				href: localizeHref(resolve('/(app)/clients/[id]', { id })),
				label: m.overview(),
				icon: LayoutDashboard,
				active: routeId === '/(app)/clients/[id]'
			},
			{
				href: localizeHref(resolve('/(app)/clients/[id]/medical', { id })),
				label: m.medical_dossier(),
				icon: Stethoscope,
				active: routeId === '/(app)/clients/[id]/medical'
			},
			...(auth.hasPermission(PERMISSIONS.APPOINTMENT_CARD.VIEW)
				? [
						{
							href: localizeHref(resolve('/(app)/clients/[id]/documents', { id })),
							label: m.appointment_card(),
							icon: IdCard,
							active: routeId === '/(app)/clients/[id]/documents'
						}
					]
				: []),
			{
				href: localizeHref(resolve('/(app)/clients/[id]/goals', { id })),
				label: m.goals(),
				icon: Target,
				active: routeId === '/(app)/clients/[id]/goals'
			},
			{
				href: localizeHref(resolve('/(app)/clients/[id]/reports', { id })),
				label: m.progress_reports(),
				icon: NotebookPen,
				count: clientCounts?.reports,
				active: routeId === '/(app)/clients/[id]/reports'
			}
		];
		if (auth.hasPermission(PERMISSIONS.CONTRACT.VIEW)) {
			items.push({
				href: localizeHref(resolve('/(app)/clients/[id]/contracts', { id })),
				label: m.contracts(),
				icon: ClipboardList,
				count: clientCounts?.contracts,
				active: routeId === '/(app)/clients/[id]/contracts'
			});
		}
		items.push({
			href: localizeHref(resolve('/(app)/clients/[id]/involved-employees', { id })),
			label: m.involved_employees(),
			icon: Users,
			active: routeId === '/(app)/clients/[id]/involved-employees'
		});
		return items;
	};
</script>

<div class="space-y-6">
	<div class="space-y-4">
		{#await headerData}
			<div class="flex items-center gap-3.5" role="status" aria-label={m.loading()}>
				<div class="h-12 w-12 animate-pulse rounded-full bg-border/70"></div>
				<div class="space-y-2">
					<div class="h-5 w-48 animate-pulse rounded bg-border/70"></div>
					<div class="h-4 w-80 animate-pulse rounded bg-border/70"></div>
				</div>
			</div>
		{:then overview}
			{#if overview}
				<ClientHeader {overview} />
			{/if}
		{:catch}
			<!-- The page below shows the load error. -->
		{/await}

		{#await counts}
			<TabNav items={tabItems(null)} label={m.client_file_sections()} />
		{:then clientCounts}
			<TabNav items={tabItems(clientCounts)} label={m.client_file_sections()} />
		{/await}
	</div>

	{@render children()}
</div>
