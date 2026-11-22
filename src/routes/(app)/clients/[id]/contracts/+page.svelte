<!--
	Contracts tab. The contract that covers care today comes first, with its period, price and
	renewal reminder. Drafts, upcoming and ended contracts are listed below it.
-->
<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { ChevronRight, FileText, Plus, TriangleAlert } from 'lucide-svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import CreateContractForm from '$lib/components/forms/CreateContractForm.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import type { ContractStatus, ListClientContractsResponse } from '$lib/types/api';
	import type { ClientDetailLoadResult } from '../+layout';
	import { formatOverviewDate } from '../_components/overview-date';
	import type { ClientContractsLoadResult } from './+page';

	type Contract = ListClientContractsResponse;

	let { data } = $props<{
		data: {
			contractsData: Promise<ClientContractsLoadResult>;
			clientId: string;
			clientData: Promise<ClientDetailLoadResult>;
		};
	}>();

	const contractsDataPromise = $derived(data.contractsData);
	const clientId = $derived(data.clientId ?? page.params.id ?? '');
	const auth = getAuthState();
	const canCreate = $derived(auth.hasPermission(PERMISSIONS.CONTRACT.CREATE));
	const canView = $derived(auth.hasPermission(PERMISSIONS.CONTRACT.VIEW));

	let showCreateContract = $state(false);
	let clientDisplayName = $state('');

	$effect(() => {
		let cancelled = false;
		clientDisplayName = '';
		void data.clientData.then((result: ClientDetailLoadResult) => {
			if (cancelled) return;
			clientDisplayName = result.clientName;
		});
		return () => {
			cancelled = true;
		};
	});

	const refreshClientContracts = () =>
		Promise.all([
			invalidate(`app:client:${clientId}:contracts`),
			invalidate(`app:client:${clientId}:detail`)
		]);

	const breadcrumbs = getBreadcrumbsState();
	$effect(() => {
		breadcrumbs.items = [
			{ label: m.breadcrumb_home(), href: '/dashboard' },
			{ label: m.clients(), href: '/clients' },
			{
				label: clientDisplayName || m.breadcrumb_client_detail(),
				href: `/clients/${page.params.id}`
			},
			{ label: m.contracts() }
		];
		return () => {
			breadcrumbs.items = [];
		};
	});

	const DAY_MS = 24 * 60 * 60 * 1000;
	const formatDate = (date: string | Date | null) =>
		formatOverviewDate(
			date instanceof Date ? date.toISOString() : (date ?? undefined),
			getLocale(),
			m.not_available_short()
		);

	const hasStarted = (contract: Contract) => new Date(contract.start_date).getTime() <= Date.now();

	/** The approved contract that covers today; the latest one when several overlap. */
	const findCurrent = (rows: Contract[]) =>
		rows.find((row) => row.status === 'approved' && row.days_left >= 0 && hasStarted(row)) ?? null;

	const statusMeta: Record<ContractStatus, { label: () => string; tone: BadgeTone }> = {
		approved: { label: m.approved, tone: 'success' },
		draft: { label: m.draft, tone: 'warning' },
		terminated: { label: m.terminated, tone: 'error' },
		stopped: { label: m.stopped, tone: 'info' },
		expired: { label: m.expired, tone: 'neutral' }
	};

	/** An approved contract that has not started yet or has already ended says so. */
	const statusOf = (contract: Contract) => {
		if (contract.status === 'approved' && contract.days_left < 0) return statusMeta.expired;
		if (contract.status === 'approved' && !hasStarted(contract)) {
			return { label: m.contract_upcoming, tone: 'info' as BadgeTone };
		}
		return statusMeta[contract.status] ?? statusMeta.draft;
	};

	const careTypeLabel = (contract: Contract) =>
		contract.care_type === 'ambulante' ? m.ambulante() : m.accommodation();

	const formatPrice = (contract: Contract) => {
		const price = new Intl.NumberFormat(getLocale() === 'nl' ? 'nl-NL' : 'en-GB', {
			style: 'currency',
			currency: 'EUR'
		}).format(contract.price);
		switch (contract.price_time_unit) {
			case 'minute':
				return m.price_per_minute({ price });
			case 'hourly':
				return m.price_per_hour({ price });
			case 'daily':
				return m.price_per_day({ price });
			default:
				return m.price_per_week({ price });
		}
	};

	const formatHours = (contract: Contract) => {
		if (contract.hours === null) return null;
		const hours = String(contract.hours);
		return contract.hours_type === 'all_period'
			? m.contract_hours_total({ hours })
			: m.contract_hours_weekly({ hours });
	};

	const daysLeftText = (days: number) =>
		days === 1 ? m.contract_day_left() : m.contract_days_left_count({ count: days });

	const elapsedPercent = (contract: Contract) => {
		const start = new Date(contract.start_date).getTime();
		const end = new Date(contract.end_date).getTime();
		if (end <= start) return 100;
		return Math.min(100, Math.max(0, Math.round(((Date.now() - start) / (end - start)) * 100)));
	};

	const reminderDate = (contract: Contract) =>
		new Date(new Date(contract.end_date).getTime() - contract.reminder_period * DAY_MS);

	const contractHref = (contract: Contract) =>
		resolve('/(app)/contracts/[id]', { id: contract.id });
