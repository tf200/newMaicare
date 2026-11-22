<!--
	Goals tab. Goals grouped by topic on the left; on the right the evaluation status with its
	one action, and the past evaluations. Goals can't change while an evaluation is in progress.
-->
<script lang="ts">
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { Eye, LineChart, Pencil, Play, Plus } from 'lucide-svelte';
	import {
		createClientGoal,
		generateClientGoalSuggestion,
		updateClientGoal
	} from '$lib/api/clients';
	import CreateGoalModal from '$lib/components/clients/CreateGoalModal.svelte';
	import GoalProgressModal from '$lib/components/clients/GoalProgressModal.svelte';
	import UpdateGoalModal from '$lib/components/clients/UpdateGoalModal.svelte';
	import CreateEvaluationForm from '$lib/components/forms/CreateEvaluationForm.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import { getToastState } from '$lib/state/toast.svelte';
	import type {
		CreateGoalRequest,
		EvaluationProgress,
		UpdateClientGoalRequest
	} from '$lib/types/api';
	import { formatDateOnly } from '$lib/utils/date';
	import type { GoalsOverviewLoadResult } from './+page';

	let { data } = $props<{
		data: {
			initial: { page: number; pageSize: number };
			goalsData: Promise<GoalsOverviewLoadResult>;
			clientName?: string;
		};
	}>();

	type Goal = GoalsOverviewLoadResult['active_goals'][number];

	const toast = getToastState();
	const auth = getAuthState();
	const canMutateEvaluations = $derived(auth.hasPermission(PERMISSIONS.CLIENT.EVALUATION_CREATE));
	const clientId = $derived(page.params.id ?? '');
	const initial = $derived(data.initial);
	const goalsDataPromise = $derived(data.goalsData);

	const breadcrumbs = getBreadcrumbsState();
	$effect(() => {
		breadcrumbs.items = [
			{ label: m.breadcrumb_home(), href: '/dashboard' },
			{ label: m.clients(), href: '/clients' },
			{
				label: data.clientName ?? m.breadcrumb_client_detail(),
				href: `/clients/${page.params.id}`
			},
			{ label: m.goals() }
		];
		return () => {
			breadcrumbs.items = [];
		};
	});

	let progressModalOpen = $state(false);
	let createGoalModalOpen = $state(false);
	let updateGoalModalOpen = $state(false);
	let selectedGoal = $state<Goal | null>(null);

	let showEvaluationForm = $state(false);
	let activeEvaluationId = $state<string | null>(null);

	const progressLabels: Record<EvaluationProgress, () => string> = {
		no_progress: m.no_progress,
		regression: m.regression,
		limited_progress: m.limited_progress,
		good_progress: m.good_progress,
		achieved: m.achieved,
		blocked: m.blocked
	};
	const progressTones: Record<EvaluationProgress, BadgeTone> = {
		no_progress: 'neutral',
		regression: 'error',
		limited_progress: 'warning',
		good_progress: 'success',
		achieved: 'brand',
		blocked: 'error'
	};

	const browserLocale = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');
	const formatDate = (value: string | null) =>
		formatDateOnly(value, browserLocale(), m.not_available_short());

	// Keeps the API order (sort_order) inside each topic and the order topics first appear in.
	const groupByTopic = (goals: Goal[]) => {
		const groups: Array<{ topic: string; goals: Goal[] }> = [];
		for (const goal of goals) {
			const topic = goal.topic_name || m.goals_topic_other();
			const group = groups.find((entry) => entry.topic === topic);
			if (group) group.goals.push(goal);
			else groups.push({ topic, goals: [goal] });
		}
		return groups;
	};

	const dueStatus = (daysLeft: number | null): { label: string; tone: string } | null => {
		if (daysLeft === null) return null;
		if (daysLeft < -1)
			return { label: m.evaluation_overdue_days({ count: -daysLeft }), tone: 'text-error-strong' };
		if (daysLeft === -1) return { label: m.evaluation_overdue_one(), tone: 'text-error-strong' };
		if (daysLeft === 0) return { label: m.evaluation_due_today(), tone: 'text-warning-strong' };
		if (daysLeft === 1) return { label: m.evaluation_due_tomorrow(), tone: 'text-text' };
		return { label: m.evaluation_due_in_days({ count: daysLeft }), tone: 'text-text' };
	};

	const openEvaluation = (evaluationId: string | null) => {
		activeEvaluationId = evaluationId;
		showEvaluationForm = true;
	};

	const openProgress = (goal: Goal) => {
		selectedGoal = goal;
		progressModalOpen = true;
	};

	const openEdit = (goal: Goal) => {
		selectedGoal = goal;
		updateGoalModalOpen = true;
	};

	const refreshGoals = () =>
		Promise.all([
			invalidate(`app:client:${clientId}:goals`),
			invalidate(`app:client:${clientId}:detail`)
		]).catch((error) => console.error('Failed to refresh goals:', error));

	const handleEvaluationSaved = async () => {
		await Promise.all([
			invalidate(`app:client:${clientId}:goals`),
			invalidate(`app:client:${clientId}:evaluation-history`),
			invalidate(`app:client:${clientId}:detail`)
		]);
	};

	const goToHistoryPage = (nextPage: number) => {
		const searchParams = new SvelteURLSearchParams();
		searchParams.set('page', String(nextPage));
		searchParams.set('page_size', String(initial.pageSize));
		const query = searchParams.toString();
		if (page.url.searchParams.toString() === query) return;
		// The query string is added to the resolved route so paging stays in the URL.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(resolve('/(app)/clients/[id]/goals', { id: clientId }) + `?${query}`, {
			replaceState: true,
			keepFocus: true,
			noScroll: true
		});
	};
