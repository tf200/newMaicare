<script lang="ts">
	import { untrack } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { m } from '$lib/paraglide/messages';
	import { getToastState } from '$lib/state/toast.svelte';
	import type { VoiceAgentConfigState } from '$lib/types/api';
	import type { VoiceAgentVersionsLoadResult } from '../+page';
	import { VOICE_AGENT_VERSIONS_PAGE_SIZE } from '../mappers';
	import { isDraftConflict, VoiceAgentSettingsModel } from '../settings-model.svelte';
	import type { VoiceAgentTab } from '../types';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { getAuthState } from '$lib/state/auth.svelte';
	import PlaygroundPanel from './PlaygroundPanel.svelte';
	import SettingsEditor from './SettingsEditor.svelte';
	import VersionHistory from './VersionHistory.svelte';

	interface Props {
		config: VoiceAgentConfigState;
		tab: VoiceAgentTab;
		historyPage: number;
		versionsData: Promise<VoiceAgentVersionsLoadResult> | null;
		onSelectTab: (tab: VoiceAgentTab) => void;
		onHistoryPageChange: (page: number) => void;
	}

	let { config, tab, historyPage, versionsData, onSelectTab, onHistoryPageChange }: Props =
		$props();

	const toast = getToastState();
	const auth = getAuthState();
	const canTest = $derived(auth.hasPermission(PERMISSIONS.VOICE_AGENT.PLAYGROUND_USE));
	// Created once: later changes come from the model's own requests, so
	// unsaved edits survive tab switches and history reloads.
	const model = new VoiceAgentSettingsModel(untrack(() => config));

	async function restore(version: number) {
		const replacing = model.draft !== null || model.hasUnsavedChanges;
		const question = replacing
			? m.voice_agent_restore_confirm_replace({ version })
			: m.voice_agent_restore_confirm({ version });
		if (!confirm(question)) return;
		try {
			await model.restore(version);
			toast.success(m.voice_agent_restored_toast({ version }));
			onSelectTab('settings');
		} catch (error) {
			if (isDraftConflict(error)) {
				toast.error(m.voice_agent_conflict_title());
				await model.reload().catch(() => undefined);
				return;
			}
			toast.error(
				`${m.voice_agent_restore_error()}: ${error instanceof Error ? error.message : ''}`
			);
		}
	}
</script>

<!-- The editor and a running test call stay mounted while the history is
     shown, so unsaved changes and the call survive a tab switch. -->
<div
	hidden={tab !== 'settings'}
	class={canTest ? 'grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_28rem]' : ''}
>
	<SettingsEditor {model} />
	{#if canTest}
		<div class="xl:sticky xl:top-4">
			<PlaygroundPanel {model} />
		</div>
	{/if}
</div>

{#if tab === 'history' && versionsData}
	{#await versionsData}
		<VersionHistory
			versions={[]}
			loading
			page={historyPage}
			pageSize={VOICE_AGENT_VERSIONS_PAGE_SIZE}
			totalCount={0}
			liveVersion={model.published?.version ?? null}
			options={model.options}
			onPageChange={onHistoryPageChange}
			onRetry={() => void invalidate('app:voice-agent:versions')}
			onRestore={restore}
		/>
	{:then result}
		<VersionHistory
			versions={result.versions}
			error={result.loadError ?? undefined}
			page={historyPage}
			pageSize={VOICE_AGENT_VERSIONS_PAGE_SIZE}
			totalCount={result.count}
			liveVersion={model.published?.version ?? null}
			options={model.options}
			onPageChange={onHistoryPageChange}
			onRetry={() => void invalidate('app:voice-agent:versions')}
			onRestore={restore}
		/>
	{/await}
{/if}
