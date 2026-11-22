<!--
	Internal: the calendar panel shared by DatePicker and DateTimePicker. Must be rendered inside
	a bits-ui DatePicker.Root (it uses DatePicker.Calendar and its parts).

	bits-ui handles the day grid: arrow keys, Enter/Space to select, min/max disabled days, ARIA
	grid semantics. bits-ui has no PageUp/PageDown/Home/End, so we add them (PageUp/PageDown:
	month, Shift+PageUp/PageDown: year, Home/End: start/end of the week, Monday first).
	We also add a month and a year view (click the heading) that move the visible month via
	`placeholder`.
-->
<script lang="ts">
	import { DatePicker } from 'bits-ui';
	import type { DateValue } from '@internationalized/date';
	import { ChevronLeft, ChevronRight } from 'lucide-svelte';
	import { tick } from 'svelte';
	import { fade, fly } from 'svelte/transition';

	interface Props {
		/** The visible month (bits-ui `placeholder`). */
		placeholder: DateValue;
		/** BCP 47 locale for month and weekday names. */
		locale: string;
		previousLabel: string;
		nextLabel: string;
		/** Accessible label for the heading button that switches days/months/years view. */
		changeViewLabel?: string;
		class?: string;
	}

	let {
		placeholder = $bindable(),
		locale,
		previousLabel,
		nextLabel,
		changeViewLabel,
		class: className = 'w-full p-4 sm:w-72'
	}: Props = $props();

	type View = 'days' | 'months' | 'years';
	let view = $state<View>('days');
	let panelEl = $state<HTMLElement>();

	const monthNames = $derived.by(() => {
		const formatter = new Intl.DateTimeFormat(locale, { month: 'short' });
		return Array.from({ length: 12 }, (_, i) => formatter.format(new Date(2023, i, 1)));
	});
	const startYear = $derived(Math.floor(placeholder.year / 12) * 12);
	const years = $derived(Array.from({ length: 12 }, (_, i) => startYear + i));

	const headerText = $derived.by(() => {
		if (view === 'days') {
			return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
				new Date(placeholder.year, placeholder.month - 1, 1)
			);
		}
		if (view === 'months') return String(placeholder.year);
		return `${startYear} - ${startYear + 11}`;
	});

	function toggleView() {
		view = view === 'days' ? 'months' : view === 'months' ? 'years' : 'days';
	}

	function step(direction: 1 | -1) {
		placeholder = placeholder.add({ years: direction * (view === 'months' ? 1 : 12) });
	}

	async function focusIn(selector: string) {
		await tick();
		panelEl?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
	}

	function selectMonth(month: number) {
		placeholder = placeholder.set({ month, day: 1 });
		view = 'days';
		void focusIn('[data-bits-day][tabindex="0"]');
	}

	function selectYear(year: number) {
		placeholder = placeholder.set({ year, day: 1 });
		view = 'months';
		void focusIn('[data-view="months"] [data-view-current]');
	}

	const pad = (n: number, width = 2) => String(n).padStart(width, '0');

	/** PageUp/PageDown (Shift: year) and Home/End on a focused day. */
	async function handleGridKeydown(event: KeyboardEvent) {
		const cell = event.target as HTMLElement | null;
		if (!cell?.hasAttribute('data-bits-day')) return;
		const match = /^(\d{4,})-(\d{2})-(\d{2})/.exec(cell.getAttribute('data-value') ?? '');
		if (!match) return;
		const current = placeholder.set({
			year: Number(match[1]),
			month: Number(match[2]),
			day: Number(match[3])
		});
		const weekday = (new Date(current.year, current.month - 1, current.day).getDay() + 6) % 7;
		const amount = event.shiftKey ? { years: 1 } : { months: 1 };
		let target: DateValue;
		if (event.key === 'PageDown') target = current.add(amount);
		else if (event.key === 'PageUp') target = current.subtract(amount);
		else if (event.key === 'Home') target = current.subtract({ days: weekday });
		else if (event.key === 'End') target = current.add({ days: 6 - weekday });
		else return;
		event.preventDefault();
		event.stopPropagation();
		placeholder = target;
		const key = `${pad(target.year, 4)}-${pad(target.month)}-${pad(target.day)}`;
		await focusIn(`[data-bits-day][data-value^="${key}"]`);
	}

	const navButton =
		'flex min-h-10 min-w-10 items-center justify-center rounded-lg text-text hover:bg-border/50 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none data-disabled:cursor-not-allowed data-disabled:opacity-40 data-disabled:hover:bg-transparent';
	const pickButton =
		'rounded-lg py-3 text-sm focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none';
	const pickCurrent = 'bg-brand-strong font-bold text-surface hover:opacity-90';
	const pickOther = 'font-medium text-text hover:bg-border/50';
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (keys are handled for the day cells inside) -->
<div bind:this={panelEl} class={className} onkeydown={handleGridKeydown}>
	<DatePicker.Calendar>
		{#snippet children({ months, weekdays })}
			<DatePicker.Header class="mb-4 flex items-center justify-between">
				{#if view === 'days'}
					<DatePicker.PrevButton aria-label={previousLabel} class={navButton}>
						<ChevronLeft class="h-5 w-5" />
					</DatePicker.PrevButton>
				{:else}
					<button
						type="button"
						aria-label={previousLabel}
						class={navButton}
						onclick={() => step(-1)}
					>
						<ChevronLeft class="h-5 w-5" />
					</button>
				{/if}
				<button
					type="button"
					onclick={toggleView}
					aria-label={changeViewLabel ? `${changeViewLabel}: ${headerText}` : undefined}
					aria-live="polite"
					class="min-h-10 rounded-lg px-2 font-semibold text-text capitalize transition-colors hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
				>
					{headerText}
				</button>
				{#if view === 'days'}
					<DatePicker.NextButton aria-label={nextLabel} class={navButton}>
						<ChevronRight class="h-5 w-5" />
					</DatePicker.NextButton>
				{:else}
					<button type="button" aria-label={nextLabel} class={navButton} onclick={() => step(1)}>
						<ChevronRight class="h-5 w-5" />
					</button>
				{/if}
			</DatePicker.Header>

			<div class="relative grid min-h-[240px] grid-cols-1 grid-rows-1">
				{#if view === 'days'}
					<div
						class="col-start-1 row-start-1 w-full"
						in:fly={{ y: 10, duration: 200, delay: 50 }}
						out:fade={{ duration: 150 }}
					>
						{#each months as month (month.value.toString())}
							<DatePicker.Grid class="block w-full select-none">
								<DatePicker.GridHead class="block">
									<DatePicker.GridRow class="grid grid-cols-7 gap-1">
										{#each weekdays as day, i (i)}
											<DatePicker.HeadCell
												class="py-1 text-center text-xs font-medium text-text-muted"
											>
												{day}
											</DatePicker.HeadCell>
										{/each}
									</DatePicker.GridRow>
								</DatePicker.GridHead>
								<DatePicker.GridBody class="mt-2 grid gap-1">
									{#each month.weeks as weekDates, w (w)}
										<DatePicker.GridRow class="grid grid-cols-7 gap-1">
											{#each weekDates as date (date.toString())}
												<DatePicker.Cell {date} month={month.value} class="p-0">
													<DatePicker.Day
														class="flex aspect-square w-full cursor-pointer items-center justify-center rounded-lg text-sm font-medium text-text hover:bg-border/50 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none data-disabled:cursor-not-allowed data-disabled:opacity-40 data-disabled:hover:bg-transparent data-outside-month:invisible data-selected:bg-brand-strong data-selected:font-bold data-selected:text-surface data-selected:hover:opacity-90 data-today:not-data-selected:text-brand data-unavailable:line-through"
													/>
												</DatePicker.Cell>
											{/each}
										</DatePicker.GridRow>
									{/each}
								</DatePicker.GridBody>
							</DatePicker.Grid>
						{/each}
					</div>
				{:else if view === 'months'}
					<div
						data-view="months"
						class="col-start-1 row-start-1 grid w-full grid-cols-3 content-start gap-2"
						in:fly={{ y: 10, duration: 200, delay: 50 }}
						out:fade={{ duration: 150 }}
					>
						{#each monthNames as name, i (i)}
							{@const current = placeholder.month === i + 1}
							<button
								type="button"
								onclick={() => selectMonth(i + 1)}
								aria-pressed={current}
								data-view-current={current ? '' : undefined}
								class="{pickButton} {current ? pickCurrent : pickOther}"
							>
								{name}
							</button>
						{/each}
					</div>
				{:else}
					<div
						class="col-start-1 row-start-1 grid w-full grid-cols-3 content-start gap-2"
						in:fly={{ y: 10, duration: 200, delay: 50 }}
						out:fade={{ duration: 150 }}
					>
						{#each years as year (year)}
							{@const current = placeholder.year === year}
							<button
								type="button"
								onclick={() => selectYear(year)}
								aria-pressed={current}
								data-view-current={current ? '' : undefined}
								class="{pickButton} {current ? pickCurrent : pickOther}"
							>
								{year}
							</button>
						{/each}
					</div>
				{/if}
			</div>
		{/snippet}
	</DatePicker.Calendar>
</div>
