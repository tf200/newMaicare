<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** Anchor id, also used in the page's section nav. */
		id: string;
		title: string;
		/** Which component files this section covers, e.g. "ui/Modal.svelte, ui/Sheet.svelte". */
		files?: string;
		description?: string;
		children: Snippet;
	}

	let { id, title, files, description, children }: Props = $props();
</script>

<section {id} class="scroll-mt-24 border-t border-border pt-10">
	<header class="mb-6">
		<h2 class="text-xl font-semibold tracking-tight text-text">{title}</h2>
		{#if files}
			<p class="mt-1 font-mono text-xs text-text-subtle">{files}</p>
		{/if}
		{#if description}
			<p class="mt-2 max-w-2xl text-sm text-text-muted">{description}</p>
		{/if}
	</header>
	<div class="grid grid-cols-1 gap-6 md:grid-cols-2">
		{@render children()}
	</div>
</section>
