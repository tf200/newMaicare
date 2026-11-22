<!--
	Badge: a small status label, e.g. a client's care status in a table.
	Soft tinted background with strong text in the status colour, so a column of badges
	stays calm. Use the status tones, not raw Tailwind colours.
-->
<script lang="ts" module>
	export type BadgeTone = 'success' | 'warning' | 'info' | 'error' | 'neutral' | 'brand';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		tone?: BadgeTone;
		/** Small dot before the text, in the tone colour. */
		dot?: boolean;
		children: Snippet;
		class?: string;
	}

	let { tone = 'neutral', dot = false, children, class: className = '' }: Props = $props();

	const toneClasses: Record<BadgeTone, { badge: string; dot: string }> = {
		success: { badge: 'bg-success/10 text-success-strong ring-success/25', dot: 'bg-success' },
		warning: { badge: 'bg-warning/10 text-warning-strong ring-warning/30', dot: 'bg-warning' },
		info: { badge: 'bg-info/10 text-info-strong ring-info/25', dot: 'bg-info' },
		error: { badge: 'bg-error/10 text-error-strong ring-error/25', dot: 'bg-error' },
		neutral: { badge: 'bg-neutral/10 text-text-muted ring-neutral/25', dot: 'bg-neutral' },
		brand: { badge: 'bg-brand/10 text-brand ring-brand/25', dot: 'bg-brand' }
	};

	const classes = $derived(toneClasses[tone]);
</script>

<span
	class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset {classes.badge} {className}"
>
	{#if dot}
		<span class="h-1.5 w-1.5 shrink-0 rounded-full {classes.dot}" aria-hidden="true"></span>
	{/if}
	{@render children()}
</span>