</script>

<svelte:head>
	<title>{m.goals_evaluations()} | MaiCare</title>
</svelte:head>

{#snippet iconButton(label: string, Icon: typeof Eye, onclick: () => void, disabled = false)}
	<button
		type="button"
		{onclick}
		{disabled}
		class="flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-text-subtle transition-colors hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
		aria-label={label}
		title={label}
	>
		<Icon class="h-3.5 w-3.5" aria-hidden="true" />
	</button>
{/snippet}

<section class="space-y-6 pb-12">
	{#await goalsDataPromise}
		<div class="h-10 w-80 animate-pulse rounded bg-border/70"></div>
		<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
			<div class="h-96 animate-pulse rounded-card border border-border bg-surface"></div>
			<div class="h-64 animate-pulse rounded-card border border-border bg-surface"></div>
		</div>
	{:then goalsData}
		{@const groups = groupByTopic(goalsData.active_goals)}
		{@const due = dueStatus(goalsData.days_left)}
		{@const pagination = goalsData.historyPagination}
		{@const pageCount = Math.max(1, Math.ceil(pagination.count / pagination.pageSize))}
		{@const blockedNote = goalsData.can_update_goals
			? null
			: goalsData.my_draft_evaluation_id
				? m.goals_blocked_own_draft()
				: m.goals_blocked_other_draft()}

		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="min-w-0">
				<h2 class="text-base font-semibold text-text">{m.goals_evaluations()}</h2>
				<p class="text-sm text-text-muted">{m.goals_evaluations_description()}</p>
			</div>
			<Button
				size="sm"
				disabled={!goalsData.can_update_goals}
				title={blockedNote ?? undefined}
				onclick={() => (createGoalModalOpen = true)}
			>
				<Plus class="h-4 w-4" aria-hidden="true" />
				{m.new_goal()}
			</Button>
		</div>

		{#if goalsData.loadError}
			<InlineErrorBanner
				message={goalsData.loadError}
				onRetry={() => invalidate(`app:client:${clientId}:goals`)}
			/>
		{/if}

		<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
			<Card title={m.goals()} count={goalsData.active_goals.length} padding="none">
				{#if groups.length === 0}
					<div class="px-5 py-10 text-center">
						<p class="text-sm font-medium text-text">{m.no_active_goals()}</p>
						<p class="mt-1 text-sm text-text-muted">{m.add_goals_to_track()}</p>
					</div>
				{:else}
					{#each groups as group (group.topic)}
						<h3
							class="border-b border-border/60 bg-bg/50 px-5 py-1.5 text-xs font-medium text-text-muted"
						>
							{group.topic}
						</h3>
						<ul class="divide-y divide-border/60 border-b border-border/60 last:border-b-0">
							{#each group.goals as goal (goal.id)}
								<li class="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3">
									<p class="min-w-0 flex-1 basis-48 text-sm font-medium text-text">
										{goal.title}
									</p>
									<div class="flex items-center gap-1.5">
										{#if goal.priority === 'high'}
											<Badge tone="warning">{m.high()}</Badge>
										{/if}
										{#if goal.last_evaluation_progress}
											<Badge tone={progressTones[goal.last_evaluation_progress]} dot>
												{progressLabels[goal.last_evaluation_progress]()}
											</Badge>
										{/if}
										{@render iconButton(m.view_progress_history(), LineChart, () =>
											openProgress(goal)
										)}
										{@render iconButton(
											m.edit_goal(),
											Pencil,
											() => openEdit(goal),
											!goalsData.can_update_goals
										)}
									</div>
								</li>
							{/each}
						</ul>
					{/each}
				{/if}
			</Card>

			<div class="space-y-6">
				<Card title={m.evaluation_card_title()} padding="none">
					<div class="space-y-3 px-5 py-4">
						{#if due}
							<div>
								<p class="text-sm font-semibold {due.tone}">{due.label}</p>
								<p class="text-sm text-text-muted">
									{goalsData.days_left !== null && goalsData.days_left < 0
										? m.evaluation_was_due({ date: formatDate(goalsData.next_evaluation_date) })
										: m.due_on({ date: formatDate(goalsData.next_evaluation_date) })}
								</p>
							</div>
						{:else}
							<p class="text-sm text-text-muted">{m.evaluation_not_scheduled()}</p>
						{/if}

						{#if blockedNote}
							<p class="text-sm text-text-muted">{blockedNote}</p>
						{:else if canMutateEvaluations && goalsData.is_responsible_employee}
							<p class="text-sm text-text-muted">{m.evaluation_your_turn()}</p>
						{/if}

						{#if canMutateEvaluations && goalsData.my_draft_evaluation_id}
							<Button
								size="sm"
								class="w-full"
								onclick={() => openEvaluation(goalsData.my_draft_evaluation_id)}
							>
								<Play class="h-4 w-4" aria-hidden="true" />
								{m.continue_evaluation()}
							</Button>
						{:else if canMutateEvaluations && goalsData.is_responsible_employee && goalsData.can_update_goals}
							<Button size="sm" class="w-full" onclick={() => openEvaluation(null)}>
								<Plus class="h-4 w-4" aria-hidden="true" />
								{m.start_evaluation()}
							</Button>
						{/if}
					</div>
				</Card>

				<Card title={m.past_evaluations()} count={pagination.count || undefined} padding="none">
					{#if goalsData.historyLoadError}
						<div class="p-4">
							<InlineErrorBanner
								message={goalsData.historyLoadError}
								onRetry={() => invalidate(`app:client:${clientId}:evaluation-history`)}
							/>
						</div>
					{:else if goalsData.history.length === 0}
						<p class="px-5 py-4 text-sm text-text-muted">{m.no_past_evaluations()}</p>
					{:else}
						<ul class="divide-y divide-border/60">
							{#each goalsData.history as evaluation (evaluation.evaluation_id)}
								<li class="flex items-center gap-3 px-5 py-3">
									<div class="min-w-0 flex-1">
										<p class="text-sm font-medium text-text">
											{formatDate(evaluation.evaluation_date)}
										</p>
										<p class="truncate text-xs text-text-muted">
											{[
												m.evaluation_goals_filled({
													filled: evaluation.filled_goals_count,
													total: evaluation.total_goals_count
												}),
												evaluation.creator_name
											]
												.filter(Boolean)
												.join(' · ')}
										</p>
									</div>
									{@render iconButton(m.view_evaluation(), Eye, () =>
										openEvaluation(evaluation.evaluation_id)
									)}
								</li>
							{/each}
						</ul>
						{#if pageCount > 1}
							<div
								class="flex items-center justify-between border-t border-border/60 px-5 py-2 text-xs text-text-muted"
							>
								<Button
									variant="ghost"
									size="sm"
									disabled={pagination.page <= 1}
									onclick={() => goToHistoryPage(pagination.page - 1)}>{m.previous()}</Button
								>
								<span class="tabular-nums">{pagination.page} / {pageCount}</span>
								<Button
									variant="ghost"
									size="sm"
									disabled={pagination.page >= pageCount}
									onclick={() => goToHistoryPage(pagination.page + 1)}>{m.next()}</Button
								>
							</div>
						{/if}
					{/if}
				</Card>
			</div>
		</div>
	{/await}
</section>

<GoalProgressModal
	bind:open={progressModalOpen}
	{clientId}
	goalId={selectedGoal?.id ?? null}
	goalTitle={selectedGoal?.title ?? ''}
/>

<CreateEvaluationForm
	bind:open={showEvaluationForm}
	{clientId}
	evaluationId={activeEvaluationId}
	clientName={data.clientName ?? null}
	canMutate={canMutateEvaluations}
	onSaved={handleEvaluationSaved}
/>

<CreateGoalModal
	bind:open={createGoalModalOpen}
	{clientId}
	onSave={async (goal: CreateGoalRequest) => {
		await createClientGoal(clientId, goal);
		toast.success(m.goal_created_success());
		await refreshGoals();
	}}
	onGenerate={async (topicId: string) => {
		const res = await generateClientGoalSuggestion(clientId, topicId);
		return res.data;
	}}
	onCancel={() => (createGoalModalOpen = false)}
/>

{#if selectedGoal}
	<UpdateGoalModal
		bind:open={updateGoalModalOpen}
		goal={selectedGoal}
		onSave={async (goalId: string, request: UpdateClientGoalRequest) => {
			await updateClientGoal(clientId, goalId, request);
			toast.success(m.goal_updated_success());
			await refreshGoals();
		}}
		onCancel={() => (updateGoalModalOpen = false)}
	/>
{/if}
