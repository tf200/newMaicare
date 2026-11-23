<script lang="ts">
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import { m } from '$lib/paraglide/messages';
	import { beforeNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { getLocale } from '$lib/paraglide/runtime';
	import {
		Plus,
		Trash2,
		Save,
		Calculator,
		Receipt,
		CalendarIcon,
		Pencil,
		Check
	} from 'lucide-svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import Combobox from '$lib/components/ui/Combobox.svelte';
	import DatePicker from '$lib/components/ui/DatePicker.svelte';
	import PageHeader from '$lib/components/ui/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import { superForm, defaults } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import { CreateInvoiceSchema, type CreateInvoiceInput } from '$lib/schemas/invoice';
	import { formatFormError } from '$lib/utils/form-errors';
	import { getFormErrorNavigationOptions } from '$lib/utils/form-navigation';
	import { listClientContracts, listClients } from '$lib/api/clients';
	import { createInvoice } from '$lib/api/invoices';
	import type { ListClientsResponse } from '$lib/types/api/clients';
	import type { ListClientContractsResponse } from '$lib/types/api/contracts';
	import type { CreateInvoiceRequest } from '$lib/types/api/invoices';

	const INVOICE_TYPES = $derived([
		{ value: 'standard', label: m.standard() },
		{ value: 'credit_note', label: m.credit_note() }
	]);

	const LINE_TYPES = $derived([
		{ value: 'contract', label: m.contract_type_label() },
		{ value: 'manual', label: m.manual() },
		{ value: 'adjustment', label: m.adjustment() }
	]);

	const SERVICE_TYPES = $derived([
		{ value: 'ambulante', label: m.ambulante() },
		{ value: 'accommodation', label: m.accommodation() }
	]);

	const UNIT_OPTIONS = $derived([
		{ value: 'item', label: m.item() },
		{ value: 'hour', label: m.hour() },
		{ value: 'day', label: m.day() },
		{ value: 'minute', label: m.minute() }
	]);

	// Form State
	let clientDisplayValue = $state<string>('');
	let clientsLoadError = $state<string>('');
	let contractsLoadError = $state<string>('');
	let submitError = $state<string>('');
	let isSubmitting = $state(false);
	const currency = 'EUR';
	let clientContracts = $state.raw<ListClientContractsResponse[]>([]);
	let contractRequest = 0;
	let clientOptionsRequest = 0;
	let hasEdited = $state(false);
	let allowNavigation = false;

	const breadcrumbs = getBreadcrumbsState();
	$effect(() => {
		breadcrumbs.items = [
			{ label: m.breadcrumb_home(), href: resolve('/(app)/dashboard') },
			{ label: m.invoices(), href: resolve('/(app)/finances/invoices') },
			{ label: m.breadcrumb_new_invoice() }
		];
		return () => {
			breadcrumbs.items = [];
		};
	});

	type DraftLine = CreateInvoiceInput['lines'][number];
	function newLine(): DraftLine {
		return {
			id: crypto.randomUUID(),
			line_type: 'manual',
			contract_id: '',
			service_type: 'ambulante',
			description: '',
			period_start: '',
			period_end: '',
			quantity: 1,
			unit: 'hour',
			unit_price: 0,
			vat_rate: 21,
			isSaved: false
		};
	}
	const today = new Date();
	const due = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14);
	const localDate = (date: Date) =>
		`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
	const initialData: CreateInvoiceInput = {
		client_id: '',
		invoice_type: 'standard',
		issue_date: localDate(today),
		due_date: localDate(due),
		lines: [newLine()]
	};
	const { form, errors, enhance, tainted } = superForm(
		defaults(initialData, valibotClient(CreateInvoiceSchema)),
		{
			validators: valibotClient(CreateInvoiceSchema),
			SPA: true,
			dataType: 'json',
			...getFormErrorNavigationOptions(),
			onUpdate: async ({ form: result }) => {
				if (!result.valid) {
					$form.lines = $form.lines.map((line) => ({ ...line, isSaved: false }));
					return;
				}
				if (isSubmitting) return;
				await createDraftInvoice(result.data);
			}
		}
	);
	beforeNavigate(({ cancel }) => {
		if (allowNavigation || !($tainted || hasEdited)) return;
		if (!confirm(m.discard_invoice_changes_confirmation())) cancel();
	});
	const lines = $derived($form.lines);
	const clientId = $derived($form.client_id);

	// Computed Totals
	const totals = $derived.by(() => {
		let net = 0;
		let vat = 0;
		let gross = 0;

		lines.forEach((line) => {
			const lineNet = line.quantity * line.unit_price;
			const lineVat = lineNet * (line.vat_rate / 100);
			const lineGross = lineNet + lineVat;

			net += lineNet;
			vat += lineVat;
			gross += lineGross;
		});

		return { net, vat, gross };
	});

	// Handlers
	function addLine() {
		$form.lines = [...lines, newLine()];
		hasEdited = true;
	}

	function removeLine(id: string) {
		$form.lines = lines.filter((l) => l.id !== id);
		hasEdited = true;
	}

	function toggleLineSave(id: string) {
		$form.lines = lines.map((l) => (l.id === id ? { ...l, isSaved: !l.isSaved } : l));
		hasEdited = true;
	}

	const resolveLocale = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');

	const formatCurrency = (amount: number, currencyCode: string = 'EUR') => {
		return new Intl.NumberFormat(resolveLocale(), {
			style: 'currency',
			currency: currencyCode
		}).format(amount);
	};

	// Line periods are plain YYYY-MM-DD strings; show them as dates in the app language.
	const formatDay = (dateStr: string) => {
		const time = dateStr ? Date.parse(`${dateStr}T00:00:00Z`) : Number.NaN;
		if (Number.isNaN(time)) return dateStr || m.not_available_short();
		return new Intl.DateTimeFormat(resolveLocale(), {
			dateStyle: 'medium',
			timeZone: 'UTC'
		}).format(time);
	};

	const toRFC3339 = (dateStr: string) => {
		if (!dateStr) return '';
		return `${dateStr}T00:00:00Z`;
	};

	async function loadClientOptions(query: string) {
		const request = ++clientOptionsRequest;
		clientsLoadError = '';
		try {
			const res = await listClients({ search: query, page: 1, pageSize: 50 });
			return res.data.results;
		} catch (error) {
			if (request === clientOptionsRequest)
				clientsLoadError = error instanceof Error ? error.message : m.failed_load_clients();
			throw error;
		}
	}

	async function handleClientChange(selectedClientId: string, resetLines = true) {
		const request = ++contractRequest;
		if (resetLines) hasEdited = true;
		submitError = '';
		contractsLoadError = '';
		clientContracts = [];
		if (resetLines)
			$form.lines = lines.map((line) =>
				line.line_type === 'contract' ? { ...line, contract_id: '', isSaved: false } : line
			);

		if (!selectedClientId) return;

		try {
			const res = await listClientContracts(selectedClientId, 1, 100);
			if (request === contractRequest) clientContracts = res.data.results;
		} catch (error) {
			if (request === contractRequest)
				contractsLoadError =
					error instanceof Error ? error.message : m.failed_load_client_contracts();
		}
	}

	async function loadContractOptions(query: string) {
		if (!clientId) return [];
		const normalized = query.trim().toLowerCase();
		if (!normalized) return clientContracts;

		return clientContracts.filter(
			(contract) =>
				contract.care_name.toLowerCase().includes(normalized) ||
				contract.financing_act.toLowerCase().includes(normalized) ||
				contract.financing_option.toLowerCase().includes(normalized)
		);
	}

	async function createDraftInvoice(data: CreateInvoiceInput) {
		submitError = '';
		isSubmitting = true;
		try {
			const payload: CreateInvoiceRequest = {
				client_id: data.client_id,
				invoice_type: data.invoice_type,
				issue_date: toRFC3339(data.issue_date),
				due_date: toRFC3339(data.due_date),
				lines: data.lines.map((line) => ({
					line_type: line.line_type,
					contract_id: line.line_type === 'contract' ? line.contract_id || null : null,
					service_type: line.service_type,
					description: line.description,
					period_start: toRFC3339(line.period_start || data.issue_date),
					period_end: toRFC3339(line.period_end || data.due_date),
					quantity: Number(line.quantity),
					unit: line.unit,
					unit_price: Number(line.unit_price),
					vat_rate: Number(line.vat_rate)
				})),
				extra_content: {}
			};

			const response = await createInvoice(payload);
			const createdInvoiceId = response.data.id;
			allowNavigation = true;

			if (createdInvoiceId) {
				await goto(resolve('/(app)/finances/invoices/[id]', { id: createdInvoiceId }));
				return;
			}

			await goto(resolve('/(app)/finances/invoices'));
		} catch (error) {
			allowNavigation = false;
			submitError = error instanceof Error ? error.message : m.failed_create_draft_invoice();
		} finally {
			isSubmitting = false;
		}
	}

	function discardDraft() {
		if (isSubmitting) return;
		if (($tainted || hasEdited) && !confirm(m.discard_invoice_changes_confirmation())) return;
		allowNavigation = true;
		void goto(resolve('/(app)/finances/invoices'));
	}
</script>

<svelte:head>
	<title>{m.draft_new_invoice()} | MaiCare</title>
</svelte:head>

{#snippet clientItem(option: ListClientsResponse)}
	<div class="flex flex-col py-0.5">
		<span class="font-medium text-text">{option.first_name} {option.last_name}</span>
		<div class="flex items-center gap-2 text-xs text-text-muted">
			<span>{m.bsn()}: {option.bsn}</span>
			<span class="h-1 w-1 rounded-full bg-border"></span>
			<span>{m.fn_prefix()} {option.filenumber}</span>
		</div>
	</div>
{/snippet}

{#snippet contractItem(option: ListClientContractsResponse)}
	<div class="flex flex-col py-0.5">
		<span class="font-medium text-text">{option.care_name}</span>
		<div class="flex items-center gap-2 text-xs text-text-muted">
			<span>{option.financing_act}</span>
			<span class="h-1 w-1 rounded-full bg-border"></span>
			<span>{option.financing_option}</span>
			<span class="h-1 w-1 rounded-full bg-border"></span>
			<span>{new Date(option.start_date).toLocaleDateString(resolveLocale())}</span>
		</div>
	</div>
{/snippet}

<form use:enhance class="flex flex-col gap-4" oninput={() => (hasEdited = true)}>
	<PageHeader
		title={m.draft_new_invoice()}
		description={m.manually_construct_invoice()}
		icon={Receipt}
	>
		{#snippet actions()}
			<Button variant="secondary" type="button" onclick={discardDraft} disabled={isSubmitting}>
				{m.discard()}
			</Button>
		{/snippet}
	</PageHeader>

	{#if submitError}
		<InlineErrorBanner title={m.failed_create_draft_invoice()} message={submitError} />
	{/if}

	<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
		<div class="flex min-w-0 flex-col gap-4">
			<Card title={m.invoice_metadata()}>
				{#if contractsLoadError}
					<div
						class="mb-4 flex flex-wrap items-center gap-3 rounded-control border border-error/30 bg-error/10 px-3 py-2 text-sm text-error-strong"
						role="alert"
					>
						<span>{contractsLoadError}</span>
						<button
							type="button"
							class="font-semibold underline focus-visible:outline-2"
							onclick={() => handleClientChange(clientId, false)}>{m.retry()}</button
						>
					</div>
				{/if}
				<div class="grid gap-4 sm:grid-cols-2">
					<Combobox
						label="{m.client()} *"
						bind:value={$form.client_id}
						error={formatFormError($errors.client_id)}
						ariaRequired={true}
						loadErrorText={clientsLoadError || m.failed_load_clients()}
						bind:displayValue={clientDisplayValue}
						placeholder={m.choose_client()}
						searchPlaceholder={m.search_clients()}
						loadOptions={loadClientOptions}
						onchange={handleClientChange}
						item={clientItem}
						labelFn={(client: ListClientsResponse) => `${client.first_name} ${client.last_name}`}
						valueFn={(client: ListClientsResponse) => client.id}
					/>
					<Select
						label={m.invoice_type()}
						options={INVOICE_TYPES}
						bind:value={$form.invoice_type}
					/>
					<DatePicker
						label={m.issue_date()}
						bind:value={$form.issue_date}
						error={formatFormError($errors.issue_date)}
					/>
					<DatePicker
						label={m.due_date_label()}
						bind:value={$form.due_date}
						error={formatFormError($errors.due_date)}
					/>
				</div>
			</Card>

			<Card title={m.invoice_lines()} count={lines.length} padding="none">
				{#snippet actions()}
					<Button type="button" variant="secondary" size="sm" onclick={addLine}>
						<Plus class="h-4 w-4" aria-hidden="true" />
						{m.add_line()}
					</Button>
				{/snippet}

				{#if lines.length === 0}
					<div class="flex flex-col items-center justify-center px-5 py-10 text-center">
						<Calculator class="mb-3 h-8 w-8 text-text-subtle" aria-hidden="true" />
						<p class="text-sm font-medium text-text">{m.no_lines_added()}</p>
						<p class="mt-1 text-xs text-text-muted">{m.add_lines_to_calculate()}</p>
						{#if $errors.lines}
							<p class="mt-2 text-sm text-error" role="alert">{m.invoice_line_required()}</p>
						{/if}
						<Button type="button" variant="secondary" size="sm" class="mt-4" onclick={addLine}>
							<Plus class="h-4 w-4" aria-hidden="true" />
							{m.add_first_line()}
						</Button>
					</div>
				{:else}
					<ol class="divide-y divide-border">
						{#each lines as line, i (line.id)}
							<li class="px-5 py-4">
								<div class="mb-3 flex items-center justify-between gap-3">
									<div class="flex items-center gap-2">
										<span class="text-sm font-semibold text-text"
											>{m.line_number({ number: i + 1 })}</span
										>
										{#if line.isSaved}
											<Badge tone="success" dot>{m.line_ready_label()}</Badge>
										{/if}
									</div>
									<div class="flex items-center gap-1">
										{#if line.isSaved}
											<Button
												type="button"
												variant="ghost"
												size="sm"
												onclick={() => toggleLineSave(line.id)}
											>
												<Pencil class="h-4 w-4" aria-hidden="true" />
												{m.edit()}
											</Button>
										{/if}
										<button
											type="button"
											class="rounded-control p-2 text-text-subtle transition-colors hover:bg-error/10 hover:text-error focus-visible:outline-2 focus-visible:outline-brand"
											onclick={() => removeLine(line.id)}
											aria-label="{m.remove_line_label()} {i + 1}"
										>
											<Trash2 class="h-4 w-4" aria-hidden="true" />
										</button>
									</div>
								</div>

								{#if line.isSaved}
									<div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
										<div class="min-w-0 space-y-1">
											<p class="text-sm font-medium text-text">
												{line.line_type === 'contract'
													? clientContracts.find((c) => c.id === line.contract_id)?.care_name ||
														m.selected_contract()
													: line.description || m.no_description()}
											</p>
											<p
												class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted"
											>
												<Badge>{LINE_TYPES.find((t) => t.value === line.line_type)?.label}</Badge>
												{#if line.line_type !== 'contract'}
													<span
														>{m.service_label()}
														{SERVICE_TYPES.find((t) => t.value === line.service_type)?.label}</span
													>
												{/if}
												<span class="tabular-nums"
													>{m.qty_label()}
													{line.quantity}
													{UNIT_OPTIONS.find((u) => u.value === line.unit)?.label ??
														line.unit}</span
												>
												<span class="tabular-nums"
													>{m.rate_label()} {formatCurrency(line.unit_price, currency)}</span
												>
											</p>
											{#if line.period_start || line.period_end}
												<p class="flex items-center gap-1.5 text-xs text-text-muted">
													<CalendarIcon class="h-3.5 w-3.5" aria-hidden="true" />
													{formatDay(line.period_start)}
													{m.to()}
													{formatDay(line.period_end)}
												</p>
											{/if}
										</div>
										<div class="text-right">
											<p class="text-sm font-semibold text-text tabular-nums">
												{formatCurrency(
													line.quantity * line.unit_price * (1 + line.vat_rate / 100),
													currency
												)}
											</p>
											<p class="text-xs text-text-muted">
												{m.gross_total()} ({line.vat_rate}% {m.vat()})
											</p>
										</div>
									</div>
								{:else}
									<div class="grid gap-4 sm:grid-cols-12">
										<div class="sm:col-span-3">
											<Select
												label={m.type()}
												options={LINE_TYPES}
												bind:value={$form.lines[i].line_type}
											/>
										</div>
										{#if line.line_type === 'contract'}
											<div class="sm:col-span-9">
												<Combobox
													label={m.contract_type_label()}
													placeholder={clientId
														? m.select_contract_placeholder()
														: m.select_client_first_placeholder()}
													searchPlaceholder={m.search_contracts_placeholder()}
													disabled={!clientId}
													loadOptions={loadContractOptions}
													item={contractItem}
													labelFn={(contract: ListClientContractsResponse) => contract.care_name}
													valueFn={(contract: ListClientContractsResponse) => contract.id}
													bind:value={$form.lines[i].contract_id}
													error={formatFormError($errors.lines?.[i]?.contract_id)}
												/>
												<p class="mt-1 text-xs text-text-muted">
													{m.service_type_determined_by_contract()}
												</p>
											</div>
										{:else}
											<div class="sm:col-span-3">
												<Select
													label={m.service_type_label()}
													options={SERVICE_TYPES}
													bind:value={$form.lines[i].service_type}
												/>
											</div>
											<div class="sm:col-span-6">
												<Input
													label={m.description()}
													bind:value={$form.lines[i].description}
													placeholder={m.placeholder_service_description()}
												/>
											</div>
										{/if}

										<div class="sm:col-span-3">
											<Input
												label={m.qty_col()}
												type="number"
												step="0.01"
												bind:value={$form.lines[i].quantity}
												error={formatFormError($errors.lines?.[i]?.quantity)}
											/>
										</div>
										<div class="sm:col-span-3">
											<Select
												label={m.unit()}
												options={UNIT_OPTIONS}
												bind:value={$form.lines[i].unit}
											/>
										</div>
										<div class="sm:col-span-3">
											<Input
												label={m.unit_price()}
												type="number"
												step="0.01"
												bind:value={$form.lines[i].unit_price}
												error={formatFormError($errors.lines?.[i]?.unit_price)}
											/>
										</div>
										<div class="sm:col-span-3">
											<Input
												label={m.vat_percent()}
												type="number"
												step="0.1"
												bind:value={$form.lines[i].vat_rate}
												error={formatFormError($errors.lines?.[i]?.vat_rate)}
											/>
										</div>

										<div class="sm:col-span-6">
											<DatePicker
												label={m.period_start_optional()}
												bind:value={$form.lines[i].period_start}
												error={formatFormError($errors.lines?.[i]?.period_start)}
											/>
										</div>
										<div class="sm:col-span-6">
											<DatePicker
												label={m.period_end_optional()}
												bind:value={$form.lines[i].period_end}
												error={formatFormError($errors.lines?.[i]?.period_end)}
											/>
										</div>
									</div>

									<div
										class="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-border pt-3"
									>
										<dl class="flex flex-wrap gap-x-6 gap-y-2 text-sm tabular-nums">
											<div>
												<dt class="text-xs text-text-muted">{m.net_amount_label()}</dt>
												<dd class="text-text">
													{formatCurrency(line.quantity * line.unit_price, currency)}
												</dd>
											</div>
											<div>
												<dt class="text-xs text-text-muted">{m.vat_amount()}</dt>
												<dd class="text-text">
													{formatCurrency(
														line.quantity * line.unit_price * (line.vat_rate / 100),
														currency
													)}
												</dd>
											</div>
											<div>
												<dt class="text-xs text-text-muted">{m.gross_total()}</dt>
												<dd class="font-semibold text-text">
													{formatCurrency(
														line.quantity * line.unit_price * (1 + line.vat_rate / 100),
														currency
													)}
												</dd>
											</div>
										</dl>
										<Button
											type="button"
											variant="secondary"
											size="sm"
											onclick={() => toggleLineSave(line.id)}
										>
											<Check class="h-4 w-4" aria-hidden="true" />
											{m.review_line()}
										</Button>
									</div>
								{/if}
							</li>
						{/each}
					</ol>
				{/if}
			</Card>
		</div>

		<aside class="lg:sticky lg:top-6">
			<Card title={m.invoice_totals()}>
				<dl class="space-y-2 text-sm tabular-nums">
					<div class="flex justify-between gap-4">
						<dt class="text-text-muted">{m.subtotal_pre_vat()}</dt>
						<dd class="text-text">{formatCurrency(totals.net, currency)}</dd>
					</div>
					<div class="flex justify-between gap-4">
						<dt class="text-text-muted">{m.vat_total()}</dt>
						<dd class="text-text">{formatCurrency(totals.vat, currency)}</dd>
					</div>
					<div
						class="flex items-baseline justify-between gap-4 border-t border-border pt-3 text-base"
					>
						<dt class="font-semibold text-text">{m.total_gross()}</dt>
						<dd class="text-lg font-semibold text-text">
							{formatCurrency(totals.gross, currency)}
						</dd>
					</div>
				</dl>

				<Button type="submit" class="mt-5 w-full" disabled={isSubmitting} isLoading={isSubmitting}>
					<Save class="h-4 w-4" aria-hidden="true" />
					{m.create_draft_invoice()}
				</Button>
				{#if !clientId}
					<p class="mt-2 text-center text-xs text-text-muted">{m.client_is_required()}</p>
				{/if}

				<ul
					class="mt-5 list-disc space-y-1.5 border-t border-border pt-4 pl-4 text-xs text-text-muted"
				>
					<li>{m.save_each_line_tip()}</li>
					<li>{m.contract_lines_tip()}</li>
					<li>{m.eur_tip()}</li>
				</ul>
			</Card>
		</aside>
	</div>
</form>
