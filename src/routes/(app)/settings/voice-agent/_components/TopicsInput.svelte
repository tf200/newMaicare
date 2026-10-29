<script lang="ts">
	import { Plus, X } from 'lucide-svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { m } from '$lib/paraglide/messages';

	interface Props {
		topics: string[];
		maxTopics: number;
		maxLength: number;
		disabled?: boolean;
		/** Error for the whole list, then per topic by index. */
		error?: string;
		topicErrors?: Record<number, string>;
		describedBy?: string;
	}

	let {
		topics = $bindable(),
		maxTopics,
		maxLength,
		disabled = false,
		error = '',
		topicErrors = {},
		describedBy
	}: Props = $props();

	const uid = $props.id();
	let list = $state<HTMLUListElement>();

	function add() {
		topics = [...topics, ''];
		// Focus the new field once it is rendered.
		requestAnimationFrame(() =>
			list?.querySelector<HTMLInputElement>('li:last-child input')?.focus()
		);
	}

	// Replace the array rather than mutate it: the bound form store only sees
	// assignments.
	function update(index: number, value: string) {
		topics = topics.map((topic, i) => (i === index ? value : topic));
	}

	function remove(index: number) {
		topics = topics.filter((_, i) => i !== index);
	}
</script>

<div class="space-y-2">
	{#if topics.length > 0}
		<ul bind:this={list} class="space-y-2">
			{#each topics, index (index)}
				<li class="flex items-start gap-2">
					<div class="min-w-0 flex-1">
						<label for={`${uid}-topic-${index}`} class="sr-only">
							{m.voice_agent_topic_label({ number: index + 1 })}
						</label>
						<input
							id={`${uid}-topic-${index}`}
							value={topics[index]}
							oninput={(event) => update(index, event.currentTarget.value)}
							maxlength={maxLength}
							placeholder={m.voice_agent_topic_placeholder()}
							autocomplete="off"
							{disabled}
							aria-invalid={topicErrors[index] ? 'true' : undefined}
							aria-describedby={topicErrors[index] ? `${uid}-topic-${index}-error` : describedBy}
							class="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-error"
						/>
						{#if topicErrors[index]}
							<p id={`${uid}-topic-${index}-error`} class="mt-1.5 text-xs font-medium text-error">
								{topicErrors[index]}
							</p>
						{/if}
					</div>
					{#if !disabled}
						<button
							type="button"
							onclick={() => remove(index)}
							aria-label={m.voice_agent_remove_topic({ number: index + 1 })}
							class="mt-1 rounded-lg p-2 text-text-muted transition-colors hover:bg-error/10 hover:text-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
						>
							<X class="h-4 w-4" aria-hidden="true" />
						</button>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
	{#if error}
		<p class="text-xs font-medium text-error" data-invalid>{error}</p>
	{/if}
	{#if !disabled && topics.length < maxTopics}
		<Button type="button" variant="ghost" class="gap-2" onclick={add}>
			<Plus class="h-4 w-4" aria-hidden="true" />
			{m.voice_agent_add_topic()}
		</Button>
	{/if}
</div>
