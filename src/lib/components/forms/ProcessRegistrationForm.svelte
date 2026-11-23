<script lang="ts">
	import { superForm, defaults } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import Input from '$lib/components/ui/Input.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import DateTimePicker from '$lib/components/ui/DateTimePicker.svelte';
	import { processRegistrationForm } from '$lib/api/registration';
	import type { ProcessRegistrationRequest } from '$lib/types/api';
	import { Trash2, Plus } from 'lucide-svelte';
	import {
		ProcessRegistrationSchema,
		type ProcessRegistrationInput
	} from '$lib/schemas/registration';
	import { formatFormError } from '$lib/utils/form-errors';
	import { m } from '$lib/paraglide/messages';
	import { getToastState } from '$lib/state/toast.svelte';

	interface Props {
		open?: boolean;
		registrationId: string;
		onProcessed?: () => void;
	}

	let { open = $bindable(false), registrationId, onProcessed }: Props = $props();
	const toast = getToastState();

	let errorMessage = $state('');
	const formId = 'process-registration-form';

	const { form, errors, enhance, delayed, reset } = superForm(
		defaults(
			{
				admission_type: 'crisis_admission',
				intake_appointment_location: '',
				proposed_dates: ['']
			} satisfies ProcessRegistrationInput,
			valibotClient(ProcessRegistrationSchema)
		),
		{
			validators: valibotClient(ProcessRegistrationSchema),
			SPA: true,
			dataType: 'json',
			onUpdate: async ({ form }) => {
				if (form.valid) {
					try {
						const payload: ProcessRegistrationRequest = {
							admission_type: form.data.admission_type,
							intake_appointment_location: form.data.intake_appointment_location.trim(),
							proposed_dates: form.data.proposed_dates.map((d: string) => new Date(d).toISOString())
						};

						await processRegistrationForm(registrationId, payload);
						toast.success(m.registration_processed_success());
						reset();
						open = false;
						onProcessed?.();
					} catch (error) {
						errorMessage = error instanceof Error ? error.message : m.failed_process_registration();
					}
				}
			}
		}
	);

	const admissionOptions = [
		{ value: 'crisis_admission', label: m.crisis_admission() },
		{ value: 'regular_placement', label: m.regular_placement() }
	];

	const addDate = () => {
		$form.proposed_dates = [...$form.proposed_dates, ''];
	};

	const removeDate = (index: number) => {
		if ($form.proposed_dates.length > 1) {
			$form.proposed_dates = $form.proposed_dates.filter(
				(_date: string, idx: number) => idx !== index
			);
		}
	};

	const handleCancel = () => {
		reset();
		open = false;
	};
</script>

<Modal
	bind:open
	title={m.process_registration()}
	description={m.process_registration_description()}
	class="max-w-xl"
>
	<form id={formId} use:enhance class="space-y-6">
		<!-- Admission Type -->
		<Select
			id="admission-type"
			label={m.admission_type()}
			options={admissionOptions}
			bind:value={$form.admission_type}
			error={formatFormError($errors.admission_type)}
		/>

		<!-- Location -->
		<Input
			label={m.location()}
			placeholder={m.placeholder_location_example()}
			bind:value={$form.intake_appointment_location}
			error={formatFormError($errors.intake_appointment_location)}
		/>

		<!-- Proposed Dates -->
		<div class="space-y-3">
			<div class="flex items-center justify-between">
				<span class="text-sm font-medium text-text">{m.proposed_dates()}</span>
				<Button variant="ghost" size="sm" onclick={addDate} type="button" class="gap-1">
					<Plus class="h-3.5 w-3.5" />
					{m.add_date()}
				</Button>
			</div>

			<div class="space-y-2">
				{#each $form.proposed_dates, index (index)}
					<div class="flex gap-2">
						<div class="w-full">
							<DateTimePicker
								bind:value={$form.proposed_dates[index]}
								error={formatFormError($errors.proposed_dates?.[index])}
							/>
						</div>
						{#if $form.proposed_dates.length > 1}
							<button
								type="button"
								onclick={() => removeDate(index)}
								aria-label={m.remove()}
								class="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-border bg-surface text-text-muted transition-colors hover:bg-error/10 hover:text-error focus-visible:ring-2 focus-visible:ring-error/50 focus-visible:outline-none"
							>
								<Trash2 class="h-4 w-4" aria-hidden="true" />
							</button>
						{/if}
					</div>
				{/each}
			</div>
			{#if $errors.proposed_dates && typeof $errors.proposed_dates === 'string'}
				<p class="text-xs font-medium text-error">{$errors.proposed_dates}</p>
			{/if}
		</div>

		{#if errorMessage}
			<div
				class="rounded-control border border-error/30 bg-error/10 px-4 py-3 text-sm text-error-strong"
			>
				{errorMessage}
			</div>
		{/if}
		<button type="submit" class="hidden" aria-hidden="true"></button>
	</form>

	{#snippet footer()}
		<div class="flex justify-end gap-3">
			<Button variant="ghost" onclick={handleCancel} disabled={$delayed}>{m.cancel()}</Button>
			<Button form={formId} type="submit" isLoading={$delayed}>{m.confirm_process()}</Button>
		</div>
	{/snippet}
</Modal>
