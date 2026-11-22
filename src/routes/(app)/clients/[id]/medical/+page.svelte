<!--
	Medical dossier tab. Critical medication is called out on top, then the medication list
	next to a narrow diagnoses column. Past diagnoses (resolved, ruled out) are folded away.
-->
<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { AlertTriangle, Pencil, Plus } from 'lucide-svelte';
	import CreateDiagnosisModal from '$lib/components/forms/CreateDiagnosisModal.svelte';
	import CreateMedicationOrderModal from '$lib/components/forms/CreateMedicationOrderModal.svelte';
	import EditDiagnosisModal from '$lib/components/forms/EditDiagnosisModal.svelte';
	import EditMedicationOrderModal from '$lib/components/forms/EditMedicationOrderModal.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import { formatOverviewDate } from '../_components/overview-date';
	import type {
		ClientDiagnosisResponse,
		ClientMedicationOrderResponse,
		DiagnosisSeverity,
		DiagnosisStatus,
		MedicationAdminMode
	} from '$lib/types/api';
	import type { ClientMedicalOverviewLoadResult } from './+page';

	let { data } = $props<{
		data: {
			medicalOverviewData: Promise<ClientMedicalOverviewLoadResult>;
			clientName?: string;
		};
	}>();

	const clientId = $derived(page.params.id ?? '');
	const medicalOverviewDataPromise = $derived(data.medicalOverviewData);

	const breadcrumbs = getBreadcrumbsState();
	$effect(() => {
		breadcrumbs.items = [
			{ label: m.breadcrumb_home(), href: '/dashboard' },
			{ label: m.clients(), href: '/clients' },
			{
				label: data.clientName ?? m.breadcrumb_client_detail(),
				href: `/clients/${page.params.id}`
			},
			{ label: m.breadcrumb_medical() }
		];
		return () => {
			breadcrumbs.items = [];
		};
	});

	let showCreateDiagnosisModal = $state(false);
	let showCreateMedicationModal = $state(false);
	let showEditMedicationModal = $state(false);
	let showEditDiagnosisModal = $state(false);
	let selectedMedicationOrderId = $state<string | null>(null);
	let selectedDiagnosisId = $state<string | null>(null);
	let showPastDiagnoses = $state(false);

	const adminModeLabels: Record<MedicationAdminMode, () => string> = {
		staff: m.medication_given_by_staff,
		self: m.medication_takes_it_themselves,
		shared: m.medication_shared_with_staff
	};

	const diagnosisStatusWeight: Record<DiagnosisStatus, number> = {
		confirmed: 0,
		suspected: 1,
		resolved: 2,
		ruled_out: 3
	};
	const diagnosisStatusLabels: Record<DiagnosisStatus, () => string> = {
		confirmed: m.confirmed,
		suspected: m.suspected,
		resolved: m.resolved,
		ruled_out: m.ruled_out
	};
	const diagnosisStatusTones: Record<DiagnosisStatus, BadgeTone> = {
		confirmed: 'info',
		suspected: 'warning',
		resolved: 'neutral',
		ruled_out: 'neutral'
	};
	const severityLabels: Record<Exclude<DiagnosisSeverity, 'unknown'>, () => string> = {
		mild: m.mild,
		moderate: m.moderate,
		severe: m.severe
	};

	const formatDate = (value: string | null) =>
		formatOverviewDate(value ?? undefined, getLocale(), m.ongoing().toLowerCase());

	const sortMedication = (orders: ClientMedicationOrderResponse[]) =>
		orders
			.slice()
			.sort(
				(left, right) =>
					Number(right.is_critical) - Number(left.is_critical) ||
					Number(left.is_prn) - Number(right.is_prn) ||
					left.medication_name.localeCompare(right.medication_name)
			);

	const sortDiagnoses = (diagnoses: ClientDiagnosisResponse[]) =>
		diagnoses
			.slice()
			.sort(
				(left, right) =>
					diagnosisStatusWeight[left.status] - diagnosisStatusWeight[right.status] ||
					new Date(right.diagnosed_on ?? 0).getTime() - new Date(left.diagnosed_on ?? 0).getTime()
			);

	const isPastDiagnosis = (diagnosis: ClientDiagnosisResponse) =>
		diagnosis.status === 'resolved' || diagnosis.status === 'ruled_out';

	const responsibleName = (order: ClientMedicationOrderResponse) =>
		[order.responsible_employee_first_name, order.responsible_employee_last_name]
			.filter(Boolean)
			.join(' ');

	// "10 mg tablet · Twice a day · when: headache", built from what the order has.
	const doseLine = (order: ClientMedicationOrderResponse) =>
		[
			order.dosage_text,
			order.route,
			order.frequency_text ?? (order.is_prn ? m.as_needed() : null),
			order.is_prn && order.max_doses_per_24h
				? m.medication_max_per_24h({ count: order.max_doses_per_24h })
				: null,
			order.is_prn && order.prn_indication
				? m.medication_when({ indication: order.prn_indication })
				: null
		]
			.filter((part): part is string => Boolean(part))
			// Seed and imported orders often repeat "as needed" in the dosage text; show it once.
			.filter((part, index, parts) => {
				const earlier = parts.slice(0, index).join(' ').toLowerCase();
				return !earlier.includes(part.toLowerCase());
			})
			.join(' · ');

	// "Given by staff · Sanne de Vries · for ADHD · 12 Jan 2026 – ongoing".
	const careLine = (order: ClientMedicationOrderResponse) =>
		[
			adminModeLabels[order.admin_mode](),
			order.admin_mode === 'self' ? null : responsibleName(order) || m.unassigned(),
			order.diagnosis_title
				? m.medication_for_diagnosis({ diagnosis: order.diagnosis_title })
				: null,
			m.medication_period({ start: formatDate(order.start_date), end: formatDate(order.end_date) })
		]
			.filter(Boolean)
			.join(' · ');

	const reload = () => invalidate(`app:client:${clientId}:medical`);

	const handleDiagnosisUpdated = async () => {
		selectedDiagnosisId = null;
		await reload();
	};

	const handleMedicationUpdated = async () => {
		selectedMedicationOrderId = null;
		await reload();
	};

	const editMedication = (orderId: string) => {
		selectedMedicationOrderId = orderId;
		showEditMedicationModal = true;
	};

	const editDiagnosis = (diagnosisId: string) => {
		selectedDiagnosisId = diagnosisId;
		showEditDiagnosisModal = true;
	};
