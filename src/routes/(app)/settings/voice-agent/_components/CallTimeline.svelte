<script lang="ts">
	import { CircleSlash, FileCheck2, TriangleAlert, Wrench } from 'lucide-svelte';
	import { m } from '$lib/paraglide/messages';
	import type { TimelineEntry, VoiceCallDraft } from '$lib/voice/call-timeline';

	interface Props {
		entries: TimelineEntry[];
	}

	let { entries }: Props = $props();

	let scroller = $state<HTMLDivElement>();

	// Follow the conversation as it grows, like a chat.
	$effect(() => {
		void entries.length;
		const last = entries.at(-1);
		void (last?.kind === 'speech' ? last.text : '');
		scroller?.scrollTo({ top: scroller.scrollHeight });
	});

	function toolLabel(tool: string): string {
		switch (tool) {
			case 'save_client_report':
				return m.voice_agent_tool_save_client_report();
			case 'skip_client':
				return m.voice_agent_tool_skip_client();
			case 'get_client_history':
				return m.voice_agent_tool_get_client_history();
			case 'review_submission':
				return m.voice_agent_tool_review_submission();
			case 'finalize_call':
				return m.voice_agent_tool_finalize_call();
			default:
				return tool;
		}
	}

	const json = (value: unknown) => JSON.stringify(value, null, 2);
</script>

{#snippet reportCard(report: VoiceCallDraft)}
	<div class="rounded-xl border border-border bg-surface p-3">
		<p class="text-sm font-semibold text-text">{report.client_name}</p>
		<p class="text-xs text-text-muted">
			{[report.report_type, report.emotional_state].filter(Boolean).join(' · ')}
		</p>
		{#if report.title}<p class="mt-1 text-sm font-medium text-text">{report.title}</p>{/if}
		{#if report.report_text}
			<p class="mt-1 text-sm whitespace-pre-line text-text">{report.report_text}</p>
		{/if}
	</div>
{/snippet}

<div
	bind:this={scroller}
	class="max-h-[32rem] min-h-48 space-y-3 overflow-y-auto pr-1"
	role="log"
	aria-live="polite"
	aria-label={m.voice_agent_playground_timeline_label()}
>
	{#if entries.length === 0}
		<p class="py-10 text-center text-sm text-text-muted">
			{m.voice_agent_playground_timeline_empty()}
		</p>
	{/if}
	{#each entries as entry (entry.id)}
		{#if entry.kind === 'speech'}
			<div
				class="flex {entry.role === 'user' ? 'justify-end' : 'justify-start'}"
				data-speech={entry.role}
				data-final={entry.final}
			>
				<div
					class="max-w-[85%] rounded-2xl px-3.5 py-2 text-sm {entry.role === 'user'
						? 'rounded-br-md bg-brand text-white'
						: 'rounded-bl-md border border-border bg-bg text-text'} {entry.final
						? ''
						: 'opacity-70'}"
				>
					<span class="block text-[11px] font-semibold opacity-75">
						{entry.role === 'user'
							? m.voice_agent_playground_you()
							: m.voice_agent_playground_agent()}
					</span>
					{entry.text}
				</div>
			</div>
		{:else if entry.kind === 'tool'}
			<details class="group rounded-xl border border-border bg-bg/60 text-xs">
				<summary
					class="flex cursor-pointer list-none items-center gap-2 px-3 py-2 font-medium text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-brand"
				>
					<Wrench class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
					<span class="text-text">{toolLabel(entry.tool)}</span>
					<code class="truncate text-text-subtle">{entry.tool}</code>
					{#if entry.failed}
						<span class="ml-auto rounded-md bg-warning/10 px-1.5 py-0.5 font-semibold text-warning">
							{m.voice_agent_playground_tool_refused()}
						</span>
					{/if}
				</summary>
				<div class="grid gap-2 border-t border-border px-3 py-2">
					<pre class="overflow-x-auto whitespace-pre-wrap text-text-muted">{json(entry.args)}</pre>
					{#if entry.result}
						<pre
							class="overflow-x-auto border-t border-border pt-2 whitespace-pre-wrap {entry.failed
								? 'text-warning'
								: 'text-text-muted'}">{json(entry.result)}</pre>
					{/if}
				</div>
			</details>
		{:else if entry.kind === 'interrupted'}
			<p class="flex items-center justify-center gap-1.5 text-xs text-text-subtle">
				<CircleSlash class="h-3.5 w-3.5" aria-hidden="true" />
				{m.voice_agent_playground_interrupted()}
			</p>
		{:else if entry.kind === 'error'}
			<p class="flex items-center gap-1.5 rounded-xl bg-error/10 px-3 py-2 text-sm text-error">
				<TriangleAlert class="h-4 w-4 shrink-0" aria-hidden="true" />
				{entry.text}
			</p>
		{:else if entry.kind === 'would_save'}
			<section class="space-y-2 rounded-2xl border border-success/40 bg-success/5 p-3">
				<h4 class="flex items-center gap-2 text-sm font-semibold text-success">
					<FileCheck2 class="h-4 w-4" aria-hidden="true" />
					{m.voice_agent_playground_would_save_title()}
				</h4>
				<p class="text-xs text-text-muted">{m.voice_agent_playground_would_save_hint()}</p>
				{#each entry.reports as report (report.client_id)}
					{@render reportCard(report)}
				{/each}
			</section>
		{/if}
	{/each}
</div>
