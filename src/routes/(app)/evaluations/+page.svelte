<script lang="ts">
	import { ClipboardList, Target } from 'lucide-svelte';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import DataTable, { type DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Tabs, { type TabItem } from '$lib/components/ui/Tabs.svelte';
	import PermissionGuard from '$lib/components/ui/PermissionGuard.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import CreateEvaluationForm from '$lib/components/forms/CreateEvaluationForm.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { getAuthState } from '$lib/state/auth.svelte';
	import type { PageData } from './$types';
	import type { UpcomingEvaluation, DraftEvaluation, SubmittedEvaluation } from './+page';
	import { m } from '$lib/paraglide/messages';
	import { getLocale, localizeHref } from '$lib/paraglide/runtime';
	import { formatDateOnly } from '$lib/utils/date';
	import { evaluationPageHref, type EvaluationPageKey } from './pagination';
	import { evaluationDependenciesAfterSave } from './refresh';

	let { data } = $props<{ data: PageData }>();
	const auth = getAuthState();
	const canMutateEvaluations = $derived(auth.hasPermission(PERMISSIONS.CLIENT.EVALUATION_CREATE));

	const upcomingPromise = $derived(data.upcoming);
	const draftsPromise = $derived(data.drafts);
	const submittedPromise = $derived(data.submitted);
	const statsPromise = $derived(data.stats);

	let showEvaluationForm = $state(false);
	let activeClientId = $state<string | null>(null);
	let activeEvaluationId = $state<string | null>(null);
	let activeClientName = $state<string | null>(null);

	const openCreateEvaluationForm = (clientId: string, clientFullName: string) => {
		if (!canMutateEvaluations) return;
		activeClientId = clientId;
		activeEvaluationId = null;
		activeClientName = clientFullName;
		showEvaluationForm = true;
	};

	const openExistingEvaluationForm = (evaluationId: string, clientFullName: string) => {
		activeClientId = null;
		activeEvaluationId = evaluationId;
		activeClientName = clientFullName;
		showEvaluationForm = true;
	};

	const handleEvaluationSaved = async (evaluation: {
		status: 'draft' | 'completed' | 'archived';
	}) => {
		await Promise.all(evaluationDependenciesAfterSave(evaluation.status).map(invalidate));
	};

	// Paging replaces the history entry; switching tabs adds one, so Back returns to the previous tab.
	const navigateTo = (nextUrl: URL, replaceState = true) => {
		const pathname = localizeHref(resolve('/(app)/evaluations'));
		// The pathname is already produced by resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(`${pathname}${nextUrl.search}${nextUrl.hash}`, {
			replaceState,
			keepFocus: true,
			noScroll: true
		});
	};

	const changeListingPage = (key: EvaluationPageKey, nextPage: number) => {
		navigateTo(new URL(evaluationPageHref(page.url, key, nextPage), page.url));
	};

	// The active tab lives in the URL (?tab=), so back/forward and shared links keep it.
	// Without one, open "To do" when something is due, otherwise "Drafts".
	type EvaluationTab = 'todo' | 'drafts' | 'submitted';
	const isTab = (value: string | null): value is EvaluationTab =>
		value === 'todo' || value === 'drafts' || value === 'submitted';
	const tabParam = $derived(page.url.searchParams.get('tab'));

	let upcomingTotal = $state<number | null>(null);
	let draftsTotal = $state<number | null>(null);
	let submittedTotal = $state<number | null>(null);
	let criticalCount = $state(0);

	$effect(() => {
		let current = true;
		upcomingPromise.then((r: { totalCount: number }) => current && (upcomingTotal = r.totalCount));
		draftsPromise.then((r: { totalCount: number }) => current && (draftsTotal = r.totalCount));
		submittedPromise.then(
			(r: { totalCount: number }) => current && (submittedTotal = r.totalCount)
		);
		statsPromise.then(
			(r: { attentionRequired: number }) => current && (criticalCount = r.attentionRequired)
		);
		return () => {
			current = false;
		};
	});

	const activeTab = $derived<EvaluationTab>(
		isTab(tabParam) ? tabParam : upcomingTotal === 0 ? 'drafts' : 'todo'
	);

	const tabItems = $derived<TabItem[]>([
		{
			value: 'todo',
			label: m.evaluations_tab_todo(),
			count: upcomingTotal ?? undefined,
			tag:
				criticalCount > 0
					? { label: m.critical_count({ count: criticalCount }), tone: 'error' }
					: undefined
		},
		{ value: 'drafts', label: m.evaluations_tab_drafts(), count: draftsTotal ?? undefined },
		{
			value: 'submitted',
			label: m.evaluations_tab_submitted(),
			count: submittedTotal ?? undefined
		}
	]);

	const selectTab = (value: string) => {
		if (!isTab(value) || value === activeTab) return;
		const nextUrl = new URL(page.url);
		nextUrl.searchParams.set('tab', value);
		navigateTo(nextUrl, false);
	};

	const retryUpcoming = () => invalidate('app:evaluations:upcoming');
	const retryDrafts = () => invalidate('app:evaluations:drafts');
	const retrySubmitted = () => invalidate('app:evaluations:submitted');
	const retryStats = () => invalidate('app:evaluations:stats');

	const upcomingColumns: DataTableColumn[] = [
		{ key: 'client', label: m.client(), headerClass: 'pl-[52px]' },
		{ key: 'dueDate', label: m.due_date() },
		{ key: 'status', label: m.status() },
		{ key: 'goals', label: m.goals_filled(), numeric: true },
		{ key: 'actions', label: '', align: 'right', width: '110px' }
	];

	const draftColumns: DataTableColumn[] = [
		{ key: 'client', label: m.client(), headerClass: 'pl-[52px]' },
		{ key: 'dueDate', label: m.due_date() },
		{ key: 'goals', label: m.goals_filled(), numeric: true },
		{ key: 'updatedAt', label: m.last_update() },
		{ key: 'actions', label: '', align: 'right', width: '110px' }
	];

	const submittedColumns: DataTableColumn[] = [
		{ key: 'client', label: m.client(), headerClass: 'pl-[52px]' },
		{ key: 'evaluationDate', label: m.evaluation_date() },
		{ key: 'goals', label: m.goals_filled(), numeric: true },
		{ key: 'submittedAt', label: m.submitted_on() },
		{ key: 'actions', label: '', align: 'right', width: '110px' }
	];

	const formatDate = (dateStr: string) =>
		formatDateOnly(dateStr, getLocale() === 'nl' ? 'nl-NL' : 'en-GB');

	const formatDateTime = (dateStr: string) => {
		if (!dateStr) return '—';
		const date = new Date(dateStr);
		if (Number.isNaN(date.getTime())) return m.not_available_short();
		return date.toLocaleString(getLocale() === 'nl' ? 'nl-NL' : 'en-GB', {
			day: 'numeric',
			month: 'short',
			hour: '2-digit',
			minute: '2-digit'
		});
	};

	const initials = (first: string, last: string) =>
		`${first?.charAt(0) ?? ''}${last?.charAt(0) ?? ''}`.toUpperCase();

	const fullName = (row: { clientFirstName: string; clientLastName: string }) =>
		`${row.clientFirstName} ${row.clientLastName}`;
