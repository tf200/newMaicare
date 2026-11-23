<script lang="ts">
	import Modal from '$lib/components/ui/Modal.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import TextArea from '$lib/components/ui/Textarea.svelte';
	import Combobox from '$lib/components/ui/Combobox.svelte';
	import MultiSelect from '$lib/components/ui/MultiSelect.svelte';
	import DateTimePicker from '$lib/components/ui/DateTimePicker.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { listSenders } from '$lib/api/senders';
	import { listLocations } from '$lib/api/locations';
	import { intakes } from '$lib/api/intakes';
	import { FileText, User, Activity, Save } from 'lucide-svelte';
	import { m } from '$lib/paraglide/messages';
	import { getToastState } from '$lib/state/toast.svelte';
	import type {
		GetIntakeFormResponse,
		IntakeCareType,
		IntakeParticipantsEnum,
		IntakeConclusionEnum,
		OrganizationLocation,
		SenderListItem
	} from '$lib/types/api';

	interface Props {
		open?: boolean;
		intake: GetIntakeFormResponse;
		onSave?: () => Promise<void> | void;
	}

	let { open = $bindable(false), intake, onSave }: Props = $props();
	const toast = getToastState();

	let isLoading = $state(false);
	let error = $state('');
	let fieldErrors = $state<Record<string, string>>({});

	// Form State
	let dateOfIntake = $state('');
	let careType = $state<IntakeCareType>('protected_living');
	let intakeParticipants = $state<IntakeParticipantsEnum[]>([]);
	let familySituation = $state('');
	let psychologicalState = $state('');
	let selfSufficiency = $state(0);
	let evaluationIntervalWeeks = $state(1);
	let senderId = $state('');
	let senderName = $state('');
	let assignedLocationId = $state('');
	let assignedLocationName = $state('');
	let riskAssessment = $state('');
	let intakeConclusion = $state<IntakeConclusionEnum>('suitable');
	let intakeConclusionNotes = $state('');
	let signature = $state('');

	const normalizeSelfSufficiency = (value: number) => Math.min(5, Math.max(0, Math.round(value)));
	const formatLocationLabel = (location: GetIntakeFormResponse['location']) => {
		if (!location) return '';
		return location.city ? `${location.name ?? ''} (${location.city})` : (location.name ?? '');
	};

	const syncFormFromIntake = () => {
		dateOfIntake = intake.date_of_intake;
		careType = intake.care_type;
		intakeParticipants = intake.intake_participants || [];
		familySituation = intake.family_situation || '';
		psychologicalState = intake.psychological_state || '';
		selfSufficiency = intake.self_sufficiency;
		evaluationIntervalWeeks = intake.evaluation_intervals_weeks;
		senderId = intake.sender_id || '';
		senderName = intake.sender_name || '';
		assignedLocationId = intake.assigned_location_id || '';
		assignedLocationName = formatLocationLabel(intake.location);
		riskAssessment = intake.risk_assessment || '';
		intakeConclusion = intake.intake_conclusion;
		intakeConclusionNotes = intake.intake_conclusion_notes || '';
		signature = intake.signature || '';
		error = '';
		fieldErrors = {};
	};

	$effect(() => {
		if (open) {
			syncFormFromIntake();
		}
	});

	const careTypeOptions = $derived([
		{ value: 'protected_living', label: m.protected_living() },
		{ value: 'training_center', label: m.intake_care_training_center() },
		{
			value: 'supported_independent_living',
			label: m.intake_care_supported_independent_living()
		},
		{ value: 'ambulatory_support', label: m.intake_care_ambulatory_support() },
		{ value: 'other', label: m.other() }
	]);

	const participantOptions = $derived([
		{ value: 'client', label: m.client() },
		{ value: 'referrer', label: m.referrer() },
		{ value: 'parents/guardians', label: m.parents_guardians() },
		{ value: 'care_coordinator', label: m.care_coordinator() },
		{ value: 'other', label: m.other() }
	]);

	const conclusionOptions = $derived([
		{ value: 'suitable', label: m.suitable() },
		{ value: 'unsuitable', label: m.unsuitable() },
		{ value: 'further_investigation', label: m.further_investigation() },
		{ value: 'possible_palcement_date', label: m.possible_placement_date() },
		{ value: 'other', label: m.other() }
	]);

	const validate = () => {
		const errors: Record<string, string> = {};
		const required = m.intake_validation_required();
		if (!familySituation) errors.familySituation = required;
		if (!psychologicalState) errors.psychologicalState = required;
		if (!Number.isInteger(selfSufficiency) || selfSufficiency < 0 || selfSufficiency > 5)
			errors.selfSufficiency = m.intake_validation_self_sufficiency();
		if (!Number.isInteger(Number(evaluationIntervalWeeks)) || evaluationIntervalWeeks <= 0)
			errors.evaluationIntervalWeeks = m.intake_validation_evaluation_interval();
		if (!dateOfIntake) errors.dateOfIntake = required;
		if (!careType) errors.careType = required;
		if (intakeParticipants.length === 0)
			errors.intakeParticipants = m.intake_validation_participant();
		if (!senderId) errors.senderId = required;
		if (!assignedLocationId) errors.assignedLocationId = required;
		if (!riskAssessment) errors.riskAssessment = required;
		if (!intakeConclusion) errors.intakeConclusion = required;
		if (!signature) errors.signature = required;

		fieldErrors = errors;
		return Object.keys(errors).length === 0;
	};

	const handleSave = async () => {
		if (isLoading) return;
		if (!validate()) {
			error = m.fix_errors_before_saving();
			return;
		}

		isLoading = true;
		error = '';

		try {
			await intakes.update(intake.id, {
				date_of_intake: dateOfIntake,
				care_type: careType,
				intake_participants: intakeParticipants,
				family_situation: familySituation,
				psychological_state: psychologicalState,
				self_sufficiency: normalizeSelfSufficiency(selfSufficiency),
				evaluation_intervals_weeks: Number(evaluationIntervalWeeks),
				sender_id: senderId,
				assigned_location_id: assignedLocationId,
				risk_assessment: riskAssessment,
				intake_conclusion: intakeConclusion,
				intake_conclusion_notes: intakeConclusionNotes,
				signature
			});
			toast.success(m.intake_form_updated());
			open = false;
			await onSave?.();
		} catch (e) {
			console.error(e);
			error = e instanceof Error ? e.message : m.failed_update_intake();
		} finally {
			isLoading = false;
		}
	};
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
	<div class="flex flex-col py-0.5">
		<span class="font-medium text-text">{option.name}</span>
		<div class="flex items-center gap-1.5 text-xs text-text-muted">
			{#if option.city}
				<span>{option.city}</span>
				<span>•</span>
			{/if}
			<span class="capitalize">{option.types?.replace(/_/g, ' ') || 'Sender'}</span>
		</div>
	</div>
{/snippet}

{#snippet locationItem(option: OrganizationLocation)}
	<div class="flex flex-col py-0.5">
		<span class="font-medium text-text">{option.name}</span>
		<div class="flex flex-col gap-0.5 text-xs text-text-muted">
			<span>{option.street} {option.house_number}, {option.city}</span>
			<span class="{option.available > 0 ? 'text-emerald-600' : 'text-rose-600'} font-medium">
				{option.available} spots available
			</span>
		</div>
	</div>
{/snippet}

<Modal
	bind:open
	title={m.edit_intake_form()}
	description={m.intake_for_client({
		name: `${intake.client_first_name} ${intake.client_last_name}`.trim()
	})}
	size="full"
	class="max-w-full overflow-hidden sm:max-w-7xl"
>
	<div class="space-y-5">
		{#if error}
			<div
				class="rounded-control border border-error/30 bg-error/10 px-4 py-3 text-sm text-error-strong"
				role="alert"
			>
				{error}
			</div>
		{/if}

		<div class="grid gap-x-8 gap-y-6 lg:grid-cols-2">
			<section class="space-y-4">
				{@render sectionHeading(User, m.client_situation(), m.client_situation_description())}
				<TextArea
					label={m.family_situation()}
					bind:value={familySituation}
					error={fieldErrors.familySituation}
					placeholder={m.family_situation_placeholder()}
					rows={4}
				/>
				<TextArea
					label={m.psychological_state()}
					bind:value={psychologicalState}
					error={fieldErrors.psychologicalState}
					placeholder={m.psychological_state_placeholder()}
					rows={4}
				/>
				<Input
					type="number"
					label={m.self_sufficiency_score_range()}
					bind:value={selfSufficiency}
					error={fieldErrors.selfSufficiency}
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
						label={m.intake_date()}
						bind:value={dateOfIntake}
						error={fieldErrors.dateOfIntake}
					/>
					<Input
						label={m.signature_full_name()}
						bind:value={signature}
						error={fieldErrors.signature}
						placeholder={m.signature_full_name_placeholder()}
					/>
					<Select
						id="care-type"
						label={m.care_type()}
						options={careTypeOptions}
						bind:value={careType}
						error={fieldErrors.careType}
					/>
					<div class="sm:col-span-2">
						<MultiSelect
							label={m.participants()}
							bind:value={intakeParticipants}
							options={participantOptions}
							error={fieldErrors.intakeParticipants}
							placeholder={m.select_participants_placeholder()}
						/>
					</div>
					<Combobox
						label={m.referrer_sender()}
						bind:value={senderId}
						bind:displayValue={senderName}
						error={fieldErrors.senderId}
						loadOptions={async (query) => {
							const res = await listSenders({ search: query, pageSize: 50 });
							return res.data.results;
						}}
						labelFn={(s) => s.name}
						valueFn={(s) => s.id}
						item={senderItem}
						placeholder={m.select_sender_placeholder()}
					/>
					<Combobox
						label={m.assigned_location()}
						bind:value={assignedLocationId}
						bind:displayValue={assignedLocationName}
						error={fieldErrors.assignedLocationId}
						loadOptions={async (query) => {
							const res = await listLocations({ search: query, pageSize: 50 });
							return res.data.results;
						}}
						labelFn={(loc) => `${loc.name} (${loc.city})`}
						valueFn={(loc) => loc.id}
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
							label={m.risk_assessment()}
							bind:value={riskAssessment}
							error={fieldErrors.riskAssessment}
							placeholder={m.risk_assessment_placeholder()}
							rows={4}
						/>
					</div>
					<Select
						id="intake-conclusion"
						label={m.intake_conclusion()}
						options={conclusionOptions}
						bind:value={intakeConclusion}
						error={fieldErrors.intakeConclusion}
					/>
					<Input
						type="number"
						label={m.evaluation_interval_weeks()}
						bind:value={evaluationIntervalWeeks}
						error={fieldErrors.evaluationIntervalWeeks}
						min="1"
						placeholder={m.placeholder_weeks_example()}
					/>
					<div class="md:col-span-2">
						<TextArea
							label={`${m.additional_notes()} (${m.optional()})`}
							bind:value={intakeConclusionNotes}
							error={fieldErrors.intakeConclusionNotes}
							placeholder={m.additional_notes_placeholder()}
							rows={3}
						/>
					</div>
				</div>
			</section>
		</div>
	</div>

	{#snippet footer()}
		<Button variant="ghost" onclick={() => (open = false)} disabled={isLoading}>{m.cancel()}</Button
		>
		<Button onclick={handleSave} {isLoading}>
			{#if !isLoading}<Save class="h-4 w-4" aria-hidden="true" />{/if}
			{m.save_changes()}
		</Button>
	{/snippet}
</Modal>
