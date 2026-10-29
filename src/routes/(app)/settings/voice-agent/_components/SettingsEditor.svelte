<script lang="ts">
	import { untrack } from 'svelte';
	import { beforeNavigate } from '$app/navigation';
	import {
		AudioLines,
		CircleCheck,
		FileText,
		History,
		MessageSquare,
		Save,
		Send,
		Timer,
		Trash2,
		Undo2
	} from 'lucide-svelte';
	import { defaults, setError, superForm } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import Button from '$lib/components/ui/Button.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { m } from '$lib/paraglide/messages';
	import { createVoiceAgentSettingsSchema } from '$lib/schemas/voice-agent-settings';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { getToastState } from '$lib/state/toast.svelte';
	import { formatDateTime } from '$lib/utils/date';
	import { formatFormError } from '$lib/utils/form-errors';
	import { getFormErrorNavigationOptions } from '$lib/utils/form-navigation';
	import { daysLabel, reportsPerClientLabel, sensitivityLabel } from '../field-labels';
	import {
		changedSettingsFields,
		fromSettingsForm,
		sameSettings,
		toSettingsForm
	} from '../mappers';
	import {
		isDraftConflict,
		settingsFieldErrors,
		type VoiceAgentSettingsModel
	} from '../settings-model.svelte';
	import type { VoiceAgentSettingsField, VoiceAgentSettingsForm } from '../types';
	import PublishDialog from './PublishDialog.svelte';
	import TopicsInput from './TopicsInput.svelte';

	interface Props {
		model: VoiceAgentSettingsModel;
	}

	let { model }: Props = $props();

	const auth = getAuthState();
	const toast = getToastState();
	const uid = $props.id();

	const canUpdate = $derived(auth.hasPermission(PERMISSIONS.VOICE_AGENT.SETTINGS_UPDATE));
	const canPublish = $derived(auth.hasPermission(PERMISSIONS.VOICE_AGENT.SETTINGS_PUBLISH));

	// Limits and choices come from the server and don't change while the page is open.
	const options = untrack(() => model.options);
	const { limits } = options;
	const schema = createVoiceAgentSettingsSchema(options, {
		tooLong: (max) => m.voice_agent_error_too_long({ max }),
		tooManyTopics: (max) => m.voice_agent_error_too_many_topics({ max }),
		invalidChoice: m.voice_agent_error_invalid_choice(),
		outOfRange: (min, max) => m.voice_agent_error_out_of_range({ min, max })
	});

	let saveError = $state('');
	let conflict = $state(false);
	let busy = $state(false);
	let publishOpen = $state(false);

	const { form, errors, enhance, submitting, delayed, reset } = superForm(
		defaults(
			untrack(() => toSettingsForm(model.baseline)),
			valibotClient(schema)
		),
		{
			validators: valibotClient(schema),
			id: 'voice-agent-settings',
			SPA: true,
			dataType: 'json',
			resetForm: false,
			// The model updates from the response; reloading the page data would
			// remount the editor and lose unsaved changes.
			invalidateAll: false,
			...getFormErrorNavigationOptions(),
			onUpdate: async ({ form: result }) => {
				if (!result.valid) return;
				saveError = '';
				try {
					await model.save(fromSettingsForm(result.data));
					toast.success(m.voice_agent_draft_saved_toast());
				} catch (error) {
					handleError(error, (fields) => {
						for (const [field, message] of Object.entries(fields)) {
							if (field === 'follow_up_topics') {
								setError(result, 'follow_up_topics._errors', message);
							} else if (field in result.data) {
								setError(
									result,
									field as Exclude<VoiceAgentSettingsField, 'follow_up_topics'>,
									message
								);
							}
						}
					});
				}
			}
		}
	);
	const enhanceAttachment = (node: HTMLFormElement) => {
		const action = enhance(node);
		return () => action.destroy();
	};

	// Whenever the server state is replaced (save, discard, publish, restore,
	// reload) the form starts again from it.
	$effect(() => {
		void model.syncCount;
		untrack(() => reset({ data: toSettingsForm(model.baseline) }));
	});

	const current = $derived(fromSettingsForm($form as VoiceAgentSettingsForm));
	const dirty = $derived(!sameSettings(current, model.baseline));
	const changedFromLive = $derived(new Set(changedSettingsFields(model.liveSettings, current)));
	const draftDiffersFromLive = $derived(
		model.draft !== null && !sameSettings(model.draft.settings, model.liveSettings)
	);
	const locked = $derived(!canUpdate || busy || $submitting);

	// The history tab asks before restoring over unsaved changes; test calls
	// can use what is in the editor.
	$effect(() => {
		model.hasUnsavedChanges = dirty;
		model.editorSettings = current;
	});

	beforeNavigate((navigation) => {
		if (!dirty || navigation.to?.route.id === navigation.from?.route.id) return;
		if (navigation.willUnload) {
			navigation.cancel();
			return;
		}
		if (!confirm(m.voice_agent_unsaved_confirm())) navigation.cancel();
	});

	function handleError(error: unknown, onFields?: (fields: Record<string, string>) => void) {
		if (isDraftConflict(error)) {
			conflict = true;
			return;
		}
		const fields = settingsFieldErrors(error);
		if (fields && onFields) {
			onFields(fields);
			saveError = m.voice_agent_invalid_title();
			return;
		}
		saveError = error instanceof Error ? error.message : m.voice_agent_save_error_title();
	}

	async function run(action: () => Promise<void>) {
		busy = true;
		saveError = '';
		try {
			await action();
		} catch (error) {
			handleError(error);
		} finally {
			busy = false;
		}
	}

	function undoChanges() {
		reset({ data: toSettingsForm(model.baseline) });
		saveError = '';
	}

	function discardDraft() {
		if (!confirm(m.voice_agent_discard_confirm())) return;
		void run(async () => {
			await model.discard();
			toast.success(m.voice_agent_draft_discarded_toast());
		});
	}

	function reload() {
		void run(async () => {
			await model.reload();
			conflict = false;
		});
	}

	async function publish(changeNote: string) {
		try {
			const published = await model.publish(changeNote);
			toast.success(m.voice_agent_published_toast({ version: published.version ?? '' }));
		} catch (error) {
			if (isDraftConflict(error)) {
				publishOpen = false;
				conflict = true;
				return;
			}
			throw error;
		}
	}

	const defaultChoice = (label: string) => ({ label, value: '' });
	const languageOptions = [
		defaultChoice(m.voice_agent_option_default_value({ value: options.defaults.language })),
		...options.languages.map((language) => ({ label: language, value: language }))
	];
	const voiceOptions = [
		defaultChoice(m.voice_agent_option_model_default()),
		...options.voices.map((voice) => ({ label: voice, value: voice }))
	];
	const sensitivityOptions = [
		defaultChoice(m.voice_agent_option_model_default()),
		...options.end_of_speech_sensitivities.map((value) => ({
			label: sensitivityLabel(value),
			value
		}))
	];
	const silenceOptions = [
		defaultChoice(m.voice_agent_option_model_default()),
		...[300, 500, 800, 1000, 1500, 2000]
			.filter((ms) => ms >= limits.min_silence_duration_ms && ms <= limits.max_silence_duration_ms)
			.map((ms) => ({ label: m.voice_agent_option_ms({ ms }), value: String(ms) }))
	];
	const dayOptions = [
		defaultChoice(
			m.voice_agent_option_default_value({ value: daysLabel(options.defaults.recent_report_days) })
		),
		...[1, 3, 7, 14, 21, 30]
			.filter(
				(days) => days >= limits.min_recent_report_days && days <= limits.max_recent_report_days
			)
			.map((days) => ({ label: daysLabel(days), value: String(days) }))
	];
	const perClientOptions = [
		defaultChoice(
			m.voice_agent_option_default_value({
				value: reportsPerClientLabel(options.defaults.reports_per_client)
			})
		),
		...Array.from({ length: limits.max_reports_per_client + 1 }, (_, count) => ({
			label: reportsPerClientLabel(count),
			value: String(count)
		}))
	];

	const topicErrors = $derived.by(() => {
		const out: Record<number, string> = {};
		const topicErrorsByIndex = ($errors.follow_up_topics ?? {}) as Record<string, unknown>;
		for (const [key, value] of Object.entries(topicErrorsByIndex)) {
			if (/^\d+$/.test(key)) out[Number(key)] = formatFormError(value);
		}
		return out;
	});

	const cardClass = 'rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-6';
	const labelClass = 'ml-1 text-sm font-semibold text-text-muted';
	const hintClass = 'ml-1 text-xs text-text-muted';
	const textLength = (value: string) => [...value].length;
