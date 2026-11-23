<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import { getToastState } from '$lib/state/toast.svelte';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { CheckCircle2, Lock, PenLine, Plus, ShieldAlert, UserPlus } from 'lucide-svelte';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import GoalAssessmentModal from '$lib/components/intake/GoalAssessmentModal.svelte';
	import IntakeConclusionModal from '$lib/components/intake/IntakeConclusionModal.svelte';
	import EditIntakeModal from '$lib/components/intake/EditIntakeModal.svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import { intakes } from '$lib/api/intakes';
	import { PERMISSIONS } from '$lib/config/permissions';
	import type { PageData } from './$types';
	import type {
		CreateIntakeFormGoalsRequest,
		GetIntakeFormResponse,
		IntakeCareType,
		IntakeConclusionEnum,
		IntakeParticipantsEnum,
		MaturityGoal,
		UpdateIntakeConclusionRequest
	} from '$lib/types/api';

	let { data }: { data: PageData } = $props();
	const toast = getToastState();
	const auth = getAuthState();

	let intake = $state<GetIntakeFormResponse | null>(null);
	let isIntakeLoading = $state(true);
	let intakeLoadError = $state<string | null>(null);
	let isGoalModalOpen = $state(false);
	let isConclusionModalOpen = $state(false);
	let isEditModalOpen = $state(false);
	let isPromoteModalOpen = $state(false);
	let isPromoting = $state(false);
	let promoteError = $state<string | null>(null);
	let actionError = $state<string | null>(null);
	let requestVersion = 0;

	// Permissions match the API routes: goals and conclusion need INTAKE_FORM.UPDATE;
	// making a client needs REGISTRATION_FORM.VIEW, INTAKE_FORM.CREATE and CLIENT.CREATE.
	const canUpdate = $derived(auth.hasPermission(PERMISSIONS.INTAKE_FORM.UPDATE));
	const canPromote = $derived(
		auth.hasPermission(PERMISSIONS.REGISTRATION_FORM.VIEW) &&
			auth.hasPermission(PERMISSIONS.INTAKE_FORM.CREATE) &&
			auth.hasPermission(PERMISSIONS.CLIENT.CREATE)
	);

	const isOpen = $derived(Boolean(intake && !intake.has_client));
	const canProcessIntake = $derived(
		Boolean(intake && isOpen && canUpdate && intake.intake_conclusion !== 'suitable')
	);
	const canPromoteToClient = $derived(
		Boolean(intake && isOpen && canPromote && intake.intake_conclusion === 'suitable')
	);
	const canEditGoals = $derived(isOpen && canUpdate);
	const canEditIntake = $derived(isOpen && canUpdate);

	const breadcrumbs = getBreadcrumbsState();
	$effect(() => {
		const base = [
			{ label: m.breadcrumb_home(), href: resolve('/(app)') },
			{ label: m.intakes(), href: resolve('/(app)/intakes') }
		];
		breadcrumbs.items = [...base, { label: intake ? fullName(intake) : m.intake_details() }];
		return () => {
			breadcrumbs.items = [];
		};
	});

	$effect(() => {
		const version = ++requestVersion;
		isIntakeLoading = true;
		intakeLoadError = null;

		data.intakeData.then((result) => {
			if (version !== requestVersion) return;
			intake = result.intake;
			intakeLoadError = result.loadError;
			isIntakeLoading = false;
		});
	});

	const refresh = (...resources: string[]) =>
		Promise.all(resources.map((resource) => invalidate(resource)));

	const handleSaveIntake = async () => {
		if (!intake) return;
		try {
			actionError = null;
			await refresh('app:intakes:detail', 'app:intakes:list');
		} catch (err) {
			actionError = err instanceof Error ? err.message : m.failed_refresh_intake();
		}
	};

	const handleSaveGoals = async (requestData: CreateIntakeFormGoalsRequest) => {
		if (!intake) return;
		if (!canEditGoals) {
			actionError = m.goals_locked_error();
			isGoalModalOpen = false;
			return;
		}
		try {
			actionError = null;
			await intakes.updateGoals(intake.id, requestData);
			toast.success(m.goals_updated());
			isGoalModalOpen = false;
			try {
				await refresh('app:intakes:detail', 'app:intakes:list', 'app:intakes:stats');
			} catch (err) {
				actionError = err instanceof Error ? err.message : m.failed_refresh_intake();
			}
		} catch (err) {
			actionError = err instanceof Error ? err.message : m.failed_update_goals();
		}
	};

	const handleUpdateConclusion = async (payload: UpdateIntakeConclusionRequest) => {
		if (!intake) return;
		try {
			actionError = null;
			await intakes.updateConclusion(intake.id, payload);
			toast.success(m.intake_conclusion_updated());
			try {
				await refresh('app:intakes:detail', 'app:intakes:list', 'app:intakes:stats');
			} catch (err) {
				actionError = err instanceof Error ? err.message : m.failed_refresh_intake();
			}
		} catch (err) {
			actionError = err instanceof Error ? err.message : m.failed_update_conclusion();
		}
	};

	const openPromoteModal = () => {
		promoteError = null;
		isPromoteModalOpen = true;
	};

	const handlePromoteToClient = async () => {
		if (!intake || isPromoting) return;
		try {
			promoteError = null;
			isPromoting = true;
			const response = await intakes.promote(intake.id);
			isPromoteModalOpen = false;
			toast.success(
				m.intake_promoted({ contacts: String(response.data.emergency_contacts_created) })
			);
			await refresh('app:intakes:detail', 'app:intakes:list', 'app:intakes:stats');
		} catch (err) {
			promoteError = err instanceof Error ? err.message : m.failed_promote_intake();
		} finally {
			isPromoting = false;
		}
	};

	// --- Labels ---
	const priorityMeta: Record<MaturityGoal['priority'], { label: () => string; tone: BadgeTone }> = {
		high: { label: () => m.high(), tone: 'error' },
		medium: { label: () => m.medium(), tone: 'warning' },
		low: { label: () => m.low(), tone: 'info' }
	};

	const conclusionMeta: Record<IntakeConclusionEnum, { label: () => string; tone: BadgeTone }> = {
		suitable: { label: () => m.suitable(), tone: 'success' },
		unsuitable: { label: () => m.unsuitable(), tone: 'error' },
		further_investigation: { label: () => m.further_investigation(), tone: 'warning' },
		possible_palcement_date: { label: () => m.possible_placement_date(), tone: 'info' },
		other: { label: () => m.other(), tone: 'neutral' }
	};

	const careTypeLabels: Record<IntakeCareType, () => string> = {
		protected_living: () => m.protected_living(),
		training_center: () => m.room_training_center(),
		supported_independent_living: () => m.assisted_independent_living(),
		ambulatory_support: () => m.ambulatory_guidance(),
		other: () => m.other()
	};

	const participantLabels: Record<IntakeParticipantsEnum, () => string> = {
		client: () => m.client(),
		referrer: () => m.referrer(),
		'parents/guardians': () => m.parents_guardians(),
		care_coordinator: () => m.care_coordinator(),
		other: () => m.other()
	};

	// --- Formatting ---
	const localeTag = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');
	const format = (value: string | null | undefined, withTime: boolean) => {
		if (!value) return '';
		const parsed = Date.parse(value);
		if (Number.isNaN(parsed)) return '';
		return new Intl.DateTimeFormat(localeTag(), {
			day: 'numeric',
			month: 'short',
			year: 'numeric',
			...(withTime ? { hour: '2-digit', minute: '2-digit' } : {})
		}).format(parsed);
	};

	const fullName = (value: GetIntakeFormResponse) =>
		[value.client_first_name, value.client_last_name].filter(Boolean).join(' ');

	const participantText = (value: GetIntakeFormResponse) => {
		const labels = value.intake_participants.map((p) => participantLabels[p]?.() ?? p);
		if (labels.length === 0) return '';
		const text = labels.join(', ').toLowerCase();
		return text.charAt(0).toUpperCase() + text.slice(1);
	};

	type Fact = { label: string; value: string; href?: string; sub?: string };

	const addressLine = (value: GetIntakeFormResponse) => {
		const l = value.location;
		if (!l) return undefined;
		const street = [l.street, `${l.house_number ?? ''}${l.house_number_addition ?? ''}`]
			.filter(Boolean)
			.join(' ');
		const city = [l.postal_code, l.city].filter(Boolean).join(' ');
		return [street, city].filter(Boolean).join(', ') || undefined;
	};

	const detailFacts = (value: GetIntakeFormResponse): Fact[] => [
		{ label: m.intake_date(), value: format(value.date_of_intake, false) },
		{ label: m.care_type(), value: careTypeLabels[value.care_type]?.() ?? '' },
		{ label: m.location(), value: value.location?.name ?? '', sub: addressLine(value) },
		{ label: m.intake_referred_by(), value: value.sender_name ?? '' },
		{
			label: m.evaluation_label(),
			value: m.every_weeks({ weeks: String(value.evaluation_intervals_weeks) })
		},
		{ label: m.intake_present(), value: participantText(value) }
	];

	const recordFacts = (value: GetIntakeFormResponse): Fact[] => [
		{ label: m.signed_by(), value: value.signature ?? '' },
		{ label: m.created(), value: format(value.created_at, true) },
		{ label: m.incident_last_changed(), value: format(value.updated_at, true) }
	];

	const goalCount = (value: GetIntakeFormResponse) =>
		value.intake_goals_assigned.reduce((sum, topic) => sum + topic.proposed_goals.length, 0);
