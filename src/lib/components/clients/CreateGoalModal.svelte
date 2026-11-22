<script lang="ts">
	import Modal from '$lib/components/ui/Modal.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import TextArea from '$lib/components/ui/Textarea.svelte';
	import { Loader2, Save, Sparkles, Target, Check, AlertCircle } from 'lucide-svelte';
	import { listMaturityMatrixTopics } from '$lib/api/maturityMatrix';
	import type {
		CreateGoalRequest,
		GenerateGoalsResponse,
		ListCarePlanTopics
	} from '$lib/types/api';
	import { m } from '$lib/paraglide/messages';
	import { fly } from 'svelte/transition';

	interface Props {
		open: boolean;
		clientId: string;
		onSave: (data: CreateGoalRequest) => Promise<void> | void;
		onCancel: () => void;
		onGenerate?: (topicId: string) => Promise<GenerateGoalsResponse>;
	}

	let { open = $bindable(false), clientId, onSave, onCancel, onGenerate }: Props = $props();

	// Form state
	let selectedTopicId = $state('');
	let title = $state('');
	let description = $state('');
	let priority = $state<'high' | 'medium' | 'low'>('medium');

	// UI state
	let isSaving = $state(false);
	let isGenerating = $state(false);
	let topics = $state<ListCarePlanTopics[]>([]);
	let topicsLoading = $state(false);
	let topicsError = $state('');

	const canSave = $derived(
		selectedTopicId !== '' && title.trim() !== '' && description.trim() !== ''
	);

	// Reset form when modal opens
	$effect(() => {
		if (open) {
			selectedTopicId = '';
			title = '';
			description = '';
			priority = 'medium';
			if (topics.length === 0 && !topicsLoading) {
				loadTopics();
			}
		}
	});

	const loadTopics = async () => {
		topicsLoading = true;
		topicsError = '';
		try {
			const res = await listMaturityMatrixTopics();
			topics = res.data;
		} catch (err) {
			console.error('Failed to load topics:', err);
			topicsError = 'Failed to load topics.';
		} finally {
			topicsLoading = false;
		}
	};

	const handleSave = async () => {
		if (!canSave) return;
		isSaving = true;
		try {
			await onSave({
				title: title.trim(),
				description: description.trim(),
				priority,
				topic_id: selectedTopicId
			});
			open = false;
		} catch (err) {
			console.error('Failed to save goal:', err);
		} finally {
			isSaving = false;
		}
	};

	const generateGoal = async () => {
		if (!selectedTopicId || isGenerating) return;
		isGenerating = true;
		try {
			if (onGenerate) {
				const res = await onGenerate(selectedTopicId);
				const firstGoal = res.goals[0];
				if (firstGoal) {
					title = firstGoal.title;
					description = firstGoal.description;
					priority = firstGoal.priority;
				}
			} else {
				await new Promise((resolve) => setTimeout(resolve, 1500));
				const topicName = topics.find((t) => t.id === selectedTopicId)?.topic_name ?? '';
				title = m.goal_suggestion_title({ name: topicName });
				description = m.goal_suggestion_description();
				priority = 'medium';
			}
		} catch (err) {
			console.error('Failed to generate goal:', err);
		} finally {
			isGenerating = false;
		}
	};

	const selectTopic = (topicId: string) => {
		selectedTopicId = topicId;
	};

	const priorityOptions: { value: 'high' | 'medium' | 'low'; label: string; color: string }[] = [
		{ value: 'high', label: m.high(), color: 'bg-amber-500/10 text-amber-700 border-amber-500/20' },
		{ value: 'medium', label: m.medium(), color: 'bg-sky-500/10 text-sky-700 border-sky-500/20' },
		{ value: 'low', label: m.low(), color: 'bg-neutral/10 text-text-muted border-neutral/20' }
	];

	const selectedTopicName = $derived(
		topics.find((t) => t.id === selectedTopicId)?.topic_name ?? ''
	);
	const selectedPriorityOpt = $derived(priorityOptions.find((o) => o.value === priority));
</script>

