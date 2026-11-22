<script lang="ts">
	import { resolve } from '$app/paths';
	import Card from '$lib/components/ui/Card.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale, localizeHref } from '$lib/paraglide/runtime';
	import type { ClientTimelineItem } from '../../overview.shared';
	import { formatOverviewDate } from '../overview-date';

	interface Props {
		clientId: string;
		timeline: ClientTimelineItem[];
	}

	let { clientId, timeline }: Props = $props();

	const formatDate = (value?: string) =>
		formatOverviewDate(value, getLocale(), m.not_available_short());

	const getTimelineHref = (item: ClientTimelineItem) => {
		if (item.type === 'report')
			return localizeHref(resolve('/(app)/clients/[id]/reports', { id: clientId }));
		if (item.type === 'evaluation')
			return localizeHref(resolve('/(app)/clients/[id]/goals', { id: clientId }));
		if (item.type === 'document')
			return localizeHref(resolve('/(app)/clients/[id]/documents', { id: clientId }));
		return null;
	};
</script>

<Card title={m.recent_activity()} padding="none">
	{#if timeline.length === 0}
		<p class="px-5 py-6 text-center text-sm text-text-muted">{m.no_recent_activity()}</p>
	{:else}
		<ul class="divide-y divide-border/60">
			{#each timeline as item (item.id)}
				{@const href = getTimelineHref(item)}
				<li class="flex items-start gap-4 px-5 py-3">
					<span class="w-24 shrink-0 pt-0.5 text-xs text-text-muted tabular-nums">
						{formatDate(item.date)}
					</span>
					<div class="min-w-0 flex-1">
						{#if href}
							<!-- href is built with resolve() and localizeHref(). -->
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								{href}
								data-sveltekit-preload-data="hover"
								class="rounded text-sm font-medium text-text hover:text-brand hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
								>{item.title}</a
							>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{:else}
							<p class="text-sm font-medium text-text">{item.title}</p>
						{/if}
						<p class="text-xs text-text-muted">{item.meta}</p>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</Card>
