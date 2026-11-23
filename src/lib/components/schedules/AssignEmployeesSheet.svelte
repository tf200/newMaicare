<script lang="ts">
	import { Moon, Search, Check, Loader2 } from 'lucide-svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import DateTimePicker from '$lib/components/ui/DateTimePicker.svelte';
	import Sheet from '$lib/components/ui/Sheet.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';

	interface Employee {
		id: string;
		name: string;
	}

	interface ShiftTemplate {
		id: string;
		name: string;
		startTime: string;
		endTime: string;
		isCrossMidnight: boolean;
		colorClass: string;
	}

	type RecurrenceType = 'none' | 'end_of_week' | 'end_of_month';

	let {
		open = $bindable(false),
		date = '',
		locationName = '',
		templates = [],
		preselectedTemplateId = null,
		startCustom = false,
		availableEmployees = [],
		employeesLoading = false,
		employeesLoadError = null,
		onRetryEmployees = undefined,
		onSearchQueryChange = undefined,
		onAssign
	} = $props<{
		open: boolean;
		date: string;
		locationName: string;
		templates: ShiftTemplate[];
		preselectedTemplateId?: string | null;
		/** Open on "Custom time" (used from the "Other times" row). */
		startCustom?: boolean;
		availableEmployees: Employee[];
		employeesLoading?: boolean;
		employeesLoadError?: string | null;
		onRetryEmployees?: () => void;
		onSearchQueryChange?: (query: string) => void;
		onAssign: (
			isCustom: boolean,
			templateId: string,
			startDatetime: string,
			endDatetime: string,
			employeeIds: string[],
			recurrence: RecurrenceType
		) => Promise<void>;
	}>();

	let isCustomMode = $state(false);
	let selectedTemplateId = $state<string>('');
	let startDatetime = $state<string>('');
	let endDatetime = $state<string>('');
	let searchQuery = $state('');
	let selectedEmployeeIds = $state<string[]>([]);
	let isSubmitting = $state(false);
	let selectedRecurrence = $state<RecurrenceType>('none');
	let submitError = $state<string | null>(null);

	const recurrenceOptions = [
		{ label: m.schedules_repeat_none(), value: 'none' },
		{ label: m.schedules_repeat_week(), value: 'end_of_week' },
		{ label: m.schedules_repeat_month(), value: 'end_of_month' }
	];

	let dateLabel = $derived.by(() => {
		const time = Date.parse(`${date}T12:00:00`);
		if (!date || Number.isNaN(time)) return date;
		return new Intl.DateTimeFormat(getLocale(), {
			weekday: 'long',
			day: 'numeric',
			month: 'long',
			year: 'numeric'
		}).format(time);
	});

	$effect(() => {
		if (open) {
			isCustomMode = startCustom || templates.length === 0;
			selectedTemplateId = preselectedTemplateId || (templates.length > 0 ? templates[0].id : '');
			searchQuery = '';
			selectedEmployeeIds = [];
			selectedRecurrence = 'none';
			submitError = null;

			if (date) {
				startDatetime = new Date(`${date}T08:00:00`).toISOString();
				endDatetime = new Date(`${date}T16:00:00`).toISOString();
			} else {
				startDatetime = '';
				endDatetime = '';
			}
		}
	});

	$effect(() => {
		if (!open) return;
		onSearchQueryChange?.(searchQuery);
	});

	let selectedTemplate = $derived(
		templates.find((t: ShiftTemplate) => t.id === selectedTemplateId)
	);
	let templateOptions = $derived(
		templates.map((t: ShiftTemplate) => ({ label: t.name, value: t.id }))
	);

	function toggleEmployee(id: string) {
		if (selectedEmployeeIds.includes(id)) {
			selectedEmployeeIds = selectedEmployeeIds.filter((e) => e !== id);
		} else {
			selectedEmployeeIds = [...selectedEmployeeIds, id];
		}
	}

	async function handleAssign() {
		submitError = null;

		if (isCustomMode) {
			if (!startDatetime || !endDatetime) {
				submitError = m.schedules_error_times();
				return;
			}
			if (new Date(startDatetime) >= new Date(endDatetime)) {
				submitError = m.end_time_after_start();
				return;
			}
		} else {
			if (!selectedTemplateId) {
				submitError = m.schedules_error_shift();
				return;
			}
		}

		if (selectedEmployeeIds.length === 0) {
			submitError = m.schedules_error_employees();
			return;
		}

		if (!date || !locationName) {
			submitError = m.schedules_error_details();
			return;
		}

		isSubmitting = true;
		try {
			await onAssign(
				isCustomMode,
				selectedTemplateId,
				startDatetime,
				endDatetime,
				selectedEmployeeIds,
				selectedRecurrence
			);
			open = false;
		} catch (error) {
			submitError = error instanceof Error ? error.message : m.schedules_error_assign();
		} finally {
			isSubmitting = false;
		}
	}
</script>

<Sheet
	bind:open
	title={m.assign_employees()}
	description={[locationName, dateLabel].filter(Boolean).join(' · ')}
