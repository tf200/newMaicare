<script lang="ts">
	import {
		ClipboardList,
		ShieldAlert,
		Search,
		Eye,
		ClipboardCheck,
		Clock,
		CheckCircle2,
		FileText,
		Trash2
	} from 'lucide-svelte';
	import { m } from '$lib/paraglide/messages';
	import { localizeHref } from '$lib/paraglide/runtime';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import type { DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import Filters from '$lib/components/ui/FilterMenu.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import SegmentedControl, { type FilterPill } from '$lib/components/ui/SegmentedControl.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import type {
		RegistrationCountsLoadResult,
		RegistrationRow,
		RegistrationsLoadResult
	} from './+page';
	import type { RegistrationFilters } from '$lib/types/registrations';
	import { afterNavigate, goto, invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { PERMISSIONS } from '$lib/config/permissions';
	import Tooltip from '$lib/components/ui/Tooltip.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { deleteRegistrationForm } from '$lib/api/registration';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { getToastState } from '$lib/state/toast.svelte';

	let { data } = $props<{
		data: {
			initial: {
				page: number;
				pageSize: number;
				filters: RegistrationFilters;
			};
			registrationsData: Promise<RegistrationsLoadResult>;
			registrationsCountsData: Promise<RegistrationCountsLoadResult>;
		};
	}>();

	const registrationsDataPromise = $derived.by(() => data.registrationsData);
	const registrationsCountsDataPromise = $derived.by(() => data.registrationsCountsData);
	const initial = $derived.by(() => data.initial);
	const currentPage = $derived.by(() => initial.page);
	const pageSize = $derived.by(() => initial.pageSize);

	const appliedSearch = $derived.by(() => (initial.filters.search ?? '').trim());
	let searchTerm = $state('');

	afterNavigate(() => {
		if (searchTerm !== appliedSearch) {
			searchTerm = appliedSearch;
		}
	});

	const auth = getAuthState();
	const toast = getToastState();

	let showDeleteModal = $state(false);
	let deletingRow = $state<RegistrationRow | null>(null);
	let isDeleting = $state(false);
	let deleteError = $state('');

	const handleDeleteConfirm = async () => {
		if (!deletingRow) return;
		isDeleting = true;
		deleteError = '';
		try {
			const res = await deleteRegistrationForm(deletingRow.id);
			if (!res.success) {
				throw new Error(res.message || 'Failed to delete registration form.');
			}
			toast.success('Registration form deleted successfully.');
			showDeleteModal = false;
			deletingRow = null;
			invalidate('app:registrations:list');
			invalidate('app:registrations:stats');
		} catch (err) {
			deleteError = err instanceof Error ? err.message : 'Failed to delete registration form.';
		} finally {
			isDeleting = false;
		}
	};

	const defaultFilters: RegistrationFilters = {
		status: '',
		search: '',
		riskAggressiveBehavior: undefined,
		riskSuicidalSelfharm: undefined,
		riskSubstanceAbuse: undefined,
		riskPsychiatricIssues: undefined,
		riskCriminalHistory: undefined,
		riskFlightBehavior: undefined,
		riskWeaponPossession: undefined,
		riskSexualBehavior: undefined,
		riskDayNightRhythm: undefined
	};

	const filterGroups: Array<{
		label: string;
		items: Array<{ key: keyof RegistrationFilters; label: string }>;
	}> = [
		{
			label: m.behavioral_risks(),
			items: [
				{ key: 'riskAggressiveBehavior', label: m.aggressive_behavior() },
				{ key: 'riskSexualBehavior', label: m.sexual_behavior() },
				{ key: 'riskFlightBehavior', label: m.flight_behavior() }
			]
		},
		{
			label: m.clinical_factors(),
			items: [
				{ key: 'riskPsychiatricIssues', label: m.psychiatric_issues() },
				{ key: 'riskSuicidalSelfharm', label: m.suicidal_selfharm() },
				{ key: 'riskSubstanceAbuse', label: m.substance_abuse() },
				{ key: 'riskDayNightRhythm', label: m.day_night_rhythm() }
			]
		},
		{
			label: m.safety_legal(),
			items: [
				{ key: 'riskCriminalHistory', label: m.criminal_history() },
				{ key: 'riskWeaponPossession', label: m.weapon_possession() }
			]
		}
	];

	let filters = $derived.by(() => ({
		...defaultFilters,
		...initial.filters
	}));

	const careOptions: Array<{ key: keyof RegistrationRow; label: string }> = [
		{ key: 'careProtectedLiving', label: m.protected_living() },
		{ key: 'careAssistedIndependentLiving', label: m.assisted_independent_living() },
		{ key: 'careRoomTrainingCenter', label: m.room_training_center() },
		{ key: 'careAmbulatoryGuidance', label: m.ambulatory_guidance() }
	];

	const registrationFilterPills: FilterPill[] = [
		{ id: '', label: m.all() },
		{ id: 'pending', label: m.pending(), color: 'warning' },
		{ id: 'processed', label: m.processed(), color: 'success' },
		{ id: 'rejected', label: m.rejected(), color: 'error' }
	];

	const statusMeta: Record<RegistrationRow['formStatus'], { label: string; tone: BadgeTone }> = {
		pending: { label: m.pending(), tone: 'warning' },
		processed: { label: m.processed(), tone: 'success' },
		rejected: { label: m.rejected(), tone: 'error' }
	};

	const getStatusMeta = (status: string) =>
		statusMeta[status as RegistrationRow['formStatus']] ?? {
			label: status || m.unknown(),
			tone: 'neutral' as BadgeTone
		};

	// Risk count: red from 4 risks, amber from 2, otherwise muted.
	const riskTone = (risk: number) => {
		if (risk >= 4) return 'font-medium text-error-strong';
		if (risk >= 2) return 'font-medium text-warning-strong';
		return 'text-text-muted';
	};

	const columns: DataTableColumn[] = [
		{ key: 'client', label: m.client(), headerClass: 'pl-[52px]' },
		{ key: 'bsn', label: m.bsn(), width: '120px' },
		{ key: 'referrer', label: m.referrer(), width: '180px' },
		{ key: 'care', label: m.care_type(), width: '220px' },
		{ key: 'risk', label: m.risk(), width: '80px', numeric: true },
		{ key: 'status', label: m.status(), width: '130px' },
		{ key: 'submitted', label: m.submitted(), width: '130px' },
		{ key: 'actions', label: '', align: 'right', width: '84px' }
	];

	const formatClientName = (row: RegistrationRow) =>
		`${row.clientFirstName} ${row.clientLastName}`.trim();

	const initials = (row: RegistrationRow) =>
		`${row.clientFirstName?.charAt(0) ?? ''}${row.clientLastName?.charAt(0) ?? ''}`.toUpperCase();

	const formatReferrer = (row: RegistrationRow) =>
		`${row.referrerFirstName} ${row.referrerLastName}`.trim();

	const formatDate = (value: string) =>
		new Date(value).toLocaleDateString('nl-NL', {
			day: '2-digit',
			month: 'short',
			year: 'numeric'
		});

	const getCareTags = (row: RegistrationRow) =>
		careOptions.filter((option) => Boolean(row[option.key]));

	const paramMap: Record<keyof Omit<RegistrationFilters, 'status' | 'search'>, string> = {
		riskAggressiveBehavior: 'risk_aggressive_behavior',
		riskSuicidalSelfharm: 'risk_suicidal_selfharm',
		riskSubstanceAbuse: 'risk_substance_abuse',
		riskPsychiatricIssues: 'risk_psychiatric_issues',
		riskCriminalHistory: 'risk_criminal_history',
		riskFlightBehavior: 'risk_flight_behavior',
		riskWeaponPossession: 'risk_weapon_possession',
		riskSexualBehavior: 'risk_sexual_behavior',
		riskDayNightRhythm: 'risk_day_night_rhythm'
	};

	const buildQuery = (pageValue: number, nextFilters: RegistrationFilters) => {
		const params = new SvelteURLSearchParams();
		params.set('page', String(pageValue));
		params.set('page_size', String(pageSize));

		if (nextFilters.status) params.set('status', nextFilters.status);
		if (nextFilters.search) params.set('search', nextFilters.search);

		for (const [key, param] of Object.entries(paramMap)) {
			const value = nextFilters[key as keyof RegistrationFilters];
			if (value != null) {
				params.set(param, String(value));
			}
		}

		return params.toString();
	};

	const setFilters = (nextFilters: RegistrationFilters) => {
		updateQuery(1, nextFilters);
	};

	const updateQuery = (pageValue: number, nextFilters: RegistrationFilters) => {
		const nextQuery = buildQuery(pageValue, nextFilters);
		if (page.url.searchParams.toString() === nextQuery) return;
		const pathname = localizeHref(resolve('/(app)/registrations'));
		// The pathname is already produced by resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(`${pathname}?${nextQuery}`, {
			replaceState: true,
			keepFocus: true,
			noScroll: true
		});
	};

	const applySearch = () => {
		const nextSearch = searchTerm.trim();
		setFilters({ ...filters, search: nextSearch });
	};

	const clearFilters = () => {
		searchTerm = '';
		updateQuery(1, { ...defaultFilters });
	};

	const registrationHref = (id: string) =>
		localizeHref(resolve('/(app)/registrations/[id]', { id }));

	const openRegistration = (row: RegistrationRow) => {
		// registrationHref() is built with resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(registrationHref(row.id));
	};
