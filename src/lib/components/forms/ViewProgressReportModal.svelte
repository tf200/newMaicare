<script lang="ts">
	import {
		User,
		Sun,
		Sunset,
		Moon,
		ClipboardList,
		UserRound,
		GitBranch,
		BookOpen,
		MoreHorizontal,
		Meh,
		Zap,
		Smile,
		Frown,
		Angry,
		AlertCircle,
		CloudRain,
		Calendar,
		Pencil,
		Trash2
	} from 'lucide-svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import DateTimePicker from '$lib/components/ui/DateTimePicker.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import RichTextEditor from '$lib/components/ui/RichTextEditor.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import type {
		ProgressReportType,
		EmotionalState,
		GetProgressReportResponse,
		UpdateProgressReportRequest
	} from '$lib/types/api/clients';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';

	interface EditableReportForm {
		title: string;
		date: string;
		report_text: string;
		type: ProgressReportType;
		emotional_state: EmotionalState;
	}

	let {
		open = $bindable(false),
		report = null,
		loading = false,
		actionLoading = false,
		loadError = null,
		startInEditMode = false,
		onUpdate,
		onDelete
	} = $props<{
		open?: boolean;
		report?: GetProgressReportResponse | null;
		loading?: boolean;
		actionLoading?: boolean;
		loadError?: string | null;
		startInEditMode?: boolean;
		onUpdate?: (payload: UpdateProgressReportRequest) => Promise<void>;
		onDelete?: () => Promise<void>;
	}>();

	const typeMeta: Record<ProgressReportType, { label: string; icon: typeof Sun }> = {
		morning_report: {
			label: m.morning_report(),
			icon: Sun
		},
		evening_report: {
			label: m.evening_report(),
			icon: Sunset
		},
		night_report: {
			label: m.night_report(),
			icon: Moon
		},
		shift_report: {
			label: m.shift_report(),
			icon: ClipboardList
		},
		one_to_one_report: {
			label: m.one_to_one_report(),
			icon: UserRound
		},
		process_report: {
			label: m.process_report(),
			icon: GitBranch
		},
		contact_journal: {
			label: m.contact_journal(),
			icon: BookOpen
		},
		other: {
			label: m.other(),
			icon: MoreHorizontal
		}
	};

	const emotionalStateMeta: Record<EmotionalState, { label: string; icon: typeof Sun }> = {
		normal: {
			label: m.normal(),
			icon: Meh
		},
		excited: {
			label: m.excited(),
			icon: Zap
		},
		happy: {
			label: m.happy(),
			icon: Smile
		},
		sad: {
			label: m.sad(),
			icon: Frown
		},
		angry: {
			label: m.angry(),
			icon: Angry
		},
		anxious: {
			label: m.anxious(),
			icon: AlertCircle
		},
		depressed: {
			label: m.depressed(),
			icon: CloudRain
		}
	};

	const typeOptions = (
		Object.entries(typeMeta) as Array<[ProgressReportType, { label: string }]>
	).map(([value, meta]) => ({ value, label: meta.label }));
	const emotionalStateOptions = (
		Object.entries(emotionalStateMeta) as Array<[EmotionalState, { label: string }]>
	).map(([value, meta]) => ({ value, label: meta.label }));

	const resolveTypeMeta = (value: unknown) => {
		if (typeof value === 'string' && value in typeMeta) {
			return typeMeta[value as ProgressReportType];
		}
		return typeMeta.other;
	};

	const resolveEmotionalStateMeta = (value: unknown) => {
		if (typeof value === 'string' && value in emotionalStateMeta) {
			return emotionalStateMeta[value as EmotionalState];
		}
		return emotionalStateMeta.normal;
	};

	const createInitialForm = (): EditableReportForm => ({
		title: '',
		date: new Date().toISOString(),
		report_text: '',
		type: 'other',
		emotional_state: 'normal'
	});

	let isEditing = $state(false);
	let actionError = $state<string | null>(null);
	let formData = $state<EditableReportForm>(createInitialForm());

	const syncFormFromReport = (source: GetProgressReportResponse) => {
		formData = {
			title: source.title ?? '',
			date: source.date,
			report_text: source.report_text,
			type: source.type,
			emotional_state: source.emotional_state
		};
	};

	$effect(() => {
		if (open && report) {
			syncFormFromReport(report);
			isEditing = startInEditMode;
			actionError = null;
			confirmingDelete = false;
		}
	});

	let typeInfo = $derived(report ? resolveTypeMeta(report.type) : typeMeta.other);
	let emotionInfo = $derived(
		report ? resolveEmotionalStateMeta(report.emotional_state) : emotionalStateMeta.normal
	);

	const resolveLocale = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');

	const formatDate = (dateStr: string) => {
		const date = new Date(dateStr);
		return new Intl.DateTimeFormat(resolveLocale(), {
			day: '2-digit',
			month: 'short',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		}).format(date);
	};

	const saveChanges = async () => {
		if (!report || !onUpdate || actionLoading) return;
		actionError = null;
		try {
			await onUpdate({
				client_id: report.client_id,
				employee_id: report.employee_id,
				title: formData.title.trim() ? formData.title.trim() : null,
				date: formData.date,
				report_text: formData.report_text.trim() ? formData.report_text : null,
				type: formData.type,
				emotional_state: formData.emotional_state
			});
			isEditing = false;
		} catch (error) {
			actionError = error instanceof Error ? error.message : m.failed_update_progress_report();
		}
	};

	// Deleting asks first, in the dialog footer (no browser confirm box).
	let confirmingDelete = $state(false);

	const requestDelete = async () => {
		if (!report || !onDelete || actionLoading) return;
		confirmingDelete = false;
		actionError = null;
		try {
			await onDelete();
		} catch (error) {
			actionError = error instanceof Error ? error.message : m.failed_delete_progress_report();
		}
	};

	const cancelEdit = () => {
		if (!report || actionLoading) return;
		syncFormFromReport(report);
		actionError = null;
		isEditing = false;
	};
