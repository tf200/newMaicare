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
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Input from '$lib/components/ui/Input.svelte';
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
		{ key: 'client', label: m.client(), headerClass: 'pl-[52px]' },
		{ key: 'bsn', label: m.bsn(), width: '120px' },
		{ key: 'careType', label: m.care_type(), width: '200px' },
		{ key: 'senderName', label: m.sender(), width: '180px' },
		{
			key: 'daysInWaitingList',
			label: m.days_waiting(),
			numeric: true,
			width: '130px',
			sortable: true
		},
		{ key: 'admissionType', label: m.admission_type(), width: '140px' },
		{ key: 'actions', label: '', align: 'right', width: '80px' }
	];

	const formatClientName = (row: WaitingListRow) =>
		`${row.clientFirstName} ${row.clientLastName}`.trim();

	const initials = (row: WaitingListRow) =>
		`${row.clientFirstName?.charAt(0) ?? ''}${row.clientLastName?.charAt(0) ?? ''}`.toUpperCase();

	const clientHref = (id: string) => localizeHref(resolve('/(app)/clients/[id]', { id }));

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
		const pathname = localizeHref(resolve('/(app)/waiting-list'));
		// The pathname is already produced by resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(`${pathname}?${nextQuery}`, { replaceState: true, keepFocus: true, noScroll: true });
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
		{ label: string; tone: BadgeTone }
	> = {
		crisis: { label: m.crisis(), tone: 'error' },
		regular: { label: m.regular(), tone: 'info' },
		unknown: { label: m.unknown(), tone: 'neutral' }
	};

	const admissionFilterPills: FilterPill[] = [
		{ id: '', label: m.all() },
		{ id: 'regular', label: m.regular(), color: 'info' },
		{ id: 'crisis', label: m.crisis(), color: 'error' }
	];

	const careTypeLabels: Record<WaitingListRow['careType'], string> = {
		protected_living: m.protected_living(),
		training_center: m.training_center(),
		supported_independent_living: m.supported_independent_living(),
		ambulatory_support: m.ambulatory_support(),
		other: m.other(),
		unknown: m.unknown()
	};

	// Long waits stand out: amber from a week, red (with an icon) after two weeks.
	const waitingDaysClass = (days: number | null) => {
		if (days == null) return 'text-text-muted';
		if (days > 14) return 'font-medium text-error-strong';
		if (days >= 7) return 'text-warning-strong';
		return 'text-text';
	};
</script>

<svelte:head>
	<title>{m.waiting_for_selection()} | {m.app_name()}</title>
</svelte:head>

{#snippet tableToolbar()}
	<div class="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		<SegmentedControl
			pills={admissionFilterPills}
			activeId={appliedAdmissionType}
			onSelect={applyFilter}
		/>

		<div class="w-full sm:w-60">
			<Input
				type="search"
				class="pl-9"
				placeholder={m.search_waiting_list_placeholder()}
				aria-label={m.search_waiting_list()}
				value={appliedSearch}
				onkeydown={(event) => {
					if (event.key === 'Enter') {
						event.preventDefault();
						event.currentTarget.blur();
					}
				}}
				onblur={(event) => applySearch((event.currentTarget as HTMLInputElement).value)}
			>
				<Search
					class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
					aria-hidden="true"
				/>
			</Input>
		</div>
	</div>
{/snippet}

{#snippet clientCell(row: WaitingListRow)}
	<div class="flex items-center gap-2.5">
		<span
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-brand"
			aria-hidden="true"
		>
			{initials(row)}
		</span>
		<span class="truncate font-medium whitespace-nowrap text-text">{formatClientName(row)}</span>
	</div>
{/snippet}

{#snippet bsnCell(row: WaitingListRow)}
	<span class="text-text tabular-nums">{row.clientBsnNumber || '—'}</span>
{/snippet}

{#snippet careTypeCell(row: WaitingListRow)}
	<span class="whitespace-nowrap text-text">{careTypeLabels[row.careType]}</span>
{/snippet}

{#snippet senderCell(row: WaitingListRow)}
	<span class="whitespace-nowrap text-text">{row.senderName}</span>
{/snippet}

{#snippet daysCell(row: WaitingListRow)}
	{@const days = row.daysInWaitingList}
	<span class="inline-flex items-center gap-1 tabular-nums {waitingDaysClass(days)}">
		{#if days != null && days > 14}
			<AlertTriangle aria-hidden="true" class="h-3.5 w-3.5" />
		{/if}
		{days ?? m.not_available_short()}
	</span>
{/snippet}

{#snippet admissionTypeCell(row: WaitingListRow)}
	{@const meta = admissionTypeMeta[row.admissionType]}
	<Badge tone={meta.tone} dot>{meta.label}</Badge>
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
				class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-success/10 hover:text-success-strong focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
				title={m.put_in_care()}
			>
				<HeartHandshake aria-hidden="true" class="h-4 w-4" />
			</button>
		</PermissionGuard>
		<!-- clientHref() uses resolve(); the rule does not see through the helper. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={clientHref(row.id)}
			aria-label={m.view_details()}
			class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
			title={m.view_details()}
		>
			<Eye aria-hidden="true" class="h-4 w-4" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</div>
{/snippet}

{#snippet statSkeleton()}
	<div class="rounded-card border border-border bg-surface px-4 py-3 shadow-sm" aria-busy="true">
		<div class="h-3 w-24 animate-pulse rounded bg-border/70"></div>
		<div class="mt-2 h-6 w-12 animate-pulse rounded bg-border/70"></div>
		<div class="mt-2 h-3 w-32 animate-pulse rounded bg-border/70"></div>
	</div>
{/snippet}

<section class="space-y-5">
	<PageHeader
		title={m.waiting_for_selection()}
		description={m.waiting_list_header_description()}
		icon={ClipboardList}
	/>

	<!-- One error banner per page: the list error wins, the stats error only shows without it. -->
	{#await waitingListDataPromise then waitingListData}
		{#if waitingListData.loadError}
			<InlineErrorBanner
				message={waitingListData.loadError}
				onRetry={() => invalidate('app:waiting-list:list')}
			/>
		{:else}
			{#await waitingListStatsPromise then waitingListStats}
				{#if waitingListStats.loadError}
					<InlineErrorBanner
						message={waitingListStats.loadError}
						onRetry={() => invalidate('app:waiting-list:stats')}
					/>
				{/if}
			{/await}
		{/if}
	{/await}

	{#await waitingListStatsPromise}
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
			{#each [1, 2, 3, 4] as item (item)}
				{@render statSkeleton()}
			{/each}
		</div>
	{:then waitingListStats}
		{#if !waitingListStats.loadError}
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
			caption={m.waiting_list()}
			toolbar={tableToolbar}
			empty={{
				title: m.no_waiting_list_clients(),
				description: m.no_waiting_list_clients_description()
			}}
			cells={{
				client: clientCell,
				bsn: bsnCell,
				careType: careTypeCell,
				senderName: senderCell,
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
			caption={m.waiting_list()}
			toolbar={tableToolbar}
			empty={{
				title: m.no_waiting_list_clients(),
				description: m.no_waiting_list_clients_description()
			}}
			cells={{
				client: clientCell,
				bsn: bsnCell,
				careType: careTypeCell,
				senderName: senderCell,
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
