<script lang="ts">
	import {
		ClipboardList,
		Search,
		Eye,
		ClipboardCheck,
		CheckCircle,
		Clock,
		Trash2,
		UserCheck
	} from 'lucide-svelte';
	import { m } from '$lib/paraglide/messages';
	import { localizeHref } from '$lib/paraglide/runtime';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import SegmentedControl, { type FilterPill } from '$lib/components/ui/SegmentedControl.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import type { DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import type {
		IntakeRow,
		IntakeFilters,
		IntakesLoadResult,
		IntakesStatsLoadResult
	} from './+page';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import Tooltip from '$lib/components/ui/Tooltip.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { intakes } from '$lib/api/intakes';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { getToastState } from '$lib/state/toast.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';

	let { data } = $props<{
		data: {
			initial: {
				page: number;
				pageSize: number;
				filters: IntakeFilters;
			};
			intakesData: Promise<IntakesLoadResult>;
			statsData: Promise<IntakesStatsLoadResult>;
		};
	}>();

	const intakesDataPromise = $derived.by(() => data.intakesData);
	const statsDataPromise = $derived.by(() => data.statsData);
	const initial = $derived.by(() => data.initial);
	const currentPage = $derived.by(() => initial.page);
	const pageSize = $derived.by(() => initial.pageSize);

	const appliedSearch = $derived.by(() => (initial.filters.search ?? '').trim());

	const auth = getAuthState();
	const toast = getToastState();

	let showDeleteModal = $state(false);
	let deletingRow = $state<IntakeRow | null>(null);
	let isDeleting = $state(false);
	let deleteError = $state('');

	const handleDeleteConfirm = async () => {
		if (!deletingRow) return;
		isDeleting = true;
		deleteError = '';
		try {
			const res = await intakes.delete(deletingRow.id);
			if (!res.success) {
				throw new Error(res.message || 'Failed to delete intake form.');
			}
			toast.success('Intake form deleted successfully.');
			showDeleteModal = false;
			deletingRow = null;
			invalidate('app:intakes:list');
			invalidate('app:intakes:stats');
		} catch (err) {
			deleteError = err instanceof Error ? err.message : 'Failed to delete intake form.';
		} finally {
			isDeleting = false;
		}
	};

	const defaultFilters: IntakeFilters = {
		search: '',
		status: ''
	};

	let filters = $derived.by(() => ({
		...defaultFilters,
		...initial.filters
	}));

	const careOptions: Array<{ key: keyof IntakeRow; label: string }> = [
		{ key: 'careProtectedLiving', label: m.protected_living() },
		{ key: 'careAssistedIndependentLiving', label: m.assisted_independent_living() },
		{ key: 'careRoomTrainingCenter', label: m.room_training_center() },
		{ key: 'careAmbulatoryGuidance', label: m.ambulatory_guidance() }
	];

	const columns: DataTableColumn[] = [
		{ key: 'client', label: m.client(), headerClass: 'pl-[52px]' },
		{ key: 'bsn', label: m.bsn() },
		{ key: 'intakeDate', label: m.intake_date() },
		{ key: 'intakeStatus', label: m.intake_status() },
		{ key: 'goalAssessment', label: m.goal_assessment() },
		{ key: 'care', label: m.care_type() },
		{ key: 'location', label: m.location() },
		{ key: 'actions', label: '', align: 'right', width: '84px' }
	];

	const formatClientName = (row: IntakeRow) =>
		`${row.clientFirstName} ${row.clientLastName}`.trim();

	const initials = (row: IntakeRow) =>
		`${row.clientFirstName?.charAt(0) ?? ''}${row.clientLastName?.charAt(0) ?? ''}`.toUpperCase();

	const formatDate = (value?: string | null) => {
		if (!value) return '—';
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return '—';
		return date.toLocaleDateString('nl-NL', {
			day: '2-digit',
			month: 'short',
			year: 'numeric'
		});
	};

	const getCareTags = (row: IntakeRow) => careOptions.filter((option) => Boolean(row[option.key]));

	const statusMeta: Record<IntakeRow['intakeStatus'], { label: string; tone: BadgeTone }> = {
		suitable: { label: m.suitable(), tone: 'success' },
		unsuitable: { label: m.unsuitable(), tone: 'error' },
		further_investigation: { label: m.further_investigation(), tone: 'warning' },
		possible_palcement_date: { label: m.possible_placement_date(), tone: 'info' },
		other: { label: m.other(), tone: 'neutral' }
	};

	const statusFilterPills: FilterPill[] = [
		{ id: '', label: m.all() },
		{ id: 'suitable', label: m.suitable(), color: 'success' },
		{ id: 'unsuitable', label: m.unsuitable(), color: 'error' },
		{ id: 'further_investigation', label: m.further_investigation(), color: 'warning' },
		{ id: 'possible_palcement_date', label: m.possible_placement_date(), color: 'info' },
		{ id: 'other', label: m.other(), color: 'neutral' }
	];

	const buildQuery = (pageValue: number, nextFilters: IntakeFilters) => {
		const params = new SvelteURLSearchParams();
		params.set('page', String(pageValue));
		params.set('page_size', String(pageSize));

		if (nextFilters.status) params.set('status', nextFilters.status);
		if (nextFilters.search) params.set('search', nextFilters.search);

		return params.toString();
	};

	const setFilters = (nextFilters: IntakeFilters) => {
		updateQuery(1, nextFilters);
	};

	const updateQuery = (pageValue: number, nextFilters: IntakeFilters) => {
		const nextQuery = buildQuery(pageValue, nextFilters);
		if (page.url.searchParams.toString() === nextQuery) return;
		const nextHref = `${localizeHref(resolve('/(app)/intakes'))}?${nextQuery}`;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- route is resolved above; only query params are composed dynamically.
		goto(nextHref, {
			replaceState: true,
			keepFocus: true,
			noScroll: true
		});
	};

	const intakeHref = (id: string) => localizeHref(resolve('/(app)/intakes/[id]', { id }));

	const viewIntake = (id: string) => {
		// intakeHref() is built with resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(intakeHref(id));
	};

	const applySearch = (value: string) => {
		setFilters({ ...filters, search: value.trim() });
	};