>
	<div class="mb-6 space-y-4">
		<div
			class="inline-flex w-full rounded-control border border-border bg-surface p-0.5"
			role="group"
			aria-label={m.schedules_shift()}
		>
			{#each [[false, m.preset_shift()], [true, m.custom_time()]] as const as [custom, label] (label)}
				<button
					type="button"
					class="flex-1 rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 text-sm focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none {isCustomMode ===
					custom
						? 'bg-bg font-medium text-text'
						: 'text-text-muted hover:text-text'}"
					aria-pressed={isCustomMode === custom}
					onclick={() => (isCustomMode = custom)}
				>
					{label}
				</button>
			{/each}
		</div>

		{#if isCustomMode}
			<div class="space-y-4">
				<DateTimePicker label={m.start_time()} bind:value={startDatetime} />
				<DateTimePicker label={m.end_time()} bind:value={endDatetime} />
				{#if startDatetime && endDatetime && Date.parse(startDatetime) >= Date.parse(endDatetime)}
					<p class="text-sm text-error-strong">{m.end_time_after_start()}</p>
				{/if}
			</div>
		{:else}
			<div>
				<Select
					label={m.shift_template()}
					options={templateOptions}
					bind:value={selectedTemplateId}
					placeholder={m.select_template_placeholder()}
				/>
				{#if selectedTemplate}
					<p class="mt-1.5 flex items-center gap-1.5 text-sm text-text-muted tabular-nums">
						<span class="h-2 w-2 rounded-full {selectedTemplate.colorClass.split(' ')[0]}"></span>
						{selectedTemplate.startTime} – {selectedTemplate.endTime}
						{#if selectedTemplate.isCrossMidnight}
							<Moon class="h-3.5 w-3.5" aria-hidden="true" />
							{m.schedules_next_day()}
						{/if}
					</p>
				{/if}
			</div>
		{/if}

		<Select label={m.repeat_shift()} options={recurrenceOptions} bind:value={selectedRecurrence} />
	</div>

	<!-- Employee Selection -->
	<div class="space-y-4">
		<h3 class="text-sm font-medium text-text">{m.select_employees()}</h3>

		<div class="relative">
			<Search
				class="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted"
				aria-hidden="true"
			/>
			<input
				type="search"
				bind:value={searchQuery}
				placeholder={m.search_employees()}
				aria-label={m.search_employees()}
				class="h-9 w-full rounded-control border border-border bg-surface pr-3 pl-9 text-sm text-text outline-hidden placeholder:text-text-subtle focus:ring-2 focus:ring-brand/20"
			/>
		</div>

		<div class="flex flex-col">
			{#if employeesLoadError}
				<InlineErrorBanner message={employeesLoadError} onRetry={onRetryEmployees} />
			{:else if employeesLoading}
				<div
					class="flex items-center justify-center gap-2 py-8 text-sm text-text-muted"
					role="status"
				>
					<Loader2 class="h-4 w-4 animate-spin" aria-hidden="true" />
					<span>{m.loading_employees()}</span>
				</div>
			{:else}
				{#each availableEmployees as employee (employee.id)}
					<button
						type="button"
						class="flex items-center justify-between rounded-control px-2 py-2 text-left hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none {selectedEmployeeIds.includes(
							employee.id
						)
							? 'bg-brand/5'
							: ''}"
						aria-pressed={selectedEmployeeIds.includes(employee.id)}
						onclick={() => toggleEmployee(employee.id)}
					>
						<span class="text-sm text-text">{employee.name}</span>
						<div
							class="flex h-5 w-5 items-center justify-center rounded-full border {selectedEmployeeIds.includes(
								employee.id
							)
								? 'border-brand bg-brand text-white'
								: 'border-border/60'}"
						>
							{#if selectedEmployeeIds.includes(employee.id)}
								<Check class="h-3 w-3" />
							{/if}
						</div>
					</button>
				{:else}
					<div class="py-8 text-center text-sm text-text-muted">
						{m.no_employees_matching({ query: searchQuery })}
					</div>
				{/each}
			{/if}
		</div>
	</div>

	{#snippet footer()}
		{#if submitError}
			<p class="mb-3 text-sm text-error-strong" role="alert">{submitError}</p>
		{/if}
		<div class="flex items-center justify-between">
			<span class="text-sm text-text-muted">
				{m.selected_count({ count: selectedEmployeeIds.length })}
			</span>
			<div class="flex gap-3">
				<Button variant="ghost" onclick={() => (open = false)} disabled={isSubmitting}>
					{m.cancel()}
				</Button>
				<Button
					variant="primary"
					onclick={handleAssign}
					disabled={(isCustomMode ? !startDatetime || !endDatetime : !selectedTemplateId) ||
						selectedEmployeeIds.length === 0 ||
						employeesLoading ||
						!date ||
						!locationName ||
						isSubmitting}
					isLoading={isSubmitting}
				>
					{m.assign()}
				</Button>
			</div>
		</div>
	{/snippet}
</Sheet>
