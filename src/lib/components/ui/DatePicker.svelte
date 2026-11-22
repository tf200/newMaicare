<!--
	DatePicker: pick one calendar date. `value` is a `YYYY-MM-DD` string ('' when cleared).
	Built on bits-ui DatePicker: a typeable date field (day/month/year segments, arrow keys
	step a segment, Backspace clears it) plus a calendar in a popover (positioning, focus trap,
	Escape and outside click close, focus returns to the trigger, min/max disabled days).
	The calendar panel with month and year views lives in `_DatePickerCalendar.svelte`.
	Converts between our string and the `@internationalized/date` CalendarDate bits-ui uses.
-->
<script lang="ts">
	import { DatePicker } from 'bits-ui';
	import { CalendarDate, today, getLocalTimeZone, type DateValue } from '@internationalized/date';
	import { Calendar as CalendarIcon, X } from 'lucide-svelte';
	import { scale } from 'svelte/transition';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { selectSizeClasses, type SelectSize } from './_sizes';
	import DatePickerCalendar from './_DatePickerCalendar.svelte';

	interface Props {
		label?: string;
		/** `YYYY-MM-DD`. Set to '' when the user clears the field. */
		value?: string;
		onchange?: (value: string) => void;
		error?: string;
		/** Earliest selectable date, `YYYY-MM-DD`. */
		minDate?: string;
		/** Latest selectable date, `YYYY-MM-DD`. */
		maxDate?: string;
		size?: SelectSize;
		/** @deprecated Use size="sm" instead */
		compact?: boolean;
		required?: boolean;
		id?: string;
	}

	const generatedId = $props.id();
	let {
		label,
		value = $bindable(),
		onchange,
		error = undefined,
		minDate = undefined,
		maxDate = undefined,
		size = 'lg',
		compact = false,
		required = false,
		id = generatedId
	}: Props = $props();

	/** Accepts `YYYY-MM-DD` (or an ISO string starting with it). */
	function toDateValue(input?: string): CalendarDate | undefined {
		const match = input ? /^(\d{4})-(\d{2})-(\d{2})/.exec(input) : null;
		if (!match) return undefined;
		const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
		if (!year || month < 1 || month > 12 || day < 1 || day > 31) return undefined;
		return new CalendarDate(year, month, day);
	}

	function toValueString(date: DateValue): string {
		const pad = (n: number, width = 2) => String(n).padStart(width, '0');
		return `${pad(date.year, 4)}-${pad(date.month)}-${pad(date.day)}`;
	}

	const locale = $derived(getLocale() === 'nl' ? 'nl-NL' : 'en-GB');
	const resolvedSize = $derived<SelectSize>(compact ? 'sm' : size);
	const sizeClass = $derived(selectSizeClasses[resolvedSize]);
	const errorId = $derived(`${id}-error`);
	const minValue = $derived(toDateValue(minDate));
	const maxValue = $derived(toDateValue(maxDate));

	let open = $state(false);
	// The bits-ui value lives here; it is only replaced from `value` when the caller changes it,
	// so a half-typed date in the field is not reset by our own updates.
	let internal = $state<DateValue | undefined>(toDateValue(value));
	let placeholder = $state<DateValue>(toDateValue(value) ?? today(getLocalTimeZone()));
	let lastEmitted = value ?? '';

	$effect.pre(() => {
		const next = value ?? '';
		if (next === lastEmitted) return;
		lastEmitted = next;
		internal = toDateValue(next);
		if (internal) placeholder = internal;
	});

	function commit(next: DateValue | undefined) {
		internal = next;
		// Report '' while a year is half typed (202 would be the year 0202) and for a typed date
		// outside minDate/maxDate (the field then shows as invalid), so callers only get real dates.
		const usable =
			next &&
			next.year >= 1000 &&
			!(minValue && next.compare(minValue) < 0) &&
			!(maxValue && next.compare(maxValue) > 0);
		const nextValue = usable ? toValueString(next) : '';
		if (nextValue === lastEmitted) return;
		lastEmitted = nextValue;
		value = nextValue;
		onchange?.(nextValue);
	}

	function handleOpenChange(isOpen: boolean) {
		// Each time it opens, show the selected month (or today's).
		if (isOpen) placeholder = internal ?? today(getLocalTimeZone());
	}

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
	{minValue}
	{maxValue}
	{required}
	weekStartsOn={1}
	weekdayFormat="short"
	granularity="day"
	calendarLabel={label ?? m.select_date_placeholder()}
	errorMessageId={error ? errorId : undefined}
>
	<div class="space-y-2">
		{#if label}
			<DatePicker.Label>
				{#snippet child({ props })}
					<label {...props} for={id} class="ml-1 text-sm font-semibold text-text-muted">
						{label}
					</label>
				{/snippet}
			</DatePicker.Label>
		{/if}

		<DatePicker.Input
			{id}
			aria-invalid={error ? true : undefined}
			aria-describedby={error ? errorId : undefined}
			class="flex w-full items-center gap-2 rounded-xl border bg-surface {sizeClass} text-left text-text transition-[border-color,box-shadow,background-color] duration-150 focus-within:ring-2 focus-within:ring-brand/20 data-disabled:opacity-60 data-invalid:border-error {error
				? 'border-error'
				: 'border-border'}"
		>
			{#snippet children({ segments })}
				<DatePicker.Trigger
					aria-label={m.select_date_placeholder()}
					class="-m-1 flex shrink-0 items-center justify-center rounded-md p-1 text-text-subtle hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
				>
					<CalendarIcon class="h-4 w-4" />
				</DatePicker.Trigger>
				<div class="flex min-w-0 flex-1 items-center font-medium tabular-nums">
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
				{#if internal && !required}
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
			<p id={errorId} class="ml-1 text-xs font-medium text-error">{error}</p>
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
							class="z-[9999] overflow-hidden rounded-2xl border border-border bg-surface shadow-xl outline-none"
							transition:scale={{ start: 0.95, duration: 150 }}
						>
							<DatePickerCalendar
								bind:placeholder
								{locale}
								previousLabel={m.previous_month()}
								nextLabel={m.next_month()}
								class="w-72 max-w-[calc(100vw-20px)] p-4"
							/>
						</div>
					</div>
				{/if}
			{/snippet}
		</DatePicker.Content>
	</DatePicker.Portal>
</DatePicker.Root>