</script>

{#snippet tableToolbar()}
	<div class="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		<SegmentedControl
			pills={registrationFilterPills}
			activeId={filters.status}
			onSelect={(id) => setFilters({ ...filters, status: id })}
		/>

		<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
			<div class="w-full sm:w-60">
				<Input
					type="search"
					class="pl-9"
					placeholder={m.search_registrations()}
					aria-label={m.search_registrations()}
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
				title={m.filter_registrations()}
				iconOnly
				onUpdate={(nextFilters) => setFilters(nextFilters as unknown as RegistrationFilters)}
				onClear={clearFilters}
			/>
		</div>
	</div>
{/snippet}

<svelte:head>
	<title>{m.registrations()} | MaiCare</title>
</svelte:head>

{#snippet clientCell(row: RegistrationRow)}
	<div class="flex items-center gap-2.5">
		<span
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-brand"
			aria-hidden="true"
		>
			{initials(row)}
		</span>
		<span class="truncate font-medium whitespace-nowrap text-text">{formatClientName(row)}</span>
		{#if row.intakeFormId}
			<span class="shrink-0 text-success-strong" title={m.intake_started()}>
				<ClipboardCheck class="h-3.5 w-3.5" aria-hidden="true" />
				<span class="sr-only">{m.intake_started()}</span>
			</span>
		{/if}
	</div>
{/snippet}

{#snippet bsnCell(row: RegistrationRow)}
	<span class="whitespace-nowrap text-text tabular-nums">{row.clientBsnNumber || '—'}</span>
{/snippet}

{#snippet referrerCell(row: RegistrationRow)}
	<span class="whitespace-nowrap text-text">{formatReferrer(row) || '—'}</span>
{/snippet}

{#snippet careCell(row: RegistrationRow)}
	{@const tags = getCareTags(row)}
	{#if tags.length === 0}
		<span class="text-text-subtle">—</span>
	{:else}
		<span
			class="whitespace-nowrap text-text"
			title={tags.length > 1 ? tags.map((tag) => tag.label).join(', ') : undefined}
		>
			{tags[0].label}
			{#if tags.length > 1}
				<span class="text-text-muted tabular-nums">+{tags.length - 1}</span>
			{/if}
		</span>
	{/if}
{/snippet}

{#snippet riskCell(row: RegistrationRow)}
	<span
		class="inline-flex items-center gap-1 whitespace-nowrap tabular-nums {riskTone(row.riskCount)}"
	>
		<ShieldAlert class="h-3.5 w-3.5" aria-hidden="true" />
		{row.riskCount}
	</span>
{/snippet}

{#snippet statusCell(row: RegistrationRow)}
	{@const meta = getStatusMeta(row.formStatus)}
	<Badge tone={meta.tone} dot>{meta.label}</Badge>
{/snippet}

{#snippet submittedCell(row: RegistrationRow)}
	<span class="whitespace-nowrap text-text tabular-nums">{formatDate(row.submittedAt)}</span>
{/snippet}

{#snippet actionsCell(row: RegistrationRow)}
	{@const canDelete = auth.hasPermission(PERMISSIONS.REGISTRATION_FORM.DELETE)}
	{@const isProcessed = row.formStatus === 'processed'}
	{@const isDisabled = !canDelete || isProcessed}
	{@const deleteTooltip = !canDelete
		? 'You do not have permission to delete registration forms'
		: isProcessed
			? 'You cannot delete a processed registration form'
			: 'Delete registration form'}

	<div class="flex justify-end gap-1">
		<!-- registrationHref() uses resolve(); the rule does not see through the helper. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={registrationHref(row.id)}
			class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-bg hover:text-text"
			title={m.view_registration()}
			aria-label={m.view_registration()}
		>
			<Eye class="h-4 w-4" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->

		<Tooltip content={deleteTooltip}>
			<button
				type="button"
				data-table-stop-row-click
				disabled={isDisabled}
				onclick={() => {
					if (!isDisabled) {
						deletingRow = row;
						deleteError = '';
						showDeleteModal = true;
					}
				}}
				class="flex h-7 w-7 items-center justify-center rounded-control transition {isDisabled
					? 'cursor-not-allowed text-text-subtle opacity-40'
					: 'text-text-subtle hover:bg-error/10 hover:text-error'}"
				aria-label={deleteTooltip}
			>
				<Trash2 class="h-4 w-4" />
			</button>
		</Tooltip>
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
		title={m.care_registrations()}
		description={m.registrations_description()}
		icon={ClipboardList}
	/>

	<!-- One error banner per page: the counts error only shows when the list itself loaded. -->
	{#await registrationsDataPromise then registrationsData}
		{#if registrationsData.loadError}
			<InlineErrorBanner
				message={registrationsData.loadError}
				onRetry={() => invalidate('app:registrations:list')}
			/>
		{:else}
			{#await registrationsCountsDataPromise then countsData}
				{#if countsData.loadError}
					<InlineErrorBanner
						message={countsData.loadError}
						onRetry={() => invalidate('app:registrations:stats')}
					/>
				{/if}
			{/await}
		{/if}
	{/await}

	{#await registrationsCountsDataPromise}
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
			{#each [1, 2, 3, 4] as item (item)}
				{@render statSkeleton()}
			{/each}
		</div>
	{:then countsData}
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
			<StatCard
				label={m.total_forms()}
				value={countsData.counts.total}
				description={m.submitted()}
				icon={FileText}
			/>
			<StatCard
				label={m.pending_review()}
				value={countsData.counts.pendingReview}
				description={m.pending()}
				icon={Clock}
				color="secondary"
			/>
			<StatCard
				label={m.processed()}
				value={countsData.counts.processed}
				description={m.processed()}
				icon={CheckCircle2}
				color="emerald"
			/>
			<StatCard
				label={m.high_risk()}
				value={countsData.counts.highRisk}
				description={`${m.risk()} 3+`}
				icon={ShieldAlert}
				color="rose"
			/>
		</div>
	{/await}

	{#await registrationsDataPromise}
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
			onRowClick={openRegistration}
			rowKey="id"
			caption={m.registration_intake()}
			toolbar={tableToolbar}
			cells={{
				client: clientCell,
				bsn: bsnCell,
				referrer: referrerCell,
				care: careCell,
				risk: riskCell,
				status: statusCell,
				submitted: submittedCell,
				actions: actionsCell
			}}
		/>
	{:then registrationsData}
		<DataTable
			{columns}
			rows={registrationsData.registrations}
			pagination={{
				mode: 'server',
				page: registrationsData.pagination.page,
				pageSize: registrationsData.pagination.pageSize,
				totalCount: registrationsData.pagination.count,
				onPageChange: (nextPage) => updateQuery(nextPage, { ...filters })
			}}
			onRowClick={openRegistration}
			rowKey="id"
			caption={m.registration_intake()}
			toolbar={tableToolbar}
			cells={{
				client: clientCell,
				bsn: bsnCell,
				referrer: referrerCell,
				care: careCell,
				risk: riskCell,
				status: statusCell,
				submitted: submittedCell,
				actions: actionsCell
			}}
		/>
	{/await}
</section>

<!-- Delete Confirmation Modal -->
<Modal
	open={showDeleteModal}
	onClose={() => {
		if (!isDeleting) {
			showDeleteModal = false;
			deletingRow = null;
		}
	}}
	title="Delete registration form"
>
	<div class="space-y-4">
		<p class="text-sm font-medium text-text-muted">
			Are you sure you want to delete the registration form for
			<strong class="text-text">{deletingRow?.clientFirstName} {deletingRow?.clientLastName}</strong
			>? This action cannot be undone.
		</p>

		{#if deleteError}
			<InlineErrorBanner message={deleteError} />
		{/if}

		<div class="flex justify-end gap-3 pt-2">
			<Button
				variant="ghost"
				disabled={isDeleting}
				onclick={() => {
					showDeleteModal = false;
					deletingRow = null;
				}}
			>
				Cancel
			</Button>
			<Button variant="destructive" isLoading={isDeleting} onclick={handleDeleteConfirm}>
				Delete
			</Button>
		</div>
	</div>
</Modal>
