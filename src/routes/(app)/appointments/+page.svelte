<script lang="ts">
	import { FolderClock, Check, Repeat } from 'lucide-svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import DataTable, { type DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Tabs, { type TabItem } from '$lib/components/ui/Tabs.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import DatePicker from '$lib/components/ui/DatePicker.svelte';
	import Combobox from '$lib/components/ui/Combobox.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import { listEmployees } from '$lib/api/employees';
	import { setEventWorkApproval } from '$lib/api/events';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { getToastState } from '$lib/state/toast.svelte';
	import type { WorkApprovalQueueItemResponse, WorkApprovalStatus } from '$lib/types/api';
	import type { PageData } from './$types';
	import type { WorkApprovalCounts } from './+page';
	import { m } from '$lib/paraglide/messages';
	import { getLocale, localizeHref } from '$lib/paraglide/runtime';

	type Row = WorkApprovalQueueItemResponse;

	let { data } = $props<{ data: PageData }>();
	const toast = getToastState();
	const auth = getAuthState();
	const canApprove = $derived(auth.hasPermission(PERMISSIONS.APPOINTMENT.WORK_APPROVAL_UPDATE));

	const queuePromise = $derived(data.approvalQueueData);
	const activeTab = $derived<WorkApprovalStatus>(data.initial.tab);
	const currentPage = $derived(data.initial.page);
	const pageSize = $derived(data.initial.pageSize);

	// ─── Dates ──────────────────────────────────────────────
	// The URL holds an exclusive end (midnight after the last day); the pickers show the last day.
	const DAY_MS = 24 * 60 * 60 * 1000;
	// The server allows at most 90 days; the end date counts as a whole day.
	const MAX_RANGE_DAYS = 90;
	const isoDate = (date: Date) => date.toISOString().slice(0, 10);
	const shiftDays = (dateOnly: string, days: number) =>
		isoDate(new Date(new Date(`${dateOnly}T00:00:00Z`).getTime() + days * DAY_MS));
	const daysBetween = (from: string, to: string) =>
		Math.round(
			(new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / DAY_MS
		);

	let startDate = $derived(data.initial.filters.startAt.slice(0, 10));
	let endDate = $derived(isoDate(new Date(new Date(data.initial.filters.endAt).getTime() - 1)));
	let employeeId = $derived(data.initial.filters.employeeIds[0] ?? '');
	let employeeName = $state('');

	// ─── Tabs ───────────────────────────────────────────────
	let counts = $state<WorkApprovalCounts | null>(null);
	$effect(() => {
		let current = true;
		queuePromise.then((r: { counts: WorkApprovalCounts | null }) => {
			if (current && r.counts) counts = r.counts;
		});
		return () => {
			current = false;
		};
	});

	const tabItems = $derived<TabItem[]>([
		{ value: 'pending', label: m.work_approvals_tab_review(), count: counts?.pending },
		{ value: 'approved', label: m.approved(), count: counts?.approved },
		{ value: 'rejected', label: m.rejected(), count: counts?.rejected }
	]);

	const isTab = (value: string): value is WorkApprovalStatus =>
		value === 'pending' || value === 'approved' || value === 'rejected';

	// ─── Navigation ─────────────────────────────────────────
	// Filters and paging replace the history entry; switching tabs adds one, so Back returns to it.
	const navigate = (changes: Record<string, string | null>, replaceState = true) => {
		const params = new URL(page.url).searchParams;
		for (const [key, value] of Object.entries(changes)) {
			if (value === null || value === '') params.delete(key);
			else params.set(key, value);
		}
		const pathname = localizeHref(resolve('/(app)/appointments'));
		const query = params.toString();
		// The pathname is already produced by resolve() and then localized.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(`${pathname}${query ? `?${query}` : ''}`, {
			replaceState,
			keepFocus: true,
			noScroll: true
		});
	};

	const selectTab = (value: string) => {
		if (!isTab(value) || value === activeTab) return;
		navigate({ tab: value, page: null }, false);
	};

	const applyDates = (changed: 'start' | 'end') => {
		if (!startDate || !endDate) return;
		if (daysBetween(startDate, endDate) < 0) {
			if (changed === 'start') endDate = startDate;
			else startDate = endDate;
		}
		if (daysBetween(startDate, endDate) + 1 > MAX_RANGE_DAYS) {
			if (changed === 'start') endDate = shiftDays(startDate, MAX_RANGE_DAYS - 1);
			else startDate = shiftDays(endDate, -(MAX_RANGE_DAYS - 1));
			toast.warning(m.date_range_max_90_days());
		}
		navigate({
			start_at: `${startDate}T00:00:00.000Z`,
			end_at: `${shiftDays(endDate, 1)}T00:00:00.000Z`,
			page: null
		});
	};

	const applyEmployee = (value: string) => navigate({ employee_ids: value || null, page: null });

	async function loadEmployeeOptions(query: string) {
		const res = await listEmployees({ search: query, pageSize: 20 });
		return res.data.results.map((emp) => ({
			label: `${emp.first_name} ${emp.last_name}`,
			value: emp.id
		}));
	}

	// ─── Approving ──────────────────────────────────────────
	const rowKey = (row: Row) => `${row.event_id}-${row.recurrence_id ?? 'master'}`;

	let busy = $state<Record<string, boolean>>({});
	let bulkBusy = $state(false);
	let selected = $state<Record<string, boolean>>({});

	// A new list (tab, page, filters or a refresh) starts with nothing selected.
	$effect(() => {
		void queuePromise;
		selected = {};
	});

	const selectionOf = (rows: Row[]) => rows.filter((row) => selected[rowKey(row)]);

	const toggleAll = (rows: Row[], checked: boolean) => {
		selected = checked ? Object.fromEntries(rows.map((row) => [rowKey(row), true])) : {};
	};

	const approve = (row: Row) =>
		setEventWorkApproval(row.event_id, {
			status: 'approved',
			recurrence_id: row.recurrence_id
		});

	async function handleApprove(row: Row) {
		const key = rowKey(row);
		busy[key] = true;
		try {
			await approve(row);
			toast.success(m.appointment_approved_success());
			await invalidateAll();
		} catch (error) {
			console.error('Failed to approve appointment:', error);
			toast.error(m.appointment_approve_failed());
		} finally {
			busy[key] = false;
		}
	}

	// One request per appointment, one after the other: occurrences of the same recurring
	// series update the same series on the server.
	async function approveSelected(rows: Row[]) {
		const targets = selectionOf(rows);
		if (targets.length === 0) return;
		bulkBusy = true;
		let done = 0;
		for (const row of targets) {
			try {
				await approve(row);
				done++;
			} catch (error) {
				console.error('Failed to approve appointment:', error);
			}
		}
		if (done === targets.length) toast.success(m.appointments_approved_count({ count: done }));
		else toast.error(m.appointments_approved_partial({ done, total: targets.length }));
		try {
			await invalidateAll();
		} finally {
			bulkBusy = false;
		}
	}

	let rejectModalOpen = $state(false);
	let rowToReject = $state<Row | null>(null);
	let rejectionReason = $state('');

	function openRejectModal(row: Row) {
		rowToReject = row;
		rejectionReason = '';
		rejectModalOpen = true;
	}

	async function submitReject() {
		if (!rowToReject || !rejectionReason.trim()) return;
		const row = rowToReject;
		const key = rowKey(row);
		busy[key] = true;
		rejectModalOpen = false;
		try {
			await setEventWorkApproval(row.event_id, {
				status: 'rejected',
				recurrence_id: row.recurrence_id,
				rejection_reason: rejectionReason.trim()
			});
			toast.success(m.appointment_rejected_success());
			await invalidateAll();
		} catch (error) {
			console.error('Failed to reject appointment:', error);
			toast.error(m.appointment_reject_failed());
		} finally {
			busy[key] = false;
			rowToReject = null;
			rejectionReason = '';
		}
	}

	// ─── Formatting ─────────────────────────────────────────
	const intlLocale = $derived(getLocale() === 'nl' ? 'nl-NL' : 'en-GB');
	const formatDay = (iso: string) =>
		new Date(iso).toLocaleDateString(intlLocale, {
			weekday: 'short',
			day: 'numeric',
			month: 'short'
		});
	const formatTime = (iso: string) =>
		new Date(iso).toLocaleTimeString(intlLocale, { hour: '2-digit', minute: '2-digit' });
	const formatDuration = (start: string, end: string) => {
		const minutes = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000);
		const hours = Math.floor(minutes / 60);
		const rest = minutes % 60;
		if (hours === 0) return `${rest}m`;
		return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
	};
	const initials = (name: string) =>
		name
			.split(' ')
			.filter(Boolean)
			.map((part) => part[0])
			.filter((letter) => letter === letter.toUpperCase())
			.join('')
			.slice(0, 2)
			.toUpperCase();

	const statusTone = { pending: 'warning', approved: 'success', rejected: 'error' } as const;
	const statusLabel = (status: WorkApprovalStatus) =>
		status === 'approved' ? m.approved() : status === 'rejected' ? m.rejected() : m.pending();

	const showSelection = $derived(activeTab === 'pending' && canApprove);

	const columns = $derived<DataTableColumn[]>([
		...(showSelection ? [{ key: 'select', label: '', width: '40px' }] : []),
		{ key: 'date', label: m.date() },
		{ key: 'time', label: m.time() },
		{ key: 'employee', label: m.employee() },
		{ key: 'title', label: m.appointment_column() },
		{ key: 'clients', label: m.clients() },
		activeTab === 'pending'
			? { key: 'actions', label: '', align: 'right' as const }
			: { key: 'status', label: m.status() }
	]);

	const tableCells = {
		select: selectCell,
		date: dateCell,
		time: timeCell,
		employee: employeeCell,
		title: titleCell,
		clients: clientsCell,
		status: statusCell,
		actions: actionsCell
	};
