<script lang="ts">
	import { listGoalEvaluationHistory } from '$lib/api/evaluations';
	import Modal from '$lib/components/ui/Modal.svelte';
	import type { GoalEvaluationHistoryEntry } from '$lib/types/api';
	import {
		CalendarClock,
		CheckCircle2,
		CircleDot,
		TrendingDown,
		TrendingUp,
		Minus,
		AlertCircle,
		FileText,
		User,
		Loader2
	} from 'lucide-svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { formatDateOnly } from '$lib/utils/date';

	let {
		open = $bindable(false),
		clientId,
		goalId = null,
		goalTitle = m.loading_goal()
	} = $props<{
		open: boolean;
		clientId: string;
		goalId?: string | null;
		goalTitle?: string;
	}>();

	const DEFAULT_PAGE_SIZE = 20;
	let historyItems = $state<GoalEvaluationHistoryEntry[]>([]);
	let totalCount = $state(0);
	let nextPage = $state<number | null>(null);
	let loading = $state(false);
	let loadError = $state<string | null>(null);

	let timelineScroller = $state<HTMLDivElement | null>(null);
	let timelineSentinel = $state<HTMLDivElement | null>(null);
	let lastLoadKey = '';
	let observer: IntersectionObserver | null = null;

	const progressConfig: Record<
		string,
		{ label: string; bg: string; text: string; border: string; icon: typeof Minus }
	> = {
		no_progress: {
			label: m.progress_no_progress(),
			bg: 'bg-neutral/10',
			text: 'text-text',
			border: 'border-neutral/20',
			icon: Minus
		},
		regression: {
			label: m.progress_regression(),
			bg: 'bg-error/10',
			text: 'text-error-strong',
			border: 'border-error/25',
			icon: TrendingDown
		},
		limited_progress: {
			label: m.progress_limited(),
			bg: 'bg-warning/10',
			text: 'text-warning-strong',
			border: 'border-warning/25',
			icon: CircleDot
		},
		good_progress: {
			label: m.progress_good(),
			bg: 'bg-success/10',
			text: 'text-success-strong',
			border: 'border-success/25',
			icon: TrendingUp
		},
		achieved: {
			label: m.progress_achieved(),
			bg: 'bg-brand/10',
			text: 'text-brand-strong',
			border: 'border-brand/20',
			icon: CheckCircle2
		},
		blocked: {
			label: m.progress_blocked(),
			bg: 'bg-error/10',
			text: 'text-error-strong',
			border: 'border-error/25',
			icon: AlertCircle
		}
	};

	const resolveLocale = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');

	const formatDate = (value: string | null) =>
		formatDateOnly(value, resolveLocale(), m.not_available_short());

	const isInitialLoading = $derived(loading && historyItems.length === 0);
	const canLoadMore = $derived(nextPage !== null && !loading);

	const parseNextPage = (nextUrl: string | null): number | null => {
		if (!nextUrl) return null;
		try {
			return Number(new URL(nextUrl, window.location.origin).searchParams.get('page')) || null;
		} catch {
			return null;
		}
	};

	const loadPage = async (page: number) => {
		if (!goalId || loading) return;

		loading = true;
		loadError = null;

		try {
			const response = await listGoalEvaluationHistory(clientId, goalId, {
				page,
				pageSize: DEFAULT_PAGE_SIZE
			});
			const results = response.data.results ?? [];

			historyItems = page === 1 ? results : [...historyItems, ...results];
			totalCount = response.data.count;
			nextPage = parseNextPage(response.data.next);
		} catch (error) {
			loadError = error instanceof Error ? error.message : m.failed_load_goal_progress_history();
		} finally {
			loading = false;
		}
	};

	const loadNextPage = async () => {
		if (!canLoadMore || nextPage === null) return;
		await loadPage(nextPage);
	};

	const bindTimelineScroller = (node: HTMLDivElement) => {
		timelineScroller = node;
		return {
			destroy() {
				if (timelineScroller === node) timelineScroller = null;
			}
		};
	};

	const bindTimelineSentinel = (node: HTMLDivElement) => {
		timelineSentinel = node;
		return {
			destroy() {
				if (timelineSentinel === node) timelineSentinel = null;
			}
		};
	};

	$effect(() => {
		const nextKey = open && goalId ? String(goalId) : '';
		if (!nextKey || nextKey === lastLoadKey) return;

		historyItems = [];
		totalCount = 0;
		nextPage = 1;
		loadError = null;
		lastLoadKey = nextKey;
		void loadPage(1);
	});

	$effect(() => {
		if (!open || !timelineScroller || !timelineSentinel) return;

		observer?.disconnect();
		observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						void loadNextPage();
					}
				}
			},
			{
				root: timelineScroller,
				rootMargin: '160px 0px'
			}
		);

		observer.observe(timelineSentinel);
		return () => observer?.disconnect();
	});
