<script lang="ts">
	import { Eye, HeartHandshake, Search, Users, Calendar, Clock } from 'lucide-svelte';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { m } from '$lib/paraglide/messages';
	import { getLocale, localizeHref } from '$lib/paraglide/runtime';
	import SegmentedControl, { type FilterPill } from '$lib/components/ui/SegmentedControl.svelte';
	import DataTable, { type DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import type { PageProps } from './$types';
	import type { InCareFilters, InCareRow } from './+page';

	let { data }: PageProps = $props();

	const inCareDataPromise = $derived.by(() => data.inCareData);
	const inCareStatsPromise = $derived.by(() => data.inCareStats);
	const initial = $derived.by(() => data.initial);
	const currentPage = $derived.by(() => initial.page);
	const pageSize = $derived.by(() => initial.pageSize);
	const sort = $derived.by(() => initial.sort);
	const appliedSearch = $derived.by(() => (initial.filters.search ?? '').trim());
	const appliedStatuses = $derived.by(() => initial.filters.status ?? []);
	const selectedStatus = $derived.by(() =>
		appliedStatuses.length === 1 ? appliedStatuses[0] : ''
	);

	const columns: DataTableColumn[] = [
		{ key: 'client', label: m.client(), headerClass: 'pl-[52px]' },
		{ key: 'bsn', label: m.bsn(), width: '120px' },
		{ key: 'status', label: m.status(), width: '130px' },
		{ key: 'contract', label: m.contract(), width: '130px' },
		{ key: 'coordinator', label: m.coordinator(), width: '170px' },
		{ key: 'startDate', label: m.care_start_date(), width: '140px' },
		{
			key: 'daysInCare',
			label: m.days_in_care(),
			width: '130px',
			numeric: true,
			sortable: true
		},
		{ key: 'location', label: m.location(), width: '140px' },
		{ key: 'actions', label: '', width: '52px', align: 'right' }
	];

	const statusMeta: Record<InCareRow['status'], { label: string; tone: BadgeTone }> = {
		in_care: { label: m.in_care(), tone: 'success' },
		scheduled_in_care: { label: m.scheduled(), tone: 'info' }
	};

	const inCareFilterPills: FilterPill[] = [
		{ id: '', label: m.all() },
		{ id: 'in_care', label: m.in_care(), color: 'success' },
		{ id: 'scheduled_in_care', label: m.scheduled(), color: 'info' }
	];

	const initials = (row: InCareRow) =>
		`${row.clientFirstName?.charAt(0) ?? ''}${row.clientLastName?.charAt(0) ?? ''}`.toUpperCase();

	const clientHref = (id: string) => localizeHref(resolve('/(app)/clients/[id]', { id }));

	const buildQuery = (
		pageValue: number,
		searchValue: string,
		statuses: InCareFilters['status'],
		sortDir: 'asc' | 'desc'
	) => {
		const params = new SvelteURLSearchParams();
		params.set('page', String(pageValue));
		params.set('page_size', String(pageSize));
		params.set('sort_days_in_care', sortDir);

		if (searchValue) params.set('search', searchValue);
		for (const status of statuses) params.append('status', status);

		return params.toString();
	};

	const updateQuery = (
		pageValue: number,
		searchValue: string,
		statuses: InCareFilters['status'],
		sortDir: 'asc' | 'desc'
	) => {
		const nextQuery = buildQuery(pageValue, searchValue, statuses, sortDir);
		if (page.url.searchParams.toString() === nextQuery) return;
		const pathname = localizeHref(resolve('/(app)/in-care'));
		// The pathname is already produced by resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(`${pathname}?${nextQuery}`, { replaceState: true, keepFocus: true, noScroll: true });
	};

	const applySearch = (searchValue: string) => {
		updateQuery(1, searchValue.trim(), appliedStatuses, sort.direction);
	};

	const applyStatus = (status: string) => {
		const nextStatuses: InCareFilters['status'] =
			status === 'in_care' || status === 'scheduled_in_care' ? [status] : [];
		updateQuery(1, appliedSearch, nextStatuses, sort.direction);
	};

	const handleSort = (column: string, direction: 'asc' | 'desc') => {
		if (column !== 'daysInCare') return;
		updateQuery(currentPage, appliedSearch, appliedStatuses, direction);
	};

	const formatDate = (date: string | null) => {
		if (!date) return '—';
		return new Intl.DateTimeFormat(getLocale() === 'nl' ? 'nl-NL' : 'en-GB', {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		}).format(new Date(date));
	};
</script>

<svelte:head>
	<title>{m.in_care_page_title()}</title>
</svelte:head>

{#snippet tableToolbar()}
	<div class="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		<SegmentedControl pills={inCareFilterPills} activeId={selectedStatus} onSelect={applyStatus} />

		<div class="w-full sm:w-60">
			<Input
				type="search"
				class="pl-9"
				placeholder={m.search_in_care_placeholder()}
				aria-label={m.search_in_care()}
				value={appliedSearch}
				onkeydown={(event) => {
					if (event.key === 'Enter') {
						event.preventDefault();
						event.currentTarget.blur();
					}
				}}
				onblur={(event) => applySearch(event.currentTarget.value)}
			>
				<Search
					class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
					aria-hidden="true"
				/>
			</Input>
		</div>
	</div>
{/snippet}

{#snippet clientCell(row: InCareRow)}
	<div class="flex items-center gap-2.5">
		<span
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-brand"
			aria-hidden="true"
		>
			{initials(row)}
		</span>
		<span class="truncate font-medium whitespace-nowrap text-text">
			{row.clientFirstName}
			{row.clientLastName}
		</span>
	</div>
{/snippet}

{#snippet bsnCell(row: InCareRow)}
	<span class="text-text tabular-nums">{row.clientBsnNumber || '—'}</span>
{/snippet}

{#snippet statusCell(row: InCareRow)}
	{@const meta = statusMeta[row.status]}
	<Badge tone={meta.tone} dot>{meta.label}</Badge>
{/snippet}

{#snippet contractCell(row: InCareRow)}
	<Badge tone={row.contractActive ? 'success' : 'neutral'}>
		{row.contractActive ? m.active() : m.no_contract()}
	</Badge>
{/snippet}

{#snippet coordinatorCell(row: InCareRow)}
	<span class="whitespace-nowrap text-text">{row.coordinator}</span>
{/snippet}

{#snippet startDateCell(row: InCareRow)}
	<span class="whitespace-nowrap text-text tabular-nums">{formatDate(row.startDate)}</span>
{/snippet}

{#snippet daysInCareCell(row: InCareRow)}
	<span class="text-text tabular-nums">{row.daysInCare}</span>
{/snippet}

{#snippet locationCell(row: InCareRow)}
	<span class="whitespace-nowrap text-text">{row.location}</span>
{/snippet}

{#snippet actionsCell(row: InCareRow)}
	<div class="flex justify-end">
		<!-- clientHref() uses resolve(); the rule does not see through the helper. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={clientHref(row.id)}
			class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
			title={m.view_details()}
			aria-label={m.view_details()}
		>
			<Eye class="h-4 w-4" aria-hidden="true" />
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
		title={m.in_care()}
		description={m.in_care_header_description()}
		icon={HeartHandshake}
	/>

	<!-- One error banner per page: the list error wins, the stats error only shows without it. -->
	{#await inCareDataPromise then inCareData}
		{#if inCareData.loadError}
			<InlineErrorBanner
				message={inCareData.loadError}
				onRetry={() => invalidate('app:in-care:list')}
			/>
		{:else}
			{#await inCareStatsPromise then inCareStats}
				{#if inCareStats.loadError}
					<InlineErrorBanner
						message={inCareStats.loadError}
						onRetry={() => invalidate('app:in-care:stats')}
					/>
				{/if}
			{/await}
		{/if}
	{/await}

	{#await inCareStatsPromise}
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
			{#each [1, 2, 3, 4] as item (item)}
				{@render statSkeleton()}
			{/each}
		</div>
	{:then inCareStats}
		{#if !inCareStats.loadError}
			<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
				<StatCard
					label={m.total_in_care()}
					value={inCareStats.total}
					description={m.clients()}
					icon={Users}
					color="brand"
				/>
				<StatCard
					label={m.in_care()}
					value={inCareStats.clientsInCare}
					description={m.currently_in_care()}
					icon={HeartHandshake}
					color="emerald"
				/>
				<StatCard
					label={m.scheduled()}
					value={inCareStats.clientsScheduledInCare}
					description={m.scheduled_for_intake()}
					icon={Calendar}
					color="blue"
				/>
				<StatCard
					label={m.contracts_ending_soon()}
					value={inCareStats.contractsEndingSoon}
					description={m.within_30_days()}
					icon={Clock}
					color="rose"
				/>
			</div>
		{/if}
	{/await}

	{#await inCareDataPromise}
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
					updateQuery(nextPage, appliedSearch, appliedStatuses, sort.direction)
			}}
			sortColumn="daysInCare"
			sortDirection={sort.direction}
			onSort={handleSort}
			rowKey="id"
			caption={m.in_care()}
			toolbar={tableToolbar}
			empty={{
				title: m.no_in_care_clients(),
				description: m.no_in_care_clients_description()
			}}
			cells={{
				client: clientCell,
				bsn: bsnCell,
				status: statusCell,
				contract: contractCell,
				coordinator: coordinatorCell,
				startDate: startDateCell,
				daysInCare: daysInCareCell,
				location: locationCell,
				actions: actionsCell
			}}
		/>
	{:then inCareData}
		<DataTable
			{columns}
			rows={inCareData.rows}
			pagination={{
				mode: 'server',
				page: inCareData.pagination.page,
				pageSize: inCareData.pagination.pageSize,
				totalCount: inCareData.pagination.count,
				onPageChange: (nextPage) =>
					updateQuery(nextPage, appliedSearch, appliedStatuses, sort.direction)
			}}
			sortColumn="daysInCare"
			sortDirection={sort.direction}
			onSort={handleSort}
			rowKey="id"
			caption={m.in_care()}
			toolbar={tableToolbar}
			empty={{
				title: m.no_in_care_clients(),
				description: m.no_in_care_clients_description()
			}}
			cells={{
				client: clientCell,
				bsn: bsnCell,
				status: statusCell,
				contract: contractCell,
				coordinator: coordinatorCell,
				startDate: startDateCell,
				daysInCare: daysInCareCell,
				location: locationCell,
				actions: actionsCell
			}}
		/>
	{/await}
</section>
