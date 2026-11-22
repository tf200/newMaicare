<!--
	Sheet: a full-height panel that slides in from the right, with header, scrolling body and
	optional footer. Full width on phones, `size` sets the max width from `sm` up.
	Built on bits-ui Dialog: focus trap, focus return to the opener, Escape, backdrop click,
	scroll lock and aria (role="dialog", aria-modal, labelled by the title).

	`open` is bindable. Every close (button, Escape, backdrop) goes through `onRequestClose`
	(return false to keep it open).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Dialog } from 'bits-ui';
	import { fade, fly } from 'svelte/transition';
	import { X } from 'lucide-svelte';
	import { m } from '$lib/paraglide/messages';
	import {
		allowFocusInPortalLayers,
		closeOnlyFromBackdrop,
		keepOpenWhilePanelOpen
	} from './_dialog';

	type SheetSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';

	interface Props {
		open: boolean;
		title?: string;
		description?: string;
		children?: Snippet;
		/** Replaces the title block in the header (title/description stay for screen readers). */
		header?: Snippet;
		footer?: Snippet;
		onRequestClose?: () => boolean | void;
		size?: SheetSize;
		class?: string;
	}

	let {
		open = $bindable(false),
		title,
		description,
		children,
		header = undefined,
		footer = undefined,
		onRequestClose,
		size = 'md',
		class: className = ''
	}: Props = $props();

	function close() {
		if (onRequestClose?.() === false) return;
		open = false;
	}

	function setOpen(next: boolean) {
		if (next) open = true;
		else close();
	}

	$effect(() => {
		if (open) return allowFocusInPortalLayers();
	});

	const maxWidths: Record<SheetSize, string> = {
		sm: 'sm:max-w-sm',
		md: 'sm:max-w-md',
		lg: 'sm:max-w-lg',
		xl: 'sm:max-w-xl',
		full: 'sm:max-w-full'
	};
</script>

<Dialog.Root bind:open={() => open, setOpen}>
	<Dialog.Portal>
		<Dialog.Overlay forceMount>
			{#snippet child({ props, open: isOpen })}
				{#if isOpen}
					<div
						{...props}
						class="fixed inset-0 z-50 bg-text/40 backdrop-blur-sm"
						transition:fade={{ duration: 200 }}
					></div>
				{/if}
			{/snippet}
		</Dialog.Overlay>
		<Dialog.Content
			forceMount
			preventBodyPointerEvents={false}
			onEscapeKeydown={keepOpenWhilePanelOpen}
			onInteractOutside={closeOnlyFromBackdrop}
		>
			{#snippet child({ props, open: isOpen })}
				{#if isOpen}
					<div
						{...props}
						aria-labelledby={title ? (props['aria-labelledby'] as string) : undefined}
						aria-describedby={description ? (props['aria-describedby'] as string) : undefined}
						class="fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col bg-surface shadow-2xl outline-none {maxWidths[
							size
						]} {className}"
						transition:fly={{ x: 100, duration: 300 }}
					>
						<div
							class="flex items-center justify-between gap-3 border-b border-border/60 px-6 py-4"
						>
							{#if header}
								{#if title}<Dialog.Title class="sr-only">{title}</Dialog.Title>{/if}
								{#if description}
									<Dialog.Description class="sr-only">{description}</Dialog.Description>
								{/if}
								{@render header()}
							{:else}
								<div class="min-w-0">
									{#if title}
										<Dialog.Title class="text-lg font-bold text-text">{title}</Dialog.Title>
									{/if}
									{#if description}
										<Dialog.Description class="mt-1 text-sm text-text-muted">
											{description}
										</Dialog.Description>
									{/if}
								</div>
							{/if}
							<button
								type="button"
								onclick={close}
								class="shrink-0 rounded-full p-2 text-text-muted transition-colors hover:bg-bg hover:text-text focus-visible:outline-2 focus-visible:outline-brand"
								aria-label={m.close()}
							>
								<X class="h-5 w-5" />
							</button>
						</div>

						<div class="flex-1 overflow-y-auto px-6 py-6">
							{@render children?.()}
						</div>

						{#if footer}
							<!-- Bare buttons sit right; a caller's wrapper element takes the full row. -->
							<div
								class="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-border/60 bg-surface px-6 py-4 [&>:not(button)]:w-full"
							>
								{@render footer()}
							</div>
						{/if}
					</div>
				{/if}
			{/snippet}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
