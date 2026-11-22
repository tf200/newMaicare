<script lang="ts">
	import { FileText, Eye, Search, Clock, CheckCircle2, Timer, Plus } from 'lucide-svelte';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import { getLocale, localizeHref } from '$lib/paraglide/runtime';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import DataTable, { type DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import FilterMenu from '$lib/components/ui/FilterMenu.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import SegmentedControl, { type FilterPill } from '$lib/components/ui/SegmentedControl.svelte';
	import CreateContractForm from '$lib/components/forms/CreateContractForm.svelte';
	import PermissionGuard from '$lib/components/ui/PermissionGuard.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import type {
		ContractCareType,
		ContractFinancingAct,
		ContractFinancingOption,
		ContractStatus
	} from '$lib/types/api';
	import type { ContractsFilters, ContractsLoadResult, ContractsRow } from './+page';

	interface ContractFilterState {
		status_approved?: boolean;
		status_draft?: boolean;
		status_terminated?: boolean;
		status_stopped?: boolean;
		status_expired?: boolean;
		care_ambulante?: boolean;
		care_accommodation?: boolean;
		act_WMO?: boolean;
		act_ZVW?: boolean;
		act_WLZ?: boolean;
		act_JW?: boolean;
		act_WPG?: boolean;
		endDateFrom?: string;
		endDateTo?: string;
	}

	let { data } = $props<{
		data: {
			initial: {
				page: number;
				pageSize: number;
				filters: ContractsFilters;
			};
			contractsData: Promise<ContractsLoadResult>;
		};
	}>();

	const contractsDataPromise = $derived(data.contractsData);
	const initial = $derived(data.initial);
	const currentPage = $derived(initial.page);
	const pageSize = $derived(initial.pageSize);

	let showCreateContract = $state(false);

	const appliedSearch = $derived((initial.filters.search ?? '').trim());
	const appliedStatus = $derived(initial.filters.status ?? []);
	const appliedCareType = $derived(initial.filters.careType ?? []);
	const appliedFinancingAct = $derived(initial.filters.financingAct ?? []);
	const appliedFinancingOption = $derived(initial.filters.financingOption ?? []);
	const appliedEndDateFrom = $derived((initial.filters.endDateFrom ?? '').trim());
	const appliedEndDateTo = $derived((initial.filters.endDateTo ?? '').trim());

	const activeFilters = $derived.by(() => ({
		status_approved: appliedStatus.includes('approved'),
		status_draft: appliedStatus.includes('draft'),
		status_terminated: appliedStatus.includes('terminated'),
		status_stopped: appliedStatus.includes('stopped'),
		status_expired: appliedStatus.includes('expired'),
		care_ambulante: appliedCareType.includes('ambulante'),
		care_accommodation: appliedCareType.includes('accommodation'),
		act_WMO: appliedFinancingAct.includes('WMO'),
		act_ZVW: appliedFinancingAct.includes('ZVW'),
		act_WLZ: appliedFinancingAct.includes('WLZ'),
		act_JW: appliedFinancingAct.includes('JW'),
		act_WPG: appliedFinancingAct.includes('WPG'),
		endDateFrom: appliedEndDateFrom,
		endDateTo: appliedEndDateTo
	}));

	const filterGroups = [
		{
			label: m.end_date_range(),
			items: [
				{ key: 'endDateFrom', label: m.from(), type: 'date' as const },
				{ key: 'endDateTo', label: m.to(), type: 'date' as const }
			]
		},
		{
			label: m.status(),
			items: [
				{ key: 'status_approved', label: m.approved() },
				{ key: 'status_draft', label: m.draft() },
				{ key: 'status_terminated', label: m.terminated() },
				{ key: 'status_stopped', label: m.stopped() },
				{ key: 'status_expired', label: m.expired() }
			]
		},
		{
			label: m.care_type(),
			items: [
				{ key: 'care_ambulante', label: m.ambulante() },
				{ key: 'care_accommodation', label: m.accommodation() }
			]
		},
		{
			label: m.financing_act(),
			items: [
				{ key: 'act_WMO', label: 'WMO' },
				{ key: 'act_ZVW', label: 'ZVW' },
				{ key: 'act_WLZ', label: 'WLZ' },
				{ key: 'act_JW', label: 'JW' },
				{ key: 'act_WPG', label: 'WPG' }
			]
		}
	];

	const columns: DataTableColumn[] = [
		{ key: 'client', label: m.client(), headerClass: 'pl-[52px]' },
		{ key: 'fileNumber', label: m.file_number_label(), width: '110px' },
		{ key: 'care', label: m.care() },
		{ key: 'careType', label: m.care_type(), width: '130px' },
		{ key: 'sender', label: m.sender(), width: '180px' },
		{ key: 'financing', label: m.financing(), width: '110px' },
		{ key: 'period', label: m.period(), width: '230px' },
		{ key: 'status', label: m.status(), width: '130px' },
		{ key: 'actions', label: '', align: 'right', width: '52px' }
	];

	const statusMeta: Record<ContractStatus, { label: string; tone: BadgeTone }> = {
		approved: { label: m.approved(), tone: 'success' },
		draft: { label: m.draft(), tone: 'warning' },
		terminated: { label: m.terminated(), tone: 'error' },
		stopped: { label: m.stopped(), tone: 'info' },
		expired: { label: m.expired(), tone: 'neutral' }
	};

	const financingOptionPills: FilterPill[] = [
		{ id: '', label: m.all() },
		{ id: 'ZIN', label: 'ZIN' },
		{ id: 'PGB', label: 'PGB' }
	];

	const initials = (row: ContractsRow) =>
		`${row.clientFirstName?.charAt(0) ?? ''}${row.clientLastName?.charAt(0) ?? ''}`.toUpperCase();

	const formatDate = (date: string) =>
		new Intl.DateTimeFormat(getLocale() === 'nl' ? 'nl-NL' : 'en-GB', {
			day: '2-digit',
			month: 'short',
			year: 'numeric'
		}).format(new Date(date));

	const buildQuery = (pageValue: number, filters: ContractsFilters) => {
		const params = new SvelteURLSearchParams();
		params.set('page', String(pageValue));
		params.set('page_size', String(pageSize));

		if (filters.search) params.set('search', filters.search);
		if (filters.clientName) params.set('client_name', filters.clientName);
		if (filters.senderName) params.set('sender_name', filters.senderName);
		if (filters.endDateFrom) params.set('end_date_from', filters.endDateFrom);
		if (filters.endDateTo) params.set('end_date_to', filters.endDateTo);

		for (const status of filters.status) {
			params.append('status', status);
		}

		for (const careType of filters.careType) {
			params.append('care_type', careType);
		}

		for (const act of filters.financingAct) {
			params.append('financing_act', act);
		}

		for (const option of filters.financingOption) {
			params.append('financing_option', option);
		}

		return params.toString();
	};

	const updateQuery = (pageValue: number, filters: ContractsFilters) => {
		const nextQuery = buildQuery(pageValue, filters);
		if (page.url.searchParams.toString() === nextQuery) return;
		const pathname = localizeHref(resolve('/(app)/contracts'));
		// The pathname is already produced by resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(`${pathname}?${nextQuery}`, {
			replaceState: true,
			keepFocus: true,
			noScroll: true
		});
	};

	const applySearch = (value: string) => {
		updateQuery(1, {
			...initial.filters,
			search: value.trim()
		});
	};

	const applyFinancingOption = (value: ContractFinancingOption | '') => {
		updateQuery(1, {
			...initial.filters,
			financingOption: value ? [value] : []
		});
	};

	const handleFilterUpdate = (af: ContractFilterState) => {
		const status: ContractStatus[] = [];
		if (af.status_approved) status.push('approved');
		if (af.status_draft) status.push('draft');
		if (af.status_terminated) status.push('terminated');
		if (af.status_stopped) status.push('stopped');
		if (af.status_expired) status.push('expired');

		const careType: ContractCareType[] = [];
		if (af.care_ambulante) careType.push('ambulante');
		if (af.care_accommodation) careType.push('accommodation');

		const financingAct: ContractFinancingAct[] = [];
		if (af.act_WMO) financingAct.push('WMO');
		if (af.act_ZVW) financingAct.push('ZVW');
		if (af.act_WLZ) financingAct.push('WLZ');
		if (af.act_JW) financingAct.push('JW');
		if (af.act_WPG) financingAct.push('WPG');

		updateQuery(1, {
			...initial.filters,
			status,
			careType,
			financingAct,
			endDateFrom: af.endDateFrom || '',
			endDateTo: af.endDateTo || ''
		});
	};

	const clearFilters = () => {
		updateQuery(1, {
			...initial.filters,
			status: [],
			careType: [],
			financingAct: [],
			financingOption: [],
			endDateFrom: '',
			endDateTo: ''
		});
	};

	const refreshContracts = () => invalidate('app:contracts:list');
	const contractHref = (id: string) => localizeHref(resolve('/(app)/contracts/[id]', { id }));
	const openContract = (row: ContractsRow) => {
		// contractHref() is built with resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(contractHref(row.id));
	};
	const careTypeLabel = (careType: ContractCareType) =>
		careType === 'ambulante' ? m.ambulante() : m.accommodation();
