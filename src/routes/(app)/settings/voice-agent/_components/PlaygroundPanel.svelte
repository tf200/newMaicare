<script lang="ts">
	import { onDestroy } from 'svelte';
	import { FileText, FlaskConical, Mic, MicOff, Phone, PhoneOff, Send } from 'lucide-svelte';
	import {
		createVoicePlaygroundSession,
		previewVoicePlayground,
		voicePlaygroundCallUrl
	} from '$lib/api/voice-agent';
	import Button from '$lib/components/ui/Button.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import Sheet from '$lib/components/ui/Sheet.svelte';
	import { m } from '$lib/paraglide/messages';
	import type {
		VoiceAgentSettings,
		VoicePlaygroundCaller,
		VoicePlaygroundPreview
	} from '$lib/types/api';
	import type { VoiceCallDraft } from '$lib/voice/call-timeline';
	import { VoiceCall, type VoiceCallFailure } from '$lib/voice/voice-call.svelte';
	import type { VoiceAgentSettingsModel } from '../settings-model.svelte';
	import CallTimeline from './CallTimeline.svelte';

	interface Props {
		model: VoiceAgentSettingsModel;
	}

	let { model }: Props = $props();

	const uid = $props.id();
	const call = new VoiceCall();
	onDestroy(() => call.dispose());

	let source = $state<'editor' | 'published'>('editor');
	let callerName = $state('');
	let callerLanguage = $state('');
	let message = $state('');
	let startError = $state('');

	let instructionsOpen = $state(false);
	let preview = $state.raw<VoicePlaygroundPreview | null>(null);
	let previewError = $state('');
	let previewLoading = $state(false);

	const sourceOptions = [
		{ label: m.voice_agent_playground_source_editor(), value: 'editor' },
		{ label: m.voice_agent_playground_source_live(), value: 'published' }
	];
	const languageOptions = $derived([
		{ label: m.voice_agent_playground_caller_language_none(), value: '' },
		...model.options.languages.map((language) => ({ label: language, value: language }))
	]);

	const editorSettings = $derived(model.editorSettings ?? model.baseline);
	const caller = $derived<VoicePlaygroundCaller>({
		...(callerName.trim() ? { employee_name: callerName.trim() } : {}),
		...(callerLanguage ? { employee_language: callerLanguage } : {})
	});
	const timeline = $derived(call.timeline);
	const statusLabel = $derived.by(() => {
		switch (call.status) {
			case 'requesting_mic':
				return m.voice_agent_playground_status_requesting_mic();
			case 'connecting':
				return m.voice_agent_playground_status_connecting();
			case 'live':
				return timeline.agentSpeaking
					? m.voice_agent_playground_status_speaking()
					: m.voice_agent_playground_status_live();
			case 'ended':
				return m.voice_agent_playground_status_ended();
			default:
				return '';
		}
	});
	const endedNote = $derived.by(() => {
		switch (timeline.ended?.reason) {
			case 'time_limit':
				return m.voice_agent_playground_ended_time_limit();
			case 'error':
				return timeline.ended.text || m.voice_agent_playground_ended_error();
			default:
				return '';
		}
	});

	function failureMessage(failure: VoiceCallFailure): string {
		switch (failure) {
			case 'microphone_denied':
				return m.voice_agent_playground_error_microphone_denied();
			case 'microphone_missing':
				return m.voice_agent_playground_error_microphone_missing();
			case 'microphone_unsupported':
				return m.voice_agent_playground_error_microphone_unsupported();
			case 'connection':
				return m.voice_agent_playground_error_connection();
			case 'start':
				return call.failureDetail || m.voice_agent_playground_error_start();
		}
	}

	function stateLabel(state: VoiceCallDraft['state']): string {
		switch (state) {
			case 'draft':
				return m.voice_agent_playground_state_draft();
			case 'skipped':
				return m.voice_agent_playground_state_skipped();
			case 'submitted':
			case 'not_saved':
				return m.voice_agent_playground_state_submitted();
			default:
				return m.voice_agent_playground_state_pending();
		}
	}

	const stateClass: Record<VoiceCallDraft['state'], string> = {
		pending: 'bg-bg text-text-muted',
		draft: 'bg-info/10 text-info',
		skipped: 'bg-warning/10 text-warning',
		submitted: 'bg-success/10 text-success',
		not_saved: 'bg-success/10 text-success'
	};

	function startCall() {
		startError = '';
		// The settings are fixed when the call is prepared; edits made during
		// the call apply to the next one.
		const settings: VoiceAgentSettings = editorSettings;
		const request =
			source === 'editor'
				? { source: 'custom' as const, settings, ...caller }
				: { source: 'published' as const, ...caller };
		void call.start(async () => {
			try {
				const session = await createVoicePlaygroundSession(request);
				return await voicePlaygroundCallUrl(session.data.session_id);
			} catch (error) {
				startError = error instanceof Error ? error.message : '';
				throw error;
			}
		});
	}

	function sendMessage(event: SubmitEvent) {
		event.preventDefault();
		call.sendText(message);
		message = '';
	}

	async function openInstructions() {
		instructionsOpen = true;
		previewLoading = true;
		previewError = '';
		try {
			const settings = source === 'editor' ? editorSettings : model.liveSettings;
			const response = await previewVoicePlayground({ settings, ...caller });
			preview = response.data;
		} catch (error) {
			preview = null;
			previewError = error instanceof Error ? error.message : '';
		} finally {
			previewLoading = false;
		}
	}
</script>

<section
	class="space-y-5 rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-6"
	aria-labelledby={`${uid}-title`}
