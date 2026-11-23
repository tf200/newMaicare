<script lang="ts">
	import { ChevronLeft, ChevronRight, Plus } from 'lucide-svelte';
	import { SvelteDate, SvelteMap } from 'svelte/reactivity';
	import type { Appointment } from '$lib/types/appointments';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';

	type CalendarView = 'month' | 'week' | 'day' | 'agenda';

	interface Props {
		appointments: Appointment[];
		onAddAppointment?: (date: Date) => void;
		onEditAppointment?: (appointment: Appointment) => void;
		onRangeChange?: (range: { start: Date; end: Date; view: CalendarView }) => void;
		selectedDate?: Date;
		initialView?: CalendarView;
		loading?: boolean;
		initialLoading?: boolean;
		hasLoaded?: boolean;
	}

	let {
		appointments = [],
		onAddAppointment,
		onEditAppointment,
		onRangeChange,
		selectedDate = new Date(),
		initialView = 'month',
		loading = false,
		initialLoading = false,
		hasLoaded = false
	}: Props = $props();

	let view = $derived<CalendarView>(initialView);

	// On a phone the month grid does not fit; open the list instead.
	$effect.pre(() => {
		if (
			initialView === 'month' &&
			typeof window !== 'undefined' &&
			window.matchMedia('(max-width: 639px)').matches
		) {
			view = 'agenda';
		}
	});
	let viewDate = $derived<Date>(new SvelteDate(selectedDate));
	let weekScrollEl = $state<HTMLDivElement>();
	let dayScrollEl = $state<HTMLDivElement>();
	let lastAutoScrollKey = $state('');

	const resolveLocale = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');

	$effect(() => {
		if (view !== 'week' && view !== 'day') return;
		const today = new Date();
		const key = `${view}-${view === 'week' ? weekStart.toISOString() : startOfDay(viewDate).toISOString()}`;
		if (lastAutoScrollKey === key) return;

		const targetEl = view === 'week' ? weekScrollEl : dayScrollEl;
		if (!targetEl) return;

		// Auto-scroll to current time when looking at today
		const isViewingToday =
			view === 'day'
				? isSameDay(viewDate, today)
				: today >= weekStart && today < addDays(weekStart, 7);

		if (!isViewingToday) {
			lastAutoScrollKey = key;
			return;
		}

		const minutes = today.getHours() * 60 + today.getMinutes();
		const slotHeight = view === 'week' ? WEEK_SLOT_HEIGHT_PX : DAY_SLOT_HEIGHT_PX;
		const y = (minutes / SLOT_MINUTES) * slotHeight;
		targetEl.scrollTop = Math.max(0, y - 160);
		lastAutoScrollKey = key;
	});

	const startOfDay = (date: Date) => {
		const d = new SvelteDate(date);
		d.setHours(0, 0, 0, 0);
		return d;
	};

	const addDays = (date: Date, amount: number) => {
		const d = new SvelteDate(date);
		d.setDate(d.getDate() + amount);
		return d;
	};

	const formatDate = (date: Date, options: Intl.DateTimeFormatOptions) =>
		new Intl.DateTimeFormat(resolveLocale(), options).format(date);

	const daysOfWeek = $derived.by(() => {
		const formatter = new Intl.DateTimeFormat(resolveLocale(), { weekday: 'short' });
		// 2 January 2023 is a Monday: weeks start on Monday, as Dutch calendars do.
		const base = new Date(Date.UTC(2023, 0, 2));
		return Array.from({ length: 7 }, (_, i) => formatter.format(addDays(base, i)));
	});
	const months = $derived.by(() => {
		const formatter = new Intl.DateTimeFormat(resolveLocale(), { month: 'long' });
		return Array.from({ length: 12 }, (_, i) => formatter.format(new Date(Date.UTC(2023, i, 1))));
	});

	const isSameDay = (a: Date, b: Date) =>
		a.getFullYear() === b.getFullYear() &&
		a.getMonth() === b.getMonth() &&
		a.getDate() === b.getDate();

	const isToday = (date: Date) => isSameDay(date, new Date());

	const currentMonth = $derived(viewDate.getMonth());
	const currentYear = $derived(viewDate.getFullYear());

	const monthCells = $derived.by(() => {
		const firstOfMonth = new Date(currentYear, currentMonth, 1);
		const firstDay = (firstOfMonth.getDay() + 6) % 7;
		const gridStart = new Date(currentYear, currentMonth, 1 - firstDay);
		const cells: Array<{ date: Date; isCurrentMonth: boolean }> = [];
		for (let i = 0; i < 42; i++) {
			const date = addDays(gridStart, i);
			cells.push({ date, isCurrentMonth: date.getMonth() === currentMonth });
		}
		return cells;
	});

	const weekStart = $derived.by(() => {
		const d = startOfDay(viewDate);
		return addDays(d, -((d.getDay() + 6) % 7));
	});

	const weekDays = $derived.by(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)));

	const agendaRangeStart = $derived(weekStart);
	const agendaRangeEnd = $derived.by(() => addDays(agendaRangeStart, 7));

	// Compute current view date range for API calls
	const viewRange = $derived.by(() => {
		let start: Date;
		let end: Date;

		if (view === 'month') {
			// Get all days shown in month view (42 cells)
			// Copy the last cell's date: it belongs to monthCells, and changing it here
			// would mutate state inside this $derived (Svelte throws state_unsafe_mutation).
			start = monthCells[0]?.date || new SvelteDate();
			end = new SvelteDate(monthCells[monthCells.length - 1]?.date ?? Date.now());
			end.setHours(23, 59, 59, 999);
		} else if (view === 'week') {
			start = weekStart;
			end = addDays(weekStart, 6);
			end.setHours(23, 59, 59, 999);
		} else if (view === 'day') {
			start = startOfDay(viewDate);
			end = new SvelteDate(start);
			end.setHours(23, 59, 59, 999);
		} else {
			// agenda
			start = agendaRangeStart;
			end = agendaRangeEnd;
		}

		return { start, end, view };
	});

	// Emit range changes to parent
	$effect(() => {
		onRangeChange?.(viewRange);
	});

	const parseApp = (app: Appointment) => ({
		app,
		start: new Date(app.start),
		end: new Date(app.end)
	});

	const inRange = (start: Date, end: Date, rangeStart: Date, rangeEnd: Date) =>
		start < rangeEnd && end > rangeStart;

	const getAppointmentsForDate = (date: Date) => {
		return appointments
			.map(parseApp)
			.filter(({ start }) => isSameDay(start, date))
			.sort((a, b) => a.start.getTime() - b.start.getTime())
			.map(({ app }) => app);
	};

	const weekAppointments = $derived.by(() => {
		const start = weekStart;
		const end = addDays(weekStart, 7);
		return appointments
			.map(parseApp)
			.filter(({ start: s, end: e }) => inRange(s, e, start, end))
			.sort((a, b) => a.start.getTime() - b.start.getTime())
			.map(({ app }) => app);
	});

	const dayAppointments = $derived.by(() => {
		const start = startOfDay(viewDate);
		const end = addDays(start, 1);
		return appointments
			.map(parseApp)
			.filter(({ start: s, end: e }) => inRange(s, e, start, end))
			.sort((a, b) => a.start.getTime() - b.start.getTime())
			.map(({ app }) => app);
	});

	const agendaAppointments = $derived.by(() => {
		const start = agendaRangeStart;
		const end = agendaRangeEnd;
		return appointments
			.map(parseApp)
			.filter(({ start: s, end: e }) => inRange(s, e, start, end))
			.sort((a, b) => a.start.getTime() - b.start.getTime())
			.map(({ app }) => app);
	});

	const DAY_START_HOUR = 0;
	const DAY_END_HOUR = 24;
	const SLOT_MINUTES = 30;
	const WEEK_SLOT_HEIGHT_PX = 40;
	const DAY_SLOT_HEIGHT_PX = 48;
	const slots = $derived.by(() => {
		const out: Array<{ index: number; minutesFromStart: number; label: string; time: string }> = [];
		const totalMinutes = (DAY_END_HOUR - DAY_START_HOUR) * 60;
		const totalSlots = Math.ceil(totalMinutes / SLOT_MINUTES);
		for (let i = 0; i < totalSlots; i++) {
			const minutesFromStart = i * SLOT_MINUTES;
			const hour = DAY_START_HOUR + Math.floor(minutesFromStart / 60);
			const minute = minutesFromStart % 60;
			const label = minute === 0 ? `${hour.toString().padStart(2, '0')}:00` : '';
			const time = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
			out.push({ index: i, minutesFromStart, label, time });
		}
		return out;
	});

	const slotDateTime = (day: Date, minutesFromStart: number) => {
		const d = startOfDay(day);
		d.setHours(DAY_START_HOUR, 0, 0, 0);
		d.setMinutes(d.getMinutes() + minutesFromStart);
		return d;
	};

	const dayBounds = (day: Date) => {
		const start = startOfDay(day);
		const end = addDays(start, 1);
		return { start, end };
	};

	const clampRangeToDay = (start: Date, end: Date, day: Date) => {
		const { start: dayStart, end: dayEnd } = dayBounds(day);
		const s = start < dayStart ? dayStart : start;
		const e = end > dayEnd ? dayEnd : end;
		return { start: s, end: e };
	};

	const minutesSinceDayStart = (d: Date, day: Date) => {
		const { start: dayStart } = dayBounds(day);
		return Math.max(0, Math.min(24 * 60, Math.floor((d.getTime() - dayStart.getTime()) / 60000)));
	};

	const blockPosition = (start: Date, end: Date, day: Date, slotHeightPx: number) => {
		const clamped = clampRangeToDay(start, end, day);
		const startMin = minutesSinceDayStart(clamped.start, day);
		const endMin = minutesSinceDayStart(clamped.end, day);
		const top = (startMin / SLOT_MINUTES) * slotHeightPx;
		const height = Math.max(slotHeightPx, ((endMin - startMin) / SLOT_MINUTES) * slotHeightPx);
		return { top, height };
	};

	type DayLayoutItem = {
		app: Appointment;
		start: Date;
		end: Date;
		col: number;
		cols: number;
	};

	const buildDayLayout = (day: Date, apps: Appointment[]): DayLayoutItem[] => {
		const { start: dayStart, end: dayEnd } = dayBounds(day);
		const segments = apps
			.map((app) => {
				const start = new Date(app.start);
				const end = new Date(app.end);
				if (end <= dayStart || start >= dayEnd) return null;
				const clamped = clampRangeToDay(start, end, day);
				if (clamped.end <= clamped.start) return null;
				return { app, start: clamped.start, end: clamped.end };
			})
			.filter((x): x is { app: Appointment; start: Date; end: Date } => x !== null)
			.sort((a, b) => a.start.getTime() - b.start.getTime() || a.end.getTime() - b.end.getTime());

		const clusters: Array<Array<{ app: Appointment; start: Date; end: Date }>> = [];
		let cluster: Array<{ app: Appointment; start: Date; end: Date }> = [];
		let clusterEnd = -Infinity;

		for (const ev of segments) {
			const s = ev.start.getTime();
			if (cluster.length === 0 || s < clusterEnd) {
				cluster.push(ev);
				clusterEnd = Math.max(clusterEnd, ev.end.getTime());
			} else {
				clusters.push(cluster);
				cluster = [ev];
				clusterEnd = ev.end.getTime();
			}
		}
		if (cluster.length) clusters.push(cluster);

		const out: DayLayoutItem[] = [];
		for (const group of clusters) {
			const active: Array<{ end: number; col: number }> = [];
			let maxCols = 1;
			const items: DayLayoutItem[] = [];

			for (const ev of group) {
				const startMs = ev.start.getTime();
				for (let i = active.length - 1; i >= 0; i--) {
					if (active[i].end <= startMs) active.splice(i, 1);
				}

				let col = 0;
				while (active.some((a) => a.col === col)) col++;

				active.push({ end: ev.end.getTime(), col });
				maxCols = Math.max(maxCols, col + 1);
				items.push({ app: ev.app, start: ev.start, end: ev.end, col, cols: 1 });
			}

			for (const item of items) item.cols = maxCols;
			out.push(...items);
		}

		return out;
	};

	const weekDayLayouts = $derived.by(() => {
		const map = new SvelteMap<string, DayLayoutItem[]>();
		for (const day of weekDays) {
			map.set(day.toISOString(), buildDayLayout(day, weekAppointments));
		}
		return map;
	});

	const dayLayout = $derived.by(() => buildDayLayout(viewDate, dayAppointments));

	const headerTitle = $derived.by(() => {
		if (view === 'month') return `${months[currentMonth]} ${currentYear}`;
		if (view === 'day') {
			return formatDate(viewDate, {
				weekday: 'long',
				month: 'long',
				day: 'numeric',
				year: 'numeric'
			});
		}
		const start = view === 'week' ? weekStart : agendaRangeStart;
		const end = addDays(start, 6);
		const sameYear = start.getFullYear() === end.getFullYear();
		const startStr = formatDate(
			start,
			sameYear
				? { month: 'short', day: 'numeric' }
				: { month: 'short', day: 'numeric', year: 'numeric' }
		);
		const endStr = formatDate(end, {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		});
		return `${startStr} – ${endStr}`;
	});

	const next = () => {
		if (view === 'month') viewDate = new Date(currentYear, currentMonth + 1, 1);
		else if (view === 'week') viewDate = addDays(viewDate, 7);
		else if (view === 'day') viewDate = addDays(viewDate, 1);
		else viewDate = addDays(viewDate, 7);
	};

	const prev = () => {
		if (view === 'month') viewDate = new Date(currentYear, currentMonth - 1, 1);
		else if (view === 'week') viewDate = addDays(viewDate, -7);
		else if (view === 'day') viewDate = addDays(viewDate, -1);
		else viewDate = addDays(viewDate, -7);
	};

	const goToday = () => {
		viewDate = new Date();
	};

	const getTypeColor = (kind: Appointment['kind']) =>
		kind === 'reminder'
			? 'border-warning/40 bg-warning/10 text-text'
			: 'border-brand/25 bg-brand/10 text-text';

	const dotColor = (kind: Appointment['kind']) => (kind === 'reminder' ? 'bg-warning' : 'bg-brand');

	const MONTH_VISIBLE = 3;

	const views: Array<{ value: CalendarView; label: () => string }> = [
		{ value: 'month', label: m.month },
		{ value: 'week', label: m.week },
		{ value: 'day', label: m.day },
		{ value: 'agenda', label: m.calendar_list }
	];

	const formatTime = (value: string | Date) => {
		const d = typeof value === 'string' ? new Date(value) : value;
		return d.toLocaleTimeString(resolveLocale(), {
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		});
	};

	const eventAriaLabel = (appointment: Appointment) =>
		`${appointment.title}, ${formatTime(appointment.start)}–${formatTime(appointment.end)}`;
	const kindLabel = (kind: Appointment['kind']) =>
		kind === 'reminder' ? m.reminder_label() : m.appointment_label();
