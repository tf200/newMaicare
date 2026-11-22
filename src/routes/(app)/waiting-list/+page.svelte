<script lang="ts">
	import {
		ClipboardList,
		Search,
		AlertTriangle,
		Eye,
		HeartHandshake,
		Users,
		Clock
	} from 'lucide-svelte';
	import { m } from '$lib/paraglide/messages';
	import DataTable, { type DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import SegmentedControl, { type FilterPill } from '$lib/components/ui/SegmentedControl.svelte';
	import PermissionGuard from '$lib/components/ui/PermissionGuard.svelte';
	import PutClientInCareForm from '$lib/components/forms/PutClientInCareForm.svelte';
	import type { PageProps } from './$types';
	import type { WaitingListRow } from './+page';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { localizeHref } from '$lib/paraglide/runtime';
	import { PERMISSIONS } from '$lib/config/permissions';

	let { data }: PageProps = $props();

	const waitingListDataPromise = $derived.by(() => data.waitingListData);
	const waitingListStatsPromise = $derived.by(() => data.waitingListStats);
	const initial = $derived.by(() => data.initial);
	const currentPage = $derived.by(() => initial.page);
	const pageSize = $derived.by(() => initial.pageSize);
	const sort = $derived.by(() => initial.sort);
	let isPutInCareModalOpen = $state(false);
	let selectedClientId = $state<string | null>(null);
	let shouldMoveToPreviousPageAfterCare = $state(false);

	const appliedSearch = $derived.by(() => (initial.filters.search ?? '').trim());
	const appliedAdmissionType = $derived.by(() => (initial.filters.admissionType ?? '').trim());
	const appliedPlacement = $derived.by(() => (initial.filters.placement ?? '').trim());

	const columns: DataTableColumn[] = [
		{ key: 'client', label: m.client(), headerClass: 'pl-14' },
		{ key: 'careType', label: m.care_type() },
		{ key: 'senderName', label: m.sender() },
		{
			key: 'daysInWaitingList',
			label: m.days_waiting(),
			align: 'center',
			width: '150px',
			sortable: true
		},
		{ key: 'admissionType', label: m.admission_type(), width: '130px' },
		{ key: 'actions', label: '', align: 'right', width: '110px' }
	];

	const formatClientName = (row: WaitingListRow) =>
		`${row.clientFirstName} ${row.clientLastName}`.trim();

	const buildQuery = (
		pageValue: number,
		searchValue: string,
		admissionTypeValue: string,
		placementValue: string,
		sortDir: 'asc' | 'desc'
	) => {
		const params = new SvelteURLSearchParams();
		params.set('page', String(pageValue));
		params.set('page_size', String(pageSize));
		params.set('sort_days', sortDir);

		if (searchValue) params.set('search', searchValue);
		if (admissionTypeValue) params.set('admission_type', admissionTypeValue);
		if (placementValue) params.set('placement', placementValue);

		return params.toString();
	};

	const updateQuery = (
		pageValue: number,
		searchValue: string,
		admissionTypeValue: string,
		placementValue: string,
		sortDir: 'asc' | 'desc'
	) => {
		const nextQuery = buildQuery(
			pageValue,
			searchValue,
			admissionTypeValue,
			placementValue,
			sortDir
		);
		if (page.url.searchParams.toString() === nextQuery) return;
		goto(resolve(localizeHref(resolve(`/(app)/waiting-list?${nextQuery}`)) as '/waiting-list/'), {
			replaceState: true,
			keepFocus: true,
			noScroll: true
		});
	};

	const applySearch = (searchValue: string) => {
		updateQuery(1, searchValue.trim(), appliedAdmissionType, appliedPlacement, sort.direction);
	};

	const applyFilter = (type: string) => {
		updateQuery(1, appliedSearch, type, appliedPlacement, sort.direction);
	};

	const handleSort = (column: string, direction: 'asc' | 'desc') => {
		if (column !== 'daysInWaitingList') return;
		updateQuery(currentPage, appliedSearch, appliedAdmissionType, appliedPlacement, direction);
	};

	const openPutInCareModal = (row: WaitingListRow) => {
		selectedClientId = row.id;
		shouldMoveToPreviousPageAfterCare = row.shouldMoveToPreviousPageAfterCare;
		isPutInCareModalOpen = true;
	};

	const refreshWaitingList = (shouldMoveToPreviousPage: boolean) => {
		if (shouldMoveToPreviousPage && currentPage > 1) {
			updateQuery(
				currentPage - 1,
				appliedSearch,
				appliedAdmissionType,
				appliedPlacement,
				sort.direction
			);
			return invalidate('app:waiting-list:stats');
		}

		return Promise.all([invalidate('app:waiting-list:list'), invalidate('app:waiting-list:stats')]);
	};

	const admissionTypeMeta: Record<
		WaitingListRow['admissionType'],
		{ label: string; className: string }
	> = {
		crisis: {
			label: m.crisis(),
			className: 'border border-error/30 bg-error/10 text-error'
		},
		regular: {
			label: m.regular(),
			className: 'border border-info/30 bg-info/10 text-info'
		},
		unknown: {
			label: m.unknown(),
			className: 'bg-border text-text-muted border border-border'
		}
	};

	const admissionFilterPills: FilterPill[] = [
		{ id: '', label: m.all() },
		{ id: 'regular', label: m.regular(), color: 'info' },
		{ id: 'crisis', label: m.crisis(), color: 'error' }
	];

	const careTypeMeta: Record<WaitingListRow['careType'], { label: string; className: string }> = {
		protected_living: {
			label: m.protected_living(),
			className: 'border border-success/30 bg-success/10 text-success'
		},
		training_center: {
			label: m.training_center(),
			className: 'border border-brand/30 bg-brand/10 text-brand'
		},
		supported_independent_living: {
			label: m.supported_independent_living(),
			className: 'border border-info/30 bg-info/10 text-info'
		},
		ambulatory_support: {
			label: m.ambulatory_support(),
			className: 'border border-warning/30 bg-warning/10 text-warning'
		},
		other: {
			label: m.other(),
			className: 'border border-border bg-border/40 text-text-muted'
		},
		unknown: {
			label: m.unknown(),
			className: 'bg-border text-text-muted border border-border'
		}
	};

	const waitingDaysClass = (days: number | null) => {
		if (days == null) return 'text-text-muted';
		if (days > 14) return 'text-error';
		if (days >= 7) return 'text-warning';
		return 'text-success';
	};
</script>

<svelte:head>
	<title>{m.waiting_for_selection()} | {m.app_name()}</title>
</svelte:head>

{#snippet tableFilters()}
	<div class="flex flex-col gap-4 sm:flex-row sm:items-center">
		<div class="relative w-full sm:w-auto">
			<label class="sr-only" for="waiting-list-search">{m.search_waiting_list()}</label>
			<Search
				aria-hidden="true"
				class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
			/>
			<input
				id="waiting-list-search"
				type="text"
				placeholder={m.search_waiting_list_placeholder()}
				value={appliedSearch}
				class="h-9 w-full rounded-xl border border-border bg-surface pr-3 pl-9 text-sm font-medium text-text placeholder:text-text-subtle focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none sm:w-64"
				onkeydown={(event) => {
					if (event.key === 'Enter') {
						event.preventDefault();
						event.currentTarget.blur();
					}
				}}
				onblur={(event) => applySearch((event.currentTarget as HTMLInputElement).value)}
			/>
		</div>

		<SegmentedControl
			pills={admissionFilterPills}
			activeId={appliedAdmissionType}
			onSelect={applyFilter}
		/>
	</div>
{/snippet}

{#snippet clientCell(row: WaitingListRow)}
	<div class="flex items-center gap-3">
		<div
			class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand ring-1 ring-brand/20"
		>
			<ClipboardList aria-hidden="true" class="h-5 w-5" />
		</div>
		<div>
			<p class="text-sm font-semibold text-text">{formatClientName(row)}</p>
			<p class="text-xs text-text-muted">
				{m.bsn()}
				{row.clientBsnNumber ?? m.not_available_short()}
			</p>
		</div>
	</div>
{/snippet}

{#snippet daysCell(row: WaitingListRow)}
	{@const days = row.daysInWaitingList}
	<span class="inline-flex items-center gap-1 text-sm font-semibold {waitingDaysClass(days)}">
		{#if days != null && days > 14}
			<AlertTriangle aria-hidden="true" class="h-3.5 w-3.5" />
		{/if}
		{days ?? m.not_available_short()}
	</span>
{/snippet}

{#snippet admissionTypeCell(row: WaitingListRow)}
	{@const meta = admissionTypeMeta[row.admissionType]}
	<span
		class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold {meta.className}"
	>
		{meta.label}
	</span>
{/snippet}

{#snippet careTypeCell(row: WaitingListRow)}
	{@const meta = careTypeMeta[row.careType]}
	<span
		class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold {meta.className}"
	>
		{meta.label}
	</span>
{/snippet}

{#snippet actionsCell(row: WaitingListRow)}
	<div class="flex justify-end gap-1">
		<PermissionGuard
			allOf={[PERMISSIONS.CLIENT.STATUS_UPDATE, PERMISSIONS.CLIENT.INVOLVED_EMPLOYEE_VIEW]}
		>
			<button
				type="button"
				aria-label={m.put_in_care()}
				onclick={(event) => {
					event.stopPropagation();
					openPutInCareModal(row);
				}}
				class="flex h-11 w-11 items-center justify-center rounded-lg text-text-subtle transition hover:bg-success/10 hover:text-success focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
				title={m.put_in_care()}
			>
				<HeartHandshake aria-hidden="true" class="h-4 w-4" />
			</button>
		</PermissionGuard>
		<a
			href={resolve(
				localizeHref(resolve('/(app)/clients/[id]', { id: row.id })) as `/clients/${string}/`
			)}
			aria-label={m.view_details()}
			class="flex h-11 w-11 items-center justify-center rounded-lg text-text-subtle transition hover:bg-border/50 hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
			title={m.view_details()}
		>
			<Eye aria-hidden="true" class="h-4 w-4" />
		</a>
	</div>
{/snippet}

<section class="space-y-6">
	<header
		class="relative overflow-hidden rounded-3xl border border-border bg-surface/90 p-6 shadow-sm"
	>
		<div
			class="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-linear-to-br from-warning/20 to-secondary/20 blur-2xl"
		></div>
		<div class="relative flex flex-wrap items-start justify-between gap-6">
			<div class="space-y-3">
				<div class="flex items-center gap-3 text-sm font-semibold text-brand">
					<span class="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand/10">
						<ClipboardList aria-hidden="true" class="h-5 w-5" />
					</span>
					<span>{m.care_coordination()}</span>
				</div>
				<h1 class="text-2xl font-bold tracking-tight text-text">{m.waiting_for_selection()}</h1>
				<p class="max-w-2xl text-sm font-medium text-text-muted">
					{m.waiting_list_header_description()}
				</p>
			</div>
		</div>
	</header>

	{#await waitingListStatsPromise}
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
			{#each [1, 2, 3, 4] as item (item)}
				<div class="rounded-3xl border border-border bg-surface p-5 shadow-sm" aria-busy="true">
					<div class="h-3 w-24 animate-pulse rounded bg-border/70"></div>
					<div class="mt-3 h-8 w-16 animate-pulse rounded bg-border/70"></div>
				</div>
			{/each}
		</div>
	{:then waitingListStats}
		{#if waitingListStats.loadError}
			<InlineErrorBanner
				message={waitingListStats.loadError}
				onRetry={() => invalidate('app:waiting-list:stats')}
			/>
		{:else}
			<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
				<StatCard
					label={m.total_waiting()}
					value={waitingListStats.totalClients}
					description={m.clients_currently_waiting()}
					icon={Users}
					color="brand"
				/>
				<StatCard
					label={m.crisis()}
					value={waitingListStats.totalCrisis}
					description={m.crisis_admissions()}
					icon={AlertTriangle}
					color="rose"
				/>
				<StatCard
					label={m.regular()}
					value={waitingListStats.totalRegular}
					description={m.regular_placements()}
					icon={HeartHandshake}
					color="emerald"
				/>
				<StatCard
					label={m.average_days_waiting()}
					value={waitingListStats.avgDaysInWaitlist}
					description={m.average_days_in_waitlist()}
					icon={Clock}
					color="amber"
				/>
			</div>
		{/if}
	{/await}

	{#await waitingListDataPromise}
		<DataTable
			{columns}
			rows={[]}
			loading
			pagination={{
				mode: 'server',
				page: currentPage,
				pageSize,
				totalCount: 0,
				onPageChange: (nextPage) =>
					updateQuery(
						nextPage,
						appliedSearch,
						appliedAdmissionType,
						appliedPlacement,
						sort.direction
					)
			}}
			sortColumn="daysInWaitingList"
			sortDirection={sort.direction}
			onSort={handleSort}
			rowKey="id"
			title={m.waiting_list()}
			description={m.clients_currently_waiting()}
			toolbar={tableFilters}
			empty={{
				title: m.no_waiting_list_clients(),
				description: m.no_waiting_list_clients_description()
			}}
			cells={{
				client: clientCell,
				careType: careTypeCell,
				daysInWaitingList: daysCell,
				admissionType: admissionTypeCell,
				actions: actionsCell
			}}
		/>
	{:then waitingListData}
		<DataTable
			{columns}
			rows={waitingListData.rows}
			pagination={{
				mode: 'server',
				page: waitingListData.pagination.page,
				pageSize: waitingListData.pagination.pageSize,
				totalCount: waitingListData.pagination.count,
				onPageChange: (nextPage) =>
					updateQuery(
						nextPage,
						appliedSearch,
						appliedAdmissionType,
						appliedPlacement,
						sort.direction
					)
			}}
			sortColumn="daysInWaitingList"
			sortDirection={sort.direction}
			onSort={handleSort}
			rowKey="id"
			title={m.waiting_list()}
			description={m.clients_currently_waiting()}
			toolbar={tableFilters}
			error={waitingListData.loadError ?? undefined}
			onRetry={() => invalidate('app:waiting-list:list')}
			empty={{
				title: m.no_waiting_list_clients(),
				description: m.no_waiting_list_clients_description()
			}}
			cells={{
				client: clientCell,
				careType: careTypeCell,
				daysInWaitingList: daysCell,
				admissionType: admissionTypeCell,
				actions: actionsCell
			}}
		/>
	{/await}

	<PutClientInCareForm
		bind:open={isPutInCareModalOpen}
		clientId={selectedClientId}
		onSuccess={() =>
			Promise.all([
				refreshWaitingList(shouldMoveToPreviousPageAfterCare),
				invalidate(`app:client:${selectedClientId}:detail`),
				invalidate(`app:client:${selectedClientId}:involved-employees`)
			])}
	/>
</section>
