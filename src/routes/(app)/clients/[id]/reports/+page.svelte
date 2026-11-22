<!--
	Progress reports tab: a journal. Reports grouped by day, newest first, each with the
	first lines of its text. The type filter and paging run on the server, so they cover all
	reports, not just the current page.
-->
<script lang="ts">
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Pencil, Trash2 } from 'lucide-svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import {
		deleteClientProgressReport,
		getClientProgressReport,
		updateClientProgressReport
	} from '$lib/api/clients';
	import ViewProgressReportModal from '$lib/components/forms/ViewProgressReportModal.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import { getToastState } from '$lib/state/toast.svelte';
	import type {
		EmotionalState,
		GetProgressReportResponse,
		ListProgressReportsResponse,
		ProgressReportType,
		UpdateProgressReportRequest
	} from '$lib/types/api/clients';
	import type { ClientReportsLoadResult } from './+page';

	let { data } = $props<{
		data: {
			initial: { page: number; pageSize: number; type?: ProgressReportType };
			reportsData: Promise<ClientReportsLoadResult>;
			clientId: string;
			clientName?: string;
		};
	}>();

	const toast = getToastState();
	const clientId = $derived(data.clientId);
	const activeType = $derived(data.initial.type);

	const breadcrumbs = getBreadcrumbsState();
	$effect(() => {
		breadcrumbs.items = [
			{ label: m.breadcrumb_home(), href: '/dashboard' },
			{ label: m.clients(), href: '/clients' },
			{ label: data.clientName ?? m.breadcrumb_client_detail(), href: `/clients/${data.clientId}` },
			{ label: m.progress_reports() }
		];
		return () => {
			breadcrumbs.items = [];
		};
	});

	const typeLabels: Record<ProgressReportType, () => string> = {
		morning_report: m.morning_report,
		evening_report: m.evening_report,
		night_report: m.night_report,
		shift_report: m.shift_report,
		one_to_one_report: m.one_to_one_report,
		process_report: m.process_report,
		contact_journal: m.contact_journal,
		other: m.other
	};
	const reportTypes = Object.keys(typeLabels) as ProgressReportType[];

	const moodLabels: Record<EmotionalState, () => string> = {
		normal: m.normal,
		excited: m.excited,
		happy: m.happy,
		sad: m.sad,
		angry: m.angry,
		anxious: m.anxious,
		depressed: m.depressed
	};
	const moodTones: Record<EmotionalState, BadgeTone> = {
		normal: 'neutral',
		excited: 'brand',
		happy: 'success',
		sad: 'info',
		angry: 'error',
		anxious: 'warning',
		depressed: 'info'
	};

	const browserLocale = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');
	const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

	const dayLabel = (date: Date) => {
		const today = new Date();
		if (dayKey(date) === dayKey(today)) return m.today();
		const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
		if (dayKey(date) === dayKey(yesterday)) return m.yesterday();
		return new Intl.DateTimeFormat(browserLocale(), {
			weekday: 'short',
			day: 'numeric',
			month: 'short',
			year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric'
		}).format(date);
	};

	const formatTime = (date: Date) =>
		new Intl.DateTimeFormat(browserLocale(), { hour: '2-digit', minute: '2-digit' }).format(date);

	const formatFullDate = (value: string) =>
		new Intl.DateTimeFormat(browserLocale(), {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		}).format(new Date(value));

	// The API returns reports newest first; keep that order inside and across days.
	const groupByDay = (reports: ListProgressReportsResponse[]) => {
		const groups: Array<{ key: string; label: string; reports: ListProgressReportsResponse[] }> =
			[];
		for (const report of reports) {
			const date = new Date(report.date);
			const key = dayKey(date);
			const last = groups.at(-1);
			if (last?.key === key) last.reports.push(report);
			else groups.push({ key, label: dayLabel(date), reports: [report] });
		}
		return groups;
	};

	const authorName = (report: ListProgressReportsResponse) =>
		`${report.employee_first_name} ${report.employee_last_name}`.trim() || m.system_no_employee();

	const navigate = (next: { page?: number; type?: ProgressReportType | null }) => {
		const searchParams = new SvelteURLSearchParams();
		const type = next.type === undefined ? activeType : next.type;
		if (type) searchParams.set('type', type);
		const nextPage = next.page ?? 1;
		if (nextPage > 1) searchParams.set('page', String(nextPage));
		const query = searchParams.toString();
		const href = resolve('/(app)/clients/[id]/reports', { id: clientId });
		// The query string is added to the resolved route so filters stay in the URL.
		/* eslint-disable svelte/no-navigation-without-resolve */
		void goto(query ? `${href}?${query}` : href, {
			replaceState: true,
			keepFocus: true,
			noScroll: true
		});
		/* eslint-enable svelte/no-navigation-without-resolve */
	};

	// Reading and editing a report happen in the existing report dialog.
	let isViewModalOpen = $state(false);
	let selectedReportId = $state<string | null>(null);
	let startInEditMode = $state(false);
	let viewReport = $state<GetProgressReportResponse | null>(null);
	let viewReportLoading = $state(false);
	let reportActionLoading = $state(false);
	let viewReportError = $state<string | null>(null);
	let viewReportAbortController: AbortController | null = null;
	let viewReportRequestId = 0;

	$effect(() => {
		return () => viewReportAbortController?.abort();
	});

	const openReport = async (reportId: string, editMode = false) => {
		selectedReportId = reportId;
		startInEditMode = editMode;
		isViewModalOpen = true;
		viewReport = null;
		viewReportError = null;
		viewReportLoading = true;

		viewReportAbortController?.abort();
		viewReportAbortController = new AbortController();
		const requestId = ++viewReportRequestId;

		try {
			const response = await getClientProgressReport(
				clientId,
				reportId,
				viewReportAbortController.signal
			);
			if (requestId === viewReportRequestId) viewReport = response.data;
		} catch (error) {
			if (error instanceof DOMException && error.name === 'AbortError') return;
			if (requestId === viewReportRequestId) {
				viewReportError = error instanceof Error ? error.message : m.failed_load_report();
			}
		} finally {
			if (requestId === viewReportRequestId) viewReportLoading = false;
		}
	};

	const refreshReports = () =>
		Promise.all([
			invalidate(`app:client:${clientId}:reports`),
			invalidate(`app:client:${clientId}:detail`)
		]).catch((error) => console.error('Failed to refresh progress reports:', error));

	const updateReport = async (payload: UpdateProgressReportRequest) => {
		if (!selectedReportId) throw new Error('No report selected.');
		reportActionLoading = true;
		try {
			const response = await updateClientProgressReport(clientId, selectedReportId, payload);
			toast.success(m.progress_report_updated_success());
			viewReport = response.data;
			await refreshReports();
		} catch (error) {
			const message = error instanceof Error ? error.message : m.failed_update_report();
			viewReportError = message;
			throw new Error(message);
		} finally {
			reportActionLoading = false;
		}
	};

	const deleteReport = async (reportId: string) => {
		reportActionLoading = true;
		try {
			await deleteClientProgressReport(clientId, reportId);
			toast.success(m.progress_report_deleted_success());
			if (selectedReportId === reportId) {
				isViewModalOpen = false;
				selectedReportId = null;
				viewReport = null;
			}
			await refreshReports();
		} finally {
			reportActionLoading = false;
		}
	};

	// Deleting from the list asks first, in the app's own dialog.
	let reportToDelete = $state<ListProgressReportsResponse | null>(null);
	let isDeleteDialogOpen = $state(false);

	const askDelete = (report: ListProgressReportsResponse) => {
		reportToDelete = report;
		isDeleteDialogOpen = true;
	};

	const confirmDelete = async () => {
		if (!reportToDelete) return;
		try {
			await deleteReport(reportToDelete.id);
			isDeleteDialogOpen = false;
			reportToDelete = null;
		} catch (error) {
			toast.error(error instanceof Error ? error.message : m.failed_delete_report());
		}
	};
