<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import {
		BadgeEuro,
		FileText,
		Search,
		Eye,
		Plus,
		AlertCircle,
		Clock,
		Wallet
	} from 'lucide-svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import SegmentedControl, { type FilterPill } from '$lib/components/ui/SegmentedControl.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import PermissionGuard from '$lib/components/ui/PermissionGuard.svelte';
	import type { DataTableColumn, DataTableEmptyState } from '$lib/components/ui/DataTable.svelte';
	import Filters, {
		type FilterGroup,
		type FiltersState
	} from '$lib/components/ui/FilterMenu.svelte';
	import type {
		ListInvoicesResponse,
		InvoiceStatus,
		InvoicesFilters
	} from '$lib/types/api/invoices';
	import type { PageProps } from './$types';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { getLocale, localizeHref } from '$lib/paraglide/runtime';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';

	let { data }: PageProps = $props();

	const invoicesDataPromise = $derived.by(() => data.invoicesData);
	const invoiceStatsPromise = $derived.by(() => data.invoiceStats);
	const initial = $derived.by(() => data.initial);
	const currentPage = $derived.by(() => initial.page);
	const pageSize = $derived.by(() => initial.pageSize);
	const auth = getAuthState();
	const canCreateInvoice = $derived(auth.hasPermission(PERMISSIONS.INVOICE.CREATE));
	const createInvoiceHref = localizeHref(resolve('/(app)/finances/invoices/new'));
	const invoiceHref = (id: string) =>
		localizeHref(resolve('/(app)/finances/invoices/[id]', { id }));
	const retryInvoices = () => invalidate('app:invoices:list');

	const appliedSearch = $derived.by(() => (initial.filters.q ?? '').trim());
	// Follows the URL, but the search box can overwrite it until the next navigation.
	let searchTerm = $derived(appliedSearch);

	interface UIFilters extends FiltersState {
		status?: InvoiceStatus;
		q?: string;
		locked?: boolean;
		start_date?: string;
		end_date?: string;
		source_auto?: boolean;
		source_manual?: boolean;
		source_imported?: boolean;
		type_standard?: boolean;
		type_credit?: boolean;
		sort_by?: InvoicesFilters['sort_by'];
		sort_dir?: InvoicesFilters['sort_dir'];
	}

	const defaultFilters: UIFilters = {
		status: undefined,
		q: '',
		locked: undefined,
		start_date: undefined,
		end_date: undefined,
		source_auto: undefined,
		source_manual: undefined,
		source_imported: undefined,
		type_standard: undefined,
		type_credit: undefined,
		sort_by: undefined,
		sort_dir: undefined
	};

	let filters = $derived.by(() => {
		const f: UIFilters = {
			...defaultFilters,
			status: initial.filters.status,
			q: initial.filters.q,
			locked: initial.filters.locked,
			start_date: initial.filters.start_date,
			end_date: initial.filters.end_date,
			sort_by: initial.filters.sort_by,
			sort_dir: initial.filters.sort_dir
		};
		if (initial.filters.source === 'auto') f.source_auto = true;
		if (initial.filters.source === 'manual') f.source_manual = true;
		if (initial.filters.source === 'imported') f.source_imported = true;

		if (initial.filters.invoice_type === 'standard') f.type_standard = true;
		if (initial.filters.invoice_type === 'credit_note') f.type_credit = true;
		return f;
	});

	const filterGroups: FilterGroup[] = $derived([
		{
			label: m.properties(),
			items: [{ key: 'locked', label: m.locked() }]
		},
		{
			label: m.source(),
			items: [
				{ key: 'source_auto', label: m.auto() },
				{ key: 'source_manual', label: m.manual() },
				{ key: 'source_imported', label: m.imported() }
			]
		},
		{
			label: m.type(),
			items: [
				{ key: 'type_standard', label: m.standard() },
				{ key: 'type_credit', label: m.credit_note() }
			]
		},
		{
			label: m.issue_date(),
			items: [
				{ key: 'start_date', label: m.from(), type: 'date' },
				{ key: 'end_date', label: m.to(), type: 'date' }
			]
		}
	]);

	const statusMeta: Record<InvoiceStatus, { label: string; tone: BadgeTone }> = {
		outstanding: { label: m.outstanding_status(), tone: 'warning' },
		partially_paid: { label: m.partially_paid(), tone: 'info' },
		paid: { label: m.paid(), tone: 'success' },
		expired: { label: m.expired(), tone: 'error' },
		overpaid: { label: m.overpaid(), tone: 'brand' },
		imported: { label: m.imported(), tone: 'neutral' },
		concept: { label: m.concept(), tone: 'neutral' },
		canceled: { label: m.canceled(), tone: 'neutral' }
	};

	const columns: DataTableColumn[] = [
		{ key: 'invoice_number', label: m.invoice_col(), sortable: true, width: '150px' },
		{ key: 'client', label: m.client(), headerClass: 'pl-[52px]' },
		{ key: 'file_number', label: m.file_number_label(), width: '110px' },
		{ key: 'sender', label: m.sender() },
		{ key: 'status', label: m.status(), width: '140px' },
		{ key: 'issue_date', label: m.issue_date(), width: '120px' },
		{ key: 'due_date', label: m.due_date(), width: '120px' },
		{ key: 'gross_total_amount', label: m.amount(), numeric: true, sortable: true, width: '130px' },
		{ key: 'balance_due', label: m.balance_due(), numeric: true, width: '130px' },
		{ key: 'actions', label: '', align: 'right', width: '52px' }
	];

	const initials = (row: ListInvoicesResponse) =>
		`${row.client_first_name?.charAt(0) ?? ''}${row.client_last_name?.charAt(0) ?? ''}`.toUpperCase();

	const resolveLocale = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');

	const formatCurrency = (amount: number, currency: string = 'EUR') => {
		return new Intl.NumberFormat(resolveLocale(), { style: 'currency', currency }).format(amount);
	};

	const formatDate = (value: string) =>
		new Date(value).toLocaleDateString(resolveLocale(), {
			day: '2-digit',
			month: 'short',
			year: 'numeric'
		});

	const buildQuery = (pageValue: number, nextFilters: UIFilters) => {
		const params = new SvelteURLSearchParams();
		params.set('page', String(pageValue));
		params.set('page_size', String(pageSize));

		if (nextFilters.status) params.set('status', nextFilters.status);
		if (nextFilters.q) params.set('q', nextFilters.q);

		if (nextFilters.locked !== undefined) params.set('locked', String(nextFilters.locked));
		if (nextFilters.start_date) params.set('start_date', nextFilters.start_date);
		if (nextFilters.end_date) params.set('end_date', nextFilters.end_date);

		if (nextFilters.source_auto) params.set('source', 'auto');
		else if (nextFilters.source_manual) params.set('source', 'manual');
		else if (nextFilters.source_imported) params.set('source', 'imported');

		if (nextFilters.type_standard) params.set('invoice_type', 'standard');
		else if (nextFilters.type_credit) params.set('invoice_type', 'credit_note');
		if (nextFilters.sort_by && nextFilters.sort_dir) {
			params.set('sort_by', nextFilters.sort_by);
			params.set('sort_dir', nextFilters.sort_dir);
		}

		return params.toString();
	};

	const setFilters = (nextFilters: UIFilters) => {
		updateQuery(1, nextFilters);
	};

	const updateQuery = (pageValue: number, nextFilters: UIFilters) => {
		const nextQuery = buildQuery(pageValue, nextFilters);
		if (page.url.searchParams.toString() === nextQuery) return;
		const pathname = localizeHref(resolve('/(app)/finances/invoices'));
		// The pathname is already produced by resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(`${pathname}?${nextQuery}`, { replaceState: true, keepFocus: true, noScroll: true });
	};

	const handleFilterUpdate = (nextFilters: UIFilters) => {
		if (nextFilters.source_auto && !filters.source_auto) {
			nextFilters.source_manual = undefined;
			nextFilters.source_imported = undefined;
		} else if (nextFilters.source_manual && !filters.source_manual) {
			nextFilters.source_auto = undefined;
			nextFilters.source_imported = undefined;
		} else if (nextFilters.source_imported && !filters.source_imported) {
			nextFilters.source_auto = undefined;
			nextFilters.source_manual = undefined;
		}

		if (nextFilters.type_standard && !filters.type_standard) {
			nextFilters.type_credit = undefined;
		} else if (nextFilters.type_credit && !filters.type_credit) {
			nextFilters.type_standard = undefined;
		}

		setFilters(nextFilters);
	};

	const applySearch = () => {
		const nextSearch = searchTerm.trim();
		setFilters({ ...filters, q: nextSearch });
	};

	const sortInvoices = (column: string, direction: 'asc' | 'desc') => {
		if (column !== 'invoice_number' && column !== 'gross_total_amount') return;
		updateQuery(1, { ...filters, sort_by: column, sort_dir: direction });
	};

	const clearFilters = () => {
		searchTerm = '';
		updateQuery(1, { ...defaultFilters });
	};

	const invoiceFilterPills: FilterPill[] = [
		{ id: '', label: m.all() },
		{ id: 'outstanding', label: m.outstanding_status(), color: 'warning' },
		{ id: 'paid', label: m.paid(), color: 'success' },
		{ id: 'expired', label: m.overdue_status(), color: 'error' }
	];

	const hasActiveFilters = $derived(
		Boolean(
			initial.filters.status ||
			initial.filters.q ||
			initial.filters.source ||
			initial.filters.invoice_type ||
			initial.filters.locked ||
			initial.filters.start_date ||
			initial.filters.end_date
		)
	);
	const openCreateInvoice = () => {
		// createInvoiceHref is built with resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(createInvoiceHref);
	};

	const emptyState: DataTableEmptyState = $derived(
		hasActiveFilters
			? { title: m.no_matching_invoices(), action: { label: m.clear_all(), onClick: clearFilters } }
			: {
					title: m.no_invoices_title(),
					description: m.no_invoices_description(),
					action: canCreateInvoice
						? { label: m.create_invoice(), onClick: openCreateInvoice }
						: undefined
				}
	);
