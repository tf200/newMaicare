<!--
	MultiSelect: pick several values from a short fixed list. Picked values show as chips
	with a remove button.
	Built on bits-ui Select (type="multiple"): Enter/Space/arrows open, arrows move, Enter or
	click toggles an option and keeps the list open, Escape and outside clicks close, focus
	returns to the trigger. The list is anchored to the whole field, not just the chevron.
-->
<script lang="ts">
	import { Select } from 'bits-ui';
	import { Check, ChevronDown, ChevronUp, ChevronsUpDown, X } from 'lucide-svelte';
	import { scale } from 'svelte/transition';
	import { m } from '$lib/paraglide/messages';
	import { multiSelectSizeClasses, type SelectSize } from './_sizes';

	type Option = { label: string; value: string };

	interface Props {
		label?: string;
		options?: Option[];
		value?: string[];
		placeholder?: string;
		error?: string;
		disabled?: boolean;
		size?: SelectSize;
		id?: string;
		removeLabel?: (label: string) => string;
	}

	const generatedId = $props.id();
	let {
		label,
		options = [],
		value = $bindable([]),
		placeholder = undefined,
		error = undefined,
		disabled = false,
		size = 'md',
		id = generatedId,
		removeLabel = (itemLabel: string) => `${m.clear_selection()}: ${itemLabel}`
	}: Props = $props();

	let open = $state(false);
	let anchorEl = $state<HTMLDivElement | null>(null);
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let errorId = $derived(`${id}-error`);
	let resolvedPlaceholder = $derived(placeholder ?? m.select_items_placeholder());
	let sizeClass = $derived(multiSelectSizeClasses[size]);
	let selectedOptions = $derived(options.filter((option) => value.includes(option.value)));

	function remove(optionValue: string) {
		value = value.filter((selectedValue) => selectedValue !== optionValue);
		// The chip (and its focused button) is gone; keep focus in the field.
		triggerEl?.focus({ preventScroll: true });
	}

	/** Clicks on the field itself (e.g. a chip's remove button) should not close the list. */
	function keepOpenInsideField(event: PointerEvent) {
		if (anchorEl && event.target instanceof Node && anchorEl.contains(event.target)) {
			event.preventDefault();
		}
	}
</script>

<div class="space-y-1.5">
	{#if label}<label for={id} class="text-sm font-medium text-text">{label}</label>{/if}

	<Select.Root type="multiple" bind:open bind:value items={options} {disabled}>
		<div
			bind:this={anchorEl}
			class="flex w-full flex-wrap items-center gap-1.5 rounded-control border bg-surface text-text transition-[border-color,box-shadow,background-color] duration-150 focus-within:ring-2 focus-within:ring-brand/20 {sizeClass} {error
				? 'border-error'
				: 'border-border'} {disabled ? 'opacity-60' : ''}"
		>
			{#if selectedOptions.length > 0}
				<div class="flex min-w-0 flex-wrap gap-1.5" aria-label={label}>
					{#each selectedOptions as item (item.value)}
						<span
							class="inline-flex min-w-0 items-center gap-1 rounded-lg bg-surface px-2 py-1 text-xs font-medium text-text shadow-sm ring-1 ring-border"
							transition:scale={{ duration: 150 }}
						>
							<span class="truncate">{item.label}</span>
							<button
								type="button"
								onclick={() => remove(item.value)}
								{disabled}
								aria-label={removeLabel(item.label)}
								class="shrink-0 rounded-full p-0.5 hover:bg-border/50 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
							>
								<X class="h-3 w-3" />
							</button>
						</span>
					{/each}
				</div>
			{/if}
			<Select.Trigger
				{id}
				bind:ref={triggerEl}
				aria-invalid={error ? true : undefined}
				aria-describedby={error ? errorId : undefined}
				class="inline-flex min-w-8 flex-1 items-center rounded-lg p-1 text-text-subtle outline-hidden hover:bg-border/50 focus-visible:ring-2 focus-visible:ring-brand/20 data-disabled:cursor-not-allowed {selectedOptions.length ===
				0
					? 'justify-between text-left'
					: 'justify-end self-stretch'}"
			>
				<span class={selectedOptions.length === 0 ? 'min-w-0 truncate' : 'sr-only'}>
					{resolvedPlaceholder}
				</span>
				<ChevronsUpDown class="h-4 w-4 shrink-0" aria-hidden="true" />
			</Select.Trigger>
		</div>

		<Select.Portal>
			<Select.Content
				customAnchor={anchorEl}
				sideOffset={8}
				collisionPadding={10}
				onInteractOutside={keepOpenInsideField}
				forceMount
			>
				{#snippet child({ wrapperProps, props, open: isOpen })}
					{#if isOpen}
						<div {...wrapperProps}>
							<div
								{...props}
								class="z-[9999] flex max-h-[min(15rem,var(--bits-select-content-available-height))] w-(--bits-select-anchor-width) min-w-40 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl outline-hidden data-[state=closed]:pointer-events-none!"
								transition:scale={{ start: 0.95, duration: 100 }}
							>
								<Select.ScrollUpButton
									class="flex h-6 shrink-0 items-center justify-center text-text-subtle"
								>
									<ChevronUp class="h-4 w-4" aria-hidden="true" />
								</Select.ScrollUpButton>
								<Select.Viewport class="min-h-0 flex-1 p-1">
									{#each options as option (option.value)}
										<Select.Item
											value={option.value}
											label={option.label}
											class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-text outline-hidden select-none data-disabled:cursor-not-allowed data-disabled:opacity-50 data-highlighted:bg-border/50 data-selected:bg-brand/10 data-selected:font-semibold data-selected:text-brand"
										>
											{#snippet children({ selected })}
												<span class="min-w-0 truncate">{option.label}</span>
												{#if selected}
													<Check class="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
												{/if}
											{/snippet}
										</Select.Item>
									{:else}
										<div class="p-3 text-center text-sm text-text-muted">
											{m.no_options_found()}
										</div>
									{/each}
								</Select.Viewport>
								<Select.ScrollDownButton
									class="flex h-6 shrink-0 items-center justify-center text-text-subtle"
								>
									<ChevronDown class="h-4 w-4" aria-hidden="true" />
								</Select.ScrollDownButton>
							</div>
						</div>
					{/if}
				{/snippet}
			</Select.Content>
		</Select.Portal>
	</Select.Root>

	{#if error}<p id={errorId} class="text-xs font-medium text-error">{error}</p>{/if}
</div>
