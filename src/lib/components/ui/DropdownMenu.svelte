<!--
	DropdownMenu: a button that opens a menu of actions. Put DropdownMenuItem elements in `content`.
	Built on bits-ui DropdownMenu: Enter/Space/ArrowDown opens, arrows move between items,
	typing jumps to an item, Escape and outside clicks close, focus returns to the trigger.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { DropdownMenu } from 'bits-ui';
	import { scale } from 'svelte/transition';

	interface Props {
		/** What the trigger button shows. It is rendered inside a <button>, so use inline content. */
		trigger: Snippet;
		content: Snippet;
		/** Which edge of the trigger the menu lines up with. */
		align?: 'left' | 'right';
		/** Tailwind width class for the menu panel. */
		width?: string;
		/** Classes for the trigger button. */
		class?: string;
		/** Accessible name for the trigger when its content has no text. */
		ariaLabel?: string;
		open?: boolean;
	}

	let {
		trigger,
		content,
		align = 'right',
		width = 'w-56',
		class: className = '',
		ariaLabel,
		open = $bindable(false)
	}: Props = $props();
</script>

<DropdownMenu.Root bind:open>
	<DropdownMenu.Trigger
		aria-label={ariaLabel}
		class="inline-flex cursor-pointer items-center rounded-xl text-left focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none {className}"
	>
		{@render trigger()}
	</DropdownMenu.Trigger>
	<DropdownMenu.Portal>
		<DropdownMenu.Content
			align={align === 'right' ? 'end' : 'start'}
			sideOffset={8}
			collisionPadding={10}
			forceMount
		>
			{#snippet child({ wrapperProps, props, open: isOpen })}
				{#if isOpen}
					<div {...wrapperProps}>
						<div
							{...props}
							class="z-50 {width} flex flex-col gap-0.5 rounded-2xl border border-border/60 bg-surface p-1.5 shadow-xl outline-none"
							transition:scale={{ start: 0.95, duration: 120, opacity: 0 }}
						>
							{@render content()}
						</div>
					</div>
				{/if}
			{/snippet}
		</DropdownMenu.Content>
	</DropdownMenu.Portal>
</DropdownMenu.Root>
