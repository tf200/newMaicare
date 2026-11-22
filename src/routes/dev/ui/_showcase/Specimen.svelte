<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** Short name of the state shown, e.g. "Disabled" or "With error". */
		label: string;
		/** Span both columns of the section grid. */
		wide?: boolean;
		children: Snippet;
	}

	let { label, wide = false, children }: Props = $props();
</script>

<div class={['min-w-0 rounded-xl border border-border bg-surface', wide && 'md:col-span-2']}>
	<div class="border-b border-border px-4 py-2 text-xs font-medium text-text-muted">{label}</div>
	<div class="overflow-x-auto p-4">
		{@render children()}
	</div>
</div>
