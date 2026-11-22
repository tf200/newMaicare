<!--
	Contract detail. One contract card (period with progress and reminder, then the terms),
	attachments below it, and the sender on the side. Matches the client file's Contracts tab.
-->
<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import {
		CircleDashed,
		Download,
		FileText,
		Mail,
		MapPin,
		Pencil,
		Phone,
		TriangleAlert
	} from 'lucide-svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import EditContractForm from '$lib/components/forms/EditContractForm.svelte';
	import UpdateContractStatusForm from '$lib/components/forms/UpdateContractStatusForm.svelte';
	import type { ContractStatus } from '$lib/types/api';
	import type { ContractDetailLoadResult, ContractDetailView } from './+page';

	let { data } = $props<{
		data: {
			contractData: Promise<ContractDetailLoadResult>;
		};
	}>();

	const contractDataPromise: Promise<ContractDetailLoadResult> = $derived(data.contractData);
	const auth = getAuthState();
	const canUpdate = $derived(auth.hasPermission(PERMISSIONS.CONTRACT.UPDATE));
	let showEditContractModal = $state(false);
	let showUpdateStatusModal = $state(false);

	// The care name replaces the generic "Detail" crumb once the contract has loaded.
	let careName = $state('');
	$effect(() => {
		let cancelled = false;
		careName = '';
		void contractDataPromise.then((result: ContractDetailLoadResult) => {
			if (!cancelled) careName = result.contract?.careName ?? '';
		});
		return () => {
			cancelled = true;
		};
	});
	const breadcrumbs = getBreadcrumbsState();
	$effect(() => {
		breadcrumbs.items = [
			{ label: m.breadcrumb_home(), href: '/dashboard' },
			{ label: m.contracts(), href: '/contracts' },
			{ label: careName || m.contract_details() }
		];
		return () => {
			breadcrumbs.items = [];
		};
	});

	const statusMeta: Record<ContractStatus, { label: () => string; tone: BadgeTone }> = {
		approved: { label: m.approved, tone: 'success' },
		draft: { label: m.draft, tone: 'warning' },
		terminated: { label: m.terminated, tone: 'error' },
		stopped: { label: m.stopped, tone: 'info' },
		expired: { label: m.expired, tone: 'neutral' }
	};

	const intlLocale = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');
	const DAY_MS = 24 * 60 * 60 * 1000;

	const formatDate = (date: string | Date | null | undefined) => {
		if (!date) return m.not_available_short();
		return new Intl.DateTimeFormat(intlLocale(), {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		}).format(new Date(date));
	};

	const formatDateTime = (date: string | null | undefined) => {
		if (!date) return m.not_available_short();
		return new Intl.DateTimeFormat(intlLocale(), {
			day: 'numeric',
			month: 'short',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		}).format(new Date(date));
	};

	const formatPrice = (contract: ContractDetailView) => {
		const price = new Intl.NumberFormat(intlLocale(), {
			style: 'currency',
			currency: 'EUR'
		}).format(contract.price);
		switch (contract.priceTimeUnit) {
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

	const formatHours = (contract: ContractDetailView) => {
		if (contract.hours === null) return null;
		const hours = String(contract.hours);
		return contract.hoursType === 'all_period'
			? m.contract_hours_total({ hours })
			: m.contract_hours_weekly({ hours });
	};

	const formatFileSize = (bytes: number) => {
		if (bytes === 0) return '0 B';
		const k = 1024;
		const sizes = ['B', 'KB', 'MB', 'GB'];
		const i = Math.floor(Math.log(bytes) / Math.log(k));
		return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
	};

	const senderTypeLabel = (value: string) => {
		if (value === 'main_provider') return m.main_provider();
		if (value === 'local_authority') return m.local_authority();
		if (value === 'particular_party') return m.private_individual();
		if (value === 'healthcare_institution') return m.healthcare_institution();
		return value;
	};

	const clean = (value: string | null | undefined) => value?.trim() || '';

	const senderAddress = (contract: ContractDetailView) => {
		const { street, houseNumber, houseNumberAddition, postalCode, city } = contract.sender;
		const line1 = [clean(street), `${clean(houseNumber)}${clean(houseNumberAddition)}`]
			.filter(Boolean)
			.join(' ');
		const line2 = [clean(postalCode), clean(city)].filter(Boolean).join(' ');
		return [line1, line2].filter(Boolean).join(', ');
	};

	/** Where today falls in the contract period. */
	const periodState = (contract: ContractDetailView) => {
		const start = new Date(contract.startDate).getTime();
		const end = new Date(contract.endDate).getTime();
		const now = Date.now();
		const daysToEnd = Math.ceil((end - now) / DAY_MS);
		if (now < start) {
			return { phase: 'upcoming' as const, percent: 0, days: Math.ceil((start - now) / DAY_MS) };
		}
		if (now > end) return { phase: 'ended' as const, percent: 100, days: -daysToEnd };
		const percent = end > start ? Math.round(((now - start) / (end - start)) * 100) : 100;
		return { phase: 'running' as const, percent, days: daysToEnd };
	};

	const reminderDate = (contract: ContractDetailView) =>
		new Date(new Date(contract.endDate).getTime() - contract.reminderPeriod * DAY_MS);
</script>

<svelte:head>
	<title>{careName || m.contract_details()} | MaiCare</title>
</svelte:head>

<div class="space-y-6 pb-12">
	{#await contractDataPromise}
		<div class="h-12 w-96 max-w-full animate-pulse rounded bg-border/70"></div>
		<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
			<div class="h-64 animate-pulse rounded-card border border-border bg-surface"></div>
			<div class="h-48 animate-pulse rounded-card border border-border bg-surface"></div>
		</div>
	{:then { contract, loadError }}
		{#if loadError}
			<InlineErrorBanner message={loadError} onRetry={() => invalidateAll()} />
		{/if}

		{#if contract}
			{@const status = statusMeta[contract.status] ?? statusMeta.draft}
			{@const period = periodState(contract)}
			{@const isRunningApproved = contract.status === 'approved' && period.phase === 'running'}
			{@const inReminder = isRunningApproved && period.days <= contract.reminderPeriod}
			{@const hours = formatHours(contract)}

			{#if canUpdate}
				{#key `${contract.id}-edit-${showEditContractModal}`}
					<EditContractForm
						bind:open={showEditContractModal}
						contract={{ ...contract, clientId: contract.client.id }}
						onUpdated={() => invalidateAll()}
					/>
				{/key}
				{#key `${contract.id}-status-${showUpdateStatusModal}`}
					<UpdateContractStatusForm
						bind:open={showUpdateStatusModal}
						contractId={contract.id}
						currentStatus={contract.status}
						onUpdated={() => invalidateAll()}
					/>
				{/key}
			{/if}

			<header class="flex flex-wrap items-start justify-between gap-3">
				<div class="min-w-0">
					<div class="flex flex-wrap items-center gap-2">
						<h1 class="text-xl font-semibold text-text">{contract.careName}</h1>
						<Badge tone={status.tone} dot>{status.label()}</Badge>
					</div>
					<p class="mt-0.5 text-sm text-text-muted">
						<a
							href={resolve('/(app)/clients/[id]', { id: contract.client.id })}
							class="font-medium text-brand hover:underline focus-visible:underline focus-visible:outline-none"
							>{contract.client.firstName} {contract.client.lastName}</a
						>
						· {contract.client.fileNumber} · {contract.careType === 'ambulante'
							? m.ambulante()
							: m.accommodation()} · {contract.financingAct} · {contract.financingOption}
					</p>
				</div>
				{#if canUpdate}
					<div class="flex flex-wrap gap-2">
						<Button variant="secondary" size="sm" onclick={() => (showUpdateStatusModal = true)}>
							<CircleDashed class="h-4 w-4" aria-hidden="true" />
							{m.change_status()}
						</Button>
						<Button size="sm" onclick={() => (showEditContractModal = true)}>
							<Pencil class="h-4 w-4" aria-hidden="true" />
							{m.edit_contract()}
						</Button>
					</div>
				{/if}
			</header>

			<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
				<div class="space-y-6">
					<Card padding="none" as="section">
						<div class="px-5 py-4">
							<div class="mb-1.5 flex flex-wrap justify-between gap-x-4 text-sm">
								<span class="text-text"
									>{formatDate(contract.startDate)} – {formatDate(contract.endDate)}</span
								>
								<span
									class="font-medium {inReminder
										? 'text-warning-strong'
										: period.phase === 'running'
											? 'text-text'
											: 'text-text-muted'}"
								>
									{#if period.phase === 'upcoming'}
										{m.contract_starts_in_days({ count: period.days })}
									{:else if period.phase === 'ended'}
										{m.contract_ended_days_ago({ count: period.days })}
									{:else if period.days === 1}
										{m.contract_day_left()}
									{:else}
										{m.contract_days_left_count({ count: period.days })}
									{/if}
								</span>
							</div>
							<div
								class="h-1.5 overflow-hidden rounded-full bg-border/70"
								role="progressbar"
								aria-label={m.contract_period_elapsed()}
								aria-valuemin="0"
								aria-valuemax="100"
								aria-valuenow={period.percent}
							>
								<div
									class="h-full rounded-full {inReminder
										? 'bg-warning'
										: period.phase === 'ended'
											? 'bg-neutral'
											: 'bg-brand'}"
									style="width: {period.percent}%"
								></div>
							</div>
							{#if inReminder}
								<p class="mt-1.5 flex items-center gap-1.5 text-xs text-warning-strong">
									<TriangleAlert class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
									{m.contract_in_reminder_period({ days: contract.reminderPeriod })}
								</p>
							{:else if period.phase !== 'ended'}
								<p class="mt-1.5 text-xs text-text-muted">
									{m.contract_reminder_on({
										days: contract.reminderPeriod,
										date: formatDate(reminderDate(contract))
									})}
								</p>
							{/if}
						</div>

						<dl
							class="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border/60 px-5 py-4 text-sm sm:grid-cols-3"
						>
							<div>
								<dt class="text-xs text-text-muted">{m.price()}</dt>
								<dd class="text-text">{formatPrice(contract)}</dd>
							</div>
							<div>
								<dt class="text-xs text-text-muted">{m.vat()}</dt>
								<dd class="text-text">
									{contract.vat === null ? m.not_available_short() : `${contract.vat}%`}
								</dd>
							</div>
							<div>
								<dt class="text-xs text-text-muted">{m.hours()}</dt>
								{#if hours}
									<dd class="text-text">{hours}</dd>
								{:else}
									<dd class="text-text-subtle">{m.hours_not_for_accommodation()}</dd>
								{/if}
							</div>
							<div>
								<dt class="text-xs text-text-muted">{m.financing()}</dt>
								<dd class="text-text">{contract.financingAct} · {contract.financingOption}</dd>
							</div>
							<div>
								<dt class="text-xs text-text-muted">{m.contract_type()}</dt>
								<dd class={contract.typeName ? 'text-text' : 'text-text-subtle'}>
									{contract.typeName ?? m.none()}
								</dd>
							</div>
							<div>
								<dt class="text-xs text-text-muted">{m.contract_approved_on()}</dt>
								<dd class={contract.approvedAt ? 'text-text' : 'text-text-subtle'}>
									{contract.approvedAt ? formatDate(contract.approvedAt) : m.not_approved_yet()}
								</dd>
							</div>
						</dl>

						{#if contract.departureReason || contract.departureReport}
							<div class="border-t border-border/60 px-5 py-4 text-sm">
								<h2 class="mb-2 font-semibold text-text">{m.departure()}</h2>
								<dl class="space-y-2">
									<div>
										<dt class="text-xs text-text-muted">{m.reason()}</dt>
										<dd class="text-text">{contract.departureReason || m.not_available_short()}</dd>
									</div>
									{#if contract.departureReport}
										<div>
											<dt class="text-xs text-text-muted">{m.report()}</dt>
											<dd class="whitespace-pre-line text-text">{contract.departureReport}</dd>
										</div>
									{/if}
								</dl>
							</div>
						{/if}
					</Card>

					<Card
						title={m.attachments()}
						count={contract.attachments.length}
						padding="none"
						as="section"
					>
						{#if contract.attachments.length > 0}
							<ul class="divide-y divide-border/60">
								{#each contract.attachments as file (file.id)}
									<li class="flex items-center gap-3 px-5 py-2.5">
										<FileText class="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
										<span class="min-w-0 flex-1 truncate text-sm text-text">{file.name}</span>
										<span class="shrink-0 text-xs text-text-muted">{formatFileSize(file.size)}</span
										>
										<!-- External download URL from the API, not an app route. -->
										<!-- eslint-disable svelte/no-navigation-without-resolve -->
										<a
											href={file.downloadUrl}
											target="_blank"
											rel="noopener noreferrer"
											class="flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-text-subtle transition-colors hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
											title={m.download_file()}
											aria-label="{m.download_file()}: {file.name}"
										>
											<Download class="h-4 w-4" aria-hidden="true" />
										</a>
										<!-- eslint-enable svelte/no-navigation-without-resolve -->
									</li>
								{/each}
							</ul>
						{:else}
							<p class="px-5 py-4 text-sm text-text-muted">{m.contract_no_attachments()}</p>
						{/if}
					</Card>

					<p class="text-xs text-text-subtle">
						{m.contract_created_changed({
							created: formatDate(contract.createdAt),
							updated: formatDateTime(contract.updatedAt)
						})}
					</p>
				</div>

				<Card title={m.sender()} as="section">
					{@const address = senderAddress(contract)}
					<p class="text-sm font-medium text-text">{contract.sender.name}</p>
					<p class="text-xs text-text-muted">
						{[
							senderTypeLabel(contract.sender.type),
							contract.sender.clientNumber
								? m.sender_client_number_value({ number: contract.sender.clientNumber })
								: ''
						]
							.filter(Boolean)
							.join(' · ')}
					</p>
					{#if address || contract.sender.phoneNumber || contract.sender.emailAddress}
						<div class="mt-3 space-y-1.5 text-sm text-text-muted">
							{#if address}
								<p class="flex gap-2">
									<MapPin class="mt-0.5 h-4 w-4 shrink-0 text-text-subtle" aria-hidden="true" />
									<span>{address}</span>
								</p>
							{/if}
							{#if contract.sender.phoneNumber}
								<a
									href="tel:{contract.sender.phoneNumber}"
									class="flex gap-2 hover:text-brand focus-visible:text-brand focus-visible:outline-none"
								>
									<Phone class="h-4 w-4 shrink-0 text-text-subtle" aria-hidden="true" />
									{contract.sender.phoneNumber}
								</a>
							{/if}
							{#if contract.sender.emailAddress}
								<a
									href="mailto:{contract.sender.emailAddress}"
									class="flex min-w-0 gap-2 hover:text-brand focus-visible:text-brand focus-visible:outline-none"
								>
									<Mail class="h-4 w-4 shrink-0 text-text-subtle" aria-hidden="true" />
									<span class="truncate">{contract.sender.emailAddress}</span>
								</a>
							{/if}
						</div>
					{/if}
					{#if contract.sender.kvkNumber || contract.sender.btwNumber}
						<p class="mt-3 text-xs text-text-muted">
							{[
								contract.sender.kvkNumber
									? m.sender_kvk_value({ number: contract.sender.kvkNumber })
									: '',
								contract.sender.btwNumber
									? m.sender_vat_number_value({ number: contract.sender.btwNumber })
									: ''
							]
								.filter(Boolean)
								.join(' · ')}
						</p>
					{/if}
				</Card>
			</div>
		{:else if !loadError}
			<Card>
				<div class="py-6 text-center">
					<p class="text-sm text-text-muted">{m.contract_not_available()}</p>
					<Button variant="secondary" size="sm" class="mt-4" onclick={() => invalidateAll()}
						>{m.retry()}</Button
					>
				</div>
			</Card>
		{/if}
	{/await}
</div>
