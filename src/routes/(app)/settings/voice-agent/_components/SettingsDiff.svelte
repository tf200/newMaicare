<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { VoiceAgentSettings, VoiceAgentSettingsOptions } from '$lib/types/api';
	import { formatSettingValue, settingsFieldLabel } from '../field-labels';
	import { changedSettingsFields } from '../mappers';

	interface Props {
		before: VoiceAgentSettings | null;
		after: VoiceAgentSettings | null;
		options: VoiceAgentSettingsOptions;
		emptyText: string;
	}

	let { before, after, options, emptyText }: Props = $props();

	const fields = $derived(changedSettingsFields(before, after));
</script>

{#if fields.length === 0}
	<p class="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-text-muted">
		{emptyText}
	</p>
{:else}
	<dl class="divide-y divide-border rounded-xl border border-border">
		{#each fields as field (field)}
			<div class="grid gap-2 p-4 sm:grid-cols-[10rem_1fr]">
				<dt class="text-sm font-semibold text-text">{settingsFieldLabel(field)}</dt>
				<dd class="grid min-w-0 gap-2 text-sm sm:grid-cols-2">
					<div class="min-w-0">
						<span class="text-xs font-medium tracking-wide text-text-muted uppercase">
							{m.voice_agent_diff_before()}
						</span>
						<p
							class="mt-0.5 break-words whitespace-pre-line text-text-muted line-through decoration-error/50"
						>
							{formatSettingValue(field, before, options)}
						</p>
					</div>
					<div class="min-w-0">
						<span class="text-xs font-medium tracking-wide text-text-muted uppercase">
							{m.voice_agent_diff_after()}
						</span>
						<p class="mt-0.5 break-words whitespace-pre-line text-text">
							{formatSettingValue(field, after, options)}
						</p>
					</div>
				</dd>
			</div>
		{/each}
	</dl>
{/if}
