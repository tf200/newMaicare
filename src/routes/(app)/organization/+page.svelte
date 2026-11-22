<script lang="ts">
	import { Building2, Eye, Pencil, Plus, Search, MapPin, Users } from 'lucide-svelte';
	import { afterNavigate, goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { localizeHref } from '$lib/paraglide/runtime';
	import DataTable, { type DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import PermissionGuard from '$lib/components/ui/PermissionGuard.svelte';
	import CreateOrganizationForm from '$lib/components/forms/CreateOrganizationForm.svelte';
	import EditOrganizationForm from '$lib/components/forms/EditOrganizationForm.svelte';
	import { getOrganization } from '$lib/api/organizations';
	import type { GetOrganizationResponse } from '$lib/types/api';
	import type { OrganizationLoadResult } from './+page';
	import type { OrganizationCountsLoadResult } from './+layout';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { m } from '$lib/paraglide/messages';

	let { data } = $props<{
		data: {
			initial: {
				page: number;
				pageSize: number;
				filters: { name: string };
			};
			organizationsData: Promise<OrganizationLoadResult>;
			countsData: Promise<OrganizationCountsLoadResult>;
		};
	}>();
	type OrganizationRow = OrganizationLoadResult['organisations'][number];

	let showCreateOrg = $state(false);
	let showEditOrg = $state(false);
	let editOrganization = $state<GetOrganizationResponse | null>(null);
	let isEditLoading = $state(false);
	let editLoadError = $state('');
	let editRequestController: AbortController | null = null;

	const columns: DataTableColumn[] = [
		{ key: 'name', label: m.organization() },
		{ key: 'address', label: m.address() },
		{ key: 'city', label: m.city() },
		{ key: 'email', label: m.email() },
		{ key: 'kvkNumber', label: m.kvk_label(), width: '120px' },
		{ key: 'btwNumber', label: m.btw_label(), width: '150px' },
		{ key: 'locationCount', label: m.locations(), width: '100px', numeric: true },
		{ key: 'actions', label: '', align: 'right', width: '80px' }
	];

	const organizationsDataPromise = $derived.by(() => data.organizationsData);
	const countsDataPromise = $derived.by(() => data.countsData);
	const currentPage = $derived.by(() => data.initial.page);
	const pageSize = $derived.by(() => data.initial.pageSize);
	const appliedSearch = $derived.by(() => (data.initial.filters.name ?? '').trim());
	let searchTerm = $state('');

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
		const pathname = localizeHref(resolve('/(app)/organization'));
		// The pathname is already produced by resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(`${pathname}?${nextQuery}`, { replaceState: true, keepFocus: true, noScroll: true });
	};

	const applySearch = () => {
		const trimmed = searchTerm.trim();
		updateQuery(1, trimmed);
	};

	const openEdit = async (id: string) => {
		editRequestController?.abort();
		const controller = new AbortController();
		editRequestController = controller;
		editOrganization = null;
		editLoadError = '';
		showEditOrg = true;
		isEditLoading = true;
		try {
			const response = await getOrganization(id, { signal: controller.signal });
			if (controller.signal.aborted) return;
			editOrganization = {
				...response.data,
				house_number_addition: response.data.house_number_addition ?? '',
				email: response.data.email ?? '',
				kvk_number: response.data.kvk_number ?? '',
				btw_number: response.data.btw_number ?? ''
			};
		} catch {
			if (controller.signal.aborted) return;
			editLoadError = m.failed_load_organization();
		} finally {
			if (editRequestController === controller) {
				isEditLoading = false;
				editRequestController = null;
			}
		}
	};

	const closeEdit = () => {
		editRequestController?.abort();
		editRequestController = null;
		isEditLoading = false;
	};

	const invalidateOrganizationData = () => {
		void invalidate('app:organization:list');
	};

	const formatOptional = (value: string | null, fallback = '—') =>
		value && value.trim().length > 0 ? value : fallback;

	const formatAddress = (org: OrganizationRow) => {
		const addition = org.houseNumberAddition?.trim() ?? '';
		const suffix = addition.length > 0 ? addition : '';
		return `${org.street} ${org.houseNumber}${suffix}`.trim();
	};

	const formatCity = (org: OrganizationRow) => `${org.postalCode} ${org.city}`.trim();

	const organizationHref = (id: string) =>
		localizeHref(resolve('/(app)/organization/[id]', { id }));
</script>

<svelte:head>
	<title>{m.organization()} | MaiCare</title>
</svelte:head>

{#snippet tableToolbar()}
	<div class="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-end">
		<div class="w-full sm:w-60">
			<Input
				type="search"
				class="pl-9"
				placeholder={m.search_placeholder_short()}
				aria-label={m.search_organizations()}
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
	</div>
{/snippet}

{#snippet nameCell(row: OrganizationRow)}
	<span
		class="block max-w-[220px] truncate font-medium whitespace-nowrap text-text"
		title={row.name}>{row.name}</span
	>
{/snippet}

{#snippet addressCell(row: OrganizationRow)}
	<span class="whitespace-nowrap text-text">{formatAddress(row)}</span>
{/snippet}

{#snippet cityCell(row: OrganizationRow)}
	<span class="whitespace-nowrap text-text">{formatCity(row)}</span>
{/snippet}

{#snippet emailCell(row: OrganizationRow)}
	<span
		class="block max-w-[200px] truncate whitespace-nowrap {row.email
			? 'text-text'
			: 'text-text-subtle'}"
		title={row.email || undefined}
	>
		{formatOptional(row.email)}
	</span>
{/snippet}

{#snippet kvkNumberCell(row: OrganizationRow)}
	<span class="whitespace-nowrap tabular-nums {row.kvkNumber ? 'text-text' : 'text-text-subtle'}">
		{formatOptional(row.kvkNumber)}
	</span>
{/snippet}

{#snippet btwNumberCell(row: OrganizationRow)}
	<span class="whitespace-nowrap tabular-nums {row.btwNumber ? 'text-text' : 'text-text-subtle'}">
		{formatOptional(row.btwNumber)}
	</span>
{/snippet}

{#snippet locationCountCell(row: OrganizationRow)}
	<span class="text-text tabular-nums">{row.locationCount}</span>
{/snippet}

{#snippet actionsCell(row: OrganizationRow)}
	<div class="flex justify-end gap-1">
		<!-- organizationHref() uses resolve(); the rule does not see through the helper. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={organizationHref(row.id)}
			class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
			title={m.view_organization()}
			aria-label={m.view_organization()}
		>
			<Eye class="h-4 w-4" aria-hidden="true" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
		<PermissionGuard permission={PERMISSIONS.ORGANISATION.UPDATE}>
			<button
				type="button"
				class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
				onclick={() => openEdit(row.id)}
				title={m.edit_organization()}
				aria-label={m.edit_organization()}
			>
				<Pencil class="h-4 w-4" aria-hidden="true" />
			</button>
		</PermissionGuard>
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
		title={m.organizations()}
		description={m.organizations_description()}
		icon={Building2}
	>
		{#snippet actions()}
			<PermissionGuard permission={PERMISSIONS.ORGANISATION.CREATE}>
				<Button onclick={() => (showCreateOrg = true)}>
					<Plus class="h-4 w-4" aria-hidden="true" />
					{m.add_organization()}
				</Button>
			</PermissionGuard>
		{/snippet}
	</PageHeader>

	<!-- One error banner per page: the list error wins; the counts error shows only when the list loaded. -->
	{#await organizationsDataPromise then organizationsData}
		{#if organizationsData.loadError}
			<InlineErrorBanner
				message={organizationsData.loadError}
				onRetry={() => invalidate('app:organization:list')}
			/>
		{:else}
			{#await countsDataPromise then countsData}
				{#if countsData.loadError}
					<InlineErrorBanner
						message={countsData.loadError}
						onRetry={() => invalidate('app:organization:counts')}
					/>
				{/if}
			{/await}
		{/if}
	{/await}

	<CreateOrganizationForm bind:open={showCreateOrg} onCreated={invalidateOrganizationData} />
	{#if showEditOrg}
		{#key editOrganization?.id ?? 'loading'}
			<EditOrganizationForm
				bind:open={showEditOrg}
				organization={editOrganization}
				isFetching={isEditLoading}
				loadErrorMessage={editLoadError}
				onClose={closeEdit}
				onUpdated={invalidateOrganizationData}
			/>
		{/key}
	{/if}

	{#await countsDataPromise}
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
			{#each [1, 2, 3] as item (item)}
				{@render statSkeleton()}
			{/each}
		</div>
	{:then countsData}
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
			{#await organizationsDataPromise}
				{@render statSkeleton()}
			{:then organizationsData}
				<StatCard
					label={appliedSearch ? m.matching_organizations() : m.total_organizations()}
					value={organizationsData.pagination.count}
					description={appliedSearch
						? m.matching_organizations_description()
						: m.active_in_network()}
					icon={Building2}
				/>
			{/await}
			<StatCard
				label={m.total_locations()}
				value={countsData.counts.totalLocations}
				description={m.total_care_sites()}
				icon={MapPin}
				color="brand"
			/>
			<StatCard
				label={m.total_capacity()}
				value={countsData.counts.totalCapacity}
				description={m.available_places()}
				icon={Users}
				color="emerald"
			/>
		</div>
	{/await}

	{#await organizationsDataPromise}
		<DataTable
			{columns}
			rows={[]}
			loading
			pagination={{
				mode: 'server',
				page: currentPage,
				pageSize,
				totalCount: 0,
				onPageChange: (nextPage) => updateQuery(nextPage, appliedSearch)
			}}
			rowKey="id"
			caption={m.organization_directory()}
			toolbar={tableToolbar}
			cells={{
				name: nameCell,
				address: addressCell,
				city: cityCell,
				email: emailCell,
				kvkNumber: kvkNumberCell,
				btwNumber: btwNumberCell,
				locationCount: locationCountCell,
				actions: actionsCell
			}}
		/>
	{:then organizationsData}
		<DataTable
			{columns}
			rows={organizationsData.organisations}
			pagination={{
				mode: 'server',
				page: organizationsData.pagination.page,
				pageSize: organizationsData.pagination.pageSize,
				totalCount: organizationsData.pagination.count,
				onPageChange: (nextPage) => updateQuery(nextPage, appliedSearch)
			}}
			rowKey="id"
			caption={m.organization_directory()}
			toolbar={tableToolbar}
			cells={{
				name: nameCell,
				address: addressCell,
				city: cityCell,
				email: emailCell,
				kvkNumber: kvkNumberCell,
				btwNumber: btwNumberCell,
				locationCount: locationCountCell,
				actions: actionsCell
			}}
		/>
	{/await}
</section>
