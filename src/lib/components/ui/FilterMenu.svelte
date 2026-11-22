<script module lang="ts">
	export type FilterItem = {
		key: string;
		label: string;
		type?: 'checkbox' | 'date';
	};

	export type FilterGroup = {
		label: string;
		items: FilterItem[];
	};

	export type FiltersState = Record<string, boolean | string | number | undefined>;
</script>

<!--
	FilterMenu: a "Filters" button that opens a panel of checkbox filters (and optional date
	filters), grouped under headings, with a count of active filters on the button.
	Built on bits-ui Popover (not DropdownMenu, since the panel holds date pickers): Enter/Space
	opens, focus moves into the panel, Escape and outside clicks close, focus returns to the
	trigger. Clicks and Escape inside a DatePicker's own popup (rendered elsewhere in the page)
	don't close the panel.
-->
<script lang="ts" generics="Filters extends FiltersState">
	import { Popover } from 'bits-ui';
	import { Filter, Check, ChevronDown } from 'lucide-svelte';
	import { scale } from 'svelte/transition';
	import DatePicker from './DatePicker.svelte';
	import { m } from '$lib/paraglide/messages';

	interface Props {
		filters: Filters;
		groups: FilterGroup[];
		onUpdate: (newFilters: Filters) => void;
		onClear?: () => void;
		title?: string;
		buttonLabel?: string;
		clearLabel?: string;
		iconOnly?: boolean;
	}

	let {
		filters,
		groups,
		onUpdate,
		onClear,
		title = m.filters(),
		buttonLabel = m.filters(),
		clearLabel = m.clear_all(),
		iconOnly = false
	}: Props = $props();

	let open = $state(false);

	function insideDatePickerPopup(target: EventTarget | null) {
		return target instanceof Element && target.closest('[data-date-picker-popup]') !== null;
	}

	function toggleFilter(key: string) {
		const current = filters[key] as boolean | undefined;
		// Toggle between true (active) and undefined (inactive)
		// This prevents sending ?param=false which might be interpreted as "must not be true"
		const next = current ? undefined : true;
		onUpdate({ ...filters, [key]: next });
	}

	const activeFilterCount = $derived.by(() => {
		let count = 0;
		for (const group of groups) {
			for (const item of group.items) {
				if (filters[item.key]) count++;
			}
		}
		return count;
	});
</script>

<Popover.Root bind:open>
	<Popover.Trigger
		aria-label={title || buttonLabel}
		class="group inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border bg-surface px-3 text-sm font-medium transition-all hover:border-brand/50 hover:text-text focus-visible:ring-2 focus-visible:ring-brand/20 focus-visible:outline-none data-[state=open]:border-brand/50 data-[state=open]:ring-2 data-[state=open]:ring-brand/20 sm:w-auto sm:justify-start {activeFilterCount >
		0
			? 'border-brand/20 bg-brand/5 text-brand'
			: 'border-border text-text-muted data-[state=open]:text-text'}"
	>
		<div class="flex items-center gap-2">
			<Filter class="h-4 w-4" />
			{#if !iconOnly}
				<span>{buttonLabel}</span>
			{/if}
			{#if activeFilterCount > 0}
				<span
					class="flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-brand/10 px-1 text-[10px] font-bold text-brand"
				>
					{activeFilterCount}
				</span>
			{/if}
		</div>
		<ChevronDown
			class="h-3.5 w-3.5 opacity-50 transition-transform group-data-[state=open]:rotate-180"
		/>
	</Popover.Trigger>

	<Popover.Portal>
		<Popover.Content
			align="end"
			sideOffset={8}
			collisionPadding={10}
			trapFocus={false}
			onInteractOutside={(event) => {
				if (insideDatePickerPopup(event.target)) event.preventDefault();
			}}
			onFocusOutside={(event) => {
				if (insideDatePickerPopup(event.target)) event.preventDefault();
			}}
			onEscapeKeydown={(event) => {
				if (insideDatePickerPopup(event.target)) event.preventDefault();
			}}
			forceMount
		>
			{#snippet child({ wrapperProps, props, open: isOpen })}
				{#if isOpen}
					<div {...wrapperProps}>
						<div
							{...props}
							aria-label={title}
							class="z-50 flex max-h-(--bits-popover-content-available-height) w-[min(340px,calc(100vw-20px))] flex-col rounded-2xl border border-border bg-surface shadow-xl focus:outline-none data-[state=closed]:pointer-events-none!"
							transition:scale={{ start: 0.95, duration: 100 }}
						>
							<div class="flex items-center justify-between border-b border-border px-4 py-3">
								<h3 class="text-sm font-semibold text-text">{title}</h3>
								{#if onClear && activeFilterCount > 0}
									<button
										type="button"
										onclick={() => onClear?.()}
										class="min-h-11 rounded-lg px-2 text-xs font-medium text-text-muted hover:text-brand hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
									>
										{clearLabel}
									</button>
								{/if}
							</div>

							<div class="max-h-[60vh] min-h-0 overflow-y-auto p-4">
								<div class="space-y-6">
									{#each groups as group (group.label)}
										<div>
											<h4 class="mb-3 text-xs font-bold tracking-wider text-text-subtle uppercase">
												{group.label}
											</h4>
											<div class="space-y-2">
												{#each group.items as item (item.key)}
													{#if item.type === 'date'}
														<div class="px-2 py-1">
															<label
																for={item.key}
																class="mb-1.5 block text-[10px] font-bold text-text-subtle uppercase"
															>
																{item.label}
															</label>
															<DatePicker
																id={item.key}
																value={filters[item.key] as string}
																onchange={(val) => onUpdate({ ...filters, [item.key]: val })}
															/>
														</div>
													{:else}
														{@const isChecked = Boolean(filters[item.key])}
														<button
															type="button"
															onclick={() => toggleFilter(item.key)}
															aria-pressed={isChecked}
															class="flex min-h-11 w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
														>
															<span class={isChecked ? 'font-medium text-text' : 'text-text-muted'}>
																{item.label}
															</span>
															<div
																class="flex h-5 w-5 items-center justify-center rounded border transition-all {isChecked
																	? 'border-brand-strong bg-brand-strong text-surface'
																	: 'border-border bg-surface'}"
															>
																{#if isChecked}
																	<Check class="h-3.5 w-3.5" />
																{/if}
															</div>
														</button>
													{/if}
												{/each}
											</div>
										</div>
									{/each}
								</div>
							</div>
						</div>
					</div>
				{/if}
			{/snippet}
		</Popover.Content>
	</Popover.Portal>
</Popover.Root>
