<!--
	Card: a white surface that holds content (a table, a form, a detail panel).
	Optional header with title, count, description and actions, so card titles don't need
	uppercase labels. Don't put cards inside cards; use sections with a divider instead.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title?: string;
		description?: string;
		/** Shown as a small tag next to the title, e.g. the number of rows. */
		count?: number | string;
		/** Buttons or filters on the right of the header. */
		actions?: Snippet;
		children?: Snippet;
		/** Body padding. Use `none` for tables and lists that run to the card edges. */
		padding?: 'none' | 'md';
		/** Element for the card itself. `section` gives it a landmark labelled by the title. */
		as?: 'section' | 'div' | 'article';
		class?: string;
		bodyClass?: string;
	}

	let {
		title,
		description,
		count,
		actions,
		children,
		padding = 'md',
		as = 'section',
		class: className = '',
		bodyClass = ''
	}: Props = $props();

	const titleId = $props.id();
	const hasHeader = $derived(Boolean(title || description || actions));
</script>

<svelte:element
	this={as}
	class="rounded-card border border-border bg-surface shadow-sm {className}"
	aria-labelledby={title && as === 'section' ? titleId : undefined}
>
	{#if hasHeader}
		<div
			class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3.5 {padding ===
			'none'
				? 'border-b border-border'
				: 'pb-0'}"
		>
			<div class="min-w-0">
				{#if title}
					<div class="flex items-center gap-2">
						<h2 id={titleId} class="text-base font-semibold text-text">{title}</h2>
						{#if count !== undefined}
							<span
								class="rounded-full bg-bg px-2 py-0.5 text-xs font-medium text-text-muted tabular-nums ring-1 ring-border"
							>
								{count}
							</span>
						{/if}
					</div>
				{/if}
				{#if description}
					<p class="mt-0.5 text-sm text-text-muted">{description}</p>
				{/if}
			</div>
			{#if actions}
				<div class="flex flex-wrap items-center gap-2">{@render actions()}</div>
			{/if}
		</div>
	{/if}
	<div class="{padding === 'md' ? 'p-5' : ''} {bodyClass}">
		{@render children?.()}
	</div>
</svelte:element>
