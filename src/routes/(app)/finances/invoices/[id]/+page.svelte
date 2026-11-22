<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { beforeNavigate, goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Download, FileText, Lock, Pencil, Plus, Trash2 } from 'lucide-svelte';
	import type { InvoiceDetailLoadResult, InvoiceDetailView } from './+page';
	import type { InvoicePaymentView, InvoicePaymentsLoadResult } from './+layout';
	import { creditInvoice, generateInvoicePdf, updateInvoice } from '$lib/api/invoices';
	import { listClientContracts } from '$lib/api/clients';
	import AddInvoicePaymentSheet from '$lib/components/forms/AddInvoicePaymentSheet.svelte';
	import EditInvoicePaymentSheet from '$lib/components/forms/EditInvoicePaymentSheet.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import DatePicker from '$lib/components/ui/DatePicker.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Sheet from '$lib/components/ui/Sheet.svelte';
	import PermissionGuard from '$lib/components/ui/PermissionGuard.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import type { InvoiceLine, InvoiceSource, InvoiceStatus } from '$lib/types/api/invoices';
	import { tick } from 'svelte';
	import type { ListClientContractsResponse } from '$lib/types/api/contracts';
	import type { UpdateInvoiceRequest, UpdateInvoiceLineRequest } from '$lib/types/api/invoices';
	import { superForm, defaults } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import { UpdateInvoiceSchema, type UpdateInvoiceInput } from '$lib/schemas/invoice';
	import { formatFormError } from '$lib/utils/form-errors';
	import { getFormErrorNavigationOptions } from '$lib/utils/form-navigation';

	let { data } = $props<{
		data: {
			initial: { id: string };
			invoiceData: Promise<InvoiceDetailLoadResult>;
			paymentsData: Promise<InvoicePaymentsLoadResult>;
		};
	}>();

	const invoiceDataPromise: Promise<InvoiceDetailLoadResult> = $derived(data.invoiceData);
	let isGeneratingPdf = $state(false);
	let downloadPdfError = $state<string | null>(null);
	let isCreditingInvoice = $state(false);
	let creditInvoiceError = $state<string | null>(null);
	let isAddPaymentSheetOpen = $state(false);
	let isEditPaymentSheetOpen = $state(false);
	let paymentSheetInvoice = $state.raw<{
		id: string;
		currency: string;
		defaultAmount: number;
	} | null>(null);
	let selectedPayment = $state<InvoicePaymentView | null>(null);
	let editSheetKey = $state(0);
	let isEditMode = $state(false);
	let editingInvoice = $state.raw<InvoiceDetailView | null>(null);
	let isSavingInvoice = $state(false);
	let saveInvoiceError = $state<string | null>(null);
	const initialEditData: UpdateInvoiceInput = {
		issue_date: '',
		due_date: '',
		status: 'concept',
		warning_count: 0,
		lines: []
	};
	const { form, errors, enhance, submitting, reset } = superForm(
		defaults(initialEditData, valibotClient(UpdateInvoiceSchema)),
		{
			validators: valibotClient(UpdateInvoiceSchema),
			SPA: true,
			dataType: 'json',
			resetForm: false,
			...getFormErrorNavigationOptions(),
			onUpdate: async ({ form: result }) => {
				if (!result.valid) {
					saveInvoiceError = m.fix_line_fields_before_saving();
					return;
				}
				if (editingInvoice) await handleSaveInvoice(editingInvoice, result.data);
			}
		}
	);
	const draftLines = $derived($form.lines);
	let contractOptions = $state.raw<Array<{ value: string; label: string }>>([]);
	let contractsLoadError = $state<string | null>(null);
	let isLoadingContracts = $state(false);
	let originalLineOrder = $state.raw<string[]>([]);
	let initialDraftSnapshot = $state('');
	let contractRequestId = 0;
	const draftSnapshot = $derived(JSON.stringify($form));
	const hasUnsavedChanges = $derived(isEditMode && draftSnapshot !== initialDraftSnapshot);
	beforeNavigate(({ cancel, to }) => {
		if (isSavingInvoice || $submitting) {
			cancel();
			return;
		}
		if (hasUnsavedChanges && !confirm(m.discard_invoice_changes_confirmation())) {
			cancel();
			return;
		}
		if (to?.params?.id !== invoiceId) {
			contractRequestId += 1;
			isEditMode = false;
			editingInvoice = null;
			reset({ data: initialEditData });
			isAddPaymentSheetOpen = false;
			isEditPaymentSheetOpen = false;
			paymentSheetInvoice = null;
			selectedPayment = null;
		}
	});
	const refreshInvoice = () => invalidate('invoice:detail:' + invoiceId);
	const refreshPayments = () => invalidate('invoice:payments:' + invoiceId);
	const refreshInvoiceSummary = async () => {
		await Promise.all([
			refreshInvoice(),
			invalidate('app:invoices:list'),
			invalidate('app:invoices:stats')
		]);
	};
	const refreshInvoiceResources = async () => {
		await Promise.all([refreshInvoiceSummary(), refreshPayments()]);
	};
	const invoiceId = $derived(data.initial.id);

	type DraftLine = UpdateInvoiceInput['lines'][number];

	const invoiceStatuses = $derived([
		{ value: 'concept', label: m.concept() },
		{ value: 'outstanding', label: m.outstanding_status() },
		{ value: 'partially_paid', label: m.partially_paid() },
		{ value: 'paid', label: m.paid() },
		{ value: 'expired', label: m.expired() },
		{ value: 'overpaid', label: m.overpaid() },
		{ value: 'imported', label: m.imported_status() },
		{ value: 'canceled', label: m.canceled() }
	]);

	const lineTypeOptions = $derived([
		{ value: 'contract', label: m.contract_type_label() },
		{ value: 'manual', label: m.manual() },
		{ value: 'adjustment', label: m.adjustment() }
	]);

	const unitOptions = $derived([
		{ value: 'item', label: m.item() },
		{ value: 'hour', label: m.hour() },
		{ value: 'day', label: m.day() },
		{ value: 'minute', label: m.minute() }
	]);

	const serviceTypeOptions = $derived([
		{ value: 'ambulante', label: m.ambulante() },
		{ value: 'accommodation', label: m.accommodation() }
	]);

	const statusMeta = $derived<Record<InvoiceStatus, { label: string; tone: BadgeTone }>>({
		paid: { label: m.paid(), tone: 'success' },
		outstanding: { label: m.outstanding_status(), tone: 'warning' },
		partially_paid: { label: m.partially_paid(), tone: 'info' },
		expired: { label: m.expired(), tone: 'error' },
		overpaid: { label: m.overpaid(), tone: 'brand' },
		canceled: { label: m.canceled(), tone: 'neutral' },
		concept: { label: m.concept(), tone: 'neutral' },
		imported: { label: m.imported_status(), tone: 'brand' }
	});

	const paymentStatusMeta = $derived<
		Record<InvoicePaymentView['status'], { label: string; tone: BadgeTone }>
	>({
		completed: { label: m.completed(), tone: 'success' },
		pending: { label: m.pending(), tone: 'warning' },
		failed: { label: m.failed(), tone: 'error' },
		reversed: { label: m.reversed(), tone: 'neutral' },
		refunded: { label: m.refunded(), tone: 'brand' }
	});

	const auth = getAuthState();
	const canUpdateInvoice = $derived(auth.hasPermission(PERMISSIONS.INVOICE.UPDATE));
	const canCreateInvoice = $derived(auth.hasPermission(PERMISSIONS.INVOICE.CREATE));
	const canViewPayments = $derived(auth.hasPermission(PERMISSIONS.INVOICE.PAYMENT_VIEW));
	const canCreatePayment = $derived(auth.hasPermission(PERMISSIONS.INVOICE.PAYMENT_CREATE));
	const canUpdatePayment = $derived(auth.hasPermission(PERMISSIONS.INVOICE.PAYMENT_UPDATE));
	let creditConfirmOpen = $state(false);

	// The invoice number replaces the generic "Detail" crumb once the invoice has loaded.
	let invoiceNumber = $state('');
	$effect(() => {
		let cancelled = false;
		invoiceNumber = '';
		void invoiceDataPromise.then((result: InvoiceDetailLoadResult) => {
			if (!cancelled) invoiceNumber = result.invoice?.invoiceNumber ?? '';
		});
		return () => {
			cancelled = true;
		};
	});
	const breadcrumbs = getBreadcrumbsState();
	$effect(() => {
		breadcrumbs.items = [
			{ label: m.breadcrumb_home(), href: '/dashboard' },
			{ label: m.breadcrumb_finances() },
			{ label: m.invoices(), href: '/finances/invoices' },
			{ label: invoiceNumber || m.invoice_details() }
		];
		return () => {
			breadcrumbs.items = [];
		};
	});

	const resolveLocale = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');
	const paymentMethodLabels = $derived<Record<string, string>>({
		bank_transfer: m.bank_transfer(),
		sepa_direct_debit: m.sepa_direct_debit(),
		ideal: m.ideal(),
		credit_card: m.credit_card(),
		check: m.check(),
		cash: m.cash(),
		card: m.card(),
		other: m.other()
	});
	function invoiceSourceLabel(source: InvoiceSource): string {
		switch (source) {
			case 'auto':
				return m.auto();
			case 'manual':
				return m.manual();
			case 'imported':
				return m.imported_status();
		}
	}

	const formatDate = (date: string | null | undefined) => {
		if (!date) return m.not_available_short();
		const parsed = new Date(date);
		if (Number.isNaN(parsed.getTime())) return m.not_available_short();
		return new Intl.DateTimeFormat(resolveLocale(), {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		}).format(parsed);
	};

	const formatDateTime = (date: string | null | undefined) => {
		if (!date) return m.not_available_short();
		const parsed = new Date(date);
		if (Number.isNaN(parsed.getTime())) return m.not_available_short();
		return new Intl.DateTimeFormat(resolveLocale(), {
			day: '2-digit',
			month: 'short',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		}).format(parsed);
	};

	const formatCurrency = (amount: number | null | undefined, currencyCode: string = 'EUR') => {
		if (amount === null || amount === undefined) return m.not_available_short();
		return new Intl.NumberFormat(resolveLocale(), {
			style: 'currency',
			currency: currencyCode
		}).format(amount);
	};

	const calculateBalance = (gross: number, prc: number) => {
		return Math.max(0, gross - gross * (prc / 100));
	};

	const DAY_MS = 24 * 60 * 60 * 1000;

	/** Days past the due date while money is still open; 0 when not overdue. */
	const daysOverdue = (invoice: InvoiceDetailView, balance: number) => {
		if (invoice.invoiceType === 'credit_note' || balance <= 0) return 0;
		if (['paid', 'canceled', 'overpaid'].includes(invoice.status)) return 0;
		const dueTime = Date.parse(invoice.dueDate);
		if (Number.isNaN(dueTime)) return 0;
		// Compare calendar days: whole days between the due date and today.
		const dayIndex = (time: number) =>
			Math.floor((time - new Date(time).getTimezoneOffset() * 60_000) / DAY_MS);
		return Math.max(0, dayIndex(Date.now()) - dayIndex(dueTime));
	};

	const formatPeriod = (start: string, end: string | null) =>
		end
			? `${formatDate(start)} – ${formatDate(end)}`
			: `${formatDate(start)} – ${m.ongoing_label()}`;

	const quantityLabel = (quantity: number, unit: string) => {
		const count = String(quantity);
		if (unit === 'hour') return m.qty_hours({ count });
		if (unit === 'day') return m.qty_days({ count });
		if (unit === 'minute') return m.qty_minutes({ count });
		return m.qty_items({ count });
	};

	const serviceLabel = (line: InvoiceLine) =>
		line.service_type === 'ambulante' ? m.ambulante() : m.accommodation();

	/** Title and meta for a line; the service type stands in when there is no description. */
	const lineText = (line: InvoiceLine) => {
		const description = line.description?.trim();
		const period = line.period_start ? formatPeriod(line.period_start, line.period_end) : '';
		return {
			title: description || serviceLabel(line),
			meta: [description ? serviceLabel(line) : '', period].filter(Boolean).join(' · ')
		};
	};

	const paymentMeta = (payment: InvoicePaymentView) =>
		[
			m.payment_line({
				date: formatDate(payment.date),
				method: paymentMethodLabels[payment.method] ?? payment.method
			}),
			payment.reference ? m.payment_reference({ reference: payment.reference }) : ''
		]
			.filter(Boolean)
			.join(' · ');

	const detailRows = (invoice: InvoiceDetailView) => {
		const rows: { label: string; value: string; tone?: string }[] = [
			{ label: m.issued_label(), value: formatDate(invoice.issueDate) },
			{ label: m.due_label(), value: formatDate(invoice.dueDate) }
		];
		if (invoice.periodStart) {
			rows.push({ label: m.period(), value: formatPeriod(invoice.periodStart, invoice.periodEnd) });
		}
		rows.push(
			{
				label: m.invoice_type(),
				value: invoice.invoiceType === 'credit_note' ? m.credit_note() : m.standard_invoice()
			},
			{ label: m.source(), value: invoiceSourceLabel(invoice.source) }
		);
		if (invoice.warningCount > 0) {
			rows.push({ label: m.warning_count(), value: String(invoice.warningCount) });
		}
		rows.push(
			{ label: m.created(), value: formatDateTime(invoice.createdAt) },
			{ label: m.updated(), value: formatDateTime(invoice.updatedAt) }
		);
		return rows;
	};

	const toDateInputValue = (value: string | null | undefined) => {
		if (!value) return '';
		const date = new Date(value);
		return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
	};

	const toRFC3339 = (value: string) => {
		if (!value) return '';
		return `${value}T00:00:00Z`;
	};

	const lineNet = (line: DraftLine) => Number(line.quantity) * Number(line.unit_price);
	const lineVat = (line: DraftLine) => lineNet(line) * (Number(line.vat_rate) / 100);
	const lineGross = (line: DraftLine) => lineNet(line) + lineVat(line);

	const draftTotals = $derived.by(() => {
		let net = 0;
		let vat = 0;
		let gross = 0;

		for (const line of draftLines) {
			net += lineNet(line);
			vat += lineVat(line);
			gross += lineGross(line);
		}

		return { net, vat, gross };
	});

	function toDraftLine(line: InvoiceLine): DraftLine {
		const periodStart = toDateInputValue(line.period_start);
		const periodEnd = toDateInputValue(line.period_end) || periodStart;

		return {
			id: line.id,
			line_type: line.line_type,
			contract_id: line.contract_id ?? '',
			service_type: line.service_type,
			description: line.description,
			period_start: periodStart,
			period_end: periodEnd,
			quantity: Number(line.quantity),
			unit: line.unit,
			unit_price: Number(line.unit_price),
			vat_rate: Number(line.vat_rate)
		};
	}

	function createEmptyDraftLine(): DraftLine {
		return {
			id: crypto.randomUUID(),
			line_type: 'manual',
			contract_id: '',
			service_type: 'ambulante',
			description: '',
			period_start: $form.issue_date,
			period_end: $form.due_date,
			quantity: 1,
			unit: 'hour',
			unit_price: 0,
			vat_rate: 21
		};
	}

	function addDraftLine() {
		$form.lines = [...draftLines, createEmptyDraftLine()];
	}

	function removeDraftLine(id: string) {
		$form.lines = draftLines.filter((line) => line.id !== id);
	}

	async function loadContractOptions(clientId: string) {
		const requestId = ++contractRequestId;
		contractsLoadError = null;
		isLoadingContracts = true;
		try {
			const res = await listClientContracts(clientId, 1, 100);
			if (requestId !== contractRequestId) return;
			contractOptions = (res.data.results ?? []).map((contract: ListClientContractsResponse) => ({
				value: contract.id,
				label: contract.care_name
			}));
		} catch (error) {
			if (requestId !== contractRequestId) return;
			contractOptions = [];
			contractsLoadError = error instanceof Error ? error.message : m.failed_load_contracts();
		} finally {
			if (requestId === contractRequestId) isLoadingContracts = false;
		}
	}

	function retryContractOptions() {
		if (editingInvoice) void loadContractOptions(editingInvoice.clientId);
	}

	function enterEditMode(invoice: NonNullable<InvoiceDetailLoadResult['invoice']>) {
		saveInvoiceError = null;
		const draft: UpdateInvoiceInput = {
			issue_date: toDateInputValue(invoice.issueDate),
			due_date: toDateInputValue(invoice.dueDate),
			status: invoice.status,
			warning_count: invoice.warningCount,
			lines: invoice.canEditLines ? invoice.lines.map(toDraftLine) : []
		};
		reset({ data: draft });
		originalLineOrder = invoice.lines.map((line) => line.id);
		editingInvoice = structuredClone(invoice);
		initialDraftSnapshot = JSON.stringify($form);
		isEditMode = true;
		void loadContractOptions(invoice.clientId);
	}

	function cancelEditMode() {
		if (isSavingInvoice || $submitting) return;
		if (hasUnsavedChanges && !confirm(m.discard_invoice_changes_confirmation())) return;
		contractRequestId += 1;
		reset({ data: initialEditData });
		contractOptions = [];
		isEditMode = false;
		editingInvoice = null;
		saveInvoiceError = null;
	}

	function requestCloseEditor() {
		cancelEditMode();
		return false;
	}

	function toUpdateLinePayload(
		line: DraftLine,
		issueDate: string,
		dueDate: string
	): UpdateInvoiceLineRequest {
		const normalizedPeriodStart = line.period_start || issueDate;
		const normalizedPeriodEnd = line.period_end || normalizedPeriodStart || dueDate;

		return {
			line_type: line.line_type,
			contract_id: line.line_type === 'contract' ? line.contract_id || null : null,
			service_type: line.service_type,
			description: line.description,
			period_start: toRFC3339(normalizedPeriodStart),
			period_end: toRFC3339(normalizedPeriodEnd),
			quantity: Number(line.quantity),
			unit: line.unit,
			unit_price: Number(line.unit_price),
			vat_rate: Number(line.vat_rate)
		};
	}

	function buildUpdatePayload(values: UpdateInvoiceInput) {
		const payload: UpdateInvoiceRequest = {
			issue_date: toRFC3339(values.issue_date),
			due_date: toRFC3339(values.due_date),
			status: values.status,
			warning_count: values.warning_count,
			lines: values.lines.map((line) =>
				toUpdateLinePayload(line, values.issue_date, values.due_date)
			)
		};

		return payload;
	}

	async function handleSaveInvoice(
		invoice: NonNullable<InvoiceDetailLoadResult['invoice']>,
		values: UpdateInvoiceInput
	) {
		if (isSavingInvoice) return;
		saveInvoiceError = null;
		if (invoice.canEditLines && invoice.lineUpdateMode === 'appointment_linked') {
			if (values.lines.length !== invoice.lines.length) {
				saveInvoiceError = m.appointment_linked_requires_same_line_count();
				return;
			}

			const currentOrder = values.lines.map((line) => line.id);
			if (JSON.stringify(currentOrder) !== JSON.stringify(originalLineOrder)) {
				saveInvoiceError = m.appointment_linked_requires_original_line_order();
				return;
			}

			for (let i = 0; i < values.lines.length; i += 1) {
				const currentLine = values.lines[i];
				const originalLine = invoice.lines[i];
				if (
					currentLine.line_type !== originalLine.line_type ||
					(currentLine.contract_id || null) !== (originalLine.contract_id ?? null) ||
					currentLine.service_type !== originalLine.service_type
				) {
					saveInvoiceError = m.appointment_linked_no_line_changes();
					return;
				}
			}
		}

		const payload: UpdateInvoiceRequest = buildUpdatePayload(values);

		if (!invoice.canEditLines) {
			delete payload.lines;
		}
		if (payload.lines && payload.lines.length === 0) {
			saveInvoiceError = m.at_least_one_line_required();
			return;
		}

		isSavingInvoice = true;
		try {
			await updateInvoice(invoice.id, payload);
			reset({ data: initialEditData });
			contractRequestId += 1;
			contractOptions = [];
			saveInvoiceError = null;
			isEditMode = false;
			editingInvoice = null;
			await refreshInvoiceSummary();
		} catch (error) {
			saveInvoiceError = error instanceof Error ? error.message : m.failed_update_invoice();
		} finally {
			isSavingInvoice = false;
		}
	}

	function openAddPaymentSheet(invoice: InvoiceDetailView) {
		paymentSheetInvoice = {
			id: invoice.id,
			currency: invoice.currency,
			defaultAmount: calculateBalance(invoice.grossTotalAmount, invoice.paymentCompletionPrc)
		};
		isAddPaymentSheetOpen = true;
	}

	async function openEditPaymentSheet(payment: InvoicePaymentView, invoice: InvoiceDetailView) {
		paymentSheetInvoice = {
			id: invoice.id,
			currency: invoice.currency,
			defaultAmount: calculateBalance(invoice.grossTotalAmount, invoice.paymentCompletionPrc)
		};
		selectedPayment = payment;
		isEditPaymentSheetOpen = false;
		editSheetKey += 1;
		await tick();
		isEditPaymentSheetOpen = true;
	}

	const handleDownloadPdf = async (invoiceId: string) => {
		if (isGeneratingPdf) return;

		downloadPdfError = null;
		isGeneratingPdf = true;

		try {
			const response = await generateInvoicePdf(invoiceId);
			const fileUrl = response.data.file_url;

			if (!fileUrl) {
				throw new Error(m.failed_generate_invoice_pdf());
			}

			window.open(fileUrl, '_blank', 'noopener,noreferrer');
			await refreshInvoice();
		} catch (error) {
			downloadPdfError = error instanceof Error ? error.message : m.failed_generate_invoice_pdf();
		} finally {
			isGeneratingPdf = false;
		}
	};

	const handleCreditInvoice = async (invoiceId: string) => {
		if (isCreditingInvoice) return;

		creditInvoiceError = null;
		isCreditingInvoice = true;

		try {
			const response = await creditInvoice(invoiceId);
			const creditNoteId = response.data.id;

			if (!creditNoteId) {
				throw new Error(m.credit_note_missing_id());
			}

			await Promise.all([invalidate('app:invoices:list'), invalidate('app:invoices:stats')]);
			await goto(resolve('/(app)/finances/invoices/[id]', { id: creditNoteId }));
		} catch (error) {
			creditInvoiceError = error instanceof Error ? error.message : m.failed_create_credit_note();
		} finally {
			isCreditingInvoice = false;
			creditConfirmOpen = false;
		}
	};
