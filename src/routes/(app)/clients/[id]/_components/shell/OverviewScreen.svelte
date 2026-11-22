<!--
	Client overview tab. The client header and tabs come from the client layout; this is
	the counts strip, then what needs attention, goals and activity next to the facts.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import { localizeHref } from '$lib/paraglide/runtime';
	import type { ClientOverviewTarget, ClientOverviewViewModel } from '../../overview.shared';
	import OverviewMainColumn from '../sections/OverviewMainColumn.svelte';
	import OverviewSidebar from '../sections/OverviewSidebar.svelte';

	interface Props {
		overview: ClientOverviewViewModel;
	}

	let { overview }: Props = $props();
	const client = $derived(overview.client);

	const getQuickLinkHref = (target: ClientOverviewTarget): string | null => {
		const id = client.id;
		switch (target) {
			case 'contracts':
				return localizeHref(resolve('/(app)/clients/[id]/contracts', { id }));
			case 'reports':
				return localizeHref(resolve('/(app)/clients/[id]/reports', { id }));
			case 'goals':
				return localizeHref(resolve('/(app)/clients/[id]/goals', { id }));
			case 'documents':
				return localizeHref(resolve('/(app)/clients/[id]/documents', { id }));
			default:
				return null;
		}
	};

	// The "goals" link counts evaluations; they live on the goals tab.
	const quickLinkLabels: Record<ClientOverviewTarget, () => string> = {
		overview: m.overview,
		contracts: m.contracts,
		incidents: m.incidents,
		reports: m.progress_reports,
		goals: m.evaluations,
		documents: m.documents,
		appointments: m.appointments
	};
</script>

<div class="space-y-6">
	<section
		aria-label={m.client_overview_quick_links()}
		class="grid grid-cols-3 divide-x divide-y divide-border/60 overflow-hidden rounded-card border border-border bg-surface shadow-sm sm:grid-cols-6 sm:divide-y-0"
	>
		{#each client.quickLinks as link (link.target)}
			{@const href = getQuickLinkHref(link.target)}
			{@const label = quickLinkLabels[link.target]()}
			{#if href}
				<!-- href is built with resolve() and localizeHref(). -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					{href}
					data-sveltekit-preload-data="hover"
					class="px-4 py-3 transition-colors hover:bg-bg/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none focus-visible:ring-inset"
				>
					<span class="block text-lg font-semibold text-text tabular-nums">{link.count}</span>
					<span class="block truncate text-xs text-text-muted">{label}</span>
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{:else}
				<div class="px-4 py-3">
					<span class="block text-lg font-semibold text-text tabular-nums">{link.count}</span>
					<span class="block truncate text-xs text-text-muted">{label}</span>
				</div>
			{/if}
		{/each}
	</section>

	<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
		<OverviewMainColumn
			{client}
			status={overview.status}
			coordinator={overview.clientDetail.coordinator ?? null}
		/>
		<OverviewSidebar {client} />
	</div>
</div>
