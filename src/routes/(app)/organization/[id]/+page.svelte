<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { afterNavigate, goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SvelteURL, SvelteURLSearchParams } from 'svelte/reactivity';
	import { Clock, Pencil, Plus, Search } from 'lucide-svelte';
	import { getLocale } from '$lib/paraglide/runtime';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import { getAuthState } from '$lib/state/auth.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import CreateLocationForm from '$lib/components/forms/CreateLocationForm.svelte';
	import EditLocationForm from '$lib/components/forms/EditLocationForm.svelte';
	import ManageShiftsForm from '$lib/components/forms/ManageShiftsForm.svelte';
	import EditOrganizationForm from '$lib/components/forms/EditOrganizationForm.svelte';
	import { getLocation } from '$lib/api/organizations';
	import type {
		GetOrganizationResponse,
		OrganizationCounts,
		OrganizationLocation
	} from '$lib/types/api';
	import { PERMISSIONS } from '$lib/config/permissions';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const organizationDataPromise = $derived.by(() => data.organizationData);
	const countsDataPromise = $derived.by(() => data.countsData);
	const locationsDataPromise = $derived.by(() => data.locationsData);
	const pageSize = $derived.by(() => data.initial.pageSize);
	const appliedSearch = $derived.by(() => (data.initial.filters.name ?? '').trim());

	const breadcrumbs = getBreadcrumbsState();
	const auth = getAuthState();
	const canUpdateOrganization = $derived(auth.hasPermission(PERMISSIONS.ORGANISATION.UPDATE));
	const canCreateLocation = $derived(auth.hasPermission(PERMISSIONS.LOCATION.CREATE));
	const canUpdateLocation = $derived(auth.hasPermission(PERMISSIONS.LOCATION.UPDATE));
	const canViewLocations = $derived(auth.hasPermission(PERMISSIONS.LOCATION.VIEW));
	const canViewShifts = $derived(auth.hasPermission(PERMISSIONS.SHIFT.VIEW));
	let showEditOrganization = $state(false);

	$effect(() => {
		const base = [
			{ label: m.breadcrumb_home(), href: resolve('/(app)/dashboard') },
			{ label: m.organizations(), href: resolve('/(app)/organization') }
		];
		breadcrumbs.items = [...base, { label: m.breadcrumb_organization_detail() }];
		organizationDataPromise.then((result) => {
			if (result.organization) {
				breadcrumbs.items = [...base, { label: result.organization.name }];
			}
		});
		return () => {
			breadcrumbs.items = [];
		};
	});

	let searchTerm = $state('');
	let showCreateLocation = $state(false);
	let showEditLocation = $state(false);
	let editLocation = $state<OrganizationLocation | null>(null);
	let isEditLoading = $state(false);
	let editLoadError = $state('');
	let locationRequestController: AbortController | null = null;
	const openCreateLocation = () => {
		if (!auth.hasPermission(PERMISSIONS.LOCATION.CREATE)) return;
		showCreateLocation = true;
	};

	const openEdit = async (id: string) => {
		if (!auth.hasPermission(PERMISSIONS.LOCATION.UPDATE)) return;
		locationRequestController?.abort();
		const controller = new AbortController();
		locationRequestController = controller;
		editLocation = null;
		editLoadError = '';
		showEditLocation = true;
		isEditLoading = true;
		try {
			const response = await getLocation(id, { signal: controller.signal });
			if (controller.signal.aborted) return;
			editLocation = response.data;
		} catch {
			if (controller.signal.aborted) return;
			editLoadError = m.failed_load_locations();
		} finally {
			if (locationRequestController === controller) {
				isEditLoading = false;
				locationRequestController = null;
			}
		}
	};

	afterNavigate(() => {
		searchTerm = appliedSearch;
	});

	const buildQuery = (pageValue: number, nameValue: string) => {
		const params = new SvelteURLSearchParams();
		params.set('page', String(pageValue));
		params.set('page_size', String(pageSize));
		if (nameValue) params.set('name', nameValue);
		return params.toString();
	};

	const updateQuery = (pageValue: number, nameValue: string) => {
		const nextQuery = buildQuery(pageValue, nameValue);
		if (page.url.searchParams.toString() === nextQuery) return;
		const organizationId = page.params.id;
		if (!organizationId) return;
		const target = new SvelteURL(page.url);
		target.pathname = resolve('/(app)/organization/[id]', { id: organizationId });
		target.search = nextQuery;
		// The URL retains the active locale while the pathname is resolved from the typed route.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(target, { replaceState: true, keepFocus: true, noScroll: true });
	};

	const applySearch = () => {
		const trimmed = searchTerm.trim();
		updateQuery(1, trimmed);
	};

	let showManageShifts = $state(false);
	let manageShiftsLocation = $state<OrganizationLocation | null>(null);
	let isManageShiftsLoading = $state(false);
	let manageShiftsLoadError = $state('');

	const openManageShifts = async (location: OrganizationLocation) => {
		if (!auth.hasPermission(PERMISSIONS.SHIFT.VIEW)) return;
		locationRequestController?.abort();
		const controller = new AbortController();
		locationRequestController = controller;
		manageShiftsLocation = null;
		manageShiftsLoadError = '';
		showManageShifts = true;
		isManageShiftsLoading = true;
		try {
			const response = await getLocation(location.id, { signal: controller.signal });
			if (controller.signal.aborted) return;
			manageShiftsLocation = response.data;
		} catch {
			if (controller.signal.aborted) return;
			manageShiftsLoadError = m.failed_load_locations();
		} finally {
			if (locationRequestController === controller) {
				isManageShiftsLoading = false;
				locationRequestController = null;
			}
		}
	};

	const resolveLocale = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');
	const formatDate = (value: string | null | undefined) => {
		if (!value) return '';
		const parsed = Date.parse(value);
		if (Number.isNaN(parsed)) return '';
		return new Intl.DateTimeFormat(resolveLocale(), {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		}).format(parsed);
	};

	const formatNumber = (value: number) => new Intl.NumberFormat(resolveLocale()).format(value);

	const invalidateLocations = () => void invalidate('app:organization:locations');
	const invalidateCountsAndLocations = () => {
		void Promise.all([
			invalidate('app:organization:detail-counts'),
			invalidate('app:organization:locations')
		]);
	};

	const streetLine = (street: string, number: string, addition: string | null | undefined) =>
		`${street ?? ''} ${number ?? ''}${addition?.trim() ?? ''}`.trim();

	const locationAddress = (row: OrganizationLocation) =>
		[
			streetLine(row.street, row.house_number, row.house_number_addition),
			[row.postal_code, row.city].filter(Boolean).join(' ')
		]
			.filter(Boolean)
			.join(', ');

	const occupancyPercent = (location: OrganizationLocation) => {
		if (!location.capacity || location.capacity <= 0) return null;
		return Math.min(100, Math.round((location.occupied / location.capacity) * 100));
	};

	type Fact = { label: string; value: string; href?: string; sub?: string };

	const detailFacts = (organization: GetOrganizationResponse): Fact[] => [
		{
			label: m.address(),
			value: streetLine(
				organization.street,
				organization.house_number,
				organization.house_number_addition
			),
			sub: [organization.postal_code, organization.city].filter(Boolean).join(' ') || undefined
		},
		{
			label: m.email(),
			value: organization.email ?? '',
			href: organization.email ? `mailto:${organization.email}` : undefined
		},
		{ label: m.kvk_label(), value: organization.kvk_number ?? '' },
		{ label: m.btw_label(), value: organization.btw_number ?? '' },
		{ label: m.incident_last_changed(), value: formatDate(organization.updated_at) }
	];

	const totalFacts = (counts: OrganizationCounts, locations: OrganizationLocation[]): Fact[] => {
		const facts: Fact[] = [
			{ label: m.locations(), value: formatNumber(counts.location_count) },
			{ label: m.organization_clients_in_care(), value: formatNumber(counts.client_count) },
			{ label: m.employees(), value: formatNumber(counts.employee_count) }
		];
		// Bed totals are only exact when every location fits on this page and no search is applied.
		if (!appliedSearch && locations.length === counts.location_count) {
			const capacity = locations.reduce((sum, l) => sum + (l.capacity ?? 0), 0);
			const available = locations.reduce((sum, l) => sum + (l.available ?? 0), 0);
			if (capacity > 0) {
				facts.push({
					label: m.organization_beds_free(),
					value: m.organization_beds_free_value({
						free: formatNumber(available),
						total: formatNumber(capacity)
					})
				});
			}
		}
		return facts;
	};