</script>

<Modal
	bind:open
	title={report?.title ?? (loading ? m.loading_progress_report() : m.progress_report())}
	description={isEditing ? m.edit_report_details() : m.review_client_documentation()}
	size="2xl"
>
	<div class="space-y-5">
		{#if loadError}
			<div
				class="rounded-control border border-error/30 bg-error/10 px-4 py-3 text-sm text-error-strong"
				role="alert"
			>
				<p class="font-semibold">{m.could_not_load_progress_report()}</p>
				<p class="mt-0.5">{loadError}</p>
			</div>
		{/if}

		{#if actionError}
			<div
				class="rounded-control border border-error/30 bg-error/10 px-4 py-3 text-sm text-error-strong"
				role="alert"
			>
				{actionError}
			</div>
		{/if}

		{#if loading}
			<div class="space-y-3">
				<div class="h-4 w-2/3 animate-pulse rounded bg-border/60"></div>
				<div class="h-4 w-1/2 animate-pulse rounded bg-border/60"></div>
				<div class="h-24 w-full animate-pulse rounded-control bg-border/40"></div>
			</div>
		{:else if report && isEditing}
			<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
				<Input
					label={m.report_title()}
					placeholder={m.report_title_placeholder()}
					bind:value={formData.title}
				/>
				<DateTimePicker label={m.date_time()} bind:value={formData.date} />
				<Select
					label={m.report_type()}
					bind:value={formData.type}
					options={typeOptions}
					placeholder={m.select_report_type()}
				/>
				<Select
					label={m.emotional_state()}
					bind:value={formData.emotional_state}
					options={emotionalStateOptions}
					placeholder={m.select_emotional_state()}
				/>
			</div>
			<p class="text-sm text-text-muted">
				{m.reporter()}:
				<span class="font-medium text-text">
					{#if report.employee_first_name || report.employee_last_name}
						{report.employee_first_name} {report.employee_last_name}
					{:else}
						{m.system_unknown()}
					{/if}
				</span>
			</p>

			<RichTextEditor label={m.report_content()} bind:value={formData.report_text} />
		{:else if report}
			<dl
				class="grid grid-cols-1 gap-x-6 gap-y-3 border-b border-border pb-4 text-sm sm:grid-cols-2"
			>
				<div class="flex items-center gap-3">
					<Calendar class="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
					<div>
						<dt class="text-xs text-text-muted">{m.date_time()}</dt>
						<dd class="font-medium text-text tabular-nums">{formatDate(report.date)}</dd>
					</div>
				</div>
				<div class="flex items-center gap-3">
					<div
						class="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/10 text-brand"
					>
						{#if report.employee_profile_picture}
							<img
								alt=""
								src={report.employee_profile_picture}
								class="h-full w-full object-cover"
							/>
						{:else}
							<User class="h-3.5 w-3.5" aria-hidden="true" />
						{/if}
					</div>
					<div>
						<dt class="text-xs text-text-muted">{m.reporter()}</dt>
						<dd class="font-medium text-text">
							{#if report.employee_first_name || report.employee_last_name}
								{report.employee_first_name} {report.employee_last_name}
							{:else}
								<span class="text-text-muted">{m.system_unknown()}</span>
							{/if}
						</dd>
					</div>
				</div>
				<div class="flex items-center gap-3">
					<typeInfo.icon class="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
					<div>
						<dt class="text-xs text-text-muted">{m.report_type()}</dt>
						<dd class="font-medium text-text">{typeInfo.label}</dd>
					</div>
				</div>
				<div class="flex items-center gap-3">
					<emotionInfo.icon class="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
					<div>
						<dt class="text-xs text-text-muted">{m.emotional_state()}</dt>
						<dd class="font-medium text-text">{emotionInfo.label}</dd>
					</div>
				</div>
			</dl>

			<div>
				<h3 class="mb-2 text-sm font-semibold text-text">{m.report_content()}</h3>
				<div
					class="space-y-2 text-sm text-text [&>blockquote]:my-2 [&>blockquote]:border-l-4 [&>blockquote]:border-border [&>blockquote]:pl-4 [&>blockquote]:text-text-muted [&>blockquote]:italic [&>ol]:ml-4 [&>ol]:list-decimal [&>ul]:ml-4 [&>ul]:list-disc"
				>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					{@html report.report_text}
				</div>
			</div>
		{:else}
			<p class="text-sm text-text-muted">{m.select_progress_report_prompt()}</p>
		{/if}
	</div>

	{#snippet footer()}
		<div class="flex flex-wrap items-center justify-between gap-3">
			{#if report && confirmingDelete}
				<p class="text-sm text-text">{m.delete_progress_report_confirm()}</p>
				<div class="flex gap-2">
					<Button variant="secondary" onclick={() => (confirmingDelete = false)}>
						{m.cancel()}
					</Button>
					<Button variant="destructive" isLoading={actionLoading} onclick={requestDelete}>
						{m.delete()}
					</Button>
				</div>
			{:else}
				{#if report && onDelete}
					<Button
						variant="ghost"
						class="text-error-strong hover:bg-error/10"
						disabled={actionLoading || loading}
						onclick={() => (confirmingDelete = true)}
					>
						<Trash2 class="h-4 w-4" aria-hidden="true" />
						{m.delete()}
					</Button>
				{:else}
					<span></span>
				{/if}

				<div class="flex justify-end gap-2">
					{#if report && isEditing}
						<Button variant="secondary" disabled={actionLoading || loading} onclick={cancelEdit}>
							{m.cancel()}
						</Button>
						<Button disabled={actionLoading || loading} onclick={saveChanges}>
							{m.save_changes()}
						</Button>
					{:else if report}
						<Button
							variant="secondary"
							disabled={actionLoading || loading}
							onclick={() => (open = false)}
						>
							{m.close()}
						</Button>
						<Button disabled={actionLoading || loading} onclick={() => (isEditing = true)}>
							<Pencil class="h-4 w-4" aria-hidden="true" />
							{m.edit()}
						</Button>
					{:else}
						<Button variant="secondary" onclick={() => (open = false)}>{m.close()}</Button>
					{/if}
				</div>
			{/if}
		</div>
	{/snippet}
</Modal>