</script>

<svelte:head>
	<title>{m.work_approvals()} | MaiCare</title>
</svelte:head>

{#snippet selectCell(row: Row)}
	<Checkbox
		checked={!!selected[rowKey(row)]}
		onCheckedChange={(checked) => (selected[rowKey(row)] = checked)}
		ariaLabel={m.select_appointment({ title: row.title })}
		disabled={bulkBusy}
	/>
{/snippet}

{#snippet dateCell(row: Row)}
	<span class="whitespace-nowrap text-text">{formatDay(row.start_at)}</span>
{/snippet}

{#snippet timeCell(row: Row)}
	<span class="whitespace-nowrap text-text tabular-nums"
		>{formatTime(row.start_at)}–{formatTime(row.end_at)}
		<span class="text-text-subtle">· {formatDuration(row.start_at, row.end_at)}</span></span
	>
{/snippet}

{#snippet employeeCell(row: Row)}
	<div class="flex items-center gap-2.5">
		<span
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-brand"
			aria-hidden="true">{initials(row.organizer_employee.name)}</span
		>
		<span
			class="block max-w-[170px] truncate whitespace-nowrap text-text"
			title={row.organizer_employee.name}>{row.organizer_employee.name}</span
		>
	</div>
{/snippet}

{#snippet titleCell(row: Row)}
	<span class="flex items-center gap-1.5">
		<span class="block max-w-[220px] truncate whitespace-nowrap text-text" title={row.title}
			>{row.title || '—'}</span
		>
		{#if row.recurrence_id}
			<Repeat class="h-3.5 w-3.5 shrink-0 text-text-subtle" aria-label={m.recurring()} />
		{/if}
	</span>
{/snippet}

{#snippet clientsCell(row: Row)}
	{#if row.attendee_clients.length === 0}
		<span class="text-text-subtle">—</span>
	{:else}
		{@const [first, ...others] = row.attendee_clients}
		<span
			class="flex items-center gap-1.5 whitespace-nowrap"
			title={row.attendee_clients.map((client) => client.name).join(', ')}
		>
			<span class="block max-w-[150px] truncate text-text">{first.name}</span>
			{#if others.length > 0}
				<span class="rounded-full bg-bg px-1.5 py-0.5 text-xs text-text-muted"
					><span aria-hidden="true">+{others.length}</span><span class="sr-only"
						>{m.more_clients({ count: others.length })}</span
					></span
				>
			{/if}
		</span>
	{/if}
{/snippet}

{#snippet statusCell(row: Row)}
	<Badge tone={statusTone[row.work_approval_status]} dot>
		{statusLabel(row.work_approval_status)}
	</Badge>
{/snippet}

{#snippet actionsCell(row: Row)}
	{#if canApprove && row.work_approval_status === 'pending'}
		<div class="flex items-center justify-end gap-1.5">
			<Button
				variant="secondary"
				size="sm"
				class="h-7!"
				title={m.approve_appointment_title()}
				isLoading={busy[rowKey(row)]}
				disabled={busy[rowKey(row)] || bulkBusy}
				onclick={() => handleApprove(row)}
			>
				{#if !busy[rowKey(row)]}<Check class="h-3.5 w-3.5" aria-hidden="true" />{/if}
				{m.approve()}
			</Button>
			<Button
				variant="ghost"
				size="sm"
				class="h-7! text-error-strong hover:bg-error/10"
				title={m.reject_appointment_title()}
				disabled={busy[rowKey(row)] || bulkBusy}
				onclick={() => openRejectModal(row)}
			>
				{m.reject()}
			</Button>
		</div>
	{:else}
		<Badge tone={statusTone[row.work_approval_status]} dot>
			{statusLabel(row.work_approval_status)}
		</Badge>
	{/if}
{/snippet}

{#snippet filters()}
	<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
		<div class="flex items-center gap-2">
			<div class="min-w-0 flex-1 sm:w-40 sm:flex-none">
				<DatePicker
					bind:value={startDate}
					maxDate={endDate}
					onchange={() => applyDates('start')}
					id="approvals-start"
				/>
			</div>
			<span class="text-text-subtle" aria-hidden="true">–</span>
			<div class="min-w-0 flex-1 sm:w-40 sm:flex-none">
				<DatePicker
					bind:value={endDate}
					minDate={startDate}
					onchange={() => applyDates('end')}
					id="approvals-end"
				/>
			</div>
		</div>
		<div class="w-full sm:w-56">
			<Combobox
				bind:value={employeeId}
				bind:displayValue={employeeName}
				loadOptions={loadEmployeeOptions}
				placeholder={m.all_employees()}
				onchange={applyEmployee}
			/>
		</div>
	</div>
{/snippet}

{#snippet toolbarFor(rows: Row[])}
	{@const chosen = selectionOf(rows).length}
	<div class="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		{#if showSelection && rows.length > 0}
			<div class="flex h-9 items-center gap-3">
				<Checkbox
					checked={chosen > 0 && chosen === rows.length}
					indeterminate={chosen > 0 && chosen < rows.length}
					onCheckedChange={(checked) => toggleAll(rows, checked)}
					label={chosen > 0 ? m.selected_count({ count: chosen }) : m.select_all_on_page()}
					disabled={bulkBusy}
				/>
				{#if chosen > 0}
					<Button size="sm" isLoading={bulkBusy} onclick={() => approveSelected(rows)}>
						{#if !bulkBusy}<Check class="h-4 w-4" aria-hidden="true" />{/if}
						{m.approve_count({ count: chosen })}
					</Button>
					<Button variant="ghost" size="sm" disabled={bulkBusy} onclick={() => (selected = {})}>
						{m.clear_selection()}
					</Button>
				{/if}
			</div>
		{:else}
			<span class="hidden lg:block"></span>
		{/if}
		{@render filters()}
	</div>
{/snippet}

{#snippet loadingToolbar()}
	{@render toolbarFor([])}
{/snippet}

<section class="space-y-6">
	<PageHeader
		title={m.work_approvals()}
		description={m.work_approvals_description()}
		icon={FolderClock}
	/>

	{#await queuePromise then result}
		{#if result.loadError}
			<InlineErrorBanner
				title={m.unable_to_load_appointments()}
				message={result.loadError}
				onRetry={() => invalidateAll()}
			/>
		{/if}
	{/await}

	<div class="rounded-card border border-border bg-surface shadow-sm">
		<Tabs
			items={tabItems}
			value={activeTab}
			onValueChange={selectTab}
			label={m.work_approvals_list_label()}
			listClass="px-3 sm:px-4"
		>
			{#await queuePromise}
				<DataTable
					surface="plain"
					caption={m.work_approvals()}
					{columns}
					loading
					pagination={false}
					toolbar={loadingToolbar}
				/>
			{:then result}
				{#snippet toolbar()}
					{@render toolbarFor(result.items)}
				{/snippet}
				<DataTable
					surface="plain"
					caption={m.work_approvals()}
					{columns}
					rows={result.items}
					rowKey={(row: Row) => rowKey(row)}
					cells={tableCells}
					{toolbar}
					pagination={result.total > 0
						? {
								mode: 'server',
								page: currentPage,
								pageSize,
								totalCount: result.total,
								onPageChange: (next) => navigate({ page: String(next) })
							}
						: false}
					empty={activeTab === 'pending' && !result.loadError
						? {
								title: m.nothing_to_review_title(),
								description: m.nothing_to_review_description()
							}
						: { title: m.no_appointments_to_review(), description: m.no_matching_items() }}
				/>
			{/await}
		</Tabs>
	</div>
</section>

<Modal
	bind:open={rejectModalOpen}
	title={m.reject_appointment()}
	description={m.reject_appointment_description()}
	size="md"
>
	<div class="space-y-4">
		<p class="text-sm text-text-muted">
			{m.rejection_recorded_note()}
		</p>
		<Textarea
			bind:value={rejectionReason}
			placeholder={m.enter_rejection_reason()}
			required
			rows={4}
		/>
	</div>
	{#snippet footer()}
		<div class="flex w-full items-center justify-end gap-3">
			<Button variant="ghost" onclick={() => (rejectModalOpen = false)}>{m.cancel()}</Button>
			<Button
				variant="destructive"
				onclick={submitReject}
				disabled={!rejectionReason.trim() || (rowToReject ? busy[rowKey(rowToReject)] : false)}
			>
				{m.confirm_rejection()}
			</Button>
		</div>
	{/snippet}
</Modal>