</script>

<svelte:head>
	<title>{m.medical_dossier()} | MaiCare</title>
</svelte:head>

{#snippet editButton(label: string, onclick: () => void)}
	<button
		type="button"
		{onclick}
		class="flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-text-subtle transition-colors hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
		aria-label={label}
		title={label}
	>
		<Pencil class="h-3.5 w-3.5" aria-hidden="true" />
	</button>
{/snippet}

{#snippet diagnosisRow(diagnosis: ClientDiagnosisResponse)}
	<li class="flex items-start gap-3 px-5 py-3">
		<div class="min-w-0 flex-1">
			<p class="text-sm">
				<span class="font-semibold text-text">{diagnosis.title ?? m.untitled_diagnosis()}</span>
				<span class="ml-1 text-xs whitespace-nowrap text-text-muted"
					>{diagnosis.code_system} {diagnosis.code}</span
				>
			</p>
			<div class="mt-1 flex flex-wrap items-center gap-1.5">
				<Badge tone={diagnosisStatusTones[diagnosis.status]} dot
					>{diagnosisStatusLabels[diagnosis.status]()}</Badge
				>
				{#if diagnosis.severity !== 'unknown'}
					<Badge tone={diagnosis.severity === 'severe' ? 'error' : 'neutral'}
						>{severityLabels[diagnosis.severity]()}</Badge
					>
				{/if}
			</div>
			<p class="mt-1.5 text-xs text-text-muted">
				{[
					diagnosis.diagnosed_on
						? m.since_date({ date: formatDate(diagnosis.diagnosed_on) })
						: null,
					diagnosis.resolved_on
						? m.diagnosis_resolved_date({ date: formatDate(diagnosis.resolved_on) })
						: null,
					diagnosis.diagnosing_clinician
				]
					.filter(Boolean)
					.join(' · ')}
			</p>
			{#if diagnosis.description}
				<p class="mt-1 text-sm text-text-muted">{diagnosis.description}</p>
			{/if}
			{#if diagnosis.notes}
				<p class="mt-1 text-sm text-text-muted">{diagnosis.notes}</p>
			{/if}
		</div>
		{@render editButton(m.edit_diagnosis(), () => editDiagnosis(diagnosis.id))}
	</li>
{/snippet}

<section class="space-y-6 pb-12">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="min-w-0">
			<h2 class="text-base font-semibold text-text">{m.medical_dossier()}</h2>
			<p class="text-sm text-text-muted">{m.medical_dossier_description()}</p>
		</div>
		<div class="flex flex-wrap gap-2">
			<Button variant="secondary" size="sm" onclick={() => (showCreateDiagnosisModal = true)}>
				<Plus class="h-4 w-4" aria-hidden="true" />
				{m.add_diagnosis()}
			</Button>
			<Button size="sm" onclick={() => (showCreateMedicationModal = true)}>
				<Plus class="h-4 w-4" aria-hidden="true" />
				{m.add_medication()}
			</Button>
		</div>
	</div>

	{#await medicalOverviewDataPromise}
		<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
			<div class="h-80 animate-pulse rounded-card border border-border bg-surface"></div>
			<div class="h-80 animate-pulse rounded-card border border-border bg-surface"></div>
		</div>
	{:then medicalOverviewData}
		{@const overview = medicalOverviewData.overview}
		{@const orders = sortMedication(overview.medication_orders)}
		{@const criticalOrders = orders.filter((order) => order.is_critical)}
		{@const diagnoses = sortDiagnoses(overview.diagnoses)}
		{@const currentDiagnoses = diagnoses.filter((diagnosis) => !isPastDiagnosis(diagnosis))}
		{@const pastDiagnoses = diagnoses.filter(isPastDiagnosis)}

		{#if medicalOverviewData.loadError}
			<InlineErrorBanner message={medicalOverviewData.loadError} onRetry={reload} />
		{/if}

		{#each criticalOrders as order (order.id)}
			<div
				class="flex items-start gap-3 rounded-card border border-error/30 bg-error/5 px-4 py-3 text-sm"
				role="note"
			>
				<AlertTriangle class="mt-0.5 h-4 w-4 shrink-0 text-error-strong" aria-hidden="true" />
				<p class="min-w-0 text-text">
					<span class="font-semibold text-error-strong">{m.critical_medication()}:</span>
					{order.medication_name} · {doseLine(order)}
				</p>
			</div>
		{/each}

		<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
			<Card title={m.medication()} count={orders.length} padding="none">
				{#if orders.length === 0}
					<div class="px-5 py-10 text-center">
						<p class="text-sm font-medium text-text">{m.no_active_medication_orders()}</p>
						<p class="mt-1 text-sm text-text-muted">{m.medication_orders_empty()}</p>
					</div>
				{:else}
					<ul class="divide-y divide-border/60">
						{#each orders as order (order.id)}
							<li class="flex items-start gap-3 px-5 py-3">
								<div class="min-w-0 flex-1">
									<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
										<p class="text-sm font-semibold text-text">{order.medication_name}</p>
										{#if order.is_critical}<Badge tone="error">{m.critical()}</Badge>{/if}
										{#if order.is_prn}<Badge tone="warning">{m.as_needed()}</Badge>{/if}
									</div>
									<p class="mt-0.5 text-sm text-text-muted">{doseLine(order)}</p>
									<p class="mt-1 text-xs text-text-muted">{careLine(order)}</p>
									{#if order.notes}
										<p class="mt-1 text-xs text-text-subtle">{order.notes}</p>
									{/if}
								</div>
								{#if order.schedule.length > 0}
									<div class="flex max-w-36 shrink-0 flex-wrap justify-end gap-1 pt-0.5">
										{#each order.schedule as item, index (`${order.id}-${index}`)}
											<span
												class="rounded-control bg-bg px-1.5 py-0.5 text-xs text-text tabular-nums ring-1 ring-border"
												>{item.time}</span
											>
										{/each}
									</div>
								{/if}
								{@render editButton(m.edit_order(), () => editMedication(order.id))}
							</li>
						{/each}
					</ul>
				{/if}
			</Card>

			<Card title={m.diagnoses()} count={currentDiagnoses.length} padding="none">
				{#if diagnoses.length === 0}
					<div class="px-5 py-8 text-center">
						<p class="text-sm font-medium text-text">{m.no_diagnoses_on_record()}</p>
						<p class="mt-1 text-sm text-text-muted">{m.diagnoses_will_appear()}</p>
					</div>
				{:else}
					<ul class="divide-y divide-border/60">
						{#if currentDiagnoses.length === 0}
							<li class="px-5 py-3 text-sm text-text-muted">{m.no_current_diagnoses()}</li>
						{/if}
						{#each currentDiagnoses as diagnosis (diagnosis.id)}
							{@render diagnosisRow(diagnosis)}
						{/each}
						{#if showPastDiagnoses}
							{#each pastDiagnoses as diagnosis (diagnosis.id)}
								{@render diagnosisRow(diagnosis)}
							{/each}
						{/if}
					</ul>
					{#if pastDiagnoses.length > 0}
						<div class="border-t border-border/60 px-5 py-2.5">
							<button
								type="button"
								class="text-sm font-medium text-brand hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
								aria-expanded={showPastDiagnoses}
								onclick={() => (showPastDiagnoses = !showPastDiagnoses)}
							>
								{showPastDiagnoses
									? m.hide_past_diagnoses()
									: m.show_past_diagnoses({ count: pastDiagnoses.length })}
							</button>
						</div>
					{/if}
				{/if}
			</Card>
		</div>

		<CreateMedicationOrderModal
			{clientId}
			diagnoses={overview.diagnoses}
			bind:open={showCreateMedicationModal}
			onCreated={reload}
		/>

		{#if showEditMedicationModal && selectedMedicationOrderId}
			<EditMedicationOrderModal
				{clientId}
				orderId={selectedMedicationOrderId}
				diagnoses={overview.diagnoses}
				bind:open={showEditMedicationModal}
				onUpdated={handleMedicationUpdated}
			/>
		{/if}
	{/await}

	<CreateDiagnosisModal {clientId} bind:open={showCreateDiagnosisModal} onCreated={reload} />

	{#if showEditDiagnosisModal && selectedDiagnosisId}
		<EditDiagnosisModal
			{clientId}
			diagnosisId={selectedDiagnosisId}
			bind:open={showEditDiagnosisModal}
			onUpdated={handleDiagnosisUpdated}
		/>
	{/if}
</section>
