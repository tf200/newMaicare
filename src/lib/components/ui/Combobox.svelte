<!--
	Combobox: type to search, pick one. Options come from `loadOptions(query)` (usually the API),
	debounced, with loading, empty and error (with retry) states.
	Built on bits-ui Combobox: the field is a text input; clicking it, typing or the chevron
	opens the list, arrows move, Enter picks, Escape and outside clicks close, focus stays on
	the input. bits-ui also handles ARIA (aria-activedescendant) and positioning.

	While closed the input shows the selected label: from the loaded options, else
	`displayValue` (so a value set before any options load still shows a label).
-->
<script lang="ts" generics="Option">
	import { Combobox } from 'bits-ui';
	import { Check, ChevronsUpDown, Loader2, X } from 'lucide-svelte';
	import { scale } from 'svelte/transition';
	import type { Snippet } from 'svelte';
	import { m } from '$lib/paraglide/messages';
	import { selectSizeClasses, type SelectSize } from './_sizes';

	interface Props {
		label?: string;
		value?: string;
		displayValue?: string;
		placeholder?: string;
		searchPlaceholder?: string;
		disabled?: boolean;
		error?: string;
		id?: string;
		className?: string;
		size?: SelectSize;
		/** @deprecated Use size="sm" instead. */
		compact?: boolean;
		item?: Snippet<[Option]>;
		loadOptions: (query: string) => Promise<Option[]>;
		onchange?: (value: string) => void;
		labelFn?: (option: Option) => string;
		valueFn?: (option: Option) => string;
		loadErrorText?: string;
		retryLabel?: string;
		ariaRequired?: boolean;
	}

	const generatedId = $props.id();
	let {
		label,
		value = $bindable(),
		displayValue = $bindable(),
		placeholder = undefined,
		searchPlaceholder = undefined,
		disabled = false,
		error = undefined,
		id = generatedId,
		className = '',
		size = 'lg',
		compact = false,
		item,
		loadOptions,
		onchange,
		labelFn = (option: Option) => String((option as { label?: unknown } | null)?.label ?? ''),
		valueFn = (option: Option) => String((option as { value?: unknown } | null)?.value ?? ''),
		loadErrorText = 'Unable to load options.',
		retryLabel = m.retry(),
		ariaRequired = false
	}: Props = $props();

	let open = $state(false);
	let isLoading = $state(false);
	let options = $state<Option[]>([]);
	/** Text in the input. While open it is the search query; while closed, the selected label. */
	let inputText = $state('');
	let loadError = $state<string | null>(null);
	let inputEl = $state<HTMLInputElement | null>(null);
	let fieldEl = $state<HTMLDivElement | null>(null);
	let contentEl = $state<HTMLElement | null>(null);
	let debounceTimer: ReturnType<typeof setTimeout> | undefined;
	let requestSequence = 0;

	let errorId = $derived(`${id}-error`);
	let resolvedPlaceholder = $derived(placeholder ?? m.select_placeholder());
	let resolvedSearchPlaceholder = $derived(searchPlaceholder ?? m.search_placeholder_short());
	let currentValue = $derived(value ?? '');
	let selectedLabel = $derived.by(() => {
		if (!currentValue) return '';
		const found = options.find((option) => valueFn(option) === currentValue);
		return found ? labelFn(found) : (displayValue ?? '');
	});
	let hasValue = $derived(Boolean(currentValue));
	let resolvedSize = $derived(compact ? 'sm' : size);
	let sizeClass = $derived(selectSizeClasses[resolvedSize]);

	// While closed, the input mirrors the selection (also when the parent changes or resets it).
	$effect(() => {
		if (!open) inputText = selectedLabel;
	});

	$effect(() => () => {
		if (debounceTimer) clearTimeout(debounceTimer);
		requestSequence += 1;
	});

	async function fetchOptions(query: string) {
		const sequence = ++requestSequence;
		isLoading = true;
		loadError = null;
		try {
			const result = await loadOptions(query);
			if (sequence !== requestSequence) return;
			options = result ?? [];
		} catch {
			if (sequence !== requestSequence) return;
			options = [];
			loadError = loadErrorText;
		} finally {
			if (sequence === requestSequence) {
				isLoading = false;
				highlightFirstWhenIdle();
			}
		}
	}

	/**
	 * Results arrive after bits-ui has looked for an option to highlight, so nothing is
	 * highlighted and Enter would do nothing. Nudge it with an ArrowDown (bits-ui then
	 * highlights the first option), unless the user already highlighted one.
	 */
	function highlightFirstWhenIdle() {
		requestAnimationFrame(() => {
			if (!open || !inputEl || !contentEl) return;
			if (contentEl.querySelector('[data-highlighted]')) return;
			if (!contentEl.querySelector('[data-combobox-item]')) return;
			inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
		});
	}

	function setOpen(next: boolean) {
		if (next === open) return;
		if (next && disabled) return;
		open = next;
		if (next) {
			void fetchOptions('');
			// Select the shown label so typing replaces it with a search.
			queueMicrotask(() => inputEl?.select());
		} else {
			if (debounceTimer) clearTimeout(debounceTimer);
			requestSequence += 1;
			isLoading = false;
			inputText = selectedLabel;
		}
	}

	function handleInput(event: Event) {
		const query = (event.currentTarget as HTMLInputElement).value;
		inputText = query;
		if (debounceTimer) clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => void fetchOptions(query), 300);
	}

	function handleValueChange(next: string) {
		if (!next || next === currentValue) return;
		const option = options.find((candidate) => valueFn(candidate) === next);
		value = next;
		displayValue = option ? labelFn(option) : next;
		onchange?.(next);
	}

	function clear() {
		value = '';
		displayValue = '';
		inputText = '';
		onchange?.('');
		inputEl?.focus({ preventScroll: true });
	}
