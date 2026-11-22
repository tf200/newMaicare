<!--
	DateTimePicker: pick a date and a time (24h). `value` in: anything `new Date()` parses
	(e.g. `2026-11-22T09:30` local or an ISO string from the API). `value` out: a UTC ISO string
	from `Date.toISOString()`, or '' when the user clears the field.
	Built on bits-ui DatePicker with minute granularity: a typeable field (day, month, year, hour,
	minute segments) plus a popover (positioning, focus trap, Escape and outside click close,
	focus returns to the trigger). The popover holds the shared calendar panel
	(`_DatePickerCalendar.svelte`) and hour/minute selects. Picking a day keeps the chosen time
	and leaves the popover open so the time can be adjusted.
-->
<script lang="ts">
	import { DatePicker } from 'bits-ui';
	import { CalendarDateTime, type DateValue } from '@internationalized/date';
	import { Calendar as CalendarIcon, Clock, X } from 'lucide-svelte';
	import { scale } from 'svelte/transition';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import DatePickerCalendar from './_DatePickerCalendar.svelte';

	interface Props {
		label?: string;
		value?: string;
		error?: string;
		id?: string;
		previousLabel?: string;
		nextLabel?: string;
		changeViewLabel?: string;
	}

	const generatedId = $props.id();
	let {
		label = undefined,
		value = $bindable(),
		error = undefined,
		id = generatedId,
		previousLabel = m.previous(),
		nextLabel = m.next(),
		changeViewLabel = m.select_date_time_placeholder()
	}: Props = $props();

	const MINUTE_STEP = 5;

	function toDateTime(input?: string): CalendarDateTime | undefined {
		if (!input) return undefined;
		const date = new Date(input);
		if (Number.isNaN(date.getTime())) return undefined;
		return new CalendarDateTime(
			date.getFullYear(),
			date.getMonth() + 1,
			date.getDate(),
			date.getHours(),
			date.getMinutes()
		);
	}

	function toValueString(date: DateValue): string {
		const time = 'hour' in date ? date : { hour: 0, minute: 0 };
		return new Date(date.year, date.month - 1, date.day, time.hour, time.minute).toISOString();
	}

	/** Now, with minutes rounded down to the step: the default time when nothing is chosen. */
	function defaultDateTime(): CalendarDateTime {
		const now = new Date();
		return new CalendarDateTime(
			now.getFullYear(),
			now.getMonth() + 1,
			now.getDate(),
			now.getHours(),
			now.getMinutes() - (now.getMinutes() % MINUTE_STEP)
		);
	}

	const locale = $derived(getLocale() === 'nl' ? 'nl-NL' : 'en-GB');
	const dialogLabel = $derived(label ?? m.select_date_time_placeholder());
	const errorId = $derived(`${id}-error`);

	// The bits-ui value lives here; it is only replaced from `value` when the caller changes it,
	// so a half-typed value in the field is not reset by our own updates.
	let internal = $state<CalendarDateTime | undefined>(toDateTime(value));
	let placeholder = $state<DateValue>(toDateTime(value) ?? defaultDateTime());
	let open = $state(false);
	let lastEmitted = value ?? '';

	$effect.pre(() => {
		const next = value ?? '';
		if (next === lastEmitted) return;
		lastEmitted = next;
		internal = toDateTime(next);
		if (internal) placeholder = internal;
	});

	/** The time shown in the selects: the value's, else the default. */
	const time = $derived.by(() => {
		const source = internal ?? (placeholder as CalendarDateTime);
		return { hour: source.hour ?? 0, minute: source.minute ?? 0 };
	});
	const minuteOptions = $derived.by(() => {
		const options = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => i * MINUTE_STEP);
		if (!options.includes(time.minute)) options.push(time.minute);
		return options.sort((a, b) => a - b);
	});

	function commit(next: DateValue | undefined) {
		let dateTime: CalendarDateTime | undefined;
		if (next) {
			// A day picked in the calendar keeps the time already chosen.
			const t = 'hour' in next ? next : time;
			dateTime = new CalendarDateTime(next.year, next.month, next.day, t.hour, t.minute);
		}
		internal = dateTime;
		// While a year is half typed (e.g. 202), report '' rather than the year 0202.
		const nextValue = dateTime && dateTime.year >= 1000 ? toValueString(dateTime) : '';
		if (nextValue === lastEmitted) return;
		lastEmitted = nextValue;
		value = nextValue;
	}

	function setTime(part: 'hour' | 'minute', amount: number) {
		const base = internal ?? (placeholder as CalendarDateTime);
		commit(
			new CalendarDateTime(base.year, base.month, base.day, time.hour, time.minute).set({
				[part]: amount
			})
		);
	}

	function handleOpenChange(isOpen: boolean) {
		if (isOpen) placeholder = internal ?? defaultDateTime();
	}

	const selectClass =
		'w-full rounded-lg border border-border bg-surface px-2 py-2 text-sm text-text outline-hidden focus:ring-2 focus:ring-brand/20';

	/**
	 * Move focus to the selected (or today's) day once the popover is positioned. bits-ui's own
	 * `initialFocus` focuses before positioning without `preventScroll`, which jumps the page.
	 */
	function focusSelectedDay(event: Event) {
		event.preventDefault();
		const content = event.target instanceof HTMLElement ? event.target : document;
		requestAnimationFrame(() => {
			content
				.querySelector<HTMLElement>('[data-bits-day][data-focused], [data-bits-day][tabindex="0"]')
				?.focus({ preventScroll: true });
		});
	}
