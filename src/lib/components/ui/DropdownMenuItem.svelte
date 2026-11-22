<!--
	DropdownMenuItem: one action inside a DropdownMenu. Pass `href` for navigation or `onclick`
	for an action. Selecting an item (click, Enter or Space) closes the menu.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { DropdownMenu } from 'bits-ui';

	interface Props {
		label: string;
		// eslint-disable-next-line @typescript-eslint/no-explicit-any -- lucide icon component
		icon?: any;
		onclick?: () => void;
		variant?: 'default' | 'destructive';
		href?: string;
		disabled?: boolean;
		children?: Snippet;
		class?: string;
	}

	let {
		label,
		icon: Icon,
		onclick,
		variant = 'default',
		href,
		disabled = false,
		children,
		class: className = ''
	}: Props = $props();

	const baseStyles =
		'flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium outline-none transition-colors data-disabled:cursor-not-allowed data-disabled:opacity-50';
	const variants = {
		default: 'text-text-muted data-highlighted:bg-border/50 data-highlighted:text-text',
		destructive: 'text-error data-highlighted:bg-error/10'
	};
</script>

<DropdownMenu.Item {disabled} onSelect={() => onclick?.()}>
	{#snippet child({ props })}
		{#if href}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass localized hrefs -->
			<a {...props} {href} class="{baseStyles} {variants[variant]} {className}">
				{#if Icon}
					<Icon class="h-4 w-4 shrink-0" />
				{/if}
				<span class="flex-1 text-left">{label}</span>
				{@render children?.()}
			</a>
		{:else}
			<div {...props} class="{baseStyles} {variants[variant]} {className}">
				{#if Icon}
					<Icon class="h-4 w-4 shrink-0" />
				{/if}
				<span class="flex-1 text-left">{label}</span>
				{@render children?.()}
			</div>
		{/if}
	{/snippet}
</DropdownMenu.Item>
