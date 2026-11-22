<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	interface Props extends HTMLButtonAttributes {
		/** primary: the one main action of a page or form (brand blue). secondary: white with a border. */
		variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
		/** sm 32px, md 36px (default), lg 44px (auth pages). */
		size?: 'sm' | 'md' | 'lg';
		isLoading?: boolean;
		children?: Snippet;
	}

	let {
		variant = 'primary',
		size = 'md',
		isLoading = false,
		children,
		class: className,
		...props
	}: Props = $props();

	const variants = {
		primary: 'bg-btn-primary-bg text-btn-primary-text hover:bg-brand-hover shadow-sm',
		secondary: 'border border-border bg-surface text-text hover:bg-bg shadow-sm',
		ghost: 'bg-transparent text-text hover:bg-border/50',
		destructive: 'bg-error/10 text-error-strong hover:bg-error/20'
	};

	const sizes = {
		sm: 'h-8 px-3 text-xs',
		md: 'h-9 px-3.5 text-sm',
		lg: 'h-11 px-5 text-sm'
	};
</script>

<button
	{...props}
	disabled={isLoading || props.disabled}
	class="relative inline-flex items-center justify-center gap-2 rounded-control font-semibold transition-[opacity,transform,background-color] duration-200 ease-out focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.98] active:duration-75 disabled:cursor-not-allowed disabled:opacity-60 {sizes[
		size
	]} {variants[variant]} {className}"
>
	{#if isLoading}
		<svg class="h-4 w-4 animate-spin" viewBox="0 0 24 24">
			<circle
				class="opacity-25"
				cx="12"
				cy="12"
				r="10"
				stroke="currentColor"
				stroke-width="4"
				fill="none"
			></circle>
			<path
				class="opacity-75"
				fill="currentColor"
				d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
			></path>
		</svg>
	{/if}
	{@render children?.()}
</button>