</script>

<div class="{compact ? '' : 'space-y-2'} {className}">
	{#if label}
		<label for={id} class="ml-1 text-sm font-semibold text-text-muted">{label}</label>
	{/if}

	<Combobox.Root
		type="single"
		bind:open={() => open, setOpen}
		value={currentValue}
		onValueChange={handleValueChange}
		allowDeselect={false}
		{disabled}
	>
		<div bind:this={fieldEl} class="relative flex items-center">
			<Combobox.Input
				{id}
				bind:ref={inputEl}
				oninput={handleInput}
				onclick={() => setOpen(true)}
				placeholder={open ? resolvedSearchPlaceholder : resolvedPlaceholder}
				autocomplete="off"
				aria-invalid={error ? true : undefined}
				aria-describedby={error ? errorId : undefined}
				aria-required={ariaRequired}
			>
				{#snippet child({ props })}
					<!-- The input shows our text, not bits-ui's (which would show the picked label). -->
					<input
						{...props}
						value={inputText}
						class="w-full truncate rounded-xl border bg-surface pr-16 text-text outline-hidden transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-text-subtle focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:opacity-60 {sizeClass} {error
							? 'border-error'
							: 'border-border'} {hasValue && !open ? 'font-medium' : ''}"
					/>
				{/snippet}
			</Combobox.Input>
			<div class="absolute right-3 flex items-center gap-1.5">
				{#if hasValue && !disabled}
					<button
						type="button"
						onclick={clear}
						class="rounded-full p-0.5 text-text-subtle transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:outline-none"
						aria-label={m.clear_selection()}
					>
						<X class="h-3.5 w-3.5" />
					</button>
				{/if}
				<Combobox.Trigger
					tabindex={-1}
					class="rounded-md text-text-subtle hover:text-text disabled:cursor-not-allowed"
				>
					<ChevronsUpDown class="h-4 w-4 shrink-0" aria-hidden="true" />
				</Combobox.Trigger>
			</div>
		</div>

		<Combobox.Portal>
			<Combobox.Content
				customAnchor={fieldEl}
				sideOffset={8}
				collisionPadding={10}
				bind:ref={contentEl}
				forceMount
			>
				{#snippet child({ wrapperProps, props, open: isOpen })}
					{#if isOpen}
						<div {...wrapperProps}>
							<div
								{...props}
								class="z-[9999] flex max-h-[min(18rem,var(--bits-combobox-content-available-height))] w-(--bits-combobox-anchor-width) min-w-48 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl outline-hidden data-[state=closed]:pointer-events-none!"
								transition:scale={{ start: 0.95, duration: 150 }}
							>
								{#if isLoading}
									<div class="flex items-center justify-center p-4 text-text-subtle" role="status">
										<Loader2 class="mr-2 h-4 w-4 animate-spin" />
										{m.loading()}...
									</div>
								{:else if loadError}
									<div class="p-4 text-center text-sm" role="alert">
										<p class="text-error">{loadError}</p>
										<button
											type="button"
											onpointerdown={(event) => event.preventDefault()}
											onclick={() => {
												void fetchOptions(inputText === selectedLabel ? '' : inputText);
												inputEl?.focus({ preventScroll: true });
											}}
											class="mt-2 font-semibold text-brand hover:underline"
										>
											{retryLabel}
										</button>
									</div>
								{:else if options.length === 0}
									<div class="p-4 text-center text-sm text-text-muted">{m.no_results_found()}</div>
								{:else}
									<Combobox.Viewport class="min-h-0 flex-1 p-1">
										{#each options as option (valueFn(option))}
											<Combobox.Item
												value={valueFn(option)}
												label={labelFn(option)}
												class="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm text-text outline-hidden transition-colors duration-100 select-none data-disabled:cursor-not-allowed data-disabled:opacity-50 data-highlighted:bg-border/50 data-selected:bg-brand/10 data-selected:font-semibold data-selected:text-brand"
											>
												{#snippet children({ selected })}
													<span class="min-w-0 flex-1 overflow-hidden">
														{#if item}{@render item(option)}{:else}<span class="block truncate"
																>{labelFn(option)}</span
															>{/if}
													</span>
													{#if selected}<Check class="ml-2 h-4 w-4 shrink-0 text-brand" />{/if}
												{/snippet}
											</Combobox.Item>
										{/each}
									</Combobox.Viewport>
								{/if}
							</div>
						</div>
					{/if}
				{/snippet}
			</Combobox.Content>
		</Combobox.Portal>
	</Combobox.Root>
	{#if error}<p id={errorId} class="ml-1 text-xs font-medium text-error">{error}</p>{/if}
</div>
