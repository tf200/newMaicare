<!--
	Tooltip: short text shown on hover and on keyboard focus.
	Built on bits-ui Tooltip (positioning, collision handling, Escape to close, aria-describedby).

	The trigger is a wrapper element around `children`, not the child itself, so a tooltip
	can explain why a *disabled* button is disabled (disabled buttons get no pointer events).
	Keyboard focus inside the wrapper (focusin/focusout) opens and closes it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import { fade } from 'svelte/transition';

	interface Props {
		children?: Snippet;
		content: string;
		position?: 'top' | 'bottom' | 'left' | 'right';
		/** Hover delay in ms before the tooltip shows. */
		delay?: number;
		disabled?: boolean;
		/** Classes for the wrapper around `children`. Defaults to a full-width block. */
		class?: string;
	}

	let {
		children,
		content,
		position = 'right',
		delay = 300,
		disabled = false,
		class: className = 'block w-full'
	}: Props = $props();

	/**
	 * The trigger props are meant for a <button>. For the wrapper <div>: drop the tab stop and
	 * `disabled` (focus lands on the real control inside), and use focusin/focusout, which
	 * bubble up from that control, in place of focus/blur.
	 */
	function asWrapper(props: Record<string, unknown>): Record<string, unknown> {
		const attrs: Record<string, unknown> = {
			...props,
			onfocusin: props.onfocus,
			onfocusout: props.onblur
		};
		for (const key of ['tabindex', 'disabled', 'onfocus', 'onblur']) delete attrs[key];
		return attrs;
	}
</script>

<Tooltip.Provider delayDuration={delay} disableHoverableContent>
	<Tooltip.Root {disabled}>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<div {...asWrapper(props)} class={className}>
					{@render children?.()}
				</div>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Portal>
			<Tooltip.Content side={position} sideOffset={8} collisionPadding={10} forceMount>
				{#snippet child({ wrapperProps, props, open })}
					{#if open}
						<div {...wrapperProps}>
							<div
								{...props}
								class="z-[9999] max-w-xs rounded-lg bg-text px-2.5 py-1.5 text-xs font-semibold text-surface shadow-xl"
								transition:fade={{ duration: 120 }}
							>
								{content}
							</div>
						</div>
					{/if}
				{/snippet}
			</Tooltip.Content>
		</Tooltip.Portal>
	</Tooltip.Root>
</Tooltip.Provider>
