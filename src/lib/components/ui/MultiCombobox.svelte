<!--
	MultiCombobox: type to search, pick several. Options come from `loadOptions(query)`
	(usually the API), debounced, with loading, empty and error states. Picked values show
	as chips with a remove button; the search input sits after the chips.
	Built on bits-ui Combobox (type="multiple"): clicking the input, typing or the chevron
	opens the list, arrows move, Enter or click toggles an option and keeps the list open,
	Escape and outside clicks close, focus stays on the input. bits-ui also handles ARIA
	and positioning.

	Chip labels are remembered from every option that has loaded, so chips stay when the
	search changes. Values whose label is not known yet (set before any options load) are
	looked up once with an empty query; any still unknown show as a "+N" chip.
-->
<script lang="ts" generics="Option">
	import { Combobox } from 'bits-ui';
	import { Check, ChevronsUpDown, Loader2, X } from 'lucide-svelte';
	import { scale } from 'svelte/transition';
	import { SvelteMap } from 'svelte/reactivity';
	import { m } from '$lib/paraglide/messages';
	import { selectSizeClasses, type SelectSize } from './_sizes';

	interface Props {
		label?: string;
		value?: string[];
		placeholder?: string;
		searchPlaceholder?: string;
		error?: string;
		size?: SelectSize;
		id?: string;
		loadOptions: (query: string) => Promise<Option[]>;
		labelFn?: (opt: Option) => string;
		valueFn?: (opt: Option) => string;
		loadErrorText?: string;
	}

	const generatedId = $props.id();
	let {
		label,
		value = $bindable<string[]>([]),
		placeholder = undefined,
		searchPlaceholder = undefined,
		error = undefined,
		size = 'md',
		id = generatedId,
		loadOptions,
		labelFn = (opt: Option) => String((opt as { label?: unknown } | null)?.label ?? ''),
		valueFn = (opt: Option) => String((opt as { value?: unknown } | null)?.value ?? ''),
		loadErrorText = m.options_load_error()
	}: Props = $props();

	let open = $state(false);
	let isLoading = $state(false);
	let options = $state<Option[]>([]);
	let searchQuery = $state('');
	let loadError = $state(false);
	let requestSequence = 0;
	let debounceTimer: ReturnType<typeof setTimeout> | undefined;
	let inputEl = $state<HTMLInputElement | null>(null);
	let fieldEl = $state<HTMLDivElement | null>(null);
	let contentEl = $state<HTMLElement | null>(null);
	/** Labels of every option seen so far, by value. */
	const knownLabels = new SvelteMap<string, string>();
	let triedResolvingLabels = false;

	let resolvedPlaceholder = $derived(placeholder ?? m.select_items_placeholder());
	let resolvedSearchPlaceholder = $derived(searchPlaceholder ?? m.search_placeholder_short());
	let sizeClass = $derived(selectSizeClasses[size]);
	let errorId = $derived(`${id}-error`);

	let selectedChips = $derived(
		value.filter((v) => knownLabels.has(v)).map((v) => ({ value: v, label: knownLabels.get(v)! }))
	);
	let unknownCount = $derived(value.length - selectedChips.length);

	function remember(list: Option[]) {
		for (const opt of list) knownLabels.set(valueFn(opt), labelFn(opt));
	}

	// A preset value (e.g. an edit form) has no labels yet: look them up once.
	$effect(() => {
		if (triedResolvingLabels || value.length === 0) return;
		if (value.every((v) => knownLabels.has(v))) return;
		triedResolvingLabels = true;
		loadOptions('')
			.then((result) => remember(result ?? []))
			.catch(() => {});
	});

	$effect(() => () => {
		if (debounceTimer) clearTimeout(debounceTimer);
		requestSequence += 1;
	});

	async function fetchOptions(query: string) {
		const sequence = ++requestSequence;
		isLoading = true;
		loadError = false;
		try {
			const result = (await loadOptions(query)) || [];
			if (sequence !== requestSequence) return;
			options = result;
			remember(result);
		} catch (e) {
			console.error(e);
			if (sequence !== requestSequence) return;
			options = [];
			loadError = true;
		} finally {
			if (sequence === requestSequence) {
				isLoading = false;
				highlightFirstWhenIdle();
			}
		}
	}

	/** See Combobox: results arrive after bits-ui looked for an option to highlight. */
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
		open = next;
		if (next) {
			void fetchOptions(searchQuery);
		} else {
			if (debounceTimer) clearTimeout(debounceTimer);
			requestSequence += 1;
			isLoading = false;
			searchQuery = '';
		}
	}

	function handleInput(event: Event) {
		const query = (event.currentTarget as HTMLInputElement).value;
		searchQuery = query;
		if (debounceTimer) clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => void fetchOptions(query), 300);
	}

	function remove(val: string) {
		value = value.filter((v: string) => v !== val);
		// The chip (and its focused button) is gone; keep focus in the field.
		inputEl?.focus({ preventScroll: true });
	}

	/** Backspace in an empty search removes the last chip. */
	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Backspace' && searchQuery === '' && value.length > 0) {
			value = value.slice(0, -1);
		}
	}

	/** Clicks on the field itself (chips, the input) should not close the list. */
	function keepOpenInsideField(event: PointerEvent) {
		if (fieldEl && event.target instanceof Node && fieldEl.contains(event.target)) {
			event.preventDefault();
		}
	}
