<!--
	Select: pick one value from a short fixed list.
	Built on bits-ui Select: Enter/Space/arrows open, arrows move, typing jumps to a matching
	option (also while closed), Enter picks, Escape and outside clicks close, focus returns to
	the trigger. Positioning, collision handling and scrolling the highlighted option into view
	are bits-ui too.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Select } from 'bits-ui';
	import { Check, ChevronDown, ChevronUp, ChevronsUpDown } from 'lucide-svelte';
	import { scale } from 'svelte/transition';
	import { m } from '$lib/paraglide/messages';
	import { selectSizeClasses, type SelectSize } from './_sizes';

	type Option = { label: string; value: string };

	interface Props {
		label?: string;
		options?: Option[];
		value?: string;
		onchange?: (value: string) => void;
		placeholder?: string;
		disabled?: boolean;
		error?: string;
		id?: string;
		className?: string;
		size?: SelectSize;
		/** Rendered inside the trigger before the selected label (e.g. an icon). */
		prefix?: Snippet;
	}

	const generatedId = $props.id();

	let {
		label,
		options = [],
		value = $bindable(),
		onchange,
		placeholder = undefined,
		disabled = false,
		error = undefined,
		id = generatedId,
		className = '',
		size = 'lg',
		prefix
	}: Props = $props();

	let open = $state(false);

	let resolvedPlaceholder = $derived(placeholder ?? m.select_placeholder());
	let errorId = $derived(`${id}-error`);
	let currentValue = $derived(value ?? '');
	let selected = $derived(options.find((opt) => opt.value === currentValue));
	let sizeClass = $derived(selectSizeClasses[size]);

	function handleValueChange(next: string) {
		if (next === currentValue) return;
		value = next;
		onchange?.(next);
	}
</script>

<div class="space-y-2 {className}">
	{#if label}
		<label for={id} class="ml-1 text-sm font-semibold text-text-muted">
			{label}
		</label>
	{/if}

	<Select.Root
		type="single"
		bind:open
		value={currentValue}
		onValueChange={handleValueChange}
		items={options}
		{disabled}
	>
		<Select.Trigger
			{id}
			aria-invalid={error ? true : undefined}
			aria-describedby={error ? errorId : undefined}
			class="flex w-full items-center justify-between rounded-xl border bg-surface text-left text-text outline-hidden transition-[border-color,box-shadow,background-color] duration-150 focus-visible:ring-2 focus-visible:ring-brand/20 data-disabled:cursor-not-allowed data-disabled:opacity-60 data-[state=open]:border-brand/50 data-[state=open]:ring-2 data-[state=open]:ring-brand/20 {sizeClass} {error
				? 'border-error'
				: 'border-border'} {disabled ? '' : 'hover:border-brand/50'}"
		>
			{#if prefix}
				{@render prefix()}
			{/if}
			<span class="min-w-0 flex-1 truncate {selected ? '' : 'text-text-subtle'}">
				{selected?.label || resolvedPlaceholder}
			</span>
			<ChevronsUpDown class="ml-2 h-4 w-4 shrink-0 text-text-subtle" aria-hidden="true" />
		</Select.Trigger>

		<Select.Portal>
			<Select.Content sideOffset={8} collisionPadding={10} forceMount>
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
											class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-text outline-hidden select-none data-disabled:cursor-not-allowed data-disabled:opacity-50 data-highlighted:bg-border/50 data-selected:bg-brand/10 data-selected:font-semibold data-selected:text-brand"
										>
											{#snippet children({ selected: isSelected })}
												<span class="min-w-0 truncate">{option.label}</span>
												{#if isSelected}
													<Check class="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
												{/if}
											{/snippet}
										</Select.Item>
									{:else}
										<div class="p-3 text-center text-sm text-text-muted">
											{m.no_options_available()}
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

	{#if error}
		<p id={errorId} class="ml-1 text-xs font-medium text-error">{error}</p>
	{/if}
</div>
