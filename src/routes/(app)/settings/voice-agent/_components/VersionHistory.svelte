<script lang="ts">
	import { Eye, RotateCcw } from 'lucide-svelte';
	import { getVoiceAgentConfigVersion } from '$lib/api/voice-agent';
	import Button from '$lib/components/ui/Button.svelte';
	import DataTable, { type DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import PermissionGuard from '$lib/components/ui/PermissionGuard.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { m } from '$lib/paraglide/messages';
	import type { VoiceAgentConfig, VoiceAgentSettingsOptions } from '$lib/types/api';
	import { formatDateTime } from '$lib/utils/date';
	import SettingsDiff from './SettingsDiff.svelte';

	interface Props {
		versions: VoiceAgentConfig[];
		loading?: boolean;
		error?: string;
		page: number;
		pageSize: number;
		totalCount: number;
		liveVersion: number | null;
		options: VoiceAgentSettingsOptions;
		onPageChange: (page: number) => void;
		onRetry: () => void;
		onRestore: (version: number) => Promise<void>;
	}

	let {
		versions,
		loading = false,
		error,
		page,
		pageSize,
		totalCount,
		liveVersion,
		options,
		onPageChange,
		onRetry,
		onRestore
	}: Props = $props();

	const columns: DataTableColumn[] = [
		{ key: 'version', label: m.voice_agent_history_version(), width: '8rem' },
		{ key: 'change_note', label: m.voice_agent_history_note() },
		{ key: 'published_by_name', label: m.voice_agent_history_published_by() },
		{ key: 'published_at', label: m.voice_agent_history_published_at() },
		{ key: 'actions', label: m.voice_agent_history_actions(), align: 'right' }
	];

	// The "changes" dialog compares a version with the one before it.
	let changes = $state.raw<{
		version: VoiceAgentConfig;
		previous: VoiceAgentConfig | null;
		error: string;
		loading: boolean;
	} | null>(null);
	let changesOpen = $state(false);
	let restoring = $state<number | null>(null);

	async function showChanges(version: VoiceAgentConfig) {
		const number = version.version ?? 0;
		changes = { version, previous: null, error: '', loading: number > 1 };
		changesOpen = true;
		if (number <= 1) return;
		try {
			const previous = versions.find((v) => v.version === number - 1);
			const loaded = previous ?? (await getVoiceAgentConfigVersion(number - 1)).data;
			if (changes?.version.id === version.id)
				changes = { ...changes, previous: loaded, loading: false };
		} catch (reason) {
			if (changes?.version.id === version.id) {
				changes = {
					...changes,
					loading: false,
					error: reason instanceof Error ? reason.message : m.voice_agent_load_changes_error()
				};
			}
		}
	}

	async function restore(version: number) {
		restoring = version;
		try {
			await onRestore(version);
		} finally {
			restoring = null;
		}
	}
</script>

{#snippet versionCell(row: VoiceAgentConfig)}
	<span class="flex items-center gap-2 font-semibold text-text">
		{row.version}
		{#if row.version === liveVersion}
			<span class="rounded-lg bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
				{m.voice_agent_history_live()}
			</span>
		{/if}
	</span>
{/snippet}

{#snippet noteCell(row: VoiceAgentConfig)}
	<span class="line-clamp-2 text-text">{row.change_note ?? '—'}</span>
{/snippet}

{#snippet byCell(row: VoiceAgentConfig)}
	<span class="text-text-muted">{row.published_by_name || '—'}</span>
{/snippet}

{#snippet atCell(row: VoiceAgentConfig)}
	<span class="whitespace-nowrap text-text-muted">{formatDateTime(row.published_at)}</span>
{/snippet}

{#snippet actionsCell(row: VoiceAgentConfig)}
	<div class="flex justify-end gap-1" data-table-stop-row-click>
		<Button variant="ghost" class="gap-2 whitespace-nowrap" onclick={() => showChanges(row)}>
			<Eye class="h-4 w-4" aria-hidden="true" />
			<span class="hidden md:inline">{m.voice_agent_history_view_changes()}</span>
			<span class="sr-only md:hidden">{m.voice_agent_history_view_changes()}</span>
		</Button>
		<PermissionGuard permission={PERMISSIONS.VOICE_AGENT.SETTINGS_UPDATE}>
			<Button
				variant="ghost"
				class="gap-2 whitespace-nowrap"
				onclick={() => row.version !== null && restore(row.version)}
				isLoading={restoring === row.version}
				disabled={restoring !== null}
			>
				<RotateCcw class="h-4 w-4" aria-hidden="true" />
				<span class="hidden md:inline">{m.voice_agent_history_restore()}</span>
				<span class="sr-only md:hidden">{m.voice_agent_history_restore()}</span>
			</Button>
		</PermissionGuard>
	</div>
{/snippet}

<DataTable
	{columns}
	rows={versions}
	{loading}
	{error}
	{onRetry}
	rowKey="id"
	title={m.voice_agent_history_title()}
	description={m.voice_agent_history_description()}
	empty={{
		title: m.voice_agent_history_empty_title(),
		description: m.voice_agent_history_empty_description()
	}}
	pagination={{ mode: 'server', page, pageSize, totalCount, onPageChange }}
	cells={{
		version: versionCell,
		change_note: noteCell,
		published_by_name: byCell,
		published_at: atCell,
		actions: actionsCell
	}}
/>

<Modal
	bind:open={changesOpen}
	title={changes
		? m.voice_agent_history_changes_title({ version: changes.version.version ?? '' })
		: ''}
	description={changes && (changes.version.version ?? 0) > 1
		? m.voice_agent_history_changes_compared({ version: (changes.version.version ?? 0) - 1 })
		: m.voice_agent_history_changes_first()}
	size="lg"
	loading={changes?.loading ?? false}
	onClose={() => (changes = null)}
>
	{#if changes}
		{#if changes.error}
			<InlineErrorBanner title={m.voice_agent_load_changes_error()} message={changes.error} />
		{:else if !changes.loading}
			{#if changes.version.change_note}
				<p class="mb-4 text-sm whitespace-pre-line text-text">{changes.version.change_note}</p>
			{/if}
			<SettingsDiff
				before={changes.previous?.settings ?? null}
				after={changes.version.settings}
				{options}
				emptyText={m.voice_agent_history_no_changes()}
			/>
		{/if}
	{/if}
</Modal>
