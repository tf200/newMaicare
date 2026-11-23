<script lang="ts">
	import { superForm, defaults } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import { Activity, ArrowRight, Clock, FileText, Loader2, Plus, Save, User } from 'lucide-svelte';
	import CreateSenderForm from '$lib/components/forms/CreateSenderForm.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import PermissionGuard from '$lib/components/ui/PermissionGuard.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import Input from '$lib/components/ui/Input.svelte';
	import TextArea from '$lib/components/ui/Textarea.svelte';
	import Combobox from '$lib/components/ui/Combobox.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import MultiSelect from '$lib/components/ui/MultiSelect.svelte';
	import DateTimePicker from '$lib/components/ui/DateTimePicker.svelte';
	import GoalAssessmentForm from './GoalAssessmentForm.svelte';
	import { listSenders } from '$lib/api/senders';
	import { listLocations } from '$lib/api/locations';
	import { intakes } from '$lib/api/intakes';
	import { createIntakeSchema, type IntakeSchemaInput } from '$lib/schemas/intake';
	import { formatFormError } from '$lib/utils/form-errors';
	import type {
		CreateIntakeRequest,
		GetRegistrationFormResponse,
		IntakeCareType,
		IntakeConclusionEnum,
		IntakeGoalTopic,
		IntakeParticipantsEnum,
		OrganizationLocation,
		SenderListItem
	} from '$lib/types/api';
	import { m } from '$lib/paraglide/messages';
	import { getToastState } from '$lib/state/toast.svelte';

	interface Props {
		open?: boolean;
		registration: GetRegistrationFormResponse;
		onCreated?: (id: string) => void;
	}

	type WorkflowPhase = 'details' | 'creating' | 'goals' | 'saving-goals' | 'partial-success';
	type CreateIntent = 'goals' | 'finish';
	type GoalFormHandle = { validate: () => boolean };

	let { open = $bindable(false), registration, onCreated }: Props = $props();
	const toast = getToastState();

	const schema = createIntakeSchema({
		required: m.intake_validation_required(),
		participantsRequired: m.intake_validation_participant(),
		integer: m.intake_validation_integer(),
		selfSufficiencyRange: m.intake_validation_self_sufficiency(),
		evaluationIntervalRange: m.intake_validation_evaluation_interval(),
		levelRange: m.intake_validation_level()
	});

	const buildInitialData = (): IntakeSchemaInput => ({
		date_of_intake: new Date().toISOString(),
		care_type: 'protected_living',
		intake_participants: [],
		family_situation: '',
		psychological_state: '',
		self_sufficiency: 0,
		evaluation_interval_weeks: 1,
		sender_id: '',
		assigned_location_id: '',
		risk_assessment: registration.risk_additional_notes ?? '',
		intake_conclusion: 'suitable',
		intake_conclusion_notes: '',
		signature: ''
	});

	let phase = $state<WorkflowPhase>('details');
	let errorMessage = $state('');
	let createdIntakeId = $state<string | null>(null);
	let senderName = $state('');
	let showCreateSender = $state(false);
	let goals = $state<IntakeGoalTopic[]>([]);
	let goalForm = $state<GoalFormHandle>();
	let createIntent = $state<CreateIntent | null>(null);
	let createRequested = $state(false);
	let sessionSequence = 0;
	let operationSequence = 0;
	let previousOpen = open;

	const isMutating = $derived(phase === 'creating' || phase === 'saving-goals');
	const showGoals = $derived(
		phase === 'goals' || phase === 'saving-goals' || phase === 'partial-success'
	);

	const { form, errors, enhance, reset } = superForm(
		defaults(buildInitialData(), valibotClient(schema)),
		{
			validators: valibotClient(schema),
			SPA: true,
			dataType: 'json',
			onSubmit: ({ submitter, cancel }) => {
				const intent = submitter?.getAttribute('data-create-intent');
				if (
					(intent !== 'goals' && intent !== 'finish') ||
					createRequested ||
					isMutating ||
					createdIntakeId
				) {
					cancel();
					return;
				}

				createIntent = intent;
				createRequested = true;
				errorMessage = '';
			},
			onUpdate: async ({ form: result }) => {
				if (!result.valid) {
					createRequested = false;
					createIntent = null;
					errorMessage = m.intake_fix_form_errors();
					return;
				}
				if (!createRequested || createdIntakeId || !createIntent) return;
				await createIntake(result.data);
			}
		}
	);

	function resetWorkflow() {
		sessionSequence += 1;
		operationSequence += 1;
		phase = 'details';
		errorMessage = '';
		createdIntakeId = null;
		senderName = '';
		showCreateSender = false;
		goals = [];
		createIntent = null;
		createRequested = false;
		reset({ data: buildInitialData() });
	}

	$effect(() => {
		if (open && !previousOpen) resetWorkflow();
		if (!open && previousOpen) {
			sessionSequence += 1;
			operationSequence += 1;
			createRequested = false;
		}
		previousOpen = open;
	});

	async function createIntake(data: IntakeSchemaInput) {
		if (phase === 'creating' || createdIntakeId || !createIntent) return;
		const intent = createIntent;
		const session = sessionSequence;
		const operation = ++operationSequence;
		phase = 'creating';
		errorMessage = '';

		const payload: CreateIntakeRequest = {
			registration_form_id: registration.id,
			date_of_intake: data.date_of_intake,
			care_type: data.care_type,
			intake_participants: data.intake_participants,
			family_situation: data.family_situation,
			psychological_state: data.psychological_state,
			self_sufficiency: data.self_sufficiency,
			evaluation_intervals_weeks: data.evaluation_interval_weeks,
			sender_id: data.sender_id,
			assigned_location_id: data.assigned_location_id,
			risk_assessment: data.risk_assessment,
			intake_conclusion: data.intake_conclusion,
			intake_conclusion_notes: data.intake_conclusion_notes,
			signature: data.signature
		};

		try {
			const response = await intakes.create(payload);
			if (!open || session !== sessionSequence || operation !== operationSequence) return;
			createdIntakeId = response.data.id;
			if (intent === 'finish') toast.success(m.intake_created_success());
			onCreated?.(response.data.id);
			if (!open || session !== sessionSequence || operation !== operationSequence) return;
			if (intent === 'finish') {
				open = false;
				return;
			}
			phase = 'goals';
		} catch (error) {
			if (!open || session !== sessionSequence || operation !== operationSequence) return;
			console.error('Failed to create intake:', error);
			phase = 'details';
			errorMessage = m.intake_create_error();
		} finally {
			if (session === sessionSequence && operation === operationSequence) {
				createRequested = false;
				createIntent = null;
			}
		}
	}

	async function saveGoals() {
		if (!createdIntakeId || phase === 'saving-goals' || !goalForm?.validate()) return;
		const intakeId = createdIntakeId;
		const session = sessionSequence;
		const operation = ++operationSequence;
		phase = 'saving-goals';
		errorMessage = '';

		try {
			await intakes.updateGoals(intakeId, {
				assessments: goals.map((goal) => ({
					topic_id: goal.topic_id,
					current_level: goal.current_level,
					proposed_goals: goal.proposed_goals.map((item) => ({
						...item,
						title: item.title.trim(),
						description: item.description.trim()
					})),
					notes: goal.notes?.trim() || null
				}))
			});
			if (!open || session !== sessionSequence || operation !== operationSequence) return;
			toast.success(m.intake_created_with_goals_success());
			open = false;
		} catch (error) {
			if (!open || session !== sessionSequence || operation !== operationSequence) return;
			console.error('Failed to save intake goals:', error);
			phase = 'partial-success';
			errorMessage = '';
		}
	}

	function finishLater() {
		if (isMutating || !createdIntakeId) return;
		toast.success(m.intake_created_success());
		open = false;
	}

	function handleSenderCreated(sender: SenderListItem) {
		$form.sender_id = sender.id;
		senderName = sender.name;
	}

	const careTypeOptions: { value: IntakeCareType; label: string }[] = [
		{ value: 'protected_living', label: m.protected_living() },
		{ value: 'training_center', label: m.intake_care_training_center() },
		{
			value: 'supported_independent_living',
			label: m.intake_care_supported_independent_living()
		},
		{ value: 'ambulatory_support', label: m.intake_care_ambulatory_support() },
		{ value: 'other', label: m.other() }
	];

	const participantOptions: { value: IntakeParticipantsEnum; label: string }[] = [
		{ value: 'client', label: m.client() },
		{ value: 'referrer', label: m.referrer() },
		{ value: 'parents/guardians', label: m.parents_guardians() },
		{ value: 'care_coordinator', label: m.care_coordinator() },
		{ value: 'other', label: m.other() }
	];

	const conclusionOptions: { value: IntakeConclusionEnum; label: string }[] = [
		{ value: 'suitable', label: m.suitable() },
		{ value: 'unsuitable', label: m.unsuitable() },
		{ value: 'further_investigation', label: m.further_investigation() },
		{ value: 'possible_palcement_date', label: m.possible_placement_date() },
		{ value: 'other', label: m.other() }
	];
