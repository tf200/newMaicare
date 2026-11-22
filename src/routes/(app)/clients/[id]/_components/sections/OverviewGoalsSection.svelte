<script lang="ts">
	import { ChevronRight } from 'lucide-svelte';
	import { resolve } from '$app/paths';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import { m } from '$lib/paraglide/messages';
	import { localizeHref } from '$lib/paraglide/runtime';
	import type { ClientOverviewGoal } from '../../overview.shared';

	interface Props {
		clientId: string;
		goals: ClientOverviewGoal[];
	}

	let { clientId, goals }: Props = $props();

	const priorityTones = { high: 'error', medium: 'warning', low: 'info' } as const;
	const priorityLabels = { high: m.high, medium: m.medium, low: m.low };
	const goalsHref = $derived(localizeHref(resolve('/(app)/clients/[id]/goals', { id: clientId })));
</script>

<Card title={m.top_care_goals()} count={goals.length} padding="none">
	{#snippet actions()}
		<!-- goalsHref is built with resolve() and localizeHref(). -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={goalsHref}
			data-sveltekit-preload-data="hover"
			class="inline-flex items-center gap-1 rounded text-sm font-medium text-brand hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
		>
			{m.view_all()}
			<ChevronRight class="h-4 w-4" aria-hidden="true" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/snippet}

	{#if goals.length === 0}
		<div class="px-5 py-6 text-center">
			<p class="text-sm font-medium text-text">{m.no_care_goals_yet()}</p>
			<p class="mt-0.5 text-sm text-text-muted">{m.care_goals_will_appear()}</p>
		</div>
	{:else}
		<ul class="divide-y divide-border/60">
			{#each goals as goal (goal.id)}
				<li class="flex items-center gap-4 px-5 py-3">
					<div class="min-w-0 flex-1">
						<p class="truncate text-sm font-medium text-text" title={goal.title}>{goal.title}</p>
						{#if goal.progressNote}
							<p class="truncate text-xs text-text-muted">{goal.progressNote}</p>
						{/if}
					</div>
					<Badge tone={priorityTones[goal.priority]}>{priorityLabels[goal.priority]()}</Badge>
				</li>
			{/each}
		</ul>
	{/if}
</Card>
