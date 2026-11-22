<script lang="ts">
	import { Users, Plus, Search, Eye } from 'lucide-svelte';
	import { afterNavigate, goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { localizeHref } from '$lib/paraglide/runtime';
	import DataTable, { type DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Filters from '$lib/components/ui/FilterMenu.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import SegmentedControl, { type FilterPill } from '$lib/components/ui/SegmentedControl.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import CreateEmployeeForm from '$lib/components/forms/CreateEmployeeForm.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { EmployeeFilters as EmployeePageFilters, EmployeeRow } from './+page';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type EmployeeFilters = EmployeePageFilters;

	const columns: DataTableColumn[] = [
		{ key: 'name', label: m.employee(), headerClass: 'pl-[52px]' },
		{ key: 'bsn', label: m.bsn(), width: '120px' },
		{ key: 'department', label: m.department(), width: '180px' },
		{ key: 'location', label: m.location(), width: '160px' },
		{ key: 'contractType', label: m.contract_type_label(), width: '130px' },
		{ key: 'contractEndDate', label: m.contract_end(), width: '140px' },
		{ key: 'actions', label: '', align: 'right', width: '52px' }
	];

	const employeesDataPromise = $derived.by(() => data.employeesData);
	const initial = $derived.by(() => data.initial);
	const currentPage = $derived.by(() => initial.page);
	const pageSize = $derived.by(() => initial.pageSize);
	const appliedSearch = $derived.by(() => (initial.filters.search ?? '').trim());
	const hasActiveFilters = $derived(
		Boolean(
			appliedSearch ||
			initial.filters.contractType ||
			initial.filters.isArchived ||
			initial.filters.outOfService
		)
	);

	const defaultFilters: EmployeeFilters = {
		search: '',
		contractType: '',
		isArchived: undefined,
		outOfService: undefined
	};

	let searchTerm = $state('');
	let showCreateEmployee = $state(false);
	let filters = $derived.by(() => ({
		...defaultFilters,
		...initial.filters
	}));

	afterNavigate(() => {
		searchTerm = appliedSearch;
	});

	const filterGroups: Array<{
		label: string;
		items: Array<{ key: 'isArchived' | 'outOfService'; label: string }>;
	}> = [
		{
			label: m.employment_state(),
			items: [
				{ key: 'isArchived', label: m.archived_employees() },
				{ key: 'outOfService', label: m.out_of_service() }
			]
		}
	];

	const buildQuery = (pageValue: number, nextFilters: EmployeeFilters) => {
		const params = new SvelteURLSearchParams();
		params.set('page', String(pageValue));
		params.set('page_size', String(pageSize));
		if (nextFilters.search) params.set('search', nextFilters.search);
		if (nextFilters.contractType) params.set('contract_type', nextFilters.contractType);
		if (nextFilters.isArchived != null) params.set('is_archived', String(nextFilters.isArchived));
		if (nextFilters.outOfService != null)
			params.set('out_of_service', String(nextFilters.outOfService));

		return params.toString();
	};

	const listHref = (query: string) => `${localizeHref(resolve('/(app)/employees'))}?${query}`;

	const updateQuery = (pageValue: number, nextFilters: EmployeeFilters) => {
		const nextQuery = buildQuery(pageValue, nextFilters);
		if (page.url.searchParams.toString() === nextQuery) return;
		// listHref() is built with resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(listHref(nextQuery), { replaceState: true, keepFocus: true, noScroll: true });
	};

	const setFilters = (nextFilters: EmployeeFilters) => {
		updateQuery(1, nextFilters);
	};

	const applySearch = () => {
		setFilters({ ...filters, search: searchTerm.trim() });
	};

	const clearFilters = () => {
		searchTerm = '';
		updateQuery(1, defaultFilters);
	};

	const handleEmployeeCreated = async () => {
		showCreateEmployee = false;
		const nextQuery = buildQuery(1, { ...filters });
		if (page.url.searchParams.toString() !== nextQuery) {
			// listHref() is built with resolve() and then localized.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			await goto(listHref(nextQuery), { replaceState: true, keepFocus: true, noScroll: true });
			return;
		}
		await invalidate('app:employees:list');
	};

	const getInitials = (name: string) =>
		name
			.split(' ')
			.map((part) => part[0])
			.slice(0, 2)
			.join('')
			.toUpperCase();

	const contractTypeTones: Record<EmployeeRow['contractType'], BadgeTone> = {
		Loondienst: 'success',
		ZZP: 'info',
		None: 'neutral'
	};

	const contractTypePills: FilterPill[] = [
		{ id: '', label: m.all() },
		{ id: 'loondienst', label: m.loondienst() },
		{ id: 'ZZP', label: m.zzp() }
	];

	const applyContractType = (id: string) => {
		const contractType: EmployeeFilters['contractType'] =
			id === 'loondienst' || id === 'ZZP' ? id : '';
		setFilters({ ...filters, contractType });
	};

	const employeeHref = (id: string) => localizeHref(resolve('/(app)/employees/[id]', { id }));

	const getContractTypeLabel = (contractType: EmployeeRow['contractType']) => {
		if (contractType === 'Loondienst') return m.loondienst();
		if (contractType === 'ZZP') return m.zzp();
		return m.none();
	};

	const normalizeDropdownFilters = (
		nextFilters: Record<string, string | number | boolean | undefined>
	) =>
		setFilters({
			...filters,
			isArchived: nextFilters.isArchived === true ? true : undefined,
			outOfService: nextFilters.outOfService === true ? true : undefined
		});
</script>

<svelte:head>
	<title>{m.employees()} | MaiCare</title>
</svelte:head>

{#snippet tableToolbar()}
	<div class="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		<SegmentedControl
			pills={contractTypePills}
			activeId={filters.contractType}
			onSelect={applyContractType}
		/>

		<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
			<div class="w-full sm:w-60">
				<Input
					type="search"
					class="pl-9"
					placeholder={m.search_employees()}
					aria-label={m.search_employees()}
					bind:value={searchTerm}
					onkeydown={(event) => {
						if (event.key === 'Enter') applySearch();
					}}
					onblur={applySearch}
				>
					<Search
						class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
						aria-hidden="true"
					/>
				</Input>
			</div>

			<Filters
				{filters}
				groups={filterGroups}
				title={m.filter_employees()}
				buttonLabel={m.filters()}
				clearLabel={m.clear_filters()}
				onUpdate={normalizeDropdownFilters}
				onClear={clearFilters}
			/>
		</div>
	</div>
{/snippet}

{#snippet nameCell(row: EmployeeRow)}
	<div class="flex items-center gap-2.5">
		<span
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-brand"
			aria-hidden="true"
		>
			{getInitials(row.name)}
		</span>
		<span class="truncate font-medium whitespace-nowrap text-text">{row.name}</span>
	</div>
{/snippet}

{#snippet bsnCell(row: EmployeeRow)}
	<span class="whitespace-nowrap text-text tabular-nums">{row.maskedBsn}</span>
{/snippet}

{#snippet departmentCell(row: EmployeeRow)}
	<span class="whitespace-nowrap text-text">{row.department}</span>
{/snippet}

{#snippet locationCell(row: EmployeeRow)}
	<span class="whitespace-nowrap text-text">{row.location}</span>
{/snippet}

{#snippet contractTypeCell(row: EmployeeRow)}
	<Badge tone={contractTypeTones[row.contractType]}>{getContractTypeLabel(row.contractType)}</Badge>
{/snippet}

{#snippet contractEndDateCell(row: EmployeeRow)}
	<span class="whitespace-nowrap text-text tabular-nums">{row.contractEndDate}</span>
{/snippet}

{#snippet actionsCell(row: EmployeeRow)}
	<div class="flex justify-end">
		<!-- employeeHref() uses resolve(); the rule does not see through the helper. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={employeeHref(row.id)}
			data-sveltekit-preload-data="hover"
			class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
			title={m.view_details()}
			aria-label={m.view_details()}
		>
			<Eye class="h-4 w-4" aria-hidden="true" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</div>
{/snippet}

<section class="space-y-5">
	<PageHeader title={m.employees()} description={m.employees_description()} icon={Users}>
		{#snippet actions()}
			<Button class="gap-2" onclick={() => (showCreateEmployee = true)}>
				<Plus class="h-4 w-4" aria-hidden="true" />
				{m.new_hire()}
			</Button>
		{/snippet}
	</PageHeader>

	<CreateEmployeeForm bind:open={showCreateEmployee} onCreated={handleEmployeeCreated} />

	{#await employeesDataPromise}
		<DataTable
			{columns}
			rows={[]}
			loading
			pagination={{
				mode: 'server',
				page: currentPage,
				pageSize,
				totalCount: 0,
				onPageChange: (nextPage) => updateQuery(nextPage, { ...filters })
			}}
			rowKey="id"
			caption={m.employees()}
			toolbar={tableToolbar}
			cells={{
				name: nameCell,
				bsn: bsnCell,
				department: departmentCell,
				location: locationCell,
				contractType: contractTypeCell,
				contractEndDate: contractEndDateCell,
				actions: actionsCell
			}}
		/>
	{:then employeesData}
		{#if employeesData.loadError}
			<InlineErrorBanner
				message={employeesData.loadError}
				onRetry={() => invalidate('app:employees:list')}
			/>
		{/if}

		<DataTable
			{columns}
			rows={employeesData.employees}
			pagination={{
				mode: 'server',
				page: employeesData.pagination.page,
				pageSize: employeesData.pagination.pageSize,
				totalCount: employeesData.pagination.count,
				onPageChange: (nextPage) => updateQuery(nextPage, { ...filters })
			}}
			rowKey="id"
			caption={m.employees()}
			empty={{
				title: hasActiveFilters ? m.empty_no_results_title() : m.empty_employees_title(),
				description: hasActiveFilters
					? m.empty_no_results_description()
					: m.empty_employees_description(),
				action: {
					label: hasActiveFilters ? m.empty_no_results_action() : m.empty_employees_action(),
					onClick: hasActiveFilters ? clearFilters : () => (showCreateEmployee = true)
				}
			}}
			toolbar={tableToolbar}
			cells={{
				name: nameCell,
				bsn: bsnCell,
				department: departmentCell,
				location: locationCell,
				contractType: contractTypeCell,
				contractEndDate: contractEndDateCell,
				actions: actionsCell
			}}
		/>
	{/await}
</section>