</script>

<svelte:head>
	<title>{invoiceNumber || m.invoice_details()} | MaiCare</title>
</svelte:head>

{#snippet paymentRow(payment: InvoicePaymentView, invoice: InvoiceDetailView)}
	{@const pMeta = paymentStatusMeta[payment.status] ?? paymentStatusMeta.pending}
	<li class="flex items-center gap-3 px-5 py-3 text-sm">
		<div class="min-w-0 flex-1">
			<p class="text-text">{formatCurrency(payment.amount, invoice.currency)}</p>
			<p class="text-xs text-text-muted">
				{paymentMeta(payment)}
			</p>
		</div>
		<Badge tone={pMeta.tone} dot>{pMeta.label}</Badge>
		{#if canUpdatePayment}
			<button
				type="button"
				class="flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-text-subtle transition-colors hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
				onclick={() => openEditPaymentSheet(payment, invoice)}
				disabled={isEditMode}
				aria-label={m.edit_payment()}
				title={m.edit_payment()}
			>
				<Pencil class="h-3.5 w-3.5" aria-hidden="true" />
			</button>
		{/if}
	</li>
{/snippet}

<div class="space-y-6 pb-12">
	{#await invoiceDataPromise}
		<div class="h-12 w-96 max-w-full animate-pulse rounded bg-border/70"></div>
		<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
			<div class="h-80 animate-pulse rounded-card border border-border bg-surface"></div>
			<div class="h-56 animate-pulse rounded-card border border-border bg-surface"></div>
		</div>
	{:then { invoice, loadError }}
		{#if loadError}
			<InlineErrorBanner message={loadError} onRetry={refreshInvoice} />
		{/if}

		{#if invoice}
			{@const status = statusMeta[invoice.status] ?? statusMeta.concept}
			{@const balance = calculateBalance(invoice.grossTotalAmount, invoice.paymentCompletionPrc)}
			{@const overdueDays = daysOverdue(invoice, balance)}
			{@const isCreditNote = invoice.invoiceType === 'credit_note'}
			{@const isCanceled = invoice.status === 'canceled'}
			{@const showDraftTotals = isEditMode && editingInvoice?.canEditLines}

			<header class="flex flex-wrap items-start justify-between gap-3">
				<div class="min-w-0">
					<div class="flex flex-wrap items-center gap-2">
						<h1 class="text-xl font-semibold text-text">{invoice.invoiceNumber}</h1>
						<Badge tone={status.tone} dot>{status.label}</Badge>
						{#if isCreditNote}<Badge tone="info">{m.credit_note()}</Badge>{/if}
						{#if overdueDays > 0}
							<Badge tone="error">
								{overdueDays === 1
									? m.invoice_overdue_one()
									: m.invoice_overdue_days({ count: overdueDays })}
							</Badge>
						{/if}
					</div>
					<p class="mt-0.5 text-sm text-text-muted">
						<a
							href={resolve('/(app)/clients/[id]', { id: invoice.clientId })}
							class="font-medium text-brand hover:underline focus-visible:underline focus-visible:outline-none"
							>{invoice.clientFirstName} {invoice.clientLastName}</a
						>
						· {m.invoice_billed_to_line({ name: invoice.senderName || m.unknown_sender() })}
						{#if invoice.periodStart}· {formatPeriod(invoice.periodStart, invoice.periodEnd)}{/if}
					</p>
				</div>
				<div class="flex flex-wrap gap-2">
					{#if !isCreditNote && !isCanceled && canCreateInvoice}
						<Button
							variant="ghost"
							size="sm"
							onclick={() => (creditConfirmOpen = true)}
							disabled={isCreditingInvoice || isEditMode}
						>
							{m.credit_note_action()}
						</Button>
					{/if}
					{#if canUpdateInvoice}
						<Button
							variant="secondary"
							size="sm"
							onclick={() => enterEditMode(invoice)}
							disabled={isEditMode || (!invoice.canEditMeta && !invoice.canEditLines)}
						>
							<Pencil class="h-4 w-4" aria-hidden="true" />
							{m.edit()}
						</Button>
					{/if}
					<Button
						size="sm"
						onclick={() => handleDownloadPdf(invoice.id)}
						isLoading={isGeneratingPdf}
						disabled={isEditMode}
					>
						<Download class="h-4 w-4" aria-hidden="true" />
						{m.download_pdf()}
					</Button>
				</div>
			</header>

			{#if downloadPdfError}
				<InlineErrorBanner
					message={downloadPdfError}
					onRetry={() => handleDownloadPdf(invoice.id)}
				/>
			{/if}
			{#if creditInvoiceError}
				<InlineErrorBanner message={creditInvoiceError} />
			{/if}
			{#if !isEditMode && invoice.lineEditBlockReason}
				<p
					class="flex items-start gap-2 rounded-card border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning-strong"
				>
					<Lock class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
					{invoice.lineEditBlockReason}
				</p>
			{/if}

			<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
				<Card padding="none" as="section">
					<div class="grid gap-4 px-5 py-4 text-sm sm:grid-cols-2">
						<div class="min-w-0">
							<p class="text-xs text-text-muted">{m.billed_to()}</p>
							<p class="font-medium text-text">{invoice.senderName || m.unknown_sender()}</p>
							{#if invoice.senderKvkNumber || invoice.senderBtwNumber}
								<p class="text-xs text-text-muted">
									{[
										invoice.senderKvkNumber
											? m.sender_kvk_value({ number: invoice.senderKvkNumber })
											: '',
										invoice.senderBtwNumber
											? m.sender_vat_number_value({ number: invoice.senderBtwNumber })
											: ''
									]
										.filter(Boolean)
										.join(' · ')}
								</p>
							{/if}
						</div>
						<div class="min-w-0">
							<p class="text-xs text-text-muted">{m.for_client()}</p>
							<p class="font-medium text-text">
								{invoice.clientFirstName}
								{invoice.clientLastName}
							</p>
						</div>
					</div>

					<div class="border-t border-border/60">
						<div
							class="hidden grid-cols-[minmax(0,1fr)_80px_100px_100px_56px_100px_32px] gap-3 border-b border-border/60 px-5 py-2 text-xs text-text-muted md:grid"
							aria-hidden="true"
						>
							<span>{m.description()}</span>
							<span class="text-right">{m.qty_col()}</span>
							<span class="text-right">{m.unit_price()}</span>
							<span class="text-right">{m.net_amt_col()}</span>
							<span class="text-right">{m.vat()}</span>
							<span class="text-right">{m.gross_amt_col()}</span>
							<span></span>
						</div>
						<ul class="divide-y divide-border/60" aria-label={m.invoice_lines()}>
							{#each invoice.lines as line (line.id)}
								<li
									class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 px-5 py-3 text-sm md:grid-cols-[minmax(0,1fr)_80px_100px_100px_56px_100px_32px] md:items-center"
								>
									<div class="min-w-0">
										<p class="text-text">{lineText(line).title}</p>
										{#if lineText(line).meta}<p class="text-xs text-text-muted">
												{lineText(line).meta}
											</p>{/if}
										<p class="text-xs text-text-muted md:hidden">
											{quantityLabel(line.quantity, line.unit)} × {formatCurrency(
												line.unit_price,
												invoice.currency
											)} ·
											{m.vat()}
											{line.vat_rate}%
										</p>
									</div>
									<span class="hidden text-right text-text md:block"
										>{quantityLabel(line.quantity, line.unit)}</span
									>
									<span class="hidden text-right text-text md:block"
										>{formatCurrency(line.unit_price, invoice.currency)}</span
									>
									<span class="hidden text-right text-text md:block"
										>{formatCurrency(line.net_amount, invoice.currency)}</span
									>
									<span class="hidden text-right text-text md:block">{line.vat_rate}%</span>
									<span class="text-right font-medium text-text"
										>{formatCurrency(line.gross_amount, invoice.currency)}</span
									>
									<span class="hidden justify-end md:flex">
										{#if line.contract_id}
											<a
												href={resolve('/(app)/contracts/[id]', { id: line.contract_id })}
												class="flex h-7 w-7 items-center justify-center rounded-control text-text-subtle transition-colors hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
												title={m.view_contract()}
												aria-label={m.view_contract()}
											>
												<FileText class="h-4 w-4" aria-hidden="true" />
											</a>
										{/if}
									</span>
								</li>
							{:else}
								<li class="px-5 py-6 text-center text-sm text-text-muted">
									{m.no_invoice_lines()}
								</li>
							{/each}
						</ul>
					</div>

					<div class="border-t border-border/60 px-5 py-4">
						<dl class="ml-auto w-full max-w-xs space-y-1.5 text-sm">
							<div class="flex justify-between gap-4">
								<dt class="text-text-muted">{m.net_label()}</dt>
								<dd class="text-text tabular-nums">
									{formatCurrency(
										showDraftTotals ? draftTotals.net : invoice.netTotalAmount,
										invoice.currency
									)}
								</dd>
							</div>
							<div class="flex justify-between gap-4">
								<dt class="text-text-muted">{m.vat()}</dt>
								<dd class="text-text tabular-nums">
									{formatCurrency(
										showDraftTotals ? draftTotals.vat : invoice.vatTotalAmount,
										invoice.currency
									)}
								</dd>
							</div>
							<div
								class="flex justify-between gap-4 border-t border-border/60 pt-1.5 font-semibold text-text"
							>
								<dt>{m.total()}</dt>
								<dd class="tabular-nums">
									{formatCurrency(
										showDraftTotals ? draftTotals.gross : invoice.grossTotalAmount,
										invoice.currency
									)}
								</dd>
							</div>
							{#if !isCreditNote && !isCanceled}
								<div class="flex justify-between gap-4">
									<dt class="text-text-muted">{m.paid()}</dt>
									<dd class="text-text tabular-nums">
										{formatCurrency(invoice.grossTotalAmount - balance, invoice.currency)}
									</dd>
								</div>
								<div
									class="flex justify-between gap-4 font-semibold {overdueDays > 0
										? 'text-error-strong'
										: 'text-text'}"
								>
									<dt>{m.balance_due()}</dt>
									<dd class="tabular-nums">{formatCurrency(balance, invoice.currency)}</dd>
								</div>
							{/if}
						</dl>
					</div>
				</Card>

				<div class="space-y-6">
					{#if !isCreditNote && canViewPayments}
						<Card title={m.payments()} padding="none" as="section">
							{#snippet actions()}
								{#if canCreatePayment && !isCanceled}
									<Button
										variant="secondary"
										size="sm"
										onclick={() => openAddPaymentSheet(invoice)}
										disabled={isEditMode}
									>
										<Plus class="h-4 w-4" aria-hidden="true" />
										{m.add()}
									</Button>
								{/if}
							{/snippet}
							{#if !isCanceled}
								<div class="px-5 pt-1 pb-3">
									<div class="mb-1 flex justify-between gap-3 text-xs">
										<span class="text-text-muted"
											>{m.percent_paid({
												percent: invoice.paymentCompletionPrc.toFixed(0)
											})}</span
										>
										<span class="text-text"
											>{m.amount_open({ amount: formatCurrency(balance, invoice.currency) })}</span
										>
									</div>
									<div
										class="h-1.5 overflow-hidden rounded-full bg-border/70"
										role="progressbar"
										aria-label={m.paid()}
										aria-valuemin="0"
										aria-valuemax="100"
										aria-valuenow={Math.round(invoice.paymentCompletionPrc)}
									>
										<div
											class="h-full rounded-full bg-success"
											style="width: {Math.min(100, invoice.paymentCompletionPrc)}%"
										></div>
									</div>
								</div>
							{/if}
							<div class="border-t border-border/60">
								{#await data.paymentsData}
									<div class="m-5 h-12 animate-pulse rounded-control bg-border/50"></div>
								{:then { payments, loadError: paymentsLoadError }}
									{#if paymentsLoadError}
										<div class="p-5">
											<InlineErrorBanner message={paymentsLoadError} onRetry={refreshPayments} />
										</div>
									{:else if payments.length > 0}
										<ul class="divide-y divide-border/60">
											{#each payments as payment (payment.id)}
												{@render paymentRow(payment, invoice)}
											{/each}
										</ul>
									{:else}
										<p class="px-5 py-4 text-sm text-text-muted">{m.no_payments_recorded()}</p>
									{/if}
								{/await}
							</div>
						</Card>
					{/if}

					<Card title={m.details()} padding="none" as="section">
						<dl class="divide-y divide-border/60 text-sm">
							{#each detailRows(invoice) as row (row.label)}
								<div class="flex justify-between gap-3 px-5 py-2">
									<dt class="text-text-muted">{row.label}</dt>
									<dd class="text-right {row.tone ?? 'text-text'}">{row.value}</dd>
								</div>
							{/each}
						</dl>
					</Card>
				</div>
			</div>

			<Modal
				bind:open={creditConfirmOpen}
				size="sm"
				dismissible={!isCreditingInvoice}
				title={m.credit_note_confirm_title()}
				description={m.credit_note_confirm_description({
					number: invoice.invoiceNumber,
					amount: formatCurrency(invoice.grossTotalAmount, invoice.currency)
				})}
			>
				{#snippet footer()}
					<Button
						variant="ghost"
						disabled={isCreditingInvoice}
						onclick={() => (creditConfirmOpen = false)}>{m.cancel()}</Button
					>
					<Button
						variant="destructive"
						isLoading={isCreditingInvoice}
						onclick={() => handleCreditInvoice(invoice.id)}>{m.create_credit_note()}</Button
					>
				{/snippet}
			</Modal>
		{:else if !loadError}
			<Card>
				<div class="py-6 text-center">
					<p class="text-sm text-text-muted">{m.invoice_not_available()}</p>
					<Button variant="secondary" size="sm" class="mt-4" onclick={refreshInvoice}
						>{m.retry()}</Button
					>
				</div>
			</Card>
		{/if}
	{/await}
	{#if paymentSheetInvoice}
		<PermissionGuard permission={PERMISSIONS.INVOICE.PAYMENT_CREATE}>
			<AddInvoicePaymentSheet
				bind:open={isAddPaymentSheetOpen}
				invoiceId={paymentSheetInvoice.id}
				currency={paymentSheetInvoice.currency}
				defaultAmount={paymentSheetInvoice.defaultAmount}
				onCreated={refreshInvoiceResources}
			/>
		</PermissionGuard>
		{#if selectedPayment}
			<PermissionGuard permission={PERMISSIONS.INVOICE.PAYMENT_UPDATE}>
				{#key `${selectedPayment.id}-${editSheetKey}`}
					<EditInvoicePaymentSheet
						bind:open={isEditPaymentSheetOpen}
						invoiceId={paymentSheetInvoice.id}
						payment={selectedPayment}
						currency={paymentSheetInvoice.currency}
						onUpdated={async () => {
							await refreshInvoiceResources();
							selectedPayment = null;
						}}
					/>
				{/key}
			</PermissionGuard>
		{/if}
	{/if}
	{#if editingInvoice}
		<Sheet
			bind:open={isEditMode}
			title={m.edit_invoice_details()}
			size="full"
			class="invoice-editor"
			onRequestClose={requestCloseEditor}
		>
			{#if saveInvoiceError}
				<InlineErrorBanner message={saveInvoiceError} />
			{/if}
			<form id="invoice-edit-form" use:enhance novalidate>
				<section class="mb-6 space-y-5">
					<div class="flex items-center justify-end">
						{#if editingInvoice.lineUpdateMode === 'appointment_linked'}
							<span
								class="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-1 text-xs font-semibold text-warning-strong"
							>
								<Lock class="h-3 w-3" />
								{m.appointment_linked_line_rules()}
							</span>
						{/if}
					</div>
					{#if !editingInvoice.canEditLines && editingInvoice.lineEditBlockReason}
						<p
							class="rounded-card border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning-strong"
						>
							{editingInvoice.lineEditBlockReason}
						</p>
					{/if}

					<div class="grid gap-4 sm:grid-cols-2">
						<fieldset
							disabled={!editingInvoice.canEditMeta}
							class:opacity-60={!editingInvoice.canEditMeta}
						>
							<DatePicker
								label={m.issue_date()}
								bind:value={$form.issue_date}
								error={formatFormError($errors.issue_date)}
							/>
						</fieldset>
						<fieldset
							disabled={!editingInvoice.canEditMeta}
							class:opacity-60={!editingInvoice.canEditMeta}
						>
							<DatePicker
								label={m.due_date_label()}
								bind:value={$form.due_date}
								error={formatFormError($errors.due_date)}
							/>
						</fieldset>
						<Select
							label={m.status()}
							options={invoiceStatuses}
							bind:value={$form.status}
							error={formatFormError($errors.status)}
							disabled={!editingInvoice.canEditMeta}
						/>
						<Input
							label={m.warning_count()}
							type="number"
							min="0"
							step="1"
							bind:value={$form.warning_count}
							error={formatFormError($errors.warning_count)}
							disabled={!editingInvoice.canEditMeta}
						/>
					</div>
					{#if contractsLoadError}
						<InlineErrorBanner message={contractsLoadError} onRetry={retryContractOptions} />
					{/if}

					<div class="flex items-center justify-between">
						<h3 class="text-sm font-semibold text-text">{m.invoice_lines()}</h3>
						<Button
							variant="secondary"
							size="sm"
							onclick={addDraftLine}
							disabled={!editingInvoice.canEditLines ||
								editingInvoice.lineUpdateMode === 'appointment_linked' ||
								isLoadingContracts}
						>
							<Plus class="h-3.5 w-3.5" />
							{m.add_line()}
						</Button>
					</div>

					<div class="space-y-4">
						{#each draftLines as line, index (line.id)}
							<div class="rounded-card border border-border bg-surface p-4">
								<div class="mb-4 flex items-center justify-between">
									<p class="text-sm font-medium text-text">
										{m.line_number({ number: index + 1 })}
									</p>
									<Button
										variant="ghost"
										class="h-7 w-7 !p-0 text-error-strong"
										onclick={() => removeDraftLine(line.id)}
										aria-label={`${m.remove()} ${m.line_number({ number: index + 1 })}`}
										disabled={!editingInvoice.canEditLines ||
											editingInvoice.lineUpdateMode === 'appointment_linked'}
									>
										<Trash2 class="h-4 w-4" />
									</Button>
								</div>

								<div class="grid gap-4 sm:grid-cols-12">
									<div class="sm:col-span-3">
										<Select
											label={m.line_type_label()}
											options={lineTypeOptions}
											bind:value={$form.lines[index].line_type}
											disabled={!editingInvoice.canEditLines ||
												editingInvoice.lineUpdateMode === 'appointment_linked'}
										/>
									</div>
									{#if line.line_type === 'contract'}
										<div class="sm:col-span-5">
											<Select
												label={m.contract_type_label()}
												options={contractOptions}
												bind:value={$form.lines[index].contract_id}
												error={formatFormError($errors.lines?.[index]?.contract_id)}
												disabled={!editingInvoice.canEditLines ||
													editingInvoice.lineUpdateMode === 'appointment_linked' ||
													contractOptions.length === 0}
											/>
										</div>
										<div class="sm:col-span-4">
											<Input
												label={m.description()}
												bind:value={$form.lines[index].description}
												disabled={!editingInvoice.canEditLines}
											/>
										</div>
									{:else}
										<div class="sm:col-span-3">
											<Select
												label={m.service_type_label()}
												options={serviceTypeOptions}
												bind:value={$form.lines[index].service_type}
												disabled={!editingInvoice.canEditLines ||
													editingInvoice.lineUpdateMode === 'appointment_linked'}
											/>
										</div>
										<div class="sm:col-span-6">
											<Input
												label={m.description()}
												bind:value={$form.lines[index].description}
												disabled={!editingInvoice.canEditLines}
											/>
										</div>
									{/if}

									<div class="sm:col-span-3">
										<Input
											label={m.quantity_label()}
											type="number"
											min="0.01"
											step="0.01"
											bind:value={$form.lines[index].quantity}
											error={formatFormError($errors.lines?.[index]?.quantity)}
											disabled={!editingInvoice.canEditLines}
										/>
									</div>
									<div class="sm:col-span-3">
										<Select
											label={m.unit()}
											options={unitOptions}
											bind:value={$form.lines[index].unit}
											disabled={!editingInvoice.canEditLines}
										/>
									</div>
									<div class="sm:col-span-3">
										<Input
											label={m.unit_price()}
											type="number"
											min="0"
											step="0.01"
											bind:value={$form.lines[index].unit_price}
											error={formatFormError($errors.lines?.[index]?.unit_price)}
											disabled={!editingInvoice.canEditLines}
										/>
									</div>
									<div class="sm:col-span-3">
										<Input
											label={m.vat_percent()}
											type="number"
											min="0"
											max="100"
											step="0.1"
											bind:value={$form.lines[index].vat_rate}
											error={formatFormError($errors.lines?.[index]?.vat_rate)}
											disabled={!editingInvoice.canEditLines}
										/>
									</div>
									<div class="sm:col-span-6">
										<fieldset
											disabled={!editingInvoice.canEditLines}
											class:opacity-60={!editingInvoice.canEditLines}
										>
											<DatePicker
												label={m.period_start_label()}
												bind:value={$form.lines[index].period_start}
												error={formatFormError($errors.lines?.[index]?.period_start)}
											/>
										</fieldset>
									</div>
									<div class="sm:col-span-6">
										<fieldset
											disabled={!editingInvoice.canEditLines}
											class:opacity-60={!editingInvoice.canEditLines}
										>
											<DatePicker
												label={m.period_end_label()}
												bind:value={$form.lines[index].period_end}
												error={formatFormError($errors.lines?.[index]?.period_end)}
											/>
										</fieldset>
									</div>
								</div>
								<div class="mt-4 flex justify-end text-sm font-semibold text-text">
									{m.line_gross_label()}
									{formatCurrency(lineGross(line), editingInvoice.currency)}
								</div>
							</div>
						{/each}
					</div>
				</section>
			</form>

			{#snippet footer()}
				<div class="flex justify-end gap-2">
					<Button variant="ghost" onclick={cancelEditMode} disabled={isSavingInvoice || $submitting}
						>{m.cancel_edit()}</Button
					>
					<Button type="submit" form="invoice-edit-form" isLoading={isSavingInvoice || $submitting}
						>{m.save_changes()}</Button
					>
				</div>
			{/snippet}
		</Sheet>
	{/if}
</div>