</script>

<div class="space-y-2">
	{#if label}
		<label for={id} class="ml-1 text-sm font-semibold text-text-muted">
			{label}
		</label>
	{/if}

	<Combobox.Root type="multiple" bind:open={() => open, setOpen} bind:value>
		<div
			bind:this={fieldEl}
			class="flex w-full flex-wrap items-center gap-2 rounded-xl border bg-surface {sizeClass} text-text transition-[border-color,box-shadow,background-color] duration-150 focus-within:ring-2 focus-within:ring-brand/20 {error
				? 'border-error'
				: 'border-border'}"
		>
			{#each selectedChips as chip (chip.value)}
				<span
					class="inline-flex min-w-0 items-center gap-1 rounded-lg bg-surface px-2 py-1 text-xs font-medium text-text shadow-sm ring-1 ring-border"
					transition:scale={{ duration: 150 }}
				>
					<span class="truncate">{chip.label}</span>
					<button
						type="button"
						onclick={() => remove(chip.value)}
						aria-label={`${m.remove()} ${chip.label}`}
						class="shrink-0 cursor-pointer rounded-full p-0.5 hover:bg-border/50 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
					>
						<X class="h-3 w-3" />
					</button>
				</span>
			{/each}
			{#if unknownCount > 0}
				<span
					class="inline-flex items-center rounded-lg bg-surface px-2 py-1 text-xs font-medium text-text-muted ring-1 ring-border"
				>
					+{unknownCount}
				</span>
			{/if}

			<Combobox.Input
				{id}
				bind:ref={inputEl}
				oninput={handleInput}
				onkeydown={handleKeydown}
				onclick={() => setOpen(true)}
				placeholder={value.length === 0
					? open
						? resolvedSearchPlaceholder
						: resolvedPlaceholder
					: ''}
				autocomplete="off"
				aria-invalid={error ? true : undefined}
				aria-describedby={error ? errorId : undefined}
				aria-label={label ? undefined : resolvedPlaceholder}
			>
				{#snippet child({ props })}
					<!-- The input shows our text, not bits-ui's (which would show the picked label). -->
					<input
						{...props}
						value={searchQuery}
						class="min-w-24 flex-1 border-0 bg-transparent p-0 [font-size:inherit] text-text shadow-none outline-hidden placeholder:text-text-subtle focus:ring-0"
					/>
				{/snippet}
			</Combobox.Input>
			<Combobox.Trigger
				tabindex={-1}
				class="ml-auto shrink-0 rounded-lg p-1 text-text-subtle hover:text-text"
			>
				<ChevronsUpDown class="h-4 w-4" aria-hidden="true" />
			</Combobox.Trigger>
		</div>

		<Combobox.Portal>
			<Combobox.Content
				customAnchor={fieldEl}
				sideOffset={8}
				collisionPadding={10}
				onInteractOutside={keepOpenInsideField}
				bind:ref={contentEl}
				forceMount
			>
				{#snippet child({ wrapperProps, props, open: isOpen })}
					{#if isOpen}
						<div {...wrapperProps}>
							<div
								{...props}
								class="z-[9999] flex max-h-[min(15rem,var(--bits-combobox-content-available-height))] w-(--bits-combobox-anchor-width) min-w-48 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl outline-hidden data-[state=closed]:pointer-events-none!"
								transition:scale={{ start: 0.95, duration: 100 }}
							>
								{#if isLoading}
									<div class="flex items-center justify-center p-4 text-text-subtle" role="status">
										<Loader2 class="mr-2 h-4 w-4 animate-spin" />
										{m.loading()}...
									</div>
								{:else if loadError}
									<div class="p-3 text-center text-sm text-error" role="alert">{loadErrorText}</div>
								{:else if options.length === 0}
									<div class="p-3 text-center text-sm text-text-muted">
										{m.no_results_found()}
									</div>
								{:else}
									<Combobox.Viewport class="min-h-0 flex-1 p-1">
										{#each options as option (valueFn(option))}
											<Combobox.Item
												value={valueFn(option)}
												label={labelFn(option)}
												class="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm text-text outline-hidden select-none data-disabled:cursor-not-allowed data-disabled:opacity-50 data-highlighted:bg-border/50 data-selected:bg-brand/10 data-selected:font-semibold data-selected:text-brand"
											>
												{#snippet children({ selected })}
													<span class="truncate">{labelFn(option)}</span>
													{#if selected}
														<Check class="h-4 w-4 shrink-0 text-brand" />
													{/if}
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
	{#if error}
		<p id={errorId} class="ml-1 text-xs font-medium text-error">{error}</p>
	{/if}
</div>