>
	<div class="flex items-start gap-3">
		<div class="rounded-2xl bg-brand/10 p-3 text-brand">
			<FlaskConical class="h-5 w-5" aria-hidden="true" />
		</div>
		<div>
			<h2 id={`${uid}-title`} class="text-lg font-semibold tracking-tight text-text">
				{m.voice_agent_playground_title()}
			</h2>
			<p class="text-sm text-text-muted">{m.voice_agent_playground_description()}</p>
		</div>
	</div>

	{#if !call.active}
		<div class="space-y-4">
			<div class="space-y-1.5">
				<Select
					label={m.voice_agent_playground_settings()}
					options={sourceOptions}
					bind:value={source}
				/>
				{#if source === 'editor' && model.hasUnsavedChanges}
					<p class="ml-1 text-xs text-warning">{m.voice_agent_playground_unsaved_note()}</p>
				{/if}
			</div>
			<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
				<Input
					label={m.voice_agent_playground_caller_name()}
					placeholder={m.voice_agent_playground_caller_name_placeholder()}
					bind:value={callerName}
					maxlength={50}
					autocomplete="off"
				/>
				<Select
					label={m.voice_agent_playground_caller_language()}
					options={languageOptions}
					bind:value={callerLanguage}
				/>
			</div>
			<div class="flex flex-wrap gap-2">
				<Button class="gap-2" onclick={startCall}>
					<Phone class="h-4 w-4" aria-hidden="true" />
					{m.voice_agent_playground_start()}
				</Button>
				<Button variant="ghost" class="gap-2" onclick={openInstructions}>
					<FileText class="h-4 w-4" aria-hidden="true" />
					{m.voice_agent_playground_instructions()}
				</Button>
			</div>
			<p class="text-xs text-text-muted">{m.voice_agent_playground_headphones()}</p>
		</div>
	{:else}
		<div class="space-y-3">
			<div class="flex flex-wrap items-center gap-3">
				<span
					class="inline-flex items-center gap-2 rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success"
					role="status"
				>
					<span class="h-2 w-2 animate-pulse rounded-full bg-success" aria-hidden="true"></span>
					{statusLabel}
				</span>
				<meter
					class="h-2 w-24"
					min="0"
					max="1"
					value={call.level}
					aria-label={m.voice_agent_playground_level()}
				></meter>
				<span class="text-xs font-medium text-text-muted"
					>{m.voice_agent_playground_not_saved()}</span
				>
			</div>
			<div class="flex flex-wrap gap-2">
				<Button variant="destructive" class="gap-2" onclick={() => call.end()}>
					<PhoneOff class="h-4 w-4" aria-hidden="true" />
					{m.voice_agent_playground_end()}
				</Button>
				<Button
					variant="ghost"
					class="gap-2"
					onclick={() => call.toggleMute()}
					disabled={call.status !== 'live'}
					aria-pressed={call.muted}
				>
					{#if call.muted}
						<MicOff class="h-4 w-4" aria-hidden="true" />
						{m.voice_agent_playground_unmute()}
					{:else}
						<Mic class="h-4 w-4" aria-hidden="true" />
						{m.voice_agent_playground_mute()}
					{/if}
				</Button>
			</div>
			<form class="flex gap-2" onsubmit={sendMessage}>
				<label for={`${uid}-message`} class="sr-only">{m.voice_agent_playground_type_label()}</label
				>
				<input
					id={`${uid}-message`}
					bind:value={message}
					placeholder={m.voice_agent_playground_type_placeholder()}
					disabled={call.status !== 'live'}
					autocomplete="off"
					class="min-w-0 flex-1 rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:opacity-60"
				/>
				<Button
					type="submit"
					variant="secondary"
					disabled={call.status !== 'live' || !message.trim()}
					aria-label={m.voice_agent_playground_type_label()}
				>
					<Send class="h-4 w-4" aria-hidden="true" />
				</Button>
			</form>
		</div>
	{/if}

	{#if call.failure}
		<InlineErrorBanner
			title={m.voice_agent_playground_error_title()}
			message={startError || failureMessage(call.failure)}
		/>
	{:else if call.status === 'ended'}
		<p class="text-sm text-text-muted" role="status">
			{m.voice_agent_playground_status_ended()}{endedNote ? `: ${endedNote}` : ''}
		</p>
	{/if}

	{#if timeline.drafts.length > 0}
		<div class="space-y-2">
			<h3 class="text-sm font-semibold text-text">{m.voice_agent_playground_reports()}</h3>
			<ul class="flex flex-wrap gap-2">
				{#each timeline.drafts as draft (draft.client_id)}
					<li
						class="inline-flex items-center gap-2 rounded-xl border border-border px-2.5 py-1 text-xs"
						title={draft.report_text || draft.skip_reason || ''}
					>
						<span class="font-medium text-text">{draft.client_name}</span>
						<span class="rounded-md px-1.5 py-0.5 font-semibold {stateClass[draft.state]}">
							{stateLabel(draft.state)}
						</span>
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	<CallTimeline entries={timeline.entries} />
</section>

<Sheet
	bind:open={instructionsOpen}
	title={m.voice_agent_playground_instructions_title()}
	description={m.voice_agent_playground_instructions_description()}
	size="lg"
>
	{#if previewLoading}
		<div class="h-96 animate-pulse rounded-2xl bg-bg" aria-label={m.loading()}></div>
	{:else if previewError}
		<InlineErrorBanner
			title={m.voice_agent_playground_instructions_error()}
			message={previewError}
		/>
	{:else if preview}
		<pre
			class="rounded-2xl border border-border bg-bg p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-text">{preview.instructions}</pre>
	{/if}
</Sheet>