</script>

<DatePicker.Root
	bind:value={() => internal, commit}
	bind:placeholder
	bind:open
	onOpenChange={handleOpenChange}
	{locale}
	weekStartsOn={1}
	weekdayFormat="short"
	granularity="minute"
	hourCycle={24}
	closeOnDateSelect={false}
	preventDeselect
	calendarLabel={dialogLabel}
	errorMessageId={error ? errorId : undefined}
>
	<div class="space-y-1.5">
		{#if label}
			<DatePicker.Label>
				{#snippet child({ props })}
					<label {...props} for={id} class="text-sm font-medium text-text">
						{label}
					</label>
				{/snippet}
			</DatePicker.Label>
		{/if}

		<DatePicker.Input
			{id}
			aria-invalid={error ? true : undefined}
			aria-describedby={error ? errorId : undefined}
			class="flex min-h-9 w-full items-center gap-2 rounded-control border bg-surface px-3 py-[7px] text-left text-sm text-text transition-[border-color,box-shadow,background-color] duration-150 focus-within:ring-2 focus-within:ring-brand/20 data-invalid:border-error {error
				? 'border-error'
				: 'border-border'}"
		>
			{#snippet children({ segments })}
				<DatePicker.Trigger
					aria-label={m.select_date_time_placeholder()}
					class="-m-1 flex shrink-0 items-center justify-center rounded-md p-1 text-text-muted hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
				>
					<CalendarIcon class="h-4 w-4" />
				</DatePicker.Trigger>
				<div class="flex min-w-0 flex-1 flex-wrap items-center font-medium tabular-nums">
					{#each segments as { part, value: segmentValue }, i (i)}
						<DatePicker.Segment
							{part}
							class={part === 'literal'
								? 'px-px text-text-subtle'
								: 'rounded-sm px-0.5 outline-none focus:bg-brand/15 focus:text-text aria-[valuetext=Empty]:font-normal aria-[valuetext=Empty]:text-text-subtle'}
						>
							{segmentValue}
						</DatePicker.Segment>
					{/each}
				</div>
				{#if internal}
					<button
						type="button"
						aria-label={m.clear_selection()}
						onclick={() => commit(undefined)}
						class="-m-1 flex shrink-0 items-center justify-center rounded-md p-1 text-text-subtle hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
					>
						<X class="h-4 w-4" />
					</button>
				{/if}
			{/snippet}
		</DatePicker.Input>

		{#if error}
			<p id={errorId} class="text-xs font-medium text-error">{error}</p>
		{/if}
	</div>

	<DatePicker.Portal>
		<DatePicker.Content
			sideOffset={8}
			collisionPadding={10}
			align="start"
			forceMount
			onOpenAutoFocus={focusSelectedDay}
		>
			{#snippet child({ wrapperProps, props, open: isOpen })}
				{#if isOpen}
					<div {...wrapperProps}>
						<div
							{...props}
							data-date-picker-popup
							aria-label={dialogLabel}
							class="z-[9999] flex w-[min(28rem,calc(100vw-20px))] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl outline-none sm:flex-row"
							transition:scale={{ start: 0.95, duration: 150 }}
						>
							<DatePickerCalendar
								bind:placeholder
								{locale}
								{previousLabel}
								{nextLabel}
								{changeViewLabel}
							/>

							<div
								class="flex w-full flex-col border-t border-border p-4 sm:w-40 sm:border-t-0 sm:border-l"
							>
								<div class="mb-4 flex items-center gap-2">
									<Clock class="h-4 w-4 text-text-muted" />
									<span class="text-xs font-semibold text-text-muted">{m.time()}</span>
								</div>
								<div class="grid flex-1 grid-cols-2 gap-4 sm:flex sm:flex-col sm:justify-center">
									<div class="space-y-1.5">
										<label for="{id}-hour" class="text-xs font-medium text-text-muted">
											{m.hour()}
										</label>
										<select
											id="{id}-hour"
											value={time.hour}
											onchange={(e) => setTime('hour', Number(e.currentTarget.value))}
											class={selectClass}
										>
											{#each Array.from({ length: 24 }, (_, i) => i) as h (h)}
												<option value={h}>{String(h).padStart(2, '0')}</option>
											{/each}
										</select>
									</div>
									<div class="space-y-1.5">
										<label for="{id}-minute" class="text-xs font-medium text-text-muted">
											{m.minute()}
										</label>
										<select
											id="{id}-minute"
											value={time.minute}
											onchange={(e) => setTime('minute', Number(e.currentTarget.value))}
											class={selectClass}
										>
											{#each minuteOptions as min (min)}
												<option value={min}>{String(min).padStart(2, '0')}</option>
											{/each}
										</select>
									</div>
								</div>
							</div>
						</div>
					</div>
				{/if}
			{/snippet}
		</DatePicker.Content>
	</DatePicker.Portal>
</DatePicker.Root>