</script>

{#snippet sectionHeading(Icon: typeof User, title: string, description: string)}
	<div class="flex items-start gap-3">
		<span
			class="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-brand/10 text-brand"
			aria-hidden="true"
		>
			<Icon class="h-4 w-4" />
		</span>
		<div class="min-w-0">
			<h2 class="text-base font-semibold text-text">{title}</h2>
			<p class="text-sm text-text-muted">{description}</p>
		</div>
	</div>
{/snippet}

{#snippet senderItem(option: SenderListItem)}
	<div class="flex min-w-0 flex-col py-0.5">
		<span class="font-medium break-words text-text">{option.name}</span>
		<div class="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
			{#if option.city}<span>{option.city}</span><span aria-hidden="true">&middot;</span>{/if}
			<span>{option.types?.replace(/_/g, ' ') || m.sender()}</span>
		</div>
	</div>
{/snippet}

{#snippet locationItem(option: OrganizationLocation)}
	<div class="flex min-w-0 flex-col py-0.5">
		<span class="font-medium break-words text-text">{option.name}</span>
		<div class="flex flex-col gap-0.5 text-xs text-text-muted">
			<span class="break-words">{option.street} {option.house_number}, {option.city}</span>
			<span class={option.available > 0 ? 'font-medium text-success' : 'font-medium text-error'}>
				{m.spots_available({ count: option.available })}
			</span>
		</div>
	</div>
{/snippet}

<Modal
	bind:open
	title={m.create_intake()}
	description={m.intake_for_client({
		name: `${registration.client_first_name} ${registration.client_last_name}`.trim()
	})}
	closeLabel={m.close()}
	dismissible={!isMutating}
	size="full"
	class="max-w-full overflow-hidden sm:max-w-7xl"
>
	<div class="space-y-5">
		{#if errorMessage}
			<div
				class="rounded-control border border-error/30 bg-error/10 px-4 py-3 text-sm text-error-strong"
				role="alert"
			>
				{errorMessage}
			</div>
		{/if}

		{#if phase === 'partial-success'}
			<div class="rounded-control border border-warning/30 bg-warning/10 px-4 py-3" role="status">
				<h2 class="text-sm font-semibold text-text">{m.intake_partial_success_title()}</h2>
				<p class="mt-1 text-sm text-text-muted">{m.intake_partial_success_description()}</p>
				<div class="mt-3 flex flex-wrap gap-2">
					<Button size="sm" onclick={saveGoals}>{m.retry()}</Button>
					<Button size="sm" variant="secondary" onclick={finishLater}>
						{m.intake_finish_later()}
					</Button>
				</div>
			</div>
		{/if}

		{#if !showGoals}
			<form method="POST" novalidate use:enhance class="grid gap-x-8 gap-y-6 lg:grid-cols-2">
				<section class="space-y-4">
					{@render sectionHeading(User, m.client_situation(), m.client_situation_description())}
					<TextArea
						id="family-situation"
						label={m.family_situation()}
						bind:value={$form.family_situation}
						error={$errors.family_situation?.[0]}
						placeholder={m.family_situation_placeholder()}
						rows={4}
					/>
					<TextArea
						id="psychological-state"
						label={m.psychological_state()}
						bind:value={$form.psychological_state}
						error={$errors.psychological_state?.[0]}
						placeholder={m.psychological_state_placeholder()}
						rows={4}
					/>
					<Input
						id="self-sufficiency"
						type="number"
						label={m.self_sufficiency_score_range()}
						bind:value={$form.self_sufficiency}
						error={$errors.self_sufficiency?.[0]}
						min="0"
						max="5"
						step="1"
					/>
				</section>

				<section class="space-y-4">
					{@render sectionHeading(
						FileText,
						m.logistics_placement(),
						m.logistics_assignment_description()
					)}
					<div class="grid gap-4 sm:grid-cols-2">
						<DateTimePicker
							id="intake-date"
							label={m.intake_date()}
							bind:value={$form.date_of_intake}
							error={$errors.date_of_intake?.[0]}
						/>
						<Input
							id="intake-signature"
							label={m.signature_full_name()}
							bind:value={$form.signature}
							error={$errors.signature?.[0]}
							placeholder={m.signature_full_name_placeholder()}
						/>
						<Select
							id="care-type"
							label={m.care_type()}
							options={careTypeOptions}
							bind:value={$form.care_type}
							error={$errors.care_type?.[0]}
						/>
						<div class="sm:col-span-2">
							<MultiSelect
								id="intake-participants"
								label={m.participants()}
								bind:value={$form.intake_participants}
								options={participantOptions}
								error={formatFormError($errors.intake_participants) || undefined}
								placeholder={m.select_participants_placeholder()}
							/>
						</div>
						<div class="space-y-1.5">
							<Combobox
								label={m.referrer_sender()}
								bind:value={$form.sender_id}
								bind:displayValue={senderName}
								error={$errors.sender_id?.[0]}
								loadOptions={async (query) =>
									(await listSenders({ search: query, pageSize: 50 })).data.results}
								labelFn={(sender: SenderListItem) => sender.name}
								valueFn={(sender: SenderListItem) => sender.id}
								item={senderItem}
								placeholder={m.select_sender_placeholder()}
							/>
							<PermissionGuard permission={PERMISSIONS.SENDER.CREATE}>
								<button
									type="button"
									onclick={() => (showCreateSender = true)}
									disabled={createRequested || isMutating}
									class="inline-flex items-center gap-1.5 rounded-control px-1 py-1 text-sm font-medium text-brand transition-opacity hover:opacity-75 focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
								>
									<Plus class="h-4 w-4" aria-hidden="true" />
									{m.add_sender()}
								</button>
							</PermissionGuard>
						</div>
						<Combobox
							label={m.assigned_location()}
							bind:value={$form.assigned_location_id}
							error={$errors.assigned_location_id?.[0]}
							loadOptions={async (query) =>
								(await listLocations({ search: query, pageSize: 50 })).data.results}
							labelFn={(location: OrganizationLocation) => `${location.name} (${location.city})`}
							valueFn={(location: OrganizationLocation) => location.id}
							item={locationItem}
							placeholder={m.select_location_placeholder()}
						/>
					</div>
				</section>

				<section class="space-y-4 border-t border-border pt-5 lg:col-span-2">
					{@render sectionHeading(
						Activity,
						m.initial_assessment(),
						m.initial_assessment_description()
					)}
					<div class="grid gap-4 md:grid-cols-2">
						<div class="md:col-span-2">
							<TextArea
								id="risk-assessment"
								label={m.risk_assessment()}
								bind:value={$form.risk_assessment}
								error={$errors.risk_assessment?.[0]}
								placeholder={m.risk_assessment_placeholder()}
								rows={4}
							/>
						</div>
						<Select
							id="intake-conclusion"
							label={m.intake_conclusion()}
							options={conclusionOptions}
							bind:value={$form.intake_conclusion}
							error={$errors.intake_conclusion?.[0]}
						/>
						<Input
							id="evaluation-weeks"
							type="number"
							label={m.evaluation_interval_weeks()}
							bind:value={$form.evaluation_interval_weeks}
							error={$errors.evaluation_interval_weeks?.[0]}
							min="1"
							step="1"
							placeholder={m.placeholder_weeks_example()}
						/>
						<div class="md:col-span-2">
							<TextArea
								id="conclusion-notes"
								label={`${m.additional_notes()} (${m.optional()})`}
								bind:value={$form.intake_conclusion_notes}
								error={$errors.intake_conclusion_notes?.[0]}
								placeholder={m.additional_notes_placeholder()}
								rows={3}
							/>
						</div>
					</div>
				</section>

				<section class="space-y-3 border-t border-border pt-5 lg:col-span-2">
					<div>
						<h2 class="text-base font-semibold text-text">
							{m.goals_assessments()}
							<span class="text-sm font-normal text-text-muted">({m.optional()})</span>
						</h2>
						<p class="mt-0.5 text-sm text-text-muted">{m.assessments_optional_description()}</p>
					</div>
					<div class="grid gap-3 md:grid-cols-2">
						<button
							type="submit"
							data-create-intent="goals"
							disabled={createRequested || isMutating}
							class="flex items-center gap-4 rounded-control border border-brand/40 bg-brand/5 px-4 py-3 text-left transition-colors hover:border-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-50"
						>
							<div class="min-w-0 flex-1">
								<span class="text-sm font-semibold text-text">{m.define_now()}</span>
								<p class="mt-0.5 text-sm text-text-muted">{m.define_now_description()}</p>
							</div>
							{#if phase === 'creating' && createIntent === 'goals'}<Loader2
									class="h-5 w-5 animate-spin text-brand"
									aria-hidden="true"
								/>{:else}<ArrowRight class="h-5 w-5 text-brand" aria-hidden="true" />{/if}
						</button>
						<button
							type="submit"
							data-create-intent="finish"
							disabled={createRequested || isMutating}
							class="flex items-center gap-4 rounded-control border border-border bg-surface px-4 py-3 text-left transition-colors hover:border-text-subtle focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-50"
						>
							<Clock class="h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" />
							<div class="min-w-0">
								<span class="text-sm font-semibold text-text">{m.do_later()}</span>
								<p class="mt-0.5 text-sm text-text-muted">{m.do_later_description()}</p>
							</div>
						</button>
					</div>
				</section>
			</form>
		{:else if createdIntakeId}
			<div class="grid gap-6 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
				<aside class="space-y-4 lg:border-r lg:border-border lg:pr-6">
					<div>
						<h2 class="text-sm font-semibold text-text">{m.registration_goals_reference()}</h2>
						{#if registration.client_goals?.length}
							<ul class="mt-2 list-disc space-y-1 pl-4 text-sm text-text-muted">
								{#each registration.client_goals as goal (goal)}<li class="break-words">
										{goal}
									</li>{/each}
							</ul>
						{:else}<p class="mt-2 text-sm text-text-muted">{m.no_goals_specified()}</p>{/if}
					</div>
					{#if registration.application_reason}
						<div>
							<h3 class="text-sm font-semibold text-text">{m.reason_for_application()}</h3>
							<p class="mt-1 text-sm break-words text-text-muted">
								{registration.application_reason}
							</p>
						</div>
					{/if}
				</aside>
				<section class="min-w-0">
					<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
						<div>
							<h2 class="text-base font-semibold text-text">{m.goals_assessments()}</h2>
							<p class="text-sm text-text-muted">{m.assessment_goals_description()}</p>
						</div>
						<div class="flex flex-wrap gap-2">
							<Button variant="secondary" onclick={finishLater} disabled={isMutating}>
								{m.intake_finish_later()}
							</Button>
							<Button
								onclick={saveGoals}
								disabled={isMutating || goals.length === 0}
								isLoading={phase === 'saving-goals'}
							>
								{#if phase !== 'saving-goals'}<Save class="h-4 w-4" aria-hidden="true" />{/if}
								{m.save_finish()}
							</Button>
						</div>
					</div>
					<GoalAssessmentForm bind:this={goalForm} intakeId={createdIntakeId} bind:goals />
				</section>
			</div>
		{/if}
	</div>
</Modal>

<CreateSenderForm bind:open={showCreateSender} onCreated={handleSenderCreated} />