</script>

{#snippet tableToolbar()}
	<div class="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		<SegmentedControl
			pills={invoiceFilterPills}
			activeId={filters.status ?? ''}
			onSelect={(id) =>
				setFilters({ ...filters, status: id === '' ? undefined : (id as InvoiceStatus) })}
		/>

		<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
			<form
				class="flex w-full items-center gap-2 sm:w-auto"
				onsubmit={(event) => {
					event.preventDefault();
					applySearch();
				}}
			>
				<div class="min-w-0 flex-1 sm:w-60 sm:flex-none">
					<Input
						type="search"
						class="pl-9"
						placeholder={m.search_invoices_placeholder()}
						aria-label={m.search_invoices_label()}
						maxlength={120}
						bind:value={searchTerm}
					>
						<Search
							class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
							aria-hidden="true"
						/>
					</Input>
				</div>
				<Button type="submit" variant="secondary">{m.search()}</Button>
			</form>

			<Filters
				{filters}
				groups={filterGroups}
				title={m.filter_invoices()}
				onUpdate={handleFilterUpdate}
				onClear={clearFilters}
			/>
		</div>
	</div>
{/snippet}

<svelte:head>
	<title>{m.invoices()} | MaiCare</title>
</svelte:head>

<!-- The invoice links use invoiceHref(), built with resolve(); the rule does not see through the helper. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
{#snippet invoiceCell(row: ListInvoicesResponse)}
	<div class="flex items-center gap-1.5 whitespace-nowrap">
		<a
			href={invoiceHref(row.id)}
			class="rounded-control font-medium text-text tabular-nums hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
			>{row.invoice_number}</a
		>
		{#if row.is_overdue}
			<span class="text-error-strong" title={m.overdue_status()}>
				<AlertCircle class="h-3.5 w-3.5" aria-hidden="true" />
				<span class="sr-only">{m.overdue_status()}</span>
			</span>
		{/if}
	</div>
{/snippet}

{#snippet actionsCell(row: ListInvoicesResponse)}
	<div class="flex justify-end">
		<a
			href={invoiceHref(row.id)}
			class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
			aria-label={m.view_invoice()}
			title={m.view_invoice()}
		>
			<Eye class="h-4 w-4" />
		</a>
	</div>
{/snippet}
<!-- eslint-enable svelte/no-navigation-without-resolve -->

{#snippet clientCell(row: ListInvoicesResponse)}
	<div class="flex items-center gap-2.5">
		<span
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-brand"
			aria-hidden="true"
		>
			{initials(row)}
		</span>
		<span class="truncate font-medium whitespace-nowrap text-text">
			{row.client_first_name}
			{row.client_last_name}
		</span>
	</div>
{/snippet}

{#snippet fileNumberCell(row: ListInvoicesResponse)}
	<span class="whitespace-nowrap text-text tabular-nums">{row.client_filenumber || '—'}</span>
{/snippet}

{#snippet senderCell(row: ListInvoicesResponse)}
	<span class="whitespace-nowrap text-text">{row.sender_name || '—'}</span>
{/snippet}

{#snippet statusCell(row: ListInvoicesResponse)}
	{@const meta = statusMeta[row.status] || statusMeta['concept']}
	<Badge tone={meta.tone} dot>{meta.label}</Badge>
{/snippet}

{#snippet issueDateCell(row: ListInvoicesResponse)}
	<span class="whitespace-nowrap text-text tabular-nums">{formatDate(row.issue_date)}</span>
{/snippet}

{#snippet dueDateCell(row: ListInvoicesResponse)}
	<span
		class="whitespace-nowrap tabular-nums {row.is_overdue
			? 'font-medium text-error-strong'
			: 'text-text'}"
	>
		{formatDate(row.due_date)}
	</span>
{/snippet}

{#snippet amountCell(row: ListInvoicesResponse)}
	<span class="whitespace-nowrap text-text tabular-nums">
		{formatCurrency(row.gross_total_amount, row.currency)}
	</span>
{/snippet}

{#snippet balanceDueCell(row: ListInvoicesResponse)}
	{#if row.balance_due_amount > 0}
		<span
			class="whitespace-nowrap tabular-nums {row.is_overdue
				? 'font-medium text-error-strong'
				: 'text-text'}"
		>
			{formatCurrency(row.balance_due_amount, row.currency)}
		</span>
	{:else}
		<span class="text-text-subtle">—</span>
	{/if}
{/snippet}

{#snippet statSkeleton()}
	<div class="rounded-card border border-border bg-surface px-4 py-3 shadow-sm" aria-busy="true">
		<div class="h-3 w-24 animate-pulse rounded bg-border/70"></div>
		<div class="mt-2 h-6 w-12 animate-pulse rounded bg-border/70"></div>
		<div class="mt-2 h-3 w-32 animate-pulse rounded bg-border/70"></div>
	</div>
{/snippet}

<section class="space-y-5">
	<PageHeader title={m.invoices()} description={m.invoices_description()} icon={BadgeEuro}>
		{#snippet actions()}
			<PermissionGuard permission={PERMISSIONS.INVOICE.CREATE}>
				<!-- A link styled as the primary button; Button only renders a <button>. -->
				<!-- createInvoiceHref is built with resolve() and then localized. -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					href={createInvoiceHref}
					class="inline-flex h-9 items-center justify-center gap-2 rounded-control bg-btn-primary-bg px-3.5 text-sm font-semibold text-btn-primary-text shadow-sm transition hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none"
				>
					<Plus class="h-4 w-4" aria-hidden="true" />{m.create_invoice()}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</PermissionGuard>
		{/snippet}
	</PageHeader>

	<!-- One error banner per page: the list error wins; the stats error shows only when the list loaded. -->
	{#await invoicesDataPromise then invoicesData}
		{#if invoicesData.loadError}
			<InlineErrorBanner message={invoicesData.loadError} onRetry={retryInvoices} />
		{:else if invoiceStatsPromise}
			{#await invoiceStatsPromise then statsData}
				{#if statsData.loadError}
					<InlineErrorBanner
						message={statsData.loadError}
						onRetry={() => invalidate('app:invoices:stats')}
					/>
				{/if}
			{/await}
		{/if}
	{/await}

	{#if invoiceStatsPromise}
		{#await invoiceStatsPromise}
			<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
				{#each [1, 2, 3, 4] as skeletonIndex (skeletonIndex)}
					{@render statSkeleton()}
				{/each}
			</div>
		{:then statsData}
			{#if !statsData.loadError}
				<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
					<StatCard
						label={m.total_invoices()}
						value={statsData.stats.total_invoices}
						description={m.all_time()}
						icon={FileText}
					/>
					<StatCard
						label={m.outstanding_balance()}
						value={formatCurrency(statsData.stats.outstanding_balance, statsData.stats.currency)}
						description={m.all_time_eur()}
						icon={Clock}
						color="amber"
					/>
					<StatCard
						label={m.received_payments()}
						value={formatCurrency(statsData.stats.received_payments, statsData.stats.currency)}
						description={m.all_time_eur()}
						icon={Wallet}
						color="emerald"
					/>
					<StatCard
						label={m.overdue_amount()}
						value={formatCurrency(statsData.stats.overdue_amount, statsData.stats.currency)}
						description={m.all_time_eur()}
						icon={AlertCircle}
						color="rose"
					/>
				</div>
			{/if}
		{/await}
	{/if}

	{#await invoicesDataPromise}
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
			sortColumn={initial.filters.sort_by}
			sortDirection={initial.filters.sort_dir}
			onSort={sortInvoices}
			caption={m.all_invoices_title()}
			toolbar={tableToolbar}
			cells={{
				invoice_number: invoiceCell,
				client: clientCell,
				file_number: fileNumberCell,
				sender: senderCell,
				status: statusCell,
				issue_date: issueDateCell,
				due_date: dueDateCell,
				gross_total_amount: amountCell,
				balance_due: balanceDueCell,
				actions: actionsCell
			}}
		/>
	{:then invoicesData}
		{@const invoices = invoicesData.invoices}
		<DataTable
			{columns}
			rows={invoices}
			pagination={{
				mode: 'server',
				page: invoicesData.pagination.page,
				pageSize: invoicesData.pagination.pageSize,
				totalCount: invoicesData.pagination.count,
				onPageChange: (nextPage) => updateQuery(nextPage, { ...filters })
			}}
			rowKey="id"
			sortColumn={initial.filters.sort_by}
			sortDirection={initial.filters.sort_dir}
			onSort={sortInvoices}
			caption={m.all_invoices_title()}
			toolbar={tableToolbar}
			empty={invoicesData.pagination.count > 0 && invoices.length === 0
				? {
						title: m.no_invoices_on_page(),
						action: { label: m.back_to_first_page(), onClick: () => updateQuery(1, { ...filters }) }
					}
				: emptyState}
			cells={{
				invoice_number: invoiceCell,
				client: clientCell,
				file_number: fileNumberCell,
				sender: senderCell,
				status: statusCell,
				issue_date: issueDateCell,
				due_date: dueDateCell,
				gross_total_amount: amountCell,
				balance_due: balanceDueCell,
				actions: actionsCell
			}}
		/>
	{/await}
</section>
