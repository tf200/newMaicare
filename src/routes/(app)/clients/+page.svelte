<script lang="ts">
	import {
		UsersRound,
		Search,
		Eye,
		Target,
		AlertTriangle,
		Building2,
		Activity,
		Clock
	} from 'lucide-svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { localizeHref } from '$lib/paraglide/runtime';
	import { m } from '$lib/paraglide/messages';
	import DataTable, { type DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import SegmentedControl, { type FilterPill } from '$lib/components/ui/SegmentedControl.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import Combobox from '$lib/components/ui/Combobox.svelte';
	import { listLocations } from '$lib/api/locations';
	import type { ClientStatus, OrganizationLocation } from '$lib/types/api';
	import type {
		ClientsFilters,
		ClientsLoadResult,
		ClientsRow,
		ClientStatusCountsLoadResult
	} from './+page';

	let { data } = $props<{
		data: {
			initial: {
				page: number;
				pageSize: number;
				filters: ClientsFilters;
			};
			clientsData: Promise<ClientsLoadResult>;
			countsData: Promise<ClientStatusCountsLoadResult>;
		};
	}>();

	const clientsDataPromise = $derived(data.clientsData);
	const countsDataPromise = $derived(data.countsData);
	const initial = $derived(data.initial);
	const currentPage = $derived(initial.page);
	const pageSize = $derived(initial.pageSize);

	const appliedSearch = $derived((initial.filters.search ?? '').trim());
	const appliedStatus = $derived((initial.filters.status ?? '') as ClientStatus | '');
	const appliedLocationId = $derived((initial.filters.locationId ?? '').trim());

	// Follows the URL, but the location filter can overwrite it until the next navigation.
	let selectedLocationId = $derived(appliedLocationId);

	$effect(() => {
		// Only trigger update if the user changed the selection in the UI
		if (selectedLocationId !== appliedLocationId) {
			applyLocation(selectedLocationId);
		}
	});

	const columns: DataTableColumn[] = [
		{ key: 'client', label: m.client(), headerClass: 'pl-[52px]' },
		{ key: 'bsn', label: m.bsn(), width: '120px' },
		{ key: 'fileNumber', label: m.file_number_label(), width: '120px' },
		{ key: 'status', label: m.status(), width: '170px' },
		{ key: 'careType', label: m.care_type(), width: '160px' },
		{ key: 'locationName', label: m.location(), width: '140px' },
		{ key: 'metrics', label: m.goals_risks(), width: '120px', numeric: true },
		{ key: 'actions', label: '', align: 'right', width: '52px' }
	];

	// Care types come as snake_case keys; show them in sentence case ("training_center" -> "Training center").
	const formatCareType = (value: string) => {
		if (value === '—') return value;
		const text = value.replaceAll('_', ' ');
		return text.charAt(0).toUpperCase() + text.slice(1);
	};

	const initials = (row: ClientsRow) =>
		`${row.firstName?.charAt(0) ?? ''}${row.lastName?.charAt(0) ?? ''}`.toUpperCase();

	const statusMeta: Record<ClientStatus, { label: string; tone: BadgeTone }> = {
		in_care: { label: m.status_in_care(), tone: 'success' },
		on_waiting_list: { label: m.status_waiting_list(), tone: 'warning' },
		scheduled_in_care: { label: m.status_scheduled_in_care(), tone: 'info' },
		scheduled_out_of_care: { label: m.status_scheduled_out_of_care(), tone: 'error' },
		out_of_care: { label: m.status_out_of_care(), tone: 'neutral' }
	};

	const statusFilterPills: FilterPill[] = [
		{ id: '', label: m.all() },
		{ id: 'in_care', label: m.status_in_care(), color: 'success' },
		{ id: 'on_waiting_list', label: m.status_waiting_list(), color: 'warning' },
		{ id: 'scheduled_in_care', label: m.status_scheduled_in_care(), color: 'info' },
		{ id: 'scheduled_out_of_care', label: m.status_scheduled_out_of_care(), color: 'error' },
		{ id: 'out_of_care', label: m.status_out_of_care(), color: 'neutral' }
	];

	const buildQuery = (
		pageValue: number,
		searchValue: string,
		statusValue: ClientStatus | '',
		locationIdValue: string
	) => {
		// A plain builder for the query string, not reactive state.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const params = new URLSearchParams();
		params.set('page', String(pageValue));
		params.set('page_size', String(pageSize));

		if (searchValue) params.set('search', searchValue);
		if (statusValue) params.set('status', statusValue);
		if (locationIdValue) params.set('location_id', locationIdValue);

		return params.toString();
	};

	const updateQuery = (
		pageValue: number,
		searchValue: string,
		statusValue: ClientStatus | '',
		locationIdValue: string
	) => {
		const nextQuery = buildQuery(pageValue, searchValue, statusValue, locationIdValue);
		if (page.url.searchParams.toString() === nextQuery) return;
		const pathname = localizeHref(resolve('/(app)/clients'));
		// The pathname is already produced by resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(`${pathname}?${nextQuery}`, { replaceState: true, keepFocus: true, noScroll: true });
	};

	const applySearch = (searchValue: string) => {
		updateQuery(1, searchValue.trim(), appliedStatus, appliedLocationId);
	};

	const applyStatus = (status: ClientStatus | '') => {
		updateQuery(1, appliedSearch, status, appliedLocationId);
	};

	const applyLocation = (locationId: string) => {
		updateQuery(1, appliedSearch, appliedStatus, locationId.trim());
	};

	const clientHref = (id: string) => localizeHref(resolve('/(app)/clients/[id]', { id }));

	const openClientDetail = (row: ClientsRow) => {
		// clientHref() is built with resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(clientHref(row.id));
	};
</script>

<svelte:head>
	<title>{m.clients_page_title()}</title>
</svelte:head>

{#snippet locationItem(option: OrganizationLocation)}
	<div class="flex flex-col py-0.5">
		<span class="font-medium text-text">{option.name}</span>
		<div class="flex flex-col gap-0.5 text-xs text-text-muted">
			<span>{option.street} {option.house_number}, {option.city}</span>
			<span class={option.available > 0 ? 'text-success-strong' : 'text-error-strong'}>
				{m.spots_available({ count: option.available })}
			</span>
		</div>
	</div>
{/snippet}

{#snippet tableToolbar()}
	<div class="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		<SegmentedControl
			pills={statusFilterPills}
			activeId={appliedStatus}
			onSelect={(id) => applyStatus(id as ClientStatus | '')}
		/>

		<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
			<div class="w-full sm:w-60">
				<Input
					type="search"
					class="pl-9"
					placeholder={m.search_clients()}
					aria-label={m.search_clients()}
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

			<div class="w-full sm:w-60">
				<Combobox
					bind:value={selectedLocationId}
					loadOptions={async (query) => {
						const res = await listLocations({ search: query, pageSize: 20 });
						return res.data.results;
					}}
					labelFn={(loc) => loc.name}
					valueFn={(loc) => loc.id}
					item={locationItem}
					placeholder={m.all_locations()}
					searchPlaceholder={m.search_locations_placeholder()}
				/>
			</div>
		</div>
	</div>
{/snippet}

{#snippet clientCell(row: ClientsRow)}
	<div class="flex items-center gap-2.5">
		<span
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-brand"
			aria-hidden="true"
		>
			{initials(row)}
		</span>
		<span class="truncate font-medium whitespace-nowrap text-text">
			{row.firstName}
			{row.lastName}
		</span>
	</div>
{/snippet}

{#snippet bsnCell(row: ClientsRow)}
	<span class="text-text tabular-nums">{row.bsn || '—'}</span>
{/snippet}

{#snippet fileNumberCell(row: ClientsRow)}
	<span class="whitespace-nowrap text-text tabular-nums">{row.fileNumber || '—'}</span>
{/snippet}

{#snippet statusCell(row: ClientsRow)}
	{@const meta = statusMeta[row.status]}
	<Badge tone={meta.tone} dot>{meta.label}</Badge>
{/snippet}

{#snippet careTypeCell(row: ClientsRow)}
	<span class="whitespace-nowrap text-text">{formatCareType(row.careType)}</span>
{/snippet}

{#snippet locationCell(row: ClientsRow)}
	<span class="whitespace-nowrap text-text">{row.locationName}</span>
{/snippet}

{#snippet metricsCell(row: ClientsRow)}
	<div class="inline-flex items-center gap-3 tabular-nums">
		<span class="inline-flex items-center gap-1 text-text-muted" title={m.goals()}>
			<Target class="h-3.5 w-3.5" aria-hidden="true" />
			{row.goalsCount}
		</span>
		<span
			class="inline-flex items-center gap-1 {row.riskCount > 0
				? 'font-medium text-error-strong'
				: 'text-text-muted'}"
			title={m.risk()}
		>
			<AlertTriangle class="h-3.5 w-3.5" aria-hidden="true" />
			{row.riskCount}
		</span>
	</div>
{/snippet}

{#snippet actionsCell(row: ClientsRow)}
	<div class="flex justify-end">
		<!-- clientHref() uses resolve(); the rule does not see through the helper. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={clientHref(row.id)}
			class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-bg hover:text-text"
			title={m.view_details()}
			aria-label={m.view_details()}
		>
			<Eye class="h-4 w-4" />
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
	<PageHeader title={m.clients()} description={m.client_index_description()} icon={UsersRound} />

	{#await clientsDataPromise}
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
			{#each [1, 2, 3, 4] as i (i)}
				{@render statSkeleton()}
			{/each}
		</div>

		<DataTable
			{columns}
			rows={[]}
			loading
			{currentPage}
			{pageSize}
			totalCount={0}
			onPageChange={(nextPage) =>
				updateQuery(nextPage, appliedSearch, appliedStatus, appliedLocationId)}
			onRowClick={openClientDetail}
			rowKey="id"
			caption={m.clients()}
			toolbar={tableToolbar}
			cells={{
				client: clientCell,
				bsn: bsnCell,
				fileNumber: fileNumberCell,
				status: statusCell,
				careType: careTypeCell,
				locationName: locationCell,
				metrics: metricsCell,
				actions: actionsCell
			}}
		/>
	{:then clientsData}
		{#if clientsData.loadError}
			<InlineErrorBanner message={clientsData.loadError} onRetry={() => invalidateAll()} />
		{:else}
			<!-- One error banner per page: the counts error only shows when the list itself loaded. -->
			{#await countsDataPromise then countsData}
				{#if countsData.loadError}
					<InlineErrorBanner message={countsData.loadError} onRetry={() => invalidateAll()} />
				{/if}
			{/await}
		{/if}

		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
			<StatCard
				label={m.total_clients()}
				value={clientsData.stats.total}
				description={m.total_clients_description()}
				icon={Activity}
			/>

			{#await countsDataPromise}
				{#each [1, 2, 3] as i (i)}
					{@render statSkeleton()}
				{/each}
			{:then countsData}
				<StatCard
					label={m.in_or_scheduled_in_care()}
					value={countsData.counts.clientsInOrScheduledInCare}
					description={m.in_or_scheduled_in_care_description()}
					icon={UsersRound}
					color="emerald"
					valueAccent={false}
				/>
				<StatCard
					label={m.waiting_list()}
					value={countsData.counts.clientsOnWaitingList}
					description={m.waiting_list_description()}
					icon={Clock}
					color="amber"
					valueAccent={false}
				/>
				<StatCard
					label={m.out_or_scheduled_out()}
					value={countsData.counts.clientsOutOrScheduledOutOfCare}
					description={m.out_or_scheduled_out_description()}
					icon={Building2}
					color="slate"
					valueAccent={false}
				/>
			{/await}
		</div>

		<DataTable
			{columns}
			rows={clientsData.rows}
			currentPage={clientsData.pagination.page}
			pageSize={clientsData.pagination.pageSize}
			totalCount={clientsData.pagination.count}
			onPageChange={(nextPage) =>
				updateQuery(nextPage, appliedSearch, appliedStatus, appliedLocationId)}
			onRowClick={openClientDetail}
			rowKey="id"
			caption={m.clients()}
			emptyTitle={appliedSearch || appliedStatus || appliedLocationId
				? m.empty_no_results_title()
				: m.empty_clients_title()}
			emptyDescription={appliedSearch || appliedStatus || appliedLocationId
				? m.empty_no_results_description()
				: m.empty_clients_description()}
			emptyActionLabel={appliedSearch || appliedStatus || appliedLocationId
				? m.empty_no_results_action()
				: m.empty_clients_action()}
			emptyAction={appliedSearch || appliedStatus || appliedLocationId
				? () => updateQuery(1, '', '', '')
				: undefined}
			toolbar={tableToolbar}
			cells={{
				client: clientCell,
				bsn: bsnCell,
				fileNumber: fileNumberCell,
				status: statusCell,
				careType: careTypeCell,
				locationName: locationCell,
				metrics: metricsCell,
				actions: actionsCell
			}}
		/>
	{/await}
</section>