</script>

<div
	class="relative overflow-hidden rounded-card border border-border bg-surface shadow-sm"
	aria-busy={loading}
>
	<!-- Toolbar: date navigation, period, status and view switch -->
	<div
		class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-4 py-2.5"
	>
		<div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
			<div class="inline-flex items-center rounded-control border border-border bg-surface">
				<button
					type="button"
					onclick={prev}
					aria-label={m.previous()}
					class="inline-flex h-8 w-8 items-center justify-center rounded-l-control text-text-muted hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
				>
					<ChevronLeft class="h-4 w-4" aria-hidden="true" />
				</button>
				<button
					type="button"
					onclick={goToday}
					class="h-8 border-x border-border px-3 text-sm text-text hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
				>
					{m.today()}
				</button>
				<button
					type="button"
					onclick={next}
					aria-label={m.next()}
					class="inline-flex h-8 w-8 items-center justify-center rounded-r-control text-text-muted hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
				>
					<ChevronRight class="h-4 w-4" aria-hidden="true" />
				</button>
			</div>
			<h2 class="min-w-0 text-base font-semibold text-text first-letter:uppercase">
				{headerTitle}
			</h2>
			{#if loading}
				<span class="text-sm text-text-muted" role="status">{m.calendar_loading()}</span>
			{:else if hasLoaded && appointments.length === 0}
				<span class="text-sm text-text-muted" role="status">{m.calendar_empty_period()}</span>
			{/if}
		</div>

		<div
			class="inline-flex rounded-control border border-border bg-surface p-0.5"
			role="group"
			aria-label={m.view()}
		>
			{#each views as option (option.value)}
				<button
					type="button"
					onclick={() => (view = option.value)}
					aria-pressed={view === option.value}
					class="rounded-[6px] px-2.5 py-1 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none {view ===
					option.value
						? 'bg-brand/10 font-medium text-brand'
						: 'text-text-muted hover:text-text'}"
				>
					{option.label()}
				</button>
			{/each}
		</div>
	</div>

	{#if initialLoading}
		<div role="status" aria-label={m.calendar_loading()}>
			<div class="grid grid-cols-7 border-b border-border">
				{#each Array.from({ length: 7 }, (_, index) => index) as index (index)}
					<div class="h-8 animate-pulse bg-bg/60"></div>
				{/each}
			</div>
			<div class="grid min-h-[30rem] grid-cols-7 grid-rows-6 gap-px bg-border/40">
				{#each Array.from({ length: 42 }, (_, index) => index) as index (index)}
					<div class="animate-pulse bg-surface p-2">
						<div class="h-5 w-5 rounded-full bg-border/60"></div>
					</div>
				{/each}
			</div>
		</div>
	{:else if view === 'month'}
		<div class="overflow-x-auto">
			<div class="grid min-w-[640px] grid-cols-7 border-b border-border">
				{#each daysOfWeek as day, i (i)}
					<div class="px-2 py-1.5 text-xs text-text-muted first-letter:uppercase">{day}</div>
				{/each}
			</div>
			<div class="grid min-w-[640px] grid-cols-7">
				{#each monthCells as { date, isCurrentMonth }, index (date.toISOString())}
					{@const dayApps = getAppointmentsForDate(date)}
					<div
						class="group min-h-24 border-b border-border/60 p-1.5 lg:min-h-28 {index % 7 === 6
							? ''
							: 'border-r'} {isCurrentMonth ? '' : 'bg-bg/50'}"
					>
						<div class="flex items-center justify-between">
							<button
								type="button"
								onclick={() => {
									viewDate = new Date(date);
									view = 'day';
								}}
								class="inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none {isToday(
									date
								)
									? 'bg-brand font-semibold text-white'
									: isCurrentMonth
										? 'text-text hover:bg-bg'
										: 'text-text-subtle hover:bg-bg'}"
							>
								<span class="sr-only"
									>{formatDate(date, {
										weekday: 'long',
										month: 'long',
										day: 'numeric',
										year: 'numeric'
									})}</span
								>
								<span aria-hidden="true">{date.getDate()}</span>
							</button>
							{#if onAddAppointment}
								<button
									type="button"
									onclick={() => onAddAppointment?.(new Date(date))}
									class="inline-flex h-6 w-6 items-center justify-center rounded text-text-subtle opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
									aria-label={m.add_appointment_on_date({
										date: formatDate(date, { year: 'numeric', month: 'short', day: 'numeric' })
									})}
								>
									<Plus class="h-3.5 w-3.5" aria-hidden="true" />
								</button>
							{/if}
						</div>

						<ul class="mt-0.5 space-y-px">
							{#each dayApps.slice(0, MONTH_VISIBLE) as app (app.id + app.start)}
								<li>
									<button
										type="button"
										onclick={() => onEditAppointment?.(app)}
										disabled={!onEditAppointment}
										aria-label={eventAriaLabel(app)}
										title={`${formatTime(app.start)} ${app.title}`}
										class="flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-xs hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:cursor-default"
									>
										<span class="h-1.5 w-1.5 shrink-0 rounded-full {dotColor(app.kind)}"></span>
										<span class="shrink-0 text-text-muted tabular-nums"
											>{formatTime(app.start)}</span
										>
										<span class="truncate text-text">{app.title}</span>
									</button>
								</li>
							{/each}
						</ul>
						{#if dayApps.length > MONTH_VISIBLE}
							<button
								type="button"
								onclick={() => {
									viewDate = new Date(date);
									view = 'day';
								}}
								class="mt-px rounded px-1 text-xs text-text-muted hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
								aria-label={m.calendar_more_on_date({
									count: dayApps.length - MONTH_VISIBLE,
									date: formatDate(date, { month: 'long', day: 'numeric' })
								})}
							>
								+{dayApps.length - MONTH_VISIBLE}
								{m.more()}
							</button>
						{/if}
					</div>
				{/each}
			</div>
		</div>
	{:else if view === 'week'}
		<div class="overflow-x-auto">
			<div
				class="grid min-w-[760px] grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] border-b border-border"
			>
				<div></div>
				{#each weekDays as d (d.toISOString())}
					<button
						type="button"
						onclick={() => {
							viewDate = new Date(d);
							view = 'day';
						}}
						class="px-2 py-1.5 text-left text-xs first-letter:uppercase hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none focus-visible:ring-inset {isToday(
							d
						)
							? 'font-semibold text-brand'
							: 'text-text-muted'}"
					>
						{formatDate(d, { weekday: 'short', day: 'numeric' })}
					</button>
				{/each}
			</div>

			<div class="max-h-[70vh] min-w-[760px] overflow-y-auto" bind:this={weekScrollEl}>
				<div class="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]">
					<div>
						{#each slots as s (s.index)}
							<div class="h-10 border-b border-border/40 pr-2 text-right text-xs text-text-subtle">
								{s.label}
							</div>
						{/each}
					</div>

					{#each weekDays as day (day.toISOString())}
						{@const items = weekDayLayouts.get(day.toISOString()) ?? []}
						<div class="relative border-l border-border/60">
							{#if onAddAppointment}
								{#each slots as s (s.index)}
									<button
										type="button"
										onclick={() => onAddAppointment?.(slotDateTime(day, s.minutesFromStart))}
										class="block h-10 w-full border-b border-border/40 hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none focus-visible:ring-inset"
										aria-label={m.add_appointment_on_date({
											date: `${formatDate(day, { weekday: 'short', month: 'short', day: 'numeric' })} ${s.time}`
										})}
									></button>
								{/each}
							{:else}
								{#each slots as s (s.index)}
									<div class="h-10 border-b border-border/40"></div>
								{/each}
							{/if}

							<div class="pointer-events-none absolute inset-0">
								{#each items as item (item.app.id + '-' + item.start.toISOString())}
									{@const pos = blockPosition(item.start, item.end, day, WEEK_SLOT_HEIGHT_PX)}
									{@const left = (item.col / item.cols) * 100}
									{@const width = 100 / item.cols}
									<button
										type="button"
										onclick={() => onEditAppointment?.(item.app)}
										disabled={!onEditAppointment}
										aria-label={eventAriaLabel(item.app)}
										title={`${formatTime(item.start)}–${formatTime(item.end)} ${item.app.title}`}
										class="pointer-events-auto absolute overflow-hidden rounded-md border px-1.5 py-0.5 text-left text-xs leading-tight hover:shadow-sm focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:cursor-default {getTypeColor(
											item.app.kind
										)}"
										style={`top:${pos.top + 1}px;height:${pos.height - 2}px;left:calc(${left}% + 2px);width:calc(${width}% - 4px);`}
									>
										<span class="text-text-muted tabular-nums">{formatTime(item.start)}</span>
										<span class="font-medium">{item.app.title}</span>
									</button>
								{/each}
							</div>
						</div>
					{/each}
				</div>
			</div>
		</div>
	{:else if view === 'day'}
		<div class="max-h-[70vh] overflow-y-auto" bind:this={dayScrollEl}>
			<div class="grid grid-cols-[3.5rem_minmax(0,1fr)]">
				<div>
					{#each slots as s (s.index)}
						<div class="h-12 border-b border-border/40 pr-2 text-right text-xs text-text-subtle">
							{s.label}
						</div>
					{/each}
				</div>
				<div class="relative border-l border-border/60">
					{#if onAddAppointment}
						{#each slots as s (s.index)}
							<button
								type="button"
								onclick={() => onAddAppointment?.(slotDateTime(viewDate, s.minutesFromStart))}
								class="block h-12 w-full border-b border-border/40 hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none focus-visible:ring-inset"
								aria-label={m.add_appointment_on_date({
									date: `${formatDate(viewDate, { weekday: 'short', month: 'short', day: 'numeric' })} ${s.time}`
								})}
							></button>
						{/each}
					{:else}
						{#each slots as s (s.index)}
							<div class="h-12 border-b border-border/40"></div>
						{/each}
					{/if}

					<div class="pointer-events-none absolute inset-0">
						{#each dayLayout as item (item.app.id + '-' + item.start.toISOString())}
							{@const pos = blockPosition(item.start, item.end, viewDate, DAY_SLOT_HEIGHT_PX)}
							{@const left = (item.col / item.cols) * 100}
							{@const width = 100 / item.cols}
							<button
								type="button"
								onclick={() => onEditAppointment?.(item.app)}
								disabled={!onEditAppointment}
								aria-label={eventAriaLabel(item.app)}
								class="pointer-events-auto absolute overflow-hidden rounded-md border px-2 py-1 text-left text-sm leading-tight hover:shadow-sm focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:cursor-default {getTypeColor(
									item.app.kind
								)}"
								style={`top:${pos.top + 2}px;height:${pos.height - 4}px;left:calc(${left}% + 4px);width:calc(${width}% - 8px);`}
							>
								<span class="font-medium">{item.app.title}</span>
								<span class="text-text-muted tabular-nums">
									· {formatTime(item.start)}–{formatTime(item.end)}</span
								>
								{#if item.app.kind === 'reminder'}
									<span class="text-text-muted"> · {kindLabel(item.app.kind)}</span>
								{/if}
							</button>
						{/each}
					</div>
				</div>
			</div>
		</div>
	{:else}
		<ul class="divide-y divide-border">
			{#each weekDays as d (d.toISOString())}
				{@const dayApps = agendaAppointments.filter((a) => isSameDay(new Date(a.start), d))}
				<li class="px-4 py-3">
					<div class="flex items-center justify-between gap-2">
						<h3 class="text-sm font-medium text-text first-letter:uppercase">
							{formatDate(d, { weekday: 'long', day: 'numeric', month: 'long' })}
							{#if isToday(d)}
								<span class="ml-1 text-brand">· {m.today()}</span>
							{/if}
						</h3>
						{#if onAddAppointment}
							<button
								type="button"
								onclick={() => onAddAppointment?.(new Date(d))}
								class="inline-flex h-7 w-7 items-center justify-center rounded text-text-subtle hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
								aria-label={m.add_appointment_on_date({
									date: formatDate(d, { year: 'numeric', month: 'short', day: 'numeric' })
								})}
							>
								<Plus class="h-4 w-4" aria-hidden="true" />
							</button>
						{/if}
					</div>
					{#if dayApps.length === 0}
						<p class="text-sm text-text-subtle">{m.no_appointments()}</p>
					{:else}
						<ul class="mt-1 space-y-px">
							{#each dayApps as app (app.id + app.start)}
								<li>
									<button
										type="button"
										onclick={() => onEditAppointment?.(app)}
										disabled={!onEditAppointment}
										aria-label={eventAriaLabel(app)}
										class="-mx-1 flex w-[calc(100%+0.5rem)] items-center gap-2 rounded px-1 py-1 text-left text-sm hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:cursor-default"
									>
										<span class="h-2 w-2 shrink-0 rounded-full {dotColor(app.kind)}"></span>
										<span class="w-24 shrink-0 text-text-muted tabular-nums"
											>{formatTime(app.start)}–{formatTime(app.end)}</span
										>
										<span class="min-w-0 truncate text-text">{app.title}</span>
										{#if app.kind === 'reminder'}
											<span class="shrink-0 text-xs text-text-muted">{kindLabel(app.kind)}</span>
										{/if}
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>