</script>

<Modal
	bind:open
	size="lg"
	title={m.goal_progress_history_title()}
	description={m.goal_progress_history_description()}
>
	<div class="space-y-4">
		<div class="border-b border-border pb-3">
			<h3 class="text-xs text-text-muted">{m.goal()}</h3>
			<p class="mt-0.5 text-base font-semibold text-text">{goalTitle}</p>
		</div>

		<div use:bindTimelineScroller class="max-h-[62vh] overflow-y-auto pr-1">
			<div class="relative pl-4 sm:pl-6">
				<div class="absolute top-4 bottom-4 left-4 w-px bg-border sm:left-6"></div>

				<div class="space-y-5">
					{#if isInitialLoading}
						{#each [0, 1, 2] as index (`goal-history-skeleton-${index}`)}
							<div class="relative flex items-start gap-4 sm:gap-6">
								<div class="relative z-10 mt-1.5 -ml-[11px] sm:-ml-[15px]">
									<div
										class="h-10 w-10 animate-pulse rounded-full border border-border bg-bg"
									></div>
								</div>
								<div
									class="h-24 flex-1 animate-pulse rounded-control border border-border bg-bg/60"
								></div>
							</div>
						{/each}
					{:else if historyItems.length === 0}
						<div
							class="rounded-control border border-dashed border-border px-4 py-6 text-center text-sm text-text-muted"
						>
							{m.no_completed_goal_evaluations()}
						</div>
					{:else}
						{#each historyItems as record (record.evaluation_id)}
							{@const config = progressConfig[record.progress] || progressConfig.no_progress}
							{@const Icon = config.icon}

							<div class="relative flex items-start gap-4 sm:gap-6">
								<div
									class="relative z-10 mt-1.5 -ml-[11px] flex shrink-0 items-center justify-center sm:-ml-[15px]"
								>
									<div class="rounded-full bg-surface p-1">
										<div
											class="flex h-8 w-8 items-center justify-center rounded-full border-2 {config.bg} {config.border} {config.text}"
										>
											<Icon class="h-4 w-4" />
										</div>
									</div>
								</div>

								<div class="min-w-0 flex-1 rounded-control border border-border px-4 py-3">
									<div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
										<div class="space-y-1">
											<div class="flex items-center gap-2">
												<span
													class="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium {config.bg} {config.text} {config.border}"
												>
													{config.label}
												</span>
												<span class="text-sm font-medium text-text-muted">
													{formatDate(record.evaluation_date)}
												</span>
											</div>
											<div class="flex items-center gap-2 text-xs text-text-subtle">
												<CalendarClock class="h-3.5 w-3.5" />
												<span>
													{m.period_range({
														start: formatDate(record.period_start),
														end: formatDate(record.period_end)
													})}
												</span>
											</div>
										</div>

										<div class="flex items-center gap-1.5 text-xs font-medium text-text-muted">
											<User class="h-3.5 w-3.5" />
											<span>{record.creator_name || m.not_available_short()}</span>
										</div>
									</div>

									{#if record.notes}
										<div class="mt-3 border-t border-border pt-3">
											<div class="flex gap-2">
												<FileText class="mt-0.5 h-4 w-4 shrink-0 text-text-subtle" />
												<p class="text-sm leading-relaxed text-text">
													{record.notes}
												</p>
											</div>
										</div>
									{/if}
								</div>
							</div>
						{/each}
					{/if}
				</div>

				<div use:bindTimelineSentinel class="h-6"></div>

				{#if loading && historyItems.length > 0}
					<div class="mt-2 flex items-center justify-center gap-2 text-xs text-text-muted">
						<Loader2 class="h-3.5 w-3.5 animate-spin" />
						{m.loading_more_entries()}
					</div>
				{:else if !canLoadMore && historyItems.length > 0}
					<div class="mt-2 text-center text-xs text-text-subtle">
						{m.showing_of_entries({ shown: historyItems.length, total: totalCount })}
					</div>
				{/if}
			</div>
		</div>

		{#if loadError}
			<div
				class="rounded-control border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning-strong"
				role="alert"
			>
				{loadError}
			</div>
		{/if}
	</div>
</Modal>
