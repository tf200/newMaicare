<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { CheckCircle2, FileText, Mail, Pencil, TriangleAlert } from 'lucide-svelte';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import { getToastState } from '$lib/state/toast.svelte';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { confirmIncident, getIncidentFile } from '$lib/api/incidents';
	import { listClientEmergencyContacts } from '$lib/api/clients';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import CreateIncidentForm from '$lib/components/forms/CreateIncidentForm.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import type { IncidentDetailLoadResult } from './+page';
	import type { CreateClientEmergencyContactResponse } from '$lib/types/api/clients';
	import type {
		IncidentDetail,
		IncidentType,
		IncidentSeverity,
		ReporterInvolvement,
		InformedParty,
		RecurrenceRisk,
		CauseCategory,
		PhysicalInjury,
		PsychologicalDamage,
		NeededConsultation,
		FollowUpAction
	} from '$lib/types/incidents';

	let { data } = $props<{
		data: {
			incidentId: string;
			incidentData: Promise<IncidentDetailLoadResult>;
		};
	}>();

	const incidentDataPromise: Promise<IncidentDetailLoadResult> = $derived(data.incidentData);
	const toast = getToastState();
	const auth = getAuthState();
	const canUpdate = $derived(auth.hasPermission(PERMISSIONS.CLIENT.INCIDENT_UPDATE));
	const canConfirm = $derived(auth.hasPermission(PERMISSIONS.CLIENT.INCIDENT_CONFIRM));
	const canViewContacts = $derived(auth.hasPermission(PERMISSIONS.CLIENT.EMERGENCY_CONTACT_VIEW));

	let isConfirmModalOpen = $state(false);
	let isEditModalOpen = $state(false);
	let isConfirmingIncident = $state(false);
	let confirmIncidentError = $state<string | null>(null);
	let isExportingPdf = $state(false);

	// --- Who gets the confirmation email ---
	// The backend emails the client's verified contacts that have incident reports switched on.
	type Recipient = { name: string; email: string; verified: boolean };
	let recipients = $state<Recipient[] | null>(null);
	let recipientsFor = '';

	const loadRecipients = async (clientId: string) => {
		if (recipientsFor === clientId) return;
		recipientsFor = clientId;
		recipients = null;
		try {
			const response = await listClientEmergencyContacts(clientId, { page: 1, page_size: 100 });
			const contacts: CreateClientEmergencyContactResponse[] = response.data.results ?? [];
			recipients = contacts
				.filter((contact) => contact.incidents_reports && contact.email)
				.map((contact) => ({
					name: [contact.first_name, contact.last_name].filter(Boolean).join(' '),
					email: contact.email ?? '',
					verified: contact.is_verified
				}));
		} catch {
			recipients = null;
		}
	};

	$effect(() => {
		if (!canViewContacts) return;
		incidentDataPromise.then((result) => {
			if (result.incident) void loadRecipients(result.incident.clientId);
		});
	});

	const verifiedRecipients = $derived((recipients ?? []).filter((r) => r.verified));

	// --- Breadcrumbs ---
	const breadcrumbs = getBreadcrumbsState();
	$effect(() => {
		const base = [
			{ label: m.breadcrumb_home(), href: '/dashboard' },
			{ label: m.incidents(), href: '/incidents' }
		];
		breadcrumbs.items = [...base, { label: m.incident_detail() }];
		incidentDataPromise.then((result) => {
			if (result.incident) {
				breadcrumbs.items = [
					...base,
					{ label: incidentTypeLabels[result.incident.incidentType]() }
				];
			}
		});
		return () => {
			breadcrumbs.items = [];
		};
	});

	// --- Actions ---
	const handleExportPdf = async (incidentId: string) => {
		if (isExportingPdf) return;
		isExportingPdf = true;
		try {
			const { blob } = await getIncidentFile(incidentId);
			const url = URL.createObjectURL(blob);
			window.open(url, '_blank');
			setTimeout(() => URL.revokeObjectURL(url), 60_000);
		} catch {
			toast.error(m.incident_pdf_failed());
		} finally {
			isExportingPdf = false;
		}
	};

	const openConfirmModal = () => {
		confirmIncidentError = null;
		isConfirmModalOpen = true;
	};

	const closeConfirmModal = () => {
		if (isConfirmingIncident) return;
		isConfirmModalOpen = false;
	};

	const refresh = (incidentId: string) =>
		Promise.all([
			invalidate(`app:incidents:${incidentId}:detail`),
			invalidate('app:incidents:counts')
		]);

	const handleConfirmIncident = async (incidentId: string) => {
		if (isConfirmingIncident) return;
		confirmIncidentError = null;
		isConfirmingIncident = true;
		try {
			await confirmIncident(incidentId);
			toast.success(m.incident_confirmed_success());
			isConfirmModalOpen = false;
			try {
				await refresh(incidentId);
			} catch (error) {
				console.error('Failed to refresh after confirming incident:', error);
			}
		} catch (error) {
			confirmIncidentError = error instanceof Error ? error.message : m.failed_confirm_incident();
		} finally {
			isConfirmingIncident = false;
		}
	};

	const handleIncidentUpdated = async (incidentId: string) => {
		isEditModalOpen = false;
		await refresh(incidentId);
	};

	// --- Formatting ---
	const formatDateTime = (value?: string | null) => {
		if (!value) return m.not_available_short();
		const parsed = Date.parse(value);
		if (Number.isNaN(parsed)) return m.not_available_short();
		return new Intl.DateTimeFormat(getLocale() === 'nl' ? 'nl-NL' : 'en-GB', {
			day: 'numeric',
			month: 'short',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		}).format(parsed);
	};

	const incidentTypeLabels: Record<IncidentType, () => string> = {
		passing_away: () => m.passing_away(),
		self_harm: () => m.self_harm(),
		violence: () => m.violence(),
		fire_water_damage: () => m.fire_water_damage(),
		accident: () => m.accident(),
		client_absence: () => m.client_absence(),
		medicines: () => m.medicines(),
		organization: () => m.organization(),
		use_prohibited_substances: () => m.use_prohibited_substances(),
		other: () => m.other()
	};

	const severityMeta: Record<IncidentSeverity, { label: () => string; tone: BadgeTone }> = {
		near_incident: { label: () => m.near_incident(), tone: 'info' },
		less_serious: { label: () => m.less_serious(), tone: 'warning' },
		serious: { label: () => m.serious(), tone: 'error' },
		fatal: { label: () => m.fatal(), tone: 'error' }
	};

	const reporterInvolvementLabels: Record<ReporterInvolvement, () => string> = {
		directly_involved: () => m.directly_involved(),
		witness: () => m.witness(),
		found_afterwards: () => m.found_afterwards(),
		alarmed: () => m.alarmed()
	};

	const informedPartyLabels: Record<InformedParty, () => string> = {
		parents_guardians: () => m.parents_guardians(),
		care_coordinator: () => m.care_coordinator(),
		referrer: () => m.referrer(),
		healthcare_provider: () => m.healthcare_provider(),
		inspectorate: () => m.inspectorate(),
		police: () => m.police(),
		other: () => m.other()
	};

	type Emphasis = 'error' | 'warning' | 'success' | undefined;

	const recurrenceRiskMeta: Record<RecurrenceRisk, { label: () => string; tone: Emphasis }> = {
		very_low: { label: () => m.very_low(), tone: 'success' },
		means: { label: () => m.medium(), tone: 'warning' },
		high: { label: () => m.high(), tone: 'error' },
		very_high: { label: () => m.very_high(), tone: 'error' }
	};

	const causeCategoryLabels: Record<CauseCategory, () => string> = {
		external: () => m.external_environmental(),
		organizational: () => m.organizational(),
		technical: () => m.technical(),
		employee_related: () => m.employee_related(),
		client_related: () => m.client_related(),
		other: () => m.other()
	};

	const physicalInjuryMeta: Record<PhysicalInjury, { label: () => string; tone: Emphasis }> = {
		no_injuries: { label: () => m.no_injuries(), tone: undefined },
		not_noticeable_yet: { label: () => m.not_noticeable_yet(), tone: undefined },
		bruising_swelling: { label: () => m.bruising_swelling(), tone: 'warning' },
		skin_injury: { label: () => m.skin_injury(), tone: 'warning' },
		broken_bones: { label: () => m.broken_bones(), tone: 'error' },
		shortness_of_breath: { label: () => m.shortness_of_breath(), tone: 'error' },
		death: { label: () => m.death(), tone: 'error' },
		other: { label: () => m.other(), tone: 'warning' }
	};

	const psychologicalDamageMeta: Record<
		PsychologicalDamage,
		{ label: () => string; tone: Emphasis }
	> = {
		no: { label: () => m.no(), tone: undefined },
		not_noticeable_yet: { label: () => m.not_noticeable_yet(), tone: undefined },
		drowsiness: { label: () => m.drowsiness(), tone: 'warning' },
		unrest: { label: () => m.unrest(), tone: 'warning' },
		other: { label: () => m.other(), tone: 'warning' }
	};

	const neededConsultationMeta: Record<
		NeededConsultation,
		{ label: () => string; tone: Emphasis }
	> = {
		no: { label: () => m.no(), tone: undefined },
		not_clear: { label: () => m.not_clear(), tone: 'warning' },
		consult_gp: { label: () => m.consult_gp(), tone: 'warning' },
		hospitalization: { label: () => m.hospitalization(), tone: 'error' }
	};

	const followUpActionLabels: Record<FollowUpAction, () => string> = {
		notify_parents_guardians: () => m.notify_parents_guardians(),
		notify_referrer: () => m.notify_referrer(),
		notify_inspectorate: () => m.notify_inspectorate(),
		medical_consultation: () => m.medical_consultation(),
		care_plan_adjustment: () => m.care_plan_adjustment(),
		team_evaluation: () => m.team_evaluation(),
		other: () => m.other()
	};

	type Fact = { label: string; value: string; href?: string; tone?: Emphasis; note?: string };

	const clientName = (incident: IncidentDetail) =>
		[incident.clientFirstName, incident.clientLastName].filter(Boolean).join(' ');

	const detailFacts = (incident: IncidentDetail): Fact[] => [
		{
			label: m.client(),
			value: clientName(incident),
			href: resolve('/(app)/clients/[id]', { id: incident.clientId })
		},
		{ label: m.incident_when(), value: formatDateTime(incident.occurredAt) },
		{ label: m.location(), value: incident.locationName },
		{
			label: m.incident_reported_by(),
			value: [incident.employeeFirstName, incident.employeeLastName].filter(Boolean).join(' '),
			href: resolve('/(app)/employees/[id]', { id: incident.employeeId })
		},
		{
			label: m.involvement(),
			value: incident.reporterInvolvement
				? reporterInvolvementLabels[incident.reporterInvolvement]()
				: ''
		}
	];

	const impactFacts = (incident: IncidentDetail): Fact[] => {
		const injury = physicalInjuryMeta[incident.physicalInjury];
		const harm = psychologicalDamageMeta[incident.psychologicalDamage];
		const consult = neededConsultationMeta[incident.neededConsultation];
		return [
			{
				label: m.physical_injury(),
				value: injury.label(),
				tone: injury.tone,
				note: incident.physicalInjuryDesc ?? undefined
			},
			{
				label: m.psychological_damage(),
				value: harm.label(),
				tone: harm.tone,
				note: incident.psychologicalDamageDesc ?? undefined
			},
			{ label: m.consultation_needed(), value: consult.label(), tone: consult.tone },
			{
				label: m.incident_employee_absent(),
				value: incident.isEmployeeAbsent ? m.incident_employee_absent_yes() : m.no(),
				tone: incident.isEmployeeAbsent ? 'warning' : undefined
			}
		];
	};

	const recordFacts = (incident: IncidentDetail): Fact[] => [
		{ label: m.incident_reported_at(), value: formatDateTime(incident.createdAt) },
		{ label: m.incident_last_changed(), value: formatDateTime(incident.updatedAt) }
	];

	const toneText: Record<Exclude<Emphasis, undefined>, string> = {
		error: 'font-medium text-error-strong',
		warning: 'font-medium text-warning-strong',
		success: 'font-medium text-success-strong'
	};