</script>

<svelte:head>
	<title>{m.breadcrumb_organization_detail()} | MaiCare</title>
</svelte:head>

{#snippet facts(rows: Fact[])}
	<dl class="divide-y divide-border/60">
		{#each rows as row (row.label)}
			<div class="grid gap-0.5 px-5 py-2.5 text-sm sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-4">
				<dt class="text-text-muted">{row.label}</dt>
				<dd class="min-w-0 break-words">
					{#if row.value && row.href}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- mailto link -->
						<a
							href={row.href}
							class="text-brand hover:underline focus-visible:underline focus-visible:outline-none"
							>{row.value}</a
						>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{:else if row.value}
						<span class="text-text">{row.value}</span>
					{:else}
						<span class="text-text-subtle">{m.not_set()}</span>
					{/if}
					{#if row.sub}<p class="text-text-muted">{row.sub}</p>{/if}
				</dd>
			</div>
		{/each}
	</dl>
{/snippet}

{#snippet locationSearch()}
	<div class="relative w-full sm:w-56">
		<Search
			class="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-text-subtle"
			aria-hidden="true"
		/>
		<input
			type="search"
			placeholder={m.search_locations_placeholder()}
			aria-label={m.search_locations_placeholder()}
			bind:value={searchTerm}
			class="h-8 w-full rounded-control border border-border bg-surface pr-2 pl-8 text-sm text-text placeholder:text-text-subtle focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
			onkeydown={(event) => {
				if (event.key === 'Enter') applySearch();
			}}
			onblur={applySearch}
		/>
	</div>
{/snippet}

{#snippet locationRow(row: OrganizationLocation)}
	{@const percent = occupancyPercent(row)}
	<li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3">
		<div class="min-w-0">
			<p class="text-sm font-medium text-text">{row.name}</p>
			<p class="text-sm text-text-muted">{locationAddress(row)}</p>
		</div>
		<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
			{#if row.capacity}
				<div class="flex items-center gap-2 text-sm">
					<div
						class="h-1.5 w-24 overflow-hidden rounded-full bg-border/60"
						role="progressbar"
						aria-label={m.occupancy()}
						aria-valuemin={0}
						aria-valuemax={row.capacity}
						aria-valuenow={row.occupied}
					>
						<div class="h-full rounded-full bg-brand" style="width:{percent ?? 0}%"></div>
					</div>
					<span class="text-text-muted tabular-nums"
						>{m.organization_beds_used({
							used: formatNumber(row.occupied),
							total: formatNumber(row.capacity)
						})}</span
					>
				</div>
			{:else}
				<span class="text-sm text-text-subtle">{m.organization_no_capacity()}</span>
			{/if}
			{#if canViewShifts || canUpdateLocation}
				<div class="flex gap-1">
					{#if canViewShifts}
						<Button
							variant="ghost"
							size="sm"
							onclick={() => openManageShifts(row)}
							aria-label={`${m.manage_shifts()}: ${row.name}`}
						>
							<Clock class="h-4 w-4" aria-hidden="true" />
							{m.organization_shifts()}
						</Button>
					{/if}
					{#if canUpdateLocation}
						<Button
							variant="ghost"
							size="sm"
							onclick={() => openEdit(row.id)}
							aria-label={`${m.edit_location()}: ${row.name}`}
						>
							<Pencil class="h-4 w-4" aria-hidden="true" />
							{m.edit()}
						</Button>
					{/if}
				</div>
			{/if}
		</div>
	</li>
{/snippet}

<section class="space-y-6 pb-12">
	{#await organizationDataPromise}
		<div class="space-y-2" aria-busy="true">
			<div class="h-7 w-64 max-w-full animate-pulse rounded bg-border/70"></div>
			<div class="h-4 w-80 max-w-full animate-pulse rounded bg-border/70"></div>
		</div>
	{:then organizationData}
		{#if organizationData.loadError}
			<InlineErrorBanner
				message={organizationData.loadError}
				onRetry={() => invalidate('app:organization:detail')}
			/>
		{/if}

		{#if organizationData.organization}
			{@const organization = organizationData.organization}

			<header class="flex flex-wrap items-start justify-between gap-3">
				<div class="min-w-0">
					<h1 class="text-xl font-semibold text-text">{organization.name}</h1>
					{#await countsDataPromise then countsData}
						<p class="mt-0.5 text-sm text-text-muted">
							{[
								organization.city,
								countsData.loadError
									? ''
									: m.organization_summary({
											locations: countsData.counts.location_count,
											employees: countsData.counts.employee_count,
											clients: countsData.counts.client_count
										})
							]
								.filter(Boolean)
								.join(' · ')}
						</p>
					{/await}
				</div>
				<div class="flex flex-wrap gap-2">
					{#if canUpdateOrganization}
						<Button variant="secondary" size="sm" onclick={() => (showEditOrganization = true)}>
							<Pencil class="h-4 w-4" aria-hidden="true" />
							{m.organization_edit()}
						</Button>
					{/if}
					{#if canCreateLocation}
						<Button size="sm" onclick={openCreateLocation}>
							<Plus class="h-4 w-4" aria-hidden="true" />
							{m.add_location()}
						</Button>
					{/if}
				</div>
			</header>

			{#if canUpdateOrganization && showEditOrganization}
				<EditOrganizationForm
					bind:open={showEditOrganization}
					{organization}
					onClose={() => (showEditOrganization = false)}
					onUpdated={() => {
						showEditOrganization = false;
						void invalidate('app:organization:detail');
					}}
				/>
			{/if}

			<CreateLocationForm
				bind:open={showCreateLocation}
				organizationId={organization.id}
				onCreated={invalidateCountsAndLocations}
			/>
			{#if showEditLocation}
				{#key editLocation?.id ?? 'loading'}
					<EditLocationForm
						bind:open={showEditLocation}
						location={editLocation}
						isFetching={isEditLoading}
						loadErrorMessage={editLoadError}
						onUpdated={invalidateCountsAndLocations}
					/>
				{/key}
			{/if}
			{#if showManageShifts}
				{#key manageShiftsLocation?.id ?? 'loading'}
					<ManageShiftsForm
						bind:open={showManageShifts}
						location={manageShiftsLocation}
						isFetching={isManageShiftsLoading}
						loadErrorMessage={manageShiftsLoadError}
						onUpdated={invalidateLocations}
					/>
				{/key}
			{/if}

			<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
				{#if canViewLocations}
					{#await locationsDataPromise}
						<Card title={m.locations()} actions={locationSearch} padding="none">
							<div class="space-y-3 px-5 py-4" aria-busy="true">
								{#each [1, 2] as item (item)}
									<div class="h-10 animate-pulse rounded bg-border/60"></div>
								{/each}
							</div>
						</Card>
					{:then locationsData}
						<Card
							title={m.locations()}
							count={locationsData.pagination.count}
							actions={locationSearch}
							padding="none"
						>
							{#if locationsData.loadError}
								<div class="p-4">
									<InlineErrorBanner
										message={locationsData.loadError}
										onRetry={() => invalidate('app:organization:locations')}
									/>
								</div>
							{:else if locationsData.locations.length === 0}
								<p class="px-5 py-6 text-center text-sm text-text-muted">
									{appliedSearch
										? m.organization_no_locations_found()
										: m.organization_no_locations()}
								</p>
							{:else}
								<ul class="divide-y divide-border/60">
									{#each locationsData.locations as row (row.id)}
										{@render locationRow(row)}
									{/each}
								</ul>
							{/if}
							{#if locationsData.pagination.count > locationsData.pagination.pageSize}
								<div class="border-t border-border/60 px-5 py-2">
									<Pagination
										currentPage={locationsData.pagination.page}
										pageSize={locationsData.pagination.pageSize}
										totalCount={locationsData.pagination.count}
										onPageChange={(nextPage) => updateQuery(nextPage, appliedSearch)}
									/>
								</div>
							{/if}
						</Card>
					{/await}
				{:else}
					<div></div>
				{/if}

				<div class="space-y-6">
					<Card title={m.details()} padding="none">{@render facts(detailFacts(organization))}</Card>
					{#await Promise.all( [countsDataPromise, locationsDataPromise] ) then [countsData, locationsData]}
						{#if !countsData.loadError}
							<Card title={m.organization_totals()} padding="none">
								{@render facts(totalFacts(countsData.counts, locationsData.locations))}
							</Card>
						{/if}
					{/await}
				</div>
			</div>
		{:else if !organizationData.loadError}
			<p class="text-sm text-text-muted">{m.organization_not_available()}</p>
		{/if}
	{/await}
</section>
