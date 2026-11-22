<!--
	TabNav: tabs that are links to sub-pages (e.g. the sections of a client file).
	Looks like Tabs, but each tab is a page with its own URL, so it is a <nav> of links
	with aria-current="page" on the active one. Use Tabs when the panels live on one page.
-->
<script lang="ts" module>
	import type { BadgeTone } from './Badge.svelte';

	export interface TabNavItem {
		href: string;
		label: string;
		/** Number shown in a small pill after the label. */
		count?: number;
		/** Extra tag after the count, e.g. { label: '2 open', tone: 'warning' }. */
		tag?: { label: string; tone: BadgeTone };
		active: boolean;
	}
</script>

<script lang="ts">
	interface Props {
		items: TabNavItem[];
		/** Accessible name for the navigation. */
		label: string;
		class?: string;
	}

	let { items, label, class: className = '' }: Props = $props();

	let list = $state<HTMLUListElement>();
	const activeHref = $derived(items.find((item) => item.active)?.href);

	// On narrow screens the tab row scrolls sideways; keep the active tab in view.
	// Scrolls only the row, never the page.
	$effect(() => {
		if (!list || !activeHref) return;
		const active = list.querySelector<HTMLElement>('[aria-current="page"]');
		if (!active) return;
		const left = active.offsetLeft;
		const right = left + active.offsetWidth;
		if (left < list.scrollLeft || right > list.scrollLeft + list.clientWidth) {
			list.scrollLeft = Math.max(0, left - 16);
		}
	});

	const tagTones: Record<BadgeTone, string> = {
		success: 'bg-success/10 text-success-strong',
		warning: 'bg-warning/10 text-warning-strong',
		info: 'bg-info/10 text-info-strong',
		error: 'bg-error/10 text-error-strong',
		neutral: 'bg-neutral/10 text-text-muted',
		brand: 'bg-brand/10 text-brand'
	};
</script>

<nav aria-label={label} class="border-b border-border {className}">
	<ul bind:this={list} class="relative -mb-px flex items-center gap-1 overflow-x-auto">
		{#each items as item (item.href)}
			<li class="shrink-0">
				<!-- Hrefs come from the caller, already resolved and localized. -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					href={item.href}
					aria-current={item.active ? 'page' : undefined}
					data-sveltekit-preload-data="hover"
					data-sveltekit-noscroll
					class="group flex h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none focus-visible:ring-inset {item.active
						? 'border-brand text-text'
						: 'border-transparent text-text-muted hover:text-text'}"
				>
					{item.label}
					{#if item.count !== undefined}
						<span
							class="rounded-full px-1.5 py-0.5 text-xs tabular-nums {item.active
								? 'bg-brand/10 text-brand'
								: 'bg-bg text-text-muted'}"
						>
							{item.count}
						</span>
					{/if}
					{#if item.tag}
						<span class="rounded-full px-1.5 py-0.5 text-xs font-medium {tagTones[item.tag.tone]}">
							{item.tag.label}
						</span>
					{/if}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</li>
		{/each}
	</ul>
</nav>
