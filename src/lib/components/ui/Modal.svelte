<!--
	Modal: centered dialog with a header (title, description, close button), a scrolling body
	and an optional footer whose actions sit on the right.
	Built on bits-ui Dialog: focus trap, focus return to the opener, Escape, backdrop click,
	scroll lock, nesting and aria (role="dialog", aria-modal, labelled by the title).

	`open` is bindable. Every close (button, Escape, backdrop) goes through `onRequestClose`
	(return false to keep it open) and then `onClose`. `dismissible={false}` hides the close
	button and ignores Escape and backdrop clicks; only the caller can close it then.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Dialog } from 'bits-ui';
	import { fade, scale } from 'svelte/transition';
	import { LoaderCircle, X } from 'lucide-svelte';
	import { m } from '$lib/paraglide/messages';
	import {
		allowFocusInPortalLayers,
		closeOnlyFromBackdrop,
		keepOpenWhilePanelOpen
	} from './_dialog';

	type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl' | 'full';

	interface Props {
		open?: boolean;
		title?: string;
		description?: string;
		children?: Snippet;
		/** Replaces the title block in the header (title/description stay for screen readers). */
		header?: Snippet;
		/** Action row under the body. Bare buttons line up on the right. */
		footer?: Snippet;
		loadingContent?: Snippet;
		size?: ModalSize;
		loading?: boolean;
		loadingLabel?: string;
		closeLabel?: string;
		/** Accessible name when there is no `title`. */
		ariaLabel?: string;
		dismissible?: boolean;
		onRequestClose?: () => boolean | void;
		onClose?: () => void;
		/** Element to focus on open. Defaults to the first focusable element. */
		initialFocus?: HTMLElement | null | (() => HTMLElement | null);
		class?: string;
	}

	let {
		open = $bindable(false),
		title,
		description,
		children,
		header = undefined,
		footer = undefined,
		loadingContent = undefined,
		size = 'md' as ModalSize,
		loading = false,
		loadingLabel = m.loading(),
		closeLabel = m.close(),
		ariaLabel = title ?? m.loading(),
		dismissible = true,
		onRequestClose = undefined,
		onClose = undefined,
		initialFocus = undefined,
		class: className = ''
	}: Props = $props();

	function close() {
		if (!dismissible) return;
		if (onRequestClose?.() === false) return;
		open = false;
		onClose?.();
	}

	function setOpen(next: boolean) {
		if (next) open = true;
		else close();
	}

	function onEscapeKeydown(event: KeyboardEvent) {
		if (!dismissible) event.preventDefault();
		else keepOpenWhilePanelOpen(event);
	}

	function onInteractOutside(event: PointerEvent) {
		if (!dismissible) event.preventDefault();
		else closeOnlyFromBackdrop(event);
	}

	function onOpenAutoFocus(event: Event) {
		const target = typeof initialFocus === 'function' ? initialFocus() : initialFocus;
		if (!target) return;
		event.preventDefault();
		target.focus();
	}

	$effect(() => {
		if (open) return allowFocusInPortalLayers();
	});

	const maxWidths: Record<ModalSize, string> = {
		sm: 'max-w-sm',
		md: 'max-w-lg',
		lg: 'max-w-2xl',
		xl: 'max-w-4xl',
		'2xl': 'max-w-5xl',
		'4xl': 'max-w-7xl',
		full: 'max-w-[95vw]'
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
			{onEscapeKeydown}
			{onInteractOutside}
			{onOpenAutoFocus}
		>
			{#snippet child({ props, open: isOpen })}
				{#if isOpen}
					<div
						class="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
					>
						<div
							{...props}
							aria-label={title ? undefined : ariaLabel}
							aria-labelledby={title ? (props['aria-labelledby'] as string) : undefined}
							aria-describedby={description ? (props['aria-describedby'] as string) : undefined}
							aria-busy={loading}
							class="pointer-events-auto relative flex max-h-[90vh] w-full flex-col rounded-3xl bg-surface shadow-2xl ring-1 ring-border outline-none {maxWidths[
								size
							]} {className}"
							transition:scale={{ start: 0.95, duration: 200 }}
						>
							<div
								class="flex items-center justify-between gap-3 rounded-t-3xl border-b border-border px-6 py-3"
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
											<Dialog.Description class="text-xs text-text-muted">
												{description}
											</Dialog.Description>
										{/if}
									</div>
								{/if}
								{#if dismissible}
									<button
										type="button"
										onclick={close}
										aria-label={closeLabel}
										class="shrink-0 rounded-full p-2 text-text-subtle transition-colors hover:bg-border/50 hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
									>
										<X class="h-5 w-5" />
									</button>
								{/if}
							</div>

							<div class="flex-1 overflow-y-auto p-6">
								{#if loading}
									{#if loadingContent}
										<div role="status" aria-live="polite" aria-label={loadingLabel}>
											{@render loadingContent()}
										</div>
									{:else}
										<div
											class="flex min-h-48 flex-col items-center justify-center gap-4 text-center"
											role="status"
											aria-live="polite"
										>
											<div class="rounded-2xl border border-border bg-bg/60 p-3 shadow-sm">
												<LoaderCircle class="h-6 w-6 animate-spin text-brand" aria-hidden="true" />
											</div>
											<p class="text-sm font-medium text-text-muted">{loadingLabel}</p>
										</div>
									{/if}
								{:else}
									{@render children?.()}
								{/if}
							</div>

							{#if footer && !loading}
								<!-- Bare buttons sit right; a caller's wrapper element takes the full row. -->
								<div
									class="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 rounded-b-3xl border-t border-border bg-bg/50 px-6 py-3 [&>:not(button)]:w-full"
								>
									{@render footer()}
								</div>
							{/if}
						</div>
					</div>
				{/if}
			{/snippet}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