</script>

{#snippet facts(rows: Fact[], narrow = false)}
	<dl class="divide-y divide-border/60">
		{#each rows as row (row.label)}
			<div
				class="grid gap-0.5 px-5 py-2.5 text-sm sm:gap-4 {narrow
					? 'sm:grid-cols-[6.5rem_minmax(0,1fr)]'
					: 'sm:grid-cols-[9.5rem_minmax(0,1fr)]'}"
			>
				<dt class="text-text-muted">{row.label}</dt>
				<dd class="min-w-0 break-words">
					{#if row.value && row.href}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- href is resolved above -->
						<a
							href={row.href}
							class="text-brand hover:underline focus-visible:underline focus-visible:outline-none"
							>{row.value}</a
						>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{:else if row.value}
						<span class={row.tone ? toneText[row.tone] : 'text-text'}>{row.value}</span>
					{:else}
						<span class="text-text-subtle">{m.not_set()}</span>
					{/if}
					{#if row.note}
						<p class="mt-0.5 text-text-muted">{row.note}</p>
					{/if}
				</dd>
			</div>
		{/each}
	</dl>
{/snippet}

{#snippet prose(label: string, text: string | null, empty: string)}
	<div>
		<h4 class="text-sm text-text-muted">{label}</h4>
		{#if text}
			<p class="mt-1 text-sm leading-relaxed break-words whitespace-pre-line text-text">{text}</p>
		{:else}
			<p class="mt-1 text-sm text-text-subtle">{empty}</p>
		{/if}
	</div>
{/snippet}

{#snippet chips(labels: string[])}
	{#if labels.length > 0}
		<div class="flex flex-wrap gap-1.5">
			{#each labels as label (label)}<Badge>{label}</Badge>{/each}
		</div>
	{/if}
{/snippet}

<section class="space-y-6 pb-12">
	{#await incidentDataPromise}
		<div class="space-y-2">
			<div class="h-7 w-64 max-w-full animate-pulse rounded bg-border/70"></div>
			<div class="h-4 w-80 max-w-full animate-pulse rounded bg-border/70"></div>
		</div>
		<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
			<div class="h-[480px] animate-pulse rounded-card border border-border bg-surface"></div>
			<div class="h-[260px] animate-pulse rounded-card border border-border bg-surface"></div>
		</div>
	{:then incidentData}
		{#if incidentData.loadError || !incidentData.incident}
			<InlineErrorBanner
				message={incidentData.loadError ?? m.failed_load_incidents()}
				onRetry={() => invalidate(`app:incidents:${data.incidentId}:detail`)}
			/>
		{:else}
			{@const incident = incidentData.incident}
			{@const severity = severityMeta[incident.severity]}
			{@const risk = recurrenceRiskMeta[incident.recurrenceRisk]}

			{#if canUpdate}
				<CreateIncidentForm
					bind:open={isEditModalOpen}
					incidentId={incident.id}
					initialIncident={incident}
					onCreated={() => handleIncidentUpdated(incident.id)}
				/>
			{/if}

			{#if canConfirm && !incident.isConfirmed}
				<Modal
					bind:open={isConfirmModalOpen}
					title={m.confirm_and_notify()}
					size="sm"
					dismissible={!isConfirmingIncident}
				>
					<div class="space-y-3 text-sm text-text">
						{#if recipients === null}
							<p>{m.incident_confirm_body_unknown()}</p>
						{:else if verifiedRecipients.length > 0}
							<p>{m.incident_confirm_body_recipients()}</p>
							<ul class="space-y-1">
								{#each verifiedRecipients as recipient (recipient.email)}
									<li class="flex items-center gap-2 text-text-muted">
										<Mail class="h-4 w-4 shrink-0" aria-hidden="true" />
										<span class="min-w-0 break-all">{recipient.email}</span>
									</li>
								{/each}
							</ul>
						{:else}
							<p>{m.incident_confirm_body_none()}</p>
						{/if}
						<p class="text-text-muted">{m.incident_confirm_final()}</p>
						{#if confirmIncidentError}
							<InlineErrorBanner
								message={confirmIncidentError}
								onRetry={() => handleConfirmIncident(incident.id)}
							/>
						{/if}
					</div>

					{#snippet footer()}
						<div class="flex justify-end gap-2">
							<Button variant="ghost" onclick={closeConfirmModal} disabled={isConfirmingIncident}
								>{m.cancel()}</Button
							>
							<Button
								onclick={() => handleConfirmIncident(incident.id)}
								isLoading={isConfirmingIncident}
							>
								{m.yes_confirm_incident()}
							</Button>
						</div>
					{/snippet}
				</Modal>
			{/if}

			<header class="flex flex-wrap items-start justify-between gap-3">
				<div class="min-w-0">
					<div class="flex flex-wrap items-center gap-2">
						<h1 class="text-xl font-semibold text-text">
							{incidentTypeLabels[incident.incidentType]()}
						</h1>
						<Badge tone={severity.tone} dot>{severity.label()}</Badge>
						{#if incident.isConfirmed}
							<Badge tone="success" dot>{m.confirmed()}</Badge>
						{:else}
							<Badge tone="warning" dot>{m.incident_not_confirmed()}</Badge>
						{/if}
					</div>
					<p class="mt-0.5 text-sm text-text-muted">
						<a
							href={resolve('/(app)/clients/[id]', { id: incident.clientId })}
							class="text-brand hover:underline focus-visible:underline focus-visible:outline-none"
							>{clientName(incident)}</a
						>
						{` · ${formatDateTime(incident.occurredAt)} · ${incident.locationName}`}
					</p>
				</div>
				<div class="flex flex-wrap gap-2">
					<Button
						variant="ghost"
						size="sm"
						onclick={() => handleExportPdf(incident.id)}
						isLoading={isExportingPdf}
					>
						<FileText class="h-4 w-4" aria-hidden="true" />
						{m.export_pdf()}
					</Button>
					{#if canUpdate}
						<Button
							variant={canConfirm && !incident.isConfirmed ? 'secondary' : 'primary'}
							size="sm"
							onclick={() => (isEditModalOpen = true)}
						>
							<Pencil class="h-4 w-4" aria-hidden="true" />
							{m.edit_incident()}
						</Button>
					{/if}
					{#if canConfirm && !incident.isConfirmed}
						<Button size="sm" onclick={openConfirmModal}>
							<CheckCircle2 class="h-4 w-4" aria-hidden="true" />
							{m.confirm_and_notify()}
						</Button>
					{/if}
				</div>
			</header>

			<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<Card title={m.report()} padding="none">
					<div class="divide-y divide-border">
						<div class="space-y-4 px-5 py-4">
							<h3 class="text-sm font-semibold text-text">{m.incident_what_happened()}</h3>
							{@render prose(
								m.description(),
								incident.incidentExplanation,
								m.no_explanation_provided()
							)}
							{#if incident.additionalDetails}
								{@render prose(m.additional_details(), incident.additionalDetails, '')}
							{/if}
						</div>

						<div class="pt-4 pb-1">
							<h3 class="px-5 pb-1 text-sm font-semibold text-text">{m.incident_impact()}</h3>
							{@render facts(impactFacts(incident))}
						</div>

						<div class="space-y-4 px-5 py-4">
							<h3 class="text-sm font-semibold text-text">{m.incident_cause()}</h3>
							{@render chips(incident.causeCategories.map((c) => causeCategoryLabels[c]()))}
							{@render prose(m.explanation(), incident.causeExplanation, m.no_cause_explanation())}
						</div>

						<div class="space-y-4 px-5 py-4">
							<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
								<h3 class="text-sm font-semibold text-text">{m.measures_prevention()}</h3>
								<p class="text-sm text-text-muted">
									{m.recurrence_risk()}:
									<span class={risk.tone ? toneText[risk.tone] : 'text-text'}>{risk.label()}</span>
								</p>
							</div>
							{@render prose(
								m.measures_taken(),
								incident.incidentTakenMeasures,
								m.no_measures_recorded()
							)}
							{@render prose(
								m.prevention_steps(),
								incident.incidentPreventSteps,
								m.no_prevention_steps()
							)}
						</div>

						<div class="space-y-4 px-5 py-4">
							<h3 class="text-sm font-semibold text-text">{m.incident_follow_up()}</h3>
							{@render chips(incident.followUpActions.map((a) => followUpActionLabels[a]()))}
							{@render prose(m.incident_notes(), incident.followUpNotes, m.no_follow_up_notes())}
						</div>
					</div>
				</Card>

				<div class="space-y-6">
					<Card title={m.details()} padding="none"
						>{@render facts(detailFacts(incident), true)}</Card
					>

					<Card title={m.incident_notification()}>
						<div class="space-y-4 text-sm">
							{#if incident.isConfirmed}
								<div class="space-y-1">
									<p class="flex items-start gap-2 text-success-strong">
										<CheckCircle2 class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
										{incident.confirmedAt
											? m.incident_confirmed_on({ date: formatDateTime(incident.confirmedAt) })
											: m.confirmed()}
									</p>
									<p class="text-text-muted">
										{recipients !== null && verifiedRecipients.length === 0
											? m.incident_email_no_recipients()
											: incident.confirmationEmailSentAt
												? m.incident_email_sent_on({
														date: formatDateTime(incident.confirmationEmailSentAt)
													})
												: m.incident_email_not_sent()}
									</p>
								</div>
							{:else}
								<p class="flex items-start gap-2 text-warning-strong">
									<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
									{m.incident_confirm_hint()}
								</p>
							{/if}

							{#if recipients !== null}
								<div>
									<p class="text-text-muted">{m.incident_report_recipients()}</p>
									{#if recipients.length === 0}
										<p class="mt-1 text-text-subtle">{m.incident_no_recipients()}</p>
									{:else}
										<ul class="mt-1 space-y-1.5">
											{#each recipients as recipient (recipient.email)}
												<li class="min-w-0">
													<p class="flex items-center gap-1.5 text-text">
														<Mail class="h-4 w-4 shrink-0 text-text-subtle" aria-hidden="true" />
														<span class="min-w-0 break-all">{recipient.email}</span>
													</p>
													{#if !recipient.verified}
														<p class="pl-5.5 text-xs text-warning-strong">
															{m.incident_recipient_unverified()}
														</p>
													{/if}
												</li>
											{/each}
										</ul>
									{/if}
								</div>
							{/if}

							{#if incident.informedParties.length > 0}
								<div>
									<p class="text-text-muted">{m.informed_parties()}</p>
									<div class="mt-1">
										{@render chips(incident.informedParties.map((p) => informedPartyLabels[p]()))}
									</div>
								</div>
							{/if}

							{#if incident.emails.length > 0}
								<div>
									<p class="text-text-muted">{m.incident_noted_emails()}</p>
									<ul class="mt-1 space-y-1">
										{#each incident.emails as email (email)}
											<li class="break-all text-text">{email}</li>
										{/each}
									</ul>
								</div>
							{/if}
						</div>
					</Card>

					<Card title={m.incident_record()} padding="none">
						{@render facts(recordFacts(incident), true)}
					</Card>
				</div>
			</div>
		{/if}
	{/await}
</section>