</script>

<svelte:head>
	<title>{m.evaluations()} | MaiCare</title>
</svelte:head>

{#snippet clientCell(row: {
	clientFirstName: string;
	clientLastName: string;
	priority?: 'critical' | 'normal';
})}
	<div class="flex items-center gap-2.5">
		<span
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-brand"
			aria-hidden="true"
		>
			{initials(row.clientFirstName, row.clientLastName)}
		</span>
		<span class="font-medium whitespace-nowrap text-text">{fullName(row)}</span>
		{#if row.priority === 'critical'}
			<Badge tone="error">{m.critical()}</Badge>
		{/if}
	</div>
{/snippet}

{#snippet dueDateCell(row: { dueDate: string; daysLeft: number })}
	<span class="whitespace-nowrap tabular-nums">
		<span class="text-text">{formatDate(row.dueDate)}</span>
		{#if row.daysLeft < 0}
			<span class="font-medium text-error-strong">
				· {m.days_overdue({ days: -row.daysLeft })}
			</span>
		{:else}
			<span class={row.daysLeft <= 3 ? 'font-medium text-error-strong' : 'text-text-muted'}>
				· {m.days_left({ days: row.daysLeft })}
			</span>
		{/if}
	</span>
{/snippet}

{#snippet goalsCell(row: { filledGoalsCount: number; totalGoalsCount: number })}
	<span class="inline-flex items-center gap-1 text-text-muted tabular-nums">
		<Target class="h-3.5 w-3.5" aria-hidden="true" />
		{row.filledGoalsCount}/{row.totalGoalsCount}
	</span>
{/snippet}

{#snippet upcomingStatus(row: UpcomingEvaluation)}
	{#if row.hasDraft}
		<Badge tone="info" dot>{m.draft_in_progress()}</Badge>
	{:else}
		<Badge tone="neutral" dot>{m.not_started()}</Badge>
	{/if}
{/snippet}

{#snippet upcomingActions(row: UpcomingEvaluation)}
	<PermissionGuard permission={PERMISSIONS.CLIENT.EVALUATION_CREATE}>
		<div class="flex justify-end">
			<Button
				variant="secondary"
				size="sm"
				data-table-stop-row-click
				onclick={() => openCreateEvaluationForm(row.clientId, fullName(row))}
			>
				{row.hasDraft ? m.continue() : m.start()}
			</Button>
		</div>
	</PermissionGuard>
{/snippet}

{#snippet draftUpdatedAt(row: DraftEvaluation)}
	<span class="whitespace-nowrap text-text tabular-nums">{formatDateTime(row.updatedAt)}</span>
{/snippet}

{#snippet draftActions(row: DraftEvaluation)}
	<div class="flex justify-end">
		<Button
			variant="secondary"
			size="sm"
			data-table-stop-row-click
			onclick={() => openExistingEvaluationForm(row.evaluationId, fullName(row))}
		>
			{canMutateEvaluations ? m.continue() : m.view()}
		</Button>
	</div>
{/snippet}

{#snippet evaluationDateCell(row: SubmittedEvaluation)}
	<span class="whitespace-nowrap text-text tabular-nums">{formatDate(row.evaluationDate)}</span>
{/snippet}

{#snippet submittedAtCell(row: SubmittedEvaluation)}
	<span class="whitespace-nowrap text-text tabular-nums">{formatDateTime(row.submittedAt)}</span>
{/snippet}

{#snippet submittedActions(row: SubmittedEvaluation)}
	<div class="flex justify-end">
		<Button
			variant="ghost"
			size="sm"
			data-table-stop-row-click
			onclick={() => openExistingEvaluationForm(row.evaluationId, fullName(row))}
		>
			{m.view()}
		</Button>
	</div>
{/snippet}

{#snippet upcomingClient(row: UpcomingEvaluation)}{@render clientCell(row)}{/snippet}
{#snippet upcomingDue(row: UpcomingEvaluation)}{@render dueDateCell(row)}{/snippet}
{#snippet upcomingGoals(row: UpcomingEvaluation)}{@render goalsCell(row)}{/snippet}
{#snippet draftClient(row: DraftEvaluation)}{@render clientCell(row)}{/snippet}
{#snippet draftDue(row: DraftEvaluation)}{@render dueDateCell(row)}{/snippet}
{#snippet draftGoals(row: DraftEvaluation)}{@render goalsCell(row)}{/snippet}
{#snippet submittedClient(row: SubmittedEvaluation)}{@render clientCell(row)}{/snippet}
{#snippet submittedGoals(row: SubmittedEvaluation)}{@render goalsCell(row)}{/snippet}

<section class="space-y-5">
	<PageHeader
		title={m.evaluations()}
		description={m.evaluations_description()}
		icon={ClipboardList}
	/>

	{#await statsPromise then stats}
		{#if stats.loadError}
			<InlineErrorBanner message={stats.loadError} onRetry={retryStats} />
		{/if}
	{/await}

	<div class="rounded-card border border-border bg-surface shadow-sm">
		<Tabs
			items={tabItems}
			value={activeTab}
			onValueChange={selectTab}
			label={m.evaluations()}
			listClass="px-3 sm:px-4"
		>
			<div class="pt-2">
				{#if activeTab === 'todo'}
					{#await upcomingPromise}
						<DataTable
							surface="plain"
							columns={upcomingColumns}
							rows={[]}
							pagination={false}
							loading
							rowKey="clientId"
							caption={m.evaluations_tab_todo()}
						/>
					{:then upcoming}
						<DataTable
							surface="plain"
							columns={upcomingColumns}
							rows={upcoming.rows}
							pagination={upcoming.totalCount > 0
								? {
										mode: 'server',
										page: upcoming.page,
										pageSize: upcoming.pageSize,
										totalCount: upcoming.totalCount,
										onPageChange: (nextPage) => changeListingPage('upcoming_page', nextPage)
									}
								: false}
							error={upcoming.loadError ?? undefined}
							onRetry={retryUpcoming}
							rowKey="clientId"
							caption={m.evaluations_tab_todo()}
							empty={{ title: m.nothing_due_title(), description: m.nothing_due_description() }}
							cells={{
								client: upcomingClient,
								dueDate: upcomingDue,
								status: upcomingStatus,
								goals: upcomingGoals,
								actions: upcomingActions
							}}
						/>
					{/await}
				{:else if activeTab === 'drafts'}
					{#await draftsPromise}
						<DataTable
							surface="plain"
							columns={draftColumns}
							rows={[]}
							pagination={false}
							loading
							rowKey="evaluationId"
							caption={m.evaluations_tab_drafts()}
						/>
					{:then drafts}
						<DataTable
							surface="plain"
							columns={draftColumns}
							rows={drafts.rows}
							pagination={drafts.totalCount > 0
								? {
										mode: 'server',
										page: drafts.page,
										pageSize: drafts.pageSize,
										totalCount: drafts.totalCount,
										onPageChange: (nextPage) => changeListingPage('drafts_page', nextPage)
									}
								: false}
							error={drafts.loadError ?? undefined}
							onRetry={retryDrafts}
							rowKey="evaluationId"
							caption={m.evaluations_tab_drafts()}
							empty={{ title: m.no_drafts_found() }}
							cells={{
								client: draftClient,
								dueDate: draftDue,
								goals: draftGoals,
								updatedAt: draftUpdatedAt,
								actions: draftActions
							}}
						/>
					{/await}
				{:else}
					{#await submittedPromise}
						<DataTable
							surface="plain"
							columns={submittedColumns}
							rows={[]}
							pagination={false}
							loading
							rowKey="evaluationId"
							caption={m.evaluations_tab_submitted()}
						/>
					{:then submitted}
						<DataTable
							surface="plain"
							columns={submittedColumns}
							rows={submitted.rows}
							pagination={submitted.totalCount > 0
								? {
										mode: 'server',
										page: submitted.page,
										pageSize: submitted.pageSize,
										totalCount: submitted.totalCount,
										onPageChange: (nextPage) => changeListingPage('submitted_page', nextPage)
									}
								: false}
							error={submitted.loadError ?? undefined}
							onRetry={retrySubmitted}
							rowKey="evaluationId"
							caption={m.evaluations_tab_submitted()}
							empty={{ title: m.no_submitted_evaluations_found() }}
							cells={{
								client: submittedClient,
								evaluationDate: evaluationDateCell,
								goals: submittedGoals,
								submittedAt: submittedAtCell,
								actions: submittedActions
							}}
						/>
					{/await}
				{/if}
			</div>
		</Tabs>
	</div>

	<CreateEvaluationForm
		bind:open={showEvaluationForm}
		clientId={activeClientId}
		evaluationId={activeEvaluationId}
		clientName={activeClientName}
		canMutate={canMutateEvaluations}
		onSaved={handleEvaluationSaved}
	/>
</section>