</script>

{#snippet facts(rows: Fact[])}
	<dl class="divide-y divide-border/60">
		{#each rows as row (row.label)}
			<div class="grid gap-0.5 px-5 py-2.5 text-sm sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-4">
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
						<span class="text-text">{row.value}</span>
					{:else}
						<span class="text-text-subtle">{m.not_set()}</span>
					{/if}
					{#if row.sub}<p class="text-text-muted">{row.sub}</p>{/if}
				</dd>
			</div>
		{/each}
	</dl>
{/snippet}

{#snippet prose(label: string, text: string | null)}
	<div>
		<h3 class="text-sm text-text-muted">{label}</h3>
		{#if text}
			<p class="mt-1 text-sm leading-relaxed break-words whitespace-pre-line text-text">{text}</p>
		{:else}
			<p class="mt-1 text-sm text-text-subtle">{m.not_set()}</p>
		{/if}
	</div>
{/snippet}

<section class="space-y-6 pb-12">
	{#if isIntakeLoading}
		<div class="space-y-2" aria-busy="true">
			<div class="h-7 w-64 max-w-full animate-pulse rounded bg-border/70"></div>
			<div class="h-4 w-80 max-w-full animate-pulse rounded bg-border/70"></div>
		</div>
		<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
			<div class="h-[480px] animate-pulse rounded-card border border-border bg-surface"></div>
			<div class="h-[300px] animate-pulse rounded-card border border-border bg-surface"></div>
		</div>
	{:else if intakeLoadError || !intake}
		<InlineErrorBanner
			title={m.intake_not_available()}
			message={intakeLoadError ?? m.failed_load_intake_detail()}
			onRetry={() => invalidate('app:intakes:detail')}
		/>
	{:else}
		{@const conclusion = conclusionMeta[intake.intake_conclusion] ?? conclusionMeta.other}
		{@const clientHref = intake.client_id
			? resolve('/(app)/clients/[id]', { id: intake.client_id })
			: null}

		<header class="flex flex-wrap items-start justify-between gap-3">
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<h1 class="text-xl font-semibold text-text">{fullName(intake)}</h1>
					<Badge tone={conclusion.tone} dot>{conclusion.label()}</Badge>
					{#if intake.has_client}<Badge tone="brand">{m.client()}</Badge>{/if}
				</div>
				<p class="mt-0.5 text-sm text-text-muted">
					{[m.intake_title(), format(intake.date_of_intake, false), intake.location?.name]
						.filter(Boolean)
						.join(' · ')}
					{#if clientHref}
						·
						<!-- eslint-disable svelte/no-navigation-without-resolve -- href is resolved above -->
						<a
							href={clientHref}
							class="text-brand hover:underline focus-visible:underline focus-visible:outline-none"
							>{m.intake_open_client_file()}</a
						>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{/if}
				</p>
			</div>
			<div class="flex flex-wrap gap-2">
				{#if canEditIntake}
					<Button variant="secondary" size="sm" onclick={() => (isEditModalOpen = true)}>
						<PenLine class="h-4 w-4" aria-hidden="true" />
						{m.edit_intake_form()}
					</Button>
				{/if}
				{#if canProcessIntake}
					<Button size="sm" onclick={() => (isConclusionModalOpen = true)}>
						<CheckCircle2 class="h-4 w-4" aria-hidden="true" />
						{m.process_intake()}
					</Button>
				{:else if canPromoteToClient}
					<Button size="sm" onclick={openPromoteModal}>
						<UserPlus class="h-4 w-4" aria-hidden="true" />
						{m.promote_to_client()}
					</Button>
				{/if}
			</div>
		</header>

		{#if canPromoteToClient}
			<p
				class="flex items-start gap-2 rounded-card border border-info/25 bg-info/5 px-4 py-3 text-sm text-info-strong"
			>
				<UserPlus class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
				{m.promote_warning()}
			</p>
		{/if}

		{#if actionError}
			<InlineErrorBanner message={actionError} />
		{/if}

		<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
			<div class="min-w-0 space-y-6">
				<Card title={m.intake_assessment()}>
					<div class="grid gap-6 md:grid-cols-2">
						<div class="space-y-4">
							<div class="flex flex-wrap items-center gap-2 text-sm">
								<span class="text-text-muted">{m.conclusion()}</span>
								<Badge tone={conclusion.tone} dot>{conclusion.label()}</Badge>
							</div>
							{@render prose(m.notes_label(), intake.intake_conclusion_notes)}
							{#if intake.risk_assessment}
								<div class="rounded-lg border border-warning/30 bg-warning/5 p-3">
									<p class="flex items-center gap-1.5 text-sm font-medium text-warning-strong">
										<ShieldAlert class="h-4 w-4" aria-hidden="true" />{m.risk_assessment()}
									</p>
									<p class="mt-1 text-sm break-words whitespace-pre-line text-text">
										{intake.risk_assessment}
									</p>
								</div>
							{:else}
								{@render prose(m.risk_assessment(), null)}
							{/if}
						</div>
						<div class="space-y-4">
							{@render prose(m.family_situation(), intake.family_situation)}
							{@render prose(m.psychological_state(), intake.psychological_state)}
							<div>
								<div class="flex items-center justify-between text-sm">
									<span class="text-text-muted">{m.self_sufficiency_score()}</span>
									<span class="font-medium text-text tabular-nums"
										>{intake.self_sufficiency} / 5</span
									>
								</div>
								<div
									class="mt-1.5 h-2 overflow-hidden rounded-full bg-border/60"
									role="progressbar"
									aria-label={m.self_sufficiency_score()}
									aria-valuemin={0}
									aria-valuemax={5}
									aria-valuenow={intake.self_sufficiency}
								>
									<div
										class="h-full rounded-full bg-brand"
										style="width: {Math.min(100, Math.max(0, intake.self_sufficiency * 20))}%"
									></div>
								</div>
							</div>
							<div>
								<h3 class="text-sm text-text-muted">{m.registration_goals_reference()}</h3>
								{#if intake.desired_goals && intake.desired_goals.length > 0}
									<ul class="mt-1 list-disc space-y-0.5 pl-5 text-sm text-text">
										{#each intake.desired_goals as goal, i (i)}<li>{goal}</li>{/each}
									</ul>
								{:else}
									<p class="mt-1 text-sm text-text-subtle">{m.no_goals_specified()}</p>
								{/if}
							</div>
						</div>
					</div>
				</Card>

				<Card
					title={m.intake_goals()}
					count={goalCount(intake)}
					actions={goalActions}
					padding="none"
				>
					{#if intake.intake_goals_assigned.length > 0}
						<div class="divide-y divide-border">
							{#each intake.intake_goals_assigned as topic (topic.topic_id)}
								<div class="px-5 py-4">
									<div class="flex flex-wrap items-baseline justify-between gap-2">
										<h3 class="text-sm font-semibold text-text">{topic.topic_name}</h3>
										<span class="text-sm text-text-muted"
											>{m.intake_level({ level: String(topic.current_level) })}</span
										>
									</div>
									{#if topic.notes}<p class="text-sm text-text-muted">{topic.notes}</p>{/if}
									{#if topic.proposed_goals.length > 0}
										<ul class="mt-2 space-y-2">
											{#each topic.proposed_goals as goal, i (i)}
												{@const priority = priorityMeta[goal.priority] ?? priorityMeta.medium}
												<li class="flex items-start justify-between gap-3 text-sm">
													<div class="min-w-0">
														<p class="text-text">{goal.title}</p>
														{#if goal.description}
															<p class="text-text-muted">{goal.description}</p>
														{/if}
													</div>
													<Badge tone={priority.tone}>{priority.label()}</Badge>
												</li>
											{/each}
										</ul>
									{/if}
								</div>
							{/each}
						</div>
					{:else}
						<div class="px-5 py-8 text-center">
							<p class="text-sm font-medium text-text">{m.goals_pending()}</p>
							<p class="mx-auto mt-1 max-w-sm text-sm text-text-muted">
								{m.goals_pending_description()}
							</p>
							{#if canEditGoals}
								<Button class="mt-4" size="sm" onclick={() => (isGoalModalOpen = true)}>
									<Plus class="h-4 w-4" aria-hidden="true" />
									{m.start_assessment()}
								</Button>
							{/if}
						</div>
					{/if}
				</Card>
			</div>

			<div class="space-y-6">
				<Card title={m.details()} padding="none">{@render facts(detailFacts(intake))}</Card>
				<Card title={m.incident_record()} padding="none">
					{@render facts(recordFacts(intake))}
				</Card>
			</div>
		</div>
	{/if}
</section>

{#snippet goalActions()}
	{#if intake && intake.has_client}
		<span class="flex items-center gap-1.5 text-sm text-text-muted">
			<Lock class="h-3.5 w-3.5" aria-hidden="true" />
			{m.intake_goals_locked()}
		</span>
	{:else if intake && canEditGoals && intake.intake_goals_assigned.length > 0}
		<Button variant="secondary" size="sm" onclick={() => (isGoalModalOpen = true)}>
			{m.edit_goals()}
		</Button>
	{/if}
{/snippet}

{#if intake}
	{#if canEditGoals}
		<GoalAssessmentModal
			bind:open={isGoalModalOpen}
			intakeId={intake.id}
			initialGoals={intake.intake_goals_assigned}
			onSave={handleSaveGoals}
			onCancel={() => (isGoalModalOpen = false)}
		/>
	{/if}

	{#if canProcessIntake}
		<IntakeConclusionModal
			bind:open={isConclusionModalOpen}
			onSave={handleUpdateConclusion}
			onCancel={() => (isConclusionModalOpen = false)}
		/>
	{/if}

	{#if canEditIntake}
		<EditIntakeModal bind:open={isEditModalOpen} {intake} onSave={handleSaveIntake} />
	{/if}

	{#if canPromoteToClient}
		<Modal
			bind:open={isPromoteModalOpen}
			title={m.intake_promote_title()}
			size="sm"
			dismissible={!isPromoting}
		>
			<div class="space-y-3 text-sm text-text">
				<p>{m.intake_promote_body({ name: fullName(intake) })}</p>
				<p class="text-text-muted">{m.intake_promote_final()}</p>
				{#if promoteError}
					<InlineErrorBanner message={promoteError} onRetry={handlePromoteToClient} />
				{/if}
			</div>
			{#snippet footer()}
				<div class="flex justify-end gap-2">
					<Button
						variant="ghost"
						onclick={() => (isPromoteModalOpen = false)}
						disabled={isPromoting}>{m.cancel()}</Button
					>
					<Button onclick={handlePromoteToClient} isLoading={isPromoting}>
						{m.promote_to_client()}
					</Button>
				</div>
			{/snippet}
		</Modal>
	{/if}
{/if}
