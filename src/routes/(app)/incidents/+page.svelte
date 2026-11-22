<script lang="ts">
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import {
		AlertCircle,
		Activity,
		Search,
		Calendar,
		Clock,
		Eye,
		BadgeAlert,
		Plus
	} from 'lucide-svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import DataTable, { type DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import SegmentedControl, { type FilterPill } from '$lib/components/ui/SegmentedControl.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import PermissionGuard from '$lib/components/ui/PermissionGuard.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import CreateIncidentForm from '$lib/components/forms/CreateIncidentForm.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import type { PageProps } from './$types';
	import type { Incident, IncidentSeverity, IncidentType } from '$lib/types/incidents';
	import type { IncidentFilters } from './+page';
	import { m } from '$lib/paraglide/messages';
	import { getLocale, localizeHref } from '$lib/paraglide/runtime';

	let { data }: PageProps = $props();

	const incidentsDataPromise = $derived.by(() => data.incidentsData);
	const countsDataPromise = $derived.by(() => data.countsData);
	const initial = $derived.by(() => data.initial);
	const currentPage = $derived.by(() => initial.page);
	const pageSize = $derived.by(() => initial.pageSize);
	const confirmedFilter = $derived.by(() => initial.filters.isConfirmed);
	const appliedSearch = $derived.by(() => initial.filters.search);
	let showCreateIncident = $state(false);

	const normalizeSearch = (value: string) => value.trim().slice(0, 120);

	const typeLabels: Record<IncidentType, string> = {
		passing_away: m.passing_away(),
		self_harm: m.self_harm(),
		violence: m.violence(),
		fire_water_damage: m.fire_water_damage(),
		accident: m.accident(),
		client_absence: m.client_absence(),
		medicines: m.medicines(),
		organization: m.organization(),
		use_prohibited_substances: m.use_prohibited_substances(),
		other: m.other()
	};

	const severityLabels: Record<IncidentSeverity, string> = {
		near_incident: m.near_incident(),
		less_serious: m.less_serious(),
		serious: m.serious(),
		fatal: m.fatal()
	};

	// Severity reads as a scale: the worse it is, the stronger the tone.
	const severityTones: Record<IncidentSeverity, BadgeTone> = {
		near_incident: 'neutral',
		less_serious: 'info',
		serious: 'warning',
		fatal: 'error'
	};

	const confirmedFilterPills: FilterPill[] = [
		{ id: '', label: m.all() },
		{ id: 'true', label: m.confirmed(), color: 'success' },
		{ id: 'false', label: m.pending(), color: 'warning' }
	];

	const columns: DataTableColumn[] = [
		{ key: 'client', label: m.client(), headerClass: 'pl-[52px]' },
		{ key: 'bsn', label: m.bsn(), width: '120px' },
		{ key: 'type', label: m.type() },
		{ key: 'severity', label: m.severity(), width: '150px' },
		{ key: 'location', label: m.location() },
		{ key: 'employee', label: m.employee() },
		{ key: 'date', label: m.occurred_at() },
		{ key: 'status', label: m.status(), width: '130px' },
		{ key: 'actions', label: '', align: 'right', width: '52px' }
	];

	const initials = (row: Incident) =>
		`${row.clientFirstName?.charAt(0) ?? ''}${row.clientLastName?.charAt(0) ?? ''}`.toUpperCase();

	const formatDate = (dateStr: string) => {
		if (!dateStr) return m.not_available_short();
		const date = new Date(dateStr);
		if (Number.isNaN(date.getTime())) return m.not_available_short();
		return date.toLocaleDateString(getLocale() === 'nl' ? 'nl-NL' : 'en-GB', {
			day: 'numeric',
			month: 'short',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	};

	const getClientBsn = (row: Incident) => row.clientBsnNumber ?? m.not_available_short();

	const buildQuery = (
		pageValue: number,
		status: IncidentFilters['isConfirmed'],
		search: string
	) => {
		const params = new SvelteURLSearchParams();
		params.set('page', String(pageValue));
		params.set('page_size', String(pageSize));
		if (status) params.set('is_confirmed', status);
		const normalizedSearch = normalizeSearch(search);
		if (normalizedSearch) params.set('search', normalizedSearch);
		return params.toString();
	};

	const updateQuery = (
		pageValue: number,
		status: IncidentFilters['isConfirmed'],
		search: string
	) => {
		const nextQuery = buildQuery(pageValue, status, search);
		if (page.url.searchParams.toString() === nextQuery) return;
		const pathname = localizeHref(resolve('/(app)/incidents'));
		// The pathname is already produced by resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(`${pathname}?${nextQuery}`, { replaceState: true, keepFocus: true, noScroll: true });
	};

	const setStatusFilter = (status: string) => {
		const nextStatus: IncidentFilters['isConfirmed'] =
			status === 'true' || status === 'false' ? status : '';
		updateQuery(1, nextStatus, appliedSearch);
	};

	const applySearch = (search: string) => {
		updateQuery(1, confirmedFilter, normalizeSearch(search));
	};

	const incidentHref = (id: string) => localizeHref(resolve('/(app)/incidents/[id]', { id }));

	const handleIncidentCreated = async () => {
		showCreateIncident = false;
		await Promise.all([invalidate('app:incidents:list'), invalidate('app:incidents:counts')]);
	};
</script>

<svelte:head>
	<title>{m.incidents_page_title()}</title>
</svelte:head>

{#snippet clientCell(row: Incident)}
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

{#snippet bsnCell(row: Incident)}
	<span class="text-text tabular-nums">{getClientBsn(row)}</span>
{/snippet}

{#snippet typeCell(row: Incident)}
	<span
		class="block max-w-[140px] truncate whitespace-nowrap text-text"
		title={typeLabels[row.incidentType]}
	>
		{typeLabels[row.incidentType]}
	</span>
{/snippet}

{#snippet severityCell(row: Incident)}
	<Badge tone={severityTones[row.severity]} dot>{severityLabels[row.severity]}</Badge>
{/snippet}

{#snippet locationCell(row: Incident)}
	<span class="whitespace-nowrap text-text">{row.locationName}</span>
{/snippet}

{#snippet employeeCell(row: Incident)}
	<span class="whitespace-nowrap text-text">{row.employeeFirstName} {row.employeeLastName}</span>
{/snippet}

{#snippet dateCell(row: Incident)}
	<span class="whitespace-nowrap text-text tabular-nums">{formatDate(row.occurredAt)}</span>
{/snippet}

{#snippet statusCell(row: Incident)}
	{#if row.isConfirmed}
		<Badge tone="success" dot>{m.confirmed()}</Badge>
	{:else}
		<Badge tone="warning" dot>{m.pending()}</Badge>
	{/if}
{/snippet}

{#snippet actionCell(row: Incident)}
	<div class="flex justify-end">
		<!-- incidentHref() uses resolve(); the rule does not see through the helper. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={incidentHref(row.id)}
			class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
			title={m.view_details()}
			aria-label={m.view_details()}
			data-sveltekit-preload-data="hover"
		>
			<Eye aria-hidden="true" class="h-4 w-4" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</div>
{/snippet}

{#snippet tableToolbar()}
	<div class="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		<SegmentedControl
			pills={confirmedFilterPills}
			activeId={confirmedFilter}
			onSelect={setStatusFilter}
		/>

		<div class="w-full sm:w-72">
			<Input
				type="search"
				class="pl-9"
				placeholder={m.search_client_name_placeholder()}
				aria-label={m.search_incidents()}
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
					aria-hidden="true"
					class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
				/>
			</Input>
		</div>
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
		title={m.incidents()}
		description={m.incidents_header_description()}
		icon={AlertCircle}
	>
		{#snippet actions()}
			<PermissionGuard permission={PERMISSIONS.CLIENT.INCIDENT_CREATE}>
				<Button variant="primary" onclick={() => (showCreateIncident = true)}>
					<Plus aria-hidden="true" class="h-4 w-4" />
					{m.create_incident()}
				</Button>
			</PermissionGuard>
		{/snippet}
	</PageHeader>

	<!-- One error banner per page: the list error wins; the counts error shows only when the list loaded. -->
	{#await incidentsDataPromise then incidentsData}
		{#if incidentsData.loadError}
			<InlineErrorBanner
				message={incidentsData.loadError}
				onRetry={() => invalidate('app:incidents:list')}
			/>
		{:else}
			{#await countsDataPromise then countsData}
				{#if countsData.loadError}
					<InlineErrorBanner
						message={countsData.loadError}
						onRetry={() => invalidate('app:incidents:counts')}
					/>
				{/if}
			{/await}
		{/if}
	{/await}

	<PermissionGuard permission={PERMISSIONS.CLIENT.INCIDENT_CREATE}>
		<CreateIncidentForm bind:open={showCreateIncident} onCreated={handleIncidentCreated} />
	</PermissionGuard>

	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		{#await incidentsDataPromise}
			{@render statSkeleton()}
		{:then incidentsData}
			{#if !incidentsData.loadError}
				<StatCard
					label={m.matching_incidents()}
					value={incidentsData.pagination.count}
					description={m.registered_in_system()}
					icon={Activity}
					color="brand"
				/>
			{/if}
		{/await}

		{#await countsDataPromise}
			{#each [1, 2, 3] as item (item)}
				{@render statSkeleton()}
			{/each}
		{:then countsData}
			{#if !countsData.loadError}
				<StatCard
					label={m.serious_fatal()}
					value={countsData.counts.seriousFatal}
					description={m.requires_immediate_attention()}
					icon={BadgeAlert}
					color="rose"
				/>
				<StatCard
					label={m.pending_confirmation()}
					value={countsData.counts.pendingConfirmation}
					description={m.awaiting_supervisor_review()}
					icon={Clock}
					color="amber"
				/>
				<StatCard
					label={m.past_24_hours()}
					value={countsData.counts.past24h}
					description={m.incidents_last_day()}
					icon={Calendar}
					color="secondary"
				/>
			{/if}
		{/await}
	</div>

	{#await incidentsDataPromise}
		<DataTable
			{columns}
			rows={[]}
			loading
			pagination={{
				mode: 'server',
				page: currentPage,
				pageSize,
				totalCount: 0,
				onPageChange: (nextPage) => updateQuery(nextPage, confirmedFilter, appliedSearch)
			}}
			caption={m.recent_incidents_title()}
			toolbar={tableToolbar}
			rowKey="id"
			empty={{ title: m.no_incidents(), description: m.no_incidents_description() }}
			cells={{
				client: clientCell,
				bsn: bsnCell,
				type: typeCell,
				severity: severityCell,
				location: locationCell,
				employee: employeeCell,
				date: dateCell,
				status: statusCell,
				actions: actionCell
			}}
		/>
	{:then incidentsData}
		<DataTable
			{columns}
			rows={incidentsData.incidents}
			pagination={{
				mode: 'server',
				page: incidentsData.pagination.page,
				pageSize: incidentsData.pagination.pageSize,
				totalCount: incidentsData.pagination.count,
				onPageChange: (nextPage) => updateQuery(nextPage, confirmedFilter, appliedSearch)
			}}
			caption={m.recent_incidents_title()}
			toolbar={tableToolbar}
			rowKey="id"
			empty={{ title: m.no_incidents(), description: m.no_incidents_description() }}
			cells={{
				client: clientCell,
				bsn: bsnCell,
				type: typeCell,
				severity: severityCell,
				location: locationCell,
				employee: employeeCell,
				date: dateCell,
				status: statusCell,
				actions: actionCell
			}}
		/>
	{/await}
</section>