</script>

<svelte:head>
	<title>{m.intake_page_title()}</title>
</svelte:head>

{#snippet tableToolbar()}
	<div class="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		<SegmentedControl
			pills={statusFilterPills}
			activeId={filters.status}
			onSelect={(id) => setFilters({ ...filters, status: id as IntakeFilters['status'] })}
		/>

		<div class="w-full sm:w-60">
			<Input
				type="search"
				class="pl-9"
				placeholder={m.search_intakes_placeholder()}
				aria-label={m.search_intakes_placeholder()}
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
	</div>
{/snippet}

{#snippet clientCell(row: IntakeRow)}
	<div class="flex items-center gap-2.5">
		<span
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-brand"
			aria-hidden="true"
		>
			{initials(row)}
		</span>
		<span
			class="block max-w-[140px] truncate font-medium whitespace-nowrap text-text"
			title={formatClientName(row)}
		>
			{formatClientName(row)}
		</span>
		{#if row.hasClient}
			<span class="shrink-0 text-success-strong" title={m.converted()}>
				<UserCheck class="h-3.5 w-3.5" aria-hidden="true" />
				<span class="sr-only">{m.converted()}</span>
			</span>
		{/if}
	</div>
{/snippet}

{#snippet bsnCell(row: IntakeRow)}
	<span class="whitespace-nowrap text-text tabular-nums">{row.clientBsnNumber || '—'}</span>
{/snippet}

{#snippet intakeDateCell(row: IntakeRow)}
	<span class="whitespace-nowrap text-text tabular-nums">{formatDate(row.intakeDate)}</span>
{/snippet}

{#snippet intakeStatusCell(row: IntakeRow)}
	{@const meta = statusMeta[row.intakeStatus]}
	<Badge tone={meta.tone} dot>{meta.label}</Badge>
{/snippet}

{#snippet goalAssessmentCell(row: IntakeRow)}
	{#if row.goalAssessmentStatus === 'done'}
		<span class="inline-flex items-center gap-1.5 whitespace-nowrap text-success-strong">
			<CheckCircle class="h-3.5 w-3.5" aria-hidden="true" />
			{m.done()}
		</span>
	{:else}
		<span class="inline-flex items-center gap-1.5 whitespace-nowrap text-text-muted">
			<Clock class="h-3.5 w-3.5" aria-hidden="true" />
			{m.pending()}
		</span>
	{/if}
{/snippet}

{#snippet careCell(row: IntakeRow)}
	{@const tags = getCareTags(row)}
	{#if tags.length === 0}
		<span class="text-text-subtle">—</span>
	{:else}
		{@const text = tags.map((tag) => tag.label).join(', ')}
		<span class="block max-w-[120px] truncate whitespace-nowrap text-text" title={text}>{text}</span
		>
	{/if}
{/snippet}

{#snippet locationCell(row: IntakeRow)}
	<span
		class="block max-w-[100px] truncate whitespace-nowrap text-text"
		title={row.assignedLocationAddress !== '—' ? row.assignedLocationAddress : undefined}
	>
		{row.assignedLocationCity}
	</span>
{/snippet}

{#snippet actionsCell(row: IntakeRow)}
	{@const canDelete = auth.hasPermission(PERMISSIONS.INTAKE_FORM.DELETE)}
	{@const hasClient = row.hasClient}
	{@const isDisabled = !canDelete || hasClient}
	{@const deleteTooltip = !canDelete
		? 'You do not have permission to delete intake forms'
		: hasClient
			? 'Cannot delete an intake form that has been promoted to a client'
			: 'Delete intake form'}

	<div class="flex justify-end gap-1">
		<!-- intakeHref() uses resolve(); the rule does not see through the helper. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={intakeHref(row.id)}
			class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-bg hover:text-text"
			aria-label={m.view_intake()}
			title={m.view_intake()}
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
		title={m.intake_management()}
		description={m.intake_management_description()}
		icon={ClipboardCheck}
	/>

	{#await intakesDataPromise}
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
			{#each [1, 2, 3] as i (i)}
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
				onPageChange: (nextPage) => updateQuery(nextPage, { ...filters })
			}}
			onRowClick={(row) => viewIntake(row.id)}
			rowKey="id"
			caption={m.intake()}
			toolbar={tableToolbar}
			cells={{
				client: clientCell,
				bsn: bsnCell,
				intakeDate: intakeDateCell,
				intakeStatus: intakeStatusCell,
				goalAssessment: goalAssessmentCell,
				care: careCell,
				location: locationCell,
				actions: actionsCell
			}}
		/>
	{:then intakesData}
		{#if intakesData.loadError}
			<InlineErrorBanner
				message={intakesData.loadError}
				onRetry={() => invalidate('app:intakes:list')}
			/>
		{:else}
			<!-- One error banner per page: the stats error only shows when the list itself loaded. -->
			{#await statsDataPromise then statsData}
				{#if statsData.loadError}
					<InlineErrorBanner
						message={statsData.loadError}
						onRetry={() => invalidate('app:intakes:stats')}
					/>
				{/if}
			{/await}
		{/if}

		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
			<StatCard
				label={m.total_matching_intakes()}
				value={intakesData.pagination.count}
				description={m.active_filters_scope()}
				icon={ClipboardList}
			/>

			{#await statsDataPromise}
				{#each [1, 2] as i (i)}
					{@render statSkeleton()}
				{/each}
			{:then statsData}
				<StatCard
					label={m.further_investigation()}
					value={statsData.stats.furtherInvestigation}
					description={m.global_total_scope()}
					icon={Search}
					color="amber"
				/>
				<StatCard
					label={m.without_goals()}
					value={statsData.stats.withoutGoals}
					description={m.global_total_scope()}
					icon={Clock}
					color="rose"
				/>
			{/await}
		</div>

		<DataTable
			{columns}
			rows={intakesData.intakes}
			pagination={{
				mode: 'server',
				page: intakesData.pagination.page,
				pageSize: intakesData.pagination.pageSize,
				totalCount: intakesData.pagination.count,
				onPageChange: (nextPage) => updateQuery(nextPage, { ...filters })
			}}
			onRowClick={(row) => viewIntake(row.id)}
			rowKey="id"
			caption={m.intake()}
			toolbar={tableToolbar}
			cells={{
				client: clientCell,
				bsn: bsnCell,
				intakeDate: intakeDateCell,
				intakeStatus: intakeStatusCell,
				goalAssessment: goalAssessmentCell,
				care: careCell,
				location: locationCell,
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
	title="Delete intake form"
>
	<div class="space-y-4">
		<p class="text-sm font-medium text-text-muted">
			Are you sure you want to delete the intake form for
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