</script>

<svelte:head>
	<title>{m.contracts_page_title()}</title>
</svelte:head>

{#snippet tableToolbar()}
	<div class="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		<SegmentedControl
			pills={financingOptionPills}
			activeId={appliedFinancingOption[0] ?? ''}
			onSelect={(id) => applyFinancingOption(id as ContractFinancingOption | '')}
		/>

		<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
			<div class="w-full sm:w-60">
				<Input
					type="search"
					class="pl-9"
					placeholder={m.search_contracts_placeholder()}
					aria-label={m.search_contracts_placeholder()}
					value={appliedSearch}
					onkeydown={(event) => {
						if (event.key === 'Enter') {
							applySearch((event.currentTarget as HTMLInputElement).value);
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

			<FilterMenu
				filters={activeFilters}
				groups={filterGroups}
				title={m.contract_filters()}
				buttonLabel={m.filters()}
				clearLabel={m.clear_all()}
				onUpdate={handleFilterUpdate}
				onClear={clearFilters}
			/>
		</div>
	</div>
{/snippet}

{#snippet clientCell(row: ContractsRow)}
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

{#snippet fileNumberCell(row: ContractsRow)}
	<span class="whitespace-nowrap text-text tabular-nums">{row.clientFileNumber || '—'}</span>
{/snippet}

{#snippet careCell(row: ContractsRow)}
	<span class="whitespace-nowrap text-text">{row.careName}</span>
{/snippet}

{#snippet careTypeCell(row: ContractsRow)}
	<span class="whitespace-nowrap text-text">{careTypeLabel(row.careType)}</span>
{/snippet}

{#snippet senderCell(row: ContractsRow)}
	<span class="block max-w-[180px] truncate whitespace-nowrap text-text" title={row.senderName}>
		{row.senderName || '—'}
	</span>
{/snippet}

{#snippet financingCell(row: ContractsRow)}
	<span class="whitespace-nowrap text-text">
		{row.financingAct}
		<span class="text-text-muted">· {row.financingOption}</span>
	</span>
{/snippet}

{#snippet periodCell(row: ContractsRow)}
	<span class="whitespace-nowrap tabular-nums">
		<span class="text-text">{formatDate(row.endDate)}</span>
		{#if row.daysLeft >= 0}
			<span class="text-text-muted">· {m.days_left({ days: row.daysLeft })}</span>
		{:else}
			<span class="font-medium text-error-strong">
				· {m.expired_days_ago({ days: -row.daysLeft })}
			</span>
		{/if}
	</span>
{/snippet}

{#snippet actionsCell(row: ContractsRow)}
	<div class="flex justify-end">
		<!-- contractHref() uses resolve(); the rule does not see through the helper. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={contractHref(row.id)}
			class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-bg hover:text-text"
			title={m.view_details()}
			aria-label={m.view_details()}
		>
			<Eye class="h-4 w-4" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</div>
{/snippet}

{#snippet statusCell(row: ContractsRow)}
	{@const meta = statusMeta[row.status]}
	<Badge tone={meta.tone} dot>{meta.label}</Badge>
{/snippet}

{#snippet statSkeleton()}
	<div class="rounded-card border border-border bg-surface px-4 py-3 shadow-sm" aria-busy="true">
		<div class="h-3 w-24 animate-pulse rounded bg-border/70"></div>
		<div class="mt-2 h-6 w-12 animate-pulse rounded bg-border/70"></div>
		<div class="mt-2 h-3 w-32 animate-pulse rounded bg-border/70"></div>
	</div>
{/snippet}

<section class="space-y-5">
	<PageHeader title={m.contracts()} description={m.contracts_page_description()} icon={FileText}>
		{#snippet actions()}
			<PermissionGuard permission={PERMISSIONS.CONTRACT.CREATE}>
				<Button class="gap-2" onclick={() => (showCreateContract = true)}>
					<Plus class="h-4 w-4" />
					{m.create_contract()}
				</Button>
			</PermissionGuard>
		{/snippet}
	</PageHeader>

	<PermissionGuard permission={PERMISSIONS.CONTRACT.CREATE}>
		<CreateContractForm bind:open={showCreateContract} onCreated={refreshContracts} />
	</PermissionGuard>

	{#await contractsDataPromise}
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
			{#each [1, 2, 3, 4] as i (i)}
				{@render statSkeleton()}
			{/each}
		</div>

		<DataTable
			{columns}
			rows={[]}
			loading
			pagination={{
				mode: 'server',
				page: currentPage,
				pageSize,
				totalCount: 0,
				onPageChange: (nextPage) => updateQuery(nextPage, initial.filters)
			}}
			rowKey="id"
			caption={m.contracts()}
			toolbar={tableToolbar}
			cells={{
				client: clientCell,
				fileNumber: fileNumberCell,
				care: careCell,
				careType: careTypeCell,
				sender: senderCell,
				financing: financingCell,
				period: periodCell,
				status: statusCell,
				actions: actionsCell
			}}
		/>
	{:then contractsData}
		{#if contractsData.loadError}
			<InlineErrorBanner message={contractsData.loadError} onRetry={refreshContracts} />
		{:else}
			<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
				<StatCard
					label={m.total_contracts()}
					value={contractsData.stats.total}
					description={m.all_matching_records()}
					icon={FileText}
				/>
				<StatCard
					label={m.approved()}
					value={contractsData.stats.approved}
					description={m.current_page()}
					icon={CheckCircle2}
					color="emerald"
				/>
				<StatCard
					label={m.draft()}
					value={contractsData.stats.draft}
					description={m.current_page()}
					icon={Timer}
					color="amber"
				/>
				<StatCard
					label={m.expiring_soon()}
					value={contractsData.stats.expiringSoon}
					description={m.current_page()}
					icon={Clock}
					color="rose"
				/>
			</div>
		{/if}

		<DataTable
			{columns}
			rows={contractsData.rows}
			pagination={{
				mode: 'server',
				page: contractsData.pagination.page,
				pageSize: contractsData.pagination.pageSize,
				totalCount: contractsData.pagination.count,
				onPageChange: (nextPage) => updateQuery(nextPage, initial.filters)
			}}
			rowKey="id"
			caption={m.contracts()}
			toolbar={tableToolbar}
			onRowClick={openContract}
			cells={{
				client: clientCell,
				fileNumber: fileNumberCell,
				care: careCell,
				careType: careTypeCell,
				sender: senderCell,
				financing: financingCell,
				period: periodCell,
				status: statusCell,
				actions: actionsCell
			}}
		/>
	{/await}
</section>
