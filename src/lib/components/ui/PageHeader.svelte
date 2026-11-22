<!--
	PageHeader: the top of a page. Icon, title (the page's h1) and description on the left,
	actions on the right. Not a card: it sits directly on the page background.
	See DESIGN_DIRECTION.md ("a card holds content").
-->
<script lang="ts">
	import type { ComponentType, Snippet } from 'svelte';

	interface Props {
		title: string;
		description?: string;
		/** Lucide icon shown in a small brand-tinted square before the title. */
		icon?: ComponentType;
		/** Buttons on the right. One primary action per page; the rest secondary or ghost. */
		actions?: Snippet;
		/** Extra content under the description, e.g. status tags or meta info. */
		children?: Snippet;
		class?: string;
	}

	let {
		title,
		description,
		icon: Icon,
		actions,
		children,
		class: className = ''
	}: Props = $props();
</script>

<header class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 {className}">
	<div class="flex min-w-0 items-start gap-3">
		{#if Icon}
			<span
				class="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-brand/10 text-brand"
				aria-hidden="true"
			>
				<Icon class="h-[18px] w-[18px]" />
			</span>
		{/if}
		<div class="min-w-0">
			<h1 class="text-page-title font-bold tracking-tight text-text">{title}</h1>
			{#if description}
				<p class="mt-0.5 text-sm text-text-muted">{description}</p>
			{/if}
			{#if children}
				<div class="mt-2">{@render children()}</div>
			{/if}
		</div>
	</div>
	{#if actions}
		<div class="flex flex-wrap items-center gap-2">{@render actions()}</div>
	{/if}
</header>
