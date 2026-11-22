<script lang="ts">
	import type { ComponentType, Snippet } from 'svelte';

	interface Props {
		icon?: ComponentType;
		title: string;
		description?: string;
		primaryAction?: {
			label: string;
			onclick: () => void;
			disabled?: boolean;
		};
		secondaryAction?: {
			label: string;
			onclick: () => void;
		};
		variant?: 'default' | 'subtle' | 'dashed';
		size?: 'sm' | 'md' | 'lg';
		children?: Snippet;
	}

	let {
		icon: Icon,
		title,
		description,
		primaryAction,
		secondaryAction,
		variant = 'default',
		size = 'md',
		children
	}: Props = $props();

	const sizeClasses = {
		sm: {
			container: 'py-8',
			icon: 'h-5 w-5',
			iconBox: 'h-10 w-10',
			title: 'text-sm',
			desc: 'text-xs'
		},
		md: {
			container: 'py-12',
			icon: 'h-6 w-6',
			iconBox: 'h-12 w-12',
			title: 'text-base',
			desc: 'text-sm'
		},
		lg: {
			container: 'py-16',
			icon: 'h-7 w-7',
			iconBox: 'h-14 w-14',
			title: 'text-lg',
			desc: 'text-sm'
		}
	};
	const classes = $derived(sizeClasses[size]);
</script>

<div
	class="flex flex-col items-center justify-center text-center {classes.container} {variant ===
	'dashed'
		? 'rounded-card border border-dashed border-border bg-surface'
		: variant === 'subtle'
			? 'rounded-card bg-bg/50'
			: ''}"
>
	{#if Icon}
		<div
			class="mb-3 flex items-center justify-center rounded-control border border-border bg-bg {classes.iconBox}"
		>
			<Icon class="text-text-muted {classes.icon}" />
		</div>
	{/if}

	<h3 class="font-semibold text-text {classes.title}">
		{title}
	</h3>

	{#if description}
		<p class="mt-1 max-w-sm text-text-muted {classes.desc}">
			{description}
		</p>
	{/if}

	{#if children}
		<div class="mt-4">
			{@render children()}
		</div>
	{/if}

	{#if primaryAction || secondaryAction}
		<div class="mt-4 flex items-center gap-2">
			{#if primaryAction}
				<button
					type="button"
					onclick={primaryAction.onclick}
					disabled={primaryAction.disabled}
					class="inline-flex h-9 items-center gap-2 rounded-control bg-btn-primary-bg px-3.5 text-sm font-semibold text-btn-primary-text shadow-sm transition-all hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none active:scale-95 disabled:cursor-not-allowed disabled:opacity-70"
				>
					{primaryAction.label}
				</button>
			{/if}
			{#if secondaryAction}
				<button
					type="button"
					onclick={secondaryAction.onclick}
					class="inline-flex h-9 items-center gap-2 rounded-control border border-border bg-surface px-3.5 text-sm font-semibold text-text shadow-sm transition-all hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none active:scale-95"
				>
					{secondaryAction.label}
				</button>
			{/if}
		</div>
	{/if}
</div>
