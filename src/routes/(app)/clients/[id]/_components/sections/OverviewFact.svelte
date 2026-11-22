<!-- One label/value row in an overview fact list (<dl>). -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		label: string;
		children: Snippet;
	}

	let { label, children }: Props = $props();
</script>

<div class="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-3 px-5 py-2.5 text-sm">
	<dt class="text-text-muted">{label}</dt>
	<dd class="min-w-0 break-words text-text">{@render children()}</dd>
</div>
