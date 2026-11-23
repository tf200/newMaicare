<script lang="ts">
	import Modal from '$lib/components/ui/Modal.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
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

	// clientId is part of the public props; the parent passes it but this dialog does not need it.
	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	let { open = $bindable(false), clientId, onSave, onCancel, onGenerate }: Props = $props();

	// Form state
	let selectedTopicId = $state('');
	let title = $state('');
	let description = $state('');
	let priority = $state<'high' | 'medium' | 'low'>('medium');

	// UI state
	let isSaving = $state(false);
	let saveError = $state('');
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
			topicsError = m.failed_load_topics();
		} finally {
			topicsLoading = false;
		}
	};

	const handleSave = async () => {
		if (!canSave) return;
		isSaving = true;
		saveError = '';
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
			saveError = err instanceof Error && err.message ? err.message : m.failed_save_goal();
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
			saveError = m.failed_generate_goal();
		} finally {
			isGenerating = false;
		}
	};

	const selectTopic = (topicId: string) => {
		selectedTopicId = topicId;
	};

	const priorityOptions: {
		value: 'high' | 'medium' | 'low';
		label: string;
		tone: BadgeTone;
		color: string;
	}[] = [
		{
			value: 'high',
			label: m.high(),
			tone: 'warning',
			color: 'border-warning/40 bg-warning/10 text-warning-strong'
		},
		{
			value: 'medium',
			label: m.medium(),
			tone: 'info',
			color: 'border-info/40 bg-info/10 text-info-strong'
		},
		{
			value: 'low',
			label: m.low(),
			tone: 'neutral',
			color: 'border-neutral/40 bg-neutral/10 text-text'
		}
	];

	const selectedTopicName = $derived(
		topics.find((t) => t.id === selectedTopicId)?.topic_name ?? ''
	);
	const selectedPriorityOpt = $derived(priorityOptions.find((o) => o.value === priority));
</script>

<Modal bind:open title={m.create_goal()} description={m.create_goal_description()} size="lg">
	{#snippet footer()}
		<Button variant="ghost" onclick={onCancel}>{m.cancel()}</Button>
		<Button onclick={handleSave} disabled={!canSave} isLoading={isSaving}>
			{#if !isSaving}<Save class="h-4 w-4" aria-hidden="true" />{/if}
			{isSaving ? m.saving() : m.save_goals()}
		</Button>
	{/snippet}

	<div class="space-y-5">
		{#if saveError}
			<div
				class="rounded-control border border-error/30 bg-error/10 px-3 py-2 text-sm text-error-strong"
				role="alert"
			>
				{saveError}
			</div>
		{/if}
		<!-- Topic Selection -->
		<div>
			<div class="mb-3 flex items-center gap-2">
				<span
					class="flex h-7 w-7 items-center justify-center rounded-control bg-brand/10 text-brand"
					aria-hidden="true"
				>
					<Target class="h-3.5 w-3.5" />
				</span>
				<div>
					<h3 class="text-sm font-semibold text-text">
						{m.select_a_topic()}
					</h3>
					<p class="text-xs text-text-muted">{m.select_a_topic_description()}</p>
				</div>
			</div>

			{#if topicsLoading}
				<div class="flex items-center justify-center py-8">
					<Loader2 class="h-6 w-6 animate-spin text-brand" />
					<p class="ml-3 text-sm text-text-muted">{m.loading_topics()}</p>
				</div>
			{:else if topicsError}
				<div
					class="flex items-center gap-2 rounded-control border border-error/30 bg-error/10 px-3 py-2 text-sm text-error-strong"
					role="alert"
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
							aria-pressed={isSelected}
							class="group inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors {isSelected
								? 'border-brand bg-brand/10 text-brand-strong ring-1 ring-brand/20'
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
				<div class="space-y-4 border-t border-border pt-4">
					<div class="flex items-center justify-between gap-3">
						<h3 class="text-sm font-semibold text-text">{m.goal_details()}</h3>
						<Button variant="secondary" size="sm" onclick={generateGoal} disabled={isGenerating}>
							{#if isGenerating}
								<Loader2 class="h-4 w-4 animate-spin" aria-hidden="true" />
							{:else}
								<Sparkles class="h-4 w-4 text-brand" aria-hidden="true" />
							{/if}
							{m.ai_suggest()}
						</Button>
					</div>
					<Input label={m.title()} bind:value={title} placeholder={m.goal_title_placeholder()} />
					<TextArea
						label={m.description()}
						bind:value={description}
						placeholder={m.goal_description_placeholder()}
						rows={3}
					/>
					<div role="group" aria-label={m.priority()}>
						<p class="mb-1.5 text-sm font-medium text-text">{m.priority()}</p>
						<div class="flex gap-2">
							{#each priorityOptions as opt (opt.value)}
								{@const isSelected = priority === opt.value}
								<button
									type="button"
									aria-pressed={isSelected}
									onclick={() => (priority = opt.value)}
									class="h-9 flex-1 rounded-control border px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none {isSelected
										? opt.color
										: 'border-border bg-surface text-text-muted hover:border-text-subtle/40'}"
								>
									{opt.label}
								</button>
							{/each}
						</div>
					</div>
				</div>

				<!-- Preview -->
				<div class="rounded-control bg-bg px-4 py-3">
					<p class="mb-1.5 text-xs text-text-muted">{m.preview()}</p>
					<div class="flex flex-wrap items-center gap-2">
						<span class="text-xs font-medium text-text-muted">{selectedTopicName}</span>
						{#if selectedPriorityOpt}
							<Badge tone={selectedPriorityOpt.tone}>{selectedPriorityOpt.label}</Badge>
						{/if}
					</div>
					<p class="mt-1 text-sm font-semibold text-text">
						{title || m.goal_title_placeholder()}
					</p>
					{#if description}
						<p class="mt-0.5 text-xs text-text-muted">{description}</p>
					{/if}
				</div>
			</div>
		{/if}
	</div>
</Modal>