</script>

<svelte:head>
	<title>{m.progress_reports()} | MaiCare</title>
</svelte:head>

{#snippet iconButton(label: string, Icon: typeof Pencil, onclick: () => void, danger = false)}
	<button
		type="button"
		{onclick}
		class="flex h-7 w-7 shrink-0 items-center justify-center rounded-control transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none {danger
			? 'text-error-strong/70 hover:text-error-strong'
			: 'text-text-subtle hover:text-text'}"
		aria-label={label}
		title={label}
	>
		<Icon class="h-3.5 w-3.5" aria-hidden="true" />
	</button>
{/snippet}

<section class="space-y-6 pb-12">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="min-w-0">
			<h2 class="text-base font-semibold text-text">{m.progress_reports()}</h2>
			<p class="text-sm text-text-muted">{m.progress_reports_description()}</p>
		</div>
	</div>

	<div class="flex flex-wrap gap-1.5" role="group" aria-label={m.report_types_filter()}>
		{#each [null, ...reportTypes] as type (type ?? 'all')}
			{@const isActive = (activeType ?? null) === type}
			<button
				type="button"
				aria-pressed={isActive}
				onclick={() => navigate({ type })}
				class="rounded-full px-3 py-1 text-xs font-medium ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none {isActive
					? 'bg-brand/10 text-brand ring-brand/30'
					: 'bg-surface text-text-muted ring-border hover:text-text'}"
			>
				{type ? typeLabels[type]() : m.all_report_types()}
			</button>
		{/each}
	</div>

	{#await data.reportsData}
		<div class="h-96 animate-pulse rounded-card border border-border bg-surface"></div>
	{:then reportsData}
		{@const groups = groupByDay(reportsData.reports)}
		{@const pagination = reportsData.pagination}
		{@const pageCount = Math.max(1, Math.ceil(pagination.count / pagination.pageSize))}
		{@const from = pagination.count === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1}
		{@const to = Math.min(pagination.count, pagination.page * pagination.pageSize)}

		{#if reportsData.loadError}
			<InlineErrorBanner
				message={reportsData.loadError}
				onRetry={() => invalidate(`app:client:${clientId}:reports`)}
			/>
		{/if}

		<Card padding="none">
			{#if groups.length === 0}
				<div class="px-5 py-10 text-center">
					<p class="text-sm font-medium text-text">
						{activeType ? m.no_reports_of_type() : m.no_reports_found()}
					</p>
				</div>
			{:else}
				{#each groups as group (group.key)}
					<h3
						class="border-b border-border/60 bg-bg/50 px-5 py-1.5 text-xs font-medium text-text-muted"
					>
						{group.label}
					</h3>
					<ul class="divide-y divide-border/60 border-b border-border/60 last:border-b-0">
						{#each group.reports as report (report.id)}
							{@const date = new Date(report.date)}
							<li class="flex gap-3 px-5 py-3.5 transition-colors hover:bg-bg/40 sm:gap-4">
								<span class="w-11 shrink-0 pt-0.5 text-sm text-text-muted tabular-nums">
									{formatTime(date)}
								</span>
								<div class="min-w-0 flex-1">
									<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
										<button
											type="button"
											onclick={() => openReport(report.id)}
											class="text-left text-sm font-semibold text-text hover:text-brand hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
										>
											{report.title || m.untitled_report()}
										</button>
										<Badge tone={moodTones[report.emotional_state] ?? 'neutral'} dot>
											{(moodLabels[report.emotional_state] ?? m.normal)()}
										</Badge>
									</div>
									{#if report.report_text}
										<p class="mt-1 line-clamp-2 text-sm break-words text-text-muted">
											{report.report_text}
										</p>
									{/if}
									<p class="mt-1 text-xs text-text-subtle">
										{(typeLabels[report.type] ?? m.other)()} · {authorName(report)}
									</p>
								</div>
								<div class="flex shrink-0 items-start">
									{@render iconButton(m.edit_report(), Pencil, () => openReport(report.id, true))}
									{@render iconButton(m.delete_report(), Trash2, () => askDelete(report), true)}
								</div>
							</li>
						{/each}
					</ul>
				{/each}
			{/if}
			{#if pagination.count > 0}
				<div
					class="flex items-center justify-between border-t border-border/60 px-5 py-2 text-xs text-text-muted"
				>
					<span class="tabular-nums">
						{m.items_range_of({ from, to, count: pagination.count })}
					</span>
					{#if pageCount > 1}
						<div class="flex gap-2">
							<Button
								variant="ghost"
								size="sm"
								disabled={pagination.page <= 1}
								onclick={() => navigate({ page: pagination.page - 1 })}>{m.previous()}</Button
							>
							<Button
								variant="ghost"
								size="sm"
								disabled={pagination.page >= pageCount}
								onclick={() => navigate({ page: pagination.page + 1 })}>{m.next()}</Button
							>
						</div>
					{/if}
				</div>
			{/if}
		</Card>
	{/await}
</section>

<Modal
	bind:open={isDeleteDialogOpen}
	title={m.delete_progress_report_title()}
	description={reportToDelete
		? m.delete_progress_report_description({
				title: reportToDelete.title || m.untitled_report(),
				date: formatFullDate(reportToDelete.date)
			})
		: undefined}
	size="sm"
>
	{#snippet footer()}
		<div class="flex justify-end gap-2">
			<Button variant="ghost" onclick={() => (isDeleteDialogOpen = false)}>{m.cancel()}</Button>
			<Button variant="destructive" isLoading={reportActionLoading} onclick={confirmDelete}>
				{m.delete()}
			</Button>
		</div>
	{/snippet}
</Modal>

<ViewProgressReportModal
	bind:open={isViewModalOpen}
	report={viewReport}
	loading={viewReportLoading}
	actionLoading={reportActionLoading}
	loadError={viewReportError}
	{startInEditMode}
	onUpdate={updateReport}
	onDelete={async () => {
		if (!selectedReportId) return;
		await deleteReport(selectedReportId);
	}}
/>