</script>

<svelte:head>
	<title>{m.client_contracts()} | MaiCare</title>
</svelte:head>

{#snippet otherRow(contract: Contract)}
	{@const status = statusOf(contract)}
	<div class="min-w-0 flex-1">
		<p class="truncate text-sm font-medium text-text">{contract.care_name}</p>
		<p class="text-xs text-text-muted">
			{formatDate(contract.start_date)} – {formatDate(contract.end_date)} · {contract.financing_act}
			· {contract.financing_option}
		</p>
	</div>
	<Badge tone={status.tone} dot>{status.label()}</Badge>
{/snippet}

<section class="space-y-6 pb-12">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<h2 class="text-base font-semibold text-text">{m.contracts()}</h2>
		{#if canCreate}
			<Button size="sm" onclick={() => (showCreateContract = true)}>
				<Plus class="h-4 w-4" aria-hidden="true" />
				{m.create_contract()}
			</Button>
		{/if}
	</div>

	{#if canCreate}
		<CreateContractForm
			bind:open={showCreateContract}
			preselectedClientId={clientId}
			preselectedClientDisplay={clientDisplayName}
			onCreated={refreshClientContracts}
		/>
	{/if}

	{#await contractsDataPromise}
		<div class="h-56 animate-pulse rounded-card border border-border bg-surface"></div>
		<div class="h-32 animate-pulse rounded-card border border-border bg-surface"></div>
	{:then contractsData}
		{@const current = findCurrent(contractsData.rows)}
		{@const others = contractsData.rows.filter((row: Contract) => row.id !== current?.id)}

		{#if contractsData.loadError}
			<InlineErrorBanner
				message={contractsData.loadError}
				onRetry={() => invalidate(`app:client:${clientId}:contracts`)}
			/>
		{:else if contractsData.rows.length === 0}
			<Card>
				<div class="py-6 text-center">
					<p class="text-sm font-medium text-text">{m.no_contracts_found()}</p>
					<p class="mt-1 text-sm text-text-muted">{m.no_contracts_description()}</p>
				</div>
			</Card>
		{:else}
			{#if current}
				{@const inReminder = current.days_left <= current.reminder_period}
				{@const hours = formatHours(current)}
				<Card padding="none" as="section">
					<div class="flex flex-wrap items-start justify-between gap-3 px-5 pt-4">
						<div class="min-w-0">
							<p class="text-xs font-medium text-text-muted">{m.current_contract()}</p>
							<h3 class="text-base font-semibold text-text">{current.care_name}</h3>
							<p class="text-sm text-text-muted">
								{careTypeLabel(current)} · {current.financing_act} · {current.financing_option} ·
								{current.sender_name}
							</p>
						</div>
						<div class="flex items-center gap-2">
							<Badge tone="success" dot>{m.approved()}</Badge>
							{#if canView}
								<a
									href={contractHref(current)}
									class="inline-flex h-8 items-center rounded-control border border-border bg-surface px-3 text-xs font-medium text-text shadow-sm transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
									>{m.open_contract()}</a
								>
							{/if}
						</div>
					</div>

					<div class="px-5 py-4">
						<div class="mb-1.5 flex flex-wrap justify-between gap-x-4 text-sm">
							<span class="text-text"
								>{formatDate(current.start_date)} – {formatDate(current.end_date)}</span
							>
							<span class="font-medium {inReminder ? 'text-warning-strong' : 'text-text'}"
								>{daysLeftText(current.days_left)}</span
							>
						</div>
						<div
							class="h-1.5 overflow-hidden rounded-full bg-border/70"
							role="progressbar"
							aria-label={m.contract_period_elapsed()}
							aria-valuemin="0"
							aria-valuemax="100"
							aria-valuenow={elapsedPercent(current)}
						>
							<div
								class="h-full rounded-full {inReminder ? 'bg-warning' : 'bg-brand'}"
								style="width: {elapsedPercent(current)}%"
							></div>
						</div>
						{#if inReminder}
							<p class="mt-1.5 flex items-center gap-1.5 text-xs text-warning-strong">
								<TriangleAlert class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								{m.contract_in_reminder_period({ days: current.reminder_period })}
							</p>
						{:else}
							<p class="mt-1.5 text-xs text-text-muted">
								{m.contract_reminder_on({
									days: current.reminder_period,
									date: formatDate(reminderDate(current))
								})}
							</p>
						{/if}
					</div>

					<dl
						class="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-border/60 px-5 py-4 text-sm sm:grid-cols-4"
					>
						<div>
							<dt class="text-xs text-text-muted">{m.price()}</dt>
							<dd class="text-text">{formatPrice(current)}</dd>
							{#if hours}<dd class="text-xs text-text-muted">{hours}</dd>{/if}
						</div>
						<div>
							<dt class="text-xs text-text-muted">{m.vat()}</dt>
							<dd class="text-text">
								{current.vat === null ? m.not_available_short() : `${current.vat}%`}
							</dd>
						</div>
						<div>
							<dt class="text-xs text-text-muted">{m.contract_approved_on()}</dt>
							<dd class="text-text">{formatDate(current.approved_at)}</dd>
						</div>
						<div>
							<dt class="text-xs text-text-muted">{m.attachments()}</dt>
							<dd class="flex items-center gap-1 text-text">
								<FileText class="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
								{current.attachment_count === 1
									? m.attachment_count_one()
									: m.attachment_count_many({ count: current.attachment_count })}
							</dd>
						</div>
					</dl>
				</Card>
			{:else}
				<div
					class="flex items-start gap-3 rounded-card border border-warning/30 bg-warning/10 px-5 py-4"
					role="status"
				>
					<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0 text-warning-strong" aria-hidden="true" />
					<div>
						<p class="text-sm font-medium text-text">{m.no_active_approved_contract()}</p>
						<p class="text-sm text-text-muted">{m.no_running_contract_description()}</p>
					</div>
				</div>
			{/if}

			{#if others.length > 0}
				<Card
					title={current ? m.other_contracts() : m.contracts()}
					count={others.length}
					padding="none"
				>
					<ul class="divide-y divide-border/60">
						{#each others as contract (contract.id)}
							<li>
								{#if canView}
									<a
										href={contractHref(contract)}
										class="flex items-center gap-x-4 px-5 py-3 transition-colors hover:bg-bg focus-visible:bg-bg focus-visible:outline-none"
									>
										{@render otherRow(contract)}
										<ChevronRight class="h-4 w-4 shrink-0 text-text-subtle" aria-hidden="true" />
									</a>
								{:else}
									<div class="flex items-center gap-x-4 px-5 py-3">
										{@render otherRow(contract)}
									</div>
								{/if}
							</li>
						{/each}
					</ul>
				</Card>
			{/if}
		{/if}
	{/await}
</section>
