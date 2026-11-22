<!--
	Tabs: switch between views of the same thing (e.g. To do / Drafts / Submitted).
	Built on bits-ui Tabs: one Tab stop for the list, arrow keys move between tabs,
	the panel is labelled by the active tab. Each tab can show a count and an extra tag
	(e.g. "2 critical"). The panel renders `children` for the active tab only.
-->
<script lang="ts" module>
	import type { BadgeTone } from './Badge.svelte';

	export interface TabItem {
		value: string;
		label: string;
		/** Number shown in a small pill after the label. */
		count?: number;
		/** Extra tag after the count, e.g. { label: '2 critical', tone: 'error' }. */
		tag?: { label: string; tone: BadgeTone };
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Tabs } from 'bits-ui';

	interface Props {
		items: TabItem[];
		value?: string;
		onValueChange?: (value: string) => void;
		/** Accessible name for the tab list. */
		label?: string;
		/** Content of the active tab. */
		children?: Snippet;
		/** Classes on the tab list row (e.g. padding to line up with a card). */
		listClass?: string;
		class?: string;
	}

	let {
		items,
		value = $bindable(items[0]?.value ?? ''),
		onValueChange,
		label,
		children,
		listClass = '',
		class: className = ''
	}: Props = $props();

	const tagTones: Record<BadgeTone, string> = {
		success: 'bg-success/10 text-success-strong',
		warning: 'bg-warning/10 text-warning-strong',
		info: 'bg-info/10 text-info-strong',
		error: 'bg-error/10 text-error-strong',
		neutral: 'bg-neutral/10 text-text-muted',
		brand: 'bg-brand/10 text-brand'
	};
</script>

<Tabs.Root bind:value {onValueChange} class={className}>
	<Tabs.List
		aria-label={label}
		class="flex items-center gap-1 overflow-x-auto border-b border-border {listClass}"
	>
		{#each items as item (item.value)}
			<Tabs.Trigger
				value={item.value}
				class="group -mb-px flex h-11 shrink-0 items-center gap-2 border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none focus-visible:ring-inset data-[state=active]:border-brand data-[state=active]:text-text"
			>
				{item.label}
				{#if item.count !== undefined}
					<span
						class="rounded-full bg-bg px-1.5 py-0.5 text-xs text-text-muted tabular-nums group-data-[state=active]:bg-brand/10 group-data-[state=active]:text-brand"
					>
						{item.count}
					</span>
				{/if}
				{#if item.tag}
					<span class="rounded-full px-1.5 py-0.5 text-xs font-medium {tagTones[item.tag.tone]}">
						{item.tag.label}
					</span>
				{/if}
			</Tabs.Trigger>
		{/each}
	</Tabs.List>
	<Tabs.Content {value} class="focus-visible:outline-none">
		{@render children?.()}
	</Tabs.Content>
</Tabs.Root>