<Modal bind:open title={m.create_goal()} description={m.create_goal_description()} size="lg">
	{#snippet footer()}
		<div class="flex w-full justify-end gap-3">
			<button
				onclick={onCancel}
				class="rounded-xl px-4 py-2 text-sm font-semibold text-text-muted transition-colors hover:bg-border/50"
			>
				{m.cancel()}
			</button>
			<button
				onclick={handleSave}
				disabled={!canSave || isSaving}
				class="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-2 text-sm font-bold text-white shadow-md shadow-brand/20 transition-all hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
			>
				{#if isSaving}
					<Loader2 class="h-4 w-4 animate-spin" />
					{m.saving()}
				{:else}
					<Save class="h-4 w-4" />
					{m.save_goals()}
				{/if}
			</button>
		</div>
	{/snippet}

	<div class="space-y-6">
		<!-- Topic Selection -->
		<div>
			<div class="mb-3 flex items-center gap-2">
				<span class="flex h-7 w-7 items-center justify-center rounded-lg bg-brand/10 text-brand">
					<Target class="h-3.5 w-3.5" />
				</span>
				<div>
					<h3 class="text-sm font-bold text-text">
						{m.select_a_topic()}
					</h3>
					<p class="text-[11px] text-text-subtle">{m.select_a_topic_description()}</p>
				</div>
			</div>

			{#if topicsLoading}
				<div class="flex items-center justify-center py-8">
					<Loader2 class="h-6 w-6 animate-spin text-brand" />
					<p class="ml-3 text-sm text-text-muted">{m.loading_topics()}</p>
				</div>
			{:else if topicsError}
				<div
					class="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-300"
				>
					<AlertCircle class="h-4 w-4 shrink-0" />
					{topicsError}
				</div>
			{:else}
				<div class="flex flex-wrap gap-2">
					{#each topics as topic (topic.id)}
						{@const isSelected = selectedTopicId === topic.id}
						<button
							onclick={() => selectTopic(topic.id)}
							class="group inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all duration-200 {isSelected
								? 'border-brand bg-brand/10 text-brand-strong shadow-sm ring-1 shadow-brand/10 ring-brand/20'
								: 'border-border bg-surface text-text-muted hover:border-brand/40 hover:bg-brand/5 hover:text-brand-strong'}"
						>
							{#if isSelected}
								<Check class="h-3.5 w-3.5" />
							{/if}
							{topic.topic_name}
						</button>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Goal Details -->
		{#if selectedTopicId}
			<div class="space-y-4" in:fly={{ y: 10, duration: 250 }}>
				<div class="rounded-2xl border border-border bg-surface p-5 shadow-sm">
					<div class="flex items-center justify-between">
						<h3 class="text-sm font-bold text-text">Goal Details</h3>
						<button
							onclick={generateGoal}
							disabled={isGenerating}
							class="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-brand-strong px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-all hover:from-purple-500 hover:to-brand disabled:opacity-50"
						>
							{#if isGenerating}
								<Loader2 class="h-3.5 w-3.5 animate-spin" />
							{:else}
								<Sparkles class="h-3.5 w-3.5 text-purple-200" />
							{/if}
							{m.ai_suggest()}
						</button>
					</div>

					<div class="mt-4 space-y-4">
						<Input
							bind:value={title}
							placeholder={m.goal_title_placeholder()}
							class="h-10 bg-bg py-1 text-sm"
						/>
						<TextArea
							bind:value={description}
							placeholder={m.goal_description_placeholder()}
							rows={3}
							class="min-h-[80px] bg-bg text-sm"
						/>

						<div>
							<p class="mb-2 ml-1 text-xs font-semibold text-text-muted">
								{m.priority()}
							</p>
							<div class="flex gap-2">
								{#each priorityOptions as opt (opt.value)}
									{@const isSelected = priority === opt.value}
									<button
										onclick={() => (priority = opt.value)}
										class="flex-1 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all {isSelected
											? opt.color + ' shadow-sm'
											: 'border-border bg-surface text-text-muted hover:border-text-subtle/40'}"
									>
										{opt.label}
									</button>
								{/each}
							</div>
						</div>
					</div>
				</div>

				<!-- Preview -->
				<div class="rounded-2xl border border-border bg-bg/60 p-4">
					<p class="mb-2 text-[10px] font-bold tracking-widest text-text-subtle uppercase">
						Preview
					</p>
					<div class="space-y-2">
						<div class="flex items-center gap-2">
							<span class="text-[10px] font-bold tracking-widest text-text-subtle uppercase">
								{selectedTopicName}
							</span>
							{#if selectedPriorityOpt}
								<span
									class="inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase {selectedPriorityOpt.color}"
								>
									{selectedPriorityOpt.label}
								</span>
							{/if}
						</div>
						<p class="text-sm font-bold text-text">
							{title || m.goal_title_placeholder()}
						</p>
						{#if description}
							<p class="text-xs text-text-muted">{description}</p>
						{/if}
					</div>
				</div>
			</div>
		{/if}
	</div>
</Modal>