</script>

{#snippet changedBadge(field: VoiceAgentSettingsField)}
	{#if changedFromLive.has(field)}
		<span
			class="rounded-lg bg-warning/10 px-2 py-0.5 text-xs font-semibold text-warning"
			title={m.voice_agent_changed_badge_hint()}
		>
			{m.voice_agent_changed_badge()}
		</span>
	{/if}
{/snippet}

{#snippet fieldLabel(field: VoiceAgentSettingsField, id: string, text: string)}
	<div class="flex items-center justify-between gap-2">
		<label for={id} class={labelClass}>{text}</label>
		{@render changedBadge(field)}
	</div>
{/snippet}

{#snippet textField(
	field: 'greeting' | 'conversation_style' | 'report_guidelines',
	label: string,
	hint: string,
	max: number,
	rows: number
)}
	<div class="space-y-1.5">
		{@render fieldLabel(field, `${uid}-${field}`, label)}
		<Textarea
			id={`${uid}-${field}`}
			bind:value={$form[field]}
			error={formatFormError($errors[field])}
			aria-describedby={`${uid}-${field}-hint`}
			disabled={locked}
			{rows}
		/>
		<div class="flex items-start justify-between gap-4">
			<p id={`${uid}-${field}-hint`} class={hintClass}>{hint}</p>
			<span
				class="shrink-0 text-xs tabular-nums {textLength($form[field]) > max
					? 'font-semibold text-error'
					: 'text-text-subtle'}"
			>
				{m.voice_agent_characters({ count: textLength($form[field]), max })}
			</span>
		</div>
	</div>
{/snippet}

{#snippet choiceField(
	field: Exclude<
		VoiceAgentSettingsField,
		'greeting' | 'conversation_style' | 'report_guidelines' | 'follow_up_topics'
	>,
	label: string,
	choices: { label: string; value: string }[],
	hint?: string
)}
	<div class="space-y-1.5">
		{@render fieldLabel(field, `${uid}-${field}`, label)}
		<Select
			id={`${uid}-${field}`}
			options={choices}
			bind:value={$form[field]}
			error={formatFormError($errors[field])}
			disabled={locked}
		/>
		{#if hint}<p class={hintClass}>{hint}</p>{/if}
	</div>
{/snippet}

{#snippet sectionHeader(Icon: typeof MessageSquare, id: string, title: string, description: string)}
	<div class="mb-6 flex items-start gap-3">
		<div class="rounded-2xl bg-brand/10 p-3 text-brand">
			<Icon class="h-5 w-5" aria-hidden="true" />
		</div>
		<div>
			<h3 {id} class="font-bold text-text">{title}</h3>
			<p class="text-sm text-text-muted">{description}</p>
		</div>
	</div>
{/snippet}

<!-- Sized by its own width: the playground can sit beside it. -->
<div class="@container space-y-6">
	<!-- Status bar -->
	<section
		class="sticky top-2 z-10 flex flex-col gap-4 rounded-3xl border border-border bg-surface/95 p-4 shadow-sm backdrop-blur sm:p-5 @4xl:flex-row @4xl:items-center @4xl:justify-between"
		aria-label={m.voice_agent_page_title()}
	>
		<div class="grid min-w-0 gap-3 @xl:grid-cols-2 @xl:gap-6">
			<div class="flex min-w-0 items-start gap-2">
				<CircleCheck class="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
				<div class="min-w-0">
					{#if model.published}
						<p class="text-sm font-semibold text-text">
							{m.voice_agent_live_version({ version: model.published.version ?? '' })}
						</p>
						<p class="truncate text-xs text-text-muted">
							{m.voice_agent_live_by({
								name: model.published.published_by_name || '—',
								date: formatDateTime(model.published.published_at)
							})}
						</p>
					{:else}
						<p class="text-sm font-semibold text-text">{m.voice_agent_live_defaults()}</p>
						<p class="text-xs text-text-muted">{m.voice_agent_live_defaults_hint()}</p>
					{/if}
				</div>
			</div>
			<div class="flex min-w-0 items-start gap-2" role="status">
				<History
					class="mt-0.5 h-4 w-4 shrink-0 {dirty ? 'text-warning' : 'text-text-muted'}"
					aria-hidden="true"
				/>
				<div class="min-w-0">
					{#if dirty}
						<p class="text-sm font-semibold text-warning">{m.voice_agent_draft_unsaved()}</p>
						{#if canPublish && model.draft}
							<p class="text-xs text-text-muted">{m.voice_agent_publish_save_first()}</p>
						{/if}
					{:else if model.draft}
						<p class="text-sm font-semibold text-text">{m.voice_agent_draft_saved()}</p>
						<p class="truncate text-xs text-text-muted">
							{draftDiffersFromLive
								? m.voice_agent_draft_by({
										name: model.draft.updated_by_name || '—',
										date: formatDateTime(model.draft.updated_at)
									})
								: m.voice_agent_draft_same_as_live()}
						</p>
					{:else}
						<p class="text-sm font-semibold text-text-muted">{m.voice_agent_draft_none()}</p>
					{/if}
				</div>
			</div>
		</div>

		{#if canUpdate || canPublish}
			<div class="flex flex-wrap gap-2 @4xl:shrink-0 @4xl:justify-end">
				{#if canUpdate}
					{#if dirty}
						<Button variant="ghost" class="gap-2" onclick={undoChanges} disabled={locked}>
							<Undo2 class="h-4 w-4" aria-hidden="true" />
							{m.voice_agent_reset_changes()}
						</Button>
					{:else if model.draft}
						<Button variant="ghost" class="gap-2" onclick={discardDraft} disabled={locked}>
							<Trash2 class="h-4 w-4" aria-hidden="true" />
							{m.voice_agent_discard_draft()}
						</Button>
					{/if}
					<Button
						type="submit"
						form={`${uid}-settings`}
						variant={dirty ? 'primary' : 'secondary'}
						class="gap-2"
						isLoading={$delayed}
						disabled={!dirty || locked}
					>
						<Save class="h-4 w-4" aria-hidden="true" />
						{m.voice_agent_save_draft()}
					</Button>
				{/if}
				{#if canPublish}
					<Button
						class="gap-2"
						onclick={() => (publishOpen = true)}
						disabled={dirty || !draftDiffersFromLive || busy || $submitting}
					>
						<Send class="h-4 w-4" aria-hidden="true" />
						{m.voice_agent_publish()}
					</Button>
				{/if}
			</div>
		{/if}
	</section>

	{#if conflict}
		<InlineErrorBanner
			title={m.voice_agent_conflict_title()}
			message={m.voice_agent_conflict_message()}
			actionLabel={m.voice_agent_reload()}
			onRetry={reload}
		/>
	{:else if saveError}
		<InlineErrorBanner title={m.voice_agent_save_error_title()} message={saveError} />
	{/if}
	{#if !canUpdate}
		<p class="text-sm text-text-muted">{m.voice_agent_read_only()}</p>
	{/if}

	<form
		id={`${uid}-settings`}
		{@attach enhanceAttachment}
		class="space-y-6"
		aria-busy={$submitting || busy}
	>
		<section class={cardClass} aria-labelledby={`${uid}-conversation`}>
			{@render sectionHeader(
				MessageSquare,
				`${uid}-conversation`,
				m.voice_agent_section_conversation(),
				m.voice_agent_section_conversation_description()
			)}
			<div class="space-y-5">
				{@render textField(
					'greeting',
					m.voice_agent_field_greeting(),
					m.voice_agent_field_greeting_hint(),
					limits.greeting_length,
					2
				)}
				{@render textField(
					'conversation_style',
					m.voice_agent_field_conversation_style(),
					m.voice_agent_field_conversation_style_hint(),
					limits.conversation_style_length,
					4
				)}
			</div>
		</section>

		<section class={cardClass} aria-labelledby={`${uid}-reports`}>
			{@render sectionHeader(
				FileText,
				`${uid}-reports`,
				m.voice_agent_section_reports(),
				m.voice_agent_section_reports_description()
			)}
			<div class="space-y-5">
				<fieldset class="space-y-1.5" aria-describedby={`${uid}-topics-hint`}>
					<div class="flex items-center justify-between gap-2">
						<legend class={labelClass}>{m.voice_agent_field_follow_up_topics()}</legend>
						{@render changedBadge('follow_up_topics')}
					</div>
					<p id={`${uid}-topics-hint`} class={hintClass}>
						{m.voice_agent_field_follow_up_topics_hint()}
					</p>
					<TopicsInput
						bind:topics={$form.follow_up_topics}
						maxTopics={limits.follow_up_topics}
						maxLength={limits.follow_up_topic_length}
						disabled={locked}
						error={formatFormError($errors.follow_up_topics)}
						{topicErrors}
						describedBy={`${uid}-topics-hint`}
					/>
				</fieldset>
				{@render textField(
					'report_guidelines',
					m.voice_agent_field_report_guidelines(),
					m.voice_agent_field_report_guidelines_hint(),
					limits.report_guidelines_length,
					5
				)}
			</div>
		</section>

		<div class="grid gap-6 @3xl:grid-cols-2">
			<section class={cardClass} aria-labelledby={`${uid}-voice`}>
				{@render sectionHeader(
					AudioLines,
					`${uid}-voice`,
					m.voice_agent_section_voice(),
					m.voice_agent_section_voice_description()
				)}
				<div class="space-y-5">
					{@render choiceField(
						'default_language',
						m.voice_agent_field_default_language(),
						languageOptions
					)}
					{@render choiceField('voice_name', m.voice_agent_field_voice_name(), voiceOptions)}
				</div>
			</section>

			<section class={cardClass} aria-labelledby={`${uid}-turns`}>
				{@render sectionHeader(
					Timer,
					`${uid}-turns`,
					m.voice_agent_section_turn_taking(),
					m.voice_agent_section_turn_taking_description()
				)}
				<div class="space-y-5">
					{@render choiceField(
						'end_of_speech_sensitivity',
						m.voice_agent_field_end_of_speech(),
						sensitivityOptions,
						m.voice_agent_field_end_of_speech_hint()
					)}
					{@render choiceField(
						'silence_duration_ms',
						m.voice_agent_field_silence(),
						silenceOptions,
						m.voice_agent_field_silence_hint()
					)}
				</div>
			</section>
		</div>

		<section class={cardClass} aria-labelledby={`${uid}-context`}>
			{@render sectionHeader(
				History,
				`${uid}-context`,
				m.voice_agent_section_context(),
				m.voice_agent_section_context_description()
			)}
			<div class="grid gap-5 sm:grid-cols-2">
				{@render choiceField(
					'recent_report_days',
					m.voice_agent_field_recent_report_days(),
					dayOptions
				)}
				{@render choiceField(
					'reports_per_client',
					m.voice_agent_field_reports_per_client(),
					perClientOptions
				)}
			</div>
		</section>
	</form>
</div>

<!-- Mounted always: publishing clears the draft while the dialog is still finishing. -->
<PublishDialog
	bind:open={publishOpen}
	live={model.published?.settings ?? null}
	draft={model.draft?.settings ?? model.liveSettings}
	{options}
	onPublish={publish}
/>
